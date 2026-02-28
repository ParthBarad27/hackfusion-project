const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const {
  getTraces,
  getTraceById,
  getSessionTraces
} = require('../controllers/observabilityController');

// Prompt 75: Observability Routes

// Get all traces with filters (requires auth, pharmacist/admin)
router.get('/traces', protect, getTraces);

// Get specific trace by ID (requires auth, pharmacist/admin)
router.get('/traces/:id', protect, getTraceById);

// Get all traces for a session (requires auth, pharmacist/admin)
router.get('/sessions/:sessionId', protect, getSessionTraces);

module.exports = router;
