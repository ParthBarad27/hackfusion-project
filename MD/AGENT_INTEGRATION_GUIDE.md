# 🎯 Agent Integration Guide - Voice Order Agent (Agent 1)

## Overview
This guide provides all endpoints, MongoDB queries, credentials, and setup instructions to integrate your voice ordering agent into the pharmacy system.

---

## 📋 PART 1: BACKEND ENDPOINTS REQUIRED

### **Endpoint 1: Medicine Extraction API**
**Location:** `src/controllers/medicineController.js`
**Route:** `POST /api/v1/medicines/extract`
**Called by:** Agent Node 013
**Purpose:** Extract medicine names from user's voice message and match with database

```javascript
// Request Body
{
  "message": "I need paracetamol and cough syrup",
  "userId": "user-123",
  "sessionId": "session-456",
  "extractedEntities": {
    "medicines": ["paracetamol", "cough syrup"],
    "quantity": null,
    "deliveryType": null
  },
  "messageHistory": [ /* last 5 messages */ ]
}

// Response
{
  "success": true,
  "medicines": [
    {
      "id": "med-001",
      "name": "Paracetamol 500mg",
      "displayName": "Paracetamol",
      "category": "Pain Relief",
      "price": 45,
      "quantity": 1,
      "dosage": "500mg",
      "timing": "as needed",
      "prescriptionRequired": false
    },
    {
      "id": "med-002",
      "name": "Cough Syrup",
      "displayName": "Cough Syrup",
      "category": "Cough & Cold",
      "price": 120,
      "quantity": 1,
      "dosage": "10ml",
      "timing": "3 times daily",
      "prescriptionRequired": false
    }
  ]
}
```

### **Endpoint 2: Warehouse Fulfillment API**
**Location:** `src/controllers/warehouseController.js`
**Route:** `POST /api/v1/warehouse/fulfillment`
**Called by:** Agent Node 051 (after payment confirmed)
**Purpose:** Trigger order packing, inventory deduction, and fulfillment

```javascript
// Request Body
{
  "orderId": "order-123",
  "paymentId": "razorpay-payment-id",
  "triggerFulfillment": true
}

// Response
{
  "success": true,
  "message": "Fulfillment triggered",
  "warehousingData": {
    "orderId": "order-123",
    "status": "PACKING",
    "inventoryUpdated": true,
    "estimatedDispatchTime": "2025-02-28T10:30:00Z"
  }
}
```

### **Endpoint 3: Order Status Check API** (for future use)
**Location:** `src/controllers/orderController.js`
**Route:** `GET /api/v1/orders/:orderId/status`
**Called by:** Agent may call for status queries
**Purpose:** Check order status from voice command

```javascript
// Response
{
  "success": true,
  "order": {
    "orderId": "ORD-20260228-5432",
    "status": "PACKED",
    "items": [
      { "name": "Paracetamol 500mg", "qty": 1 }
    ],
    "estimatedDelivery": "2025-03-02"
  }
}
```

---

## 🗄️ PART 2: MONGODB COLLECTIONS & QUERIES

### **Collection 1: orders**
**Schema:**
```javascript
db.orders.insertOne({
  userId: ObjectId("user-id"),
  sessionId: "session-id",
  orderNumber: "ORD-20260228-5432",
  razorpayOrderId: "order_MWJ2QzloENPqGw",
  
  // Cart Items
  medicines: [
    {
      medicineId: ObjectId("med-id"),
      name: "Paracetamol 500mg",
      category: "Pain Relief",
      price: 45,
      quantity: 1,
      dosage: "500mg",
      timing: "as needed",
      prescriptionRequired: false
    }
  ],
  
  // Pricing
  pricing: {
    subtotal: 45,
    gst: 5.4,
    deliveryCharge: 0,
    total: 50.4
  },
  
  // Delivery
  selectedDelivery: {
    id: "standard",
    label: "Standard Delivery",
    price: 0,
    days: "3-5 days"
  },
  
  // Payment
  paymentMethod: {
    id: "upi",
    label: "UPI",
    gatewayCode: "upi"
  },
  paymentId: "pay_MWJ2QzloENPqGw",
  
  // Family/User Info
  familyMemberName: null,
  forSelf: true,
  
  // Status
  orderStatus: "PAID",
  
  // Prescription
  prescriptionData: {
    doctorName: "Dr. Rajesh Kumar",
    registrationNo: "MH-12345",
    patientName: "John Doe",
    medicines: [
      {
        name: "Paracetamol",
        dosage: "500mg",
        frequency: "twice daily",
        duration: "5 days"
      }
    ]
  },
  
  // Timestamps
  createdAt: ISODate("2025-02-28T08:00:00Z"),
  paidAt: ISODate("2025-02-28T08:15:00Z"),
  deliveredAt: null
})

// Indexes
db.orders.createIndex({ userId: 1, createdAt: -1 })
db.orders.createIndex({ orderNumber: 1 }, { unique: true })
db.orders.createIndex({ razorpayOrderId: 1 })
db.orders.createIndex({ sessionId: 1 })
db.orders.createIndex({ orderStatus: 1 })
```

### **Collection 2: chatsessions**
**Schema:**
```javascript
db.chatsessions.insertOne({
  sessionId: "session-id",
  userId: ObjectId("user-id"),
  phone: "+919876543210",
  isVoice: true,
  language: "en",
  
  messageHistory: [
    {
      role: "user",
      content: "I need paracetamol",
      timestamp: ISODate("2025-02-28T08:00:00Z"),
      messageType: "voice"
    },
    {
      role: "assistant",
      content: "I found paracetamol 500mg...",
      timestamp: ISODate("2025-02-28T08:01:00Z"),
      messageType: "voice",
      audioUrl: "https://audio.url/...mp3"
    }
  ],
  
  lastMessage: {
    content: "Your order has been created",
    timestamp: ISODate("2025-02-28T08:15:00Z")
  },
  
  context: {
    intent: "order_medicine",
    confidence: 0.92,
    cartStage: "PAYMENT_METHOD_SELECTED",
    medicines: ["Paracetamol"],
    totalAmount: 50.4
  },
  
  createdAt: ISODate("2025-02-28T08:00:00Z"),
  updatedAt: ISODate("2025-02-28T08:15:00Z"),
  expiresAt: ISODate("2025-03-07T08:00:00Z") // TTL: 7 days
})

// Indexes
db.chatsessions.createIndex({ sessionId: 1 }, { unique: true })
db.chatsessions.createIndex({ userId: 1 })
db.chatsessions.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 })
```

### **Collection 3: medicines** (already exists, but ensure these fields)
**Schema to verify:**
```javascript
db.medicines.findOne({ _id: ObjectId("med-id") })
// Must have:
{
  _id: ObjectId(...),
  name: "Paracetamol 500mg",
  displayName: "Paracetamol",
  category: "Pain Relief",
  price: 45,
  stock: 100,
  dosage: "500mg",
  frequency: "as needed",
  prescriptionRequired: false,
  description: "Pain reliever and fever reducer",
  sideEffects: [],
  contraindications: []
}
```

### **MongoDB Queries in Agent:**

**Query 1: Find Session (Node 005)**
```javascript
// In Code Node: Load Session Context
db.chatsessions.findOne({ sessionId: "{{ sessionId }}" })
```

**Query 2: Save Order (Node 036)**
```javascript
db.orders.insertOne({
  userId: ObjectId("{{ userId }}"),
  sessionId: "{{ sessionId }}",
  orderNumber: "{{ orderNumber }}",
  // ... rest of order data
})
```

**Query 3: Update Order After Payment (Node 050)**
```javascript
db.orders.updateOne(
  { razorpayOrderId: "{{ razorpayOrderId }}" },
  {
    $set: {
      orderStatus: "PAID",
      paymentId: "{{ paymentId }}",
      paidAt: new Date()
    }
  }
)
```

**Query 4: Log Chat Turn (Node 046)**
```javascript
db.chatsessions.updateOne(
  { sessionId: "{{ sessionId }}" },
  {
    $push: {
      messageHistory: {
        role: "{{ role }}",
        content: "{{ message }}",
        timestamp: new Date()
      }
    },
    $set: { updatedAt: new Date() }
  },
  { upsert: true }
)
```

---

## 🔐 PART 3: CREDENTIALS & ENVIRONMENT VARIABLES

### **Add to .env file:**
```dotenv
# ========================================
# N8N AGENT CREDENTIALS
# ========================================

# Groq AI API (for LLM nodes)
GROQ_API_KEY=[REDACTED_SECRET]
GROQ_API_BASE_URL=https://api.groq.com/openai/v1

# ElevenLabs (for Voice/TTS)
ELEVENLABS_API_KEY=sk_9b710f6e018bd437937f3bf412b438bde06e48494996ddd6
ELEVENLABS_MODEL=eleven_multilingual_v2

# Razorpay Payment Gateway
RAZORPAY_KEY_ID=rzp_test_SK3yNBLIFAKi90
RAZORPAY_KEY_SECRET=wnZx024SnDbWCcGUyEXp8VX5
RAZORPAY_WEBHOOK_SECRET=your-webhook-secret-from-dashboard

# WhatsApp Integration
WHATSAPP_PHONE_NUMBER_ID=100000000000000
WHATSAPP_ACCESS_TOKEN=your-access-token-from-meta-business

# MongoDB
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/pharmacy_management

# Backend API (for n8n to call)
BACKEND_API_URL=http://localhost:5000
BACKEND_API_KEY=your-secret-key
```

### **Add to n8n Credentials:**
1. **Groq API Key** → Create credential in n8n
2. **ElevenLabs API Key** → Create credential in n8n
3. **Razorpay** → HTTP Basic Auth (Key ID : Secret)
4. **WhatsApp** → HTTP Header Auth (Bearer token)
5. **MongoDB** → Connection string

---

## 🚀 PART 4: SETUP STEPS

### **Step 1: Create Backend Endpoints**
1. Create `src/controllers/medicineController.js` method:
```javascript
exports.extractMedicinesFromMessage = async (req, res) => {
  const { message, userId, sessionId, extractedEntities } = req.body;
  
  // Use extracted entities to find medicines in DB
  const medicines = await Medicine.find({
    $or: extractedEntities.medicines.map(name => ({
      name: { $regex: name, $options: 'i' }
    }))
  });
  
  return successResponse(res, { medicines }, 'Medicines found');
};
```

2. Create `src/controllers/warehouseController.js` method:
```javascript
exports.triggerFulfillment = async (req, res) => {
  const { orderId, paymentId, triggerFulfillment } = req.body;
  
  if (!triggerFulfillment) return errorResponse(res, 'Invalid request', 400);
  
  // Update order status to PACKING
  await Order.findByIdAndUpdate(orderId, { orderStatus: 'PACKING' });
  
  // Deduct inventory
  const order = await Order.findById(orderId);
  for (const item of order.medicines) {
    await Medicine.findByIdAndUpdate(
      item.medicineId,
      { $inc: { stock: -item.quantity } }
    );
  }
  
  return successResponse(res, { warehousingData: { ... } }, 'Fulfillment triggered');
};
```

### **Step 2: Create Routes**
```javascript
// src/routes/medicineRoutes.js
router.post('/extract', extractMedicinesFromMessage);

// src/routes/warehouseRoutes.js
router.post('/fulfillment', triggerFulfillment);
```

### **Step 3: Set up MongoDB Collections**
```bash
# Run in MongoDB shell or Atlas UI
use pharmacy_management

# Create orders collection
db.createCollection("orders")
db.orders.createIndex({ userId: 1, createdAt: -1 })
db.orders.createIndex({ orderNumber: 1 }, { unique: true })

# Create chatsessions collection
db.createCollection("chatsessions")
db.chatsessions.createIndex({ sessionId: 1 }, { unique: true })
db.chatsessions.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 })
```

### **Step 4: Configure n8n Workflow**
1. Replace hardcoded URLs with environment variables
2. Set credentials in n8n UI
3. Configure webhooks:
   - **Voice Order Webhook:** `http://your-n8n-instance/webhook/voice-order`
   - **Razorpay Webhook:** Add to Razorpay Dashboard → Webhooks

### **Step 5: Test Flow**
1. Call voice order webhook with test data
2. Verify agent processes voice/text input
3. Check MongoDB collections for order/chat entries
4. Test payment webhook from Razorpay
5. Verify fulfillment trigger

---

## 📊 PART 5: WHAT YOU PROVIDED vs WHAT'S MISSING

### ✅ **Already in Your Workflow:**
- Groq LLM for intent classification & NLP
- ElevenLabs for speech-to-text & text-to-speech
- Razorpay payment integration
- WhatsApp messaging
- MongoDB node for saving orders
- Language detection (English, Hindi, Marathi)
- Conversation context management
- Session tracking

### ❌ **Still Needed:**
- [ ] Medicine extraction endpoint (incomplete)
- [ ] Warehouse fulfillment endpoint
- [ ] Order status query endpoint
- [ ] Chat session MongoDB implementation
- [ ] Environment variable validation
- [ ] Error handling & logging
- [ ] Rate limiting & security
- [ ] Prescription validation logic
- [ ] Family member lookup

---

## 📞 SUPPORT

**Issues?**
1. Check n8n logs: Executions → Find failed run → View logs
2. Check backend logs: Terminal output when npm run dev
3. Verify MongoDB connection: Test in Atlas UI
4. Test endpoints independently with Postman
5. Check .env variables are loaded: `console.log(process.env.GROQ_API_KEY)`

---

**Created:** February 28, 2026  
**Agent Type:** Voice-to-Voice Ordering System  
**Status:** Ready for Implementation
