# Dr.Engineer Agents Workflow

## 1) Entry Channels
- User interacts via:
  - `/chat` page (text)
  - voice input pipeline
  - 3D avatar backend (`ai-avatar-backend`)

## 2) Intent & Dispatch
- `Agents/core/groq_client.py` classifies incoming user intent.
- `Agents/orchestrator/dispatcher.py` maps intent to an agent:
  - `ORDER_MEDICINE` → `order_agent`
  - `check_inventory` / `restock_item` → `inventory_agent`
  - `analyze_prescription` → `prescription_agent`
  - notification/email/invoice/whatsapp intents → corresponding agents

## 3) Agent Execution Layer
- All agents inherit from `Agents/agents/base_agent.py`.
- Shared API client: `Agents/core/api_client.py`.
- Agents call backend endpoints at `API_BASE_URL` (`/api/v1/...`).

### Agent responsibilities
- `inventory_agent.py`:
  - Checks stock (`stockQuantity`)
  - Restock updates
  - Low-stock scans
- `order_agent.py`:
  - Creates/updates/cancels/tracks orders
  - Validates stock before creating order
- `prescription_agent.py`:
  - Handles prescription analysis requests
  - Integrates with OCR service text structuring endpoint
- `email_agent.py`:
  - SMTP branded emails
  - Order confirmation / invoice email
- `invoice_agent.py`:
  - Builds PDF invoices via ReportLab
- `whatsapp_agent.py`:
  - Sends WhatsApp via Meta Graph API
- `notification_agent.py`:
  - Triggers alert notifications (low stock)
- `refill_agent.py`:
  - Stores and executes refill reminders

## 4) Scheduler + Listener
- `Agents/orchestrator/scheduler.py`
  - Daily refill reminders
  - Periodic low-stock scans
  - Daily report job
- `Agents/orchestrator/chat_listener.py`
  - Polls chat history/sessions
  - Sends new user messages to dispatcher

## 5) OCR + Prescription Automation Flow
1. User uploads prescription image (`/api/v1/prescriptions/upload`).
2. Analyze endpoint triggers OCR (`/api/v1/prescriptions/:id/analyze`).
3. OCR service (`OCR Model for Prescriptin/ocr_service.py`) extracts raw text.
4. Ollama/Groq structures medicine details.
5. Structured data is stored in `Prescription.extractedData` (MongoDB Atlas).
6. Matching medicines are auto-added to user cart.
7. Agent automation can continue with order/notification flow.

## 6) Runtime Dependencies
- Backend API (`localhost:5000`)
- OCR service (`localhost:5004`)
- Ollama (`localhost:11434`)
- Optional voice stack:
  - Piper (`localhost:5002`)
  - Whisper (`localhost:5003`)

## 7) Start Command
```powershell
cd c:\Dr.Engineer\Agents
C:/Dr.Engineer/.venv/Scripts/python.exe service.py
```

## 8) Health Checks
- Agent config validation is in `core/config.py`.
- API auth retries handled in `core/api_client.py`.
- If backend is unreachable, agent logs clearly indicate connection/auth failures.
