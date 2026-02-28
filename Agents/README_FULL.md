# KlugMed Automation & Avatar — Comprehensive Guide

This document consolidates everything you need to understand, run and integrate
both the Python automation agents and the 3D avatar system within your KlugMed
platform. It is structured as follows:

1. **Agent overview** — each agent's responsibilities, workflows and usage.
2. **Avatar overview** — how the therapy bot system works and its architecture.
3. **Agent ↔ Avatar integration** — how they communicate and steps to connect
them.
4. **Embedding into the website** — full step‑by‑step instructions for both
   systems to operate inside a KlugMed web application.

---

## 1. Python Automation Agents

The `automation/agents` package contains a collection of domain‑specific
classes that encapsulate various business logic operations. All agents subclass
`BaseAgent` which provides common utilities (logging, API client, Groq client).
Agents are invoked by the `Dispatcher` component in `automation/orchestrator`
based on intent classification produced by Groq AI.

Each agent can also be executed standalone for testing; run `python -m agents.<name>`.

### 1.1 BaseAgent
- **Location:** `agents/base_agent.py`
- **Purpose:** abstract superclass for all agents.
- **Features:**
  - `self.api` — singleton KlugMedAPIClient for backend communication.
  - `self.groq` — instance of `GroqClient` for AI calls.
  - helper methods `success()`, `error()`, and `log()` for consistent output.
  - defines abstract `execute(params: dict)` which child classes must implement.

### 1.2 InventoryAgent
- **Location:** `agents/inventory_agent.py`
- **Work:** checks stock levels, restocks items, scans for low inventory.
- **Workflow:**
  1. `check_stock(medicine_name)` → query backend via `api.get_medicine_by_name`.
  2. `restock_item(medicine_name, quantity)` → validates input, fetch current
     stock, PATCH medicine to increase `stock`.
  3. `scan_low_stock(threshold)` → fetches all medicines and returns those
     below threshold.
- **Used by:** dispatcher for `check_inventory`, `restock_item`, `low_stock_alert` intents;
  also called by `OrderAgent` when creating orders.

### 1.3 OrderAgent
- **Location:** `agents/order_agent.py`
- **Work:** handles order lifecycle (create, confirm, cancel, track).
- **Workflow (voice order):**
  1. Parse medicine name, quantity, address from params.
  2. Use `InventoryAgent` to verify availability.
  3. Call `api.create_order(...)` to create order on backend.
  4. Extract order ID from response.
  5. Optionally confirm order by updating status via API.
  6. Return success message with order details.
- **Other actions:** `confirm_order()`, `cancel_order()`, `track_order()`.
- **Used by:** dispatcher for `ORDER_MEDICINE`, `confirm_order`, `cancel_order`, `track_order` intents.

### 1.4 EmailAgent
- **Location:** `agents/email_agent.py`
- **Work:** send emails using SMTP, generate branded HTML templates.
- **Key features:**
  - `_send_smtp()` handles SMTP connection and optional attachments.
  - `_branded_html()` creates KlugMed email layout.
  - Methods: `send_order_confirmation`, `send_invoice`, `send_low_stock_alert`,
    `send_custom`.
- **Config:** relies on SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS,
  SMTP_FROM_NAME from `.env`.
- **Used by:** dispatcher for `send_email` intent; invoked by other agents
  when email notifications are required.

### 1.5 InvoiceAgent
- **Location:** `agents/invoice_agent.py`
- **Work:** generates PDF invoices with `reportlab`.
- **Workflow:**
  1. `generate_pdf(order_id)` fetches order via API and constructs a formatted
     PDF invoice stored in memory.
  2. `save_pdf()` writes the PDF to disk and returns the file path.
  3. `email_invoice()` sends the PDF via `EmailAgent` and deletes the temp file.
- **Used by:** dispatcher for `generate_invoice` intent, or manually via CLI.

### 1.6 WhatsAppAgent
- **Location:** `agents/whatsapp_agent.py`
- **Work:** send messages via Meta WhatsApp Cloud API.
- **Workflow:**
  1. `_send_whatsapp(phone, message)` constructs payload & POSTs to
     `https://graph.facebook.com/v18.0/{phone_id}/messages`.
  2. High-level methods: `send_order_confirmation`, `send_dispatch_notification`,
     `send_refill_reminder`, `send_text`.
- **Config:** WHATSAPP_TOKEN and WHATSAPP_PHONE_ID from `.env`.
- **Used by:** dispatcher for `send_whatsapp` intent and by other agents for
  notifications.

### 1.7 RefillAgent
- **Location:** `agents/refill_agent.py`
- **Work:** schedule medicine refill reminders and send notifications on the
  due date.
- **Workflow:**
  1. `execute()` routes to scheduler or listing depending on `action`.
  2. Stores reminders in a JSON file (`/tmp/klugmed_refills.json`).
  3. The orchestrator's scheduler calls its internal job method when due.
- **Used by:** `set_refill` intent.

### 1.8 PrescriptionAgent
- **Location:** `agents/prescription_agent.py`
- **Work:** analyze handwritten or printed prescriptions using Groq API
  (e.g., classify medication and create order suggestions).
- **Workflow:**
  1. Receive image data or text.
  2. Use `GroqClient` to extract medicine names and dosages.
  3. Return structured data or forward to `OrderAgent`.

### 1.9 NotificationAgent
- **Location:** `agents/notification_agent.py`
- **Work:** alert administrators about low stock or other system events.
- **Workflow:**
  1. Receives list of low-stock items from `InventoryAgent`.
  2. Sends email via `EmailAgent` or WhatsApp via `WhatsAppAgent`.

### 1.10 Shared Components
- **`core/groq_client.py`** — wraps Groq LLM and Whisper with retry
  logic, provides `classify_intent()` and `transcribe()` methods.
- **`core/api_client.py`** — authenticated HTTP client for KlugMed Express
  backend; includes helpers for orders, medicines, chat, email, users, and
  invoices.
- **`voice/voice_processor.py`** — receives audio bytes, transcribes via Whisper,
  classifies intent, returns combined result. Also supports text input.
- **`orchestrator/chat_listener.py`** — polls backend `/chat/history` and
  dispatches new user messages to the `Dispatcher`.
- **`orchestrator/dispatcher.py`** — routes intent results to the appropriate
  agent `execute()` call and posts the agent’s message back to the chat via API.
- **`orchestrator/scheduler.py`** — sets up APScheduler jobs for periodic tasks
  (refill reminders, stock scans, etc.).

---

## 2. Avatar System Overview

The avatar is a separate project located in `automation/ai-avatar` and consists
of an Express backend (`ai-avatar-backend/`) and a React/Three‑Fiber frontend
(`ai-avatar-frontend/`). It’s designed to act as a “therapy bot” with a
3D character that speaks and lip‑syncs.

### 2.1 Backend (`ai-avatar-backend`)
- **`index.js`**: the main server file.
- **Dependencies**: `express`, `elevenlabs-node`, `@google-cloud/vertexai`,
  `ffmpeg`, `child_process` for Rhubarb lip sync.
- **Core logic**:
  1. `POST /chat` receives `{ message }`.
  2. If no message, returns a pair of pre‑recorded intro messages.
  3. If API keys missing, returns warning messages.
  4. Otherwise, it calls Gemini via the VertexAI SDK with a system prompt that
     requests JSON‑formatted messages including text, facial expression, and
     animation name.
  5. Parses the AI response (cleaning markdown fences) into a JS array.
  6. For each element, generates an MP3 using ElevenLabs, converts to WAV with
     `ffmpeg`, and runs the Rhubarb executable to produce a `.json` lip‑sync file.
  7. Attaches base64 audio and parsed lipsync to each message and returns them.
- **Configuration**:
  - `ELEVENLABS_API_KEY` and `OPENAI_API_KEY` in `.env`.
  - Rhubarb binary placed in `ai-avatar-backend/bin` and path updated in
    `lipSyncMessage()` if necessary.
  - Output audio/lipsync files stored in `audios/`.

### 2.2 Frontend (`ai-avatar-frontend`)
- **Framework**: Vite + React + @react-three/fiber + @react-three/drei + Tailwind.
- **Key files**:
  - `src/components/Avatar.jsx` — renders 3D model and applies lip‑sync cues.
  - `src/components/Experience.jsx` — sets up the Three.js scene and includes
    the `Avatar` component.
  - `src/UI.jsx` — chat input, controls, and hooks.
  - `src/hooks/useChat.jsx` — context that manages messages and communicates with
    backend `/chat` endpoint.
- **Run**: `npm install` then `npm run dev` (serves at http://localhost:5173).
- **Workflow**: user sends message via chat UI → `useChat` posts to backend →
  backend returns messages with audio/lipsync → frontend enqueues them and plays
  audio while animating avatar.

---

## 3. Integrating Agents and Avatar

Although the agents and avatar are independent Python/Node processes, they can
be connected so that the avatar acts as another channel for automation. The
general idea is:

1. **Avatar becomes a frontend to the chat system.**
   - Modify avatar backend to forward user messages to KlugMed Express `/chat/voice`
     or `/chat/message` endpoints.
   - The agents already poll `/chat/history`; if avatar injects messages there,
     they will be processed normally.

2. **Agents can trigger avatar responses.**
   - When an agent wants to reply with a voice message or a therapeutic
     assistant, it can POST back to `/chat/message` or directly call the avatar
     backend’s `/chat` endpoint (using the same AI prompt used by the avatar).

### Step‑by‑step integration

1. **Ensure both services are running on different ports** (e.g., agents service
   on 8000, avatar backend on 3000).

2. **Add a proxy route in the KlugMed Express backend** (`server.js` or
   `src/routes/chat.js`) to forward `/chat/voice` requests to the Python
automation service and/or the avatar backend:

   ```js
   // in your Express backend
   router.post('/chat/voice', async (req, res) => {
     // receive audio or text
     // send to Python automation
     const automationResp = await fetch('http://localhost:8000/voice', {
       method: 'POST',
       body: req.body,
       headers: { 'Content-Type': 'application/json' }
     });
     const intent = await automationResp.json();

     // optionally, also forward to avatar for TTS/lip-sync
     // or call avatar only when certain intents are detected
     const avatarResp = await fetch('http://localhost:3000/chat', {
       method: 'POST',
       body: JSON.stringify({ message: req.body.text || intent.message }),
       headers: { 'Content-Type': 'application/json' }
     });
     const avatarMessages = await avatarResp.json();

     // return combined result
     res.send({ intent, avatar: avatarMessages });
   });
   ```

3. **Modify the Python service to post its replies to the avatar** when it wants
a voice output. For example, in `Dispatcher` after calling an agent you could
add:

   ```python
   # after getting `reply_text` from agent
   requests.post('http://localhost:3000/chat', json={'message': reply_text})
   ```

   The avatar backend will return audio/lipsync which you can store and later
   serve to the frontend.

4. **Avatar injects agent responses into chat history** by sending them to the
Express `/chat/message` endpoint, just as the agents already do. That way both
text and avatar audio appear together.

5. **Shared session/intent tracking**: ensure the avatar and agents use the same
`sessionId` (e.g., `automation`) when posting messages so they appear in one
stream.

6. **Restart all services**: KlugMed Express, Python automation, Avatar backend,
Avatar frontend. Test by speaking in the avatar UI; messages should propagate
through the system, trigger agents, and the agents’ replies should be sent back
as both text and voice by the avatar.

> Note: the precise glue code depends on your application’s architecture; the
> above patterns illustrate the general approach.

---

## 4. Embedding into Your Website

You can integrate both the automation agents and the avatar interface into
your existing KlugMed web app (React frontend). The core requirement is a chat
UI that sends user input to your backend, which then forwards it to the
automation/ avatar services and returns responses.

### 4.1 Prerequisites

* Your website front end (e.g. React app) served from `medisync-frontend/`.
* KlugMed Express backend running on `http://localhost:5000` (or appropriate
environment URL).
* Python automation service on `http://localhost:8000`.
* Avatar backend on `http://localhost:3000`.

### 4.2 Add chat UI component

You can reuse or adapt `ai-avatar-frontend/src/components/UI.jsx` (or similar).
Simpler: a text input, a send button, and a message list. On submit, POST to
`/api/v1/chat/voice` or `/api/v1/chat/message` on your Express backend.

### 4.3 Backend wiring (Express)

The backend acts as the orchestrator between the website, agents, and avatar.
Add or modify routes as follows:

```js
// src/routes/chat.js
import express from 'express';
import fetch from 'node-fetch';
const router = express.Router();

// receive text or audio from web client
router.post('/voice', async (req, res) => {
  // forward the audio/text to Python automation service
  const auto = await fetch('http://localhost:8000/voice', { method: 'POST', body: JSON.stringify(req.body), headers: {'Content-Type':'application/json'} });
  const intentData = await auto.json();

  // optionally forward to avatar
  const avatar = await fetch('http://localhost:3000/chat', { method:'POST', body: JSON.stringify({message: req.body.text || intentData['message']}), headers:{'Content-Type':'application/json'} });
  const avatarData = await avatar.json();

  // send both back to client
  res.send({ intent: intentData, avatar: avatarData });
});
```

The front end then handles the response, displaying text and/or playing audio
from `avatarData.messages[*].audio` (base64) and applying lip sync cues.

### 4.4 Frontend integration

1. **Create a chat widget** in your React app that posts input to
   `/api/v1/chat/voice`.
2. **Process response**:
   - Display the assistant text (from `intentData` or `avatarData`).
   - If `avatarData.messages` present, convert each `audio` base64 string into a
     blob URL and play it via an `<audio>` element. Use the accompanying
     `lipsync` JSON to animate any avatar model if you have one embedded.
3. **(Optional)** embed the actual 3D avatar component from
   `ai-avatar-frontend` into your site. Copy `Avatar.jsx`, `Experience.jsx`,
   and related assets; adjust paths as needed. Alternatively, open the avatar
   app in an `<iframe>` pointing to `http://localhost:5173`.

### 4.5 Deployment considerations

* **CORS**: ensure your Express backend allows requests from your frontend
  domain(s) (`CORS_ORIGIN` in .env).
* **HTTPS**: in production, use secure connections between front end, back end,
  and services. Set up SSL certificates or use a reverse proxy (nginx, Traefik).
* **Environment variables**: configure keys/URLs appropriate for each environment
  (dev/staging/prod).
* **Service locations**: Python automation and avatar backends can be hosted on
  the same server or separate containers; just update the Express forwarding
  URLs accordingly.
* **Authentication**: if your site requires login, propagate the user session or
  JWT to the automation service if needed. Bot actions can still use the
  `BOT_USER_EMAIL` credentials for backend API calls.

### 4.6 Example flow in the website

1. User navigates to chat page and types “Order 2 paracetamol”.
2. Frontend sends POST `/api/v1/chat/voice` with `{text: "Order 2 paracetamol"}`.
3. Express forwards to Python automation; intent classified as ORDER_MEDICINE.
4. Dispatcher invokes `OrderAgent`, which creates the order and posts a reply
   to `/chat/message`.
5. Express also forwards the original text to avatar backend. The avatar returns
   an audio message like “Your order has been placed.” with lip-sync cues.
6. Express composes the response to frontend: intent data + avatar audio.
7. Frontend displays text reply and plays audio (and animates avatar). The
   order is now visible in the KlugMed system.

---

## Summary

By following the above sections you now have:

* A full understanding of each automation agent’s function and how they are
  organized.
* Knowledge of the avatar system and its audio/lip‑sync pipeline.
* Step‑by‑step instructions to connect the two systems via the backend and
  share messages between them.
* Guidance for embedding the combined chat/voice/3D avatar experience into your
  existing KlugMed website, including code snippets and deployment advice.

With everything wired up, your platform will support natural‑language voice
and text chat, AI‑driven order processing, inventory management, notifications,
email invoices, and a talking 3D avatar — all working together seamlessly.

Happy building! 😊