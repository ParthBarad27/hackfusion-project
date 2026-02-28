const express = require('express');
const router = express.Router();
const webhookController = require('../controllers/webhookController');

// Prompt 70: Webhook Routes (NO AUTH - these are called by external systems)

// POST /api/v1/webhooks/n8n/emailbot - Proxy to n8n emailbot (avoids browser CORS)
router.post('/n8n/emailbot', webhookController.proxyEmailbot);

// POST /api/v1/webhooks/n8n/order-confirmed - Handle n8n order confirmation callback
router.post('/n8n/order-confirmed', webhookController.handleOrderConfirmed);

// POST /api/v1/webhooks/n8n/refill-reminder - Handle n8n refill reminder callback
router.post('/n8n/refill-reminder', webhookController.handleRefillReminder);

// POST /api/v1/webhooks/n8n/low-stock - Handle n8n low stock alert callback
router.post('/n8n/low-stock', webhookController.handleLowStock);

module.exports = router;
