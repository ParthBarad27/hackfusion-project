# 🎤 Where to Start the Voice Agent on MediSync

Your voice ordering agent is already integrated into the website! Here are all the ways users can access it:

---

## 🚀 3 Ways to Access the Voice Agent

### **1️⃣ FLOATING CHAT WIDGET (Easiest)**

**Location:** Bottom-right corner of every page

**How to use:**
- Look for the **blue chat bubble icon** (💬) in the bottom-right corner
- Click it to open the chat widget
- Click the **🎤 Microphone button** to start voice input
- Speak your medicine order: *"I need paracetamol and cough syrup"*
- The agent will extract medicines, show prices, and guide you through checkout

**Features in Widget:**
- ✅ Voice input (Microphone button)
- ✅ Text input 
- ✅ File upload for prescriptions
- ✅ Full conversation history
- ✅ Works on all pages

---

### **2️⃣ FULL CHAT PAGE**

**Location:** Navigation menu → **Chat** link

**URL:** `http://localhost:5173/chat`

**How to use:**
1. Click the **Chat** link in the top navigation bar
2. You'll see a full-screen chat interface
3. Left panel shows chat history
4. Click **"+ New Chat"** to start fresh
5. Click the **🎤 button next to the message input** to use voice
6. Or type your order message

**Features on Full Chat Page:**
- ✅ Voice input with real-time transcription
- ✅ Medicine extraction with prices
- ✅ Interactive medicine selection
- ✅ Prescription upload
- ✅ Drug interaction checking
- ✅ Order review and checkout
- ✅ Full conversation history

---

### **3️⃣ HOMEPAGE "ORDER NOW" BUTTON**

**Location:** Homepage hero section → **"Order Now"** button

**How to use:**
1. Go to the homepage
2. Click the prominent **"Order Now"** green button
3. This takes you directly to the Chat Page
4. Start your voice order immediately

---

## 📱 Voice Agent Flow

```
Click 🎤 Microphone
    ↓
Speak your order: "I need paracetamol" 
    ↓
Agent extracts medicines automatically
    ↓
Shows prices, stock, side effects, etc.
    ↓
Asks about quantity & delivery
    ↓
Confirms prescription requirement
    ↓
Processes payment via Razorpay
    ↓
Sends invoice via WhatsApp
    ↓
Order Complete ✅
```

---

## 🎯 Example Voice Commands

Try saying these to the agent:

### Basic Orders
- *"I need paracetamol"*
- *"Give me cough syrup and throat lozenges"*
- *"I want antibiotics for infection"*

### With Details
- *"I need paracetamol 500mg, 2 tablets"*
- *"Get me aspirin, 3 strips for headaches"*

### With Delivery Preference
- *"I need medicines urgently, emergency delivery"*
- *"Standard delivery is fine, no rush"*

### With Multiple Items
- *"I need paracetamol, cough syrup, and vitamin C"*

### Check Orders
- *"What's the status of my order?"*
- *"When will my medicine arrive?"*

---

## 🔑 Key Features During Voice Order

### 1. **Medicine Extraction**
- Agent finds the exact medicines from your spoken request
- Shows prices, dosage, availability
- Suggests alternatives if needed

### 2. **Prescription Check**
- If medicine requires prescription, agent will ask
- You can upload prescription via camera
- Prescription OCR reads it automatically

### 3. **Safety Check**
- Agent checks drug interactions
- Validates dosage safety
- Alerts if there are concerns

### 4. **Payment**
- Shows total with GST
- Opens Razorpay payment gateway
- Supports UPI, cards, wallets

### 5. **Invoice**
- After payment, invoice sent to WhatsApp
- Shows estimated delivery time
- Provides tracking number

---

## 📞 Chat Widget vs Full Chat Page

| Feature | Widget | Full Page |
|---------|--------|-----------|
| Voice Input | ✅ Yes | ✅ Yes |
| Text Input | ✅ Yes | ✅ Yes |
| Prescription Upload | ✅ Yes | ✅ Yes |
| Medicine Details | ✅ Brief | ✅ Detailed |
| Chat History | ✅ Yes | ✅ Full with Sessions |
| Screen Size | 📱 Small | 🖥️ Full |
| Best for | Quick orders | Extended chats |

**Recommendation:** 
- Use **Widget** for quick voice orders
- Use **Full Chat Page** for detailed consultations

---

## ⚙️ Technical Details

### Chat Widget Component
- **File:** `medisync-frontend/src/components/layout/ChatbotWidget.jsx`
- **Included on:** All pages via `MainLayout`
- **Speech Recognition:** Uses browser's Web Speech API
- **Auto-triggers on:** `/chat` route

### Chat Page Component
- **File:** `medisync-frontend/src/pages/user/ChatPage.jsx`
- **Route:** `/chat`
- **Features:** Full conversation history, session management, medicine extraction

### Backend Endpoints Called
```
POST /api/v1/medicines/extract-from-message
    ↓ Extracts medicines
    
POST /api/v1/medicines/check-interactions
    ↓ Checks drug interactions

POST /api/v1/orders (via agent)
    ↓ Creates order

POST /api/v1/warehouse/fulfillment
    ↓ Triggers packing

POST /orders/:id/send-invoice-whatsapp
    ↓ Sends invoice
```

---

## 🎤 How Voice Input Works

### Browser Speech Recognition
1. **Activates** when you click 🎤 button
2. **Listens** to your voice
3. **Converts** speech to text automatically
4. **Sends** to agent for processing
5. **Displays** transcript in chat

### Supported Languages
- English (en-US)
- Can be extended to Hindi, Marathi, Gujarati

### Best Practices
- Speak clearly
- Take a breath between medicines
- Say quantity if needed
- Mention delivery type if urgent

---

## 🚀 Getting Started

### Step 1: Open Website
```
http://localhost:5173
```

### Step 2: Choose Your Method
- **Quick order?** → Click chat widget in corner
- **Need help?** → Click "Chat" in navigation
- **Direct?** → Click "Order Now" button

### Step 3: Click Microphone
- Look for **🎤** icon
- Click and speak
- Wait for agent response

### Step 4: Complete Order
- Select quantities
- Upload prescription if needed
- Confirm delivery method
- Process payment
- Get invoice on WhatsApp

---

## 🆘 Troubleshooting

**Q: Microphone button not working?**
- A: Ensure microphone permissions are enabled in browser
- Try Chrome, Firefox, or Edge (best support)

**Q: Agent not recognizing medicines?**
- A: Speak slowly and clearly
- Use common medicine names
- Try: "paracetamol" instead of "acetaminophen"

**Q: Want to scroll earlier messages?**
- A: Use full Chat Page instead of widget
- Widget has limited space

**Q: Payment issues?**
- A: Check Razorpay credentials in backend
- Ensure UPI/card is linked to Razorpay test account

---

## 💡 Pro Tips

1. **Test First:** Open widget, click mic, say "hello"
2. **Order Multiple:** List 2-3 medicines at once
3. **Be Specific:** Say dosage if you know it
4. **Use Urgency:** Say "emergency" or "standard" for delivery
5. **Check History:** Full page shows all past orders
6. **Save Prescriptions:** Upload once, reuse for refills

---

## 📊 Current Status

✅ **Voice Input** - Working (Web Speech API)
✅ **Medicine Extraction** - Working (AI backend)
✅ **Prescription Upload** - Working (OCR)
✅ **Payment Processing** - Working (Razorpay)
✅ **WhatsApp Invoice** - Working (n8n integration)
✅ **Order Tracking** - Working (Status API)

**Everything is live and ready to use!** 🎉

---

## 🎯 Features Powered by Agent

Behind the scenes, your voice order triggers:

1. **Groq LLM** - Understands your natural language
2. **ElevenLabs** - Converts voice to text
3. **MongoDB** - Stores conversation history
4. **Razorpay** - Processes payment
5. **Google Cloud OCR** - Reads prescription images
6. **WhatsApp Meta API** - Sends invoice
7. **n8n Workflow** - Orchestrates entire flow

**Everything integrated and automated!** ✨

---

## 📞 Support

**Having issues with voice agent?**
1. Check browser console for errors (F12)
2. Verify microphone permission
3. Try different browser
4. Clear cache and reload
5. Check backend is running: `npm start`

---

**Start ordering by voice now!** 🎤 Just click the chat button in the corner.
