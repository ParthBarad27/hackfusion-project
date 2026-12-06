const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const prescriptionController = require('../controllers/prescriptionController');
const Prescription = require('../models/Prescription');
const Cart = require('../models/Cart');
const User = require('../models/User');
const { createNotification } = require('../services/notificationService');
const { uploadToCloudinary } = require('../config/cloudinary');
const { authenticate, requireRole } = require('../middleware/auth');
const { uploadPrescription } = require('../middleware/upload');
const { processPrescriptionImage } = require('../services/prescriptionOcrService');

async function upsertAvailableToCart(userId, availableItems = []) {
  if (!Array.isArray(availableItems) || availableItems.length === 0) {
    return { added: [], notFound: [] };
  }

  let cart = await Cart.findOne({ userId });
  if (!cart) {
    cart = new Cart({ userId, items: [] });
  }

  const added = [];
  const notFound = [];

  for (const item of availableItems) {
    if (!item?.medicineId) {
      notFound.push(item?.prescriptionName || 'Unknown medicine');
      continue;
    }

    const qty = Number(item.quantity || 1);
    const idx = cart.items.findIndex(
      (i) => i.medicineId.toString() === item.medicineId.toString()
    );

    if (idx >= 0) {
      cart.items[idx].quantity += qty;
    } else {
      cart.items.push({
        medicineId: item.medicineId,
        quantity: qty,
        price: Number(item.price || 0),
        dosage: item.dosage || '',
        frequency: item.frequency || '',
      });
    }

    added.push({
      name: item.matchedName || item.prescriptionName || 'Medicine',
      qty,
      price: Number(item.price || 0),
    });
  }

  await cart.save();
  return { added, notFound };
}

// All routes require authentication and user role
router.use(authenticate);
router.use(requireRole('user'));

// ── Chat-based Prescription OCR (inline image → extract → match → dosage) ──
// POST /api/v1/prescriptions/chat-ocr
router.post('/chat-ocr', async (req, res) => {
  try {
    const { image, mimeType } = req.body;
    if (!image) {
      return res.status(400).json({ success: false, error: 'No image data provided. Send base64 image in "image" field.' });
    }

    const safeMimeType = mimeType || 'image/jpeg';
    const extMap = {
      'image/jpeg': '.jpg',
      'image/jpg': '.jpg',
      'image/png': '.png',
      'image/webp': '.webp',
    };
    const ext = extMap[safeMimeType] || '.jpg';

    const uploadDir = path.join(process.cwd(), 'uploads', 'prescriptions');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }

    const fileName = `chat-rx-${req.user.id}-${Date.now()}${ext}`;
    const localFilePath = path.join(uploadDir, fileName);
    fs.writeFileSync(localFilePath, Buffer.from(image, 'base64'));

    let storedFileUrl = `/uploads/prescriptions/${fileName}`;
    let cloudinaryPublicId = null;
    if (process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET) {
      try {
        const cloudinaryResult = await uploadToCloudinary(localFilePath, {
          folder: 'klugmed/prescriptions/chat-ocr',
          resource_type: 'image',
          use_filename: true,
          unique_filename: true,
        });
        if (cloudinaryResult?.secure_url) {
          storedFileUrl = cloudinaryResult.secure_url;
          cloudinaryPublicId = cloudinaryResult.public_id || null;
        }
      } catch (cloudErr) {
        console.error('[PrescriptionOCR] Cloudinary upload failed, using local file URL:', cloudErr.message);
      }
    }

    const result = await processPrescriptionImage(image, mimeType || 'image/jpeg');

    const prescription = await Prescription.create({
      userId: req.user.id,
      fileUrl: storedFileUrl,
      cloudinary_public_id: cloudinaryPublicId,
      fileName,
      fileType: safeMimeType,
      extractedData: {
        doctorName: result?.doctor || null,
        doctorAddress: result?.doctorAddress || null,
        registrationNo: result?.registrationNo || null,
        hospitalName: result?.hospitalName || null,
        date: result?.issueDate ? new Date(result.issueDate) : new Date(),
        medicines: [
          ...(result?.available || []).map((m) => ({
            medicineId: m.medicineId || null,
            name: m.matchedName || m.prescriptionName,
            dosage: m.dosage || '',
            frequency: m.frequency || '',
            duration: m.duration || '',
            quantity: m.quantity || 1,
            brandName: m.prescriptionName || '',
            prescriptionType: m.prescriptionRequired ? 'Prescription' : 'OTC',
            form: m.form || 'tablet',
            strength: m.dosage || '',
          })),
          ...(result?.unavailable || []).map((m) => ({
            name: m.prescriptionName || m.matchedName || 'Unknown',
            dosage: m.dosage || '',
            frequency: m.frequency || '',
            duration: m.duration || '',
            quantity: m.quantity || 1,
            brandName: m.prescriptionName || '',
            prescriptionType: 'Prescription',
            form: m.form || 'tablet',
            strength: m.dosage || '',
          })),
        ],
        signaturePresent: Boolean(result?.signaturePresent),
        stampPresent: Boolean(result?.stampPresent),
        rawOcrText: result?.doctorNotes || '',
      },
      confidenceScore: Number(result?.validation?.confidenceScore || 0),
      validationStatus: result?.validation?.validationStatus || 'manual_review_required',
      validated: Boolean(result?.validation?.canProceedToNextStep),
      expiresAt: (() => {
        const d = new Date();
        d.setMonth(d.getMonth() + 6);
        return d;
      })(),
      isActive: true,
    });

    let cartAutoFill = { added: [], notFound: [] };
    if (result?.validation?.canProceedToNextStep) {
      cartAutoFill = await upsertAvailableToCart(req.user.id, result?.available || []);
    }

    if (result?.validation?.requiredManualReview) {
      try {
        const pharmacists = await User.find({ role: 'pharmacist', isActive: true }).select('_id');
        for (const pharmacist of pharmacists) {
          await createNotification(
            pharmacist._id,
            'prescription_uploaded',
            'Prescription Requires Manual Approval',
            `A new chat prescription has been flagged for manual review and approval.`,
            {
              prescriptionId: prescription._id,
              actionUrl: '/pharmacist/prescriptions',
              priority: 'high',
            }
          );
        }
      } catch (notifyErr) {
        console.error('[PrescriptionOCR] pharmacist notification failed:', notifyErr.message);
      }
    }

    return res.json({
      success: true,
      data: {
        ...result,
        prescriptionId: prescription._id,
        validationStatus: prescription.validationStatus,
        cartAutoFill,
      },
    });
  } catch (err) {
    console.error('[PrescriptionOCR] chat-ocr error:', err.message);
    return res.status(500).json({ success: false, error: err.message });
  }
});

// Prompt 36: Prescription Routes (User Access)
// POST /api/v1/prescriptions/upload - Upload prescription
router.post(
  '/upload',
  uploadPrescription,
  prescriptionController.uploadPrescription
);

// GET /api/v1/prescriptions - Get all prescriptions for current user
router.get('/', prescriptionController.getMyPrescriptions);

// GET /api/v1/prescriptions/:id - Get single prescription
router.get('/:id', prescriptionController.getPrescriptionById);

// POST /api/v1/prescriptions/:id/analyze - Analyze prescription (OCR + AI extraction)
router.post('/:id/analyze', prescriptionController.analyzePrescription);

// GET /api/v1/prescriptions/:id/validation - Get validation status
router.get('/:id/validation', prescriptionController.getPrescriptionValidation);

// DELETE /api/v1/prescriptions/:id - Delete prescription (soft delete)
router.delete('/:id', prescriptionController.deletePrescription);

module.exports = router;
