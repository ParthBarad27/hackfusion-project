const express = require('express');
const router = express.Router();
const warehouseController = require('../controllers/warehouseController');
const { authenticate, requireRole } = require('../middleware/auth');

// Prompt 56: Warehouse Routes

// POST /api/v1/warehouse/fulfillment - Trigger fulfillment
router.post(
  '/fulfillment',
  authenticate,
  requireRole('pharmacist'),
  warehouseController.triggerFulfillment
);

// GET /api/v1/warehouse/orders/:id - Get warehouse order status
router.get(
  '/orders/:id',
  authenticate,
  requireRole('pharmacist'),
  warehouseController.getWarehouseOrderStatus
);

// POST /api/v1/warehouse/orders/:id/dispatch - Mark as dispatched
router.post(
  '/orders/:id/dispatch',
  authenticate,
  requireRole('pharmacist'),
  warehouseController.markAsDispatched
);

// POST /api/v1/warehouse/webhook/status - Warehouse webhook (NO AUTH)
router.post('/webhook/status', warehouseController.warehouseWebhook);

module.exports = router;
