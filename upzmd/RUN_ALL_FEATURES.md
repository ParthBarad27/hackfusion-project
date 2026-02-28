# Run All Features One by One (Dr.Engineer)

## 🎯 Quick Start - All 8 Services Running

### 0) Start full stack
```powershell
cd c:\Dr.Engineer
.\start-all.ps1
```

**This starts:**
- Port 5000: Main Backend API (Node.js/Express)
- Port 5173: Main Frontend (React/Vite)
- Port 3001: AI Avatar Backend (Node.js + Ollama)
- Port 5174: AI Avatar Frontend (React/R3F)
- Port 5004: OCR Service (Python/FastAPI + EasyOCR)
- Port 11434: Ollama LLM (mistral model)
- Port 5002: Piper TTS (text-to-speech)
- Port 5003: Whisper STT (speech-to-text)
- Background: Python Agents Service (automation)

### 1) Verify core services
```powershell
# Check all services health
curl http://localhost:5000/api/v1/health
curl http://localhost:5000/endpoints/terminal-health

# Individual service checks
curl http://localhost:5004/          # OCR service
curl http://localhost:3001/          # Avatar backend
curl http://localhost:5002/voices    # Piper TTS
curl http://localhost:5003/          # Whisper STT
```

**Live Health Monitor:** http://localhost:5173/endpoints/terminal-health

### 2) Open frontend pages
- **Main App:** http://localhost:5173
- **Endpoints Reference:** http://localhost:5173/endpoints
- **Terminal Health Monitor:** http://localhost:5173/endpoints/terminal-health
- **Runbook:** http://localhost:5173/endpoints/runbook
- **Workflows:** http://localhost:5173/endpoints/workflows
- **Agents Info:** http://localhost:5173/endpoints/agents
- **3D Avatar UI:** http://localhost:5174

---

## 📋 WHERE OCR IS WORKING

### OCR Service Location: Port 5004
Backend: `c:\Dr.Engineer\OCR Model for Prescriptin\ocr_service.py`

### Frontend Pages Using OCR:

#### 1. **Prescriptions Page** (Main OCR Interface)
**URL:** http://localhost:5173/prescriptions

**Features:**
- Upload prescription image (JPG/PNG)
- Click "Analyze" button to trigger OCR
- OCR extracts: medicine names, dosage, strength, form, quantity
- Results saved to MongoDB under your user account
- Auto-fills cart with extracted medicines (if in stock)

**Workflow:**
```
User uploads image → Frontend sends to backend
→ Backend POST /api/v1/prescriptions/:id/analyze
→ Backend calls OCR service (port 5004)
→ OCR extracts text with EasyOCR
→ OCR sends text to Ollama/Groq to structure medicines
→ Backend saves to MongoDB Prescription collection
→ Backend auto-matches medicines in inventory
→ Backend adds matched medicines to cart
→ User sees extracted medicines on prescriptions page
```

#### 2. **Backend API Endpoints Using OCR:**
- `POST /api/v1/prescriptions` - Upload prescription file
- `POST /api/v1/prescriptions/:id/analyze` - Trigger OCR analysis
- `GET /api/v1/prescriptions` - List all prescriptions
- `GET /api/v1/prescriptions/:id` - Get single prescription with OCR results

**Test OCR Manually (PowerShell):**
```powershell
# Login first
$login = Invoke-RestMethod -Uri "http://localhost:5000/api/v1/auth/signin" -Method POST -Body (@{email="user@test.com"; password="password123"} | ConvertTo-Json) -ContentType "application/json"
$token = $login.data.accessToken

# Upload prescription
$headers = @{Authorization="Bearer $token"}
$form = @{file=Get-Item "path\to\prescription.jpg"}
$upload = Invoke-RestMethod -Uri "http://localhost:5000/api/v1/prescriptions" -Method POST -Headers $headers -Form $form

# Analyze prescription (triggers OCR)
$rxId = $upload.data.prescriptionId
$analyze = Invoke-RestMethod -Uri "http://localhost:5000/api/v1/prescriptions/$rxId/analyze" -Method POST -Headers $headers

# View results
$analyze.data.extractedData.medicines
```

**OCR Quality Filter Active:**
- Rejects medicine names with <60% alphabetic characters
- Filters out noise like "R#X", "prescription", "doctor"
- Only validated medicines reach database and cart

---

## 🤖 WHERE AGENTS ARE WORKING

### Python Agents Service Location:
**Directory:** `c:\Dr.Engineer\Agents\`
**Main File:** `service.py`
**Port:** Connects to backend on 5000

### Agent Architecture:

```
Agents Service (Python)
├── orchestrator/
│   ├── dispatcher.py      - Routes tasks to correct agent
│   ├── chat_listener.py   - Listens for chat messages from backend
│   └── scheduler.py       - Runs periodic automation tasks
├── agents/
│   ├── inventory_agent.py - Stock monitoring & restocking
│   ├── order_agent.py     - Order processing & fulfillment
│   ├── prescription_agent.py - Prescription validation & OCR follow-up
│   ├── invoice_agent.py   - Invoice generation & WhatsApp delivery
│   └── email_agent.py     - Email notifications
└── core/
    └── api_client.py      - Backend API integration
```

### 🎬 Agents in Action - Where to See Them:

#### 1. **Order Automation** (Order Agent)
**Trigger:** When patient places order
**Frontend:** http://localhost:5173/orders (after placing order)

**Automation:**
- Agent listens for new orders via backend API polling
- Auto-processes order status transitions
- Updates order from "pending" → "confirmed" → "preparing" → "dispatched"
- Triggers invoice generation after payment
------------------------------------------------------
- Sends WhatsApp notification with invoice link
-------------------------------------------------------

**Backend Integration:**
- Backend: `POST /api/v1/orders` creates order
- Agent polls: `GET /api/v1/orders?status=pending`
- Agent updates: `PATCH /api/v1/orders/:id` status changes

#### 2. **Inventory Monitoring** (Inventory Agent)
----------------------------------------------
**Scheduler:** Runs every 30 minutes -->5 sec
----------------------------------------------
**Frontend:** http://localhost:5173/medicines (pharmacist view)

**Automation:**
- Monitors stock levels via `GET /api/v1/medicines?stockQuantity[$lt]=10`
- Generates low-stock alerts
- Creates restocking recommendations
- Logs to `c:\Dr.Engineer\Agents\logs\inventory_agent.log`

**See It Working:**
```powershell
# Check agent logs
Get-Content "c:\Dr.Engineer\Agents\logs\inventory_agent.log" -Tail 20
```

#### 3. **Prescription Processing** (Prescription Agent)
**Trigger:** After OCR analysis completes
**Frontend:** http://localhost:5173/prescriptions

**Automation:**
- Listens for prescription analyze events
- Validates extracted medicine data
- Checks medicine availability in inventory
- Flags prescriptions needing manual review
- Creates order draft if all medicines available

**Backend Integration:**
- Backend emits event after OCR: Internal chat message with prescription data
- Agent processes via chat listener
- Agent responds via `POST /api/v1/chat/message`

#### 4. **Invoice & WhatsApp** (Invoice Agent)
**Trigger:** Order payment completes
**Frontend:** Invoice download link sent via WhatsApp

**Automation:**
- Generates PDF invoice with QR code
- QR code contains: medicine dosage schedule, patient info
- Uploads invoice to backend
- Sends WhatsApp message to patient's phone
- Message includes invoice link and order summary

**WhatsApp Integration:**
- Uses Twilio/Meta WhatsApp API
- Configured in `Agents/.env`: `WHATSAPP_API_KEY`, `WHATSAPP_PHONE`
- Sends to patient phone from MongoDB user record

#### 5. **Email Notifications** (Email Agent)
----------------------------------------------
**Scheduler:** Runs every 5 minutes --->dep on issue
----------------------------------------------
**User receives:** Order confirmations, shipping updates, prescription expiry alerts

**Automation:**
- Polls pending email queue in backend
- Sends via SMTP (configured in backend `.env`)
- Marks emails as sent in MongoDB

### 🔍 Agent Status Monitoring:

#### Check if Agents are Running:
```powershell
# Check process
Get-Process python | Where-Object {$_.MainWindowTitle -like "*service.py*"}

# Check logs
Get-Content "c:\Dr.Engineer\Agents\logs\dispatcher.log" -Tail 30
Get-Content "c:\Dr.Engineer\Agents\logs\chat_listener.log" -Tail 30
Get-Content "c:\Dr.Engineer\Agents\logs\scheduler.log" -Tail 30
```

#### Agent API Endpoints (for testing):
```powershell
# Check backend chat history (agents communicate here)
curl http://localhost:5000/api/v1/chat/history

# Check orders being processed
curl http://localhost:5000/api/v1/orders?status=pending
```

### ⚙️ Agent Configuration:
**File:** `c:\Dr.Engineer\Agents\.env`

**Key Settings:**
- `BACKEND_URL=http://localhost:5000`
- `BOT_EMAIL=bot@klugmed.com` (agent credentials)
- `BOT_PASSWORD=bot123`
- `GROQ_API_KEY=...` (for AI intent detection)
- `OCR_SERVICE_URL=http://localhost:5004`
- `WHATSAPP_API_KEY=...`
- `SMTP_HOST=...` (email sending)

### ❌ Why You Don't See Agents in Frontend UI:

**Agents work in the background!** They are **not visible** in the main frontend (port 5173).

**Where Agent Activity Shows:**
1. **Orders Page:** Status changes (pending→confirmed→preparing)
2. **Prescriptions Page:** Validation status updates
3. **Medicines Page:** Low stock alerts (pharmacist dashboard)
4. **WhatsApp:** Patient receives invoice after payment
5. **Email:** Patient receives order confirmations
6. **Backend Logs:** See agent API calls in terminal running `node server.js`
7. **Agent Logs:** See detailed agent activity in `Agents\logs\*.log`

### 🧪 Test Agent Automation:

#### Test Order Agent:
```powershell
# 1. Login as user@test.com on frontend
# 2. Add medicines to cart
# 3. Place order
# 4. Watch agent logs:
Get-Content "c:\Dr.Engineer\Agents\logs\order_agent.log" -Wait

# Agent will auto-process your order!
```

#### Test Prescription Agent:
```powershell
# 1. Login as user@test.com
# 2. Go to http://localhost:5173/prescriptions
# 3. Upload prescription image
# 4. Click "Analyze"
# 5. Watch backend terminal - agent processes OCR results
# 6. Check cart - medicines auto-added if available
```

#### Test Inventory Agent:
```powershell
# 1. Login as pharmacist@test.com
# 2. Go to medicines page
# 3. Edit a medicine, set stock to 5
# 4. Wait 30 minutes (or restart agents to trigger immediately)
# 5. Check logs:
Get-Content "c:\Dr.Engineer\Agents\logs\inventory_agent.log" -Tail 50

# Agent will log low-stock alert
```

---

## 🤖 AI AVATAR - WHERE IT WORKS

### Avatar UI Location: http://localhost:5174

**Features:**
- 3D animated avatar character
- Voice input (Whisper STT)
- Voice output (Piper TTS)
- Text chat interface
- Live medicine inventory integration
- Ollama LLM responses (mistral model)

### Avatar Backend Integration:

**Live Data Endpoints:**
```powershell
# Avatar fetches live medicine data
curl http://localhost:3001/medicines/live?limit=10

# Avatar fetches order history
curl http://localhost:3001/orders/recent

# Chat with avatar
curl -X POST http://localhost:3001/chat -H "Content-Type: application/json" -d '{"message":"Do you have Paracetamol 500mg?"}'
```

### Avatar Behavior:

**Scope Guardrail:** Avatar only answers pharmacy/KlugMed-related questions
- ✅ "Do you have Aspirin in stock?"
- ✅ "What is the price of Amoxicillin?"
- ✅ "Show me medicines for fever"
- ❌ "What is the capital of France?" → "Please ask pharmacy-related questions"

**Live Inventory Context:**
- Avatar queries backend for real-time stock
- Answers based on current MongoDB data
- Updates every time you ask

**TTS/STT Services:**
- **Piper (port 5002):** Converts avatar text to speech (local, fast)
- **Whisper (port 5003):** Converts your voice to text (local, accurate)
- **Fallback:** ElevenLabs API if Piper/Whisper offline

### Test Avatar:
1. Go to http://localhost:5174
2. Click microphone button
3. Say: "Do you have Paracetamol?"
4. Avatar responds with live stock info
5. Or type in chat box instead

---

## 3) Test Credentials

### Patient Account:
```
Email: user@test.com
Password: password123
Phone: +919307876845
```
**Access:** Browse medicines, upload prescriptions, place orders, receive WhatsApp invoices

### Pharmacist Account:
```
Email: pharmacist@test.com
Password: password123
```
**Access:** Approve orders, manage inventory, review prescriptions

### Admin Account:
```
Email: admin@test.com
Password: password123
```
**Access:** Full system access, user management, analytics

### Bot/Agent Account (backend only):
```
Email: bot@klugmed.com
Password: bot123
```
**Used by:** Python agents to authenticate with backend API

---

## 4) Run Backend API Tests
```powershell
cd c:\Dr.Engineer

# Core API + auth tests
node test-api.js
node test-api-v2.js
node test-api-v3.js

# Order/cart/prescription tests
node test-order.js
node test-order-fix.js
node test-pharmacist-data.js
```

**What These Test:**
- User authentication (signin/signup)
- Medicine CRUD operations
- Cart management
- Order creation and status updates
- Prescription upload and analysis
- Pharmacist dashboard data

---

## 5) 📸 Complete Prescription OCR Flow (E2E Test)

### Manual UI Test:

#### Step 1: Login
1. Go to http://localhost:5173/login
2. Login as `user@test.com` / `password123`

#### Step 2: Upload Prescription
1. Click "Prescriptions" in navigation
2. Click "Upload Prescription" button
3. Select a prescription image (JPG/PNG)
4. Image uploads to `c:\Dr.Engineer\uploads\prescriptions\`
5. Record saved to MongoDB

#### Step 3: Analyze Prescription (Trigger OCR)
-------------------------------------------------------
1. Click "Analyze" button on uploaded prescription --> btn is not showin 
---------------------------------------------------
2. **Backend workflow starts:**
   - Backend fetches image from uploads folder or Cloudinary
   - Backend sends image to OCR service (POST http://localhost:5004/ocr/analyze)
   - OCR service:
     - Runs EasyOCR on image (tries 4 variants: original, grayscale, contrast, threshold)
     - Extracts raw text
     - Sends text to Ollama (port 11434) to structure into medicine JSON
     - Falls back to Groq API if Ollama fails
     - Applies heuristic parser if both LLMs fail
     - Filters out low-quality medicine names (noise removal)
   - Backend receives structured medicines array
   - Backend saves to MongoDB `prescriptions` collection with extracted medicines
   - Backend attempts to match each medicine name with inventory
   - Backend auto-adds matched medicines to your cart
   - Backend emits event to agents (if running)
3. **Frontend shows:**
---------------------------------------------------
   - Extracted medicines list ---> where
   - Confidence score
   - Validation status (validated / manual_review_required)
   - Cart auto-fill results (X medicines added, Y not found)
------------------------------------------------------------
#### Step 4: Review Cart
1. Click "Cart" in navigation
2. See auto-added medicines from prescription
3. Adjust quantities if needed
4. Proceed to checkout

#### Step 5: Complete Order
1. Add delivery address
2. Click "Place Order"
3. **Order Agent activates** (if running)
4. Agent processes order status
---------------------------------------------------------------
5. After payment: **Invoice Agent** generates PDF with QR code --> not working
6. **WhatsApp message sent** to +919307876845 with invoice link
--------------------------------------------------------------
### Automated API Test:
```powershell
# Complete prescription flow
cd c:\Dr.Engineer

# Create test script
@'
const axios = require('axios');
const FormData = require('form-data');
const fs = require('fs');

(async () => {
  // 1. Login
  const login = await axios.post('http://localhost:5000/api/v1/auth/signin', {
    email: 'user@test.com',
    password: 'password123'
  });
  const token = login.data.data.accessToken;
  const headers = { Authorization: `Bearer ${token}` };

  // 2. Upload prescription
  const form = new FormData();
  form.append('file', fs.createReadStream('uploads/prescriptions/sample.jpg'));
  const upload = await axios.post('http://localhost:5000/api/v1/prescriptions', form, {
    headers: { ...headers, ...form.getHeaders() }
  });
  const rxId = upload.data.data.prescriptionId;
  console.log('Uploaded prescription:', rxId);

  // 3. Analyze (trigger OCR)
  const analyze = await axios.post(`http://localhost:5000/api/v1/prescriptions/${rxId}/analyze`, {}, { headers });
  console.log('\nOCR Results:');
  console.log('Medicines found:', analyze.data.data.extractedData.medicines.length);
  console.log('Cart auto-fill:', analyze.data.data.cartAutoFill);
  console.log('\nExtracted medicines:');
  analyze.data.data.extractedData.medicines.forEach((m, i) => {
    console.log(`${i+1}. ${m.name} - ${m.strength} - ${m.form} - Qty: ${m.quantity}`);
  });

  // 4. Check cart
  const cart = await axios.get('http://localhost:5000/api/v1/cart', { headers });
  console.log('\nCart items:', cart.data.data.items.length);
})();
'@ | Set-Content -Path "test-prescription-flow.js" -Encoding UTF8

node test-prescription-flow.js
```

### OCR Service Direct Test:
```powershell
# Test OCR service directly (bypass backend)
cd c:\Dr.Engineer

$file = Get-Item "uploads\prescriptions\sample.jpg"
$form = @{ file = $file }
$result = Invoke-RestMethod -Uri "http://localhost:5004/ocr/analyze" -Method POST -Form $form

# View results
$result.medicines | Format-Table medicine_name, strength, form, quantity
```

---

## 6) 🤖 Start & Monitor Agents Service

### Start Agents (if not running):
```powershell
cd c:\Dr.Engineer\Agents
C:/Dr.Engineer/.venv/Scripts/python.exe service.py
```

**Leave this terminal running!** Agents work in background.

### Monitor Agent Activity:

#### Real-time Log Monitoring:
```powershell
# Watch all agent activity
Get-Content "c:\Dr.Engineer\Agents\logs\dispatcher.log" -Wait -Tail 20

# Watch specific agents
Get-Content "c:\Dr.Engineer\Agents\logs\order_agent.log" -Wait -Tail 20
Get-Content "c:\Dr.Engineer\Agents\logs\prescription_agent.log" -Wait -Tail 20
Get-Content "c:\Dr.Engineer\Agents\logs\inventory_agent.log" -Wait -Tail 20
Get-Content "c:\Dr.Engineer\Agents\logs\invoice_agent.log" -Wait -Tail 20
```

#### Check Agent Status:
```powershell
# List all log files
Get-ChildItem "c:\Dr.Engineer\Agents\logs\" | Select-Object Name, LastWriteTime, Length

# Check if agents are polling backend
Get-Content "c:\Dr.Engineer\Agents\logs\chat_listener.log" -Tail 30

# Check scheduled tasks
Get-Content "c:\Dr.Engineer\Agents\logs\scheduler.log" -Tail 30
```

### Trigger Agent Actions:

#### Test Order Agent:
```powershell
# 1. Place order via frontend (http://localhost:5173)
# 2. Watch agent process it:
Get-Content "c:\Dr.Engineer\Agents\logs\order_agent.log" -Wait

# Agent will:
# - Detect new order
# - Update status to "confirmed"
# - Trigger invoice generation
# - Send WhatsApp notification
```

#### Test Prescription Agent:
```powershell
# 1. Upload & analyze prescription via frontend
# 2. Watch agent respond:
Get-Content "c:\Dr.Engineer\Agents\logs\prescription_agent.log" -Wait

# Agent will:
# - Receive OCR results from backend
# - Validate extracted medicines
# - Check inventory availability
# - Create order draft if all available
```

#### Test Inventory Agent:
```powershell
# Runs automatically every 30 minutes
# Force run by restarting agents service:
# Ctrl+C in agent terminal, then restart

Get-Content "c:\Dr.Engineer\Agents\logs\inventory_agent.log" -Tail 50

# Agent logs:
# - Low stock medicines
# - Restocking recommendations
# - Stock threshold alerts
```

---

## 7) 🎙️ Test Avatar + AI Integration

### Avatar Backend Check:
```powershell
# Check avatar has live medicine data
curl http://localhost:3001/medicines/live?limit=5

# Check avatar can fetch orders
curl http://localhost:3001/orders/recent

# Test chat endpoint
curl -X POST http://localhost:3001/chat -H "Content-Type: application/json" -d '{"message":"Show me available medicines"}'
```

### Avatar UI Test:

#### Voice Interaction:
1. Go to http://localhost:5174
2. Click microphone icon 🎤
3. Say: **"Do you have Paracetamol 500mg in stock?"**
4. Avatar responds with **live inventory data** from MongoDB
5. Click speaker icon 🔊 to hear response (Piper TTS)

#### Text Chat:
1. Type in chat box: **"What medicines do you have for fever?"**
2. Avatar queries backend API in real-time
3. Avatar lists available fever medicines with prices
4. Try: **"What is the price of Aspirin?"**

#### Test Scope Guardrail:
1. Ask: **"What is the capital of France?"**
2. Avatar responds: **"I can only help with pharmacy and KlugMed-related questions"**
3. This proves guardrail is working ✓

### TTS/STT Service Check:
```powershell
# Check Piper TTS
curl http://localhost:5002/voices

# Check Whisper STT
curl http://localhost:5003/

# Both should return status: running
```

---

## 8) 📊 Monitor Complete System Health

### Live Dashboard:
**URL:** http://localhost:5173/endpoints/terminal-health

**Shows:**
- ✓ All 8 services status (online/offline)
- HTTP response codes
- Latency in milliseconds
- Auto-refreshes every 5 seconds

### Command Line Health Check:
```powershell
# Single command to check everything
node -e "const a=require('axios'); a.get('http://localhost:5000/endpoints/terminal-health').then(r=>{console.log('Services online:',r.data.online+'/'+r.data.total); r.data.services.forEach(s=>console.log((s.status==='online'?'✓':'✗'),s.name,'-',s.httpStatus||'offline'));});"
```

### Port Status Check:
```powershell
# Check all ports listening
netstat -ano | findstr "5000 5173 3001 5174 5004 11434 5002 5003"

# Kill specific port if stuck
$conn = Get-NetTCPConnection -LocalPort 5000 -State Listen -ErrorAction SilentlyContinue
if ($conn) { Stop-Process -Id $conn.OwningProcess -Force }
```

---

## 9) 🛑 Stop All Services

### Stop via PowerShell:
```powershell
# Stop all backend/frontend services
@(5000, 5173, 3001, 5174, 5004, 5002, 5003) | ForEach-Object {
    $port = $_
    $conn = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue
    if ($conn) {
        Stop-Process -Id $conn.OwningProcess -Force
        Write-Host "Stopped service on port $port"
    }
}

# Stop Python agents
Get-Process python | Where-Object {$_.Path -like "*Dr.Engineer\.venv*"} | Stop-Process -Force

# Stop Node services
Get-Process node | Where-Object {$_.Path -like "*Dr.Engineer*"} | Stop-Process -Force
```

### Stop Manually:
- Close all PowerShell terminals running services
- Use Task Manager → Details → End Task for:
  - `node.exe` processes
  - `python.exe` processes with Dr.Engineer paths

---

## 📍 Quick Reference - File Locations

### Backend:
- Main: `c:\Dr.Engineer\server.js`
- Routes: `c:\Dr.Engineer\src\routes\`
- Controllers: `c:\Dr.Engineer\src\controllers\`
- Models: `c:\Dr.Engineer\src\models\`
- Prescription OCR: `c:\Dr.Engineer\src\controllers\prescriptionController.js`

### Frontend:
- Main: `c:\Dr.Engineer\medisync-frontend\src\App.jsx`
- Prescriptions Page: `c:\Dr.Engineer\medisync-frontend\src\pages\PrescriptionsPage.jsx`
- Endpoints Pages: `c:\Dr.Engineer\medisync-frontend\src\pages\Endpoints*.jsx`

### OCR Service:
- Service: `c:\Dr.Engineer\OCR Model for Prescriptin\ocr_service.py`
- Models: `c:\Dr.Engineer\.venv\Lib\site-packages\easyocr\`

### Agents:
- Service: `c:\Dr.Engineer\Agents\service.py`
- Config: `c:\Dr.Engineer\Agents\.env`
- Logs: `c:\Dr.Engineer\Agents\logs\`
- Individual Agents: `c:\Dr.Engineer\Agents\agents\`

### Avatar:
- Backend: `c:\Dr.Engineer\ai-avatar\ai-avatar-backend\index.js`
- Frontend: `c:\Dr.Engineer\ai-avatar\ai-avatar-frontend\src\`
- TTS/STT: `c:\Dr.Engineer\ai-avatar\ai-avatar-backend\whisper_server.py`, `piper_server.py`

### Uploads:
- Prescriptions: `c:\Dr.Engineer\uploads\prescriptions\`
- Invoices: `c:\Dr.Engineer\uploads\invoices\`

---

## 🎯 Complete E2E User Journey

### Patient Flow:
1. **Signup/Login** → http://localhost:5173/login
2. **Browse Medicines** → http://localhost:5173/medicines
3. **Upload Prescription** → http://localhost:5173/prescriptions
4. **Analyze Prescription** → Click "Analyze" (OCR extracts medicines)
5. **Review Cart** → Medicines auto-added by OCR
6. **Place Order** → Checkout with delivery address
7. **Order Processing** → Agent auto-updates order status
8. **Payment** → Complete payment
9. **Invoice Generation** → Agent creates PDF with QR code
10. **WhatsApp Notification** → Receive invoice link on phone
11. **Track Order** → http://localhost:5173/orders
12. **Ask Avatar** → http://localhost:5174 for medicine queries

### Pharmacist Flow:
1. **Login** → pharmacist@test.com
2. **View Orders** → http://localhost:5173/pharmacist/orders
3. **Review Prescriptions** → Validate OCR extractions
4. **Manage Inventory** → Update stock levels
5. **Low Stock Alerts** → Agent sends notifications every 30 min
6. **Approve Orders** → Change status manually or let agent auto-process

---

## 🔧 Troubleshooting

### OCR Not Working:
```powershell
# Check OCR service
curl http://localhost:5004/health

# Restart OCR
$conn = Get-NetTCPConnection -LocalPort 5004 -State Listen -ErrorAction SilentlyContinue
if ($conn) { Stop-Process -Id $conn.OwningProcess -Force }
Start-Process "c:\Dr.Engineer\.venv\Scripts\python.exe" -ArgumentList "-m uvicorn ocr_service:app --host 0.0.0.0 --port 5004" -WorkingDirectory "c:/Dr.Engineer/OCR Model for Prescriptin" -WindowStyle Hidden
```

### Agents Not Responding:
```powershell
# Check agent logs for errors
Get-Content "c:\Dr.Engineer\Agents\logs\dispatcher.log" -Tail 50

# Restart agents
cd c:\Dr.Engineer\Agents
C:/Dr.Engineer/.venv/Scripts/python.exe service.py
```

### Avatar Not Loading:
```powershell
# Check avatar backend
curl http://localhost:3001/

# Check Ollama
curl http://localhost:11434/api/tags

# Restart avatar backend
cd c:\Dr.Engineer\ai-avatar\ai-avatar-backend
node index.js
```

### Frontend Not Loading:
```powershell
# Check if running
curl http://localhost:5173

# Restart frontend
cd c:\Dr.Engineer\medisync-frontend
npm run dev
```

---

## ✅ Success Indicators

**System is fully operational when:**
- [ ] All 8 services show green on terminal health monitor
- [ ] Prescription upload + analyze returns extracted medicines
- [ ] Cart auto-fills with medicines from OCR
- [ ] Orders update status automatically (agent processing)
- [ ] Avatar responds with live inventory data
- [ ] Agent logs show activity in `Agents\logs\`
- [ ] WhatsApp message received after payment (if configured)
- [ ] Invoice PDF generated in `uploads\invoices\`

**You've successfully tested everything!** 🎉
