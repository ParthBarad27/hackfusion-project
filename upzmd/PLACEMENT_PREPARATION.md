# 🎓 Placement Preparation — MediSync (KlugMed) Project

> A complete reference for interviews, resume bullets, and technical discussions about this project.

---

## 📌 Project Overview

| Field | Detail |
|---|---|
| **Project Name** | MediSync / KlugMed |
| **Type** | Full-Stack AI-Powered Pharmacy Management System |
| **Stack** | MERN + Python AI Services + 3D Avatar |
| **Architecture** | Microservices (7 independent servers) |
| **Database** | MongoDB Atlas (cloud) |
| **AI/LLM** | Ollama (Mistral 7B), Groq (LLaMA 3.1), Google Gemini |
| **Live Status** | Fully functional with seeded data |

### One-Line Description (for resume)
> *"Built a full-stack AI-powered pharmacy management platform using the MERN stack with voice-driven automation, offline LLM inference, prescription OCR, real-time inventory management, and a 3D avatar chatbot — serving Admin, Pharmacist, and Patient roles."*

---

## 🏗️ System Architecture

```
┌─────────────────────────────────────────────────────────┐
│                    CLIENT LAYER                          │
│  Main Frontend (React/Vite :5173)                        │
│  Avatar Frontend (React/Vite :5174)                      │
└────────────────────┬────────────────────────────────────┘
                     │ HTTP / WebSocket
┌────────────────────▼────────────────────────────────────┐
│                   BACKEND LAYER                          │
│  Main API Server (Node.js/Express :5000)                 │
│  Avatar Bot Server (Node.js :3001)                       │
└──────┬──────────────┬──────────────┬──────────────┬──────┘
       │              │              │              │
┌──────▼───┐   ┌──────▼───┐  ┌──────▼───┐  ┌──────▼───┐
│ MongoDB  │   │  Ollama  │  │ Piper TTS│  │ Whisper  │
│  Atlas   │   │  :11434  │  │  :5002   │  │  :5003   │
│(Cloud DB)│   │(Local LLM│  │(Local TTS│  │(Local STT│
└──────────┘   └──────────┘  └──────────┘  └──────────┘
       │
┌──────▼───────────────────────────────────────────────────┐
│              PYTHON AUTOMATION LAYER                      │
│  Email Agents | WhatsApp Bots | Scheduling Workers        │
└──────────────────────────────────────────────────────────┘
```

### Running Services Summary

| Service | Port | Technology | Purpose |
|---|---|---|---|
| Main Backend API | 5000 | Node.js + Express | Core REST API |
| Ollama LLM | 11434 | Ollama (Mistral 7B) | Local AI inference |
| Ollama Proxy | 5001 | Node.js | API key auth layer |
| Piper TTS | 5002 | Python + Flask | Offline text-to-speech |
| Whisper STT | 5003 | Python + Flask | Offline speech-to-text |
| Avatar Bot | 3001 | Node.js | 3D avatar backend |
| Main Frontend | 5173 | React + Vite | User interface |
| Avatar Frontend | 5174 | React + Vite | 3D avatar UI |

---

## 🛠️ Tech Stack (Full Detail)

### Backend
| Technology | Version | Usage |
|---|---|---|
| Node.js | LTS | Runtime |
| Express.js | 4.x | REST API framework |
| MongoDB | Atlas (cloud) | Primary database |
| Mongoose | 8.x | ODM |
| JWT | 9.x | Auth (access 30m + refresh 7d) |
| bcryptjs | 2.x | Password hashing |
| Winston | 3.x | Structured logging |
| node-cron | 3.x | Scheduled jobs |
| Multer | 1.x | File uploads |
| PDFKit | 0.14 | Invoice PDF generation |
| QRCode | 1.5 | QR code generation |
| Razorpay | 2.x | Payment gateway |
| Stripe | 20.x | Alternative payment |
| Nodemailer | 8.x | Email delivery |
| Twilio | 5.x | WhatsApp / SMS |
| Cloudinary | 2.x | Image storage |
| Redis | 4.x | Session / rate limit cache |
| Swagger | 6.x | API documentation |
| Helmet | 8.x | Security headers |
| express-rate-limit | 7.x | DDoS protection |

### Frontend
| Technology | Version | Usage |
|---|---|---|
| React | 19 | UI framework |
| Vite | 7.x | Build tool |
| Tailwind CSS | 4.x | Styling |
| Zustand | 5.x | Global state management |
| TanStack Query | 5.x | Server state + caching |
| React Router | 7.x | Client-side routing |
| React Hook Form | 7.x | Form management |
| Zod | 4.x | Schema validation |
| Recharts | 3.x | Analytics charts |
| i18next | 25.x | Internationalization (EN/HI/DE) |
| Lucide React | 0.5x | Icon library |
| Axios | 1.x | HTTP client |

### AI & Machine Learning
| Technology | Purpose |
|---|---|
| Ollama (Mistral 7B) | Local LLM for voice chat, fully offline |
| Groq API (LLaMA 3.1-8B) | Cloud LLM fallback, ultra-fast |
| Google Gemini Vision | Prescription OCR + image understanding |
| Google Gemini 2.0 Flash | Text extraction from prescriptions |
| ElevenLabs | Cloud TTS (multilingual voice) |
| Piper TTS | Offline TTS server (en_US-lessac-medium) |
| Faster-Whisper | Offline STT (base model, CPU/int8) |
| LangFuse | LLM monitoring + tracing |

### Python Automation Stack
| Library | Purpose |
|---|---|
| Flask | HTTP server for TTS/STT services |
| faster-whisper | Speech recognition |
| Requests | HTTP client for API calls |
| Node-cron / APScheduler | Scheduled automation |

---

## 🗄️ Database Schema

### Collections & Models

#### `users`
```
_id, name, email, password(hashed), role(user/pharmacist/admin),
phone, age, gender, address, licenseNumber(pharmacist),
yearsOfExperience, refreshToken, isActive, createdAt
```

#### `medicines`
```
_id, name, genericName, manufacturer, category, price, stock,
minStockLevel, description, dosageForm, strength, sideEffects,
requiresPrescription, barcode, imageUrl, expiryDate, createdAt
```

#### `orders`
```
_id, userId, items[{medicineId, name, quantity, price}],
totalAmount, status(pending/approved/rejected/delivered),
prescriptionId, deliveryAddress, deliveryType, paymentStatus,
pharmacistId, notes, createdAt
```

#### `prescriptions`
```
_id, userId, imageUrl, extractedData{patient, medicines, diagnosis},
status(pending/verified/rejected), pharmacistId, notes, createdAt
```

#### `payments`
```
_id, orderId, userId, amount, currency, method(razorpay/cod),
razorpayOrderId, razorpayPaymentId, status, invoiceId, createdAt
```

#### `carts`
```
_id, userId, items[{medicineId, name, quantity, price}],
totalAmount, updatedAt
```

#### `chatsessions`
```
_id, userId, sessionId, messages[{role, content, timestamp}],
language, title, createdAt, updatedAt
```

#### `inventorylogs`
```
_id, medicineId, medicineName, previousStock, newStock,
changeAmount, reason, performedBy, createdAt
```

#### Other: `notifications`, `feedbacks`, `refillnotifications`, `configs`

---

## 🔐 Authentication & Authorization

- **Strategy:** JWT (stateless) + HTTP-only cookies
- **Access Token:** 30 minutes lifespan
- **Refresh Token:** 7 days lifespan, stored in MongoDB
- **Password:** bcrypt (10 rounds)
- **Role-Based Access Control (RBAC):**
  - `user` — Patient routes only
  - `pharmacist` — Pharmacist routes + inventory
  - `admin` — Full system access

```
POST /api/v1/auth/login        → { accessToken, refreshToken }
POST /api/v1/auth/refresh      → New access token
POST /api/v1/auth/logout       → Invalidate refresh token
POST /api/v1/auth/signup       → Register new user
POST /api/v1/auth/forgot-password → Send OTP via email
POST /api/v1/auth/verify-otp   → Verify OTP
POST /api/v1/auth/reset-password  → Set new password
```

---

## 🌐 API Routes (20+ Modules)

| Route Module | Prefix | Key Endpoints |
|---|---|---|
| Auth | `/api/v1/auth` | login, signup, refresh, forgot-password, OTP |
| Users | `/api/v1/users` | profile, update, delete |
| Medicines | `/api/v1/medicines` | CRUD, search, barcode |
| Orders | `/api/v1/orders` | create, status, history |
| Cart | `/api/v1/cart` | add, remove, update, clear |
| Prescriptions | `/api/v1/prescriptions` | upload, OCR extract, verify |
| Payments | `/api/v1/payments` | Razorpay create, verify webhook |
| Invoices | `/api/v1/invoices` | generate PDF, QR code, WhatsApp send |
| Pharmacist | `/api/v1/pharmacist` | pending orders, inventory adjust |
| Admin | `/api/v1/admin` | analytics, user management |
| Chat | `/api/v1/chat` | AI conversation, session history |
| Voice | `/api/v1/voice` | TTS synthesize, STT transcribe |
| Notifications | `/api/v1/notifications` | create, read, delete |
| Refills | `/api/v1/refills` | request, approve |
| Feedback | `/api/v1/feedback` | submit, retrieve |
| Warehouse | `/api/v1/warehouse` | bulk inventory ops |
| Email | `/api/v1/email` | send via n8n |
| Webhooks | `/api/v1/webhooks` | Razorpay, WhatsApp |
| Health | `/api/v1/health` | system health check |
| Observability | `/api/v1/observability` | metrics, logs |
| Endpoints | `/api/v1/endpoints` | route explorer, runbook |

---

## 🤖 AI Features (Key Technical Highlights)

### 1. Voice-Driven Pharmacy Automation
- User speaks → **Faster-Whisper** transcribes (offline STT on port 5003)
- Text processed by **Ollama/Mistral 7B** (offline LLM on port 11434)
- Response spoken back via **Piper TTS** (offline on port 5002)
- Fully works with zero internet — 100% offline AI pipeline

### 2. Conversation AI Agents (`src/services/`)
- **`conversationAgent.js`** — Main NLP loop, intent detection, order flow management
- **`medicineExtractionAgent.js`** — Extracts medicine names/dosage from free text + prescriptions
- **`safetyAgent.js`** — Filters unsafe/inappropriate queries
- **`orderAutomationService.js`** — Automates order creation from voice/chat
- **`ollamaTTSService.js`** — Routes between local Piper TTS and ElevenLabs cloud

### 3. Prescription OCR Pipeline
```
Image Upload → Multer → Base64 → Google Gemini Vision API
→ Structured JSON { patient, medicines[], diagnosis }
→ Save to MongoDB → Present to User for Confirmation
→ Auto-populate Cart → Checkout Flow
```

### 4. 3D Avatar Chatbot
- **Backend:** Node.js on port 3001
- **Frontend:** Separate React app on port 5174
- Integrates with same Ollama LLM backend
- Voice input → LLM → TTS → lip-sync avatar response

### 5. LangFuse AI Monitoring
- Every LLM call traced with input/output/latency
- Used to monitor prompt quality and hallucination rates

---

## 📱 Frontend Pages & Routes

### Public Routes
| Page | Route |
|---|---|
| Login | `/login` |
| Signup | `/signup` |
| Forgot Password | `/forgot-password` |
| Reset Password | `/reset-password` |
| Verify OTP | `/verify-otp` |
| Endpoints Explorer | `/endpoints` |

### User/Patient Routes
| Page | Route | Description |
|---|---|---|
| Dashboard | `/` | Overview, quick stats |
| Medicines | `/medicines` | Browse 52 medicines |
| Medicine Detail | `/medicines/:id` | Details, add to cart |
| Barcode Scanner | `/barcode-scanner` | Scan product barcode |
| Cart | `/cart` | View and manage cart |
| Checkout | `/checkout` | Place order |
| Orders | `/orders` | Order history |
| Order Detail | `/orders/:id` | Track specific order |
| Payment | `/payments/:orderId` | Pay via Razorpay/COD |
| Invoice | `/invoice/:orderId` | View/download PDF invoice |
| Prescriptions | `/prescriptions` | Upload, view, track |
| Refills | `/refills` | Request medicine refills |
| Chat | `/chat` | AI voice + text assistant |
| Profile | `/profile` | Account management |
| Notifications | `/notifications` | Alerts & updates |
| Feedback | `/feedback` | Submit reviews |

### Pharmacist Routes
| Page | Route | Description |
|---|---|---|
| Dashboard | `/pharmacist` | Stats, pending count |
| Pending Orders | `/pharmacist/orders/pending` | Approve/reject orders |
| Order History | `/pharmacist/orders/history` | Past orders |
| Prescriptions | `/pharmacist/prescriptions` | Verify prescriptions |
| Inventory | `/pharmacist/inventory` | Stock management |
| Low Stock | `/pharmacist/inventory/low-stock` | Alert threshold items |
| Pharmacist Chat | `/pharmacist/chat` | Voice-driven task automation |
| Notifications | `/pharmacist/notifications` | Role-specific alerts |

### Admin Routes
| Page | Route | Description |
|---|---|---|
| Dashboard | `/admin` | System-wide analytics |
| Users | `/admin/users` | Manage all users |
| Pharmacists | `/admin/pharmacists` | Pharmacist management |
| Medicines | `/admin/medicines` | Medicine catalog CRUD |
| Orders | `/admin/orders` | All orders oversight |
| Analytics | `/admin/analytics` | Charts, revenue, trends |
| Config | `/admin/config` | System configuration |
| Observability | `/admin/observability` | Performance metrics |
| Health | `/admin/health` | Service health status |
| Data | `/admin/data` | Database management |

---

## 💳 Payment Gateway Integration

### Razorpay Flow
```
1. POST /api/v1/payments/create-order  → Razorpay order ID
2. Frontend → Razorpay checkout modal
3. User pays → Razorpay sends webhook
4. POST /api/v1/webhooks/razorpay → Verify signature → Update DB
5. Invoice generated → PDF + QR Code created
6. WhatsApp message sent to customer with invoice link
```

### COD Flow
```
1. Select COD at checkout
2. Order status = "pending" (no payment)
3. Pharmacist approves → status = "confirmed"
4. Deliver → status = "delivered"
```

---

## 📄 Invoice & QR Code System

- PDF invoice generated with **PDFKit**
- **QR Code** generated with `qrcode` library
- QR code embeds:
  - Medicine names, dosage, frequency
  - Day-wise medicine schedule from prescription
  - Order ID for tracking
- Invoice sent via **WhatsApp** (Twilio) with clickable link
- Stored in `/uploads/invoices/`
- Backed up to **Cloudinary**

---

## 📦 State Management (Frontend)

### Zustand Stores
- `authStore` — user info, tokens, role
- `cartStore` — cart items, totals
- `chatStore` — active session, messages
- `notificationStore` — unread count, list

### TanStack Query
- All server data fetched and cached
- Automatic refetching on window focus
- Mutation callbacks for optimistic updates

---

## 🔔 Notification System

| Channel | Trigger | Library |
|---|---|---|
| WhatsApp | Order placed, invoice ready, low stock | Twilio |
| Email | OTP, order status, weekly report | Nodemailer (Gmail SMTP) |
| In-App | Order updates, prescription status | MongoDB + polling |
| n8n Webhook | Email automation workflows | n8n (port 5678) |

---

## 🌍 Internationalization (i18n)

- **Languages:** English, Hindi, German
- Framework: `i18next` + `react-i18next`
- Translation files: `medisync-frontend/src/locales/`
- Language switcher in navbar
- Voice assistant also supports Hindi and Marathi via Whisper
- Persists user language preference

---

## 🧪 Testing

```bash
# Backend unit tests (Jest + Supertest)
npm test

# Coverage report
npm run test:coverage

# Database seeding & testing
npm run seed
npm run seed:test
```

- **Test Accounts:**
  - Patient: `user@test.com` / `password123`
  - Pharmacist: `pharmacist@test.com` / `password123`
  - Admin: `admin@test.com` / `password123`
- **Seed Data:** 65 users, 52 medicines, 228 orders, 228 payments

---

## 🐍 Python Automation Services

### Piper TTS Server (`automation/piper_server.py`)
- Flask server on port **5002**
- Runs `piper.exe` locally — no internet needed
- Endpoints: `POST /synthesize`, `GET /voices`, `GET /health`
- Default voice: `en_US-lessac-medium`

### Faster-Whisper STT Server (`automation/whisper_server.py`)
- Flask server on port **5003**
- Runs `faster-whisper` CPU inference (int8 quantized)
- Endpoints: `POST /asr` (file upload), `POST /asr/json` (base64), `GET /health`
- Default model: `base` (~145 MB)

### Agent Workflows (`automation/agents/`, `Agents/`)
- Email automation agents
- WhatsApp message agents
- Inventory alert scheduler
- Prescription processing pipeline
- Python `run_all.py` starts all services

---

## 🔒 Security Measures

| Measure | Implementation |
|---|---|
| Password Hashing | bcrypt (10 salt rounds) |
| JWT Security | Short-lived access tokens + refresh rotation |
| HTTP Headers | Helmet.js (XSS, CSRF, CORS headers) |
| Rate Limiting | `express-rate-limit` + Redis backend |
| Input Validation | `express-validator` on all routes |
| File Upload Safety | MIME type validation, size limits (5MB) |
| Environment Variables | All secrets in `.env`, never in code |
| HTTPS Ready | Nginx + Let's Encrypt (production) |

---

## 📊 Database Stats (Seeded)

| Collection | Records | Description |
|---|---|---|
| users | 65 | Patients, pharmacists, admins |
| medicines | 52 | Full catalog with stock |
| orders | 228 | Historical order data |
| payments | 228 | Payment records |
| prescriptions | varied | OCR-processed docs |

---

## 🚀 How to Run the Full System

```bash
# 1. Install backend dependencies
npm install

# 2. Install frontend dependencies
cd medisync-frontend && npm install && cd ..

# 3. Activate Python virtual environment
.venv\Scripts\activate   # Windows

# 4. Start all services (PowerShell)
.\start-all.ps1

# OR start individually:
# Piper TTS
python automation/piper_server.py

# Whisper STT
python automation/whisper_server.py

# Main Backend
npm run dev

# Frontend
cd medisync-frontend && npm run dev
```

---

## 🌐 Deployment

| Component | Platform |
|---|---|
| Frontend | Vercel (`medisync-frontend/vercel.json`) |
| Database | MongoDB Atlas (cloud cluster) |
| Images | Cloudinary |
| LLM (prod) | Groq API (cloud) or self-hosted Ollama |
| TTS (prod) | ElevenLabs API |
| STT (prod) | Whisper API (OpenAI) |

---

## 💡 Key Interview Talking Points

### "Tell me about your project"
> "I built MediSync, a full-stack AI-powered pharmacy management system. It uses the MERN stack for the core application, with multiple AI services for voice interaction. Patients can order medicines by voice, upload prescriptions for OCR extraction, and track orders. Pharmacists manage inventory through a voice chatbot. The system runs a local Mistral 7B LLM via Ollama, Piper TTS for text-to-speech, and Faster-Whisper for speech recognition — all completely offline. It integrates Razorpay for payments, generates QR-coded PDF invoices, and sends WhatsApp notifications."

### Technical Challenges Solved
1. **Offline AI Pipeline** — Chained Whisper STT → Ollama LLM → Piper TTS without any cloud dependency
2. **Multi-role RBAC** — Single JWT auth system serving 3 completely different UX flows
3. **Prescription OCR** — Gemini Vision API extracts unstructured handwritten prescription data into structured JSON and auto-populates cart
4. **Concurrent Services** — Orchestrating 7 independent servers with health checks and graceful startup
5. **Real-time Inventory** — Inventory log system tracks every stock change with reason codes for audit trail

### Design Patterns Used
- **Service Layer Pattern** — All business logic in `src/services/`, not in routes
- **Agent Pattern** — Autonomous AI agents for conversation, safety, extraction
- **Repository Pattern** — Mongoose models abstract DB operations
- **Middleware Chain** — Auth → Rate limit → Validation → Handler
- **Proxy Pattern** — Ollama proxy adds API key auth layer to local LLM

### Scalability Considerations
- Redis for rate limiting (scales horizontally)
- MongoDB Atlas auto-scales storage
- Stateless JWT (no session affinity needed)
- Microservices architecture (each AI service scales independently)
- TanStack Query client-side caching reduces server load

---

## 📌 Resume Bullets

```
• Built an AI-powered pharmacy management system (MERN stack) with
  offline voice interaction using Ollama (Mistral 7B), Piper TTS, and
  Faster-Whisper — zero cloud dependency for core AI pipeline.

• Implemented prescription OCR using Google Gemini Vision API that
  extracts structured medicine data from uploaded images and auto-fills
  patient carts, reducing manual data entry.

• Designed a role-based access control system (Patient / Pharmacist /
  Admin) with JWT refresh token rotation, bcrypt password hashing, and
  Helmet.js security headers.

• Integrated Razorpay payment gateway with webhook verification,
  automated PDF invoice generation (PDFKit + QR code) and WhatsApp
  delivery (Twilio) post-payment.

• Architected a multi-service system of 7 servers (Node.js × 2,
  React × 2, Python Flask × 2, Ollama × 1) with inter-service
  health checks and graceful startup orchestration.

• Built Python automation services (Flask REST servers) for offline
  TTS (Piper) and STT (faster-whisper), enabling multilingual voice
  commands in English, Hindi, and Marathi.

• Implemented LangFuse AI observability to trace every LLM request
  with latency, prompt, and response — enabling prompt optimization.

• Developed internationalization (i18next) supporting English, Hindi,
  and German with dynamic switching and persistent user preference.
```

---

## 🔗 Third-Party Services Integrated

| Service | Purpose | Free Tier |
|---|---|---|
| MongoDB Atlas | Primary database | 512MB free |
| Google Gemini | Vision OCR + LLM | Free tier |
| Groq | Fast cloud LLM fallback | Free tier |
| ElevenLabs | Multilingual TTS | Free tier |
| Razorpay | Payment processing | Test mode |
| Cloudinary | Image CDN + storage | Free tier |
| Twilio | WhatsApp + SMS | Trial |
| Vercel | Frontend hosting | Free tier |
| LangFuse | LLM monitoring | Free tier |
| Gmail SMTP | Transactional email | Free |
| Google Cloud Vision | OCR backup | Free tier |
| Redis | Cache + rate limiting | Local |

---

*Last updated: March 2026 | Project: MediSync / KlugMed (Dr.Engineer workspace)*
