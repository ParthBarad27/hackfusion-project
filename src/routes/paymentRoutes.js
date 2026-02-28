const express = require('express');
const router = express.Router();
const paymentController = require('../controllers/paymentController');
const { authenticate, requireRole } = require('../middleware/auth');
const { rawBodyParser } = require('../middleware/webhook');

// Prompt 45: Payment Routes

// POST /api/v1/payments/create-order - Create payment intent
router.post(
  '/create-order',
  authenticate,
  requireRole('user'),
  paymentController.createPaymentOrder
);

// POST /api/v1/payments/verify - Verify payment
router.post(
  '/verify',
  authenticate,
  requireRole('user'),
  paymentController.verifyPayment
);

// POST /api/v1/payments/webhook - Razorpay webhook (NO AUTH - Raw body required)
router.post('/webhook', rawBodyParser, paymentController.paymentWebhook);

// GET /api/v1/payments/:orderId/status - Get payment status
router.get(
  '/:orderId/status',
  authenticate,
  requireRole('user'),
  paymentController.getPaymentStatus
);

module.exports = router;
