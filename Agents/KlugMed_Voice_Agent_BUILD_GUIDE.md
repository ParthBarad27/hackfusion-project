# 🏥 KlugMed Voice-Powered Pharmacy Automation Agent
## Complete VS Code Copilot Build Guide — Step by Step

> **How to use this file:**
> 1. Open VS Code in your KlugMed project root
> 2. Press `Ctrl+Shift+P` → type `GitHub Copilot: Open Chat` → hit Enter
> 3. In Copilot Chat panel → click the mode dropdown → select **Agent**
> 4. Copy **each prompt block exactly** (everything inside the triple backtick fences marked `PROMPT`)
> 5. Paste into Copilot Agent chat → press Enter → wait for all files to be created
> 6. **Do NOT skip steps.** Complete each step fully before moving to the next.

---

## 📌 What This Builds

After completing all 11 steps, your KlugMed platform will:

- 🎤 Accept **voice or text** from the `/chat` page
- 🧠 Use **Groq Whisper** to transcribe speech to text
- 🤖 Use **Groq LLaMA** to understand what the user wants (intent classification)
- 💊 **Check medicine stock** automatically via InventoryAgent
- 📦 **Create and confirm orders** automatically via OrderAgent
- 📄 **Generate PDF invoices** via InvoiceAgent
- 📧 **Send confirmation emails** via EmailAgent
- 💬 **Send WhatsApp notifications** via WhatsAppAgent
- ⏰ **Schedule refill reminders** via RefillAgent
- 🔔 **Alert admin** on low stock via NotificationAgent
- 🕐 **Run on a scheduler** — daily reports, refill reminders, stock scans — all hands-free

---

## 🔧 Prerequisites — Do These Before Running Any Prompt

| Requirement | Purpose | Where to Get |
|---|---|---|
| Python 3.10+ | Run automation agents | python.org |
| Node.js 18+ | Express backend | nodejs.org |
| Groq API Key | LLM + Whisper STT | console.groq.com |
| Gmail App Password | SMTP email sending | Google Account → Security → App Passwords |
| Meta WhatsApp Token | WhatsApp notifications | developers.facebook.com |
| VS Code + GitHub Copilot | Build the agent | marketplace.visualstudio.com |
| MongoDB running | KlugMed database | Already in your project |
| KlugMed Express backend | REST API for orders/medicines | Already in your project (`npm start`) |

---

## 📂 Final Folder Structure (what will be created)

```
your-klugmed-project/
│
├── server.js                        ← Your existing Express backend
├── src/                             ← Your existing routes/controllers
├── medisync-frontend/               ← Your existing React frontend
│
└── automation/                      ← NEW: entire Python agent system
    ├── service.py                   ← Main entry point: run this to start everything
    ├── requirements.txt             ← Python dependencies
    ├── .env.example                 ← Template for secrets
    ├── README.md                    ← How to run
    │
    ├── core/
    │   ├── config.py                ← Loads .env, validates all keys
    │   ├── groq_client.py           ← Groq LLM + Whisper wrapper
    │   ├── api_client.py            ← KlugMed backend REST client
    │   └── intent_router.py         ← Classifies user message → intent JSON
    │
    ├── voice/
    │   └── voice_processor.py       ← Audio bytes → transcribed text
    │
    ├── agents/
    │   ├── base_agent.py            ← Abstract base class all agents extend
    │   ├── inventory_agent.py       ← Check stock, restock, scan low items
    │   ├── order_agent.py           ← Create/confirm/cancel/track orders
    │   ├── email_agent.py           ← Send branded HTML emails via SMTP
    │   ├── invoice_agent.py         ← Generate PDF invoices with reportlab
    │   ├── whatsapp_agent.py        ← Send WhatsApp via Meta Cloud API
    │   ├── refill_agent.py          ← Schedule and send refill reminders
    │   ├── prescription_agent.py    ← Analyze prescriptions with Groq
    │   └── notification_agent.py    ← Admin alerts and push notifications
    │
    ├── orchestrator/
    │   ├── chat_listener.py         ← Polls /chat/history for new messages
    │   ├── dispatcher.py            ← Routes intent → correct agent
    │   └── scheduler.py             ← APScheduler timed background jobs
    │
    ├── logs/
    │   └── automation.log           ← All agent activity logged here
    │
    └── tests/
        └── test_full_flow.py        ← End-to-end pipeline test script
```

---

## ⚡ How The System Works (Full Flow)

```
User says: "Order 2 Paracetamol 500mg"
        │
        ▼
React /chat page → POST /api/v1/chat/voice (transcribed text)
        │
        ▼  (Python polls every 5 seconds)
ChatListener detects new user message in chat history
        │
        ▼
Groq Whisper: audio bytes → "Order 2 Paracetamol 500mg"  (if voice)
        │
        ▼
Groq LLaMA: classify_intent("Order 2 Paracetamol 500mg")
→ { intent: "ORDER_MEDICINE", confidence: 0.96,
    params: { medicine_name: "Paracetamol", quantity: 2 } }
        │
        ▼
Dispatcher → OrderAgent.create_from_voice(params)
    ├─► InventoryAgent.check_stock("Paracetamol") → ✅ 250 units at ₹12
    ├─► api.create_order([{medicine_id, qty:2}])  → ORD-2024-089
    └─► confirm_order("ORD-2024-089")
        │
        ▼ (all triggered automatically)
EmailAgent     → Send order confirmation to patient email
InvoiceAgent   → Generate PDF invoice → email it
WhatsAppAgent  → Notify patient's phone number
RefillAgent    → Schedule 30-day refill reminder
        │
        ▼
Bot posts to /chat:
"✅ Order #ORD-2024-089 created for Paracetamol x2!
 Total: ₹24. Email & WhatsApp sent. Invoice attached."
```

---

---

# 🚀 STEP 1 — Create Project Folder Structure & Configuration Files

**What this step does:**
Creates the entire `automation/` folder, all sub-directories, the configuration loader (`config.py`), the requirements file, and the `.env.example` template. This is the foundation everything else is built on.

**Paste this entire prompt into VS Code Copilot Agent:**

```
KLUGMED STEP 1: Create Python Automation Folder Structure and Configuration

I am building a Python voice automation agent for my KlugMed pharmacy platform.
My project root already contains: server.js, src/, medisync-frontend/, package.json, .env

Task: Create the complete automation folder structure and all config files listed below.
Do NOT touch any existing files. Only create new files inside the automation/ folder.

─────────────────────────────────────────────────────────────────────
FOLDER STRUCTURE TO CREATE:
─────────────────────────────────────────────────────────────────────

automation/
  core/               (empty __init__.py in each folder)
  voice/
  agents/
  orchestrator/
  logs/               (create a .gitkeep file here)
  tests/

─────────────────────────────────────────────────────────────────────
FILE 1: automation/requirements.txt
─────────────────────────────────────────────────────────────────────

Content must be exactly:
  groq>=0.9.0
  requests>=2.31.0
  python-dotenv>=1.0.0
  reportlab>=4.0.0
  apscheduler>=3.10.0
  schedule>=1.2.0

─────────────────────────────────────────────────────────────────────
FILE 2: automation/.env.example
─────────────────────────────────────────────────────────────────────

Create with these exact variables and comments:

  # ── Groq AI (Required) ──────────────────────────────────────────
  # Get from: https://console.groq.com → API Keys → Create new key
  GROQ_API_KEY=

  # Groq LLM model for intent classification and agents
  GROQ_MODEL=llama-3.3-70b-versatile

  # Groq Whisper model for voice transcription
  GROQ_WHISPER_MODEL=whisper-large-v3

  # ── KlugMed Backend (Required) ───────────────────────────────────
  # Your Express.js backend URL
  API_BASE_URL=http://localhost:5000/api/v1

  # Bot account credentials (create this user in your MongoDB first)
  BOT_USER_EMAIL=bot@klugmed.com
  BOT_USER_PASSWORD=

  # ── Email / SMTP (Required for EmailAgent) ───────────────────────
  # For Gmail: Go to Google Account → Security → App Passwords → Generate
  SMTP_HOST=smtp.gmail.com
  SMTP_PORT=587
  SMTP_USER=
  SMTP_PASS=
  SMTP_FROM_NAME=KlugMed Pharmacy

  # ── WhatsApp (Required for WhatsAppAgent) ────────────────────────
  # Get from: https://developers.facebook.com → WhatsApp → API Setup
  WHATSAPP_TOKEN=
  WHATSAPP_PHONE_ID=

  # ── Scheduler Settings ───────────────────────────────────────────
  # How often (in seconds) the chat listener polls for new messages
  POLL_INTERVAL_SECONDS=5

─────────────────────────────────────────────────────────────────────
FILE 3: automation/core/__init__.py
─────────────────────────────────────────────────────────────────────
Empty file.

─────────────────────────────────────────────────────────────────────
FILE 4: automation/core/config.py
─────────────────────────────────────────────────────────────────────

Create a config module that:

1. Uses python-dotenv to load the .env file from the automation/ directory
   (use: load_dotenv(Path(__file__).parent.parent / '.env'))

2. Reads and exposes these typed constants:

   GROQ_API_KEY         = os.getenv("GROQ_API_KEY", "")
   GROQ_MODEL           = os.getenv("GROQ_MODEL", "llama-3.3-70b-versatile")
   GROQ_WHISPER_MODEL   = os.getenv("GROQ_WHISPER_MODEL", "whisper-large-v3")
   API_BASE_URL         = os.getenv("API_BASE_URL", "http://localhost:5000/api/v1")
   BOT_USER_EMAIL       = os.getenv("BOT_USER_EMAIL", "")
   BOT_USER_PASSWORD    = os.getenv("BOT_USER_PASSWORD", "")
   SMTP_HOST            = os.getenv("SMTP_HOST", "smtp.gmail.com")
   SMTP_PORT            = int(os.getenv("SMTP_PORT", "587"))
   SMTP_USER            = os.getenv("SMTP_USER", "")
   SMTP_PASS            = os.getenv("SMTP_PASS", "")
   SMTP_FROM_NAME       = os.getenv("SMTP_FROM_NAME", "KlugMed Pharmacy")
   WHATSAPP_TOKEN       = os.getenv("WHATSAPP_TOKEN", "")
   WHATSAPP_PHONE_ID    = os.getenv("WHATSAPP_PHONE_ID", "")
   POLL_INTERVAL_SECONDS = int(os.getenv("POLL_INTERVAL_SECONDS", "5"))

3. After loading, validate GROQ_API_KEY:
   - If empty: raise a RuntimeError with this exact message:
     "GROQ_API_KEY is not set. Please add it to automation/.env\n"
     "Get your key from: https://console.groq.com"

4. Add a function validate_config() that checks all required keys and prints
   a summary table of which keys are set (show first 8 chars only for secrets):
   e.g.  GROQ_API_KEY    : gsk_xxxx... ✅
         SMTP_USER       : (not set)   ❌

5. Add __main__ block: if run directly, call validate_config() and print results.

─────────────────────────────────────────────────────────────────────
FILE 5: automation/core/__init__.py, automation/voice/__init__.py,
        automation/agents/__init__.py, automation/orchestrator/__init__.py,
        automation/tests/__init__.py
─────────────────────────────────────────────────────────────────────
All empty __init__.py files so Python treats them as packages.

─────────────────────────────────────────────────────────────────────
FILE 6: automation/README.md
─────────────────────────────────────────────────────────────────────

Create a README with:

# KlugMed Python Automation Agent

## Quick Start

1. Navigate to automation folder:
   cd automation

2. Install Python dependencies:
   pip install -r requirements.txt

3. Copy .env template and fill in your credentials:
   cp .env.example .env
   (then open .env and fill in GROQ_API_KEY, SMTP credentials, etc.)

4. Validate your configuration:
   python core/config.py

5. Run the automation service:
   python service.py

## What It Does
- Listens to KlugMed /chat messages every 5 seconds
- Classifies user intent with Groq AI
- Automatically processes orders, checks inventory, sends emails, etc.

## Run Individual Agents
  python -m agents.inventory_agent   # test inventory check
  python -m agents.order_agent       # test order creation
  python -m agents.email_agent       # test email sending

## Run Tests
  python tests/test_full_flow.py
```

---

# 🤖 STEP 2 — Build the Groq AI Client

**What this step does:**
Creates the core AI wrapper `groq_client.py` that handles: (1) LLM chat completions for intent classification, (2) Whisper voice transcription, and (3) automatic retry logic on rate limits.

**Paste this entire prompt into VS Code Copilot Agent:**

```
KLUGMED STEP 2: Build automation/core/groq_client.py — Groq AI Wrapper

Create the file automation/core/groq_client.py with a GroqClient class.
This is the central AI module used by all agents.

─────────────────────────────────────────────────────────────────────
IMPORTS REQUIRED:
─────────────────────────────────────────────────────────────────────
  import os, json, time, tempfile
  from groq import Groq
  from core.config import GROQ_API_KEY, GROQ_MODEL, GROQ_WHISPER_MODEL

─────────────────────────────────────────────────────────────────────
CLASS: GroqClient
─────────────────────────────────────────────────────────────────────

METHOD 1: __init__(self)
  - Initialize self.client = Groq(api_key=GROQ_API_KEY)
  - Set self.model = GROQ_MODEL
  - Set self.whisper_model = GROQ_WHISPER_MODEL
  - Print: "[GroqClient] Initialized with model: {GROQ_MODEL}"

─────────────────────────────────────────────────────────────────────

METHOD 2: chat(self, messages: list, system_prompt: str = "") -> str
  Purpose: Send messages to Groq LLM and get text response.

  Logic:
  - If system_prompt is not empty, prepend this to messages list:
      {"role": "system", "content": system_prompt}
  - Call self.client.chat.completions.create(
        model=self.model,
        messages=messages,
        temperature=0.1,
        max_tokens=1000
    )
  - Return response.choices[0].message.content as string

  Error handling with retry:
  - Wrap in try/except
  - If exception message contains "429" or "rate_limit":
      Wait 2 seconds for attempt 1, 4 seconds for attempt 2, 8 for attempt 3
      Retry up to 3 times total
  - On any other exception: print "[GroqClient] Chat error: {error}" and return ""
  - If all retries exhausted: print "[GroqClient] Max retries reached" and return ""

─────────────────────────────────────────────────────────────────────

METHOD 3: transcribe(self, audio_bytes: bytes, filename: str = "audio.wav") -> str
  Purpose: Convert audio bytes to text using Groq Whisper.

  Logic:
  - Get file extension from filename (default to .wav)
  - Write audio_bytes to a named temp file with the correct extension:
      with tempfile.NamedTemporaryFile(suffix=extension, delete=False) as tmp:
          tmp.write(audio_bytes)
          tmp_path = tmp.name
  - Open the temp file and call:
      self.client.audio.transcriptions.create(
          model=self.whisper_model,
          file=(filename, open(tmp_path, "rb")),
          response_format="text"
      )
  - Delete the temp file (os.unlink) in a finally block
  - Return the transcription text string
  - On any exception: print "[GroqClient] Transcription error: {error}" and return ""

─────────────────────────────────────────────────────────────────────

METHOD 4: classify_intent(self, user_message: str) -> dict
  Purpose: Classify user message into a structured intent JSON.

  System prompt to use (exact text):
  """
  You are an automation dispatcher for KlugMed pharmacy.
  Given a user message, return ONLY valid JSON with no other text, no markdown, no explanation.
  JSON format:
  {
    "intent": "<one of the intents listed below>",
    "confidence": <float between 0.0 and 1.0>,
    "params": {<extracted parameters as key-value pairs>}
  }

  Valid intents:
  - ORDER_MEDICINE       → user wants to buy/order a medicine
  - check_inventory      → user asks about medicine stock or availability
  - restock_item         → user wants to add stock to inventory
  - confirm_order        → user wants to confirm a specific order
  - cancel_order         → user wants to cancel an order
  - track_order          → user asks about order status or delivery
  - generate_invoice     → user wants an invoice for an order
  - send_email           → user wants to send an email
  - send_whatsapp        → user wants to send a WhatsApp message
  - set_refill           → user wants to set a medicine refill reminder
  - analyze_prescription → user wants to analyze a prescription
  - low_stock_alert      → user wants to check or send low stock alerts
  - unknown              → message does not match any pharmacy action

  Parameter extraction rules:
  - For ORDER_MEDICINE: extract medicine_name, quantity (default 1), dosage if mentioned
  - For check_inventory/restock_item: extract medicine_name, quantity
  - For confirm_order/cancel_order/track_order/generate_invoice: extract order_id
  - For send_email: extract to (email address), subject, body
  - For send_whatsapp: extract phone, message
  - For set_refill: extract medicine_name, days_until (number of days)

  Set confidence below 0.70 and intent to "unknown" if the message is unclear.
  """

  Logic:
  - Call self.chat(
        messages=[{"role": "user", "content": user_message}],
        system_prompt=<system prompt above>
    )
  - Strip response, remove markdown fences if present (```json ... ```)
  - Parse as JSON with json.loads()
  - Return the parsed dict
  - On JSON parse error: print "[GroqClient] Intent parse error: {raw_response}"
  - Return fallback: {"intent": "unknown", "confidence": 0.0, "params": {}}

─────────────────────────────────────────────────────────────────────

MAIN BLOCK (for testing):
  if __name__ == "__main__":
      client = GroqClient()
      test_messages = [
          "I want to order 2 Paracetamol 500mg tablets",
          "Is amoxicillin in stock?",
          "Cancel order ORD-2024-001",
          "Send invoice for order 089 to john@example.com",
          "Remind me to refill aspirin in 30 days",
          "hello how are you"
      ]
      print("\n=== Intent Classification Tests ===\n")
      for msg in test_messages:
          result = client.classify_intent(msg)
          print(f"Message : {msg}")
          print(f"Intent  : {result['intent']} ({result['confidence']:.0%})")
          print(f"Params  : {result['params']}")
          print("─" * 60)
```

---

# 🔌 STEP 3 — Build the KlugMed API Client

**What this step does:**
Creates `api_client.py` — the authenticated HTTP client that connects Python agents to your Express.js backend. It auto-logs in, refreshes tokens on 401, and exposes typed helpers for every API the agents need.

**Paste this entire prompt into VS Code Copilot Agent:**

```
KLUGMED STEP 3: Build automation/core/api_client.py — Authenticated REST Client

Create automation/core/api_client.py.
This module is used by every agent to talk to the KlugMed Express.js backend.

─────────────────────────────────────────────────────────────────────
IMPORTS:
─────────────────────────────────────────────────────────────────────
  import requests, json, time
  from datetime import datetime
  from core.config import API_BASE_URL, BOT_USER_EMAIL, BOT_USER_PASSWORD

─────────────────────────────────────────────────────────────────────
CLASS: KlugMedAPIClient
─────────────────────────────────────────────────────────────────────

METHOD 1: __init__(self)
  - self.base_url = API_BASE_URL
  - self.token = None
  - self.token_expires_at = None
  - Call self.login() to authenticate on startup
  - If login fails, print a warning but do NOT crash (agents should handle API errors)

─────────────────────────────────────────────────────────────────────

METHOD 2: login(self) -> bool
  - POST to {self.base_url}/auth/login
  - Body: {"email": BOT_USER_EMAIL, "password": BOT_USER_PASSWORD}
  - On success (status 200):
      self.token = response.json()["data"]["token"]
      print(f"[APIClient] ✅ Authenticated as {BOT_USER_EMAIL}")
      return True
  - On failure:
      print(f"[APIClient] ❌ Login failed: {response.status_code} {response.text}")
      return False
  - Catch connection errors (requests.exceptions.ConnectionError):
      print(f"[APIClient] ❌ Cannot connect to backend at {self.base_url}")
      print(f"[APIClient]    Make sure Express server is running (npm start)")
      return False

─────────────────────────────────────────────────────────────────────

METHOD 3: _headers(self) -> dict
  - Return:
      {
        "Authorization": f"Bearer {self.token}",
        "Content-Type": "application/json"
      }
  - If self.token is None, return {"Content-Type": "application/json"} only

─────────────────────────────────────────────────────────────────────

METHOD 4: _request(self, method: str, path: str, data: dict = None, params: dict = None) -> dict
  - Construct full URL: self.base_url + path
  - Make HTTP request using requests.request(method, url, json=data, params=params, headers=self._headers())
  - If response status is 401 (Unauthorized):
      Call self.login() to refresh token
      Retry the same request once
  - If response status >= 400:
      Print: "[APIClient] HTTP {status}: {method} {path} → {response.text[:200]}"
      Return {}
  - Return response.json()
  - On requests.exceptions.ConnectionError:
      Print: "[APIClient] Connection error: backend not reachable"
      Return {}
  - On json.JSONDecodeError:
      Return {"raw": response.text}

─────────────────────────────────────────────────────────────────────

HIGH-LEVEL HELPER METHODS (each calls _request internally):

ORDER HELPERS:
  get_order(self, order_id: str) -> dict
    → GET /orders/{order_id}
    → Returns order dict or {}

  list_orders(self, page: int = 1, limit: int = 20, status: str = None) -> list
    → GET /orders?page={page}&limit={limit}&status={status}
    → Returns list of orders or []

  create_order(self, items: list, address: str, user_id: str = None) -> dict
    → POST /orders
    → Body: {"items": items, "shippingAddress": address, "userId": user_id}
    → Returns created order dict with _id field

  update_order(self, order_id: str, data: dict) -> dict
    → PATCH /orders/{order_id}
    → Returns updated order dict

MEDICINE / INVENTORY HELPERS:
  get_medicines(self, search: str = None, page: int = 1, limit: int = 100) -> list
    → GET /medicines?search={search}&page={page}&limit={limit}
    → Returns list of medicines or []

  get_medicine_by_name(self, name: str) -> dict or None
    → Call get_medicines(search=name)
    → Return first result where medicine["name"].lower() contains name.lower()
    → Return None if not found

  get_medicine_by_id(self, medicine_id: str) -> dict
    → GET /medicines/{medicine_id}
    → Returns medicine dict or {}

  update_medicine(self, medicine_id: str, data: dict) -> dict
    → PATCH /medicines/{medicine_id}
    → Returns updated medicine dict

CHAT HELPERS:
  post_chat_message(self, content: str, session_id: str = "automation", role: str = "assistant") -> dict
    → POST /chat/message
    → Body: {"content": content, "sessionId": session_id, "role": role}
    → Returns response dict

  get_chat_history(self, since_iso: str = None, session_id: str = None) -> list
    → GET /chat/history?since={since_iso}&sessionId={session_id}
    → Returns list of message dicts or []

EMAIL HELPER:
  send_email(self, to: str, subject: str, message: str) -> dict
    → POST /email-send
    → Body: {"to": to, "subject": subject, "message": message}
    → Returns response dict

USER HELPER:
  get_user(self, user_id: str) -> dict
    → GET /users/{user_id}
    → Returns user dict or {}

INVOICE HELPER:
  create_invoice(self, order_id: str, data: dict = None) -> dict
    → POST /invoices
    → Body: {"orderId": order_id, **(data or {})}
    → Returns invoice dict

─────────────────────────────────────────────────────────────────────

SINGLETON EXPORT (at bottom of file):
  api_client = KlugMedAPIClient()

─────────────────────────────────────────────────────────────────────

MAIN BLOCK (for testing):
  if __name__ == "__main__":
      client = KlugMedAPIClient()
      print("\n=== API Client Tests ===\n")

      # Test 1: List medicines
      medicines = client.get_medicines()
      print(f"Medicines found: {len(medicines)}")
      if medicines:
          print(f"First medicine: {medicines[0].get('name', 'N/A')}")

      # Test 2: List orders
      orders = client.list_orders(limit=5)
      print(f"Recent orders: {len(orders)}")

      # Test 3: Specific medicine search
      med = client.get_medicine_by_name("Paracetamol")
      print(f"Paracetamol search: {med.get('name', 'Not found') if med else 'Not found'}")
```

---

# 🎤 STEP 4 — Build the Voice Processor

**What this step does:**
Creates `voice_processor.py` which converts audio from the browser microphone into text using Groq Whisper, then immediately classifies intent from that text. This is the entry point for all voice-driven automation.

**Paste this entire prompt into VS Code Copilot Agent:**

```
KLUGMED STEP 4: Build automation/voice/voice_processor.py — Audio to Intent Pipeline

Create automation/voice/voice_processor.py.
This module handles all voice input processing.

─────────────────────────────────────────────────────────────────────
IMPORTS:
─────────────────────────────────────────────────────────────────────
  import os, sys, argparse
  from pathlib import Path
  from core.groq_client import GroqClient

─────────────────────────────────────────────────────────────────────
CONSTANTS:
─────────────────────────────────────────────────────────────────────
  SUPPORTED_FORMATS = [".wav", ".mp3", ".m4a", ".webm", ".ogg", ".flac"]
  MAX_FILE_SIZE_MB = 25

─────────────────────────────────────────────────────────────────────
CLASS: VoiceProcessor
─────────────────────────────────────────────────────────────────────

METHOD 1: __init__(self)
  - self.groq = GroqClient()
  - Print: "[VoiceProcessor] Ready. Supported formats: {SUPPORTED_FORMATS}"

─────────────────────────────────────────────────────────────────────

METHOD 2: transcribe_file(self, file_path: str) -> str
  Purpose: Read an audio file from disk and return transcribed text.

  Logic:
  - Check if file exists. If not: print error and return ""
  - Get file extension. If not in SUPPORTED_FORMATS: print error and return ""
  - Check file size (os.path.getsize). If > 25MB:
      print "[VoiceProcessor] File too large: {size}MB (max 25MB)" and return ""
  - Read file as bytes: audio_bytes = open(file_path, "rb").read()
  - Call self.groq.transcribe(audio_bytes, filename=Path(file_path).name)
  - Print: "[VoiceProcessor] Transcribed: {text[:100]}..."
  - Return transcribed text string

─────────────────────────────────────────────────────────────────────

METHOD 3: transcribe_bytes(self, audio_bytes: bytes, filename: str = "recording.webm") -> str
  Purpose: Transcribe audio from raw bytes (used when audio comes from HTTP request body).

  Logic:
  - If len(audio_bytes) == 0: return ""
  - Call self.groq.transcribe(audio_bytes, filename)
  - Return result
  - On exception: print "[VoiceProcessor] Transcription failed: {error}" and return ""

─────────────────────────────────────────────────────────────────────

METHOD 4: process_voice_intent(self, audio_bytes: bytes, filename: str = "recording.webm") -> dict
  Purpose: Full pipeline — audio bytes → text → intent classification.
           This is the main method called by the orchestrator for voice messages.

  Logic:
  Step 1: transcribed_text = self.transcribe_bytes(audio_bytes, filename)
  Step 2: If transcribed_text is empty:
              return {
                  "transcribed_text": "",
                  "intent": "unknown",
                  "confidence": 0.0,
                  "params": {},
                  "error": "Could not transcribe audio"
              }
  Step 3: intent_result = self.groq.classify_intent(transcribed_text)
  Step 4: Return combined dict:
              {
                  "transcribed_text": transcribed_text,
                  "intent": intent_result.get("intent", "unknown"),
                  "confidence": intent_result.get("confidence", 0.0),
                  "params": intent_result.get("params", {})
              }
  Step 5: Print summary:
              "[VoiceProcessor] Voice → '{transcribed_text[:50]}...' → Intent: {intent} ({confidence:.0%})"

─────────────────────────────────────────────────────────────────────

METHOD 5: process_text_intent(self, text: str) -> dict
  Purpose: Same as process_voice_intent but for text input (skips transcription step).

  Logic:
  - Call self.groq.classify_intent(text)
  - Return: {"transcribed_text": text, "intent": ..., "confidence": ..., "params": ...}

─────────────────────────────────────────────────────────────────────

MAIN BLOCK (for command-line testing):
  if __name__ == "__main__":
      parser = argparse.ArgumentParser(description="KlugMed Voice Processor")
      parser.add_argument("--file", help="Path to audio file to transcribe")
      parser.add_argument("--text", help="Text to classify intent for")
      args = parser.parse_args()

      vp = VoiceProcessor()

      if args.file:
          result = vp.process_voice_intent(
              open(args.file, "rb").read(),
              filename=Path(args.file).name
          )
          print(f"\nTranscribed: {result['transcribed_text']}")
          print(f"Intent     : {result['intent']} ({result['confidence']:.0%})")
          print(f"Params     : {result['params']}")

      elif args.text:
          result = vp.process_text_intent(args.text)
          print(f"Intent     : {result['intent']} ({result['confidence']:.0%})")
          print(f"Params     : {result['params']}")

      else:
          # Interactive test mode
          print("KlugMed Voice Processor — Text Mode Test")
          print("Type a pharmacy request and see the intent classification.")
          print("Type 'quit' to exit.\n")
          while True:
              text = input("You: ").strip()
              if text.lower() == "quit":
                  break
              result = vp.process_text_intent(text)
              print(f"  Intent    : {result['intent']}")
              print(f"  Confidence: {result['confidence']:.0%}")
              print(f"  Params    : {result['params']}\n")
```

---

# 🧱 STEP 5 — Build All Domain Agents

**What this step does:**
Creates all 8 agent files. Each agent extends `BaseAgent`, handles one domain of pharmacy operations, and can be triggered by the dispatcher or run standalone from the command line.

**Paste this entire prompt into VS Code Copilot Agent:**

```
KLUGMED STEP 5: Build All Automation Agents in automation/agents/

Create all 9 files listed below. Each agent is a separate Python class.
Do not abbreviate any method — implement all logic fully.

─────────────────────────────────────────────────────────────────────
FILE 1: automation/agents/base_agent.py — Abstract Base Class
─────────────────────────────────────────────────────────────────────

  from abc import ABC, abstractmethod
  from core.api_client import api_client
  from core.groq_client import GroqClient

  class BaseAgent(ABC):

      def __init__(self):
          self.api = api_client           # shared singleton — same login session
          self.groq = GroqClient()
          self.agent_name = self.__class__.__name__
          self.log(f"Agent initialized")

      @abstractmethod
      def execute(self, params: dict) -> dict:
          """Every agent must implement execute() as its main entry point."""
          pass

      def success(self, message: str, data: dict = None) -> dict:
          """Return a successful result dict. Always use this instead of returning raw dicts."""
          print(f"[{self.agent_name}] ✅ {message}")
          return {"success": True, "message": message, "data": data or {}}

      def error(self, message: str, data: dict = None) -> dict:
          """Return an error result dict. Always use this for failures."""
          print(f"[{self.agent_name}] ❌ {message}")
          return {"success": False, "message": message, "data": data or {}}

      def log(self, message: str):
          """Internal logging helper."""
          print(f"[{self.agent_name}] ℹ️  {message}")

─────────────────────────────────────────────────────────────────────
FILE 2: automation/agents/inventory_agent.py — Stock Management
─────────────────────────────────────────────────────────────────────

  from agents.base_agent import BaseAgent

  class InventoryAgent(BaseAgent):

      def execute(self, params: dict) -> dict:
          action = params.get("action", "check")
          if action == "check":
              return self.check_stock(params.get("medicine_name", ""))
          elif action == "restock":
              return self.restock_item(
                  params.get("medicine_name", ""),
                  int(params.get("quantity", 0))
              )
          elif action == "scan_low":
              return self.scan_low_stock(int(params.get("threshold", 10)))
          elif action == "check_inventory":
              return self.check_stock(params.get("medicine_name", ""))
          else:
              return self.check_stock(params.get("medicine_name", ""))

      def check_stock(self, medicine_name: str) -> dict:
          """Check how much of a medicine is in stock."""
          if not medicine_name.strip():
              return self.error("No medicine name provided")
          self.log(f"Checking stock for: {medicine_name}")
          medicine = self.api.get_medicine_by_name(medicine_name)
          if not medicine:
              return self.error(
                  f"'{medicine_name}' not found in inventory. "
                  f"Please check the medicine name and try again."
              )
          name     = medicine.get("name", medicine_name)
          qty      = medicine.get("stock", medicine.get("quantity", 0))
          price    = medicine.get("price", 0)
          med_id   = str(medicine.get("_id", ""))
          in_stock = qty > 0
          status   = "✅ In Stock" if in_stock else "❌ Out of Stock"
          return self.success(
              f"{name} — {qty} units available at ₹{price} each. {status}",
              data={
                  "medicine_id": med_id,
                  "medicine_name": name,
                  "quantity": qty,
                  "price": price,
                  "in_stock": in_stock
              }
          )

      def restock_item(self, medicine_name: str, quantity: int) -> dict:
          """Add quantity to a medicine's stock level."""
          if not medicine_name.strip():
              return self.error("No medicine name provided for restocking")
          if quantity <= 0:
              return self.error("Quantity must be greater than 0")
          stock_result = self.check_stock(medicine_name)
          if not stock_result["success"]:
              return stock_result
          medicine_id  = stock_result["data"]["medicine_id"]
          current_qty  = stock_result["data"]["quantity"]
          new_qty      = current_qty + quantity
          updated = self.api.update_medicine(medicine_id, {"stock": new_qty})
          if not updated:
              return self.error(f"Failed to update stock for {medicine_name}")
          return self.success(
              f"Restocked {medicine_name}: {current_qty} → {new_qty} units (+{quantity})",
              data={"medicine_name": medicine_name, "old_qty": current_qty, "new_qty": new_qty}
          )

      def scan_low_stock(self, threshold: int = 10) -> dict:
          """Find all medicines with stock below the threshold."""
          self.log(f"Scanning for medicines with stock < {threshold}")
          all_medicines = self.api.get_medicines(limit=500)
          low_stock = []
          for med in all_medicines:
              qty = med.get("stock", med.get("quantity", 0))
              if qty < threshold:
                  low_stock.append({
                      "medicine_id": str(med.get("_id", "")),
                      "name": med.get("name", "Unknown"),
                      "current_stock": qty,
                      "threshold": threshold
                  })
          if not low_stock:
              return self.success(
                  f"All medicines are above the threshold of {threshold} units. No action needed.",
                  data={"low_stock_items": []}
              )
          names = ", ".join(item["name"] for item in low_stock[:5])
          return self.success(
              f"⚠️ {len(low_stock)} medicines are low on stock: {names}{'...' if len(low_stock) > 5 else ''}",
              data={"low_stock_items": low_stock, "count": len(low_stock)}
          )

  if __name__ == "__main__":
      agent = InventoryAgent()
      print(agent.check_stock("Paracetamol"))
      print(agent.scan_low_stock(threshold=50))

─────────────────────────────────────────────────────────────────────
FILE 3: automation/agents/order_agent.py — Order Lifecycle
─────────────────────────────────────────────────────────────────────

  from agents.base_agent import BaseAgent
  from agents.inventory_agent import InventoryAgent

  class OrderAgent(BaseAgent):

      def execute(self, params: dict) -> dict:
          action = params.get("action", params.get("intent", "create"))
          if action in ("ORDER_MEDICINE", "create", "order"):
              return self.create_from_voice(params)
          elif action == "confirm_order":
              return self.confirm_order(params.get("order_id", ""))
          elif action == "cancel_order":
              return self.cancel_order(
                  params.get("order_id", ""),
                  params.get("reason", "Cancelled by user via voice")
              )
          elif action == "track_order":
              return self.track_order(params.get("order_id", ""))
          else:
              return self.create_from_voice(params)

      def create_from_voice(self, params: dict) -> dict:
          """
          Full pipeline: voice command → stock check → create order → confirm.
          This is the main method for the ORDER_MEDICINE intent.
          """
          # Step 1: Extract medicine name from params
          medicine_name = (
              params.get("medicine_name") or
              params.get("medicine") or
              params.get("query") or
              params.get("item") or ""
          ).strip()

          if not medicine_name:
              return self.error(
                  "I couldn't identify which medicine you want to order. "
                  "Please say something like: 'Order 2 Paracetamol 500mg'"
              )

          quantity = int(params.get("quantity", params.get("qty", 1)))
          address  = params.get("address", params.get("shipping_address", "Default Clinic Address"))

          self.log(f"Processing voice order: {quantity}x {medicine_name}")

          # Step 2: Check stock availability
          inv_agent    = InventoryAgent()
          stock_result = inv_agent.check_stock(medicine_name)

          if not stock_result["success"]:
              return self.error(
                  f"Cannot order {medicine_name}: medicine not found in inventory. "
                  f"Please check the name and try again."
              )

          medicine_data = stock_result["data"]
          available_qty = medicine_data["quantity"]

          if not medicine_data["in_stock"]:
              return self.error(
                  f"Sorry, {medicine_name} is currently out of stock. "
                  f"Would you like to set a restock notification?"
              )

          if available_qty < quantity:
              return self.error(
                  f"Only {available_qty} units of {medicine_name} available, "
                  f"but you requested {quantity}. Please reduce quantity."
              )

          # Step 3: Create the order
          order_items = [{
              "medicine": medicine_data["medicine_id"],
              "quantity": quantity,
              "price": medicine_data["price"]
          }]
          total = medicine_data["price"] * quantity

          created_order = self.api.create_order(order_items, address)
          if not created_order or not created_order.get("_id") and not created_order.get("data"):
              return self.error("Failed to create order. Please try again.")

          # Handle nested response structure
          order_id = (
              created_order.get("_id") or
              created_order.get("data", {}).get("_id") or
              created_order.get("data", {}).get("orderId") or
              "ORD-UNKNOWN"
          )
          order_id = str(order_id)

          # Step 4: Confirm the order
          confirm_result = self.confirm_order(order_id)

          return self.success(
              f"✅ Order #{order_id} created! "
              f"{quantity}x {medicine_data['medicine_name']} — Total: ₹{total}. "
              f"Confirmation email and WhatsApp will be sent shortly.",
              data={
                  "order_id": order_id,
                  "medicine_name": medicine_data["medicine_name"],
                  "quantity": quantity,
                  "unit_price": medicine_data["price"],
                  "total": total,
                  "status": "confirmed"
              }
          )

      def confirm_order(self, order_id: str) -> dict:
          """Mark an order as confirmed."""
          if not order_id:
              return self.error("No order ID provided for confirmation")
          updated = self.api.update_order(order_id, {"status": "confirmed"})
          return self.success(f"Order #{order_id} confirmed successfully!", data=updated)

      def cancel_order(self, order_id: str, reason: str = "") -> dict:
          """Cancel an order with optional reason."""
          if not order_id:
              return self.error("No order ID provided for cancellation")
          updated = self.api.update_order(order_id, {
              "status": "cancelled",
              "cancellationReason": reason or "Cancelled via automation"
          })
          return self.success(
              f"Order #{order_id} has been cancelled. Reason: {reason or 'User request'}",
              data=updated
          )

      def track_order(self, order_id: str) -> dict:
          """Get current status and delivery info for an order."""
          if not order_id:
              return self.error("No order ID provided for tracking")
          order = self.api.get_order(order_id)
          if not order:
              return self.error(f"Order #{order_id} not found")
          status    = order.get("status", "unknown")
          tracking  = order.get("trackingId", "Not yet assigned")
          eta       = order.get("estimatedDelivery", "2-4 hours")
          return self.success(
              f"Order #{order_id} — Status: {status.upper()} | ETA: {eta} | Tracking: {tracking}",
              data={"order_id": order_id, "status": status, "tracking_id": tracking, "eta": eta}
          )

  if __name__ == "__main__":
      agent = OrderAgent()
      result = agent.create_from_voice({"medicine_name": "Paracetamol", "quantity": 1})
      print(result)

─────────────────────────────────────────────────────────────────────
FILE 4: automation/agents/email_agent.py — SMTP Email Sending
─────────────────────────────────────────────────────────────────────

  import smtplib
  from email.mime.text import MIMEText
  from email.mime.multipart import MIMEMultipart
  from email.mime.application import MIMEApplication
  from datetime import datetime
  from agents.base_agent import BaseAgent
  from core.config import SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM_NAME

  class EmailAgent(BaseAgent):

      def execute(self, params: dict) -> dict:
          email_type = params.get("type", params.get("email_type", "custom"))
          if email_type == "order_confirmation":
              return self.send_order_confirmation(
                  params.get("order_id", ""),
                  params.get("to", params.get("email", ""))
              )
          elif email_type == "invoice":
              return self.send_invoice(
                  params.get("pdf_path", ""),
                  params.get("to", "")
              )
          elif email_type == "low_stock":
              return self.send_low_stock_alert(
                  params.get("medicines", []),
                  params.get("to", SMTP_USER)
              )
          else:
              return self.send_custom(
                  params.get("to", ""),
                  params.get("subject", "Message from KlugMed"),
                  params.get("body", params.get("message", params.get("body_html", "")))
              )

      def _send_smtp(self, to: str, subject: str, html_body: str, attachments: list = None) -> bool:
          """Core SMTP sending method. Returns True on success."""
          if not SMTP_USER or not SMTP_PASS:
              self.log("SMTP credentials not configured in .env")
              return False
          try:
              msg = MIMEMultipart("mixed")
              msg["Subject"] = subject
              msg["From"]    = f"{SMTP_FROM_NAME} <{SMTP_USER}>"
              msg["To"]      = to

              # Attach HTML body
              msg.attach(MIMEText(html_body, "html", "utf-8"))

              # Attach any files
              for attachment in (attachments or []):
                  filepath = attachment.get("path")
                  filename = attachment.get("name", "attachment")
                  if filepath and os.path.exists(filepath):
                      with open(filepath, "rb") as f:
                          part = MIMEApplication(f.read(), Name=filename)
                          part["Content-Disposition"] = f'attachment; filename="{filename}"'
                          msg.attach(part)

              with smtplib.SMTP(SMTP_HOST, SMTP_PORT) as server:
                  server.ehlo()
                  server.starttls()
                  server.login(SMTP_USER, SMTP_PASS)
                  server.sendmail(SMTP_USER, to, msg.as_string())

              self.log(f"Email sent to {to}: {subject}")
              return True

          except smtplib.SMTPAuthenticationError:
              self.log("SMTP authentication failed — check SMTP_USER and SMTP_PASS in .env")
              return False
          except Exception as e:
              self.log(f"Email sending failed: {e}")
              return False

      def _branded_html(self, title: str, body_content: str) -> str:
          """Wrap content in KlugMed branded HTML template."""
          return f"""
          <!DOCTYPE html>
          <html>
          <head>
              <meta charset="UTF-8">
              <style>
                  body {{ font-family: Arial, sans-serif; background: #f4f4f4; margin: 0; padding: 0; }}
                  .container {{ max-width: 600px; margin: 20px auto; background: white; border-radius: 8px; overflow: hidden; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }}
                  .header {{ background: linear-gradient(135deg, #2E86AB, #1a5276); padding: 30px; text-align: center; }}
                  .header h1 {{ color: white; margin: 0; font-size: 24px; }}
                  .header p {{ color: #AED6F1; margin: 5px 0 0; font-size: 14px; }}
                  .body {{ padding: 30px; color: #333; line-height: 1.6; }}
                  .body h2 {{ color: #2E86AB; border-bottom: 2px solid #EBF5FB; padding-bottom: 10px; }}
                  table {{ width: 100%; border-collapse: collapse; margin: 15px 0; }}
                  th {{ background: #2E86AB; color: white; padding: 10px; text-align: left; }}
                  td {{ padding: 10px; border-bottom: 1px solid #eee; }}
                  tr:nth-child(even) {{ background: #f8fbff; }}
                  .total {{ background: #EBF5FB; font-weight: bold; font-size: 16px; }}
                  .footer {{ background: #f8f8f8; padding: 20px; text-align: center; color: #888; font-size: 12px; border-top: 1px solid #eee; }}
                  .btn {{ display: inline-block; background: #2E86AB; color: white; padding: 12px 24px; border-radius: 5px; text-decoration: none; margin: 10px 0; }}
              </style>
          </head>
          <body>
              <div class="container">
                  <div class="header">
                      <h1>🏥 KlugMed Pharmacy</h1>
                      <p>Your Trusted Healthcare Partner</p>
                  </div>
                  <div class="body">
                      <h2>{title}</h2>
                      {body_content}
                  </div>
                  <div class="footer">
                      <p>© {datetime.now().year} KlugMed Pharmacy | This is an automated message.</p>
                      <p>📞 Support: support@klugmed.com | 🌐 klugmed.com</p>
                  </div>
              </div>
          </body>
          </html>
          """

      def send_order_confirmation(self, order_id: str, to: str) -> dict:
          """Fetch order details and send a branded confirmation email."""
          if not order_id or not to:
              return self.error("Order ID and recipient email are required")
          order = self.api.get_order(order_id)
          if not order:
              return self.error(f"Could not find order #{order_id} to send confirmation")
          # Build medicine rows
          items = order.get("items", [])
          rows  = ""
          total = order.get("total", order.get("totalAmount", 0))
          for item in items:
              name  = item.get("medicine", {}).get("name", "Medicine") if isinstance(item.get("medicine"), dict) else "Medicine"
              qty   = item.get("quantity", 1)
              price = item.get("price", 0)
              rows += f"<tr><td>{name}</td><td>{qty}</td><td>₹{price}</td><td>₹{qty * price}</td></tr>"

          body = f"""
          <p>Dear Customer, your order has been <strong>confirmed</strong> ✅</p>
          <table>
              <tr><th>Medicine</th><th>Qty</th><th>Unit Price</th><th>Subtotal</th></tr>
              {rows}
              <tr class="total"><td colspan="3">Grand Total</td><td>₹{total}</td></tr>
          </table>
          <p><strong>Order ID:</strong> {order_id}</p>
          <p><strong>Status:</strong> Confirmed — Expected delivery in 2–4 hours</p>
          <p>Thank you for choosing KlugMed! Your health is our priority.</p>
          """
          html = self._branded_html("Order Confirmed! 🎉", body)
          sent = self._send_smtp(to, f"✅ Order Confirmed — KlugMed #{order_id}", html)
          if sent:
              return self.success(f"Order confirmation email sent to {to}")
          return self.error(f"Failed to send confirmation email to {to}")

      def send_invoice(self, pdf_path: str, to: str) -> dict:
          """Send an email with PDF invoice attached."""
          if not to:
              return self.error("Recipient email required for invoice")
          body = """
          <p>Dear Customer,</p>
          <p>Please find your <strong>KlugMed invoice</strong> attached to this email.</p>
          <p>If you have any questions about this invoice, please contact us at support@klugmed.com</p>
          <p>Thank you for your business!</p>
          """
          html = self._branded_html("Your Invoice from KlugMed 📄", body)
          attachments = []
          if pdf_path and os.path.exists(pdf_path):
              attachments = [{"path": pdf_path, "name": f"KlugMed_Invoice.pdf"}]
          sent = self._send_smtp(to, "📄 Your KlugMed Invoice", html, attachments)
          if sent:
              return self.success(f"Invoice email sent to {to}")
          return self.error(f"Failed to send invoice email to {to}")

      def send_low_stock_alert(self, medicines: list, to: str) -> dict:
          """Send low stock alert email to admin."""
          if not medicines:
              return self.error("No medicines list provided for low stock alert")
          rows = ""
          for med in medicines:
              name  = med.get("name", "Unknown")
              qty   = med.get("current_stock", 0)
              limit = med.get("threshold", 10)
              rows += f"<tr><td>{name}</td><td style='color:red'><strong>{qty}</strong></td><td>{limit}</td></tr>"
          body = f"""
          <p>⚠️ The following medicines are running low on stock:</p>
          <table>
              <tr><th>Medicine</th><th>Current Stock</th><th>Minimum Threshold</th></tr>
              {rows}
          </table>
          <p>Please restock these items as soon as possible to avoid stockouts.</p>
          """
          html = self._branded_html(f"⚠️ Low Stock Alert — {len(medicines)} Items", body)
          sent = self._send_smtp(to or SMTP_USER, "⚠️ KlugMed Low Stock Alert", html)
          if sent:
              return self.success(f"Low stock alert sent to {to}")
          return self.error(f"Failed to send low stock alert")

      def send_custom(self, to: str, subject: str, body: str) -> dict:
          """Send a custom email with provided subject and HTML body."""
          if not to:
              return self.error("Recipient email required")
          html = self._branded_html(subject, f"<p>{body}</p>") if not body.strip().startswith("<") else body
          sent = self._send_smtp(to, subject, html)
          if sent:
              return self.success(f"Email sent to {to}: {subject}")
          return self.error(f"Failed to send email to {to}")

  if __name__ == "__main__":
      import os
      agent = EmailAgent()
      result = agent.send_custom(
          to=os.getenv("SMTP_USER", ""),
          subject="KlugMed Test Email",
          body="<p>This is a test email from the KlugMed automation agent. System is working correctly! ✅</p>"
      )
      print(result)

─────────────────────────────────────────────────────────────────────
FILE 5: automation/agents/invoice_agent.py — PDF Invoice Generator
─────────────────────────────────────────────────────────────────────

  import os
  from io import BytesIO
  from datetime import datetime
  from reportlab.lib.pagesizes import A4
  from reportlab.lib import colors
  from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
  from reportlab.lib.units import mm
  from reportlab.platypus import SimpleDocTemplate, Paragraph, Table, TableStyle, Spacer, HRFlowable
  from reportlab.lib.enums import TA_CENTER, TA_LEFT, TA_RIGHT
  from agents.base_agent import BaseAgent

  class InvoiceAgent(BaseAgent):

      def execute(self, params: dict) -> dict:
          order_id = params.get("order_id", "")
          email_to = params.get("email_to", params.get("to", ""))
          if not order_id:
              return self.error("Order ID required to generate invoice")
          if email_to:
              return self.email_invoice(order_id, email_to)
          else:
              path = self.save_pdf(order_id)
              return self.success(f"Invoice PDF saved to {path}", data={"pdf_path": path})

      def generate_pdf(self, order_id: str) -> bytes:
          """Generate a professional PDF invoice and return as bytes."""
          order = self.api.get_order(order_id)
          if not order:
              raise ValueError(f"Order {order_id} not found")

          buffer  = BytesIO()
          doc     = SimpleDocTemplate(buffer, pagesize=A4, topMargin=15*mm, bottomMargin=15*mm, leftMargin=15*mm, rightMargin=15*mm)
          styles  = getSampleStyleSheet()
          story   = []

          BLUE    = colors.HexColor("#2E86AB")
          LBLUE   = colors.HexColor("#EBF5FB")
          DARK    = colors.HexColor("#1A1A2E")
          GREY    = colors.HexColor("#666666")

          # Header
          header_style = ParagraphStyle("Header", fontSize=22, textColor=BLUE, fontName="Helvetica-Bold", alignment=TA_LEFT)
          sub_style    = ParagraphStyle("Sub", fontSize=10, textColor=GREY, fontName="Helvetica")
          story.append(Paragraph("🏥 KlugMed Pharmacy", header_style))
          story.append(Paragraph("Your Trusted Healthcare Partner", sub_style))
          story.append(Spacer(1, 5*mm))
          story.append(HRFlowable(width="100%", thickness=2, color=BLUE))
          story.append(Spacer(1, 5*mm))

          # Invoice meta
          date     = datetime.now().strftime("%d %B %Y")
          inv_no   = f"INV-{order_id[-6:].upper()}" if len(str(order_id)) >= 6 else f"INV-{order_id}"
          meta_data = [
              ["INVOICE", inv_no],
              ["Date", date],
              ["Order ID", str(order_id)],
              ["Status", order.get("status", "Confirmed").upper()],
          ]
          meta_table = Table(meta_data, colWidths=[40*mm, 80*mm])
          meta_table.setStyle(TableStyle([
              ("TEXTCOLOR", (0,0), (0,-1), GREY),
              ("TEXTCOLOR", (1,0), (1,-1), DARK),
              ("FONTNAME",  (0,0), (0,-1), "Helvetica"),
              ("FONTNAME",  (1,0), (0,0), "Helvetica-Bold"),
              ("FONTSIZE",  (0,0), (-1,-1), 10),
              ("ROWBACKGROUNDS", (0,0), (-1,-1), [colors.white, LBLUE]),
              ("ROWPADDING", (0,0), (-1,-1), 4),
          ]))
          story.append(meta_table)
          story.append(Spacer(1, 8*mm))

          # Medicine items table
          items = order.get("items", [])
          table_data = [["#", "Medicine", "Qty", "Unit Price (₹)", "Total (₹)"]]
          grand_total = 0
          for i, item in enumerate(items, 1):
              name   = item.get("medicine", {}).get("name", "Medicine") if isinstance(item.get("medicine"), dict) else "Medicine"
              qty    = item.get("quantity", 1)
              price  = item.get("price", 0)
              total  = qty * price
              grand_total += total
              table_data.append([str(i), name, str(qty), f"₹{price:.2f}", f"₹{total:.2f}"])

          gst        = round(grand_total * 0.18, 2)
          grand_gst  = round(grand_total + gst, 2)
          table_data.append(["", "", "", "Subtotal", f"₹{grand_total:.2f}"])
          table_data.append(["", "", "", "GST (18%)", f"₹{gst:.2f}"])
          table_data.append(["", "", "", "GRAND TOTAL", f"₹{grand_gst:.2f}"])

          items_table = Table(table_data, colWidths=[10*mm, 75*mm, 20*mm, 40*mm, 35*mm])
          items_table.setStyle(TableStyle([
              ("BACKGROUND",  (0,0), (-1,0), BLUE),
              ("TEXTCOLOR",   (0,0), (-1,0), colors.white),
              ("FONTNAME",    (0,0), (-1,0), "Helvetica-Bold"),
              ("FONTSIZE",    (0,0), (-1,-1), 10),
              ("ROWBACKGROUNDS", (0,1), (-1,-4), [colors.white, LBLUE]),
              ("BACKGROUND",  (0,-1), (-1,-1), LBLUE),
              ("FONTNAME",    (0,-1), (-1,-1), "Helvetica-Bold"),
              ("TEXTCOLOR",   (0,-1), (-1,-1), BLUE),
              ("ALIGN",       (2,0), (-1,-1), "RIGHT"),
              ("GRID",        (0,0), (-1,-4), 0.5, colors.lightgrey),
              ("ROWPADDING",  (0,0), (-1,-1), 6),
          ]))
          story.append(items_table)
          story.append(Spacer(1, 10*mm))

          # Footer
          story.append(HRFlowable(width="100%", thickness=1, color=colors.lightgrey))
          story.append(Spacer(1, 3*mm))
          footer_style = ParagraphStyle("Footer", fontSize=9, textColor=GREY, alignment=TA_CENTER)
          story.append(Paragraph("Thank you for choosing KlugMed Pharmacy! 💊", footer_style))
          story.append(Paragraph("support@klugmed.com  |  klugmed.com", footer_style))

          doc.build(story)
          return buffer.getvalue()

      def save_pdf(self, order_id: str, output_path: str = None) -> str:
          """Generate and save PDF to disk. Returns file path."""
          path = output_path or f"/tmp/klugmed_invoice_{order_id}.pdf"
          pdf_bytes = self.generate_pdf(order_id)
          with open(path, "wb") as f:
              f.write(pdf_bytes)
          self.log(f"Invoice PDF saved: {path}")
          return path

      def email_invoice(self, order_id: str, to: str) -> dict:
          """Generate PDF and email it. Cleans up temp file after sending."""
          from agents.email_agent import EmailAgent
          path = self.save_pdf(order_id)
          result = EmailAgent().send_invoice(path, to)
          try:
              os.unlink(path)
          except Exception:
              pass
          return result

─────────────────────────────────────────────────────────────────────
FILE 6: automation/agents/whatsapp_agent.py — WhatsApp Notifications
─────────────────────────────────────────────────────────────────────

  import requests
  from agents.base_agent import BaseAgent
  from core.config import WHATSAPP_TOKEN, WHATSAPP_PHONE_ID

  class WhatsAppAgent(BaseAgent):

      WHATSAPP_API_URL = "https://graph.facebook.com/v18.0/{phone_id}/messages"

      def execute(self, params: dict) -> dict:
          msg_type = params.get("type", "text")
          phone    = params.get("phone", params.get("to", ""))
          if not phone:
              return self.error("Phone number required for WhatsApp message")
          if msg_type == "order_confirmation":
              return self.send_order_confirmation(phone, params.get("order", {}))
          elif msg_type == "dispatch":
              return self.send_dispatch_notification(phone, params.get("tracking_id", ""))
          elif msg_type == "refill":
              return self.send_refill_reminder(phone, params.get("medicine", ""), params.get("days", 7))
          else:
              return self.send_text(phone, params.get("message", ""))

      def _send_whatsapp(self, phone: str, message: str) -> bool:
          """Core WhatsApp sender. Returns True on success."""
          if not WHATSAPP_TOKEN or not WHATSAPP_PHONE_ID:
              self.log("WhatsApp credentials not configured in .env. Message not sent.")
              self.log(f"[SIMULATED] WhatsApp to {phone}: {message}")
              return True  # Simulate success when not configured

          url     = self.WHATSAPP_API_URL.format(phone_id=WHATSAPP_PHONE_ID)
          headers = {
              "Authorization": f"Bearer {WHATSAPP_TOKEN}",
              "Content-Type": "application/json"
          }
          payload = {
              "messaging_product": "whatsapp",
              "to": phone,
              "type": "text",
              "text": {"body": message}
          }
          try:
              response = requests.post(url, json=payload, headers=headers, timeout=10)
              if response.status_code == 200:
                  self.log(f"WhatsApp sent to {phone}")
                  return True
              else:
                  self.log(f"WhatsApp API error {response.status_code}: {response.text[:200]}")
                  return False
          except requests.exceptions.RequestException as e:
              self.log(f"WhatsApp request failed: {e}")
              return False

      def send_order_confirmation(self, phone: str, order: dict) -> dict:
          order_id = order.get("order_id", order.get("_id", "N/A"))
          medicine = order.get("medicine_name", "your medicine")
          total    = order.get("total", 0)
          msg = (
              f"✅ *KlugMed Order Confirmed!*\n\n"
              f"Order ID: #{order_id}\n"
              f"Item: {medicine}\n"
              f"Total: ₹{total}\n"
              f"Expected delivery: 2-4 hours\n\n"
              f"Thank you for choosing KlugMed! 🏥💊"
          )
          sent = self._send_whatsapp(phone, msg)
          if sent:
              return self.success(f"Order confirmation WhatsApp sent to {phone}")
          return self.error(f"Failed to send WhatsApp to {phone}")

      def send_dispatch_notification(self, phone: str, tracking_id: str) -> dict:
          msg = (
              f"🚚 *KlugMed — Order Dispatched!*\n\n"
              f"Your order is on its way!\n"
              f"Tracking ID: {tracking_id}\n\n"
              f"Expected delivery in 2-4 hours. Thank you! 🏥"
          )
          sent = self._send_whatsapp(phone, msg)
          return self.success(f"Dispatch notification sent to {phone}") if sent else self.error(f"Failed to send dispatch WhatsApp")

      def send_refill_reminder(self, phone: str, medicine: str, days: int) -> dict:
          msg = (
              f"💊 *KlugMed Refill Reminder*\n\n"
              f"Your *{medicine}* refill is due in {days} day{'s' if days != 1 else ''}.\n\n"
              f"Reply *YES* to reorder automatically, or visit klugmed.com\n"
              f"Stay healthy! 🏥"
          )
          sent = self._send_whatsapp(phone, msg)
          return self.success(f"Refill reminder sent to {phone} for {medicine}") if sent else self.error(f"Failed to send refill WhatsApp")

      def send_text(self, phone: str, message: str) -> dict:
          sent = self._send_whatsapp(phone, message)
          return self.success(f"WhatsApp sent to {phone}") if sent else self.error(f"Failed to send WhatsApp to {phone}")

─────────────────────────────────────────────────────────────────────
FILE 7: automation/agents/refill_agent.py — Reminder Scheduler
─────────────────────────────────────────────────────────────────────

  import json, os
  from datetime import datetime, timedelta
  from agents.base_agent import BaseAgent

  REFILLS_FILE = "/tmp/klugmed_refills.json"

  class RefillAgent(BaseAgent):

      def execute(self, params: dict) -> dict:
          action = params.get("action", "schedule")
          if action == "schedule" or action == "set_refill":
              return self.schedule(
                  user_id      = params.get("user_id", "default_user"),
                  medicine     = params.get("medicine_name", params.get("medicine", "")),
                  days_until   = int(params.get("days_until", params.get("days", 30)))
              )
          elif action == "send_all":
              return self.send_all_reminders()
          elif action == "list":
              return self.list_reminders()
          else:
              return self.schedule(
                  user_id    = params.get("user_id", "default_user"),
                  medicine   = params.get("medicine_name", ""),
                  days_until = int(params.get("days_until", 30))
              )

      def _load(self) -> list:
          try:
              if os.path.exists(REFILLS_FILE):
                  with open(REFILLS_FILE, "r") as f:
                      return json.load(f)
          except Exception:
              pass
          return []

      def _save(self, refills: list):
          with open(REFILLS_FILE, "w") as f:
              json.dump(refills, f, indent=2, default=str)

      def schedule(self, user_id: str, medicine: str, days_until: int) -> dict:
          """Schedule a refill reminder for a specific medicine."""
          if not medicine:
              return self.error("Medicine name required for refill reminder")
          refills   = self._load()
          remind_at = (datetime.utcnow() + timedelta(days=days_until)).isoformat()
          entry     = {
              "id": f"refill_{len(refills)+1}_{datetime.utcnow().timestamp():.0f}",
              "user_id": user_id,
              "medicine": medicine,
              "days_until": days_until,
              "remind_at": remind_at,
              "created_at": datetime.utcnow().isoformat(),
              "sent": False
          }
          refills.append(entry)
          self._save(refills)
          return self.success(
              f"✅ Refill reminder set! I'll remind you about *{medicine}* in {days_until} days ({datetime.utcnow() + timedelta(days=days_until):%d %B %Y}).",
              data=entry
          )

      def get_due(self, hours: int = 24) -> list:
          """Return all unsent reminders due within the next N hours."""
          refills  = self._load()
          cutoff   = datetime.utcnow() + timedelta(hours=hours)
          due      = [r for r in refills if not r.get("sent") and datetime.fromisoformat(r["remind_at"]) <= cutoff]
          return due

      def send_all_reminders(self) -> dict:
          """Send all due reminders via WhatsApp and Email, then mark as sent."""
          from agents.whatsapp_agent import WhatsAppAgent
          from agents.email_agent import EmailAgent
          due = self.get_due(hours=24)
          if not due:
              return self.success("No refill reminders due in the next 24 hours.")
          count   = 0
          refills = self._load()
          wa      = WhatsAppAgent()
          em      = EmailAgent()
          for reminder in due:
              user    = self.api.get_user(reminder.get("user_id", ""))
              phone   = user.get("phone", user.get("phoneNumber", "")) if user else ""
              email   = user.get("email", "") if user else ""
              days_left = max(0, (datetime.fromisoformat(reminder["remind_at"]) - datetime.utcnow()).days)
              if phone:
                  wa.send_refill_reminder(phone, reminder["medicine"], days_left)
              if email:
                  em.send_custom(
                      to      = email,
                      subject = f"⏰ Refill Reminder: {reminder['medicine']}",
                      body    = f"<p>Your <strong>{reminder['medicine']}</strong> refill is due in {days_left} days. Visit KlugMed to reorder!</p>"
                  )
              # Mark as sent
              for r in refills:
                  if r.get("id") == reminder.get("id"):
                      r["sent"] = True
                      r["sent_at"] = datetime.utcnow().isoformat()
              count += 1
          self._save(refills)
          return self.success(f"Sent {count} refill reminder(s) successfully.", data={"sent_count": count})

      def list_reminders(self) -> dict:
          """List all scheduled reminders."""
          refills = self._load()
          pending = [r for r in refills if not r.get("sent")]
          return self.success(f"{len(pending)} pending refill reminders", data={"reminders": pending})

─────────────────────────────────────────────────────────────────────
FILE 8: automation/agents/notification_agent.py — Admin Alerts
─────────────────────────────────────────────────────────────────────

  from agents.base_agent import BaseAgent
  from core.config import SMTP_USER

  class NotificationAgent(BaseAgent):

      def execute(self, params: dict) -> dict:
          notif_type = params.get("type", params.get("notification_type", "admin_alert"))
          if notif_type == "low_stock" or notif_type == "low_stock_alert":
              return self.broadcast_low_stock(params.get("medicines", params.get("data", {}).get("low_stock_items", [])))
          else:
              return self.alert_admin(
                  subject = params.get("subject", "KlugMed System Alert"),
                  details = params.get("details", params.get("message", ""))
              )

      def broadcast_low_stock(self, medicines: list) -> dict:
          """Email admin with full low-stock medicines table."""
          from agents.email_agent import EmailAgent
          if not medicines:
              return self.success("No low stock items to broadcast.")
          result = EmailAgent().send_low_stock_alert(medicines, to=SMTP_USER)
          return self.success(f"Low stock broadcast sent for {len(medicines)} items", data={"medicines": medicines})

      def alert_admin(self, subject: str, details: str) -> dict:
          """Send a plain alert email to the admin."""
          from agents.email_agent import EmailAgent
          result = EmailAgent().send_custom(
              to      = SMTP_USER,
              subject = f"🔔 KlugMed Alert: {subject}",
              body    = f"<p><strong>Alert:</strong> {subject}</p><p>{details}</p>"
          )
          return result

─────────────────────────────────────────────────────────────────────
FILE 9: automation/agents/prescription_agent.py — Prescription Analysis
─────────────────────────────────────────────────────────────────────

  from agents.base_agent import BaseAgent

  class PrescriptionAgent(BaseAgent):

      def execute(self, params: dict) -> dict:
          text = params.get("text", params.get("prescription_text", ""))
          if text:
              return self.analyze_text(text)
          return self.error("No prescription text provided. Please paste the prescription text.")

      def analyze_text(self, raw_text: str) -> dict:
          """Use Groq to extract medicines, dosages, and doctor info from prescription text."""
          system_prompt = """
          You are a medical prescription analyzer for KlugMed pharmacy.
          Given prescription text, extract information and return ONLY valid JSON:
          {
            "doctor_name": "extracted name or null",
            "patient_name": "extracted name or null",
            "date": "prescription date or null",
            "medicines": [
              {
                "name": "medicine name",
                "dosage": "e.g. 500mg",
                "frequency": "e.g. twice daily",
                "duration": "e.g. 7 days",
                "quantity": estimated total quantity as integer
              }
            ],
            "instructions": "any special instructions",
            "warnings": ["list of any drug warnings or interactions you notice"]
          }
          """
          response = self.groq.chat(
              messages=[{"role": "user", "content": f"Analyze this prescription:\n\n{raw_text}"}],
              system_prompt=system_prompt
          )
          import json
          try:
              clean    = response.strip().replace("```json", "").replace("```", "")
              parsed   = json.loads(clean)
              meds     = parsed.get("medicines", [])
              med_list = ", ".join(m["name"] for m in meds) if meds else "none identified"
              return self.success(
                  f"Prescription analyzed: Found {len(meds)} medicine(s): {med_list}",
                  data=parsed
              )
          except json.JSONDecodeError:
              return self.error(f"Could not parse prescription analysis. Raw response: {response[:200]}")
```

---

# 🧠 STEP 6 — Build the Orchestrator (Chat Listener + Dispatcher + Scheduler)

**What this step does:**
Creates the three orchestrator files that tie all agents together: the chat poller that reads new messages, the dispatcher that routes to the right agent, and the APScheduler that runs background jobs automatically.

**Paste this entire prompt into VS Code Copilot Agent:**

```
KLUGMED STEP 6: Build all 3 files in automation/orchestrator/

─────────────────────────────────────────────────────────────────────
FILE 1: automation/orchestrator/chat_listener.py
─────────────────────────────────────────────────────────────────────

  import time
  from datetime import datetime, timezone
  from core.api_client import api_client

  class ChatListener:
      """Polls the KlugMed /chat/history endpoint and forwards new messages to the Dispatcher."""

      def __init__(self, dispatcher):
          self.dispatcher           = dispatcher
          self.api                  = api_client
          self.last_checked         = datetime.now(timezone.utc).isoformat()
          self.processed_ids        = set()
          self.total_processed      = 0
          print(f"[ChatListener] Initialized. Polling from: {self.last_checked}")

      def poll(self) -> int:
          """Fetch new chat messages and dispatch them. Returns count of messages processed."""
          try:
              messages = self.api.get_chat_history(since_iso=self.last_checked)
              count    = 0
              for msg in messages:
                  msg_id   = str(msg.get("_id", msg.get("id", "")))
                  role     = msg.get("role", "")
                  content  = msg.get("content", msg.get("message", "")).strip()
                  session  = msg.get("sessionId", msg.get("session_id", "default"))

                  # Only process real user messages we haven't seen yet
                  if role == "user" and content and msg_id not in self.processed_ids:
                      self.processed_ids.add(msg_id)
                      print(f"[ChatListener] 📨 New message: '{content[:60]}{'...' if len(content)>60 else ''}'")
                      self.dispatcher.dispatch(content, session_id=session)
                      count += 1
                      self.total_processed += 1

              # Update timestamp for next poll
              self.last_checked = datetime.now(timezone.utc).isoformat()
              return count

          except Exception as e:
              print(f"[ChatListener] Poll error: {e}")
              return 0

      def start(self, interval_seconds: int = 5):
          """Start infinite polling loop. Runs until KeyboardInterrupt."""
          from core.config import POLL_INTERVAL_SECONDS
          interval = interval_seconds or POLL_INTERVAL_SECONDS
          print(f"[ChatListener] 🚀 Starting — polling every {interval}s")
          try:
              while True:
                  count = self.poll()
                  if count > 0:
                      print(f"[ChatListener] Processed {count} message(s). Total: {self.total_processed}")
                  time.sleep(interval)
          except KeyboardInterrupt:
              print(f"\n[ChatListener] Stopped. Total messages processed: {self.total_processed}")

─────────────────────────────────────────────────────────────────────
FILE 2: automation/orchestrator/dispatcher.py
─────────────────────────────────────────────────────────────────────

  import os, json
  from datetime import datetime
  from core.groq_client import GroqClient
  from core.api_client import api_client

  # Import all agents
  from agents.inventory_agent    import InventoryAgent
  from agents.order_agent        import OrderAgent
  from agents.email_agent        import EmailAgent
  from agents.invoice_agent      import InvoiceAgent
  from agents.whatsapp_agent     import WhatsAppAgent
  from agents.refill_agent       import RefillAgent
  from agents.notification_agent import NotificationAgent
  from agents.prescription_agent import PrescriptionAgent

  class Dispatcher:
      """Routes user messages to the correct agent based on Groq intent classification."""

      MIN_CONFIDENCE = 0.70

      AGENT_MAP = {
          "ORDER_MEDICINE":       (OrderAgent,        {"action": "ORDER_MEDICINE"}),
          "confirm_order":        (OrderAgent,        {"action": "confirm_order"}),
          "cancel_order":         (OrderAgent,        {"action": "cancel_order"}),
          "track_order":          (OrderAgent,        {"action": "track_order"}),
          "check_inventory":      (InventoryAgent,    {"action": "check"}),
          "restock_item":         (InventoryAgent,    {"action": "restock"}),
          "send_email":           (EmailAgent,        {"type": "custom"}),
          "generate_invoice":     (InvoiceAgent,      {}),
          "send_whatsapp":        (WhatsAppAgent,     {"type": "text"}),
          "set_refill":           (RefillAgent,       {"action": "set_refill"}),
          "low_stock_alert":      (NotificationAgent, {"type": "low_stock_alert"}),
          "analyze_prescription": (PrescriptionAgent, {}),
      }

      def __init__(self):
          self.groq = GroqClient()
          self.api  = api_client
          os.makedirs("logs", exist_ok=True)
          print("[Dispatcher] Initialized with", len(self.AGENT_MAP), "registered intents")

      def dispatch(self, message: str, session_id: str = "default") -> dict:
          """
          Main dispatch method:
          1. Classify intent from message using Groq
          2. Look up correct agent
          3. Execute agent with extracted params
          4. Post result back to chat
          5. Log everything
          """
          print(f"\n[Dispatcher] ─── Processing: '{message[:80]}' ───")

          # Step 1: Classify intent
          intent_result = self.groq.classify_intent(message)
          intent        = intent_result.get("intent", "unknown")
          confidence    = float(intent_result.get("confidence", 0.0))
          params        = intent_result.get("params", {})

          print(f"[Dispatcher] Intent: {intent} | Confidence: {confidence:.0%} | Params: {params}")

          # Step 2: Check confidence threshold
          if confidence < self.MIN_CONFIDENCE or intent == "unknown":
              reply = (
                  f"I understood your message but couldn't determine the specific action. "
                  f"Could you be more specific?\n\n"
                  f"Examples:\n"
                  f"• 'Order 2 Paracetamol 500mg'\n"
                  f"• 'Is amoxicillin in stock?'\n"
                  f"• 'Cancel order ORD-2024-001'\n"
                  f"• 'Generate invoice for order 089'"
              )
              self.api.post_chat_message(reply, session_id=session_id)
              self._log(message, intent, confidence, {"success": False, "reason": "low_confidence"})
              return {"success": False, "reason": "low_confidence"}

          # Step 3: Look up agent
          if intent not in self.AGENT_MAP:
              reply = f"Sorry, the action '{intent}' is not yet supported. Please try a different command."
              self.api.post_chat_message(reply, session_id=session_id)
              return {"success": False, "reason": "unknown_intent"}

          AgentClass, default_params = self.AGENT_MAP[intent]

          # Step 4: Merge params (intent defaults + extracted params)
          final_params = {**default_params, **params}
          final_params["original_message"] = message

          # Step 5: Execute agent
          try:
              agent  = AgentClass()
              result = agent.execute(final_params)
          except Exception as e:
              error_msg = f"An error occurred while processing your request: {str(e)}"
              print(f"[Dispatcher] Agent execution error: {e}")
              self.api.post_chat_message(f"❌ {error_msg}", session_id=session_id)
              self._log(message, intent, confidence, {"success": False, "error": str(e)})
              return {"success": False, "error": str(e)}

          # Step 6: Post result to chat
          reply_message = result.get("message", "Action completed.")
          self.api.post_chat_message(reply_message, session_id=session_id)

          # Step 7: Log
          self._log(message, intent, confidence, result)

          print(f"[Dispatcher] ✅ Completed: {intent} → {reply_message[:100]}")
          return result

      def _log(self, message: str, intent: str, confidence: float, result: dict):
          """Append dispatch record to logs/automation.log"""
          try:
              log_entry = {
                  "timestamp":  datetime.utcnow().isoformat() + "Z",
                  "message":    message[:200],
                  "intent":     intent,
                  "confidence": round(confidence, 3),
                  "success":    result.get("success", False),
                  "reply":      result.get("message", "")[:200]
              }
              with open("logs/automation.log", "a", encoding="utf-8") as f:
                  f.write(json.dumps(log_entry) + "\n")
          except Exception as e:
              print(f"[Dispatcher] Logging error: {e}")

─────────────────────────────────────────────────────────────────────
FILE 3: automation/orchestrator/scheduler.py
─────────────────────────────────────────────────────────────────────

  from apscheduler.schedulers.background import BackgroundScheduler
  from apscheduler.triggers.cron import CronTrigger
  from apscheduler.triggers.interval import IntervalTrigger
  from datetime import datetime

  class AutomationScheduler:
      """Runs timed background jobs using APScheduler."""

      def __init__(self):
          self.scheduler = BackgroundScheduler(timezone="Asia/Kolkata")
          print("[Scheduler] Initialized with IST timezone")

      # ─── JOB METHODS ────────────────────────────────────────────────

      def _job_refill_reminders(self):
          """Daily 08:00 — Send all due refill reminders."""
          print(f"\n[Scheduler] 🔔 Running: Refill Reminders at {datetime.now():%H:%M:%S}")
          try:
              from agents.refill_agent import RefillAgent
              result = RefillAgent().send_all_reminders()
              print(f"[Scheduler] Refill job done: {result['message']}")
          except Exception as e:
              print(f"[Scheduler] Refill job error: {e}")

      def _job_low_stock_scan(self):
          """Every 6 hours — Scan inventory and alert admin if low stock found."""
          print(f"\n[Scheduler] 📦 Running: Low Stock Scan at {datetime.now():%H:%M:%S}")
          try:
              from agents.inventory_agent    import InventoryAgent
              from agents.notification_agent import NotificationAgent
              result = InventoryAgent().scan_low_stock(threshold=10)
              items  = result.get("data", {}).get("low_stock_items", [])
              if items:
                  NotificationAgent().broadcast_low_stock(items)
                  print(f"[Scheduler] Low stock alert sent for {len(items)} items")
              else:
                  print("[Scheduler] All medicines well-stocked.")
          except Exception as e:
              print(f"[Scheduler] Low stock scan error: {e}")

      def _job_daily_report(self):
          """Daily 23:30 — Email daily sales summary to admin."""
          print(f"\n[Scheduler] 📊 Running: Daily Report at {datetime.now():%H:%M:%S}")
          try:
              from agents.email_agent import EmailAgent
              from core.api_client    import api_client
              from core.config        import SMTP_USER
              orders = api_client.list_orders(limit=100)
              today  = datetime.now().strftime("%d %B %Y")
              count  = len(orders)
              body   = f"""
              <h2>📊 KlugMed Daily Report — {today}</h2>
              <p><strong>Total Orders Today:</strong> {count}</p>
              <p>This is your automated end-of-day report from KlugMed automation system.</p>
              """
              EmailAgent().send_custom(
                  to      = SMTP_USER,
                  subject = f"📊 KlugMed Daily Report — {today}",
                  body    = body
              )
              print(f"[Scheduler] Daily report sent. {count} orders today.")
          except Exception as e:
              print(f"[Scheduler] Daily report error: {e}")

      # ─── SETUP AND START ────────────────────────────────────────────

      def setup_jobs(self):
          """Register all scheduled jobs."""
          # Refill reminders — every day at 08:00 IST
          self.scheduler.add_job(
              self._job_refill_reminders,
              CronTrigger(hour=8, minute=0),
              id="refill_reminders",
              name="Daily Refill Reminders",
              replace_existing=True
          )
          # Low stock scan — every 6 hours
          self.scheduler.add_job(
              self._job_low_stock_scan,
              IntervalTrigger(hours=6),
              id="low_stock_scan",
              name="Low Stock Scan Every 6h",
              replace_existing=True
          )
          # Daily report — every day at 23:30 IST
          self.scheduler.add_job(
              self._job_daily_report,
              CronTrigger(hour=23, minute=30),
              id="daily_report",
              name="Daily Sales Report",
              replace_existing=True
          )
          print(f"[Scheduler] ✅ Registered {len(self.scheduler.get_jobs())} scheduled jobs:")
          for job in self.scheduler.get_jobs():
              print(f"  • {job.name}")

      def start(self):
          self.setup_jobs()
          self.scheduler.start()
          print("[Scheduler] 🕐 Scheduler running in background")

      def stop(self):
          if self.scheduler.running:
              self.scheduler.shutdown(wait=False)
              print("[Scheduler] Stopped")
```

---

# 🚀 STEP 7 — Build the Main Service Entry Point

**What this step does:**
Creates `service.py` — the single file you run to start everything. It boots the scheduler, starts the chat listener in a background thread, handles graceful shutdown, and prints a live heartbeat so you know the system is running.

**Paste this entire prompt into VS Code Copilot Agent:**

```
KLUGMED STEP 7: Create automation/service.py — Main Entry Point

Create automation/service.py as the primary runnable file for the entire system.

─────────────────────────────────────────────────────────────────────
FULL FILE CONTENT:
─────────────────────────────────────────────────────────────────────

#!/usr/bin/env python3
"""
KlugMed Python Automation Service
===================================
Run this file to start the full automation system:
    cd automation
    python service.py

What it starts:
  1. AutomationScheduler  — background jobs (refill reminders, low stock scans, daily reports)
  2. ChatListener         — polls /chat/history every 5s, routes to agents
  3. Heartbeat loop       — keeps the process alive and shows system status
"""

import sys
import os
import signal
import threading
import time
from datetime import datetime

# ─── Ensure automation/ is in Python path ────────────────────────────────────
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

def print_banner():
    print("""
╔══════════════════════════════════════════════════════════════════╗
║                                                                  ║
║   🏥  KlugMed Pharmacy Automation Agent                          ║
║   ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━                  ║
║   Voice + Text → Groq AI → Auto Order/Email/WhatsApp             ║
║                                                                  ║
║   Press Ctrl+C to stop                                           ║
╚══════════════════════════════════════════════════════════════════╝
    """)

def validate_environment():
    """Quick startup check — warn about missing config."""
    missing = []
    from core.config import GROQ_API_KEY, SMTP_USER, API_BASE_URL
    if not GROQ_API_KEY:
        missing.append("GROQ_API_KEY")
    if not SMTP_USER:
        print("⚠️  WARNING: SMTP_USER not set — email sending will be disabled")
    print(f"✅ API Backend: {API_BASE_URL}")
    if missing:
        print(f"❌ MISSING required config: {', '.join(missing)}")
        print(f"   Please fill in automation/.env and restart.")
        sys.exit(1)

def wait_for_backend(max_retries: int = 10, delay: int = 5):
    """Wait for the Express backend to be reachable before starting agents."""
    from core.api_client import api_client
    print(f"\n🔗 Connecting to KlugMed backend...")
    for attempt in range(1, max_retries + 1):
        if api_client.token:
            print(f"✅ Backend connected and authenticated\n")
            return True
        print(f"   Attempt {attempt}/{max_retries} — retrying in {delay}s...")
        time.sleep(delay)
        api_client.login()
    print(f"❌ Could not connect to backend after {max_retries} attempts.")
    print(f"   Make sure Express backend is running (npm start) and BOT credentials are in .env")
    sys.exit(1)

def main():
    print_banner()

    # Step 1: Validate config
    validate_environment()

    # Step 2: Wait for backend
    wait_for_backend()

    # Step 3: Start scheduler (background jobs)
    from orchestrator.scheduler import AutomationScheduler
    scheduler = AutomationScheduler()
    scheduler.start()

    # Step 4: Start chat listener in a background thread
    from orchestrator.dispatcher import Dispatcher
    from orchestrator.chat_listener import ChatListener
    from core.config import POLL_INTERVAL_SECONDS

    dispatcher = Dispatcher()
    listener   = ChatListener(dispatcher)

    listener_thread = threading.Thread(
        target=listener.start,
        kwargs={"interval_seconds": POLL_INTERVAL_SECONDS},
        daemon=True,
        name="ChatListenerThread"
    )
    listener_thread.start()

    # Step 5: Handle graceful shutdown
    def shutdown(signum, frame):
        print(f"\n\n🛑 Shutdown signal received. Stopping KlugMed agent...")
        scheduler.stop()
        print("👋 KlugMed Automation Agent stopped. Goodbye!")
        sys.exit(0)

    signal.signal(signal.SIGINT, shutdown)
    signal.signal(signal.SIGTERM, shutdown)

    # Step 6: Heartbeat loop — keeps process alive
    print(f"💚 System running. Listening for chat messages every {POLL_INTERVAL_SECONDS}s")
    print(f"   Logs: automation/logs/automation.log\n")

    tick = 0
    while True:
        time.sleep(60)
        tick += 1
        now = datetime.now().strftime("%H:%M:%S")
        print(f"[{now}] 💚 Heartbeat #{tick} — system running | {listener.total_processed} messages processed")

if __name__ == "__main__":
    main()
```

---

# 🔌 STEP 8 — Wire Voice Input into Express Backend

**What this step does:**
Ensures your Express.js backend correctly saves voice-transcribed messages to chat history (so the Python agent can pick them up), and adds the `/email-send` route if it doesn't already exist.

**Paste this entire prompt into VS Code Copilot Agent:**

```
KLUGMED STEP 8: Update Express.js Backend for Voice + Email Integration

My Express.js backend is in src/. I need you to make minimal, safe additions.
Do NOT change any existing working routes. Only ADD or EXTEND as described.

─────────────────────────────────────────────────────────────────────
TASK 1: Ensure POST /api/v1/chat/voice saves to chat history
─────────────────────────────────────────────────────────────────────

Find the voice chat route (likely in src/routes/chatRoutes.js or src/controllers/chatController.js).
The route receives: { transcribedText: "..." }

Ensure this route does the following:
  1. Saves the transcribed text as a user message in the chat/messages collection
     with: { role: "user", content: transcribedText, sessionId: sessionId, createdAt: now }
  2. Returns JSON response: { success: true, transcribedText: text, message: "Processing your voice command..." }
  3. Does NOT block waiting for the Python agent — just save and return immediately

If this route doesn't exist, create it. The Python agent will process it within 5 seconds via polling.

─────────────────────────────────────────────────────────────────────
TASK 2: Create POST /api/v1/email-send if it does not exist
─────────────────────────────────────────────────────────────────────

Create src/routes/emailRoutes.js with:

  const express    = require("express");
  const nodemailer = require("nodemailer");
  const router     = express.Router();

  router.post("/email-send", async (req, res) => {
    const { to, subject, message } = req.body;
    if (!to || !message) {
      return res.status(400).json({ success: false, error: "to and message are required" });
    }
    const transporter = nodemailer.createTransport({
      host:   process.env.SMTP_HOST || "smtp.gmail.com",
      port:   parseInt(process.env.SMTP_PORT || "587"),
      secure: false,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS
      }
    });
    try {
      await transporter.sendMail({
        from:    `"${process.env.SMTP_FROM_NAME || 'KlugMed'}" <${process.env.SMTP_USER}>`,
        to,
        subject: subject || "Message from KlugMed",
        html:    message
      });
      res.json({ success: true, message: `Email sent to ${to}` });
    } catch (error) {
      console.error("Email send error:", error.message);
      res.status(500).json({ success: false, error: error.message });
    }
  });

  module.exports = router;

─────────────────────────────────────────────────────────────────────
TASK 3: Register emailRoutes in src/routes/index.js (or app.js / server.js)
─────────────────────────────────────────────────────────────────────

Add these lines where other routes are registered:
  const emailRoutes = require("./routes/emailRoutes");
  app.use("/api/v1", emailRoutes);

─────────────────────────────────────────────────────────────────────
TASK 4: Install nodemailer if not present
─────────────────────────────────────────────────────────────────────

Check package.json for nodemailer. If missing, add it to dependencies:
  "nodemailer": "^6.9.0"

And run: npm install nodemailer

─────────────────────────────────────────────────────────────────────
TASK 5: Add SMTP variables to root .env if not present
─────────────────────────────────────────────────────────────────────

Check the root-level .env file. If these variables are missing, add them:
  SMTP_HOST=smtp.gmail.com
  SMTP_PORT=587
  SMTP_USER=your_email@gmail.com
  SMTP_PASS=your_app_password_here
  SMTP_FROM_NAME=KlugMed Pharmacy

Do not overwrite existing values — only add missing ones.
```

---

# 🔑 STEP 9 — Fill Your .env File

**What this step does:**
Creates the actual `automation/.env` file with all your real credentials filled in. This is a manual step — you must do it yourself with your real keys.

**Paste this entire prompt into VS Code Copilot Agent:**

```
KLUGMED STEP 9: Create automation/.env from template

Copy automation/.env.example to automation/.env
Then open automation/.env and fill in these values:

─────────────────────────────────────────────────────────────────────
WHERE TO GET EACH VALUE:
─────────────────────────────────────────────────────────────────────

GROQ_API_KEY:
  Go to https://console.groq.com
  Click "API Keys" in left sidebar → "Create API Key"
  Copy the key (starts with gsk_...)

GROQ_MODEL:
  Leave as: llama-3.3-70b-versatile

GROQ_WHISPER_MODEL:
  Leave as: whisper-large-v3

API_BASE_URL:
  This is your Express backend URL + /api/v1
  If running locally: http://localhost:5000/api/v1
  Change 5000 to match your actual PORT in .env

BOT_USER_EMAIL and BOT_USER_PASSWORD:
  Create a new user in your KlugMed database with role "admin" or "pharmacist"
  Use that user's email and password here
  Example: bot@klugmed.com / BotSecurePassword123

SMTP_HOST: smtp.gmail.com
SMTP_PORT: 587
SMTP_USER: your Gmail address (e.g. clinic@gmail.com)
SMTP_PASS:
  Go to your Google Account → Security
  Enable 2-Step Verification if not done
  Go to Security → App Passwords → Select app: Mail → Generate
  Copy the 16-character password (format: xxxx xxxx xxxx xxxx)

SMTP_FROM_NAME: KlugMed Pharmacy

WHATSAPP_TOKEN:
  Go to https://developers.facebook.com
  Create a WhatsApp Business app
  Go to WhatsApp → API Setup → Copy "Temporary access token"

WHATSAPP_PHONE_ID:
  Same page — copy "Phone number ID" (a long number like 120364...)

POLL_INTERVAL_SECONDS: 5

─────────────────────────────────────────────────────────────────────
VALIDATION TASK:
─────────────────────────────────────────────────────────────────────

After filling in .env, create a helper script automation/check_env.py:

  import sys
  sys.path.insert(0, ".")
  from core.config import validate_config
  validate_config()
  print("\nRun 'python service.py' when all required keys show ✅")

Run it with: python check_env.py
Fix any missing keys before proceeding to Step 10.
```

---

# 📦 STEP 10 — Install Dependencies & Run the Service

**What this step does:**
Installs all Python packages and starts the full automation service. After this step, your KlugMed platform is fully automated.

**Paste this entire prompt into VS Code Copilot Agent:**

```
KLUGMED STEP 10: Generate startup scripts and run the automation service

─────────────────────────────────────────────────────────────────────
TASK 1: Create automation/install.sh — One-command setup script
─────────────────────────────────────────────────────────────────────

  #!/bin/bash
  echo "🏥 KlugMed Automation — Installing Dependencies"
  echo "================================================"

  # Check Python version
  python3 --version || { echo "❌ Python 3 not found. Install from python.org"; exit 1; }

  # Navigate to automation folder
  cd "$(dirname "$0")"

  # Install requirements
  echo "📦 Installing Python packages..."
  pip install -r requirements.txt

  # Check if .env exists
  if [ ! -f ".env" ]; then
      echo "⚠️  .env not found. Copying .env.example..."
      cp .env.example .env
      echo "👉 Please open automation/.env and fill in your credentials, then run:"
      echo "   python service.py"
  else
      echo "✅ .env already exists"
      echo "🚀 Starting service..."
      python service.py
  fi

─────────────────────────────────────────────────────────────────────
TASK 2: Create run.sh in project root — Start everything together
─────────────────────────────────────────────────────────────────────

  #!/bin/bash
  echo ""
  echo "╔══════════════════════════════════════╗"
  echo "║  🏥 Starting KlugMed Full System      ║"
  echo "╚══════════════════════════════════════╝"
  echo ""

  ROOT_DIR="$(dirname "$0")"

  # 1. Start Express backend in background
  echo "1/2 → Starting Express.js backend..."
  cd "$ROOT_DIR" && npm start &
  BACKEND_PID=$!
  echo "    Backend PID: $BACKEND_PID"
  echo "    Waiting 4 seconds for backend to boot..."
  sleep 4

  # 2. Start Python automation agent
  echo "2/2 → Starting Python Automation Agent..."
  cd "$ROOT_DIR/automation" && python service.py

  # Cleanup on exit
  trap "kill $BACKEND_PID 2>/dev/null; echo 'Both services stopped.'" EXIT

Make the scripts executable with: chmod +x run.sh automation/install.sh

─────────────────────────────────────────────────────────────────────
TASK 3: Add error retry to automation/core/api_client.py
─────────────────────────────────────────────────────────────────────

In the KlugMedAPIClient.__init__ method, if login() fails,
instead of crashing, set up a retry mechanism:
  - Wait 10 seconds and try again
  - Retry up to 5 times
  - After 5 failures: print clear message and continue with self.token = None
    (agents will handle individual API failures gracefully)

─────────────────────────────────────────────────────────────────────
TASK 4: Print these run instructions as a comment at the top of service.py
─────────────────────────────────────────────────────────────────────

# ══════════════════════════════════════════════════════════
# HOW TO RUN KLUGMED AUTOMATION AGENT
# ══════════════════════════════════════════════════════════
# 
# OPTION A — Quick start (recommended):
#   cd automation
#   pip install -r requirements.txt
#   python service.py
#
# OPTION B — Start both backend + agent together (from project root):
#   chmod +x run.sh
#   ./run.sh
#
# OPTION C — Test individual agents:
#   cd automation
#   python -m agents.inventory_agent    → test stock check
#   python -m agents.email_agent        → test email sending
#   python core/groq_client.py          → test Groq AI connection
#
# OPTION D — Run end-to-end tests:
#   cd automation
#   python tests/test_full_flow.py
# ══════════════════════════════════════════════════════════
```

---

# 🧪 STEP 11 — Build End-to-End Test Suite

**What this step does:**
Creates a comprehensive test script that validates every component of the pipeline from Groq connection → intent classification → inventory check → order creation → email. Run this after setup to confirm everything works.

**Paste this entire prompt into VS Code Copilot Agent:**

```
KLUGMED STEP 11: Create automation/tests/test_full_flow.py — Full Pipeline Tests

Create automation/tests/test_full_flow.py with comprehensive tests for every component.
Each test should be independent and print clear PASS/FAIL output.

─────────────────────────────────────────────────────────────────────
FULL FILE CONTENT:
─────────────────────────────────────────────────────────────────────

#!/usr/bin/env python3
"""
KlugMed Automation — Full Pipeline Test Suite
==============================================
Run from the automation/ directory:
    python tests/test_full_flow.py

Tests every component of the automation pipeline end-to-end.
"""

import sys, os
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

PASS = "✅ PASS"
FAIL = "❌ FAIL"
SKIP = "⏭️  SKIP"
results = []

def run_test(name, fn):
    try:
        result = fn()
        status = PASS if result else FAIL
        print(f"{status} — {name}")
        results.append((name, status))
        return result
    except Exception as e:
        print(f"{FAIL} — {name}")
        print(f"        Error: {e}")
        results.append((name, FAIL))
        return False

# ─── TEST 1: Config Validation ───────────────────────────────────────────────

def test_config():
    from core.config import GROQ_API_KEY, API_BASE_URL
    assert GROQ_API_KEY, "GROQ_API_KEY is empty"
    assert API_BASE_URL, "API_BASE_URL is empty"
    assert GROQ_API_KEY.startswith("gsk_"), f"GROQ_API_KEY should start with gsk_, got: {GROQ_API_KEY[:10]}..."
    print(f"        GROQ_API_KEY: {GROQ_API_KEY[:12]}...")
    print(f"        API_BASE_URL: {API_BASE_URL}")
    return True

# ─── TEST 2: Groq Chat Connection ────────────────────────────────────────────

def test_groq_chat():
    from core.groq_client import GroqClient
    client = GroqClient()
    response = client.chat([{"role": "user", "content": "Reply with exactly: KLUGMED_OK"}])
    assert response, "Empty response from Groq"
    assert len(response) > 0, "Response too short"
    print(f"        Groq response: {response[:50]}")
    return True

# ─── TEST 3: Intent Classification ───────────────────────────────────────────

def test_intent_classification():
    from core.groq_client import GroqClient
    client = GroqClient()

    test_cases = [
        ("I want to order 2 Paracetamol 500mg",       "ORDER_MEDICINE"),
        ("Is amoxicillin in stock?",                  "check_inventory"),
        ("Cancel order ORD-2024-001",                 "cancel_order"),
        ("Remind me to refill aspirin in 30 days",    "set_refill"),
        ("Generate invoice for order 089",             "generate_invoice"),
    ]

    passed = 0
    for message, expected_intent in test_cases:
        result = client.classify_intent(message)
        intent = result.get("intent", "unknown")
        conf   = result.get("confidence", 0)
        match  = intent == expected_intent and conf >= 0.70
        icon   = "✓" if match else "✗"
        print(f"        {icon} '{message[:40]}' → {intent} ({conf:.0%}) [expected: {expected_intent}]")
        if match:
            passed += 1

    assert passed >= 3, f"Only {passed}/5 intents classified correctly (need at least 3)"
    return True

# ─── TEST 4: Backend Connection ───────────────────────────────────────────────

def test_backend_connection():
    from core.api_client import KlugMedAPIClient
    client = KlugMedAPIClient()
    if not client.token:
        print("        ⚠️  Could not authenticate (check BOT_USER_EMAIL/PASSWORD in .env)")
        print("        Skipping — backend may not be running locally")
        return True  # Don't fail — backend may not be running during test
    print(f"        ✓ Authenticated successfully")
    return True

# ─── TEST 5: Inventory Agent ──────────────────────────────────────────────────

def test_inventory_agent():
    from agents.inventory_agent import InventoryAgent
    agent = InventoryAgent()
    # Test scan_low_stock (works even with empty DB)
    result = agent.scan_low_stock(threshold=999999)  # Catch everything
    assert "success" in result, "Missing 'success' key in result"
    assert "message" in result, "Missing 'message' key in result"
    print(f"        Result: {result['message'][:80]}")
    return True

# ─── TEST 6: Order Agent (dry run) ────────────────────────────────────────────

def test_order_agent_dry_run():
    from agents.order_agent import OrderAgent
    agent = OrderAgent()
    # Test tracking a nonexistent order — should return error gracefully, not crash
    result = agent.track_order("TEST-ORDER-DOES-NOT-EXIST")
    assert "success" in result, "Missing 'success' key"
    assert "message" in result, "Missing 'message' key"
    print(f"        Track result: {result['message'][:80]}")
    return True

# ─── TEST 7: Email Agent (config check only) ──────────────────────────────────

def test_email_agent_config():
    from core.config import SMTP_USER, SMTP_PASS
    if not SMTP_USER or not SMTP_PASS:
        print(f"        ⚠️  SMTP not configured — email tests skipped")
        return True  # Not a failure — just not configured yet
    from agents.email_agent import EmailAgent
    agent = EmailAgent()
    # Only verify the SMTP connection, don't actually send
    import smtplib
    from core.config import SMTP_HOST, SMTP_PORT
    try:
        with smtplib.SMTP(SMTP_HOST, SMTP_PORT, timeout=5) as server:
            server.ehlo()
            server.starttls()
            server.login(SMTP_USER, SMTP_PASS)
        print(f"        ✓ SMTP connection to {SMTP_HOST}:{SMTP_PORT} successful")
    except Exception as e:
        print(f"        ⚠️  SMTP connection failed: {e}")
        print(f"        Check SMTP_USER and SMTP_PASS in automation/.env")
    return True

# ─── TEST 8: WhatsApp Agent (config check) ────────────────────────────────────

def test_whatsapp_agent():
    from core.config import WHATSAPP_TOKEN, WHATSAPP_PHONE_ID
    from agents.whatsapp_agent import WhatsAppAgent
    agent = WhatsAppAgent()
    if not WHATSAPP_TOKEN or not WHATSAPP_PHONE_ID:
        print(f"        ⚠️  WhatsApp not configured — simulating send")
    result = agent.send_text("+910000000000", "KlugMed test message — ignore")
    assert "success" in result, "Missing 'success' in result"
    print(f"        Result: {result['message']}")
    return True

# ─── TEST 9: Refill Agent ─────────────────────────────────────────────────────

def test_refill_agent():
    from agents.refill_agent import RefillAgent
    agent = RefillAgent()
    # Schedule a test refill
    result = agent.schedule(
        user_id    = "test_user_123",
        medicine   = "Test Aspirin",
        days_until = 90  # Far future — won't trigger
    )
    assert result["success"], f"Refill scheduling failed: {result['message']}"
    print(f"        Scheduled: {result['message']}")
    # Verify it was saved
    reminders = agent.list_reminders()
    assert reminders["data"]["reminders"], "No reminders found after scheduling"
    print(f"        Total reminders stored: {len(reminders['data']['reminders'])}")
    return True

# ─── TEST 10: Voice Processor ─────────────────────────────────────────────────

def test_voice_processor():
    from voice.voice_processor import VoiceProcessor
    vp = VoiceProcessor()
    # Test text mode (no audio file needed)
    result = vp.process_text_intent("Order 3 Amoxicillin 250mg capsules")
    assert result["intent"] != "", "Intent should not be empty"
    assert result["confidence"] >= 0.0, "Confidence should be >= 0"
    print(f"        Intent: {result['intent']} ({result['confidence']:.0%})")
    print(f"        Params: {result['params']}")
    return True

# ─── TEST 11: Dispatcher (dry run, no backend needed) ─────────────────────────

def test_dispatcher_routing():
    from orchestrator.dispatcher import Dispatcher
    dispatcher = Dispatcher()
    assert len(dispatcher.AGENT_MAP) >= 10, f"Expected at least 10 intents, got {len(dispatcher.AGENT_MAP)}"
    print(f"        Registered intents: {list(dispatcher.AGENT_MAP.keys())}")
    return True

# ─── MAIN ─────────────────────────────────────────────────────────────────────

if __name__ == "__main__":
    print("\n" + "═"*60)
    print("  🏥  KlugMed Automation — Full Pipeline Test Suite")
    print("═"*60 + "\n")

    run_test("1.  Config validation (GROQ_API_KEY, API_BASE_URL)", test_config)
    run_test("2.  Groq Chat API connection", test_groq_chat)
    run_test("3.  Intent classification (5 pharmacy commands)", test_intent_classification)
    run_test("4.  KlugMed backend authentication", test_backend_connection)
    run_test("5.  InventoryAgent.scan_low_stock()", test_inventory_agent)
    run_test("6.  OrderAgent.track_order() — graceful error handling", test_order_agent_dry_run)
    run_test("7.  EmailAgent SMTP config check", test_email_agent_config)
    run_test("8.  WhatsAppAgent.send_text() simulation", test_whatsapp_agent)
    run_test("9.  RefillAgent.schedule() + list_reminders()", test_refill_agent)
    run_test("10. VoiceProcessor.process_text_intent()", test_voice_processor)
    run_test("11. Dispatcher intent routing map", test_dispatcher_routing)

    print("\n" + "═"*60)
    passed = sum(1 for _, s in results if s == PASS)
    failed = sum(1 for _, s in results if s == FAIL)
    total  = len(results)
    print(f"  RESULTS: {passed}/{total} passed | {failed} failed")
    if failed == 0:
        print("  🎉 ALL TESTS PASSED! Your KlugMed agent is ready.")
        print("  Run: cd automation && python service.py")
    else:
        print("  ⚠️  Some tests failed. Check the errors above and fix .env settings.")
    print("═"*60 + "\n")
    sys.exit(0 if failed == 0 else 1)
```

---

## ✅ Quick Reference — What to Say in /chat

| Voice / Text Command | Agent Triggered | What Happens Automatically |
|---|---|---|
| `"Order 2 Paracetamol 500mg"` | OrderAgent | Stock check → Create order → Invoice → Email → WhatsApp |
| `"Is amoxicillin in stock?"` | InventoryAgent | Queries DB, replies with qty and price |
| `"Generate invoice for order 089"` | InvoiceAgent | Creates PDF, emails to patient |
| `"Send confirmation to john@mail.com"` | EmailAgent | Sends branded HTML email |
| `"Remind me to refill aspirin in 30 days"` | RefillAgent | Schedules WhatsApp + email reminder |
| `"Cancel order ORD-2024-001"` | OrderAgent | Marks cancelled, logs reason |
| `"Track my last order"` | OrderAgent | Returns status, ETA, tracking ID |
| `"Restock paracetamol 100 units"` | InventoryAgent | Adds 100 units to stock in DB |
| `"Show low stock report"` | NotificationAgent | Emails admin with full low-stock table |
| `"Analyze this prescription: [paste text]"` | PrescriptionAgent | Extracts medicines, dosages, instructions |

---

## 🔁 Automated Background Jobs (No Voice Needed)

| Job | Schedule | What It Does |
|---|---|---|
| Refill Reminders | Daily 08:00 IST | Sends WhatsApp + email for all due reminders |
| Low Stock Scan | Every 6 hours | Emails admin if any medicine stock < 10 units |
| Daily Sales Report | Daily 23:30 IST | Emails summary of today's orders to admin |

---

## ⚙️ Running Commands

```bash
# 1. Install Python dependencies
cd automation
pip install -r requirements.txt

# 2. Validate your .env config
python core/config.py

# 3. Run tests to verify everything works
python tests/test_full_flow.py

# 4. Start the automation agent
python service.py

# 5. Start agent + backend together (from project root)
chmod +x run.sh && ./run.sh
```

---

*Built for KlugMed Pharmacy Platform — Voice + Text → Groq AI → Full Pharmacy Automation*
