---

### **SCENARIO 1: New Order (Text/Voice)**

```
┌──────────────────────────────────────────────────────────┐
│ USER: "I need paracetamol for fever, twice daily 3 days" │
└──────────────────┬───────────────────────────────────────┘
                   ↓
┌────────────────────────────────────────────────────────────┐
│ CONVERSATION ORCHESTRATOR AGENT                            │
│ - Detect language (English)                                │
│ - Classify intent: "order_medicine"                        │
│ - Load user context (name: Rahul, history: [])             │
│ - Route to: Order Agent                                    │
│ - Log to Langfuse                                          │
└──────────────────┬─────────────────────────────────────────┘
                   ↓
┌────────────────────────────────────────────────────────────┐
│ MEDICINE EXTRACTION AGENT                                  │
│ - NER extraction:                                          │
│   * Medicine: "Paracetamol"                                │
│   * Frequency: "twice daily"                               │
│   * Duration: "3 days"                                     │
│ - Calculate quantity: 2 × 3 = 6 tablets                    │
│ - Lookup in database:                                      │
│   * Found: "Paracetamol 500mg Tablet"                      │
│   * Stock: 100 units ✓                                    │
│ - Suggest alternatives:                                    │
│   * "Also available as syrup"                              │
│ - Confidence: 0.95 (high)                                  │
│ - Log to Langfuse                                          │
└──────────────────┬─────────────────────────────────────────┘
                   ↓
┌────────────────────────────────────────────────────────────┐
│ USER CONFIRMATION                                          │
│ "Confirm order:                                            │
│  - Paracetamol 500mg × 6 tablets                           │
│  - Price: ₹30                                              │
│  - Alternatives: Syrup available                           │
│  [Proceed] [Change to Syrup] [Cancel]"                     │
└──────────────────┬─────────────────────────────────────────┘
                   ↓ [User clicks Proceed]
┌────────────────────────────────────────────────────────────┐
│ SAFETY & POLICY ENFORCEMENT AGENT                          │
│ (API: POST /api/v1/medicines/check-interactions)           │
│ Response fields:                                           │
│ - stockCheckResults                                        │
│ - prescriptionCheckResults                                 │
│ - drugInteractionResults                                   │
│ - dosageSafetyResults                                      │
│ - safetyAssessment                                         │
│ - riskLevel                                                │
│ - decision                                                 │
│                                                            │
│ CHECK 1: Stock Availability                                │
│ - Stock: 100 units                                         │
│ - Required: 6 units                                        │
│ - Status: ✓ PASS                                           │
│                                                            │
│ CHECK 2: Prescription Required                             │
│ - Medicine: Paracetamol 500mg                              │
│ - Prescription required: FALSE (OTC)                       │
│ - Status: ✓ PASS                                           │
│                                                            │
│ CHECK 3: Risk Level                                        │
│ - Medicine type: Analgesic (pain relief)                   │
│ - Risk level: LOW                                          │
│ - Status: ✓ PASS                                           │
│                                                            │
│ CHECK 4: Drug Interactions                                 │
│ - User's active medicines: None                            │
│ - Interactions: None                                       │
│ - Status: ✓ PASS                                           │
│                                                            │
│ CHECK 5: Dosage Validation                                 │
│ - Paracetamol max: 4000mg/day                              │
│ - User dose: 1000mg/day (500mg × 2)                        │
│ - Status: ✓ PASS                                           │
│                                                            │
│ DECISION: AUTO_APPROVE ✓                                   │ 
│ REASON: Low-risk OTC medicine, all checks passed           │
│ - Log to Langfuse with full reasoning                      │
└──────────────────┬─────────────────────────────────────────┘
                   ↓
┌────────────────────────────────────────────────────────────┐
│ ORDER AGENT                                                │
│ - Create order record: ORD_20260216_001                   │
│ - Calculate pricing:                                      │
│   * Base price: ₹30.00                                    │
│   * GST (12%): ₹3.60                                      │
│   * Delivery: FREE                                        │
│   * TOTAL: ₹33.60                                         │
│ - Calculate notification schedule:                        │
│   * Morning: 8:15 AM (after breakfast)                   │
│   * Evening: 8:15 PM (after dinner)                      │
│ - Family member: Self                                     │
│ - Show summary to user                                    │
│ - Log to Langfuse                                         │
└──────────────────┬─────────────────────────────────────────┘
                   ↓
┌────────────────────────────────────────────────────────────┐
│ USER SEES ORDER SUMMARY                                    │
│ "Order Summary:                                            │
│  Paracetamol 500mg × 6 tablets                             │
│  Total: ₹33.60                                             │
│                                                            │
│  Medication reminders:                                     │
│  🌅 8:15 AM (after breakfast)                             │
│  🌙 8:15 PM (after dinner)                                │
│                                                           │
│  [Proceed to Payment]"                                    │
└──────────────────┬────────────────────────────────────────┘
                   ↓ [User clicks Proceed to Payment]
┌────────────────────────────────────────────────────────────┐
│ PAYMENT & INVOICE AGENT                                    │
│ - Create Razorpay order                                   │
│ - Order ID: order_NXR9c8ZhZqKLbJ                          │
│ - Amount: ₹33.60 (3360 paise)                             │
│ - Open Razorpay checkout on frontend                      │
│ - User pays via UPI/Card                                  │
│ - Razorpay webhook: payment.captured                      │
│ - Verify signature ✓                                      │
│ - Update order status: PAYMENT_SUCCESSFUL                 │
│ - Generate invoice PDF: INV-2026-001.pdf                  │
│ - Upload to S3                                            │
│ - Log to Langfuse                                         │
└──────────────────┬─────────────────────────────────────────┘
                   ↓
┌────────────────────────────────────────────────────────────┐
│ SEND CONFIRMATIONS (via n8n)                               │
│                                                            │
│ EMAIL:                                                     │
│ To: rahul@example.com                                      │
│ Subject: Order Confirmed ✓                                 │
│ Attachment: invoice.pdf                                    │
│                                                            │
│ WHATSAPP:                                                  │
│ To: +919876543210                                          │
│ Message: "Order confirmed! Track: [link]"                  │
│                                                            │
│ IN-APP:                                                    │
│ Push notification: "Payment successful!"                   │
└──────────────────┬─────────────────────────────────────────┘
                   ↓
┌────────────────────────────────────────────────────────────┐
│ INVENTORY & WAREHOUSE AGENT                                │
│ - Update inventory:                                       │
│   * Paracetamol stock: 100 → 94 units                    │
│ - Check low stock: 94 > threshold (20) ✓                 │
│ - Generate warehouse fulfillment request                  │
│ - Trigger n8n webhook:                                    │
│   POST https://n8n.app/webhook/warehouse-fulfill          │
│   {                                                        │
│     "order_id": "ORD_20260216_001",                       │
│     "customer": {...},                                    │
│     "items": [{...}],                                     │
│     "priority": "standard"                                │
│   }                                                        │
│ - n8n creates picking list                                │
│ - Warehouse picks and packs                               │
│ - Status updates: PICKED → PACKED → DISPATCHED           │
│ - Log to Langfuse                                         │
└──────────────────┬─────────────────────────────────────────┘
                   ↓
┌────────────────────────────────────────────────────────────┐
│ DELIVERY TRACKING                                          │
│ - Order status: OUT_FOR_DELIVERY                          │
│ - Tracking ID: TRK123456                                  │
│ - Notify user with tracking link                          │
│ - Expected delivery: 2026-02-18                           │
└──────────────────┬─────────────────────────────────────────┘
                   ↓
┌────────────────────────────────────────────────────────────┐
│ ORDER DELIVERED ✓                                          │
│ - Update status: DELIVERED                                │
│ - Schedule feedback request for 2026-02-20 (4 days)      │
│ - Schedule refill reminder for 2026-02-18 (2 days before) │
│ - Start medication reminder notifications                 │
└────────────────────────────────────────────────────────────┘
```

---

### **SCENARIO 2: Prescription Required Medicine**

```
┌──────────────────────────────────────────────────────────┐
│ USER: "I need Azithromycin 500mg for infection"         │
└──────────────────┬───────────────────────────────────────┘
                   ↓
[Conversation Orchestrator → Medicine Extraction → ...]
                   ↓
┌────────────────────────────────────────────────────────────┐
│ SAFETY & POLICY ENFORCEMENT AGENT                          │
│ (API: POST /api/v1/medicines/check-interactions)           │
│ Response fields:                                           │
│ - stockCheckResults                                        │
│ - prescriptionCheckResults                                 │
│ - drugInteractionResults                                   │
│ - dosageSafetyResults                                      │
│ - safetyAssessment                                         │
│ - riskLevel                                                │
│ - decision                                                 │
│                                                            │
│ CHECK 1: Stock - ✓ PASS                                    │
│ CHECK 2: Prescription Required - ❌ FAIL                   │
│   - Medicine: Azithromycin 500mg                           │
│   - Prescription required: TRUE                            │
│   - User prescription: NOT UPLOADED                        │
│                                                            │
│ DECISION: REJECTED ❌                                     │
│ REASON: Prescription required but not provided            │
│ ACTION: Request prescription upload                       │
└──────────────────┬─────────────────────────────────────────┘
                   ↓
┌────────────────────────────────────────────────────────────┐
│ NOTIFY USER                                                │
│ "⚠️ Prescription Required                                 │
│                                                           │
│ Azithromycin is a prescription medicine.                  │
│ Please upload your doctor's prescription.                 │
│                                                           │
│ [Upload Prescription] [Cancel Order]"                     │
└──────────────────┬─────────────────────────────────────────┘
                   ↓ [User uploads prescription image]
┌───────────────────────────────────────────────────────────┐
│ PRESCRIPTION ANALYSIS AGENT                               │
│ - Receive image: prescription_12345.jpg                   │
│ - OCR processing (Google Vision API):                     │
│   * Extracted text: "Dr. Sharma, MH/12345..."             │
│ - Groq API structured extraction:                         │
│   {                                                       │
│     "doctor": "Dr. Sharma",                               │
│     "registration_no": "MH/12345",                        │
│     "date": "2026-02-15",                                 │
│     "medicines": [                                        │
│       {                                                   │
│         "name": "Azithromycin 500mg",                     │
│         "dosage": "1 tablet",                             │
│         "frequency": "once daily",                        │
│         "duration": "5 days"                              │
│       }                                                   │
│     ],                                                    │
│     "signature_present": true,                            │
│     "confidence": 0.92                                    │
│   }                                                       │
│ - Validation:                                             │
│   * Date valid: ✓ (< 6 months old)                        │
│   * Signature present: ✓                                 │
│   * Medicine matches order: ✓                            │
│   * Overall confidence: 0.92 (> 0.85)                     │
│ - DECISION: AUTO_VALIDATED ✓                              │
│ - Log to Langfuse                                         │
└──────────────────┬────────────────────────────────────────┘
                   ↓
┌──────────────────────────────────────────────────────────┐
│ SAFETY AGENT RE-CHECK                                     │
│ - Prescription: ✓ VALID                                   │
│ - Risk level: HIGH (Antibiotic)                           │
│ - DECISION: PENDING_PHARMACIST_APPROVAL                   │
│ - Add to pharmacist queue                                 │
│ - Notify pharmacist                                       │
│ - Notify user: "Under review, 2-4 hours"                  │
└──────────────────┬────────────────────────────────────────┘
                   ↓
┌───────────────────────────────────────────────────────────┐
│ PHARMACIST AGENT                                          │
│ - Dashboard alert: New order for review                   │
│ - Pharmacist reviews:                                     │
│   * Prescription ✓                                        │
│   * Patient history ✓                                     │
│   * AI recommendation: APPROVE                            │
│ - Pharmacist clicks: [✅ Approve]                         │
│ - Add notes: "Prescription valid, proceed"                │
│ - Log to Langfuse                                         │
└──────────────────┬────────────────────────────────────────┘
                   ↓
┌──────────────────────────────────────────────────────────┐
│ ORDER APPROVED ✓                                         │
│ - Notify user: "Order approved! Proceed to payment"      │
│ - Continue to Order Agent → Payment → Fulfillment        │
└──────────────────────────────────────────────────────────┘
```

---

### **SCENARIO 3: Proactive Refill**

```
┌───────────────────────────────────────────────────────────┐
│ SCHEDULED JOB: Daily at 9:00 AM                           │
│ - Trigger: Proactive Refill Agent                         │
└──────────────────┬────────────────────────────────────────┘
                   ↓
┌───────────────────────────────────────────────────────────┐
│ PROACTIVE REFILL AGENT                                    │
│ - Fetch all users with order history                      │
│ - For user: Rahul Sharma                                  │
│   * Last order: 2026-01-20                                │
│   * Medicine: Amlodipine 5mg (BP medicine)                │
│   * Quantity: 30 tablets                                  │
│   * Frequency: once daily                                 │
│   * Duration: 30 days                                     │
│   * End date: 2026-02-19                                  │
│   * Days remaining: 3 days                                │
│ - TRIGGER: Refill due soon ⚠️                             │
│ - Create notification                                     │
│ - Log to Langfuse                                         │
└──────────────────┬────────────────────────────────────────┘
                   ↓
┌────────────────────────────────────────────────────────────┐
│ SEND REFILL NOTIFICATION (via n8n)                         │
│                                                            │
│ WHATSAPP:                                                  │
│ "Hi Rahul! 👋                                             │
│                                                            │
│ Your BP medicine (Amlodipine 5mg) is running low.          │
│                                                            │
│ 📦 Last order: 30 tablets on Jan 20                       │
│ ⏰ Days remaining: 3                                      │
│                                                            │
│ 🔄 Reorder now with one click?                            │
│                                                            │
│ [Reorder Same] [Modify Quantity] [Snooze]"                 │
└──────────────────┬─────────────────────────────────────────┘
                   ↓ [User clicks: Reorder Same]
┌────────────────────────────────────────────────────────────┐
│ ONE-CLICK REORDER                                          │
│ - Duplicate last order                                    │
│ - Medicine: Amlodipine 5mg × 30                           │
│ - Skip medicine extraction (already known)                │
│ - Send to Safety Agent                                    │
│ - Auto-approve (chronic medication, previously approved)  │
│ - Create order: ORD_20260216_002                          │
│ - Show order summary                                      │
│ - Proceed to payment                                      │
└──────────────────┬─────────────────────────────────────────┘
                   ↓
[Continue: Payment → Fulfillment → Delivery]
```

---