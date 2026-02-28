const express = require('express');
const router = express.Router();
const {
  getAllMedicines,
  searchMedicines,
  getMedicineById,
  getAlternatives,
  checkInteractions,
  extractFromText,
  extractMedicinesFromMessage
} = require('../controllers/medicineController');
const { authenticate } = require('../middleware/auth');

/**
 * @route   GET /api/v1/medicines
 * @desc    Get all medicines with pagination and filters
 * @access  Public
 */
router.get('/', getAllMedicines);

/**
 * @route   GET /api/v1/medicines/search
 * @desc    Search medicines by name or generic name
 * @access  Public
 */
router.get('/search', searchMedicines);

/**
 * @route   GET /api/v1/medicines/:id
 * @desc    Get single medicine by ID
 * @access  Public
 */
router.get('/:id', getMedicineById);

/**
 * @route   GET /api/v1/medicines/:id/alternatives
 * @desc    Get alternative medicines
 * @access  Public
 */
router.get('/:id/alternatives', getAlternatives);

/**
 * @route   POST /api/v1/medicines/check-interactions
 * @desc    Check drug interactions for multiple medicines
 * @access  Private (requires authentication)
 */
router.post('/check-interactions', authenticate, checkInteractions);

/**
 * @route   POST /api/v1/medicines/extract
 * @desc    Extract medicines from natural language text
 * @access  Private (requires authentication)
 */
router.post('/extract', authenticate, extractFromText);

/**
 * @route   POST /api/v1/medicines/extract-from-message
 * @desc    Extract medicines from pre-extracted names (Agent API)
 * @access  Private (requires authentication)
 */
router.post('/extract-from-message', authenticate, extractMedicinesFromMessage);

module.exports = router;
