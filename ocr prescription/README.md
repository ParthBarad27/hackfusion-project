# Production Integration Guide
## Prescription → Text Extraction → Auto Medicine Ordering

> **HF Space:** [parthhb/textextract](https://huggingface.co/spaces/parthhb/textextract)  
> **AI Backend:** Google Gemini Vision API  
> **Goal:** Upload prescription image → extract medicines → auto-place order

---

## Architecture Overview

```
User Uploads Image
       │
       ▼
[Your Frontend]  ──────►  [Your Backend API]
                               │
                    ┌──────────┼──────────────┐
                    ▼          ▼               ▼
             [Gemini API]  [File Storage]  [DB (prescriptions)]
                    │
                    ▼
          [Extracted Medicine JSON]
                    │
                    ▼
          [Order Service / Pharmacy API]
                    │
                    ▼
          [Order Confirmation → User]
```

---

## Step 1 — Get & Secure Your Gemini API Key

1. Go to [aistudio.google.com/app/apikey](https://aistudio.google.com/app/apikey)
2. Create a **new Google Cloud project** — do NOT enable billing for free tier
3. Copy the key (starts with `AIza…`)
4. **Never expose this key in frontend code**

### Store it securely:
```bash
# .env file (never commit this to git)
GEMINI_API_KEY=AIzaSy...yourkey...
```

Add `.env` to `.gitignore`:
```
.env
*.env
```

---

## Step 2 — Backend Setup (Node.js / Express)

### Install dependencies
```bash
npm init -y
npm install express multer axios dotenv cors uuid
npm install -D nodemon
```

### Folder structure
```
backend/
├── server.js
├── routes/
│   ├── prescription.js   # upload + extract
│   └── order.js          # auto-order logic
├── services/
│   ├── geminiService.js  # calls Gemini API
│   └── orderService.js   # places medicine order
├── uploads/              # temp image storage
├── .env
└── package.json
```

---

## Step 3 — Gemini Service (Text Extraction)

**`backend/services/geminiService.js`**
```js
const axios = require('axios');
require('dotenv').config();

const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent';

const PROMPT = `You are a medical assistant. Analyze this prescription image carefully.
Respond ONLY with valid JSON — no markdown, no extra text.
{
  "patient": { "name": "", "age": "", "gender": "", "date": "" },
  "medicines": [
    { "name": "", "dosage": "", "frequency": "", "duration": "", "quantity": "" }
  ],
  "diagnosis": "",
  "doctorNotes": ""
}
Use "N/A" for missing fields. Infer quantity from frequency x duration where possible.`;

async function extractPrescription(imageBase64, mimeType) {
  const payload = {
    contents: [{
      parts: [
        { text: PROMPT },
        { inline_data: { mime_type: mimeType, data: imageBase64 } }
      ]
    }],
    generationConfig: { temperature: 0.1, maxOutputTokens: 2048 }
  };

  const response = await axios.post(
    `${GEMINI_URL}?key=${process.env.GEMINI_API_KEY}`,
    payload,
    { headers: { 'Content-Type': 'application/json' } }
  );

  const rawText = response.data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  const clean = rawText.replace(/```json\s*/gi, '').replace(/```\s*/gi, '').trim();

  try {
    return JSON.parse(clean);
  } catch {
    throw new Error('Failed to parse Gemini response: ' + rawText);
  }
}

module.exports = { extractPrescription };
```

---

## Step 4 — Prescription Upload Route

**`backend/routes/prescription.js`**
```js
const express = require('express');
const multer  = require('multer');
const fs      = require('fs');
const path    = require('path');
const { v4: uuidv4 } = require('uuid');
const { extractPrescription } = require('../services/geminiService');

const router = express.Router();

// Multer config — store in /uploads, max 10MB
const upload = multer({
  dest: 'uploads/',
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    allowed.includes(file.mimetype) ? cb(null, true) : cb(new Error('Invalid file type'));
  }
});

// POST /api/prescription/upload
router.post('/upload', upload.single('image'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No image uploaded' });

  try {
    const imageBuffer = fs.readFileSync(req.file.path);
    const base64 = imageBuffer.toString('base64');
    const mimeType = req.file.mimetype;

    // Extract prescription data via Gemini
    const extracted = await extractPrescription(base64, mimeType);

    // Save prescription record to DB here (see Step 6)
    const prescriptionId = uuidv4();

    // Clean up temp file
    fs.unlinkSync(req.file.path);

    res.json({
      success: true,
      prescriptionId,
      data: extracted
    });

  } catch (err) {
    fs.unlinkSync(req.file.path);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
```

---

## Step 5 — Auto Order Service

**`backend/services/orderService.js`**
```js
const axios = require('axios');

/**
 * Maps extracted medicine names to your pharmacy catalog IDs.
 * In production: query your medicine database by name/fuzzy match.
 */
async function resolveMedicineIds(medicines) {
  // Replace this with your actual DB/catalog lookup
  return medicines.map(med => ({
    ...med,
    catalogId: null,      // e.g. from your DB: SELECT id FROM medicines WHERE name ILIKE $1
    available: true,      // check stock
    price: 0              // fetch from catalog
  }));
}

/**
 * Place order with pharmacy API or internal order system.
 * Replace the body/URL with your actual pharmacy API contract.
 */
async function placeOrder(patientInfo, medicines, prescriptionId) {
  const orderItems = medicines.map(m => ({
    medicineId: m.catalogId,
    name: m.name,
    dosage: m.dosage,
    quantity: m.quantity || 1,
    frequency: m.frequency,
    duration: m.duration
  }));

  // Example: POST to your internal order API
  // const response = await axios.post(process.env.ORDER_API_URL, {
  //   prescriptionId,
  //   patient: patientInfo,
  //   items: orderItems,
  //   source: 'prescription_auto'
  // }, { headers: { Authorization: `Bearer ${process.env.ORDER_API_KEY}` } });

  // For now, return a mock order confirmation
  return {
    orderId: `ORD-${Date.now()}`,
    status: 'confirmed',
    items: orderItems,
    estimatedDelivery: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString()
  };
}

module.exports = { resolveMedicineIds, placeOrder };
```

---

## Step 6 — Order Route

**`backend/routes/order.js`**
```js
const express = require('express');
const { resolveMedicineIds, placeOrder } = require('../services/orderService');

const router = express.Router();

// POST /api/order/place
router.post('/place', async (req, res) => {
  const { prescriptionId, patient, medicines } = req.body;

  if (!medicines || medicines.length === 0) {
    return res.status(400).json({ error: 'No medicines provided' });
  }

  try {
    // 1. Match extracted names to catalog
    const resolvedMedicines = await resolveMedicineIds(medicines);

    // 2. Check all medicines are available
    const unavailable = resolvedMedicines.filter(m => !m.available);
    if (unavailable.length > 0) {
      return res.status(422).json({
        error: 'Some medicines are unavailable',
        items: unavailable.map(m => m.name)
      });
    }

    // 3. Place the order
    const order = await placeOrder(patient, resolvedMedicines, prescriptionId);

    res.json({ success: true, order });

  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
```

---

## Step 7 — Main Server

**`backend/server.js`**
```js
require('dotenv').config();
const express    = require('express');
const cors       = require('cors');
const path       = require('path');

const prescriptionRoutes = require('./routes/prescription');
const orderRoutes        = require('./routes/order');

const app = express();

app.use(cors({ origin: process.env.FRONTEND_URL || '*' }));
app.use(express.json({ limit: '15mb' }));
app.use(express.urlencoded({ extended: true }));

// Routes
app.use('/api/prescription', prescriptionRoutes);
app.use('/api/order',        orderRoutes);

// Health check
app.get('/health', (req, res) => res.json({ status: 'ok' }));

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
```

---

## Step 8 — Frontend Integration (Fetch calls)

```js
// 1. Upload + Extract
async function uploadPrescription(imageFile) {
  const formData = new FormData();
  formData.append('image', imageFile);

  const res = await fetch('/api/prescription/upload', {
    method: 'POST',
    body: formData
  });
  const result = await res.json();
  // result.data = { patient, medicines, diagnosis, doctorNotes }
  return result;
}

// 2. Place Order (after user confirms)
async function placeOrder(prescriptionId, extractedData) {
  const res = await fetch('/api/order/place', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      prescriptionId,
      patient: extractedData.patient,
      medicines: extractedData.medicines
    })
  });
  return res.json();
  // result.order = { orderId, status, items, estimatedDelivery }
}
```

---

## Step 9 — Database Schema (PostgreSQL / MySQL)

```sql
-- Prescriptions table
CREATE TABLE prescriptions (
  id            UUID PRIMARY KEY,
  patient_name  VARCHAR(255),
  patient_age   VARCHAR(20),
  patient_gender VARCHAR(20),
  prescription_date DATE,
  diagnosis     TEXT,
  doctor_notes  TEXT,
  image_url     TEXT,
  raw_json      JSONB,
  created_at    TIMESTAMP DEFAULT NOW()
);

-- Ordered medicines table
CREATE TABLE prescription_medicines (
  id              SERIAL PRIMARY KEY,
  prescription_id UUID REFERENCES prescriptions(id),
  medicine_name   VARCHAR(255),
  dosage          VARCHAR(100),
  frequency       VARCHAR(100),
  duration        VARCHAR(100),
  quantity        INTEGER,
  catalog_id      INTEGER,   -- FK to your medicine catalog
  order_id        VARCHAR(100)
);

-- Orders table
CREATE TABLE orders (
  id              SERIAL PRIMARY KEY,
  order_ref       VARCHAR(100) UNIQUE,
  prescription_id UUID REFERENCES prescriptions(id),
  status          VARCHAR(50) DEFAULT 'pending',
  total_amount    DECIMAL(10,2),
  estimated_delivery TIMESTAMP,
  created_at      TIMESTAMP DEFAULT NOW()
);
```

---

## Step 10 — Production Checklist

| Area | Action |
|---|---|
| **API Key** | Store in environment variable, never in code |
| **Rate Limiting** | Add `express-rate-limit` — max 10 req/min per IP |
| **Auth** | Protect `/api/order/place` with JWT or session auth |
| **File Storage** | Use AWS S3 / Cloudinary instead of local `/uploads` |
| **Image Validation** | Validate MIME type server-side, not just client-side |
| **HTTPS** | Always use HTTPS in production (Nginx + Let's Encrypt) |
| **Error Logging** | Use Winston or Sentry for error tracking |
| **Order Confirmation** | Send email/SMS to patient after order is placed |
| **Manual Review** | Add a pharmacist review step before auto-dispatching |
| **HIPAA / Data Privacy** | Encrypt prescription data at rest, define retention policy |

---

## Step 11 — Full Request Flow (Production)

```
1. User uploads prescription image (JPG/PNG/WEBP)
        ↓
2. Backend receives file via multer
        ↓
3. File converted to Base64, sent to Gemini 2.0 Flash API
        ↓
4. Gemini returns structured JSON:
   { patient, medicines: [{name, dosage, frequency, duration}], diagnosis }
        ↓
5. Backend saves prescription to DB, returns prescriptionId + extracted data
        ↓
6. Frontend shows extracted data — user CONFIRMS the medicine list
        ↓
7. POST /api/order/place with confirmed medicines
        ↓
8. Backend matches medicine names to internal catalog (atlas DB)
        ↓
9. if all medicines are available then it will directly add to cart with given quantity in prescription  or
    if all medicines are not available then user should get the message that the medicines are out of stock     or
    if some medicine are available and some are not available then the available medicine should get add to cart and the user will get message about the unavailable medicine that it is out of stock
        ↓
10.deleivery address procedure
        ↓
11.Choose Delivery Option
📦 Standard Delivery
3-5 business days
FREE
🚀 Express Delivery
1-2 business days
₹50
⚡ Same Day Delivery
Within 24 hours
₹100
        ↓
11.  there will be option for payment 
    a. razorpay
    b.COD
        ↓
12. Order placed via  internal order system
        ↓
13. Order confirmation returned → Email/SMS sent to user
```

---

## Environment Variables Reference

```bash
# backend/.env
GEMINI_API_KEY=AIzaSy...
PORT=5000
FRONTEND_URL=https://yourapp.com
DATABASE_URL=postgresql://user:pass@host:5432/dbname
ORDER_API_URL=https://your-pharmacy-api.com/orders
ORDER_API_KEY=your_order_api_secret
AWS_BUCKET_NAME=your-s3-bucket         # if using S3
JWT_SECRET=your_jwt_secret
```

---

## Quick Start

```bash
# Clone / navigate to your project
cd backend

# Install dependencies
npm install

# Create .env (fill in your values)
cp .env.example .env

# Run dev server
npx nodemon server.js

# Test the upload endpoint
curl -X POST http://localhost:5000/api/prescription/upload \
  -F "image=@test_prescription.jpg"
```

---

> **Important:** Always include a human pharmacist review step before automatically dispatching medicine orders. AI extraction can make errors on handwritten prescriptions. The auto-order should be a *workflow trigger*, not a fully unsupervised process.
