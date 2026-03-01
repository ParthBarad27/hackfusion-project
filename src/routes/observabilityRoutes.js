const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const {
  getTraces,
  getTraceById,
  getSessionTraces
} = require('../controllers/observabilityController');
const { getAgentWorkflow } = require('../controllers/agentWorkflowController');
const { getLiveActivity } = require('../middleware/apiActivityTracker');

// Prompt 75: Observability Routes

// Get all traces with filters (requires auth, pharmacist/admin)
router.get('/traces', protect, getTraces);

// Get specific trace by ID (requires auth, pharmacist/admin)
router.get('/traces/:id', protect, getTraceById);

// Get all traces for a session (requires auth, pharmacist/admin)
router.get('/sessions/:sessionId', protect, getSessionTraces);

// Agent workflow analytics dashboard (public)
router.get('/agent-workflow', getAgentWorkflow);

// Live API activity feed (public — for the dashboard)
router.get('/live-activity', (_req, res) => {
  try {
    const data = getLiveActivity();
    res.json({ success: true, data });
  } catch (err) {
    res.status(500).json({ success: false, error: { message: err.message } });
  }
});

module.exports = router;
