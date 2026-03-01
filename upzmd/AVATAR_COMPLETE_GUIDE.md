# 🧑‍⚕️ AI Avatar — User Guide & Automation Reference

> How the AI Avatar works for **users**, what automations power it, how they connect to the `/chat` page, and how to implement each automation.

---

## Table of Contents

1. [What Is the AI Avatar?](#1-what-is-the-ai-avatar)
2. [How Users Access It](#2-how-users-access-it)
3. [User Interaction Flow](#3-user-interaction-flow)
4. [All Automations (A-to-Z)](#4-all-automations-a-to-z)
5. [Automation 1 — Add to Cart](#5-automation-1--add-to-cart)
6. [Automation 2 — Cancel Cart](#6-automation-2--cancel-cart)
7. [Automation 3 — Checkout Navigation](#7-automation-3--checkout-navigation)
8. [Automation 4 — Place COD Order](#8-automation-4--place-cod-order)
9. [Automation 5 — Razorpay Payment](#9-automation-5--razorpay-payment)
10. [Automation 6 — WhatsApp Invoice](#10-automation-6--whatsapp-invoice)
11. [Automation 7 — Email Invoice](#11-automation-7--email-invoice)
12. [Automation 8 — Pharmacist Acceptance Email](#12-automation-8--pharmacist-acceptance-email)
13. [Automation 9 — Inventory Deduction](#13-automation-9--inventory-deduction)
14. [Automation 10 — Expired Medicine Cleanup](#14-automation-10--expired-medicine-cleanup)
15. [Automation 11 — Auto-Approve Toggle](#15-automation-11--auto-approve-toggle)
16. [/chat Page — Full Feature Map](#16-chat-page--full-feature-map)
17. [How /chat Automations Are Implemented](#17-how-chat-automations-are-implemented)
18. [Voice Features for Users](#18-voice-features-for-users)
19. [Prescription Upload & Analysis](#19-prescription-upload--analysis)
20. [Safety Checks (What Users See)](#20-safety-checks-what-users-see)
21. [How Avatar & /chat Stay Synchronized](#21-how-avatar--chat-stay-synchronized)
22. [Complete User Journey Map](#22-complete-user-journey-map)

---

## 1. What Is the AI Avatar?

The AI Avatar is a **3D animated pharmacy assistant** named **"Dr. Med_Liv"** (also called MediBot). It appears as a full-screen 3D character that:

- **Listens** to your voice commands via microphone
- **Speaks** back with synthesized voice (lip-synced to a 3D face)
- **Shows emotions** — smiles, concern, excitement, thinking
- **Triggers all ordering automations** — identical to what the /chat page does
- **Displays live medicine data** pulled from the database in real-time

The avatar is an **alternative interface** to the /chat page. Both do the same thing — the avatar uses voice + 3D visuals, the /chat page uses text + step-by-step UI.

---

## 2. How Users Access It

### From the Home Page
When a user clicks **"Order Now"** on any medicine, a modal appears with two choices:

| Option | What It Opens |
|--------|---------------|
| 💬 **Chat Bot** | Navigates to `/chat` — text-based assistant |
| 🧑‍⚕️ **AI Avatar** | Opens `http://localhost:5174` — 3D voice assistant |

### From the Chatbot Widget
The floating chat bubble (bottom-right corner on every page) mentions the AI Avatar option. If a user asks about voice ordering, it suggests the avatar.

### Direct URL
Users can go directly to `http://localhost:5174` to access the avatar.

---

## 3. User Interaction Flow

### Step-by-Step User Experience

```
1. USER OPENS AVATAR → Sees 3D character ("Dr. Med_Liv") with input area
   
2. USER GREETS → "Hi" / "Hello" / clicks Send
   ← Avatar responds with voice: "Welcome to MediMart! How can I help you?"
   ← Shows 3 options:
      1. Order Medicine
      2. Platform Related Issue
      3. Any Other Question

3. USER SAYS "Order Medicine"
   ← Avatar: "Which medicine do you need?"
   ← Shows featured medicines: Augentropfen, Aveeno, Bepanthen
   ← Or user can say/type any medicine name → live search

4. USER PICKS A MEDICINE → e.g., "I need Bepanthen"
   ← Avatar searches live inventory (MongoDB)
   ← If found: "How many units of Bepanthen?"
   ← If not found: "Sorry, I couldn't find that. Try another name."

5. USER SAYS QUANTITY → "2"
   ← [AUTOMATION 1: Add to Cart] — checks stock, adds to cart
   ← Avatar: "Bepanthen x2 added to cart! Add another medicine?"

6. USER SAYS "No" → proceed to checkout
   ← Avatar: "Your cart is ready! Proceed to Checkout or Cancel?"

7. USER SAYS "Checkout"
   ← [AUTOMATION 3: Checkout Navigation]
   ← Avatar collects: Address, City, State, PIN, Phone

8. USER PROVIDES ADDRESS
   ← Avatar: "How would you like to pay?"
   ← Options: Cash on Delivery / Razorpay

9. USER PICKS PAYMENT METHOD
   ← Avatar: "Choose delivery speed"
   ← Standard (Free) / Express (₹50) / Same Day (₹100)

10. USER PICKS DELIVERY
    ← If Razorpay: [AUTOMATION 5] → opens payment popup
    ← If COD: [AUTOMATION 4] → places order directly

11. ORDER PLACED
    ← [AUTOMATION 6: WhatsApp Invoice] — sends to user's phone
    ← [AUTOMATION 7: Email Invoice] — sends to user's email
    ← [AUTOMATION 9: Inventory Deduction] — updates stock
    ← Avatar: "Order placed! You'll receive your invoice shortly."

12. POST-ORDER OPTIONS
    ← View All Orders → /orders
    ← Continue Shopping → home page
    ← Track This Order → /orders/{orderId}
    ← View Invoice → opens invoice

13. LATER: Pharmacist accepts
    ← [AUTOMATION 8: Acceptance Email] — user gets notified
```

---

## 4. All Automations (A-to-Z)

These 11 automations power **both** the Avatar and the /chat page. They are triggered identically regardless of whether the user is using voice (avatar) or text (chat).

| # | Automation | Trigger | What It Does |
|---|-----------|---------|--------------|
| 1 | Add to Cart | User confirms medicine + quantity | Checks live stock in MongoDB, adds item to user's cart |
| 2 | Cancel Cart | User says "cancel" | Clears all items from user's cart in database |
| 3 | Checkout Navigation | User says "proceed to checkout" | Navigates to /checkout, activates checkout flow |
| 4 | Place COD Order | Address + COD + delivery confirmed | Creates order in DB with COD payment status |
| 5 | Razorpay Payment | Address + Razorpay selected | Opens Razorpay popup, processes online payment |
| 6 | WhatsApp Invoice | Order placed successfully | Sends invoice via WhatsApp to registered mobile |
| 7 | Email Invoice | Order placed successfully | Sends invoice via email to registered address |
| 8 | Pharmacist Acceptance Email | Pharmacist accepts order | Sends "order accepted" email to customer |
| 9 | Inventory Deduction | Order placed successfully | Deducts quantities, flags low/out-of-stock |
| 10 | Expired Medicine Cleanup | Daily scheduler (automatic) | Removes expired meds, sends pharmacist summary |
| 11 | Auto-Approve Toggle | Pharmacist toggles setting | Auto-accepts all incoming orders instantly |

---

## 5. Automation 1 — Add to Cart

### What the User Sees
After saying/typing a medicine name and quantity, the avatar/chat confirms: "Bepanthen x2 added to your cart!"

### What Happens Behind the Scenes

```
User says: "I need 2 Bepanthen"
  │
  ├── 1. Avatar/Chat sends to backend: POST /api/v1/order-automation/stock/check
  │      Body: { medicineId, quantity: 2 }
  │
  ├── 2. Backend queries MongoDB:
  │      Medicine.findOne({ _id: medicineId, stockQuantity: { $gte: 2 } })
  │
  ├── 3. If in stock:
  │      → Add to Cart collection in MongoDB
  │      → Cart.findOne({ userId }) → cart.items.push({ medicineId, quantity, price })
  │      → cart.save()
  │      → Return success to avatar/chat
  │
  └── 4. If out of stock:
         → Return: "Sorry, insufficient stock. Choose another medicine?"
```

### Implementation Files
| File | What It Does |
|------|--------------|
| `src/services/orderAutomationService.js` → `checkStock()` | Checks MongoDB inventory |
| `src/services/orderAutomationService.js` → `searchMedicines()` | Finds medicine by name |
| `medisync-frontend/src/services/orderAutomation.service.js` | Frontend API calls |
| `medisync-frontend/src/components/chat/ChatOrderFlow.jsx` → `QuantitySelector` | UI for quantity |
| `ai-avatar/ai-avatar-backend/index.js` → `/medicines/search` | Avatar medicine search |

### How to Implement
```javascript
// Backend: src/services/orderAutomationService.js
async checkStock(medicineId, quantity) {
  const medicine = await Medicine.findById(medicineId);
  if (!medicine || medicine.stockQuantity < quantity) {
    return { available: false, currentStock: medicine?.stockQuantity || 0 };
  }
  return { available: true, medicine };
}

// Frontend: Call from ChatOrderFlow or Avatar
const result = await orderAutomationService.checkStock(medicineId, qty);
if (result.available) {
  // Add to cart UI, proceed to next step
}
```

---

## 6. Automation 2 — Cancel Cart

### What the User Sees
User says "Cancel" → Avatar/Chat: "Your order has been cancelled. Cart cleared."

### What Happens
```
POST /api/v1/order-automation/cart/clear
  → Cart.findOneAndUpdate({ userId }, { $set: { items: [] } })
  → Return confirmation
```

### How to Implement
```javascript
// In orderAutomationService.js
async clearCart(userId) {
  await Cart.findOneAndUpdate({ userId }, { $set: { items: [] } });
  return { success: true, message: 'Cart cleared' };
}
```

---

## 7. Automation 3 — Checkout Navigation

### What the User Sees
Avatar/Chat: "Taking you to secure checkout now." → Page navigates to /checkout with cart items loaded.

### Implementation
- **Chat page:** `useOrderFlow()` hook transitions state from `CART_REVIEW` → `ADDRESS`
- **Avatar:** Backend response triggers frontend navigation
- **Widget:** Redirects to `/chat` page with checkout intent

---

## 8. Automation 4 — Place COD Order

### What the User Sees
After confirming address + COD + delivery speed → "Your Cash on Delivery order has been placed!"

### What Happens
```
POST /api/v1/order-automation/order/create
Body: {
  items: [{ medicineId, quantity, price }],
  shippingAddress: { street, city, state, pincode, phone },
  paymentMethod: "cod",
  deliveryOption: "standard" | "express" | "same_day"
}

Backend:
  1. Validates each item's stock → Medicine.findById + stockQuantity check
  2. Calculates pricing:
     - subtotal = Σ(price × quantity)
     - gst = subtotal × 0.12 (12%)
     - deliveryFee = 0 (standard) | 50 (express) | 100 (same_day)
     - total = subtotal + gst + deliveryFee
  3. Creates Order document in MongoDB
  4. Triggers Automation 6, 7, 9 (async, fire-and-forget)
```

### Implementation File
`src/services/orderAutomationService.js` → `createAutomatedOrder()`

---

## 9. Automation 5 — Razorpay Payment

### What the User Sees
Razorpay payment popup opens → User completes payment → "Payment successful! Order placed."

### Implementation
```javascript
// Frontend: ChatOrderFlow.jsx → handlePlaceOrder()
if (paymentMethod === 'razorpay') {
  const order = await orderAutomationService.createOrder({ ...orderData, paymentMethod: 'razorpay' });
  
  const options = {
    key: 'rzp_test_SK3yNBLIFAKi90',
    amount: order.total * 100,  // Razorpay uses paise
    currency: 'INR',
    name: 'MediMart',
    order_id: order.razorpayOrderId,
    handler: async (response) => {
      await orderAutomationService.confirmPayment({
        razorpay_order_id: response.razorpay_order_id,
        razorpay_payment_id: response.razorpay_payment_id,
        razorpay_signature: response.razorpay_signature,
      });
      // Triggers Automation 6, 7, 9
    }
  };
  const rzp = new window.Razorpay(options);
  rzp.open();
}
```

### Confirmation Endpoint
`POST /api/v1/order-automation/order/confirm-payment`

---

## 10. Automation 6 — WhatsApp Invoice

### What Happens After Order Placement
```
orderAutomationService.createAutomatedOrder()
  └── async: sendOrderInvoiceWhatsApp(order, user)
      → Twilio WhatsApp API / Meta Business API
      → Sends invoice message with "Chat on WhatsApp" button
      → To user's registered phone number
```

### Implementation
```javascript
// src/services/orderAutomationService.js
async sendOrderInvoiceWhatsApp(order, user) {
  const client = twilio(TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN);
  await client.messages.create({
    from: `whatsapp:${TWILIO_WHATSAPP_NUMBER}`,
    to: `whatsapp:${user.phone}`,
    body: `Your MediMart order #${order._id} invoice:\n${formatInvoice(order)}`,
  });
}
```

### Environment Variables Needed
```env
TWILIO_ACCOUNT_SID=[REDACTED_SECRET]
TWILIO_AUTH_TOKEN=d5e03300161f5593964055be001b83db
TWILIO_WHATSAPP_NUMBER=whatsapp:+14155238886
```

---

## 11. Automation 7 — Email Invoice

### What Happens
```
orderAutomationService.createAutomatedOrder()
  └── async: sendOrderConfirmationEmail(order, user)
      → nodemailer SMTP → Gmail
      → Sends HTML email with full invoice
```

### Implementation
```javascript
// src/services/orderAutomationService.js
async sendOrderConfirmationEmail(order, user) {
  const transporter = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 587,
    auth: { user: EMAIL_USER, pass: EMAIL_PASSWORD }
  });
  
  await transporter.sendMail({
    from: EMAIL_FROM,
    to: user.email,
    subject: `MediMart Order #${order._id} — Confirmation`,
    html: buildInvoiceHTML(order),
  });
}
```

### Environment Variables Needed
```env
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=anujsayankar@gmail.com
EMAIL_PASSWORD=pmjwdxxayjhnxnxp
EMAIL_FROM=anujsayankar@gmail.com
```

---

## 12. Automation 8 — Pharmacist Acceptance Email

### When It Triggers
- **Manual:** Pharmacist clicks "Accept" on `/pharmacist/orders/pending`
- **Auto:** When Auto-Approve toggle is ON (Automation 11)

### What Happens
```
PUT /api/v1/order-automation/order/:orderId/accept
  → Order.findByIdAndUpdate(orderId, { status: 'accepted' })
  → sendOrderAcceptanceEmail(order, user)
    → Email: "Your order #12345 has been accepted and is being prepared for delivery."
```

### Implementation File
`src/services/orderAutomationService.js` → `sendOrderAcceptanceEmail()`

---

## 13. Automation 9 — Inventory Deduction

### What Happens After Every Order
```
For each item in order:
  Medicine.findByIdAndUpdate(item.medicineId, {
    $inc: { stockQuantity: -item.quantity }
  })

After deduction, check:
  if (medicine.stockQuantity < 10) → flag as "Low Stock"
  if (medicine.stockQuantity === 0) → flag as "Out of Stock"
  
Update /pharmacist/inventory page in real-time
```

### Implementation
```javascript
// Inside createAutomatedOrder()
for (const item of orderItems) {
  await Medicine.findByIdAndUpdate(item.medicineId, {
    $inc: { stockQuantity: -item.quantity }
  });
  
  const updated = await Medicine.findById(item.medicineId);
  if (updated.stockQuantity === 0) {
    updated.stockStatus = 'Out of Stock';
  } else if (updated.stockQuantity < 10) {
    updated.stockStatus = 'Low Stock';
  }
  await updated.save();
}
```

---

## 14. Automation 10 — Expired Medicine Cleanup

### Runs Automatically — Daily via Python Scheduler

```
Python scheduler (Agents/service.py) → runs daily at midnight:
  1. Scan MongoDB: Medicine.find({ expiryDate: { $lte: today } })
  2. Move expired medicines to "Expired" section
  3. Flag medicines with qty < 10 as "Low Stock"
  4. Flag medicines with qty === 0 as "Out of Stock"
  5. Send summary email to pharmacist
```

### Implementation
```python
# Agents/agents/inventory_agent.py
async def cleanup_expired():
    expired = db.medicines.find({"expiry_date": {"$lte": datetime.now()}})
    for med in expired:
        db.medicines.update_one(
            {"_id": med["_id"]},
            {"$set": {"stockStatus": "Expired", "isActive": False}}
        )
    # Send summary email
    send_pharmacist_summary(expired_list, low_stock_list, out_of_stock_list)
```

---

## 15. Automation 11 — Auto-Approve Toggle

### What It Is
A toggle switch on `/pharmacist/orders/pending` page that when turned ON:
- Every new incoming order is **automatically accepted** instantly
- No manual pharmacist review needed
- Automation 8 (acceptance email) fires immediately

### How It Works
```
Toggle state saved in database → Settings collection or Pharmacist profile

When new order arrives:
  if (autoApproveEnabled) {
    order.status = 'accepted';
    await order.save();
    sendOrderAcceptanceEmail(order, user); // Automation 8
  } else {
    order.status = 'pending'; // Wait for manual review
  }
```

---

## 16. /chat Page — Full Feature Map

The `/chat` page at `http://localhost:5173/chat` provides the **text-based version** of everything the avatar does.

### What Users See on /chat

| Area | What's There |
|------|-------------|
| **Left Sidebar** | Chat session history — load/delete past conversations |
| **Center Panel** | Messages, AI responses, order flow steps, voice input, image upload |
| **Right Panel** | Order progress tracker, cart summary, safety check results |
| **Bottom Input** | Text input + Send + Mic button + File upload |

### /chat Features

| Feature | How It Works |
|---------|-------------|
| **Text Chat** | Type message → SSE streaming response from Ollama (Mistral) |
| **Voice Input** | Click mic → browser Speech Recognition → transcript sent as text |
| **Prescription Upload** | Upload image → Google Gemini API extracts medicines → auto-fill cart |
| **Order Flow** | 10-step guided wizard (greeting → medicine → qty → cart → address → delivery → payment → summary → place → post-order) |
| **Medicine Search** | Live search against MongoDB inventory |
| **Safety Checks** | AI analyzes drug interactions, dosage, contraindications |
| **Session History** | All chats saved locally, can be resumed |
| **Streaming Responses** | Real-time token-by-token display via SSE |

### /chat Automations

Every automation listed in Section 4 is triggered from the /chat page through these components:

| Component | File | Automations It Triggers |
|-----------|------|------------------------|
| `GreetingOptions` | `ChatOrderFlow.jsx` | Routes to order flow or platform help |
| `MedicineSelectOptions` | `ChatOrderFlow.jsx` | Medicine search (featured + search API) |
| `MedicineSearchResults` | `ChatOrderFlow.jsx` | Live medicine search against DB |
| `QuantitySelector` | `ChatOrderFlow.jsx` | **Automation 1** (Add to Cart) |
| `CartReview` | `ChatOrderFlow.jsx` | **Automation 2** (Cancel) or proceed |
| `AddressForm` | `ChatOrderFlow.jsx` | Collects shipping address |
| `DeliveryOptionSelector` | `ChatOrderFlow.jsx` | Standard/Express/Same Day selection |
| `PaymentMethodSelector` | `ChatOrderFlow.jsx` | **Automation 4** (COD) or **Automation 5** (Razorpay) |
| `OrderSummary` | `ChatOrderFlow.jsx` | Shows pricing breakdown, triggers order placement |
| `PostOrderActions` | `ChatOrderFlow.jsx` | Navigation buttons after order |

---

## 17. How /chat Automations Are Implemented

### The Order Flow State Machine

The `/chat` page uses a **state machine** (`useOrderFlow()` hook) to guide users through ordering:

```
State transitions:
GREETING → MEDICINE_SELECT → QUANTITY → CART_REVIEW
  → ADDRESS → DELIVERY → PAYMENT → SUMMARY → POST_ORDER
```

### API Calls at Each Step

| Step | API Call | Endpoint |
|------|---------|----------|
| Medicine Search | `orderAutomationService.searchMedicines(query)` | `GET /api/v1/order-automation/medicines/search?q=` |
| Featured Medicines | `orderAutomationService.getFeaturedMedicines()` | `GET /api/v1/order-automation/medicines/featured` |
| Stock Check | `orderAutomationService.checkStock(id, qty)` | `POST /api/v1/order-automation/stock/check` |
| Place Order | `orderAutomationService.createOrder(data)` | `POST /api/v1/order-automation/order/create` |
| Confirm Payment | `orderAutomationService.confirmPayment(data)` | `POST /api/v1/order-automation/order/confirm-payment` |

### AI Chat (Non-Order Messages)

When users ask questions instead of ordering:

```
User types "Do you have paracetamol?"
  → chatService.streamMessage({ sessionId, message })
  → POST /api/v1/chat/stream (SSE)
  → Backend:
      1. Saves message to ChatSession (MongoDB)
      2. Injects RAG context (live inventory, user history)
      3. groqService.streamMessage() → Ollama (Mistral)
      4. Streams tokens back via SSE
  → Frontend displays tokens one by one
```

### Medicine Extraction from Chat

When users mention medicines in conversation:

```
User: "I need paracetamol and ibuprofen"
  → medicineExtractionAgent.extractFromText(message)
  → LLM extracts: [{name: "Paracetamol", quantity: 1}, {name: "Ibuprofen", quantity: 1}]
  → Validated against MongoDB Medicine collection (fuzzy match)
  → Results shown in MessageTypeRenderer (medicine_extraction type)
  → User can Proceed / Modify / Cancel
```

### Safety Check Flow

```
After medicines are extracted:
  → safetyAgent.checkOrderSafety(medicines, userProfile)
  → LLM checks: drug interactions, dosage, contraindications, allergies
  → Returns: { safetyScore: 85, risk: "low", concerns: [...] }
  → If score >= 60: AUTO_APPROVE → order proceeds
  → If score < 60: PENDING_PHARMACIST → needs manual review
  → If score < 20: REJECTED → order blocked with explanation
```

---

## 18. Voice Features for Users

### On /chat Page
- **Mic button** in input area → uses browser Web Speech API
- Click to start → speak → transcript appears → auto-send
- No server needed for transcription — happens in browser

### On Avatar
- **Mic button** in UI → uses `react-speech-recognition` library
- Continuous listening with language selection (English, Hindi, Marathi)
- Transcript auto-sent after 2 seconds of silence
- Avatar responds with synthesized voice + lip-synced animation

### Voice Output (Avatar Only)
- **Piper TTS** (local, free) → English voice, WAV, lip-synced
- **ElevenLabs** (cloud, premium) → multilingual, MP3, oscillation-based mouth movement
- Audio plays through browser, avatar mouth moves in sync

---

## 19. Prescription Upload & Analysis

### How Users Upload
1. On `/chat` page: click image upload → select prescription photo
2. File uploaded to server → stored in `uploads/prescriptions/`
3. Optionally uploaded to Cloudinary for cloud storage

### Analysis Pipeline (Google Gemini)
```
Prescription image uploaded
  → POST /api/v1/prescriptions/:id/analyze
  → Backend:
      1. Gets image (local file or Cloudinary URL)
      2. Sends to Google Gemini API for text extraction
      3. LLM extracts structured medicine data
      4. Validates medicines against MongoDB inventory
      5. Auto-fills user's cart with matched medicines
      6. Returns: medicines found, added to cart, not found
```

### What Users See After Analysis
- List of extracted medicines with confidence scores
- "Added to cart" confirmation for matched medicines
- "Not found" list for medicines not in inventory
- Option to modify or proceed to checkout

---

## 20. Safety Checks (What Users See)

### Displayed in Chat as `safety_result` Message Type

| Result | What User Sees | What Happens |
|--------|----------------|-------------|
| **AUTO_APPROVE** (score ≥ 60) | ✅ "Your order is safe to proceed" | Order continues normally |
| **PENDING_PHARMACIST** (score 20-59) | ⚠️ "Your order needs pharmacist review" | Order queued for manual review |
| **REJECTED** (score < 20) | ❌ "Safety concern detected" + details | Order blocked with explanation |

### What Gets Checked
- Drug-drug interactions between ordered medicines
- Contraindications based on user's medical history
- Dosage warnings for unusual quantities
- Duplicate medicine detection
- Age-related concerns
- Prescription requirement verification

---

## 21. How Avatar & /chat Stay Synchronized

| Feature | Avatar (port 5174) | /chat (port 5173) |
|---------|-------------------|-------------------|
| Input | Voice + text | Text + voice (browser) |
| Output | 3D character speaks | Text messages stream |
| Medicine Search | Same MongoDB, same API | Same MongoDB, same API |
| Cart | Same Cart collection | Same Cart collection |
| Orders | Same Order collection | Same Order collection |
| Sessions | Separate (avatar-side) | ChatSession (MongoDB) |
| Automations | All 11 triggered identically | All 11 triggered identically |

**Key principle:** Both interfaces share the same backend APIs and MongoDB collections. A medicine added to cart via avatar is visible in the /chat page and vice versa.

---

## 22. Complete User Journey Map

```
┌─────────────────────────────────────────────────────────────────┐
│                    USER STARTS HERE                              │
│                                                                  │
│  Home Page → "Order Now" button → OrderMethodModal               │
│      ├── "Chat Bot" → /chat page (text-based)                   │
│      └── "AI Avatar" → localhost:5174 (voice + 3D)              │
└─────────────┬───────────────────────────────────────┬───────────┘
              │                                       │
    ┌─────────▼─────────┐              ┌──────────────▼──────────┐
    │   /CHAT PAGE       │              │   AI AVATAR             │
    │                    │              │                         │
    │ 1. Type/speak      │              │ 1. Speak/type           │
    │ 2. AI responds     │              │ 2. Avatar speaks        │
    │    (streaming)     │              │    (lip-synced)         │
    │ 3. Order flow UI   │              │ 3. Voice-guided         │
    │    (10 steps)      │              │    ordering             │
    │ 4. Upload Rx       │              │ 4. Live medicine        │
    │ 5. Safety check    │              │    data display         │
    └─────────┬──────────┘              └──────────────┬──────────┘
              │                                        │
              │     SAME BACKEND APIs                  │
              │     SAME MONGODB                       │
              │     SAME AUTOMATIONS                   │
              └────────────────┬───────────────────────┘
                               │
    ┌──────────────────────────▼────────────────────────────┐
    │              BACKEND AUTOMATIONS                      │
    │                                                       │
    │  [1] Add to Cart ─── stock check → cart update        │
    │  [2] Cancel Cart ─── clear cart items                 │
    │  [3] Checkout Nav ── navigate to checkout             │
    │  [4] COD Order ───── create order (cod)               │
    │  [5] Razorpay ────── open payment → confirm           │
    │  [6] WhatsApp ────── send invoice to phone            │
    │  [7] Email ──────── send invoice to email             │
    │  [8] Acceptance ──── pharmacist accept → email        │
    │  [9] Inventory ───── deduct stock → flag alerts       │
    │  [10] Expired ────── daily cleanup → pharmacist       │
    │  [11] Auto-Approve ─ toggle → instant accept          │
    └──────────────────────────────────────────────────────┘
                               │
    ┌──────────────────────────▼────────────────────────────┐
    │              POST-ORDER FOR USER                      │
    │                                                       │
    │  • WhatsApp invoice received on phone                 │
    │  • Email invoice received in inbox                    │
    │  • View orders at /orders                             │
    │  • Track specific order at /orders/:id                │
    │  • Pharmacist reviews & accepts                       │
    │  • Acceptance email sent                              │
    │  • Medicine delivered                                 │
    └──────────────────────────────────────────────────────┘
```

---

## Quick Implementation Checklist

To get all automations working from both Avatar and /chat:

| # | Automation | Backend File | Frontend File | Status |
|---|-----------|-------------|--------------|--------|
| 1 | Add to Cart | `src/services/orderAutomationService.js` | `ChatOrderFlow.jsx` | ✅ Implemented |
| 2 | Cancel Cart | `src/services/orderAutomationService.js` | `ChatOrderFlow.jsx` | ✅ Implemented |
| 3 | Checkout Nav | Frontend routing | `ChatOrderFlow.jsx` | ✅ Implemented |
| 4 | COD Order | `src/services/orderAutomationService.js` | `ChatOrderFlow.jsx` | ✅ Implemented |
| 5 | Razorpay | `src/services/orderAutomationService.js` | `ChatOrderFlow.jsx` | ✅ Implemented |
| 6 | WhatsApp Invoice | `src/services/orderAutomationService.js` | Auto-triggered | ✅ Implemented |
| 7 | Email Invoice | `src/services/orderAutomationService.js` | Auto-triggered | ✅ Implemented |
| 8 | Acceptance Email | `src/services/orderAutomationService.js` | Auto-triggered | ✅ Implemented |
| 9 | Inventory Deduction | `src/services/orderAutomationService.js` | Auto-triggered | ✅ Implemented |
| 10 | Expired Cleanup | `Agents/agents/inventory_agent.py` | N/A (scheduler) | ✅ Implemented |
| 11 | Auto-Approve | `src/services/orderAutomationService.js` | Pharmacist toggle | ✅ Implemented |

---

*Last updated: February 28, 2026*
