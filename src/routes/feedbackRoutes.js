const express = require('express');
const router = express.Router();
const feedbackController = require('../controllers/feedbackController');
const { authenticate, requireRole } = require('../middleware/auth');

// Prompt 50: Feedback Routes
// All routes require authentication and user role
router.use(authenticate);
router.use(requireRole('user'));

// POST /api/v1/feedback/medicine - Submit medicine feedback
router.post('/medicine', feedbackController.submitMedicineFeedback);

// GET /api/v1/feedback/pending - Get pending feedback requests
router.get('/pending', feedbackController.getPendingFeedbackRequests);

// POST /api/v1/feedback/side-effects - Report side effects
router.post('/side-effects', feedbackController.reportSideEffects);

// GET /api/v1/feedback/history - Get feedback history
router.get('/history', feedbackController.getFeedbackHistory);

module.exports = router;
