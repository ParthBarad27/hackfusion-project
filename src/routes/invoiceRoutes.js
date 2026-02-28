const express = require('express');
const router = express.Router();
const invoiceController = require('../controllers/invoiceController');
const { authenticate, requireRole } = require('../middleware/auth');

// Prompt 45: Invoice Routes

// All routes require authentication
router.use(authenticate);

// GET /api/v1/invoices/:orderId - Get invoice
router.get('/:orderId', invoiceController.getInvoice);

// POST /api/v1/invoices/:orderId/generate - Generate invoice (internal use)
router.post('/:orderId/generate', invoiceController.generateInvoice);

// POST /api/v1/invoices/:orderId/send - Send invoice via email
router.post('/:orderId/send', invoiceController.sendInvoice);

module.exports = router;
