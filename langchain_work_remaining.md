do all work promt from work_remaining.md do step by step one by one do not hustle to do all at once if anything you want tell me

# 🔭 Langfuse + AI Agents — Complete Prompt Guide

---

## **STEP 1: Install & Setup Langfuse**

```
I have a Node.js/Express pharmacy management system running on localhost:5000.

Install and configure Langfuse observability:

1. Install: npm install langfuse
2. Update .env with:
   LANGFUSE_PUBLIC_KEY=xxx
   LANGFUSE_SECRET_KEY=xxx
   LANGFUSE_HOST=https://cloud.langfuse.com

3. Update existing file: src/services/langfuseService.js
   - Initialize Langfuse client
   - Export: createTrace(), createSpan(), createEvent(), flushAll()
   - Each function should accept: traceId, name, input, output, metadata

4. Create src/utils/agentLogger.js
   - Log agent start, agent end, agent decision
   - Include: agentName, userId, orderId, decision, reason, confidence
   - Save to database AND send to Langfuse

Do not create new files unnecessarily. Update existing files only.
```

---

## **STEP 2: Conversation Orchestrator Agent**

```
In my pharmacy backend (Node.js/Express/MongoDB), create the Conversation Orchestrator Agent.

File: src/agents/conversationOrchestratorAgent.js

This agent is the ENTRY POINT for all user messages.

It must:
1. Accept input: { userId, message, sessionId, isVoice }
2. Load session history from MongoDB (chatSessionService.js already exists)
3. Detect language using simple keyword detection (Hindi/English/Marathi etc)
4. Classify intent using Claude API (claude-3-5-sonnet):
   - Prompt: "Classify this pharmacy message into one of: order_medicine, check_order_status, refill_reminder, general_query, complaint. Return JSON only."
   - Return: { intent, confidence, extractedData }
5. Fetch user profile + order history from MongoDB
6. Route to correct agent based on intent:
   - order_medicine → medicineExtractionAgent
   - check_order_status → return order status from DB
   - refill_reminder → proactiveRefillAgent
   - general_query → return Claude API response directly
7. Log ENTIRE flow to Langfuse:
   - Trace name: "conversation_orchestrator"
   - Span 1: "intent_classification" with input/output
   - Span 2: "context_enrichment" with user data
   - Span 3: "routing_decision" with intent + next agent
8. Return: { response, nextAgent, sessionId, traceId }

Use existing: claudeService.js, langfuseService.js, chatSessionService.js
```

---

## **STEP 3: Medicine Extraction Agent**

```
In my pharmacy backend, create the Medicine Extraction Agent.

File: src/agents/medicineExtractionAgent.js

This agent extracts structured medicine data from natural language.

It must:
1. Accept input: { userId, message, sessionId, traceId }
2. Call Claude API with this exact prompt structure:
   "Extract medicine information from: [message]
   Return JSON array with each medicine:
   { medicine_name, dosage, form, quantity, frequency, duration }
   Handle nicknames: dolo=Paracetamol, crocin=Paracetamol
   If unclear, set confidence below 0.8"
3. For each extracted medicine:
   - Search MongoDB medicines collection (fuzzy match on name)
   - If confidence < 0.8: flag for clarification
   - Calculate total quantity: frequency × duration
   - Find alternatives (same generic name, different form)
4. Return structured output:
   { medicines: [...], clarificationsNeeded: [], alternativesSuggested: [] }
5. Log to Langfuse (use existing traceId from orchestrator):
   - Span: "medicine_extraction"
   - Input: raw message
   - Output: structured medicines array
   - Metadata: { confidence scores, fuzzy match results }

Use existing: claudeService.js, langfuseService.js
Connect to existing: Medicine model
```

---

## **STEP 4: Safety & Policy Enforcement Agent**

```
In my pharmacy backend, create the Safety & Policy Enforcement Agent.

File: src/agents/safetyPolicyAgent.js

This is the CRITICAL DECISION agent. Must log everything to Langfuse.

It must:
1. Accept input: { userId, medicines: [...], traceId }
2. For EACH medicine run these checks IN ORDER:

   CHECK A - Stock:
   - Query Medicine model: stockQuantity >= requested quantity
   - If fail: mark OUT_OF_STOCK, find alternatives

   CHECK B - Prescription:
   - Check medicine.prescriptionRequired
   - If true: check Prescription model for valid, unexpired prescription
   - If no prescription: REJECT, ask user to upload

   CHECK C - Risk Level:
   - LOW (OTC) → AUTO_APPROVE
   - MEDIUM (antibiotic) → flag for review
   - HIGH (controlled) → PENDING_PHARMACIST

   CHECK D - Drug Interactions:
   - Fetch user's last 3 orders from Order model
   - Ask Claude API: "Do [new medicines] interact with [existing medicines]? Return JSON: { hasInteraction, severity, details }"
   - If interaction found: flag WARNING

   CHECK E - Dosage:
   - Ask Claude API: "Is [dosage] × [frequency] × [duration] safe for [medicine]? Max limits?"
   - If exceeded: REJECT

3. Decision Matrix:
   - All pass + LOW risk → AUTO_APPROVE
   - No prescription → REQUEST_PRESCRIPTION
   - HIGH risk → PENDING_PHARMACIST
   - Drug interaction → PENDING_PHARMACIST
   - Out of stock → PARTIAL_APPROVE

4. Log to Langfuse (same traceId):
   - Span: "safety_check" with sub-spans for each check
   - CRITICAL: Log WHY decision was made (this is for judges)
   - Output: full safety report JSON

5. If PENDING_PHARMACIST:
   - Create notification for pharmacist (use existing notificationService.js)
   - Update order status in MongoDB

Return: { decision, reason, safetyReport, nextAction }
```

---

## **STEP 5: Prescription Analysis Agent**

```
In my pharmacy backend, create the Prescription Analysis Agent.

File: src/agents/prescriptionAnalysisAgent.js

Triggered when user uploads prescription image.

It must:
1. Accept input: { userId, prescriptionImagePath, orderId, traceId }
2. OCR Processing:
   - Use existing ocrService.js (Google Vision API)
   - Extract raw text from image
3. Parse with Claude API:
   Prompt: "Extract from this prescription text:
   { doctorName, registrationNo, hospitalName, patientName, date, medicines: [{name, dosage, frequency, duration}], signaturePresent, stampPresent }
   Return JSON with confidence 0-1 for each field."
4. Validate:
   - Date < 6 months old → valid
   - signaturePresent = true → valid
   - Each ordered medicine exists in extracted medicines → match
   - Overall confidence > 0.85 → AUTO_VALIDATED
   - 0.6-0.85 → MANUAL_REVIEW
   - < 0.6 → REJECTED (blurry, ask re-upload)
5. Update Prescription model with validation result
6. If AUTO_VALIDATED:
   - Update Safety Agent decision for this order
   - Notify user: approved
7. Log to Langfuse (same traceId):
   - Span: "prescription_analysis"
   - Input: raw OCR text
   - Output: validation result + confidence scores
   - Metadata: { doctorVerified, medicinesMatched }

Use existing: ocrService.js, Prescription model, langfuseService.js
```

---

## **STEP 6: Order Agent**

```
In my pharmacy backend, create the Order Agent.

File: src/agents/orderAgent.js

Triggered after safety checks pass.

It must:
1. Accept input: { userId, approvedMedicines: [...], traceId }
2. Calculate pricing:
   - subtotal = sum(price × quantity)
   - GST = subtotal × 0.12
   - delivery: standard=0, express=50, emergency=200
   - total = subtotal + GST + delivery
3. Calculate notification windows:
   - For each medicine, check When_To_Take field
   - "after breakfast" → 08:15 AM
   - "after lunch" → 13:15 PM
   - "after dinner" → 20:15 PM
   - Store as notificationSchedule in order
4. Check family members:
   - Fetch user.familyMembers from User model
   - If exists, ask: "Who is this order for?" via response
   - Store familyMemberId in order
5. Create order in MongoDB (Order model):
   - status: PENDING_PAYMENT
   - Include notificationSchedule
   - Include all calculated prices
6. One-click reorder:
   - Check if user ordered same medicines before
   - If yes, set isReorder: true, link previousOrderId
7. Format order summary response for user
8. Log to Langfuse:
   - Span: "order_creation"
   - Input: approved medicines + pricing
   - Output: created order + summary
   - Metadata: { notificationTimes, isReorder, familyMember }

Return: { orderId, orderSummary, notificationSchedule, paymentRequired: true }
```

---

## **STEP 7: Proactive Refill Agent**

```
In my pharmacy backend, update the existing refill job to use AI.

File: src/jobs/refillPredictionJob.js (UPDATE EXISTING)
New file: src/agents/proactiveRefillAgent.js

The agent must:
1. Be triggered by existing cron job (9 AM daily) AND manually
2. For each user with order history:
   - Get last order per medicine
   - Calculate: endDate = orderDate + (quantity / dailyDose)
   - daysRemaining = endDate - today
   - If daysRemaining <= 3 → trigger refill
3. Detect chronic medicines:
   - If same medicine ordered 3+ times → mark chronic
   - Higher priority for chronic
4. Create RefillNotification in MongoDB with:
   - userId, medicine, daysRemaining, suggestedQuantity, lastOrderId
5. Send notifications via existing notificationService.js:
   - WhatsApp (if enabled in user preferences)
   - Email (if enabled)
   - In-app notification
6. Handle one-click reorder:
   - Expose endpoint: POST /api/v1/refills/:id/accept
   - Duplicate last order → skip medicine extraction → go to safety check
7. Log to Langfuse:
   - Trace: "proactive_refill_agent"
   - Span: "refill_prediction" for each user
   - Span: "notification_sent"
   - Metadata: { daysRemaining, isChronic, channel }

Update existing: refillPredictionJob.js to call proactiveRefillAgent.js
```

---

## **STEP 8: Pharmacist Agent (Backend)**

```
In my pharmacy backend, create the Pharmacist Agent backend logic.

File: src/agents/pharmacistAgent.js

This handles human-in-the-loop decisions.

It must:
1. Accept input: { orderId, pharmacistId, action, notes, traceId }
2. Actions:
   APPROVE:
   - Update order status to APPROVED
   - Log pharmacist ID + timestamp + notes
   - Notify user via notificationService.js
   - Trigger orderAgent to proceed to payment

   REJECT:
   - Require reason (enum: invalid_prescription, safety_concern, insufficient_info, other)
   - Update order status to REJECTED
   - Notify user with reason + alternatives if available
   - Log rejection reasoning

   CONTACT:
   - Create chat session between pharmacist and patient
   - Use existing chatSessionService.js

3. Escalation:
   - If order created between 11 PM - 5 AM → midnight_emergency flag
   - Send push notification to on-call pharmacist
   - SLA: 30 minutes

4. Knowledge base update:
   - If pharmacist overrides AI decision (AI said approve, pharmacist rejected):
   - Log the case with full reasoning to database
   - This becomes training data

5. Log EVERYTHING to Langfuse:
   - Span: "pharmacist_decision"
   - Input: full order + AI recommendation
   - Output: pharmacist decision + notes
   - Metadata: { overrodeAI: true/false, timeToDecision, escalated }
   - This is what judges will see for transparency

Update existing: pharmacistController.js to call pharmacistAgent.js
```

---

## **STEP 9: Inventory & Warehouse Agent**

```
In my pharmacy backend, create the Inventory & Warehouse Agent.

File: src/agents/inventoryWarehouseAgent.js

Triggered when payment is successful.

It must:
1. Accept input: { orderId, traceId }
2. ORDER FULFILLMENT:
   - For each medicine in order:
     * Decrease stockQuantity in Medicine model
     * Create InventoryLog entry (model already exists)
     * If new stock < minStockLevel → create low stock alert
3. Generate warehouse payload:
   {
     orderId, customer: {name, address, phone},
     items: [{medicine, quantity, binLocation}],
     priority, deliveryBy
   }
4. Trigger n8n webhook (use existing n8nService.js):
   - POST to N8N_WEBHOOK_URL/warehouse-fulfill
   - Include full warehouse payload
5. Update order status: PREPARING
6. LOW STOCK MANAGEMENT:
   - Calculate velocity: unitsSoldLast30Days / 30
   - If stock < threshold AND velocity > 5/day → URGENT
   - Create notification for pharmacist
7. Log to Langfuse:
   - Span: "inventory_update" with before/after stock
   - Span: "warehouse_trigger" with payload + response
   - Span: "low_stock_check" with medicines flagged
   - Metadata: { stockBefore, stockAfter, warehouseTriggered }

Use existing: InventoryLog model, n8nService.js, warehouseController.js
```

---

## **STEP 10: Notification & Feedback Agent**

```
In my pharmacy backend, create the Notification & Feedback Agent.

File: src/agents/notificationFeedbackAgent.js

Handles all post-delivery communication.

It must:
1. MEDICATION REMINDERS (triggered by existing feedbackReminderJob.js):
   - Fetch orders with status DELIVERED + active notificationSchedule
   - Send reminders at scheduled times via notificationService.js
   - Track: if user responds "Taken" → log adherence in Feedback model
   - If missed 3 times → alert pharmacist

2. POST-DELIVERY FEEDBACK (4-5 days after delivery):
   - Check Order model for deliveredAt < 5 days ago
   - Send feedback request with questions:
     * effectiveness: better/same/worse
     * sideEffects: array selection
     * notes: text
   - Store in Feedback model (already exists)
   - If side effects reported → alert pharmacist immediately

3. BEFORE REFILL FEEDBACK (3 days before refill):
   - Coordinate with proactiveRefillAgent
   - Ask: "Is medicine working? Reorder same?"

4. DRUG INTERACTION ALERTS:
   - When new order placed:
   - Compare with user's active medicines
   - If interaction found → send alert to user + flag order

5. Log to Langfuse:
   - Span: "medication_reminder" with userId, medicine, channel
   - Span: "feedback_collected" with responses
   - Span: "interaction_alert" with medicines + severity

Update existing: feedbackReminderJob.js to call this agent
```

---

## **STEP 11: Connect All Agents (Orchestration)**

```
In my pharmacy backend, connect all agents into a complete pipeline.

Update file: src/controllers/chatController.js

The complete flow must be:

POST /api/v1/chat/message → chatController.js:
1. Call conversationOrchestratorAgent → get intent + traceId
2. If intent = order_medicine:
   a. Call medicineExtractionAgent (pass traceId)
   b. Call safetyPolicyAgent (pass traceId)
   c. If decision = REQUEST_PRESCRIPTION → return upload prompt
   d. If decision = AUTO_APPROVE → call orderAgent (pass traceId)
   e. If decision = PENDING_PHARMACIST → notify pharmacist, return wait message
3. On payment success webhook:
   a. Call inventoryWarehouseAgent (pass traceId)
   b. Schedule notificationFeedbackAgent reminders
4. EVERY agent call must:
   - Receive same traceId
   - Add their spans to that trace
   - Return traceId in API response (for frontend to show trace link)

Create src/agents/index.js:
- Export all agents
- Export runAgentPipeline(userId, message, sessionId) function
- This function runs the complete flow end to end

The traceId must be returned in EVERY API response so the frontend
can display the Langfuse trace URL for full transparency.
```

---

## **STEP 12: Observability Dashboard Endpoints**

```
In my pharmacy backend, implement the observability endpoints fully.

Update file: src/controllers/observabilityController.js

Endpoints needed:

GET /api/v1/observability/traces
- Fetch traces from Langfuse API
- Filter by: userId, orderId, agentName, date range
- Return: list of traces with summary

GET /api/v1/observability/traces/:id
- Fetch specific trace from Langfuse
- Return full trace with all spans
- CRITICAL: Include "why approved/rejected" explanation
- Format for pharmacist/admin dashboard display

GET /api/v1/observability/sessions/:sessionId
- Get all traces for a chat session
- Show complete agent conversation flow

GET /api/v1/observability/agent-stats
- How many times each agent ran today
- Average confidence scores
- Auto-approve vs pharmacist review ratio
- Decision override count (pharmacist overrode AI)

All endpoints:
- Role: pharmacist can see limited, admin sees all
- Use existing auth middleware
- Log the observability query itself to Langfuse (meta-tracing)

Update existing: observabilityRoutes.js to add new routes
```

---

## **STEP 13: Barcode Scanner Agent**

```
In my pharmacy backend, create the Barcode Scanner Agent.

File: src/agents/barcodeScannerAgent.js
New route: POST /api/v1/medicines/scan-barcode

It must:
1. Accept: { barcodeData OR imageBase64, userId, traceId }
2. If image provided:
   - Use Google Vision API (existing ocrService.js) to read barcode
   - Extract barcode number from image
3. Look up medicine by barcode in Medicine model
4. If not found in DB:
   - Call Claude API with barcode number:
     "What medicine has barcode [number]? Return: {name, dosage, form, manufacturer, sideEffects, howToTake, foodInteractions, storageInstructions}"
5. Return to user:
   - Medicine name, dosage, form
   - Side effects
   - How to take
   - Food interactions
   - Storage instructions
   - Add to cart option
6. Auto-populate order chat with found medicine
7. Log to Langfuse:
   - Span: "barcode_scan"
   - Input: barcode value
   - Output: medicine data + source (DB or Claude)

Add endpoint to existing: medicineRoutes.js
```

---

## **STEP 14: Final Integration Test Prompt**

```
In my pharmacy backend, create an end-to-end test for the complete agent pipeline.

File: src/tests/agentPipeline.test.js

Test these complete scenarios:

SCENARIO 1 - OTC Medicine Order:
1. User: "I need paracetamol 500mg twice daily for 3 days"
2. Assert: Orchestrator classifies as order_medicine
3. Assert: Extraction finds Paracetamol, quantity=6
4. Assert: Safety agent AUTO_APPROVES (OTC, low risk)
5. Assert: Order created with status PENDING_PAYMENT
6. Assert: Langfuse trace created with all spans
7. Assert: traceId returned in response

SCENARIO 2 - Prescription Medicine:
1. User: "I need Azithromycin 500mg"
2. Assert: Safety agent returns REQUEST_PRESCRIPTION
3. Simulate prescription upload
4. Assert: Prescription agent validates
5. Assert: Order moves to PENDING_PHARMACIST
6. Assert: Pharmacist notified
7. Simulate pharmacist approval
8. Assert: Order moves to APPROVED

SCENARIO 3 - Refill Prediction:
1. Create order 27 days ago with 30-day supply
2. Run proactiveRefillAgent
3. Assert: Refill notification created (3 days remaining)
4. Assert: Notification sent via correct channel
5. Assert: One-click reorder works

SCENARIO 4 - Drug Interaction:
1. User has active Warfarin order
2. User orders Aspirin
3. Assert: Safety agent detects interaction
4. Assert: Order flagged PENDING_PHARMACIST
5. Assert: Drug interaction alert sent to user

For ALL scenarios assert:
- Langfuse trace exists with correct spans
- Each span has input/output logged
- Decision reason is captured
- traceId present in API response

Use existing: Jest setup (src/tests/setup.js)
```

