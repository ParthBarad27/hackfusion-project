# 🚀 Agent Integration Quick Start Guide

> **TL;DR:** All backend endpoints for n8n agent are ready. Follow these 5 steps to get started.

---

## 🎯 5-MINUTE QUICKSTART

### Step 1: Start Backend Server
```bash
cd c:\Dr.Engineer
npm install  # if not already done
npm start
```
Server runs on `http://localhost:5000`

### Step 2: Setup MongoDB
```bash
node src/scripts/mongodb-setup.js
```
Creates collections and indexes ✅

### Step 3: Verify .env Configuration
Check these are set in `.env`:
```dotenv
# Critical for Agent
GROQ_API_KEY=[REDACTED_SECRET]
ELEVENLABS_API_KEY=sk_9b710f6e018bd437937f3bf412b438bde06e48494996ddd6
RAZORPAY_KEY_ID=rzp_test_SK3yNBLIFAKi90
N8N_WEBHOOK_URL=https://[your-ngrok-url]/webhook/emailbot
```

### Step 4: Test Endpoints
```bash
node src/tests/agent-integration.test.js
```

### Step 5: Configure n8n Agent
Update `agent_1.json` webhook URLs to your backend

---

## 🔌 3 CORE ENDPOINTS FOR AGENT

### 1️⃣ Extract Medicines
```
POST /api/v1/medicines/extract-from-message
Authorization: Bearer {JWT_TOKEN}

Request:
{
  "message": "I need paracetamol",
  "userId": "user-id",
  "sessionId": "session-id",
  "extractedEntities": {
    "medicines": ["Paracetamol"]
  }
}

Response:
{
  "success": true,
  "data": {
    "medicines": [
      {
        "id": "med-001",
        "name": "Paracetamol 500mg",
        "price": 45,
        "prescriptionRequired": false,
        "inStock": true,
        ...
      }
    ]
  }
}
```

### 2️⃣ Trigger Fulfillment
```
POST /api/v1/warehouse/fulfillment
Authorization: Bearer {PHARMACIST_JWT_TOKEN}

Request:
{
  "orderId": "order-123",
  "paymentId": "razorpay-payment-id",
  "triggerFulfillment": true
}

Response:
{
  "success": true,
  "data": {
    "warehousingData": {
      "orderId": "order-123",
      "status": "PACKING",
      "inventoryUpdated": true,
      "inventoryDeductionResults": [...]
    }
  }
}
```

### 3️⃣ Get Order Status
```
GET /api/v1/orders/{orderId}/status

Response:
{
  "success": true,
  "data": {
    "orderId": "ORD-123",
    "currentStatus": "dispatched",
    "items": [...],
    "statusHistory": [...]
  }
}
```

---

## 📊 DATABASE CHANGES

### New Collections
✅ `chatsessions` - Conversation history with TTL

### New Indexes
- `orders._id` → unique
- `orders.orderId` → unique
- `chatsessions.sessionId` → unique
- `chatsessions.userId` + createdAt
- `medicines` → text search indexes

### New Model
✅ `ChatSession.js` - For storing agent conversations

---

## 🔄 API FLOW

```
Agent Voice Input
    ↓
Extract Medicine Names
    ↓
[1] POST /medicines/extract-from-message
    ← Get medicine details and prices
    ↓
Create Order (in agent/MongoDB)
    ↓
Process Payment (Razorpay webhook)
    ↓
[2] POST /warehouse/fulfillment
    ← Deducts inventory automatically
    ↓
[3] GET /orders/:id/status
    ← Check fulfillment status
    ↓
Send WhatsApp Invoice
    ↓
Order Complete ✅
```

---

## ✅ WHAT'S READY

| Component | Status | Location |
|-----------|--------|----------|
| Medicine Extraction | ✅ Ready | `controllers/medicineController.js` |
| Warehouse Fulfillment | ✅ Ready | `controllers/warehouseController.js` |
| Order Status API | ✅ Ready | `controllers/orderController.js` |
| Chat Sessions Model | ✅ Ready | `models/ChatSession.js` |
| MongoDB Setup | ✅ Ready | `scripts/mongodb-setup.js` |
| Environment Variables | ✅ Ready | `config/env.js` |
| Test Suite | ✅ Ready | `tests/agent-integration.test.js` |

---

## 🧪 TESTING ENDPOINTS

### Test 1: Medicine Extraction
```bash
curl -X POST http://localhost:5000/api/v1/medicines/extract-from-message \
  -H "Content-Type: application/json" \
  -d '{
    "message": "I need paracetamol",
    "userId": "test-user",
    "sessionId": "test-session",
    "extractedEntities": {
      "medicines": ["Paracetamol"]
    }
  }'
```

### Test 2: Fulfillment (requires order ID)
```bash
curl -X POST http://localhost:5000/api/v1/warehouse/fulfillment \
  -H "Content-Type: application/json" \
  -d '{
    "orderId": "YOUR_ORDER_ID",
    "paymentId": "razorpay-payment-id",
    "triggerFulfillment": true
  }'
```

### Test 3: Order Status
```bash
curl http://localhost:5000/api/v1/orders/YOUR_ORDER_ID/status
```

---

## 🆘 TROUBLESHOOTING

**Q: "Medicines not found"**
- A: Populate medicines first: `npm run seed`

**Q: "MongoDB connection error"**
- A: Run setup: `node src/scripts/mongodb-setup.js`

**Q: "Authorization failed"**
- A: Include valid JWT token in header

**Q: "Inventory deduction failed"**
- A: Check order contains valid medicineIds with stock

---

## 📚 FULL DOCUMENTATION

- **Main Guide:** `MD/AGENT_INTEGRATION_GUIDE.md`
- **Implementation Details:** `MD/BACKEND_IMPLEMENTATION_SUMMARY.md`
- **Agent Workflow:** `MD/agent_1.json`
- **API Docs:** `3.API_DOCUMENTATION.md`

---

## 🎮 QUICK REFERENCE

```javascript
// Import ChatSession in your controller
const ChatSession = require('../models/ChatSession');

// Find or create session
const session = await ChatSession.findOrCreate(
  'session-123',
  userId,
  { language: 'en', isVoice: true }
);

// Add message
await session.addMessage('user', 'I need paracetamol');

// Update context
await session.updateContext({
  intent: 'order_medicine',
  medicines: ['Paracetamol']
});

// Mark cart stage
await session.setCartStage('MEDICINES_SELECTED');
```

---

## 🚀 DEPLOYMENT STEPS

```bash
# 1. Configure production environment
cp .env.example .env.production
# Edit .env.production with real credentials

# 2. Setup MongoDB on production
node src/scripts/mongodb-setup.js --env production

# 3. Start server
NODE_ENV=production npm start

# 4. Test endpoints (optional)
node src/tests/agent-integration.test.js
```

---

## 📞 SUPPORT

**Backend Endpoints Status:** ✅ ALL READY

**Integration Checklist:**
- ✅ Medicine extraction
- ✅ Inventory management
- ✅ Order status tracking
- ✅ Chat session storage
- ✅ Fulfillment workflow
- ✅ Environmental configuration

**What's Next:**
1. Configure n8n webhook URLs
2. Set up WhatsApp messaging
3. Deploy agent workflow
4. Start accepting voice orders

---

**Everything is ready! You can now activate your voice ordering agent.** 🎉
