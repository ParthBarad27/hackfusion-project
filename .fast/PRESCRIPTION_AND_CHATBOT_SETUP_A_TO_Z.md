# PRESCRIPTION FEATURE & CHATBOT — COMPLETE A-TO-Z SETUP GUIDE

> **Project:** KlugMed / MediMart — AI-Powered Online Pharmacy  
> **Stack:** MERN (MongoDB Atlas + Express + React/Vite + Node.js)  
> **Last Updated:** February 28, 2026

---

## TABLE OF CONTENTS

| # | Section | Page |
|---|---------|------|
| **PART A** | **PRESCRIPTION FEATURE (Upload → Gemini OCR → Cart)** | |
| A1 | Architecture Overview | |
| A2 | Prerequisites & Dependencies | |
| A3 | Environment Variables | |
| A4 | Backend File Structure | |
| A5 | Prescription Model (MongoDB Schema) | |
| A6 | Upload Middleware (Multer) | |
| A7 | Cloudinary Configuration (Optional) | |
| A8 | Prescription Controller (6 Functions) | |
| A9 | User Routes | |
| A10 | Pharmacist Routes & Controller | |
| A11 | Frontend — Prescription Service | |
| A12 | Frontend — User Prescriptions Page | |
| A13 | Frontend — Pharmacist Review Page | |
| A14 | Frontend — Cart Store (Prescription Tracking) | |
| A15 | End-to-End Flow Diagrams | |
| A16 | Testing the Prescription Feature | |
| **PART B** | **CHATBOT FEATURE (/chat Page + Widget)** | |
| B1 | Architecture Overview | |
| B2 | Prerequisites & Dependencies | |
| B3 | Environment Variables | |
| B4 | Backend File Structure | |
| B5 | Chat Session Model | |
| B6 | Chat Routes (12 Endpoints) | |
| B7 | Chat Controller (658 Lines) | |
| B8 | AI Agent 1 — Conversation Agent | |
| B9 | AI Agent 2 — Medicine Extraction Agent | |
| B10 | AI Agent 3 — Safety Agent | |
| B11 | Website Context Service (RAG) | |
| B12 | Groq/Ollama LLM Service | |
| B13 | TTS Service (Voice Pipeline) | |
| B14 | Chat Session Service | |
| B15 | Frontend — Chat Service | |
| B16 | Frontend — Chat Store (Zustand) | |
| B17 | Frontend — ChatPage.jsx (Full Page) | |
| B18 | Frontend — ChatOrderFlow.jsx (10-Step Order) | |
| B19 | Frontend — ChatbotWidget.jsx (Floating Bubble) | |
| B20 | Frontend — Chat History Panel | |
| B21 | Frontend — Order Automation Service | |
| B22 | End-to-End Flow Diagrams | |
| B23 | Testing the Chatbot Feature | |
| **PART C** | **SHARED SETUP** | |
| C1 | Complete .env Template | |
| C2 | Start All Services (start-all.ps1) | |
| C3 | Quick Verification Checklist | |

---

---

# ═══════════════════════════════════════════════════════
# PART A — PRESCRIPTION FEATURE (Upload → Gemini OCR → Auto-Cart)
# ═══════════════════════════════════════════════════════

---

## A1. Architecture Overview

```
┌────────────────────────────────────────────────────────────────┐
│                    PRESCRIPTION FLOW                           │
│                                                                │
│  User (Browser)                                                │
│    │                                                           │
│    ├── 1. Upload Image (JPG/PNG/PDF, max 50MB)                 │
│    │     └── POST /api/v1/prescriptions/upload                 │
│    │         └── Multer → uploads/prescriptions/{file}         │
│    │             └── (Optional) Cloudinary upload              │
│    │                 └── MongoDB Prescription doc created       │
│    │                     └── Notification → All Pharmacists     │
│    │                                                           │
│    ├── 2. Analyze Prescription (AI OCR)                        │
│    │     └── POST /api/v1/prescriptions/:id/analyze            │
│    │         └── Read image → Base64                           │
│    │             └── Google Gemini 2.0 Flash API               │
│    │                 ├── Extract: Doctor, Medicines, Dates      │
│    │                 ├── Filter noisy names                     │
│    │                 ├── Save extractedData to MongoDB          │
│    │                 ├── Auto-fill Cart (fuzzy match)           │
│    │                 └── Return results + cart status           │
│    │                                                           │
│    └── 3. Pharmacist Validates/Rejects                         │
│          └── POST /api/v1/pharmacist/prescriptions/:id/verify  │
│              └── Notification → User                           │
│                                                                │
│  Pharmacist (Browser)                                          │
│    ├── GET /api/v1/pharmacist/prescriptions/pending             │
│    ├── POST .../verify  (validated: true)                      │
│    └── POST .../reject  (reason: "Expired")                    │
└────────────────────────────────────────────────────────────────┘
```

**Key Technologies:**
- **OCR Engine:** Google Gemini 2.0 Flash (replaced local OCR service)
- **File Storage:** Local disk (`uploads/prescriptions/`) + optional Cloudinary cloud
- **Cart Auto-Fill:** Fuzzy regex matching against Medicine collection
- **Notifications:** In-app notification system to pharmacists/users

---

## A2. Prerequisites & Dependencies

### NPM Packages (already in package.json)

```bash
npm install @google/generative-ai multer cloudinary mongoose express
```

| Package | Version | Purpose |
|---------|---------|---------|
| `@google/generative-ai` | ^0.24.1 | Google Gemini API SDK for prescription OCR |
| `multer` | ^1.4.5-lts.1 | File upload middleware (multipart/form-data) |
| `cloudinary` | ^2.9.0 | Cloud image storage (optional) |
| `mongoose` | ^8.0.3 | MongoDB ODM for Prescription model |
| `express` | ^4.22.1 | REST API framework |
| `axios` | ^1.13.5 | HTTP client (download Cloudinary images) |

### External Services

| Service | Required? | Free? | Setup |
|---------|-----------|-------|-------|
| Google Gemini API | **YES** | Yes (15 req/min, 1,500 req/day) | https://aistudio.google.com/apikey |
| Cloudinary | Optional | Yes (25 credits/month) | https://cloudinary.com/users/register |
| MongoDB Atlas | **YES** | Yes (512MB) | Already configured |

### Folder Structure Required

```
uploads/
  prescriptions/     ← Created automatically by Multer
```

---

## A3. Environment Variables

Add these to your root `.env` file:

```env
# ──── REQUIRED ────
GEMINI_API_KEY=AIzaSy...your-key-here

# ──── OPTIONAL (Cloudinary — falls back to local storage if not set) ────
CLOUDINARY_CLOUD_NAME=your-cloud-name
CLOUDINARY_API_KEY=your-api-key
CLOUDINARY_API_SECRET=your-api-secret
```

**Get a free Gemini API key:**
1. Go to https://aistudio.google.com/apikey
2. Click "Create API Key"
3. Select or create a Google Cloud project
4. Copy the key → paste into `.env` as `GEMINI_API_KEY`

**Free tier limits (more than enough):**
- 15 requests/minute
- 1,500 requests/day
- 1 million tokens/minute

---

## A4. Backend File Structure

```
src/
  models/
    Prescription.js              ← MongoDB schema (26 fields)
  controllers/
    prescriptionController.js    ← 6 exported functions (576 lines)
    pharmacistController.js      ← 3 prescription functions
  routes/
    prescriptionRoutes.js        ← 6 user endpoints
    pharmacistRoutes.js          ← 5 pharmacist endpoints
  middleware/
    upload.js                    ← Multer config (disk storage)
  config/
    cloudinary.js                ← Cloudinary upload/delete helpers
  services/
    notificationService.js       ← In-app notifications
uploads/
  prescriptions/                 ← Stored files
server.js                        ← Route mounting (line 71)
```

---

## A5. Prescription Model (MongoDB Schema)

**File:** `src/models/Prescription.js`

```javascript
const prescriptionSchema = new mongoose.Schema({
  // ── Owner ──
  userId:       { type: ObjectId, ref: 'User', required: true, index: true },

  // ── File Info ──
  fileUrl:              String,   // Local path or Cloudinary URL
  cloudinary_public_id: String,   // For Cloudinary cleanup
  fileName:             String,   // Original filename
  fileType:             String,   // image/jpeg, image/png, application/pdf

  // ── Extracted Data (populated after Gemini analysis) ──
  extractedData: {
    doctorName:       String,
    registrationNo:   String,
    hospitalName:     String,
    date:             Date,
    medicines: [{
      name:               String,
      dosage:             String,
      frequency:          String,
      duration:           String,
      quantity:           Number,
      brandName:          String,
      drugClass:          String,
      medicineCategory:   String,
      prescriptionType:   String,  // "OTC" or "Prescription"
      form:               String,  // tablet, syrup, etc.
      strength:           String
    }],
    signaturePresent: Boolean,
    stampPresent:     Boolean,
    rawOcrText:       String
  },

  // ── Validation ──
  validated:          { type: Boolean, default: false },
  confidenceScore:    Number,        // 0–100
  validationStatus:   {
    type: String,
    enum: ['pending', 'validated', 'rejected', 'manual_review_required'],
    default: 'pending'
  },
  validatedBy:        { type: ObjectId, ref: 'User' },
  rejectionReason:    String,

  // ── Lifecycle ──
  expiresAt:          Date,          // 6 months from prescription date
  isActive:           { type: Boolean, default: true }  // Soft delete
}, { timestamps: true });

// Virtual: isExpired
prescriptionSchema.virtual('isExpired').get(function() {
  return this.expiresAt && new Date() > this.expiresAt;
});

// Indexes
prescriptionSchema.index({ userId: 1, validationStatus: 1 });
prescriptionSchema.index({ createdAt: -1 });
```

---

## A6. Upload Middleware (Multer)

**File:** `src/middleware/upload.js`

```javascript
const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Ensure directory exists
const uploadDir = path.join(__dirname, '../../uploads/prescriptions');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const userId = req.user?.id || 'unknown';
    const timestamp = Date.now();
    const basename = path.parse(file.originalname).name.replace(/[^a-zA-Z0-9_-]/g, '_');
    const ext = path.extname(file.originalname);
    cb(null, `${userId}_${timestamp}_${basename}${ext}`);
  }
});

const fileFilter = (req, file, cb) => {
  const allowed = /jpeg|jpg|png|webp|pdf/;
  const extOk = allowed.test(path.extname(file.originalname).toLowerCase());
  const mimeOk = allowed.test(file.mimetype);
  cb(extOk && mimeOk ? null : new Error('INVALID_FILE'), extOk && mimeOk);
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 50 * 1024 * 1024 }  // 50 MB
});

// Export with error handling wrapper
exports.uploadPrescriptionWrapper = (req, res, next) => {
  upload.single('prescription')(req, res, (err) => {
    if (err?.code === 'LIMIT_FILE_SIZE')
      return res.status(400).json({ error: 'File too large (max 50MB)' });
    if (err?.message === 'INVALID_FILE')
      return res.status(400).json({ error: 'Only JPG, PNG, WEBP, PDF allowed' });
    if (err) return res.status(500).json({ error: 'Upload failed' });
    next();
  });
};
```

**Form field name:** `prescription` (must match in frontend FormData)

---

## A7. Cloudinary Configuration (Optional)

**File:** `src/config/cloudinary.js`

```javascript
const cloudinary = require('cloudinary').v2;

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key:    process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET
});

// Upload from file path or buffer
exports.uploadToCloudinary = async (source, options = {}) => {
  const defaults = {
    folder: 'klugmed/prescriptions',
    resource_type: 'auto'
  };
  if (Buffer.isBuffer(source)) {
    return new Promise((resolve, reject) => {
      cloudinary.uploader.upload_stream({ ...defaults, ...options }, (err, result) => {
        if (err) reject(err); else resolve(result);
      }).end(source);
    });
  }
  return cloudinary.uploader.upload(source, { ...defaults, ...options });
};

exports.deleteFromCloudinary = (publicId) =>
  cloudinary.uploader.destroy(publicId);
```

**Behavior:**
- If Cloudinary env vars are set → uploads to cloud, deletes local file
- If not set → keeps file locally at `uploads/prescriptions/`

---

## A8. Prescription Controller (6 Functions)

**File:** `src/controllers/prescriptionController.js` (576 lines)

### Function 1: `uploadPrescription`
**Route:** `POST /api/v1/prescriptions/upload`

```
INPUT:  multipart/form-data with field "prescription" (image/PDF)
OUTPUT: { prescriptionId, fileUrl, fileName, validationStatus: "pending" }
```

**Flow:**
1. Validates `req.file` exists
2. If Cloudinary configured → upload to cloud → get `secure_url` → remove local copy
3. Else → use local path `/uploads/prescriptions/{filename}`
4. Create Prescription document in MongoDB (status: `pending`)
5. Send notification to ALL pharmacists: "New Prescription Uploaded"
6. Return prescription ID + file URL

---

### Function 2: `getMyPrescriptions`
**Route:** `GET /api/v1/prescriptions`

```
QUERY PARAMS: ?validationStatus=pending&page=1&limit=10
OUTPUT: { prescriptions: [...], total, page, pages }
```

Filters: `userId = req.user.id`, `isActive = true`, optional status filter.
Populates: `validatedBy` (name, email, role).

---

### Function 3: `getPrescriptionById`
**Route:** `GET /api/v1/prescriptions/:id`

```
OUTPUT: { prescription: { ...fullDocument, validatedBy: { name, email } } }
```

Ownership check: only the uploading user can view their prescription.

---

### Function 4: `analyzePrescription` ⭐ THE CORE OCR PIPELINE
**Route:** `POST /api/v1/prescriptions/:id/analyze`

```
INPUT:  prescriptionId (URL param) — must be owned by authenticated user
OUTPUT: {
  extractedData: { doctorName, medicines: [...] },
  rawOcrText, confidenceScore, validationStatus, expiresAt,
  cartAutoFill: { added: [{name, qty, price}], notFound: ["med1"] }
}
```

**Complete Flow:**

```
Step 1: Fetch prescription from MongoDB, verify ownership
                    ↓
Step 2: Load image bytes
         ├── Try local file: uploads/prescriptions/{basename}
         └── Fallback: HTTP download from Cloudinary URL
                    ↓
Step 3: Convert image to Base64 string
                    ↓
Step 4: Call Google Gemini API
         Model: gemini-2.0-flash
         Prompt: "Extract prescription data as JSON..."
         Input: { inlineData: { data: base64, mimeType } }
                    ↓
Step 5: Parse Gemini response
         Strip markdown ```json``` wrappers if present
         JSON.parse → structured data
                    ↓
Step 6: Filter noisy medicine names
         Remove: names < 3 chars, low alpha ratio,
         noise words (rx, prescription, doctor, sig, etc.)
                    ↓
Step 7: Map to schema fields
         doctor_name → extractedData.doctorName
         medicines[] → extractedData.medicines[]
                    ↓
Step 8: Save to MongoDB
         Set confidenceScore, validationStatus, expiresAt (6 months)
                    ↓
Step 9: Auto-fill cart (see Function 4b below)
                    ↓
Step 10: Return everything to frontend
```

**Gemini Prompt (structured extraction):**

```
Analyze this prescription image and extract the following information in JSON format:
{
  "doctor_name": "...",
  "registration_no": "...",
  "hospital_name": "...",
  "raw_text": "full OCR text",
  "confidence_score": 0-100,
  "validation_status": "pending|validated|manual_review_required",
  "medicines": [{
    "medicine_name": "...",
    "brand_name": "...",
    "dosage": "...",
    "strength": "...",
    "frequency": "...",
    "duration": "...",
    "quantity": 1,
    "drug_class": "...",
    "medicine_category": "...",
    "prescription_type": "OTC|Prescription",
    "form": "tablet|syrup|injection|..."
  }]
}
```

---

### Function 4b: `autoFillCart` (Helper — called by analyzePrescription)

```javascript
async function autoFillCart(userId, medicines) {
  const added = [], notFound = [];

  for (const med of medicines) {
    // 1. Fuzzy search by medicine_name (case-insensitive regex)
    let dbMedicine = await Medicine.findOne({
      name: { $regex: med.medicine_name, $options: 'i' },
      isActive: true,
      stock: { $gt: 0 }
    });

    // 2. Fallback: try brand_name
    if (!dbMedicine && med.brand_name) {
      dbMedicine = await Medicine.findOne({
        name: { $regex: med.brand_name, $options: 'i' },
        isActive: true,
        stock: { $gt: 0 }
      });
    }

    if (dbMedicine) {
      // 3. Upsert cart entry
      const cart = await Cart.findOne({ userId });
      const existingItem = cart?.items.find(i => i.medicineId.equals(dbMedicine._id));

      if (existingItem) {
        existingItem.quantity += (med.quantity || 1);
        await cart.save();
      } else {
        await Cart.findOneAndUpdate(
          { userId },
          { $push: { items: {
            medicineId: dbMedicine._id,
            quantity: med.quantity || 1,
            price: dbMedicine.price,
            dosage: med.dosage,
            frequency: med.frequency
          }}},
          { upsert: true }
        );
      }
      added.push({ name: dbMedicine.name, qty: med.quantity || 1, price: dbMedicine.price });
    } else {
      notFound.push(med.medicine_name);
    }
  }
  return { added, notFound };
}
```

---

### Function 5: `getPrescriptionValidation`
**Route:** `GET /api/v1/prescriptions/:id/validation`

Returns validation details: status, confidence, extractedData, validatedBy, rejectionReason, isExpired, expiresAt.

---

### Function 6: `deletePrescription`
**Route:** `DELETE /api/v1/prescriptions/:id`

- Ownership check
- Blocks deletion if prescription has active orders (approved/preparing/dispatched/delivered)
- Soft delete: sets `isActive = false`

---

## A9. User Routes

**File:** `src/routes/prescriptionRoutes.js`

```javascript
const router = require('express').Router();
const { authenticate, requireRole } = require('../middleware/authMiddleware');
const { uploadPrescriptionWrapper } = require('../middleware/upload');
const ctrl = require('../controllers/prescriptionController');

// All routes require authenticated user with 'user' role
router.use(authenticate, requireRole('user'));

router.post('/upload',           uploadPrescriptionWrapper, ctrl.uploadPrescription);
router.get('/',                  ctrl.getMyPrescriptions);
router.get('/:id',               ctrl.getPrescriptionById);
router.post('/:id/analyze',      ctrl.analyzePrescription);
router.get('/:id/validation',    ctrl.getPrescriptionValidation);
router.delete('/:id',            ctrl.deletePrescription);

module.exports = router;
```

**Mounted in `server.js` (line 71):**
```javascript
app.use('/api/v1/prescriptions', require('./src/routes/prescriptionRoutes'));
```

**Static file serving (line 54):**
```javascript
app.use('/uploads', express.static('uploads'));
```

---

## A10. Pharmacist Routes & Controller

### Routes — `src/routes/pharmacistRoutes.js`

```javascript
// All require authenticate + requireRole('pharmacist')

router.get('/prescriptions/review',       getPrescriptionsForReview);
router.get('/prescriptions/pending',      getPrescriptionsForReview);  // alias
router.post('/prescriptions/:id/verify',  verifyPrescription);
router.post('/prescriptions/:id/validate', verifyPrescription);       // alias
router.post('/prescriptions/:id/reject',  rejectPrescription);
```

### Controller Functions — `src/controllers/pharmacistController.js`

#### `getPrescriptionsForReview`
- Query: `validationStatus ∈ ['pending', 'manual_review_required']`
- Populates `userId` (patient name, email, phone)
- Sorted: newest first, paginated

#### `verifyPrescription`
```
INPUT:  { validated: true, notes: "...", extractedData: {...} }
OUTPUT: { prescription: updatedDoc }
```
- Sets `validated`, `validationStatus`, `validatedBy`, optionally merges updated extractedData
- Sends notification to user: "Your prescription has been validated"
- If validated → checks for matching orders with `payment_successful` status

#### `rejectPrescription`
```
INPUT:  { reason: "Expired prescription" }
OUTPUT: { prescription: updatedDoc }
```
- Sets `validationStatus: 'rejected'`, `rejectionReason`
- Sends rejection notification to user with reason

---

## A11. Frontend — Prescription Service

**File:** `medisync-frontend/src/services/prescription.service.js`

```javascript
import { api } from '../lib/api';

export const prescriptionService = {
  list:     ()    => api.get('/prescriptions'),
  upload:   (fd)  => api.post('/prescriptions/upload', fd),   // FormData
  analyze:  (id)  => api.post(`/prescriptions/${id}/analyze`),
  delete:   (id)  => api.delete(`/prescriptions/${id}`),
  getById:  (id)  => api.get(`/prescriptions/${id}`),
};
```

**Pharmacist service** (`pharmacist.service.js`):
```javascript
getPendingPrescriptions: (params) => axios.get('/pharmacist/prescriptions/pending', { params }),
validatePrescription:    (id, data) => axios.post(`/pharmacist/prescriptions/${id}/validate`, data),
rejectPrescription:      (id, data) => axios.post(`/pharmacist/prescriptions/${id}/reject`, data),
```

---

## A12. Frontend — User Prescriptions Page

**File:** `medisync-frontend/src/pages/user/PrescriptionsPage.jsx` (399 lines)

### UI Components

| Component | Purpose |
|-----------|---------|
| Upload Modal | File picker (JPG/PNG/WEBP/PDF) → FormData → `prescriptionService.upload()` |
| Prescription Grid | Cards with thumbnail, doctor name, date, status badge, confidence bar |
| Analyze Button | Per card → `prescriptionService.analyze(id)` → opens Analysis Results Modal |
| Analysis Results Modal | Table of extracted medicines, doctor info, confidence, validation status |
| View Modal | Full-size prescription image + all metadata |
| Delete Button | ConfirmDialog → soft delete |

### Status Badges

| Status | Color | Icon |
|--------|-------|------|
| `pending` | Warning (yellow) | Clock |
| `analyzed` | Success (green) | Checkmark |
| `validated` | Success (green) | Shield |
| `rejected` | Danger (red) | X |

### How Upload Works in Code

```jsx
const handleUpload = async (file) => {
  const formData = new FormData();
  formData.append('prescription', file);  // field name MUST be 'prescription'

  const result = await prescriptionService.upload(formData);
  // result = { prescriptionId, fileUrl, fileName, validationStatus }
  toast.success('Prescription uploaded successfully!');
  refetch();  // Refresh prescription grid
};
```

### How Analyze Works in Code

```jsx
const handleAnalyze = async (prescriptionId) => {
  setAnalyzing(true);
  const result = await prescriptionService.analyze(prescriptionId);
  // result = {
  //   extractedData: { doctorName, medicines: [...] },
  //   confidenceScore: 85,
  //   validationStatus: "pending",
  //   cartAutoFill: { added: [{name, qty, price}], notFound: [] }
  // }
  setAnalysisResult(result);
  setShowAnalysisModal(true);
  toast.success(`Found ${result.extractedData.medicines.length} medicines`);
};
```

---

## A13. Frontend — Pharmacist Review Page

**File:** `medisync-frontend/src/pages/pharmacist/PrescriptionsReviewPage.jsx` (454 lines)

### Features

| Feature | Details |
|---------|---------|
| Real-time polling | `refetchInterval: 3000` (every 3 seconds) |
| Card grid | Image preview, patient info, upload date, doctor name |
| AI confidence bar | Green ≥80%, Yellow ≥60%, Red <60% |
| Low confidence warning | Visual alert for < 60% confidence |
| Validate button | `pharmacistService.validatePrescription(id, { validated: true })` |
| Reject flow | Dropdown (Invalid/Expired/Illegible/Missing info/Unverified doctor/Other) + free-text notes |
| View Modal | Full-size image + patient details + extracted medications table |

### Rejection Reasons

```javascript
const REJECTION_REASONS = [
  'Invalid Prescription',
  'Expired Prescription',
  'Illegible Image',
  'Missing Information',
  'Unverified Doctor',
  'Other'
];
```

---

## A14. Frontend — Cart Store (Prescription Tracking)

**File:** `medisync-frontend/src/stores/cartStore.js` (Zustand + persist)

```javascript
// Prescription-related state & methods
prescriptionsUploaded: {},   // { [medicineId]: boolean }

setPrescriptionUploaded: (medicineId, uploaded) => set(state => ({
  prescriptionsUploaded: { ...state.prescriptionsUploaded, [medicineId]: uploaded }
})),

hasAllRequiredPrescriptions: () => {
  // Returns true if every prescriptionRequired item has uploaded prescription
  const { items, prescriptionsUploaded } = get();
  return items
    .filter(item => item.prescriptionRequired)
    .every(item => prescriptionsUploaded[item.medicineId]);
},

getUnfulfilledPrescriptionMedicines: () => {
  // Returns items that need prescription but don't have one yet
  const { items, prescriptionsUploaded } = get();
  return items.filter(item =>
    item.prescriptionRequired && !prescriptionsUploaded[item.medicineId]
  );
}
```

**Checkout blocks** if `hasAllRequiredPrescriptions()` returns false.

---

## A15. End-to-End Flow Diagrams

### Flow 1: User Uploads & Analyzes Prescription

```
1. User → PrescriptionsPage → clicks "Upload Prescription"
2. FileUpload component → selects JPG/PNG/PDF (max 50MB)
3. Frontend creates FormData: formData.append('prescription', file)
4. POST /api/v1/prescriptions/upload
5. Multer saves to uploads/prescriptions/{userId}_{ts}_{name}.ext
6. (If Cloudinary configured → uploads there, deletes local copy)
7. Creates Prescription doc (status: pending)
8. Notifies all pharmacists via notification system
9. Returns prescriptionId + fileUrl → frontend refreshes grid

10. User clicks "Analyze Prescription" on the card
11. POST /api/v1/prescriptions/:id/analyze
12. Controller reads image (local file OR downloads from Cloudinary)
13. Converts to Base64 → sends to Gemini 2.0 Flash
14. Gemini returns JSON: doctor_name, medicines[], confidence_score
15. Filters noise (< 3 chars, rx, prescription, doctor, etc.)
16. Saves extractedData to prescription document
17. Auto-fills cart: fuzzy matches medicine names → adds to Cart
18. Returns: extractedData + cartAutoFill { added, notFound }
19. Frontend shows Analysis Results Modal with all extracted data
```

### Flow 2: Pharmacist Reviews Prescription

```
1. Pharmacist opens PrescriptionsReviewPage
2. Page auto-polls every 3 seconds: GET /api/v1/pharmacist/prescriptions/pending
3. New prescriptions appear as cards with patient info + AI confidence
4. Pharmacist clicks card → View Modal (full image + extracted medicines table)
5a. VALIDATE → POST .../verify { validated: true }
    → Notification sent to user: "Prescription validated"
5b. REJECT → Select reason + notes → POST .../reject { reason: "Expired" }
    → Notification sent to user: "Prescription rejected: Expired"
6. Prescription disappears from pending queue
```

### Flow 3: Cart Auto-Fill After Analysis

```
analyzePrescription() extracts medicines from Gemini response:
  [{ medicine_name: "Paracetamol 500mg", quantity: 2, dosage: "1 tab twice daily" }]
       ↓
autoFillCart(userId, medicines):
  For each medicine:
    1. Search MongoDB: Medicine.findOne({ name: /paracetamol/i, isActive: true, stock > 0 })
    2. Found? → Add to Cart (or increment quantity if exists)
    3. Not found? → Try brand_name as fallback
    4. Still not found? → Add to notFound list
       ↓
Returns: { added: [{name: "Paracetamol 500", qty: 2, price: 25}], notFound: [] }
```

---

## A16. Testing the Prescription Feature

### Quick API Test (cURL)

```bash
# 1. Login to get token
curl -X POST http://localhost:5000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"testuser@gmail.com","password":"Test@123"}'

# Save the token from response: { "token": "eyJhbG..." }

# 2. Upload prescription
curl -X POST http://localhost:5000/api/v1/prescriptions/upload \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -F "prescription=@/path/to/prescription.jpg"

# 3. Analyze it (use prescriptionId from step 2)
curl -X POST http://localhost:5000/api/v1/prescriptions/PRESCRIPTION_ID/analyze \
  -H "Authorization: Bearer YOUR_TOKEN"

# 4. View your prescriptions
curl http://localhost:5000/api/v1/prescriptions \
  -H "Authorization: Bearer YOUR_TOKEN"
```

### Verify Gemini is Working

```javascript
// Quick test in Node.js console
const { GoogleGenerativeAI } = require('@google/generative-ai');
const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash' });
const result = await model.generateContent('Say hello');
console.log(result.response.text());  // Should print a greeting
```

---

---

# ═══════════════════════════════════════════════════════
# PART B — CHATBOT FEATURE (/chat Page + Floating Widget)
# ═══════════════════════════════════════════════════════

---

## B1. Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────┐
│                     CHATBOT ARCHITECTURE                            │
│                                                                     │
│  ┌──────────────┐     ┌──────────────┐                              │
│  │  ChatPage     │     │ ChatbotWidget│                              │
│  │  /chat        │     │ (floating)   │                              │
│  │  Full ordering│     │ Support only │                              │
│  └──────┬───────┘     └──────┬───────┘                              │
│         │                     │                                      │
│         └────────┬────────────┘                                      │
│                  │ HTTP + SSE                                        │
│         ┌────────▼────────┐                                          │
│         │  Express Server  │         ┌───────────────────┐           │
│         │  /api/v1/chat    │         │  MongoDB Atlas     │           │
│         │  12 endpoints    │◄───────►│  ChatSession       │           │
│         └────────┬────────┘         │  Medicine, Cart    │           │
│                  │                   │  Order, User       │           │
│      ┌───────────┼───────────┐      └───────────────────┘           │
│      │           │           │                                       │
│  ┌───▼───┐  ┌───▼───┐  ┌───▼───┐                                    │
│  │Conver- │  │Med    │  │Safety │                                    │
│  │sation  │  │Extract│  │Agent  │                                    │
│  │Agent   │  │Agent  │  │       │                                    │
│  └───┬───┘  └───┬───┘  └───┬───┘                                    │
│      │           │           │                                       │
│      └───────────┼───────────┘                                       │
│                  │                                                    │
│         ┌────────▼────────┐         ┌──────────────────┐            │
│         │  Ollama (Mistral)│         │ Website Context  │            │
│         │  localhost:11434 │◄────────│ Service (RAG)    │            │
│         └─────────────────┘         │ Live inventory   │            │
│                                      └──────────────────┘            │
│                                                                     │
│  ┌──────────────┐      ┌──────────────┐                              │
│  │  Piper TTS   │      │ Whisper STT  │                              │
│  │  :5002       │      │ :5003        │                              │
│  └──────────────┘      └──────────────┘                              │
└─────────────────────────────────────────────────────────────────────┘
```

**Key Technologies:**
- **LLM:** Ollama (Mistral 7B model) running locally at port 11434
- **Communication:** HTTP REST + Server-Sent Events (SSE) for streaming — NO WebSockets
- **AI Agents:** 3 specialized agents (Conversation, Medicine Extraction, Safety)
- **RAG:** Real-time MongoDB queries for inventory, categories, user orders injected into system prompt
- **Voice:** Web Speech API (frontend STT) + Piper TTS (port 5002) + Whisper STT (port 5003)
- **Payment:** Razorpay (test mode) + Cash on Delivery
- **Order Flow:** 10-step interactive in-chat ordering system

**Two Frontend Entry Points:**

| Entry Point | Location | Purpose | Can Place Orders? |
|-------------|----------|---------|-------------------|
| **ChatPage** | `/chat` route (full page) | Complete pharmacy assistant + ordering | **YES** — full 10-step flow |
| **ChatbotWidget** | Floating bubble (all pages) | Quick support & questions | **NO** — redirects to `/chat` |

---

## B2. Prerequisites & Dependencies

### NPM Packages (Backend — already in package.json)

| Package | Version | Purpose |
|---------|---------|---------|
| `groq-sdk` | ^0.37.0 | API interface (used with Ollama locally) |
| `mongoose` | ^8.0.3 | MongoDB ODM |
| `express` | ^4.22.1 | REST API + SSE streaming |
| `multer` | ^1.4.5-lts.1 | Image upload in chat |
| `axios` | ^1.13.5 | HTTP calls to Ollama, Whisper, Piper |

### NPM Packages (Frontend — in medisync-frontend/package.json)

| Package | Purpose |
|---------|---------|
| `react-speech-recognition` | Web Speech API wrapper for voice input |
| `zustand` | State management (chat store with localStorage persist) |
| `razorpay` (script tag) | Payment gateway integration |

### External Services

| Service | Port | Required? | Install |
|---------|------|-----------|---------|
| **Ollama** | 11434 | **YES** | `winget install Ollama.Ollama` then `ollama pull mistral` |
| **Piper TTS** | 5002 | Optional (voice) | Python: `pip install piper-tts` |
| **Whisper STT** | 5003 | Optional (voice) | Python: `pip install faster-whisper` |
| **MongoDB Atlas** | Cloud | **YES** | Already configured |

### Install Ollama & Pull Mistral Model

```powershell
# 1. Install Ollama
winget install Ollama.Ollama

# 2. Pull the Mistral model (~4.1 GB download)
ollama pull mistral

# 3. Verify it's running
ollama list
# Should show: mistral:latest

# 4. Test it
curl http://localhost:11434/api/tags
# Should return JSON with available models
```

---

## B3. Environment Variables

Add these to your root `.env` file:

```env
# ──── OLLAMA (Required for Chatbot) ────
OLLAMA_URL=http://localhost:11434
OLLAMA_MODEL=mistral
# Alternative models: llama3.2 (3B, lighter), llama3.1:8b (higher quality)

# ──── GROQ (Cloud fallback — optional) ────
GROQ_API_KEY=gsk_...your-key-here
GROQ_MODEL=llama-3.1-8b-instant
GROQ_MAX_TOKENS=1024
GROQ_TEMPERATURE=0.7
GROQ_BASE_URL=https://api.groq.com/openai/v1/chat/completions

# ──── PIPER TTS (Optional — voice responses) ────
TTS_URL=http://localhost:5002
TTS_PORT=5002
TTS_VOICE=en_US-lessac-medium

# ──── WHISPER STT (Optional — voice transcription) ────
WHISPER_URL=http://localhost:5003
WHISPER_PORT=5003
WHISPER_MODEL=base
WHISPER_LANGUAGE=en

# ──── RAZORPAY (Required for payment in chat orders) ────
RAZORPAY_KEY_ID=rzp_test_SK3yNBLIFAKi90
RAZORPAY_KEY_SECRET=wnZx024SnDbWCcGUyEXp8VX5
```

Frontend `.env` (`medisync-frontend/.env`):
```env
VITE_API_BASE_URL=http://localhost:5000/api/v1
VITE_UPLOADS_URL=http://localhost:5000/uploads
VITE_RAZORPAY_KEY_ID=rzp_test_SK3yNBLIFAKi90
```

---

## B4. Backend File Structure

```
src/
  models/
    ChatSession.js                ← MongoDB schema (TTL-based, 234 lines)
  controllers/
    chatController.js             ← 12 exported functions (658 lines)
  routes/
    chatRoutes.js                 ← 12 endpoints
  services/
    chatSessionService.js         ← Session CRUD + cleanup
    conversationAgent.js          ← Main chat brain + system prompt
    medicineExtractionAgent.js    ← Extract medicines from text
    safetyAgent.js                ← Drug interaction checker
    groqService.js                ← Ollama/LLM interface (streams + non-stream)
    websiteContextService.js      ← RAG: live inventory injection
    ollamaTTSService.js           ← Piper TTS + Whisper STT pipeline
server.js                         ← Route mount at line 83
```

---

## B5. Chat Session Model

**File:** `src/models/ChatSession.js` (234 lines)

```javascript
const chatSessionSchema = new mongoose.Schema({
  userId:      { type: ObjectId, ref: 'User', required: true, index: true },
  sessionId:   { type: String, unique: true },  // chat_{userId}_{timestamp}_{random9}

  conversationHistory: [{
    role:      String,       // 'user' | 'assistant' | 'system'
    content:   String,
    timestamp: Date,
    metadata:  Mixed         // voice info, extracted data, etc.
  }],

  context: {
    currentOrder:       Mixed,
    extractedMedicines: [{
      name:       String,
      quantity:   Number,
      dosage:     String,
      confidence: Number     // 0.0–1.0
    }],
    userPreferences:    Mixed,
    deliveryAddress:    Mixed
  },

  status: {
    type: String,
    enum: ['active', 'completed', 'abandoned', 'escalated'],
    default: 'active'
  },

  outcome: {
    orderPlaced:        Boolean,
    orderId:            ObjectId,
    escalatedToHuman:   Boolean,
    escalationReason:   String
  },

  summary:       String,    // LLM-generated conversation summary
  startedAt:     Date,
  endedAt:       Date,
  lastActivity:  Date,

  // Voice-specific (TTL model)
  isVoice:       Boolean,
  language:      String,
  audioUrl:      String,
  confidence:    Number,
  cartStage:     String
}, { timestamps: true });

// Auto-cleanup: 24h for service-level, 7d MongoDB TTL
chatSessionSchema.index({ lastActivity: 1 }, { expireAfterSeconds: 7 * 24 * 3600 });
```

---

## B6. Chat Routes (12 Endpoints)

**File:** `src/routes/chatRoutes.js`

All routes require JWT auth via `protect` middleware.

```javascript
const router = require('express').Router();
const { protect } = require('../middleware/authMiddleware');
const ctrl = require('../controllers/chatController');

router.use(protect);

// Session management
router.post('/start',                              ctrl.startChat);
router.get('/history',                             ctrl.getChatHistory);
router.get('/session/:sessionId',                  ctrl.getSession);
router.post('/session/:sessionId/end',             ctrl.endChat);
router.post('/session/:sessionId/escalate',        ctrl.escalateToHuman);

// Messaging
router.post('/message',                            ctrl.sendMessage);
router.post('/stream',                             ctrl.sendMessageStream);      // SSE
router.post('/voice',                              ctrl.sendVoiceMessage);
router.post('/image',                              ctrl.sendImageMessage);

// Order flow
router.post('/session/:sessionId/extract',         ctrl.extractMedicines);
router.post('/session/:sessionId/safety',          ctrl.checkSafety);
router.post('/session/:sessionId/order',           ctrl.createOrderFromChat);

module.exports = router;
```

**Mounted in `server.js` (line 83):**
```javascript
app.use('/api/v1/chat', require('./src/routes/chatRoutes'));
```

---

## B7. Chat Controller (658 Lines)

**File:** `src/controllers/chatController.js`

### 12 Exported Functions

| # | Function | Route | Purpose |
|---|----------|-------|---------|
| 1 | `startChat` | POST `/start` | Create new session or resume active one |
| 2 | `sendMessage` | POST `/message` | Non-streaming text message |
| 3 | `sendMessageStream` | POST `/stream` | **SSE streaming** (primary method) |
| 4 | `sendVoiceMessage` | POST `/voice` | Voice → text → LLM → optional TTS |
| 5 | `sendImageMessage` | POST `/image` | Image upload in chat |
| 6 | `getSession` | GET `/session/:id` | Get session + history |
| 7 | `getChatHistory` | GET `/history` | List all user sessions |
| 8 | `extractMedicines` | POST `/:id/extract` | Extract meds from conversation |
| 9 | `checkSafety` | POST `/:id/safety` | Drug interaction check |
| 10 | `createOrderFromChat` | POST `/:id/order` | Place order from chat context |
| 11 | `endChat` | POST `/:id/end` | End session + generate summary |
| 12 | `escalateToHuman` | POST `/:id/escalate` | Escalate to human support |

### `sendMessage` Flow (Non-Streaming)

```
1. Receive { sessionId, message } + req.user.id
2. conversationAgent.continueConversation(sessionId, message, userId)
   → Builds system prompt + website context + last 12 messages
   → Sends to Ollama Mistral (temp: 0.2, maxTokens: 1024)
   → Returns AI response
3. medicineExtractionAgent.extractFromText(message)
   → LLM extracts structured medicine data from text
4. If medicines found → safetyAgent.checkOrderSafety(medicines)
   → Checks drug interactions, dosages, Rx requirements
5. Return { message, extractedMedicines, safetyAssessment }
```

### `sendMessageStream` Flow (SSE — Primary) ⭐

```
1. Set SSE headers: Content-Type: text/event-stream
2. Save user message to MongoDB session
3. Truncate history to last 12 messages
4. Build system prompt:
   - conversationAgent.systemPrompt (pharmacy rules)
   - websiteContextService.getWebsiteContext() (live inventory from DB)
   - Cart context (extracted medicines from session)
5. Enforce maxSteps: 5 guard per session
6. groqService.streamMessage(messages, systemPrompt, { maxTokens: 500, temp: 0.2 })
   → Ollama /api/chat (streaming mode)
   → Each token streamed to client

7. Client receives SSE events:
   data: {"type":"delta","content":"token text"}       ← streamed tokens
   data: {"type":"done","fullText":"...","usage":{}}   ← completion
   data: {"type":"rate_limit"}                         ← if throttled
   data: {"type":"error","message":"..."}              ← on error
```

### `sendVoiceMessage` Flow

```
1. Receive { sessionId, transcribedText, audioMetadata }
2. Process same as sendMessage (text path)
3. If Piper TTS available:
   → ollamaTTSService.synthesizeSpeech(responseText)
   → Returns audio/wav binary (text in response headers)
4. Else: returns JSON with text response
```

### `createOrderFromChat` Flow

```
1. Get extracted medicines from session context
2. Run safety check + fulfillment assessment
3. Calculate total price from Medicine collection
4. Create Order document in MongoDB
5. Mark session as completed with orderId
6. Return { order, safety, fulfillment }
```

---

## B8. AI Agent 1 — Conversation Agent

**File:** `src/services/conversationAgent.js`

The core "brain" of the chatbot. Contains the full system prompt defining personality, rules, and behavior.

### System Prompt (Key Rules)

```
1. ONLY respond to pharmacy/medicine queries — DECLINE everything else
2. Greeting shows 3 options:
   - 🛒 Order Medicine
   - ⚠️ Platform Issue
   - ❓ Other Questions
3. Ordering flow steps:
   Medicine selection → Confirm stock/price → Quantity → Cart → Checkout
   → Address → Delivery option → Payment → Summary → Confirmation
4. Max 80 words per response (except order summaries)
5. NEVER provide medical advice or recommend non-inventory medicines
6. Uses LIVE inventory data from websiteContextService
7. Always confirm before finalizing orders
```

### Methods

```javascript
class ConversationAgent {
  // Start new conversation — returns greeting with 3 options
  async startConversation(userId)

  // Main flow: message → context build → Ollama → response
  async continueConversation(sessionId, userMessage, userId) {
    // 1. Save user message to session
    // 2. Get last 12 messages (truncated)
    // 3. Build contextual prompt:
    //    - Base system prompt (pharmacy rules)
    //    - Website context (live inventory, categories, popular meds)
    //    - User info (name, order history)
    //    - Cart context (extracted medicines)
    // 4. Send to Ollama: temperature 0.2, maxTokens 1024
    // 5. Save assistant response to session
    // 6. Return response text
  }

  // Voice input handler (delegates to continueConversation)
  async handleVoiceInput(sessionId, transcribedText, userId)

  // Generate summary of conversation
  async getConversationSummary(sessionId)

  // Mark session complete + generate summary
  async endConversation(sessionId)

  // Mark session escalated
  async escalateToHuman(sessionId, reason)
}
```

### Context Injection Example

What gets sent to Ollama as the system prompt:

```
[BASE PROMPT: You are KlugMed AI assistant, pharmacy-only...]

--- WEBSITE CONTEXT ---
Available Features: Voice ordering, prescription upload, safety checks...
Inventory: 150 medicines, 142 in stock, 35 Rx-only
Categories: Pain Relief, Antibiotics, Vitamins, Diabetes, Heart...
Popular Medicines:
  - Paracetamol 500mg | ₹25 | Tablet | In Stock (500) | OTC
  - Amoxicillin 250mg | ₹45 | Capsule | In Stock (200) | Rx
  - Cetirizine 10mg   | ₹15 | Tablet | In Stock (800) | OTC
  ...

--- USER CONTEXT ---
User: Anuj | Total Orders: 12 | Completed: 10 | Pending: 2

--- CART CONTEXT ---
Extracted Medicines: Paracetamol (qty: 2), Cetirizine (qty: 1)
```

---

## B9. AI Agent 2 — Medicine Extraction Agent

**File:** `src/services/medicineExtractionAgent.js`

Extracts structured medicine data from free-text conversation.

### System Prompt

```
Extract medicine information from the text. Return a JSON array:
[{
  "name": "medicine name",
  "dosage": "dosage info",
  "quantity": number,
  "form": "tablet/syrup/capsule",
  "frequency": "how often",
  "confidence": 0.0-1.0
}]
If no medicines found, return empty array [].
```

### Methods

```javascript
class MedicineExtractionAgent {
  // Extract from chat text (uses llama-3.1-8b-instant / mistral)
  async extractFromText(text, sessionId, userId)
  // temp: 0.3, maxTokens: 512

  // Enhanced extraction from OCR text
  async extractFromPrescription(ocrText, sessionId, userId)

  // Validate against Medicine collection
  async validateMedicines(extractedMedicines) {
    // For each medicine:
    //   1. Search by name (case-insensitive)
    //   2. Search by genericName
    //   3. Attach: medicineId, price, stock, inStock, alternatives
    // Returns: validated meds with DB prices + availability
  }

  // Ask LLM for disambiguation
  async clarifyMedicine(medicineName, context)
}
```

---

## B10. AI Agent 3 — Safety Agent

**File:** `src/services/safetyAgent.js`

Checks medicine combinations for safety concerns using LLM.

### Checks Performed

1. **Drug interactions** — Conflicts between ordered medicines
2. **Contraindications** — Medical condition conflicts
3. **Dosage warnings** — Excessive quantities
4. **Duplicate medications** — Same drug ordered twice
5. **Age-related concerns** — Pediatric/geriatric risks
6. **Prescription requirements** — Rx-only medicines need prescriptions

### Output Format

```json
{
  "safetyScore": 85,
  "overallRisk": "low",
  "concerns": [
    {
      "type": "prescription_required",
      "medicine": "Amoxicillin",
      "details": "This is a prescription-only medicine",
      "severity": "high"
    }
  ],
  "requiresPharmacistReview": false,
  "requiresPrescription": true,
  "canFulfill": true
}
```

### Methods

```javascript
class SafetyAgent {
  // Main safety check (temp: 0.1, maxTokens: 3072)
  async checkOrderSafety(medicines, userContext, sessionId, userId)

  // Get user medical context from DB
  async getUserContext(userId)
  // Returns: age, gender, allergies, medical history, current medications

  // Can order proceed?
  async assessFulfillment(medicines, safetyAssessment, hasPrescription)

  // Dedicated interaction check
  async checkInteractions(medicines)
}
```

---

## B11. Website Context Service (RAG)

**File:** `src/services/websiteContextService.js`

Real-time MongoDB queries injected into the LLM system prompt. This is what makes the chatbot "know" about your actual inventory.

### Data Sources

```javascript
class WebsiteContextService {
  // Top 8 in-stock medicines with price, dosage, form, Rx status
  async getPopularMedicines()

  // All active medicine categories
  async getCategories()

  // Stats: total medicines, in-stock count, Rx count, inventory value
  async getInventoryStats()

  // User's total/completed/pending orders
  async getUserOrderStats(userId)

  // Build complete context string for system prompt
  async getWebsiteContext(userId) {
    // Combines all above into a formatted string:
    // "Available Features: ..."
    // "Inventory: 150 medicines, 142 in stock..."
    // "Categories: Pain Relief, Antibiotics..."
    // "Popular Medicines: Paracetamol ₹25..."
    // "User Stats: 12 orders, 10 completed..."
    // "Ordering Instructions: ..."
    // "Delivery: Standard (FREE), Express (₹50)..."
    // "Payment: Razorpay (online) + COD"
  }
}
```

---

## B12. Groq/Ollama LLM Service

**File:** `src/services/groqService.js`

Despite the filename, this is configured to use **Ollama (local)** — not Groq Cloud. Same interface.

### Configuration

| Setting | Value |
|---------|-------|
| API Endpoint | `http://localhost:11434/api/chat` |
| Model | `process.env.OLLAMA_MODEL` or `'mistral'` |
| Max Tokens | 4096 (default), 500 (streaming) |
| Temperature | 0.7 (default), 0.2 (streaming) |
| Timeout | 120 seconds |

### Methods

```javascript
class GroqService {
  // Non-streaming: full response at once
  async sendMessage(messages, systemPrompt, options)
  // Returns: { success, content, usage, finishReason, model }

  // Streaming: NDJSON from Ollama → SSE to client
  async streamMessage(messages, systemPrompt, options, onChunk, onComplete, onError)
  // onChunk(token): called for each token
  // onComplete(fullText, usage): called when done
  // onError(error): called on failure

  // Single prompt wrapper
  async sendPrompt(prompt, systemPrompt, options)

  // Extract text from response
  extractText(response)
}
```

### How Streaming Works Internally

```
1. POST to http://localhost:11434/api/chat with stream: true
2. Ollama returns NDJSON (newline-delimited JSON):
   {"model":"mistral","message":{"role":"assistant","content":"Hello"},"done":false}
   {"model":"mistral","message":{"role":"assistant","content":" there"},"done":false}
   {"model":"mistral","message":{"role":"assistant","content":"!"},"done":true}
3. Each line parsed → onChunk(content) called
4. When done:true → onComplete(fullText, usage) called
5. Express writes SSE to client:
   data: {"type":"delta","content":"Hello"}
   data: {"type":"delta","content":" there"}
   data: {"type":"delta","content":"!"}
   data: {"type":"done","fullText":"Hello there!"}
```

---

## B13. TTS Service (Voice Pipeline)

**File:** `src/services/ollamaTTSService.js`

Full local voice pipeline for voice messages:

```
User speaks → Browser Web Speech API → text
   OR
User speaks → Whisper STT (localhost:5003) → text
        ↓
Ollama Mistral → generates response text
        ↓
Piper TTS (localhost:5002) → WAV audio
        ↓
Browser plays audio response
```

### Methods

```javascript
// Transcribe audio to text (Whisper)
async transcribeAudio(audioBuffer, options)
// POST http://localhost:5003/transcribe with audio file

// Generate LLM response
async generateResponse(prompt, context)
// POST http://localhost:11434/api/chat

// Text to speech (Piper)
async synthesizeSpeech(text, options)
// POST http://localhost:5002/synthesize with { text, voice }
// Returns: WAV audio buffer

// Full pipeline: audio → text → LLM → audio
async processVoiceMessage(audioBuffer, context)

// Health check all services
async checkServicesHealth()
// Checks: Ollama :11434, Piper :5002, Whisper :5003
```

---

## B14. Chat Session Service

**File:** `src/services/chatSessionService.js`

CRUD operations for chat sessions in MongoDB.

```javascript
class ChatSessionService {
  async createSession(userId)
  // Generates: "chat_{userId}_{timestamp}_{random9}"

  async getActiveSession(userId)
  // Find most recent active session

  async getSessionById(sessionId)

  async addMessage(sessionId, role, content, metadata)
  // Guards against empty content

  async updateContext(sessionId, contextUpdates)
  // Merges: extractedMedicines, currentOrder, etc.

  async completeSession(sessionId, outcome)
  // Sets status: 'completed', endedAt, outcome

  async escalateSession(sessionId, reason)
  // Sets status: 'escalated'

  async getChatMessages(session)
  // Returns: [{ role, content }] for LLM input

  async getUserSessions(userId, limit)
  // List view (excludes full conversation)

  async getSessionStats(userId)
  // Aggregate: total, completed, abandoned, escalated

  async cleanupAbandonedSessions()
  // Marks sessions inactive after 24h of no activity
}
```

---

## B15. Frontend — Chat Service

**File:** `medisync-frontend/src/services/chat.service.js`

```javascript
export const chatService = {
  // Session management
  startSession:  ()        => api.post('/chat/start'),
  getHistory:    ()        => api.get('/chat/history'),
  getSession:    (id)      => api.get(`/chat/session/${id}`),

  // Text messaging
  sendMessage:   (data)    => api.post('/chat/message', data),
  // { sessionId, message }

  // SSE Streaming (PRIMARY method)
  streamMessage: async ({ sessionId, message, onDelta, onDone, onError }) => {
    const response = await fetch(`${API_BASE}/chat/stream`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ sessionId, message })
    });

    const reader = response.body.getReader();
    const decoder = new TextDecoder();

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      const lines = decoder.decode(value).split('\n');
      for (const line of lines) {
        if (!line.startsWith('data: ')) continue;
        const data = JSON.parse(line.slice(6));

        switch (data.type) {
          case 'delta':     onDelta(data.content);     break;
          case 'done':      onDone(data.fullText);     break;
          case 'rate_limit': onError('Rate limited');   break;
          case 'error':     onError(data.message);     break;
        }
      }
    }
  },

  // Voice & Image
  sendVoice:     (fd) => api.post('/chat/voice', fd),
  sendImage:     (fd) => api.post('/chat/image', fd),
};
```

---

## B16. Frontend — Chat Store (Zustand)

**File:** `medisync-frontend/src/stores/chatStore.js`

Persisted to localStorage under key `chat-storage`.

```javascript
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export const useChatStore = create(
  persist(
    (set, get) => ({
      // State
      sessionId:        null,
      isOpen:           false,
      messages:         [],
      draftMessage:     '',
      sessions:         [],     // Saved session history
      currentSessionId: null,

      // Actions
      setSession:       (id) => set({ sessionId: id }),
      toggleChat:       ()   => set(s => ({ isOpen: !s.isOpen })),
      openChat:         ()   => set({ isOpen: true }),
      addMessage:       (msg) => set(s => ({ messages: [...s.messages, msg] })),

      // Streaming: append token to last message
      updateMessage:    (id, content) => set(s => ({
        messages: s.messages.map(m =>
          m.id === id ? { ...m, content: m.content + content } : m
        )
      })),

      clearMessages:    () => set({ messages: [], sessionId: null }),

      // Session management
      saveCurrentSession: () => { /* Save current messages to sessions[] */ },
      loadSession:        (id) => { /* Load messages from sessions[] */ },
      deleteSession:      (id) => { /* Remove from sessions[] */ },
      startNewChat:       () => { /* Clear current + start fresh */ },
    }),
    { name: 'chat-storage' }
  )
);
```

---

## B17. Frontend — ChatPage.jsx (Full Page)

**File:** `medisync-frontend/src/pages/user/ChatPage.jsx` (1,351 lines)

### 3-Panel Layout

```
┌──────────────┬───────────────────────────────┬──────────────┐
│   LEFT       │         CENTER                │    RIGHT     │
│   (272px)    │         (flex)                 │    (320px)   │
│              │                               │              │
│ Chat History │   Messages                    │ Context Panel│
│ Panel        │   ┌─────────────────────┐     │              │
│              │   │ System: Welcome!    │     │ Session Info │
│ [New Chat]   │   │ User: I need meds  │     │ Order Status │
│              │   │ AI: Sure! Here are │     │ Cart Items   │
│ Session 1    │   │   available...     │     │ Extracted    │
│ Session 2    │   │ [typing...]        │     │ Medicines    │
│ Session 3    │   └─────────────────────┘     │              │
│              │                               │              │
│              │   ┌─────────────────────┐     │              │
│              │   │ 🎤 📎 Type message… │     │              │
│              │   └─────────────────────┘     │              │
└──────────────┴───────────────────────────────┴──────────────┘
```

### Key Features

| Feature | Implementation |
|---------|---------------|
| Auto-session | Creates fresh session on mount via `chatService.startSession()` |
| Streaming | `doStreamMessage()` → `chatService.streamMessage()` with live token append |
| Voice input | Web Speech API (`SpeechRecognition`) — mic button in input bar |
| Prescription upload | Upload modal → `prescriptionService.upload()` → attaches to session |
| Interactive order flow | `useOrderFlow()` hook from `ChatOrderFlow.jsx` — 10-step UI |
| Message types | `MessageTypeRenderer` handles: text, medicine_extraction, safety_result, order_summary, prescription_required |
| Session management | Save/load/delete sessions, new chat |
| Order progress | Right sidebar tracks flow steps visually |
| Auth check | Order-related messages require login |

### Message Send Flow

```jsx
const handleSend = async () => {
  const userMessage = { role: 'user', content: message, id: Date.now() };
  addMessage(userMessage);
  setMessage('');

  // Create placeholder for streaming response
  const assistantId = Date.now() + 1;
  addMessage({ role: 'assistant', content: '', id: assistantId });

  await chatService.streamMessage({
    sessionId,
    message: message,
    onDelta: (token) => updateMessage(assistantId, token),  // Append each token
    onDone:  (fullText) => { /* Finalize the message */ },
    onError: (err) => { /* Show error toast */ }
  });
};
```

---

## B18. Frontend — ChatOrderFlow.jsx (10-Step Interactive Order)

**File:** `medisync-frontend/src/components/chat/ChatOrderFlow.jsx` (808 lines)

### 10 Steps

| # | Step | Component | What Happens |
|---|------|-----------|--------------|
| 1 | `GREETING` | `GreetingOptions` | 3 buttons: Order Medicine / Platform Issue / Other Questions |
| 2 | `MEDICINE_SELECT` | `MedicineSelectOptions` | 3 featured medicines + "Other/search" button |
| 3 | `MEDICINE_SEARCH` | `MedicineSearchResults` | Live search against inventory API |
| 4 | `QUANTITY` | `QuantitySelector` | +/- quantity picker |
| 5 | `CART_REVIEW` | `CartReview` | Items list, remove, "Add Another Medicine", checkout button |
| 6 | `ADDRESS` | `AddressForm` | Street, city, state, pincode, phone |
| 7 | `DELIVERY` | `DeliveryOptionSelector` | Standard (FREE) / Express (₹50) / Same Day (₹100) |
| 8 | `PAYMENT` | `PaymentMethodSelector` | Razorpay (online) / COD |
| 9 | `SUMMARY` | `OrderSummary` | Items + subtotal + GST 12% + delivery + total |
| 10 | `POST_ORDER` | `PostOrderActions` | View Orders / Continue Shopping / Track / Invoice |

### `useOrderFlow()` Hook

```javascript
export const useOrderFlow = () => {
  const [step, setStep] = useState(STEPS.GREETING);
  const [cart, setCart] = useState([]);
  const [address, setAddress] = useState({});
  const [deliveryOption, setDeliveryOption] = useState('standard');
  const [paymentMethod, setPaymentMethod] = useState('razorpay');
  const [orderResult, setOrderResult] = useState(null);
  const cartStore = useCartStore();

  return {
    step, cart, address, deliveryOption, paymentMethod, orderResult,

    // Step handlers
    handleGreetingChoice,    // → MEDICINE_SELECT or AI conversation
    handleMedicineSelect,    // → QUANTITY
    handleMedicineSearch,    // API: searchMedicines(query)
    handleQuantityConfirm,   // → CART_REVIEW
    handleAddMore,           // → MEDICINE_SELECT
    handleRemoveFromCart,    // Remove item
    handleCheckout,          // → ADDRESS
    handleAddressSubmit,     // → DELIVERY
    handleDeliverySelect,    // → PAYMENT
    handlePaymentSelect,     // → SUMMARY
    handlePlaceOrder,        // API: createOrder → Razorpay → POST_ORDER
    handleContinueShopping,  // → GREETING (reset)
  };
};
```

### Razorpay Payment Integration

```javascript
const handlePlaceOrder = async () => {
  // 1. Create order on backend
  const order = await orderAutomationService.createOrder({
    items: cart,
    shippingAddress: address,
    paymentMethod,
    deliveryOption
  });

  if (paymentMethod === 'razorpay') {
    // 2. Open Razorpay checkout
    const options = {
      key: import.meta.env.VITE_RAZORPAY_KEY_ID,   // rzp_test_SK3yNBLIFAKi90
      amount: order.totalAmount * 100,               // paise
      currency: 'INR',
      name: 'KlugMed',
      order_id: order.razorpayOrderId,
      handler: async (response) => {
        // 3. Confirm payment
        await orderAutomationService.confirmPayment({
          orderId: order._id,
          razorpay_payment_id: response.razorpay_payment_id,
          razorpay_order_id: response.razorpay_order_id,
          razorpay_signature: response.razorpay_signature
        });
        setStep(STEPS.POST_ORDER);
      }
    };
    new Razorpay(options).open();
  } else {
    // COD: go directly to POST_ORDER
    setStep(STEPS.POST_ORDER);
  }
};
```

---

## B19. Frontend — ChatbotWidget.jsx (Floating Bubble)

**File:** `medisync-frontend/src/components/layout/ChatbotWidget.jsx` (629 lines)

### Differences from ChatPage

| Aspect | ChatPage | ChatbotWidget |
|--------|----------|---------------|
| Layout | Full page, 3 panels | Floating bubble (bottom-right) |
| Purpose | Complete ordering + support | Support/questions only |
| Order flow | Full 10-step ordering | **Redirects to /chat** for orders |
| Theme | Light | Dark (gray-900) |
| Auth | Required for orders | Required for all interactions |
| Available on | `/chat` route only | **All pages** |
| Streaming | Yes (SSE) | Yes (SSE) |
| Voice | Yes (Web Speech API) | Yes (Web Speech API) |
| Prescription | Yes (upload modal) | Yes (upload modal) |
| Image upload | Yes | Yes |

### Quick Action Buttons

```
[Platform Issue]  [Track Order]  [Account Help]  [Payment Issue]
```

### Auto-Session Recovery

```javascript
useEffect(() => {
  // If session expired or abandoned, automatically create a new one
  if (sessionError || !sessionId) {
    const newSession = await chatService.startSession();
    setSession(newSession.sessionId);
  }
}, [sessionError]);
```

---

## B20. Frontend — Chat History Panel

**File:** `medisync-frontend/src/components/chat/ChatHistoryPanel.jsx`

Left sidebar in ChatPage. Features:
- **New Chat** button — starts fresh session
- **Session list** — shows saved sessions from Zustand store (localStorage)
- Each session shows: message count, date, preview of last message
- **Click** to load past session
- **Delete** button per session

---

## B21. Frontend — Order Automation Service

**File:** `medisync-frontend/src/services/orderAutomation.service.js`

API methods used by the order flow:

```javascript
export const orderAutomationService = {
  // Medicine discovery
  searchMedicines:    (query) => api.get(`/medicines/search?q=${query}`),
  getAllMedicines:     ()      => api.get('/medicines'),
  getFeaturedMedicines: ()    => api.get('/medicines/featured'),

  // Stock check
  checkStock: (medicineId, quantity) =>
    api.post('/medicines/check-stock', { medicineId, quantity }),

  // Order creation
  createOrder: (data) =>
    api.post('/orders', data),
  // data = { items, shippingAddress, paymentMethod, deliveryOption }

  // Payment confirmation
  confirmPayment: (data) =>
    api.post('/orders/confirm-payment', data),
  // data = { orderId, razorpay_payment_id, razorpay_order_id, razorpay_signature }
};
```

---

## B22. End-to-End Flow Diagrams

### Flow 1: Text Chat (Streaming)

```
1. User types message in ChatPage input bar
2. handleSend() adds user message to local state
3. Creates placeholder assistant message (empty content)
4. chatService.streamMessage({ sessionId, message })
   → fetch POST /api/v1/chat/stream (ReadableStream)

5. Backend chatController.sendMessageStream():
   a. Save user message to MongoDB ChatSession
   b. Get last 12 messages from conversationHistory
   c. Build system prompt:
      - Conversation Agent rules (pharmacy-only, 80 words max)
      - Website Context (live inventory, categories, popular meds from DB)
      - Cart context (medicines extracted from session)
   d. groqService.streamMessage() → POST http://localhost:11434/api/chat
   e. Ollama Mistral generates tokens one by one
   f. Each token: res.write('data: {"type":"delta","content":"..."}\n\n')
   g. When done: save full response to MongoDB, send done event

6. Frontend receives SSE events:
   - onDelta(token): append to placeholder message → live typing effect
   - onDone(fullText): finalize message, enable input

7. After response complete:
   a. medicineExtractionAgent.extractFromText(userMessage)
      → LLM extracts structured medicine data
   b. If medicines found → safetyAgent.checkOrderSafety()
      → Checks drug interactions, Rx requirements
   c. Session context updated with extractedMedicines + safetyAssessment
```

### Flow 2: Voice Chat

```
1. User clicks 🎤 mic button → Web Speech API starts listening
2. User speaks → Browser transcribes to text
3. Transcribed text sent as regular message (streaming path)
4. If Piper TTS available (port 5002):
   → Backend also generates WAV audio of response
   → Browser plays audio → user hears the response
5. If Piper not available → text-only response
```

### Flow 3: In-Chat Order (10 Steps)

```
Step 1: GREETING
   User clicks "Order Medicine" → setStep(MEDICINE_SELECT)

Step 2: MEDICINE_SELECT
   Shows 3 featured medicines from API + "Search" button
   User clicks a medicine → setStep(QUANTITY)
   User clicks "Search" → setStep(MEDICINE_SEARCH)

Step 3: MEDICINE_SEARCH (if searching)
   User types medicine name → orderAutomationService.searchMedicines(query)
   Results from inventory displayed → user selects → setStep(QUANTITY)

Step 4: QUANTITY
   User selects quantity with +/- buttons → setStep(CART_REVIEW)

Step 5: CART_REVIEW
   Shows cart items, prices, subtotal
   Options: "Add Another Medicine" → back to Step 2
            "Checkout" → setStep(ADDRESS)
            "Remove" → remove item from cart

Step 6: ADDRESS
   Form: street, city, state, pincode, phone
   Submit → setStep(DELIVERY)

Step 7: DELIVERY
   Standard (FREE, 3-5 days) | Express (₹50, 1-2 days) | Same Day (₹100)
   Select → setStep(PAYMENT)

Step 8: PAYMENT
   Razorpay (online) | Cash on Delivery
   Select → setStep(SUMMARY)

Step 9: SUMMARY
   Items + subtotal + GST (12%) + delivery fee = total
   "Place Order" button → createOrder API → Razorpay popup (if online)
   → confirmPayment API → setStep(POST_ORDER)

Step 10: POST_ORDER
   Buttons: View Orders | Continue Shopping | Track Order | View Invoice
```

---

## B23. Testing the Chatbot Feature

### 1. Verify Ollama is Running

```bash
# Check if Ollama is accessible
curl http://localhost:11434/api/tags

# Expected: { "models": [{ "name": "mistral:latest", ... }] }

# Quick test chat
curl http://localhost:11434/api/chat -d '{
  "model": "mistral",
  "messages": [{"role":"user","content":"Hello"}],
  "stream": false
}'
```

### 2. Test Chat API

```bash
# Login first
TOKEN=$(curl -s -X POST http://localhost:5000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"testuser@gmail.com","password":"Test@123"}' \
  | jq -r '.token')

# Start session
curl -X POST http://localhost:5000/api/v1/chat/start \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json"

# Send message (non-streaming)
curl -X POST http://localhost:5000/api/v1/chat/message \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"sessionId":"YOUR_SESSION_ID","message":"I need Paracetamol"}'

# Get chat history
curl http://localhost:5000/api/v1/chat/history \
  -H "Authorization: Bearer $TOKEN"
```

### 3. Test Voice Services (Optional)

```bash
# Piper TTS health
curl http://localhost:5002/

# Whisper STT health
curl http://localhost:5003/

# Test TTS
curl -X POST http://localhost:5002/synthesize \
  -H "Content-Type: application/json" \
  -d '{"text":"Hello, welcome to KlugMed pharmacy"}' \
  --output test.wav
```

---

---

# ═══════════════════════════════════════════════════════
# PART C — SHARED SETUP
# ═══════════════════════════════════════════════════════

---

## C1. Complete .env Template

Create `.env` in project root (`c:\Dr.Engineer\.env`):

```env
# ═══════════════════════════════════════
# SERVER
# ═══════════════════════════════════════
NODE_ENV=development
PORT=5000
API_VERSION=v1

# ═══════════════════════════════════════
# DATABASE (MongoDB Atlas)
# ═══════════════════════════════════════
MONGODB_URI=mongodb+srv://YOUR_USER:YOUR_PASS@cluster0.xxxxx.mongodb.net/pharmacy_management?retryWrites=true&w=majority

# ═══════════════════════════════════════
# JWT AUTHENTICATION
# ═══════════════════════════════════════
JWT_ACCESS_SECRET=your-secret-key-here
JWT_ACCESS_EXPIRE=30m
JWT_REFRESH_SECRET=your-refresh-secret-here
JWT_REFRESH_EXPIRE=7d
SESSION_SECRET=your-session-secret

# ═══════════════════════════════════════
# GOOGLE GEMINI (Prescription OCR)
# ═══════════════════════════════════════
GEMINI_API_KEY=AIzaSy...your-key-here
# Get free key: https://aistudio.google.com/apikey
# Free tier: 15 req/min, 1,500 req/day

# ═══════════════════════════════════════
# OLLAMA (Local LLM for Chatbot)
# ═══════════════════════════════════════
OLLAMA_URL=http://localhost:11434
OLLAMA_MODEL=mistral
# Alternatives: llama3.2 (3B lighter), llama3.1:8b (higher quality)

# ═══════════════════════════════════════
# CLOUDINARY (Image Upload — Optional)
# ═══════════════════════════════════════
CLOUDINARY_CLOUD_NAME=your-cloud-name
CLOUDINARY_API_KEY=your-api-key
CLOUDINARY_API_SECRET=your-api-secret

# ═══════════════════════════════════════
# RAZORPAY (Payment Gateway)
# ═══════════════════════════════════════
RAZORPAY_KEY_ID=rzp_test_...
RAZORPAY_KEY_SECRET=...
RAZORPAY_WEBHOOK_SECRET=...

# ═══════════════════════════════════════
# EMAIL (SMTP)
# ═══════════════════════════════════════
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your-email@gmail.com
EMAIL_PASSWORD=your-app-password
EMAIL_FROM=your-email@gmail.com

# ═══════════════════════════════════════
# PIPER TTS (Voice Responses — Optional)
# ═══════════════════════════════════════
TTS_URL=http://localhost:5002
TTS_PORT=5002
TTS_VOICE=en_US-lessac-medium

# ═══════════════════════════════════════
# WHISPER STT (Voice Transcription — Optional)
# ═══════════════════════════════════════
WHISPER_URL=http://localhost:5003
WHISPER_PORT=5003
WHISPER_MODEL=base
WHISPER_LANGUAGE=en

# ═══════════════════════════════════════
# TWILIO (WhatsApp — Optional)
# ═══════════════════════════════════════
TWILIO_ACCOUNT_SID=AC...
TWILIO_AUTH_TOKEN=...
TWILIO_PHONE_NUMBER=whatsapp:+14155238886
TWILIO_WHATSAPP_NUMBER=whatsapp:+14155238886

# ═══════════════════════════════════════
# ELEVENLABS (Cloud TTS Fallback — Optional)
# ═══════════════════════════════════════
ELEVENLABS_API_KEY=sk_...
ELEVENLABS_MODEL=eleven_multilingual_v2
ELEVENLABS_VOICE_ID=21m00Tcm4TlvDq8ikWAM

# ═══════════════════════════════════════
# FRONTEND
# ═══════════════════════════════════════
FRONTEND_URL=http://localhost:5173
CORS_ORIGIN=http://localhost:3000
```

Create `medisync-frontend/.env`:

```env
VITE_API_BASE_URL=http://localhost:5000/api/v1
VITE_UPLOADS_URL=http://localhost:5000/uploads
VITE_RAZORPAY_KEY_ID=rzp_test_SK3yNBLIFAKi90
```

---

## C2. Start All Services

### Option A: Manual Start (Step by Step)

```powershell
# Terminal 1 — MongoDB Atlas (no local action needed — it's cloud)

# Terminal 2 — Ollama (if not already running as service)
ollama serve

# Terminal 3 — Main Backend (port 5000)
cd c:\Dr.Engineer
npm run dev

# Terminal 4 — Frontend (port 5173)
cd c:\Dr.Engineer\medisync-frontend
npm run dev

# Terminal 5 — Piper TTS (port 5002) — OPTIONAL for voice
cd c:\Dr.Engineer
.venv\Scripts\python.exe -m piper.http_server --port 5002

# Terminal 6 — Whisper STT (port 5003) — OPTIONAL for voice
cd c:\Dr.Engineer
.venv\Scripts\python.exe automation\whisper_server.py
```

### Option B: PowerShell Script (start-all.ps1)

```powershell
cd c:\Dr.Engineer
.\start-all.ps1
```

This starts all services automatically in separate terminals.

### Verify All Services

```powershell
# Quick port check
@(5000, 5173, 11434, 5002, 5003) | ForEach-Object {
  $p = $_
  try {
    $tcp = [System.Net.Sockets.TcpClient]::new()
    $tcp.Connect("127.0.0.1", $p)
    $tcp.Close()
    Write-Host "Port $p : OPEN" -ForegroundColor Green
  } catch {
    Write-Host "Port $p : CLOSED" -ForegroundColor Red
  }
}
```

Expected output:
```
Port 5000  : OPEN    ← Backend API
Port 5173  : OPEN    ← Frontend (Vite)
Port 11434 : OPEN    ← Ollama LLM
Port 5002  : OPEN    ← Piper TTS (optional)
Port 5003  : OPEN    ← Whisper STT (optional)
```

---

## C3. Quick Verification Checklist

### Prescription Feature 

| # | Check | Command/URL | Expected |
|---|-------|-------------|----------|
| 1 | Backend running | `curl http://localhost:5000/api/v1/health` | `{ status: "ok" }` |
| 2 | Gemini API | Check `.env` has `GEMINI_API_KEY` | Key starts with `AIzaSy` |
| 3 | Upload dir exists | `Test-Path uploads/prescriptions` | `True` |
| 4 | Upload works | Upload via UI or cURL | Returns `prescriptionId` |
| 5 | Analyze works | Click "Analyze" on uploaded prescription | Returns medicines + confidence |
| 6 | Cart auto-fill | After analysis, check cart | Matched medicines added |
| 7 | Pharmacist review | Login as pharmacist → Review page | Pending prescriptions visible |
| 8 | Frontend page | `http://localhost:5173/prescriptions` | Upload + grid visible |

### Chatbot Feature

| # | Check | Command/URL | Expected |
|---|-------|-------------|----------|
| 1 | Backend running | `curl http://localhost:5000/api/v1/health` | `{ status: "ok" }` |
| 2 | Ollama running | `curl http://localhost:11434/api/tags` | Lists `mistral` model |
| 3 | Chat start | `POST /api/v1/chat/start` with token | Returns `sessionId` |
| 4 | Chat message | `POST /api/v1/chat/message` | Returns AI response |
| 5 | Streaming | `POST /api/v1/chat/stream` | SSE events with tokens |
| 6 | Order flow | Click "Order Medicine" in chat | 10-step interactive flow works |
| 7 | ChatPage UI | `http://localhost:5173/chat` | 3-panel layout visible |
| 8 | ChatWidget | Any page → bottom-right bubble | Opens chat popup |
| 9 | Voice (optional) | Click mic → speak | Text appears in input |
| 10 | Piper TTS (optional) | `curl http://localhost:5002/` | Server responds |

---

## COMPLETE FILE MAP

### Prescription Feature Files

| File | Lines | Purpose |
|------|-------|---------|
| `src/models/Prescription.js` | ~100 | MongoDB schema (26 fields) |
| `src/controllers/prescriptionController.js` | 576 | 6 functions (upload, analyze, cart-fill) |
| `src/controllers/pharmacistController.js` | ~200 | 3 functions (review, verify, reject) |
| `src/routes/prescriptionRoutes.js` | ~30 | 6 user endpoints |
| `src/routes/pharmacistRoutes.js` | ~50 | 5 pharmacist endpoints |
| `src/middleware/upload.js` | ~60 | Multer disk storage config |
| `src/config/cloudinary.js` | ~40 | Cloud upload helpers |
| `medisync-frontend/src/services/prescription.service.js` | ~15 | API client |
| `medisync-frontend/src/services/pharmacist.service.js` | ~50 | Pharmacist API client |
| `medisync-frontend/src/pages/user/PrescriptionsPage.jsx` | 399 | Upload + grid + analysis UI |
| `medisync-frontend/src/pages/pharmacist/PrescriptionsReviewPage.jsx` | 454 | Review + validate/reject UI |
| `medisync-frontend/src/stores/cartStore.js` | ~100 | Prescription tracking in cart |
| `server.js` (line 54, 71) | — | Static serving + route mount |

### Chatbot Feature Files

| File | Lines | Purpose |
|------|-------|---------|
| `src/models/ChatSession.js` | 234 | MongoDB schema (TTL) |
| `src/controllers/chatController.js` | 658 | 12 functions (message, stream, voice, order) |
| `src/routes/chatRoutes.js` | ~30 | 12 endpoints |
| `src/services/conversationAgent.js` | ~200 | Main chat brain + system prompt |
| `src/services/medicineExtractionAgent.js` | ~150 | Extract medicines from text |
| `src/services/safetyAgent.js` | ~200 | Drug interaction checker |
| `src/services/groqService.js` | ~150 | Ollama/LLM interface |
| `src/services/websiteContextService.js` | ~100 | RAG: live inventory injection |
| `src/services/chatSessionService.js` | ~200 | Session CRUD |
| `src/services/ollamaTTSService.js` | ~100 | Piper TTS + Whisper STT pipeline |
| `medisync-frontend/src/services/chat.service.js` | ~50 | API client (includes SSE streaming) |
| `medisync-frontend/src/services/orderAutomation.service.js` | ~30 | Order API client |
| `medisync-frontend/src/stores/chatStore.js` | ~80 | Zustand store (localStorage persist) |
| `medisync-frontend/src/pages/user/ChatPage.jsx` | 1,351 | Full-page 3-panel chat UI |
| `medisync-frontend/src/components/chat/ChatOrderFlow.jsx` | 808 | 10-step order flow + useOrderFlow hook |
| `medisync-frontend/src/components/chat/ChatHistoryPanel.jsx` | ~100 | Session history sidebar |
| `medisync-frontend/src/components/layout/ChatbotWidget.jsx` | 629 | Floating chat bubble |
| `server.js` (line 83) | — | Route mount |

---

> **Total backend files:** 17 files | **Total frontend files:** 13 files | **Total lines:** ~6,000+
