const express = require('express');
const router = express.Router();
const refillController = require('../controllers/refillController');
const { authenticate, requireRole } = require('../middleware/auth');

// Prompt 50: Refill Routes
// All routes require authentication and user role
router.use(authenticate);
router.use(requireRole('user'));

// GET /api/v1/refills/predictions - Get refill predictions
router.get('/predictions', refillController.getRefillPredictions);

// GET /api/v1/refills/notifications - Get refill notifications
router.get('/notifications', refillController.getRefillNotifications);

// GET /api/v1/refills/history - Get refill history
router.get('/history', refillController.getRefillHistory);

// PUT /api/v1/refills/:id/snooze - Snooze refill reminder
router.put('/:id/snooze', refillController.snoozeRefill);

// POST /api/v1/refills/:id/accept - Accept refill suggestion
router.post('/:id/accept', refillController.acceptRefill);

// DELETE /api/v1/refills/:id - Dismiss refill notification
router.delete('/:id', refillController.dismissRefill);

module.exports = router;
