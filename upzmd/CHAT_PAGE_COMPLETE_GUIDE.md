# 💬 /Chat Page — Complete A-to-Z Documentation

> Everything that happens on the `/chat` page: every component, every automation, every API call, every agent — fully documented.

---

## Table of Contents

1. [Overview](#1-overview)
2. [Architecture Diagram](#2-architecture-diagram)
3. [Frontend Components](#3-frontend-components)
4. [State Management](#4-state-management)
5. [Frontend Services & API Calls](#5-frontend-services--api-calls)
6. [Backend Routes](#6-backend-routes)
7. [Backend Controllers](#7-backend-controllers)
8. [AI Agents & Services](#8-ai-agents--services)
9. [Order Automation Flow](#9-order-automation-flow)
10. [Voice Features](#10-voice-features)
11. [Streaming (SSE)](#11-streaming-sse)
12. [RAG — Website Context Injection](#12-rag--website-context-injection)
13. [Medicine Extraction Agent](#13-medicine-extraction-agent)
14. [Safety Agent](#14-safety-agent)
15. [Payment Integration](#15-payment-integration)
16. [Session Management](#16-session-management)
17. [Observability & Logging](#17-observability--logging)
18. [Python Agent System](#18-python-agent-system)
19. [Background Jobs](#19-background-jobs)
20. [Complete Data Flow](#20-complete-data-flow)
21. [File Reference Map](#21-file-reference-map)

---

## 1. Overview

The `/chat` page is the **primary AI-powered pharmacy assistant interface** of the KlugMed platform. It allows users to:

- **Chat with an AI pharmacy assistant** powered by Ollama (Mistral model)
- **Order medicines** through a guided step-by-step flow
- **Upload prescriptions** for medicine extraction
- **Use voice input** for hands-free interaction
- **Receive real-time streaming responses** via SSE (Server-Sent Events)
- **Get safety checks** on medicine orders (drug interactions, contraindications)
- **Pay via Razorpay or Cash on Delivery**
- **Receive order confirmations** via email and WhatsApp

**Tech Stack:**  
Frontend: React + Vite + Tailwind CSS + Zustand  
Backend: Node.js + Express + MongoDB  
AI: Ollama (Mistral) locally, Groq API (cloud fallback)  
Voice: Web Speech API (browser STT), Piper TTS, Whisper STT  

---

## 2. Architecture Diagram

```
┌────────────────────────────────────────────────────────────────┐
│                     FRONTEND (port 5173)                       │
│                                                                │
│  ┌──────────────┐  ┌──────────────────┐  ┌───────────────┐    │
│  │ ChatHistory   │  │   ChatPage.jsx   │  │ Context Panel │    │
│  │ Panel (Left)  │  │  (Center Area)   │  │   (Right)     │    │
│  │              │  │                  │  │               │    │
│  │ • Sessions   │  │ • Messages       │  │ • Order       │    │
│  │ • New Chat   │  │ • Streaming      │  │   Progress    │    │
│  │ • Delete     │  │ • Voice Input    │  │ • Cart        │    │
│  │ • Load       │  │ • Image Upload   │  │ • Safety      │    │
│  └──────────────┘  │ • Order Flow     │  │   Results     │    │
│                    │ • Prescription   │  └───────────────┘    │
│                    └──────────────────┘                        │
│                              │                                 │
│              chatService / orderAutomationService              │
└──────────────────────────────┼─────────────────────────────────┘
                               │ HTTP / SSE
┌──────────────────────────────┼─────────────────────────────────┐
│                     BACKEND (port 5000)                        │
│                              │                                 │
│  ┌───────────────────────────▼──────────────────────────────┐  │
│  │                  Chat Routes (/api/v1/chat)              │  │
│  │  /start  /message  /stream  /voice  /image  /history     │  │
│  └──────────────────────────┬───────────────────────────────┘  │
│                             │                                  │
│  ┌──────────────────────────▼──────────────────────────────┐   │
│  │                   chatController.js                      │   │
│  │  • Orchestrates all agents                               │   │
│  │  • Rate limiting, session management                     │   │
│  └──┬──────────┬──────────┬──────────┬─────────────────────┘   │
│     │          │          │          │                          │
│  ┌──▼───┐  ┌──▼───┐  ┌──▼───┐  ┌──▼──────────┐              │
│  │Convo │  │Med   │  │Safety│  │Website      │              │
│  │Agent │  │Extrac│  │Agent │  │Context(RAG) │              │
│  └──┬───┘  └──┬───┘  └──┬───┘  └──┬──────────┘              │
│     │         │         │         │                           │
│  ┌──▼─────────▼─────────▼─────────▼──────────────────────┐   │
│  │              groqService.js (Ollama wrapper)           │   │
│  │              → http://localhost:11434/api/chat         │   │
│  └───────────────────────────────────────────────────────┘    │
│                                                               │
│  ┌─────────────────────────────────────────────────────────┐  │
│  │  Order Automation Service  →  MongoDB  →  Email/WhatsApp│  │
│  └─────────────────────────────────────────────────────────┘  │
└───────────────────────────────────────────────────────────────┘
```

---

## 3. Frontend Components

### 3.1 ChatPage.jsx — Main Page Component

**File:** `medisync-frontend/src/pages/user/ChatPage.jsx` (1,351 lines)  
**Route:** `/chat` — protected via `<ProtectedRoute role="user">` inside `<MainLayout>`

**Layout:** 3-column responsive design:

| Column | Component | What It Does |
|--------|-----------|--------------|
| Left Sidebar | `ChatHistoryPanel` | Shows saved chat sessions, new chat button |
| Center | Messages + Input | AI conversation, streaming responses, voice/file input |
| Right Panel | Context/Progress | Shows order progress, cart, safety results |

**Key Functions Inside ChatPage:**

| Function | What It Does |
|----------|--------------|
| `handleSend(text)` | Sends user message — routes to `doStreamMessage()` or `doSendMessage()` |
| `doStreamMessage()` | Uses SSE streaming via `chatService.streamMessage()` |
| `doSendMessage()` | Non-streaming fallback via `chatService.sendMessage()` |
| `handleVoiceInput()` | Activates Web Speech API, transcribes voice → calls `handleSend()` |
| `handleImageUpload()` | Opens file picker, uploads prescription image |
| `handleMedicineExtraction()` | Triggers medicine extraction from conversation |
| `handleSafetyCheck()` | Triggers safety analysis on extracted medicines |
| `handlePlaceOrder()` | Creates order via order automation service |

### 3.2 ChatHistoryPanel.jsx — Left Sidebar

**File:** `medisync-frontend/src/components/chat/ChatHistoryPanel.jsx`

- Displays list of saved chat sessions
- "New Chat" button to start fresh
- Click to load a previous session
- Delete sessions
- Sessions are persisted **locally** via Zustand `persist` middleware (localStorage)

### 3.3 ChatOrderFlow.jsx — Order Automation UI

**File:** `medisync-frontend/src/components/chat/ChatOrderFlow.jsx` (808 lines)

This component contains **10 interactive step components** and the `useOrderFlow()` hook that manages the entire ordering state machine:

| Step # | Component | What Happens |
|--------|-----------|--------------|
| 1 | `GreetingOptions` | User sees 3 choices: **Order Medicine** / **Platform Issue** / **Other Questions** |
| 2 | `MedicineSelectOptions` | Shows 3 featured medicines + "Other" search option |
| 3 | `MedicineSearchResults` | Search results when user picks "Other" — live medicine search |
| 4 | `QuantitySelector` | +/- quantity picker with running subtotal display |
| 5 | `CartReview` | Full cart display with "Add Another Medicine" + "Checkout" buttons |
| 6 | `AddressForm` | Collects: Street, City, State, Pincode, Phone |
| 7 | `DeliveryOptionSelector` | Standard (free) / Express (₹50) / Same Day (₹100) |
| 8 | `PaymentMethodSelector` | Razorpay (online) / Cash on Delivery |
| 9 | `OrderSummary` | Full breakdown: items, subtotal, GST 12%, delivery fee, grand total |
| 10 | `PostOrderActions` | Post-order buttons: View Orders / Continue Shopping / Track / Invoice |

### 3.4 ChatbotWidget.jsx — Floating Widget

**File:** `medisync-frontend/src/components/layout/ChatbotWidget.jsx` (629 lines)

- Floating chat bubble available on **all pages** of the app
- If user sends order-related messages → **redirects to `/chat`** after 2 seconds
- Uses SSE streaming for responses
- Supports voice input, image upload, prescription upload
- Acts as a quick-access mini version of the full chat

### 3.5 MessageTypeRenderer — Message Display

Inline component in ChatPage.jsx that renders different response types:

| Message Type | What It Renders |
|-------------|-----------------|
| `medicine_extraction` | Table of extracted medicines with confidence bar + Proceed/Modify/Cancel buttons |
| `safety_result` | Safety check results: AUTO_APPROVE / PENDING_PHARMACIST / REJECTED states |
| `order_summary` | Order details with pricing breakdown + "Proceed to Payment" button |
| `prescription_required` | File upload prompt for prescription medicines |
| Default (text) | Plain text message with optional traceId link (visible to admin/pharmacist) |

---

## 4. State Management

### chatStore.js — Zustand Store

**File:** `medisync-frontend/src/stores/chatStore.js`  
**Persistence:** `localStorage` with key `chat-storage`

| State | Type | Purpose |
|-------|------|---------|
| `sessionId` | string | Current active session ID |
| `isOpen` | boolean | Whether chat is open |
| `messages` | array | All messages in current conversation |
| `draftMessage` | string | Unsent message text |
| `sessions` | array | All saved sessions |
| `currentSessionId` | string | Currently active session |

| Action | What It Does |
|--------|--------------|
| `setSession(id)` | Sets active session ID |
| `toggleChat()` | Opens/closes chat |
| `addMessage(msg)` | Appends message to conversation |
| `updateMessage(id, updates)` | Updates a specific message (e.g., streaming content) |
| `clearMessages()` | Clears all messages |
| `saveCurrentSession()` | Saves current conversation to sessions list |
| `loadSession(id)` | Loads a saved session |
| `deleteSession(id)` | Removes a saved session |
| `startNewChat()` | Resets everything for a fresh conversation |

---

## 5. Frontend Services & API Calls

### 5.1 chat.service.js

**File:** `medisync-frontend/src/services/chat.service.js`

| Method | HTTP | Endpoint | What It Does |
|--------|------|----------|--------------|
| `startSession()` | POST | `/chat/start` | Creates or resumes a chat session |
| `sendMessage({sessionId, message})` | POST | `/chat/message` | Sends text message (non-streaming, full response) |
| `streamMessage({sessionId, message, onDelta, onDone, onError})` | POST | `/chat/stream` | **SSE streaming** — receives tokens one by one |
| `sendVoice(formData)` | POST | `/chat/voice` | Sends voice recording for transcription + response |
| `sendImage(formData)` | POST | `/chat/image` | Sends image (prescription) for processing |
| `getHistory()` | GET | `/chat/history` | Gets all chat sessions for the user |
| `getSession(sessionId)` | GET | `/chat/session/:id` | Gets a specific session's data |

### 5.2 orderAutomation.service.js

**File:** `medisync-frontend/src/services/orderAutomation.service.js`

| Method | HTTP | Endpoint | What It Does |
|--------|------|----------|--------------|
| `searchMedicines(query)` | GET | `/order-automation/medicines/search?q=` | Search medicines by name |
| `getAllMedicines()` | GET | `/order-automation/medicines/all` | Get complete medicine list |
| `getFeaturedMedicines()` | GET | `/order-automation/medicines/featured` | Get top 3 featured medicines |
| `checkStock(medicineId, qty)` | POST | `/order-automation/stock/check` | Verify stock availability |
| `createOrder({...})` | POST | `/order-automation/order/create` | Create order from chat cart |
| `confirmPayment({...})` | POST | `/order-automation/order/confirm-payment` | Confirm Razorpay payment |

### 5.3 agent.service.js

**File:** `medisync-frontend/src/services/agent.service.js`

Available agent methods: `extractMedicines`, `performSafetyCheck`, `predictRefills`, `processPayment`, `sendNotification`, `executeChat`, `getAgentStatus`, `listAgents`, `executeWorkflow`, `getExecutionLogs`

### 5.4 useChat.js — React Query Hooks

**File:** `medisync-frontend/src/hooks/queries/useChat.js`

| Hook | Type | Purpose |
|------|------|---------|
| `useChatSession(sessionId)` | Query | Fetches session data |
| `useChatHistory(sessionId)` | Query | Fetches chat history |
| `useSendMessage()` | Mutation | Sends text/file message |
| `useSendVoice()` | Mutation | Sends voice message |
| `useCreateSession()` | Mutation | Creates new session |

---

## 6. Backend Routes

### 6.1 Chat Routes — `/api/v1/chat`

**File:** `src/routes/chatRoutes.js`

| Method | Path | Controller | Auth | Purpose |
|--------|------|-----------|------|---------|
| POST | `/start` | `startChat` | JWT | Create/resume chat session |
| POST | `/message` | `sendMessage` | JWT | Send message (non-streaming) |
| POST | `/stream` | `sendMessageStream` | JWT | Send message (SSE streaming) |
| POST | `/voice` | `sendVoiceMessage` | JWT | Voice message processing |
| POST | `/image` | `sendImageMessage` | JWT + multer | Image/prescription upload |
| GET | `/session/:sessionId` | `getSession` | JWT | Get session data |
| GET | `/history` | `getChatHistory` | JWT | Get all user sessions |
| POST | `/session/:sessionId/extract` | `extractMedicines` | JWT | Extract medicines from chat |
| POST | `/session/:sessionId/safety` | `checkSafety` | JWT | Run safety checks |
| POST | `/session/:sessionId/order` | `createOrderFromChat` | JWT | Create order from session |
| POST | `/session/:sessionId/end` | `endChat` | JWT | End conversation |
| POST | `/session/:sessionId/escalate` | `escalateToHuman` | JWT | Escalate to pharmacist |

### 6.2 Order Automation Routes — `/api/v1/order-automation`

**File:** `src/routes/orderAutomationRoutes.js`

| Method | Path | Controller | Purpose |
|--------|------|-----------|---------|
| GET | `/medicines/search` | `searchMedicines` | Search medicines |
| GET | `/medicines/all` | `getAllMedicines` | List all medicines |
| GET | `/medicines/featured` | `getFeaturedMedicines` | Featured 3 medicines |
| POST | `/stock/check` | `checkStock` | Check stock availability |
| POST | `/order/create` | `createAutomatedOrder` | Create automated order |
| POST | `/order/confirm-payment` | `confirmPayment` | Confirm Razorpay payment |
| PUT | `/order/:orderId/accept` | `acceptOrder` | Pharmacist accepts order |

### 6.3 Voice Routes — `/api/v1/voice`

**File:** `src/routes/voiceRoutes.js`

| Method | Path | Purpose |
|--------|------|---------|
| POST | `/process` | Full pipeline: Audio → Whisper → Ollama → Piper → Audio |
| POST | `/tts` | Text → Piper TTS → Audio |
| POST | `/chat` | Text → Ollama → Text |
| POST | `/transcribe` | Audio → Whisper → Text |
| GET | `/health` | Health check for all 3 voice services |

---

## 7. Backend Controllers

### chatController.js

**File:** `src/controllers/chatController.js` (658 lines)

#### `startChat(req, res)`
1. Checks if user has an active session
2. If yes → resumes it
3. If no → creates new one via `conversationAgent.startConversation(userId)`
4. Returns `{sessionId, greeting}`

#### `sendMessage(req, res)` — Non-Streaming
1. Calls `conversationAgent.continueConversation(sessionId, message, userId)`
2. Calls `medicineExtractionAgent.extractFromText(message)` — extracts any medicines mentioned
3. Calls `safetyAgent.checkOrderSafety(extractedMedicines)` — runs safety check
4. Rate-limit guard: skips extraction if conversation was rate-limited
5. Returns `{response, extractedMedicines, safetyResult}`

#### `sendMessageStream(req, res)` — SSE Streaming
1. Sets SSE headers (`Content-Type: text/event-stream`)
2. Calls `groqService.streamMessage()` — streams tokens from Ollama
3. Uses RAG: injects website context into system prompt
4. Implements `maxSteps` guard (max 5 streaming calls per session)
5. Token cap: 500, Temperature: 0.2
6. Sends events: `delta` (token), `done` (complete), `rate_limit`, `error`

#### `sendVoiceMessage(req, res)`
1. Receives transcribed text
2. Processes via `conversationAgent.handleVoiceInput()`
3. Extracts medicines from response
4. Calls `synthesizeSpeech()` (Piper TTS) → generates WAV audio
5. Returns WAV audio with text in `X-Response-Text` header

#### `sendImageMessage(req, res)`
1. Saves uploaded image to `uploads/` directory
2. Adds user message with image reference to session
3. Processes via conversation agent
4. Returns response

#### `extractMedicines(req, res)`
- Extracts all medicines from the **full conversation history** of a session

#### `checkSafety(req, res)`
- Runs `safetyAgent.checkOrderSafety()` + `safetyAgent.assessFulfillment()`
- Returns safety score, risk level, concerns, fulfillment status

#### `createOrderFromChat(req, res)`
- Creates an `Order` document from session's extracted medicines
- Runs safety check
- Calculates totals (subtotal + GST + delivery)
- Saves to MongoDB

#### `endChat(req, res)`
- Calls `conversationAgent.endConversation()`
- Generates conversation summary
- Marks session as `completed`

#### `escalateToHuman(req, res)`
- Calls `conversationAgent.escalateToHuman()`
- Sets session status to `escalated`
- Notifies pharmacist team

---

## 8. AI Agents & Services

### 8.1 Conversation Agent

**File:** `src/services/conversationAgent.js` (325 lines)  
**Class:** `ConversationAgent`

**System Prompt Personality:**
- Pharmacy-only assistant — refuses non-pharmacy queries
- Enforces strict ordering flow: greeting → medicine selection → quantity → cart → checkout → order summary
- Token limit: **80 words max** per response
- Warm, helpful, professional tone

| Method | What It Does |
|--------|--------------|
| `startConversation(userId)` | Creates session, sends greeting message |
| `continueConversation(sessionId, userMessage, userId)` | Saves user message, truncates history to **last 12 messages**, injects RAG context + extracted medicines + user info, sends to Ollama |
| `handleVoiceInput()` | Delegates to `continueConversation()` |
| `getConversationSummary()` | Uses Ollama to generate a 2-3 sentence summary |
| `endConversation()` | Marks session complete, generates summary |
| `escalateToHuman()` | Marks session as escalated |

**LLM Settings:** Temperature: 0.2, Max Tokens: 1024

### 8.2 Groq Service (Ollama Wrapper)

**File:** `src/services/groqService.js` (220 lines)  
**Class:** `GroqService`

Despite the name, this is a **drop-in replacement using local Ollama** (no cloud API key needed).

| Setting | Value |
|---------|-------|
| Model | `mistral` (configurable via `OLLAMA_MODEL` env var) |
| URL | `http://localhost:11434/api/chat` |
| Timeout | 120 seconds |

| Method | What It Does |
|--------|--------------|
| `sendMessage(messages, options)` | Non-streaming call to Ollama |
| `streamMessage(messages, options, callbacks)` | Streaming via NDJSON format — calls `onChunk`/`onComplete`/`onError` |
| `extractText(response)` | Extracts text content from response object |

### 8.3 Website Context Service (RAG)

**File:** `src/services/websiteContextService.js` (236 lines)

Provides **Retrieval-Augmented Generation** context by fetching live data:

| Data Fetched | Source |
|-------------|--------|
| Popular medicines | MongoDB `Medicine` collection |
| Categories | Aggregated from medicines |
| Inventory stats | Count, low-stock alerts |
| User order history | MongoDB `Order` collection (user-specific) |

Builds a text context string injected into the system prompt containing:
- Website features and capabilities
- Current inventory overview
- Popular medicines with **prices and stock levels**
- User's previous order history
- Step-by-step ordering instructions

---

## 9. Order Automation Flow

### 9.1 The Order Flow State Machine

**File:** `medisync-frontend/src/components/chat/ChatOrderFlow.jsx`  
**Hook:** `useOrderFlow()`

```
GREETING → MEDICINE_SELECT → QUANTITY → CART_REVIEW
    → ADDRESS → DELIVERY → PAYMENT → SUMMARY → POST_ORDER
```

### 9.2 Step-by-Step What Happens

| Step | User Action | System Action |
|------|-------------|---------------|
| 1. Greeting | Clicks "Order Medicine" | Shows medicine selection options |
| 2. Medicine Select | Picks a featured med or searches | Calls `GET /order-automation/medicines/featured` or `/search` |
| 3. Quantity | Adjusts +/- buttons | Calculates running subtotal |
| 4. Cart Review | Reviews cart, adds more or proceeds | Shows all items with prices |
| 5. Address | Fills shipping form | Validates required fields |
| 6. Delivery | Picks Standard/Express/Same Day | Adds delivery fee (₹0/₹50/₹100) |
| 7. Payment | Chooses Razorpay or COD | Prepares payment method |
| 8. Summary | Reviews final order | Shows: Items + Subtotal + GST (12%) + Delivery = Total |
| 9. Place Order | Clicks "Place Order" | `POST /order-automation/order/create` |
| 10. Post-Order | Views confirmation | Shows order ID + next action buttons |

### 9.3 Backend Order Processing

**File:** `src/services/orderAutomationService.js` (369 lines)

When `createAutomatedOrder()` is called:

1. **Validates stock** — checks each item against inventory
2. **Calculates pricing:**
   - Subtotal = sum of (price × quantity)
   - GST = 12% of subtotal
   - Delivery fee = ₹0 / ₹50 / ₹100
   - Total = Subtotal + GST + Delivery
3. **Creates Order** in MongoDB
4. **Decrements inventory** for each item
5. **Notifies pharmacists** — in-app notification
6. **Sends confirmation email** — HTML email via nodemailer (async)
7. **Sends WhatsApp invoice** — via WhatsApp API (async)

**Featured Medicines (hardcoded):**
- Augentropfen RedCare
- Aveeno
- Bepanthen

---

## 10. Voice Features

### 10.1 Frontend Voice Input (Browser)

- Uses **Web Speech API** (`SpeechRecognition` / `webkitSpeechRecognition`)
- Mic button in the input area
- Click → starts listening → `onresult` event fires → transcript sent to `handleSend()`
- Also available in `ChatbotWidget`
- No server call needed — transcription happens in the browser

### 10.2 Backend Voice Pipeline

**File:** `src/services/ollamaTTSService.js`

Three local services, **no cloud APIs required:**

| Service | URL | Technology | Purpose |
|---------|-----|-----------|---------|
| Whisper STT | `http://localhost:5003/asr` | Python faster-whisper | Audio → Text |
| Ollama LLM | `http://localhost:11434/api/chat` | Mistral model | Text → Response |
| Piper TTS | `http://localhost:5002/synthesize` | Python piper-tts | Text → Speech (WAV) |

**Full Pipeline:**
```
User records audio
  → POST /api/v1/chat/voice
    → Whisper transcribes to text
    → Ollama generates response
    → Piper synthesizes speech (WAV)
    → Returns WAV audio + text in headers
```

### 10.3 Voice Server Files

| File | What It Does |
|------|--------------|
| `automation/whisper_server.py` | Flask/FastAPI Whisper STT server on port 5003 |
| `automation/piper_server.py` | Piper TTS server on port 5002, voice: `en_US-lessac-medium` |

---

## 11. Streaming (SSE)

### How SSE Streaming Works

**Endpoint:** `POST /api/v1/chat/stream`

1. Frontend calls `chatService.streamMessage()` which opens an SSE connection
2. Backend sets headers:
   ```
   Content-Type: text/event-stream
   Cache-Control: no-cache
   Connection: keep-alive
   ```
3. Ollama streams NDJSON (newline-delimited JSON) tokens
4. Backend converts each Ollama chunk to an SSE event:
   - `event: delta` — single token of response text
   - `event: done` — complete response + metadata
   - `event: rate_limit` — rate limit reached
   - `event: error` — error occurred
5. Frontend's `onDelta` callback appends each token to the streaming message
6. Frontend's `onDone` callback finalizes the complete message

**Guard Rails:**
- Max 5 streaming calls per session (`maxSteps` guard)
- Token cap: 500 tokens per response
- Temperature: 0.2 (deterministic responses)

---

## 12. RAG — Website Context Injection

Every conversation message includes **live context** injected into the system prompt:

```
System Prompt = Base Personality Prompt
              + Website Features Context
              + Live Inventory Data (popular meds, prices, stock)
              + User Order History
              + Extracted Medicines Context
              + Ordering Instructions
```

This ensures the AI always has access to:
- Current medicine prices and stock levels
- What medicines are available
- The user's previous orders
- Platform capabilities

**File:** `src/services/websiteContextService.js`

---

## 13. Medicine Extraction Agent

**File:** `src/services/medicineExtractionAgent.js` (308 lines)  
**Class:** `MedicineExtractionAgent`

### What It Does
- Uses LLM to extract **structured medicine data** from free-text conversation
- Also handles **prescription OCR text** extraction
- Validates extracted medicines against the database via **fuzzy matching** (regex)

### Extracted Data Structure
```json
{
  "name": "Paracetamol",
  "dosage": "500mg",
  "quantity": 2,
  "form": "tablet",
  "frequency": "twice daily",
  "confidence": 0.92
}
```

### How It Works
1. Takes conversation text or OCR text as input
2. Sends to LLM with extraction-specific prompt
3. LLM returns structured JSON
4. Validates each medicine against MongoDB `Medicine` collection
5. Fuzzy matches names using regex `Medicine.find({ name: { $regex: ... } })`

**LLM Settings:** Model: `llama-3.1-8b-instant`, Temperature: 0.3, Max Tokens: 512

---

## 14. Safety Agent

**File:** `src/services/safetyAgent.js` (323 lines)  
**Class:** `SafetyAgent`

### What It Checks
- **Drug interactions** between medicines in the order
- **Contraindications** based on patient profile
- **Dosage warnings** for unusual quantities
- **Duplicate medications**
- **Age-related concerns**
- **Prescription requirements**

### Output Structure
```json
{
  "safetyScore": 85,
  "overallRisk": "low",
  "concerns": ["Mild interaction between Drug A and Drug B"],
  "requiresPharmacistReview": false,
  "canFulfill": true
}
```

### Risk Levels
| Score | Risk Level | Action |
|-------|-----------|--------|
| 80-100 | safe | AUTO_APPROVE — order proceeds |
| 60-79 | low | AUTO_APPROVE with warnings |
| 40-59 | medium | PENDING_PHARMACIST — needs review |
| 20-39 | high | PENDING_PHARMACIST — needs review |
| 0-19 | critical | REJECTED — order blocked |

### Patient Context Gathered
- Age, Gender
- Known allergies
- Medical history
- Current medications
- Pregnancy status

**LLM Settings:** Temperature: 0.1 (highly deterministic), Max Tokens: 3072

---

## 15. Payment Integration

### Razorpay

- **Client-side SDK:** `window.Razorpay`
- **Test Key:** `rzp_test_SK3yNBLIFAKi90`

### Payment Flow
```
User clicks "Place Order"
  → orderAutomationService.createOrder() — POST /order-automation/order/create
    → If Razorpay selected:
        → openRazorpay() — opens Razorpay checkout modal
          → On success: orderAutomationService.confirmPayment()
            → POST /order-automation/order/confirm-payment
          → On dismiss: Falls back to COD
    → If COD selected:
        → Order created with status "pending"
```

---

## 16. Session Management

### MongoDB Schema — ChatSession

**File:** `src/services/chatSessionService.js`

```javascript
{
  userId: ObjectId,           // Reference to User
  sessionId: String,          // Unique session identifier
  conversationHistory: [{     // Array of messages
    role: 'user' | 'assistant' | 'system',
    content: String,
    timestamp: Date,
    metadata: {}
  }],
  context: {
    currentOrder: {},         // Current order in progress
    extractedMedicines: [],   // Medicines detected in conversation
    userPreferences: {},      // User preferences
    deliveryAddress: {}       // Saved address
  },
  status: 'active' | 'completed' | 'abandoned' | 'escalated',
  summary: String,            // AI-generated conversation summary
  outcome: {
    orderPlaced: Boolean,
    orderId: String,
    escalatedToHuman: Boolean
  }
}
```

### Session Lifecycle
```
created (active) → user chatting → completed (endChat)
                                  → abandoned (24h timeout)
                                  → escalated (escalateToHuman)
```

---

## 17. Observability & Logging

### Agent Logger

**File:** `src/utils/agentLogger.js`

Logs every agent action to MongoDB `AgentLog` collection:

| Field | What It Captures |
|-------|-----------------|
| `agent` | Agent name (conversation, extraction, safety) |
| `action` | Action performed |
| `input` | What was sent to the agent |
| `output` | What the agent returned |
| `sessionId` | Chat session ID |
| `userId` | User ID |
| `duration` | How long it took (ms) |
| `success` | Boolean |
| `error` | Error details if failed |
| `metadata` | Additional context |

### Langfuse (Placeholder)

**File:** `src/services/langfuseService.js`

- Intended for Langfuse trace/generation logging
- Currently just logs to console (not fully implemented)
- Trace IDs are visible to admin/pharmacist roles in chat messages via `message.traceId`

---

## 18. Python Agent System

### Chat Listener

**File:** `Agents/orchestrator/chat_listener.py`  
**Class:** `ChatListener`

- Polls `/chat/history` API every **5 seconds**
- Detects new user messages
- Forwards them to a `Dispatcher` (agent orchestrator)
- Enables the Python agent system to react to chat events

### Groq Client

**File:** `Agents/core/groq_client.py`  
**Class:** `GroqClient`

Uses Groq cloud API for:
- Chat completions
- Audio transcription
- **Intent classification** — detects user intent:

| Intent | Example |
|--------|---------|
| `ORDER_MEDICINE` | "I want to order paracetamol" |
| `check_inventory` | "Do you have aspirin?" |
| `restock_item` | "Restock ibuprofen" |
| `confirm_order` | "Yes, confirm my order" |
| `cancel_order` | "Cancel my order" |
| `track_order` | "Where is my order?" |
| `generate_invoice` | "Send me the invoice" |
| `send_email` | "Email me the receipt" |
| `send_whatsapp` | "WhatsApp me the details" |
| `set_refill` | "Set up auto-refill" |
| `analyze_prescription` | "Check my prescription" |
| `low_stock_alert` | "Low stock warning" |

### Python Agents

**Directory:** `Agents/agents/`

| Agent | Purpose |
|-------|---------|
| `base_agent` | Base class for all agents |
| `order_agent` | Handles order operations |
| `inventory_agent` | Checks inventory, stock levels |
| `prescription_agent` | Analyzes prescription images |
| `refill_agent` | Manages auto-refill schedules |
| `notification_agent` | Sends notifications |
| `email_agent` | Sends email notifications |
| `whatsapp_agent` | Sends WhatsApp messages |
| `invoice_agent` | Generates invoices |

---

## 19. Background Jobs

| Job | What It Does | Trigger |
|-----|-------------|---------|
| `cleanupAbandonedSessions()` | Marks sessions as "abandoned" after 24h inactivity | Available but not confirmed on cron |
| `ChatListener` (Python) | Polls chat history every 5 seconds | Continuous polling |
| Order confirmation email | Sends HTML email after order creation | Async fire-and-forget |
| WhatsApp invoice | Sends WhatsApp message after order | Async fire-and-forget |
| Pharmacist notification | In-app notification when new order arrives | Async |
| Order acceptance email | Email sent when pharmacist accepts order | Async fire-and-forget |

---

## 20. Complete Data Flow

```
User types/speaks on /chat page
│
├── TEXT INPUT: handleSend() → doStreamMessage()
│   │
│   ├── chatService.streamMessage()
│   │   → POST /api/v1/chat/stream (SSE connection)
│   │   │
│   │   ├── chatController.sendMessageStream()
│   │   │   ├── 1. ChatSessionService.addMessage(user message) — save to MongoDB
│   │   │   ├── 2. websiteContextService.getWebsiteContext() — RAG injection
│   │   │   ├── 3. groqService.streamMessage() — Ollama Mistral (NDJSON streaming)
│   │   │   ├── 4. SSE events sent: delta → delta → ... → done
│   │   │   └── 5. ChatSessionService.addMessage(assistant response) — save response
│   │   │
│   │   └── Frontend handles events:
│   │       ├── onDelta: append token to streaming message
│   │       └── onDone: finalize message, update store
│   │
│   └── NON-STREAMING FALLBACK: chatService.sendMessage()
│       → POST /api/v1/chat/message
│       ├── conversationAgent.continueConversation()
│       ├── medicineExtractionAgent.extractFromText()
│       └── safetyAgent.checkOrderSafety()
│
├── VOICE INPUT: Web Speech API → transcript → handleSend(transcript)
│   Backend voice:
│   → POST /api/v1/chat/voice
│   → Whisper STT → Ollama → Piper TTS → WAV audio response
│
├── IMAGE/PRESCRIPTION: Upload modal → prescriptionService.upload()
│   → chatService.sendMessage("I uploaded a prescription")
│   → Server processes image, extracts medicines
│
└── ORDER FLOW: useOrderFlow() hook (frontend state machine)
    │
    ├── GREETING → MEDICINE_SELECT → QUANTITY → CART_REVIEW
    │   Data: orderAutomationService.getFeaturedMedicines() / searchMedicines()
    │
    ├── → ADDRESS → DELIVERY → PAYMENT → SUMMARY
    │
    └── → PLACE ORDER
        │ orderAutomationService.createOrder()
        │ → POST /api/v1/order-automation/order/create
        │   ├── Validates stock
        │   ├── Calculates: subtotal + GST (12%) + delivery fee
        │   ├── Creates Order in MongoDB
        │   ├── Decrements inventory
        │   ├── Notifies pharmacists (in-app)
        │   ├── Sends confirmation email (async)
        │   └── Sends WhatsApp invoice (async)
        │
        └── PAYMENT
            ├── Razorpay → confirmPayment() → POST /order-automation/order/confirm-payment
            └── COD → order status "pending"
```

---

## 21. File Reference Map

### Frontend Files

| File | Purpose |
|------|---------|
| `medisync-frontend/src/pages/user/ChatPage.jsx` | Main chat page (1,351 lines) |
| `medisync-frontend/src/components/chat/ChatHistoryPanel.jsx` | Left sidebar - session history |
| `medisync-frontend/src/components/chat/ChatOrderFlow.jsx` | Order flow steps (808 lines) |
| `medisync-frontend/src/components/layout/ChatbotWidget.jsx` | Floating chat widget (629 lines) |
| `medisync-frontend/src/stores/chatStore.js` | Zustand state management |
| `medisync-frontend/src/services/chat.service.js` | Chat API service |
| `medisync-frontend/src/services/orderAutomation.service.js` | Order automation API service |
| `medisync-frontend/src/services/agent.service.js` | Agent API service |
| `medisync-frontend/src/hooks/queries/useChat.js` | React Query hooks |

### Backend Files

| File | Purpose |
|------|---------|
| `src/routes/chatRoutes.js` | Chat API routes |
| `src/routes/orderAutomationRoutes.js` | Order automation routes |
| `src/routes/voiceRoutes.js` | Voice pipeline routes |
| `src/controllers/chatController.js` | Chat controller (658 lines) |
| `src/services/conversationAgent.js` | Conversation agent (325 lines) |
| `src/services/groqService.js` | Ollama LLM wrapper (220 lines) |
| `src/services/medicineExtractionAgent.js` | Medicine extraction (308 lines) |
| `src/services/safetyAgent.js` | Safety checks (323 lines) |
| `src/services/websiteContextService.js` | RAG context provider (236 lines) |
| `src/services/chatSessionService.js` | Session CRUD + MongoDB schema |
| `src/services/orderAutomationService.js` | Order processing (369 lines) |
| `src/services/ollamaTTSService.js` | Voice pipeline (TTS/STT) |
| `src/utils/agentLogger.js` | Agent action logging |
| `src/services/langfuseService.js` | Observability (placeholder) |

### Voice/Automation Files

| File | Purpose |
|------|---------|
| `automation/whisper_server.py` | Whisper STT server (port 5003) |
| `automation/piper_server.py` | Piper TTS server (port 5002) |

### Python Agent Files

| File | Purpose |
|------|---------|
| `Agents/orchestrator/chat_listener.py` | Polls chat for new messages |
| `Agents/core/groq_client.py` | Groq API client + intent classifier |
| `Agents/agents/` | All Python agents (order, inventory, etc.) |

---

## LLM Configuration Summary

| Context | Model | Temp | Max Tokens | Purpose |
|---------|-------|------|-----------|---------|
| Conversation | Ollama Mistral | 0.2 | 1024 | Chat responses |
| Streaming | Ollama Mistral | 0.2 | 500 | SSE streaming responses |
| Extraction | llama-3.1-8b-instant | 0.3 | 512 | Medicine extraction from text |
| Safety | Ollama Mistral | 0.1 | 3072 | Safety analysis |
| Summary | Ollama Mistral | 0.2 | 512 | Conversation summaries |

---

*Last updated: February 28, 2026*
