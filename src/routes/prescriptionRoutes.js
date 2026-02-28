const express = require('express');
const router = express.Router();
const prescriptionController = require('../controllers/prescriptionController');
const { authenticate, requireRole } = require('../middleware/auth');
const { uploadPrescription } = require('../middleware/upload');
const { processPrescriptionImage } = require('../services/prescriptionOcrService');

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
    const result = await processPrescriptionImage(image, mimeType || 'image/jpeg');
    return res.json({ success: true, data: result });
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
