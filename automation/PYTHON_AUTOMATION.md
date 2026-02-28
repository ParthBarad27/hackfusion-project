# KlugMed Python Automation System

**Complete voice-and-text-driven automation for the KlugMed pharmacy platform.**
All automation flows through the `/chat` route — every order, email, invoice, inventory update,
WhatsApp message, refill reminder, and prescription analysis is triggered by what the user
says or types in the chat interface.

> **No n8n required.** Pure Python + Groq API only.

---

## Table of Contents

1. [Architecture Overview](#1-architecture-overview)
2. [How the /chat Route Powers Everything](#2-chat-route-integration)
3. [Email Automation Route](#3-email-automation-route)
4. [Project Structure](#4-project-structure)
5. [Setup & Environment](#5-setup--environment)
6. [Core Modules](#6-core-modules)
7. [Voice & Text Input Pipeline](#7-voice--text-input-pipeline)
8. [Intent Routing (Groq-powered)](#8-intent-routing)
9. [Domain Agents](#9-domain-agents)
10. [Orchestrator & Scheduler](#10-orchestrator--scheduler)
11. [Running the Automation Service](#11-running-the-service)
12. [API Reference](#12-api-reference)
13. [Adding New Automations](#13-adding-new-automations)

---

## 1. Architecture Overview

```
USER (Browser /chat page)
    │
    │  types or speaks
    ▼
FRONTEND (React /chat route)
    │
    │  POST /api/v1/chat/message  (text)
    │  POST /api/v1/chat/voice    (transcribed text)
    ▼
BACKEND (Express.js)
    │  chatController.js → conversationAgent.js → Groq
    │  Replies to user, extracts medicine names, runs safety checks
    │
    │  Python automation service polls GET /api/v1/chat/history
    ▼
PYTHON AUTOMATION SERVICE  (automation/service.py)
    │
    │  Uses Groq to classify intent from every new user message
    │
    ├──► OrderAgent          → create/update/cancel/track orders
    ├──► EmailAgent          → send branded HTML emails via SMTP
    ├──► InvoiceAgent        → generate PDF invoices + email them
    ├──► InventoryAgent      → restock alerts, low stock warnings
    ├──► WhatsAppAgent       → WhatsApp order notifications (Meta API)
    ├──► PrescriptionAgent   → verify/analyze prescription text
    ├──► RefillAgent         → schedule and send refill reminders
    └──► NotificationAgent   → push / email / SMS any system event
```

**Key Principle:** The Python service is a sidecar to the Express backend.
It polls the chat stream, classifies intents via Groq, and executes automation.
The user just talks — no admin panel needed.

---

## 2. Chat Route Integration

### How It Works End-to-End

1. User opens `/chat` and types:
   _"Send a confirmation email for my last order to john@example.com"_

2. Express backend (`POST /api/v1/chat/message`) processes via Groq (conversationAgent).

3. Python automation service polls `GET /api/v1/chat/history?since=<ts>` and sees the message.

4. **IntentRouter** calls Groq — returns:
   ```json
   {
     "intent": "send_email",
     "confidence": 0.97,
     "params": {
       "to": "john@example.com",
       "type": "order_confirmation",
       "order_id": "auto_detect"
     }
   }
   ```

5. **EmailAgent** fetches the last order, renders HTML, sends via SMTP.

6. Python posts back to chat as bot message via `POST /api/v1/chat/message`:
   _"✅ Confirmation email sent to john@example.com for Order #ORD-2024-001!"_

### Voice Flow

1. User clicks mic on `/chat`. Browser records → `POST /api/v1/chat/voice` with `transcribedText`.
2. Python automation sees the transcribed text — same pipeline as text.
3. If user said "Check if paracetamol is in stock", `InventoryAgent` responds.

### Supported Intents (speak or type anything natural)

| What You Say / Type | Intent | Agent |
|---|---|---|
| "send email to X about order Y" | `send_email` | EmailAgent |
| "confirm order #123" | `confirm_order` | OrderAgent |
| "cancel my last order" | `cancel_order` | OrderAgent |
| "is paracetamol in stock?" | `check_inventory` | InventoryAgent |
| "restock amoxicillin 100 units" | `restock_item` | InventoryAgent |
| "generate invoice for order 45" | `generate_invoice` | InvoiceAgent |
| "send WhatsApp to +91XXXX about order" | `send_whatsapp` | WhatsAppAgent |
| "set refill reminder for aspirin in 30 days" | `set_refill` | RefillAgent |
| "analyze this prescription" | `analyze_prescription` | PrescriptionAgent |
| "send low stock alert to admin" | `low_stock_alert` | NotificationAgent |

---

## 3. Email Automation Route

```
POST /api/v1/email-send
Content-Type: application/json

{
  "to": "patient@example.com",
  "subject": "Your KlugMed Order Confirmation",
  "message": "Your order has been confirmed and will arrive in 2-4 hours."
}
```

This is also what the Python EmailAgent calls internally.
The Python scripts in `automation/email/` can call this endpoint or send SMTP directly.

---

## 4. Project Structure

```
automation/
│
├── PYTHON_AUTOMATION.md          ← This file
├── service.py                    ← Main entry point (run this)
├── requirements.txt
├── .env / .env.example
│
├── core/
│   ├── config.py                 ← Load .env, validate all keys
│   ├── groq_client.py            ← Groq chat + Whisper STT wrapper
│   ├── api_client.py             ← KlugMed backend REST client (auto-auth)
│   └── intent_router.py          ← Groq-based intent classification
│
├── voice/
│   └── voice_processor.py        ← Audio file → transcribed text via Groq Whisper
│
├── agents/
│   ├── base_agent.py             ← Abstract base class
│   ├── order_agent.py            ← Confirm / cancel / track / create orders
│   ├── email_agent.py            ← Branded HTML email via SMTP
│   ├── invoice_agent.py          ← PDF invoice with reportlab + email
│   ├── inventory_agent.py        ← Stock check, restock, bulk update
│   ├── whatsapp_agent.py         ← Meta WhatsApp Cloud API
│   ├── prescription_agent.py     ← Groq-powered prescription analysis
│   ├── refill_agent.py           ← Reminder scheduling + sending
│   └── notification_agent.py     ← Push / email / SMS alerts
│
├── orchestrator/
│   ├── chat_listener.py          ← Poll /chat/history for new messages
│   ├── dispatcher.py             ← intent → agent routing
│   └── scheduler.py              ← APScheduler timed jobs
│
└── email/
    ├── send_email.py             ← CLI: SMTP email tool
    └── email_via_api.py          ← CLI: email via /email-send endpoint
```

---

## 5. Setup & Environment

```bash
cd automation
pip install -r requirements.txt
cp .env.example .env
# fill in your values, then:
python service.py
```

### Environment Variables

| Variable | Description | Example |
|---|---|---|
| `GROQ_API_KEY` | Groq API key **(required)** | `gsk_...` |
| `GROQ_MODEL` | LLM for intent + agents | `llama-3.3-70b-versatile` |
| `GROQ_WHISPER_MODEL` | STT model | `whisper-large-v3` |
| `API_BASE_URL` | KlugMed backend | `http://localhost:5000/api/v1` |
| `BOT_USER_EMAIL` | Bot account for auth | `bot@klugmed.com` |
| `BOT_USER_PASSWORD` | Bot account password | `...` |
| `SMTP_HOST` | SMTP server | `smtp.gmail.com` |
| `SMTP_PORT` | SMTP port | `587` |
| `SMTP_USER` | SMTP email | `noreply@klugmed.com` |
| `SMTP_PASS` | App password | `xxxx xxxx xxxx xxxx` |
| `SMTP_FROM_NAME` | Display name | `KlugMed Pharmacy` |
| `WHATSAPP_TOKEN` | Meta API token | `EAAxx...` |
| `WHATSAPP_PHONE_ID` | Phone number ID | `123456789` |
| `POLL_INTERVAL_SECONDS` | Chat polling interval | `5` |

---

## 6. Core Modules

### `core/config.py`
Loads `.env`, validates required keys, exposes typed constants.

### `core/groq_client.py`
- `chat(messages, system_prompt)` → Groq chat completion
- `transcribe(audio_bytes, filename)` → Groq Whisper STT
- Auto-retry on 429 rate limits with exponential backoff

### `core/api_client.py`
- Auto-login with bot credentials on init
- Token refresh on 401
- Typed helpers: `get_order()`, `list_orders()`, `get_inventory()`,
  `post_chat_message()`, `send_email()`, etc.

### `core/intent_router.py`
Takes any utterance → Groq → structured JSON intent:
```json
{
  "intent": "generate_invoice",
  "confidence": 0.97,
  "params": {
    "order_id": "ORD-2024-045",
    "email_to": "patient@example.com"
  }
}
```

---

## 7. Voice & Text Input Pipeline

```
Audio File / Browser Recording
        │
        ▼
voice/voice_processor.py
  → Groq Whisper API (whisper-large-v3)
  → Returns transcribed text string
        │
        ▼  (identical to text path from here)
core/intent_router.py
  → Groq Chat (llama-3.3-70b-versatile)
  → Returns {intent, confidence, params}
        │
        ▼
orchestrator/dispatcher.py
  → Picks correct Agent class
  → Calls agent.execute(params)
        │
        ▼
Result posted back to /chat as automation bot message
```

Supported formats: `.wav`, `.mp3`, `.m4a`, `.webm`, `.ogg` (up to 25 MB).

---

## 8. Intent Routing

System prompt used with Groq for every user message:

```
You are an automation dispatcher for KlugMed pharmacy.
Given a user message, return ONLY valid JSON:
{
  "intent": one of [
    send_email, confirm_order, cancel_order, track_order,
    check_inventory, restock_item, generate_invoice, send_whatsapp,
    set_refill, analyze_prescription, low_stock_alert, unknown
  ],
  "confidence": float 0.0-1.0,
  "params": {extracted values like order_id, email, phone, medicine_name, quantity}
}
Minimum confidence to act: 0.70. Set unknown if below.
```

---

## 9. Domain Agents

### OrderAgent
- `confirm_order(order_id)` — mark confirmed, trigger email + WhatsApp
- `cancel_order(order_id, reason)` — cancel, refund if paid
- `track_order(order_id)` → status string
- `create_from_chat(session_id, medicines)` — build order from chat extraction

### EmailAgent  *(also used by `/email-send` route)*
- `send_order_confirmation(order_id, to)`
- `send_invoice(pdf_path, to)`
- `send_low_stock_alert(medicines, to_admin)`
- `send_custom(to, subject, body_html)`
- Pure SMTP — no backend dependency

### InvoiceAgent
- `generate_pdf(order_id)` → bytes (uses `reportlab`)
- `email_invoice(order_id, to)` — generate + send in one call
- Template: clinic logo, medicine table, totals, GST, QR code

### InventoryAgent
- `check_stock(medicine_name)` → qty, price, location
- `scan_low_stock(threshold=10)` → list of low-stock items
- `bulk_update(updates)` → update many medicines at once
- `predict_restock(days=30)` → forecast based on order history

### WhatsAppAgent
- `send_order_confirmation(phone, order)`
- `send_dispatch_notification(phone, tracking_id)`
- `send_refill_reminder(phone, medicine, days)`
- Uses Meta WhatsApp Cloud API

### PrescriptionAgent
- `analyze_text(raw_text)` → medicines, dosage, doctor name (Groq)
- `analyze_image_url(url)` → download + OCR text extraction (Groq Vision)
- `validate(extracted, user_id)` → cross-check against user's med list

### RefillAgent
- `schedule(user_id, medicine, days_until)` — save to DB
- `get_due(hours=24)` → all refills due within timeframe
- `send_all_reminders()` → WhatsApp + email for all due (called by scheduler)

### NotificationAgent
- `push(user_id, title, body)` — web push via VAPID
- `broadcast_low_stock(medicines)` — alert all pharmacists
- `alert_admin(subject, details)` — email + SMS to admin

---

## 10. Orchestrator & Scheduler

### `orchestrator/chat_listener.py`
Polls `GET /api/v1/chat/history?since=<ISO timestamp>` every N seconds.
Filters `role == 'user'` messages not yet processed (tracked by timestamp).
Sends each to **Dispatcher**.

### `orchestrator/dispatcher.py`
1. Calls `IntentRouter.route(message_text)`
2. If `intent != 'unknown'` and `confidence >= 0.70`:
   - Instantiates agent
   - Calls `agent.execute(params)`
   - Posts result to chat via `POST /api/v1/chat/message`
3. All dispatches logged to `logs/automation.log`

### `orchestrator/scheduler.py` — APScheduler jobs

| Job | Cron | Agent |
|---|---|---|
| Refill reminders | Every day 08:00 | RefillAgent |
| Low stock scan | Every 6 hours | InventoryAgent |
| Failed order retry | Every 15 minutes | OrderAgent |
| Daily sales report email | Every day 23:59 | EmailAgent |
| WhatsApp delivery updates | Every 30 minutes | WhatsAppAgent |

---

## 11. Running the Service

```bash
# Full automation service (polls chat + runs scheduler)
python service.py

# CLI — individual agents
python -m agents.email_agent --to user@example.com --subject "Test" --message "Hello"
python -m agents.inventory_agent --action check --medicine "Paracetamol"
python -m agents.invoice_agent --order-id ORD-2024-001 --email user@example.com

# CLI — voice transcription
python -m voice.voice_processor --file recording.wav
```

---

## 12. API Reference

| Method | Endpoint | Used By |
|---|---|---|
| POST | `/api/v1/chat/start` | ChatListener init |
| POST | `/api/v1/chat/message` | Dispatcher (post results) |
| GET | `/api/v1/chat/history` | ChatListener (poll) |
| POST | `/api/v1/email-send` | EmailAgent (via API mode) |
| GET | `/api/v1/orders/:id` | OrderAgent |
| PATCH | `/api/v1/orders/:id` | OrderAgent |
| GET | `/api/v1/medicines` | InventoryAgent |
| PATCH | `/api/v1/medicines/:id` | InventoryAgent |
| POST | `/api/v1/invoices` | InvoiceAgent |
| GET | `/api/v1/users/:id` | Multiple agents |
| POST | `/api/v1/prescriptions` | PrescriptionAgent |

---

## 13. Adding New Automations

1. Create `automation/agents/my_agent.py` extending `BaseAgent`
2. Add the intent to `IntentRouter` system prompt
3. Register in `orchestrator/dispatcher.py`
4. Add scheduled job to `orchestrator/scheduler.py` if periodic

```python
from agents.base_agent import BaseAgent

class MyAgent(BaseAgent):
    def execute(self, params: dict) -> dict:
        result = self._do_work(params)
        return {"success": True, "message": "Done!", "data": result}
```

---

*All voice and text from `/chat` → Groq intent classification → correct Python agent.
No n8n. No manual triggers. Just natural language.*
8. [Full Auto Run Script](#full-auto-run)
9. [Environment Setup](#environment-setup)

---

## 1. Overview <a name="overview"></a>

The KlugMed platform consists of:
- **Express.js backend** (`server.js`, `src/`)
- **React frontend** (`medisync-frontend/`)
- **n8n workflows** for automation (order notifications, invoices, WhatsApp, etc.)
- **MongoDB** for persistence
- **Agents** defined in `final_agents.json` for AI/n8n pipelines

Python automation handles:
- Auto-generating agents JSON with the exact same structure as `final_agents.json`
- Importing/exporting n8n workflows via the n8n REST API
- Sending emails via SMTP or the `/email-send` backend endpoint
- Seeding database, running tests, and orchestrating deployments

---

## 2. Project Structure for Automation <a name="project-structure"></a>

```
automation/
├── agents/
│   ├── generate_agents.py        # Generates final_agents.json-style agent JSON
│   ├── agent_templates.py        # Reusable node templates
│   └── export_agents.py          # Export/import agents to n8n
├── workflows/
│   ├── deploy_n8n_workflow.py    # Push workflows to n8n via REST API
│   ├── n8n_workflow_builder.py   # Build n8n workflow objects programmatically
│   └── workflow_templates.py     # Common workflow patterns
├── email/
│   ├── send_email.py             # SMTP-based email automation
│   └── email_via_api.py          # Email via /email-send backend route
├── seeding/
│   ├── seed_medicines.py         # Seed medicines from JSON
│   ├── seed_users.py             # Seed users
│   └── seed_orders.py            # Seed orders
├── api/
│   ├── api_client.py             # Authenticated API client
│   └── health_check.py           # Backend health check
├── config.py                     # Environment config loader
├── requirements.txt              # Python dependencies
└── run_all.py                    # Master orchestrator
```

---

## 3. Generating Agents like final_agents.json <a name="generating-agents"></a>

The `final_agents.json` file is an **n8n workflow JSON** export. Each workflow is a graph of nodes (webhook triggers, HTTP requests, conditions, etc.) connected by edges.

### Structure of final_agents.json

```json
{
  "name": "Workflow Name",
  "nodes": [ ... list of node objects ... ],
  "connections": { ... node-to-node connections ... },
  "active": true,
  "settings": {}
}
```

Each **node** has:
- `id` — UUID
- `name` — display name
- `type` — n8n node type (e.g. `n8n-nodes-base.webhook`)
- `typeVersion` — version of the node
- `position` — [x, y] coordinates
- `parameters` — node-specific config

### Python Script: `automation/agents/generate_agents.py`

```python
#!/usr/bin/env python3
"""
generate_agents.py
Generates n8n agent workflows with the same structure as final_agents.json.
Usage: python generate_agents.py --output final_agents_new.json
"""

import json
import uuid
import argparse
from datetime import datetime
from agent_templates import (
    make_webhook_node,
    make_http_request_node,
    make_set_node,
    make_if_node,
    make_mongodb_node,
    make_gmail_node,
    make_whatsapp_node,
    connect_nodes,
)


def build_order_confirmed_workflow():
    """Builds the Order Confirmed → Email + WhatsApp workflow."""
    webhook = make_webhook_node(
        name="Order Confirmed Webhook",
        path="order-confirmed",
        response_data="Notification sent successfully",
        position=[256, 2512],
    )
    email_node = make_gmail_node(
        name="Send Email with Invoice",
        position=[480, 2416],
    )
    whatsapp_node = make_whatsapp_node(
        name="Send WhatsApp Message",
        position=[480, 2608],
    )
    format_response = make_set_node(
        name="Format Response",
        assignments=[
            {"id": "id-1", "name": "status", "value": "success", "type": "string"},
            {"id": "id-2", "name": "message", "value": "Notifications sent successfully", "type": "string"},
            {"id": "id-3", "name": "orderId", "value": "={{ $json.orderId }}", "type": "string"},
            {"id": "id-4", "name": "emailSent", "value": True, "type": "boolean"},
            {"id": "id-5", "name": "whatsappSent", "value": True, "type": "boolean"},
        ],
        position=[704, 2512],
    )

    nodes = [webhook, email_node, whatsapp_node, format_response]

    connections = {}
    connections = connect_nodes(connections, webhook["name"], "main", 0, email_node["name"], "main", 0)
    connections = connect_nodes(connections, webhook["name"], "main", 0, whatsapp_node["name"], "main", 0)
    connections = connect_nodes(connections, email_node["name"], "main", 0, format_response["name"], "main", 0)

    return {
        "name": "Order Confirmed Notification",
        "nodes": nodes,
        "connections": connections,
        "active": True,
        "settings": {"executionOrder": "v1"},
        "versionId": str(uuid.uuid4()),
        "id": str(uuid.uuid4()),
        "meta": {"instanceId": "klugmed-auto-generated"},
    }


def build_warehouse_fulfillment_workflow():
    """Builds the Warehouse Fulfillment workflow."""
    webhook = make_webhook_node(
        name="Warehouse Fulfillment Webhook",
        path="warehouse-fulfill",
        position=[256, 1584],
    )
    fetch_order = make_mongodb_node(
        name="Fetch Order Details",
        position=[480, 1584],
    )
    check_payment = make_if_node(
        name="Check Payment Status",
        condition_left="{{ $json.status }}",
        condition_right="PAYMENT_SUCCESSFUL",
        position=[704, 1584],
    )
    update_status = make_set_node(
        name="Update Order Status",
        assignments=[
            {"id": "id-1", "name": "status", "value": "processing", "type": "string"},
        ],
        position=[928, 1584],
    )

    nodes = [webhook, fetch_order, check_payment, update_status]
    connections = {}
    connections = connect_nodes(connections, webhook["name"], "main", 0, fetch_order["name"], "main", 0)
    connections = connect_nodes(connections, fetch_order["name"], "main", 0, check_payment["name"], "main", 0)
    connections = connect_nodes(connections, check_payment["name"], "main", 0, update_status["name"], "main", 0)

    return {
        "name": "Warehouse Fulfillment",
        "nodes": nodes,
        "connections": connections,
        "active": True,
        "settings": {"executionOrder": "v1"},
        "versionId": str(uuid.uuid4()),
        "id": str(uuid.uuid4()),
    }


def build_razorpay_payment_workflow():
    """Builds the Razorpay Payment Processing workflow."""
    webhook = make_webhook_node(
        name="Razorpay Payment Webhook",
        path="razorpay-payment",
        position=[256, 800],
    )
    verify_payment = make_http_request_node(
        name="Verify Payment",
        method="POST",
        url="https://api.razorpay.com/v1/payments/{{ $json.razorpay_payment_id }}",
        position=[480, 800],
    )
    update_order = make_set_node(
        name="Update Order Status",
        assignments=[
            {"id": "id-1", "name": "status", "value": "confirmed", "type": "string"},
            {"id": "id-2", "name": "paymentId", "value": "={{ $json.razorpay_payment_id }}", "type": "string"},
        ],
        position=[704, 800],
    )

    nodes = [webhook, verify_payment, update_order]
    connections = {}
    connections = connect_nodes(connections, webhook["name"], "main", 0, verify_payment["name"], "main", 0)
    connections = connect_nodes(connections, verify_payment["name"], "main", 0, update_order["name"], "main", 0)

    return {
        "name": "Razorpay Payment Processing",
        "nodes": nodes,
        "connections": connections,
        "active": True,
        "settings": {"executionOrder": "v1"},
        "versionId": str(uuid.uuid4()),
        "id": str(uuid.uuid4()),
    }


def generate_full_agent_file():
    """Combines all workflows into a single final_agents.json-style export."""
    workflows = [
        build_order_confirmed_workflow(),
        build_warehouse_fulfillment_workflow(),
        build_razorpay_payment_workflow(),
        # Add more workflows here
    ]

    # Flatten into n8n multi-workflow export format (same as final_agents.json)
    all_nodes = []
    all_connections = {}

    for wf in workflows:
        all_nodes.extend(wf["nodes"])
        all_connections.update(wf["connections"])

    export = {
        "name": "Razorpay Payment Processing with Invoice Generation and Notification",
        "nodes": all_nodes,
        "connections": all_connections,
        "active": True,
        "settings": {"executionOrder": "v1"},
        "versionId": str(uuid.uuid4()),
        "id": str(uuid.uuid4()),
        "meta": {
            "instanceId": "klugmed-auto",
            "generatedAt": datetime.utcnow().isoformat() + "Z",
            "generatedBy": "generate_agents.py",
        },
    }

    return export


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Generate n8n agent workflow JSON")
    parser.add_argument("--output", default="final_agents_generated.json", help="Output file path")
    parser.add_argument("--pretty", action="store_true", default=True, help="Pretty print JSON")
    args = parser.parse_args()

    result = generate_full_agent_file()

    with open(args.output, "w", encoding="utf-8") as f:
        json.dump(result, f, indent=2 if args.pretty else None, ensure_ascii=False)

    print(f"✅ Generated {len(result['nodes'])} nodes → {args.output}")
```

### Python Script: `automation/agents/agent_templates.py`

```python
#!/usr/bin/env python3
"""
agent_templates.py
Reusable templates for n8n node objects matching final_agents.json structure.
"""

import uuid


def make_webhook_node(name, path, position, response_data=None, method="POST"):
    params = {
        "httpMethod": method,
        "path": path,
        "options": {},
    }
    if response_data:
        params["options"]["responseData"] = response_data
    return {
        "parameters": params,
        "id": str(uuid.uuid4()),
        "name": name,
        "type": "n8n-nodes-base.webhook",
        "typeVersion": 2.1,
        "position": position,
        "webhookId": str(uuid.uuid4()),
    }


def make_http_request_node(name, method, url, body_params=None, position=None):
    params = {
        "method": method,
        "url": url,
        "options": {},
    }
    if body_params:
        params["sendBody"] = True
        params["bodyParameters"] = {"parameters": body_params}

    return {
        "parameters": params,
        "id": str(uuid.uuid4()),
        "name": name,
        "type": "n8n-nodes-base.httpRequest",
        "typeVersion": 4.4,
        "position": position or [480, 800],
    }


def make_set_node(name, assignments, position=None):
    return {
        "parameters": {
            "assignments": {"assignments": assignments},
            "options": {},
        },
        "id": str(uuid.uuid4()),
        "name": name,
        "type": "n8n-nodes-base.set",
        "typeVersion": 3.4,
        "position": position or [480, 800],
    }


def make_if_node(name, condition_left, condition_right, position=None, operator="equals"):
    return {
        "parameters": {
            "conditions": {
                "options": {
                    "caseSensitive": False,
                    "leftValue": "",
                    "typeValidation": "loose",
                },
                "conditions": [
                    {
                        "id": str(uuid.uuid4()),
                        "leftValue": condition_left,
                        "rightValue": condition_right,
                        "operator": {"type": "string", "operation": operator},
                    }
                ],
                "combinator": "and",
            },
            "options": {},
        },
        "id": str(uuid.uuid4()),
        "name": name,
        "type": "n8n-nodes-base.if",
        "typeVersion": 2,
        "position": position or [704, 800],
    }


def make_mongodb_node(name, operation="findOne", position=None):
    return {
        "parameters": {"options": {}},
        "id": str(uuid.uuid4()),
        "name": name,
        "type": "n8n-nodes-base.mongoDb",
        "typeVersion": 1.2,
        "position": position or [480, 800],
    }


def make_gmail_node(name, position=None):
    return make_http_request_node(
        name=name,
        method="POST",
        url="https://api.gmail.com/gmail/v1/users/me/messages/send",
        body_params=[
            {"name": "to", "value": "={{ $json.email }}"},
            {"name": "subject", "value": "=Order Confirmed - Invoice #{{ $json.orderId }}"},
            {
                "name": "body",
                "value": "=Dear {{ $json.customerName }}, your order {{ $json.orderId }} has been confirmed. Total: ₹{{ $json.total }}.",
            },
            {"name": "attachmentUrl", "value": "={{ $json.invoiceUrl }}"},
        ],
        position=position or [480, 2416],
    )


def make_whatsapp_node(name, position=None):
    return make_http_request_node(
        name=name,
        method="POST",
        url="https://graph.instagram.com/v18.0/120363123456789123/messages",
        body_params=[
            {"name": "messaging_product", "value": "whatsapp"},
            {"name": "to", "value": "={{ $json.phone }}"},
            {"name": "type", "value": "text"},
            {
                "name": "text",
                "value": '={{ { "body": "Dear " + $json.customerName + ", your order " + $json.orderId + " is confirmed! Total: ₹" + $json.total } }}',
            },
        ],
        position=position or [480, 2608],
    )


def connect_nodes(connections, from_node, from_type, from_index, to_node, to_type, to_index):
    """Add a connection between two nodes in n8n connections format."""
    if from_node not in connections:
        connections[from_node] = {}
    if from_type not in connections[from_node]:
        connections[from_node][from_type] = []

    # Extend list if needed
    while len(connections[from_node][from_type]) <= from_index:
        connections[from_node][from_type].append([])

    connections[from_node][from_type][from_index].append({
        "node": to_node,
        "type": to_type,
        "index": to_index,
    })

    return connections
```

---

## 4. Deploying n8n Workflows via Python <a name="deploying-n8n-workflows"></a>

The n8n REST API allows importing, activating, and listing workflows programmatically.

### Python Script: `automation/workflows/deploy_n8n_workflow.py`

```python
#!/usr/bin/env python3
"""
deploy_n8n_workflow.py
Deploys workflows from final_agents.json to a running n8n instance via REST API.

Usage:
  python deploy_n8n_workflow.py --file final_agents.json --n8n-url http://localhost:5678
"""

import json
import requests
import argparse
import sys
import os

N8N_DEFAULT_URL = os.getenv("N8N_URL", "http://localhost:5678")
N8N_API_KEY = os.getenv("N8N_API_KEY", "")  # Set in .env


def get_headers():
    headers = {"Content-Type": "application/json"}
    if N8N_API_KEY:
        headers["X-N8N-API-KEY"] = N8N_API_KEY
    return headers


def list_workflows(base_url):
    resp = requests.get(f"{base_url}/api/v1/workflows", headers=get_headers())
    resp.raise_for_status()
    return resp.json().get("data", [])


def create_workflow(base_url, workflow_data):
    resp = requests.post(
        f"{base_url}/api/v1/workflows",
        headers=get_headers(),
        json=workflow_data,
    )
    resp.raise_for_status()
    return resp.json()


def activate_workflow(base_url, workflow_id):
    resp = requests.patch(
        f"{base_url}/api/v1/workflows/{workflow_id}",
        headers=get_headers(),
        json={"active": True},
    )
    resp.raise_for_status()
    return resp.json()


def import_workflow_file(base_url, filepath, activate=True):
    with open(filepath, "r", encoding="utf-8") as f:
        workflow_data = json.load(f)

    print(f"📤 Importing workflow: {workflow_data.get('name', 'Unknown')}")
    print(f"   Nodes: {len(workflow_data.get('nodes', []))}")

    # Remove id/versionId so n8n creates a fresh one
    for key in ["id", "versionId"]:
        workflow_data.pop(key, None)

    result = create_workflow(base_url, workflow_data)
    wf_id = result.get("id")
    print(f"   ✅ Created with ID: {wf_id}")

    if activate and wf_id:
        activate_workflow(base_url, wf_id)
        print(f"   ✅ Activated workflow {wf_id}")

    return result


def export_workflow(base_url, workflow_id, output_path):
    resp = requests.get(f"{base_url}/api/v1/workflows/{workflow_id}", headers=get_headers())
    resp.raise_for_status()
    data = resp.json()
    with open(output_path, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2)
    print(f"✅ Exported workflow {workflow_id} → {output_path}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--file", required=True, help="Path to workflow JSON file (e.g. final_agents.json)")
    parser.add_argument("--n8n-url", default=N8N_DEFAULT_URL, help="n8n base URL")
    parser.add_argument("--no-activate", action="store_true", help="Don't activate after import")
    parser.add_argument("--list", action="store_true", help="List all workflows")
    parser.add_argument("--export-id", help="Export a workflow by ID")
    parser.add_argument("--export-out", default="exported_workflow.json", help="Output for export")
    args = parser.parse_args()

    if args.list:
        workflows = list_workflows(args.n8n_url)
        print(f"Found {len(workflows)} workflows:")
        for wf in workflows:
            print(f"  [{wf['id']}] {wf['name']} (active={wf.get('active', False)})")
        sys.exit(0)

    if args.export_id:
        export_workflow(args.n8n_url, args.export_id, args.export_out)
        sys.exit(0)

    import_workflow_file(args.n8n_url, args.file, activate=not args.no_activate)
```

---

## 5. Email Sending Automation (/email-send) <a name="email-sending-automation"></a>

The backend exposes `/api/v1/email-send` (POST) that sends an email based on message and recipient.

### Backend Route (already implemented — see `src/routes/`)

The Python automation script calls this endpoint:

### Python Script: `automation/email/email_via_api.py`

```python
#!/usr/bin/env python3
"""
email_via_api.py
Sends email via the KlugMed /api/v1/email-send endpoint.

Usage:
  python email_via_api.py \
    --to user@example.com \
    --message "Your order has been confirmed!" \
    --subject "Order Confirmation"
"""

import requests
import argparse
import os

API_BASE = os.getenv("API_BASE", "http://localhost:5001")
API_TOKEN = os.getenv("API_TOKEN", "")  # JWT or admin token


def send_email_via_api(to_email, message, subject="Message from KlugMed"):
    headers = {"Content-Type": "application/json"}
    if API_TOKEN:
        headers["Authorization"] = f"Bearer {API_TOKEN}"

    payload = {
        "to": to_email,
        "message": message,
        "subject": subject,
    }

    resp = requests.post(f"{API_BASE}/api/v1/email-send", json=payload, headers=headers)
    resp.raise_for_status()
    print(f"✅ Email sent to {to_email}: {resp.json()}")
    return resp.json()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--to", required=True)
    parser.add_argument("--message", required=True)
    parser.add_argument("--subject", default="Message from KlugMed")
    args = parser.parse_args()
    send_email_via_api(args.to, args.message, args.subject)
```

### Direct SMTP Script: `automation/email/send_email.py`

```python
#!/usr/bin/env python3
"""
send_email.py
Sends email directly via SMTP (no backend needed).

Usage:
  python send_email.py --to user@example.com --message "Hello!" --subject "Test"
"""

import smtplib
import argparse
import os
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart

SMTP_HOST = os.getenv("SMTP_HOST", "smtp.gmail.com")
SMTP_PORT = int(os.getenv("SMTP_PORT", "587"))
SMTP_USER = os.getenv("SMTP_USER", "")
SMTP_PASS = os.getenv("SMTP_PASS", "")
FROM_EMAIL = os.getenv("FROM_EMAIL", SMTP_USER)


def send_email(to_email, message, subject="KlugMed Notification", html=False):
    if not SMTP_USER or not SMTP_PASS:
        raise ValueError("Set SMTP_USER and SMTP_PASS environment variables.")

    msg = MIMEMultipart("alternative")
    msg["Subject"] = subject
    msg["From"] = FROM_EMAIL
    msg["To"] = to_email

    content_type = "html" if html else "plain"
    msg.attach(MIMEText(message, content_type))

    with smtplib.SMTP(SMTP_HOST, SMTP_PORT) as server:
        server.ehlo()
        server.starttls()
        server.login(SMTP_USER, SMTP_PASS)
        server.sendmail(FROM_EMAIL, to_email, msg.as_string())

    print(f"✅ Email sent to {to_email} via SMTP")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--to", required=True)
    parser.add_argument("--message", required=True)
    parser.add_argument("--subject", default="KlugMed Notification")
    parser.add_argument("--html", action="store_true")
    args = parser.parse_args()
    send_email(args.to, args.message, args.subject, args.html)
```

---

## 6. Backend API Automation <a name="backend-api-automation"></a>

### Python Script: `automation/api/api_client.py`

```python
#!/usr/bin/env python3
"""
api_client.py
Authenticated API client for KlugMed backend.
"""

import requests
import os

API_BASE = os.getenv("API_BASE", "http://localhost:5001/api/v1")


class KlugMedClient:
    def __init__(self, email=None, password=None, token=None):
        self.base = API_BASE
        self.token = token
        if email and password:
            self.login(email, password)

    def login(self, email, password):
        resp = requests.post(f"{self.base}/auth/login", json={"email": email, "password": password})
        resp.raise_for_status()
        self.token = resp.json()["data"]["token"]
        print(f"✅ Logged in as {email}")

    def headers(self):
        return {"Authorization": f"Bearer {self.token}", "Content-Type": "application/json"}

    def get(self, path, **kwargs):
        return requests.get(f"{self.base}{path}", headers=self.headers(), **kwargs)

    def post(self, path, data, **kwargs):
        return requests.post(f"{self.base}{path}", json=data, headers=self.headers(), **kwargs)

    def patch(self, path, data, **kwargs):
        return requests.patch(f"{self.base}{path}", json=data, headers=self.headers(), **kwargs)

    def delete(self, path, **kwargs):
        return requests.delete(f"{self.base}{path}", headers=self.headers(), **kwargs)

    # --- High level helpers ---

    def list_medicines(self):
        return self.get("/medicines").json()

    def list_orders(self, page=1, limit=20):
        return self.get(f"/orders?page={page}&limit={limit}").json()

    def send_email(self, to, message, subject="KlugMed"):
        return self.post("/email-send", {"to": to, "message": message, "subject": subject}).json()

    def create_order(self, items, address):
        return self.post("/orders", {"items": items, "shippingAddress": address}).json()
```

---

## 7. Data Seeding Automation <a name="data-seeding-automation"></a>

```python
#!/usr/bin/env python3
"""
seeding/seed_medicines.py
Seeds medicines from medicines_seed_data.json into the backend.
"""

import json
from api_client import KlugMedClient

client = KlugMedClient(
    email=os.getenv("ADMIN_EMAIL", "admin@klugmed.com"),
    password=os.getenv("ADMIN_PASSWORD", "admin123"),
)

with open("../../medicines_seed_data.json") as f:
    medicines = json.load(f)

for med in medicines:
    try:
        resp = client.post("/medicines", med)
        resp.raise_for_status()
        print(f"✅ Seeded: {med['name']}")
    except Exception as e:
        print(f"❌ Failed {med['name']}: {e}")
```

---

## 8. Full Auto Run Script <a name="full-auto-run"></a>

```python
#!/usr/bin/env python3
"""
run_all.py
Master orchestrator — runs all automation tasks in sequence.
"""

import subprocess
import sys


def run(cmd, desc):
    print(f"\n{'='*60}")
    print(f"▶ {desc}")
    print(f"{'='*60}")
    result = subprocess.run(cmd, shell=True)
    if result.returncode != 0:
        print(f"❌ Failed: {desc}")
        sys.exit(result.returncode)
    print(f"✅ Done: {desc}")


if __name__ == "__main__":
    run("python agents/generate_agents.py --output final_agents_generated.json", "Generate Agents JSON")
    run("python workflows/deploy_n8n_workflow.py --file final_agents_generated.json", "Deploy n8n Workflows")
    run("python seeding/seed_medicines.py", "Seed Medicines")
    run("python seeding/seed_users.py", "Seed Users")
    run("python api/health_check.py", "Backend Health Check")
    print("\n🚀 All automation tasks completed successfully!")
```

---

## 9. Environment Setup <a name="environment-setup"></a>

### `automation/requirements.txt`

```
requests>=2.31.0
python-dotenv>=1.0.0
```

### `automation/.env` (create this — not committed)

```
API_BASE=http://localhost:5001
API_TOKEN=your_jwt_token_here

SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your_gmail@gmail.com
SMTP_PASS=your_app_password

N8N_URL=http://localhost:5678
N8N_API_KEY=your_n8n_api_key
```

### Install Dependencies

```bash
cd automation
pip install -r requirements.txt
```

### Quick Start

```bash
# Generate agent JSON (same structure as final_agents.json)
python agents/generate_agents.py --output final_agents_generated.json

# Deploy to n8n
python workflows/deploy_n8n_workflow.py --file final_agents.json --n8n-url http://localhost:5678

# Send an email via backend API
python email/email_via_api.py --to user@example.com --message "Hello!" --subject "Test"

# Send email directly via SMTP
python email/send_email.py --to user@example.com --message "Hello!"

# Run everything
python run_all.py
```

---

## Key n8n Workflow Patterns Used in final_agents.json

| Workflow | Trigger | Steps |
|---|---|---|
| Order Confirmed | Webhook `POST /order-confirmed` | → Send Email → Send WhatsApp → Format Response |
| Warehouse Fulfillment | Webhook `POST /warehouse-fulfill` | → Fetch Order → Check Payment → Update Status |
| Razorpay Payment | Webhook `POST /razorpay-payment` | → Verify Payment → Update Order → Notify |
| Invoice Generation | HTTP Request trigger | → Generate PDF → Upload → Send URL |
| Safety Check | Webhook `POST /safety-check` | → AI Analysis → Pharmacist Review → Respond |

All workflows follow the same node graph pattern reproducible via `generate_agents.py`.
