# KlugMed — LangChain + Langfuse Architecture Guide

> Complete documentation of how the AI Agent Workflow operates, including LangChain orchestration, Langfuse observability, model interactions, API call chains, and data pipelines.

---

## Table of Contents

1. [Architecture Overview](#1-architecture-overview)
2. [LangChain — Agent Orchestration](#2-langchain--agent-orchestration)
3. [Langfuse — Observability & Tracing](#3-langfuse--observability--tracing)
4. [AI Models & LLM Providers](#4-ai-models--llm-providers)
5. [Agent Topology — All 22 Nodes](#5-agent-topology--all-22-nodes)
6. [Connection Matrix — All 38 Edges](#6-connection-matrix--all-38-edges)
7. [Data Pipelines (End-to-End Flows)](#7-data-pipelines-end-to-end-flows)
8. [API Call Chain — How Services Talk to Each Other](#8-api-call-chain--how-services-talk-to-each-other)
9. [Infrastructure & Databases](#9-infrastructure--databases)
10. [Integration Layer — Agents ↔ Langfuse](#10-integration-layer--agents--langfuse)
11. [Production Features & Status](#11-production-features--status)
12. [API Endpoints](#12-api-endpoints)
13. [Dashboard Page — `/langfuse-langchain`](#13-dashboard-page--langfuse-langchain)

---

## 1. Architecture Overview

KlugMed is an **AI-powered pharmacy management system** with a multi-agent architecture.  
Instead of a single monolithic AI, it uses **specialized agents** that each handle one responsibility:

```
┌─────────────────────────────────────────────────────────────────────┐
│                        USER INPUT                                  │
│        (text / voice / prescription image / barcode)               │
└───────┬─────────────┬────────────────┬────────────────┬────────────┘
        │             │                │                │
        ▼             ▼                ▼                ▼
   ┌─────────┐  ┌──────────┐   ┌────────────┐   ┌──────────┐
   │  STT    │  │ Prescr.  │   │  Symptom   │   │ Barcode  │
   │(Whisper)│  │   OCR    │   │ Consult.   │   │ Scanner  │
   └────┬────┘  │ (Gemini) │   │ (Ollama)   │   │          │
        │       └─────┬────┘   └──────┬─────┘   └─────┬────┘
        ▼             │               │                │
   ┌─────────────────────────────────────────────────────────────┐
   │              CONVERSATION ORCHESTRATOR (Ollama Mistral)     │
   │     ← Classifies intent, routes to the right sub-agent →   │
   └──────────┬──────────┬─────────────────┬─────────────────────┘
              │          │                 │
              ▼          ▼                 ▼
   ┌──────────────┐ ┌────────────┐  ┌──────────────────┐
   │  Medicine    │ │  Safety &  │  │  Order Agent     │
   │  Extraction  │ │  Policy    │  │  (Cart + Payment)│
   │  Agent       │ │  Agent     │  │                  │
   └──────┬───────┘ └─────┬──────┘  └────────┬─────────┘
          │               │                  │
          │      ┌────────┴────────┐         │
          │      │ Pharmacist HITL │         │
          │      │ (Human Review)  │         │
          │      └────────┬────────┘         │
          ▼               ▼                  ▼
   ┌───────────────────────────────────────────────────────┐
   │                 MongoDB Atlas                          │
   │   (medicines, orders, users, prescriptions, sessions) │
   └──────────────────────────┬────────────────────────────┘
                              │
                      ┌───────┴───────┐
                      │ Notifications │──→ WhatsApp, n8n
                      │ + Refill Agent│
                      └───────────────┘
```

**Key Principle:** Each agent is a **separate service file** that can be independently tested, traced, and debugged.

---

## 2. LangChain — Agent Orchestration

### 2.1 What is LangChain (in this project)?

LangChain provides the **orchestration pattern** — the way agents are chained together, how tools are invoked, and how memory persists across conversation turns.

In KlugMed, we implement LangChain-style architecture using **custom agent services** (not the LangChain npm package directly). Each agent follows the LangChain paradigm:

| Concept         | Implementation                                     |
|-----------------|-----------------------------------------------------|
| **LLM Provider**| Ollama (Mistral) + Gemini API (6-model fallback)    |
| **Agent Tools** | Medicine lookup, OCR, safety check, symptom analysis |
| **Memory**      | MongoDB-backed conversation buffer (`ConversationHistory` model) |
| **Chains**      | `UserInput → Orchestrator → SubAgent → DB → Response` |
| **Prompts**     | Inline system prompts per agent, hardcoded in service files |

### 2.2 LLM Providers

| Provider     | Type   | Model                   | URL                         | Usage                                |
|-------------|--------|-------------------------|-----------------------------|--------------------------------------|
| **Ollama**  | Local  | `mistral`               | `http://localhost:11434`    | Conversation, extraction, safety, symptom |
| **Gemini**  | Cloud  | 6-model fallback chain  | `generativelanguage.googleapis.com` | Prescription OCR (image → text)      |
| **Groq**    | Cloud  | `llama3-70b`            | `api.groq.com`              | Planned — not yet active             |

#### Gemini 6-Model Fallback Chain

When the primary Gemini model fails (rate limit, quota, etc.), the system automatically tries the next model:

```
gemini-2.5-flash-lite
    ↓ (fail?)
gemini-2.5-flash
    ↓ (fail?)
gemini-2.0-flash
    ↓ (fail?)
gemini-2.0-flash-001
    ↓ (fail?)
gemini-2.0-flash-lite
    ↓ (fail?)
gemini-2.0-flash-lite-001
```

### 2.3 Agent Tools

These are the callable "tools" each agent can invoke, analogous to LangChain Tool definitions:

| Tool Name               | Description                                          | Source File                             |
|--------------------------|------------------------------------------------------|-----------------------------------------|
| **Medicine Search**      | Fuzzy search medicines in MongoDB by name, salt, brand | `src/services/medicineExtractionAgent.js` |
| **Prescription OCR**     | Gemini vision API → text → parse medicines           | `src/services/prescriptionOcrService.js`  |
| **Safety Check**         | Drug interactions, dosage limits, prescription rules | `src/services/safetyAgent.js`             |
| **Symptom Analysis**     | Age + symptoms + allergies → AI medicine suggestion  | `src/services/symptomConsultService.js`   |
| **Dosage Info**          | Ollama enrichment of OCR results with dosage details | `src/services/prescriptionOcrService.js`  |
| **Inventory Lookup**     | Stock check, low-stock alert, warehouse status       | `src/controllers/pharmacistController.js` |

### 2.4 Agent Memory

```
Type:        MongoDB-backed ConversationBufferMemory
Model:       ConversationHistory (Mongoose schema)
Persistent:  ✅ Yes — survives server restarts
Per-User:    ✅ Each user has their own conversation history
```

### 2.5 Chains & Workflows

These are the sequential processing chains (like LangChain LCEL chains):

1. **Conversation Chain:** `UserInput → STT → Orchestrator → Ollama → Response → TTS → Avatar`
2. **OCR Chain:** `Image → Gemini OCR → Parse → MongoDB Match → Ollama Dosage → Cart`
3. **Order Chain:** `Cart → Safety Check → Pharmacist HITL → Order Create → Payment → Notification`
4. **Symptom Chain:** `Symptoms → Ollama Analysis → MongoDB Match → Safety → Cart`

### 2.6 Prompt Management

| Property       | Value                    |
|---------------|--------------------------|
| Location      | Inline in service files   |
| Versioning    | Not enabled (planned)     |
| System Prompt | `conversationAgent.js`    |
| OCR Prompt    | `prescriptionOcrService.js` |
| Symptom Prompt| `symptomConsultService.js` |

---

## 3. Langfuse — Observability & Tracing

### 3.1 What is Langfuse?

Langfuse is the **observability platform** for AI applications. It traces every LLM call, agent decision, and data flow so you can:

- Debug why an agent gave a specific response
- Track latency of each LLM call
- Monitor token usage and cost
- Replay conversation sessions

### 3.2 Platform Configuration

| Property   | Value                                |
|-----------|--------------------------------------|
| Server    | `https://cloud.langfuse.com`         |
| Type      | Cloud-hosted SaaS                    |
| Database  | PostgreSQL (Langfuse-managed)        |
| SDK       | `langfuse` npm package (placeholder) |
| Status    | Placeholder service running          |

### 3.3 Environment Keys

```env
LANGFUSE_PUBLIC_KEY=pk-lf-...   # Set in .env
LANGFUSE_SECRET_KEY=sk-lf-...   # Set in .env
LANGFUSE_BASE_URL=https://cloud.langfuse.com
```

### 3.4 SDK Integration

The Langfuse service lives at `src/services/langfuseService.js`. Currently it's a **placeholder** that:
- Initializes the Langfuse client with env keys
- Exposes `trace()`, `span()`, `generation()` helper methods
- Is imported by agent services to log their operations

### 3.5 Instrumentation — What Gets Tracked

| Feature                | Status    | Via                         |
|-----------------------|-----------|-----------------------------|
| LLM Calls             | Tracked   | `langfuseService.generation()` |
| Agent Decisions        | Tracked   | `langfuseService.span()`      |
| Conversation Sessions  | Tracked   | `langfuseService.trace()`     |
| Token Usage            | Tracked   | Ollama response metadata      |
| Latency                | Tracked   | Start/end timestamps          |
| Error Rates            | Tracked   | Try/catch + status codes      |
| User Feedback          | Tracked   | Score endpoint                 |
| Model Comparisons      | Logged    | Gemini fallback chain logs     |

### 3.6 Trace Architecture

```
Trace (per conversation turn)
├── Span: Intent Classification
│   └── Generation: Ollama LLM call
├── Span: Medicine Extraction (if order intent)
│   ├── Generation: Ollama NLP extraction
│   └── Span: MongoDB fuzzy search
├── Span: Safety Check
│   └── Generation: Ollama drug interaction
└── Span: Response Formatting
```

---

## 4. AI Models & LLM Providers

### 4.1 Ollama (Local LLM)

```
URL:       http://localhost:11434
Model:     mistral (7B parameters)
API:       POST /api/generate  |  POST /api/chat
Latency:   ~200–800ms per request
Used by:   conversation_orchestrator, medicine_extraction,
           symptom_consult, safety_agent, prescription_ocr (dosage)
```

**How Ollama is called:**

```javascript
// src/services/conversationAgent.js (simplified)
const response = await axios.post(`${OLLAMA_URL}/api/generate`, {
  model: 'mistral',
  prompt: systemPrompt + userMessage,
  stream: false,
  options: { temperature: 0.3, num_predict: 500 }
});
const aiResponse = response.data.response;
```

### 4.2 Gemini API (Cloud Vision)

```
URL:       https://generativelanguage.googleapis.com/v1beta
Auth:      API key in query string (?key=...)
Models:    6-model fallback chain (see §2.2)
Used by:   prescription_ocr (image → text)
```

**How Gemini is called:**

```javascript
// src/services/prescriptionOcrService.js (simplified)
const response = await axios.post(
  `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${API_KEY}`,
  {
    contents: [{
      parts: [
        { text: "Extract all medicine names from this prescription..." },
        { inline_data: { mime_type: "image/jpeg", data: base64Image } }
      ]
    }]
  }
);
```

---

## 5. Agent Topology — All 22 Nodes

| #  | ID                        | Label                     | Type          | Category        | Status Source           |
|----|---------------------------|---------------------------|---------------|-----------------|--------------------------|
| 1  | `user_input`              | User Input                | entry         | input           | Always On               |
| 2  | `conversation_orchestrator`| Conversation Orchestrator | agent         | core            | Ollama ping             |
| 3  | `medicine_extraction`     | Medicine Extraction Agent | agent         | nlp             | Ollama ping             |
| 4  | `symptom_consult`         | Symptom Consultation      | agent         | nlp             | Ollama ping             |
| 5  | `prescription_ocr`        | Prescription OCR          | agent         | vision          | Gemini key check        |
| 6  | `barcode_scanner`         | Barcode Scanner           | agent         | vision          | Always healthy          |
| 7  | `safety_agent`            | Safety & Policy Agent     | agent         | safety          | Ollama ping             |
| 8  | `order_agent`             | Order Agent               | agent         | order           | Always healthy          |
| 9  | `inventory`               | Inventory & Warehouse     | service       | order           | Always healthy          |
| 10 | `notification_agent`      | Notification Agent        | service       | communication   | Always healthy          |
| 11 | `refill_agent`            | Proactive Refill Agent    | agent         | automation      | Always healthy          |
| 12 | `tts`                     | Text-to-Speech            | service       | voice           | Piper TTS ping          |
| 13 | `stt`                     | Speech-to-Text            | service       | voice           | Whisper ping            |
| 14 | `ai_avatar`               | AI Avatar                 | service       | voice           | Avatar server ping      |
| 15 | `pharmacist_agent`        | Pharmacist Agent (HITL)   | human         | hitl            | Always healthy          |
| 16 | `mongodb`                 | MongoDB Atlas             | datastore     | infrastructure  | Mongoose readyState     |
| 17 | `langfuse`                | Langfuse Observability    | observability | infrastructure  | Env key check           |
| 18 | `ollama`                  | Ollama LLM                | model         | model           | Direct ping             |
| 19 | `gemini`                  | Gemini API                | model         | model           | API key validation      |
| 20 | `whatsapp`                | WhatsApp                  | integration   | communication   | Env key check           |
| 21 | `razorpay`                | Razorpay                  | integration   | payment         | Env key check           |
| 22 | `n8n`                     | n8n Workflows             | integration   | automation      | Env key check           |

### Node Health Check Methods

The `/api/v1/observability/agent-workflow` endpoint performs **live health checks** on every request:

```javascript
// All checks run in parallel via Promise.all
const [ollamaPing, ttsPing, whisperPing, avatarPing, geminiHealth, mongoState] = await Promise.all([
  ping('http://localhost:11434/api/tags'),     // Ollama
  ping('http://localhost:5002/health'),         // Piper TTS
  ping('http://localhost:5003/health'),         // Whisper STT
  ping('http://localhost:8000/health'),         // AI Avatar
  checkGeminiKey(),                              // Gemini API key validation
  Promise.resolve(mongoose.connection.readyState) // MongoDB
]);
```

---

## 6. Connection Matrix — All 38 Edges

Each edge represents a **data flow** between two nodes:

### By Type

| Type            | Count | Description                              |
|-----------------|-------|------------------------------------------|
| `primary`       | 4     | User → first-contact agents              |
| `voice`         | 4     | Audio pipeline (STT ↔ TTS ↔ Avatar)     |
| `agent`         | 8     | Agent → Agent routing                    |
| `model`         | 6     | Agent → LLM inference calls             |
| `data`          | 7     | Agent → MongoDB                          |
| `integration`   | 3     | Agent → external APIs                    |
| `hitl`          | 3     | Human-in-the-loop flows                  |
| `observability` | 6     | Agent → Langfuse traces                  |

### Key Edges (Critical Path)

```
user_input  ──→  conversation_orchestrator   (text/voice message)
user_input  ──→  prescription_ocr            (prescription image)
user_input  ──→  barcode_scanner             (barcode scan)
user_input  ──→  symptom_consult             (symptom description)

conversation_orchestrator ──→ ollama         (LLM inference)
conversation_orchestrator ──→ medicine_extraction (order intent)
conversation_orchestrator ──→ tts            (bot response → speech)

prescription_ocr ──→ gemini                  (image → text OCR)
prescription_ocr ──→ ollama                  (dosage enrichment)
prescription_ocr ──→ mongodb                 (inventory match)

safety_agent ──→ order_agent                 (approved medicines)
safety_agent ──→ pharmacist_agent            (flagged for review)
safety_agent ──→ ollama                      (drug interaction check)

order_agent ──→ mongodb                      (create order)
order_agent ──→ razorpay                     (payment initiation)
order_agent ──→ notification_agent           (order confirmation)

notification_agent ──→ whatsapp              (WhatsApp alerts)
notification_agent ──→ n8n                   (automation workflows)
```

---

## 7. Data Pipelines (End-to-End Flows)

### Pipeline 1: Conversation Pipeline 💬

**Description:** User text/voice → AI response → avatar lip-sync

```
User Input → STT (voice) → Conversation Orchestrator → Ollama → Response
                                                           ↓
                                                         TTS → AI Avatar
```

**Nodes involved:** `user_input` → `stt` → `conversation_orchestrator` → `ollama` → `tts` → `ai_avatar`

### Pipeline 2: Prescription OCR Pipeline 📋

**Description:** Upload prescription image → Gemini reads it → match medicines in DB → Ollama adds dosage info → auto-add to cart

```
User uploads image
    ↓
Gemini OCR (6-model fallback) → extracts medicine names
    ↓
MongoDB fuzzy search → matches to inventory
    ↓
Ollama → enriches with dosage information
    ↓
Auto-add to cart
```

**Nodes involved:** `user_input` → `prescription_ocr` → `gemini` → `mongodb` → `ollama` → `order_agent`

### Pipeline 3: Order Pipeline 🛒

**Description:** Medicines selected → safety check → pharmacist review (if flagged) → create order → payment → notifications

```
Medicine Extraction → Safety Agent
                        ↓
                  ┌─ Approved ─→ Order Agent → MongoDB → Razorpay → Notification
                  └─ Flagged ──→ Pharmacist HITL → (approve/reject) → Order Agent
```

**Nodes involved:** `medicine_extraction` → `safety_agent` → `pharmacist_agent` → `order_agent` → `mongodb` → `razorpay` → `notification_agent`

### Pipeline 4: Symptom Consultation Pipeline 🩺

**Description:** User describes symptoms → collect age & allergies → AI suggests medicines → match inventory → add to cart

```
User describes symptoms
    ↓
Ollama analyzes → suggests generic medicines
    ↓
MongoDB → finds matching inventory items
    ↓
Safety Agent → checks interactions
    ↓
Add to cart
```

**Nodes involved:** `user_input` → `symptom_consult` → `ollama` → `mongodb` → `safety_agent`

### Pipeline 5: Proactive Refill Pipeline 🔄

**Description:** Daily cron job (9 AM) → checks which users' medicines might be running out → sends refill reminders

```
Cron Job (9 AM daily)
    ↓
Refill Agent → checks order history + medicine duration
    ↓
Notification Agent → sends reminders
    ↓
WhatsApp / n8n → delivers to user
```

**Nodes involved:** `refill_agent` → `notification_agent` → `whatsapp` → `n8n`

---

## 8. API Call Chain — How Services Talk to Each Other

### 8.1 Internal API Calls

```
Frontend (React, port 5173)
    │
    │  HTTP/REST
    ▼
Backend (Express, port 5000)
    │
    ├──→ Ollama  (port 11434)  — POST /api/generate, POST /api/chat
    ├──→ Gemini  (cloud)       — POST /v1beta/models/{model}:generateContent
    ├──→ MongoDB (Atlas cloud) — Mongoose ODM queries
    ├──→ Piper TTS (port 5002) — POST /synthesize
    ├──→ Whisper STT (port 5003)— POST /transcribe
    └──→ AI Avatar (port 8000) — POST /speak, GET /health
```

### 8.2 Frontend → Backend API Routes

| Route                                  | Method | Purpose                              |
|----------------------------------------|--------|--------------------------------------|
| `/api/v1/chat/message`                 | POST   | Send chat message                    |
| `/api/v1/chat/ocr`                     | POST   | Upload prescription image            |
| `/api/v1/chat/symptom-consult`         | POST   | Start symptom consultation           |
| `/api/v1/orders`                       | POST   | Create order                         |
| `/api/v1/medicines`                    | GET    | List/search medicines                |
| `/api/v1/observability/agent-workflow` | GET    | Get agent topology for dashboard     |
| `/api/v1/observability/traces`         | GET    | Get Langfuse traces                  |

### 8.3 Backend → External Service Calls

```
conversationAgent.js ──POST──→ http://localhost:11434/api/generate
                               { model: "mistral", prompt: "...", stream: false }

prescriptionOcrService.js ──POST──→ https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent?key=...
                                    { contents: [{ parts: [{ text }, { inline_data }] }] }

prescriptionOcrService.js ──POST──→ http://localhost:11434/api/generate
                                    { model: "mistral", prompt: "Add dosage info for..." }

symptomConsultService.js ──POST──→ http://localhost:11434/api/generate
                                   { model: "mistral", prompt: "Suggest medicines for symptoms..." }

safetyAgent.js ──POST──→ http://localhost:11434/api/generate
                          { model: "mistral", prompt: "Check drug interactions for..." }
```

### 8.4 The Agent Workflow API Endpoint

The dashboard page calls **one endpoint** that returns the entire system topology:

```
GET /api/v1/observability/agent-workflow

Response: {
  success: true,
  data: {
    nodes:              [...22 nodes],
    edges:              [...38 edges],
    apiKeys:            {...5 API key health checks},
    categories:         [...13 categories],
    pipelines:          [...5 pipeline definitions],
    infrastructure:     { backend, memory, databases, storage, deployment },
    langchain:          { llmProviders, agentTools, memory, chains, prompts },
    langfuseSetup:      { platform, keys, sdk, instrumentation },
    integrationLayer:   { flow, components, missing },
    productionFeatures: [...8 feature statuses],
    meta:               { counts, timestamp }
  }
}
```

This single endpoint runs **6 parallel health checks** (Ollama, TTS, STT, Avatar, Gemini, MongoDB) and assembles the complete system state.

---

## 9. Infrastructure & Databases

### 9.1 Backend Runtime

| Property    | Value                     |
|-------------|---------------------------|
| Runtime     | Node.js v20+              |
| Framework   | Express.js                |
| Port        | 5000                       |
| Environment | development                |

### 9.2 Frontend

| Property    | Value                     |
|-------------|---------------------------|
| Framework   | React 19 + Vite           |
| CSS         | Tailwind CSS v4           |
| Port        | 5173 (dev)                |
| Deployment  | Vercel (configured)       |

### 9.3 Databases

| Database     | Status    | Purpose                              |
|-------------|-----------|--------------------------------------|
| **MongoDB Atlas** | Connected | Primary datastore — medicines, orders, users, sessions |
| **PostgreSQL**    | Not set   | Required for Langfuse self-hosting   |
| **Redis**         | Not set   | Planned for session caching          |

### 9.4 Services Port Map

| Service        | Port  | Status          |
|----------------|-------|-----------------|
| Express API    | 5000  | ✅ Running      |
| React Frontend | 5173  | ✅ Running      |
| Ollama LLM     | 11434 | ✅ Running      |
| AI Avatar      | 8000  | Varies          |
| Piper TTS      | 5002  | Optional        |
| Whisper STT    | 5003  | Optional        |

---

## 10. Integration Layer — Agents ↔ Langfuse

### 10.1 Data Flow

```
Agent Service → langfuseService.js → Langfuse Cloud API → PostgreSQL
```

### 10.2 Integration Components

| Component              | Status       | File                           | Description                                |
|------------------------|-------------|--------------------------------|--------------------------------------------|
| LangfuseService        | Implemented  | `src/services/langfuseService.js` | Wrapper around Langfuse SDK               |
| Agent Logger Middleware | Implemented  | `src/middleware/agentLogger.js`   | Logs agent decisions to Langfuse          |
| Observability Routes   | Implemented  | `src/routes/observabilityRoutes.js` | API routes for traces/sessions          |
| Workflow Controller    | Implemented  | `src/controllers/agentWorkflowController.js` | Returns system topology       |
| LangChain Callback     | Placeholder  | —                              | LangChain CallbackHandler for auto-trace  |
| Dashboard Frontend     | Implemented  | `medisync-frontend/.../LangfuseLangchainPage.jsx` | Interactive dashboard     |

### 10.3 Missing / TODO

1. Install `langfuse` npm package for actual SDK calls (currently placeholder)
2. Add LangChain CallbackHandler for automatic LLM tracing
3. Connect PostgreSQL for Langfuse self-hosting option
4. Add evaluation datasets for agent quality scoring
5. Set up Langfuse prompt management (versioned prompts)

---

## 11. Production Features & Status

| Feature                   | Status          | Details                                     |
|---------------------------|-----------------|---------------------------------------------|
| Real-time Trace Viewer    | ✅ Implemented  | View agent traces via Langfuse dashboard     |
| Session Replay            | ✅ Implemented  | Replay user conversations step-by-step       |
| Latency Monitoring        | ✅ Implemented  | Track response time per agent/model         |
| Cost Tracking             | ⚠️ Partial     | Token counts tracked, cost calculation needed |
| Error Alerting            | ❌ Not Built    | Alert on agent failures (planned)            |
| A/B Testing               | ❌ Not Built    | Compare model performance (planned)          |
| User Feedback Loop        | ⚠️ Partial     | Score endpoint exists, UI integration needed |
| Evaluation (Evals)        | ❌ Not Built    | Quality scoring datasets (planned)           |

---

## 12. API Endpoints

### Observability Endpoints

| Method | Endpoint                                   | Auth     | Purpose                         |
|--------|--------------------------------------------|----------|---------------------------------|
| GET    | `/api/v1/observability/agent-workflow`     | Public   | Full system topology + health   |
| GET    | `/api/v1/observability/traces`             | JWT      | Langfuse traces list            |
| GET    | `/api/v1/observability/traces/:id`         | JWT      | Single trace details            |
| GET    | `/api/v1/observability/sessions/:sessionId`| JWT      | Session with all traces         |

### Chat / Agent Endpoints

| Method | Endpoint                    | Auth | Purpose                         |
|--------|------------------------------|------|---------------------------------|
| POST   | `/api/v1/chat/message`      | JWT  | Process chat message            |
| POST   | `/api/v1/chat/ocr`          | JWT  | Process prescription image      |
| POST   | `/api/v1/chat/symptom-consult` | JWT | Start symptom consultation   |

---

## 13. Dashboard Page — `/langfuse-langchain`

### Access

- **URL:** `http://localhost:5173/langfuse-langchain`
- **Auth:** Public (no login required)
- **Layout:** Standalone full-page (no sidebar)

### Sections (Tabs)

| Tab            | What it Shows                                              |
|----------------|------------------------------------------------------------|
| **Overview**   | System health ring (%), key services status, pipeline links |
| **Infrastructure** | Backend runtime, memory usage bar, databases, storage, deployment |
| **LangChain**  | LLM providers, agent tools, memory config, chains, prompts |
| **Langfuse**   | Platform config, SDK status, env keys, instrumentation table |
| **Pipelines**  | 5 expandable pipelines with step-by-step node visualization |
| **Agents**     | Filterable/searchable grid of all 22 nodes + detail panel  |
| **Integration** | Agents ↔ Langfuse data flow, components, missing items    |
| **Production** | 8 production features with implementation status           |
| **API Keys**   | Health status of Gemini, Langfuse, Razorpay, WhatsApp, n8n |
| **Connections** | Full 38-edge connection matrix table with type badges      |

### Features

- **Live Refresh:** Auto-refreshes every 60 seconds (toggleable)
- **Animations:** Fade-up, scale-in, slide-right entry animations; floating pipeline arrows
- **Health Ring:** SVG circular progress showing overall system health percentage
- **Node Detail Panel:** Click any agent card to see incoming/outgoing connections
- **Pipeline Expansion:** Click a pipeline to see animated step-by-step flow
- **Category Filtering:** Filter agents by type (core, nlp, vision, voice, etc.)
- **Search:** Real-time search across agent names and descriptions
- **Status Badges:** Color-coded pulsing dots for healthy/degraded/offline states

---

## Summary

KlugMed uses a **multi-agent LangChain-style architecture** where:

1. **7 specialized AI agents** handle different tasks (conversation, extraction, OCR, safety, symptoms, orders, refills)
2. **Ollama Mistral** is the primary local LLM (4 agents use it)
3. **Gemini API** with 6-model fallback handles vision/OCR tasks
4. **Langfuse** traces every agent decision for observability
5. **38 connections** link 22 nodes across the full system topology
6. **5 data pipelines** define end-to-end flows from user input to action
7. The **`/langfuse-langchain` dashboard** visualizes everything in real-time with live health checks

All of this is exposed through the `GET /api/v1/observability/agent-workflow` endpoint, which performs 6 parallel health checks and returns the complete system state on every request.
