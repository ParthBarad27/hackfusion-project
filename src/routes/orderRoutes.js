const express = require('express');
const router = express.Router();
const {
  createOrder,
  getMyOrders,
  getOrderById,
  updateOrder,
  cancelOrder,
  reorderOrder,
  getOrderStatus,
  getOrderTracking,
  sendInvoiceToWhatsApp
} = require('../controllers/orderController');
const { authenticate, requireRole } = require('../middleware/auth');

// All routes require authentication and user role
router.use(authenticate);
router.use(requireRole('user'));

/**
 * @route   POST /api/v1/orders
 * @desc    Create a new order
 * @access  Private (User)
 */
router.post('/', createOrder);

/**
 * @route   GET /api/v1/orders
 * @desc    Get all orders for current user
 * @access  Private (User)
 */
router.get('/', getMyOrders);

/**
 * @route   GET /api/v1/orders/:id
 * @desc    Get single order by ID
 * @access  Private (User)
 */
router.get('/:id', getOrderById);

/**
 * @route   PUT /api/v1/orders/:id
 * @desc    Update order (only if pending_payment)
 * @access  Private (User)
 */
router.put('/:id', updateOrder);

/**
 * @route   DELETE /api/v1/orders/:id
 * @desc    Cancel order
 * @access  Private (User)
 */
router.delete('/:id', cancelOrder);

/**
 * @route   POST /api/v1/orders/:id/reorder
 * @desc    Create new order from previous order
 * @access  Private (User)
 */
router.post('/:id/reorder', reorderOrder);

/**
 * @route   GET /api/v1/orders/:id/status
 * @desc    Get order status and history
 * @access  Private (User)
 */
router.get('/:id/status', getOrderStatus);

/**
 * @route   GET /api/v1/orders/:id/tracking
 * @desc    Get order tracking details
 * @access  Private (User)
 */
router.get('/:id/tracking', getOrderTracking);

/**
 * @route   POST /api/v1/orders/:id/send-invoice-whatsapp
 * @desc    Send invoice to WhatsApp via n8n webhook
 * @access  Private (User)
 */
router.post('/:id/send-invoice-whatsapp', sendInvoiceToWhatsApp);

module.exports = router;
