const express = require('express');
const router = express.Router();
const prescriptionController = require('../controllers/prescriptionController');
const { authenticate, requireRole } = require('../middleware/auth');
const { uploadPrescription } = require('../middleware/upload');

// All routes require authentication and user role
router.use(authenticate);
router.use(requireRole('user'));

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
