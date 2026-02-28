/**
 * Order Automation Controller
 * API endpoints for chat-driven automated ordering flow
 */
const orderAutomationService = require('../services/orderAutomationService');
const Medicine = require('../models/Medicine');
const { successResponse, errorResponse } = require('../utils/responseHandler');

// Search medicines
const searchMedicines = async (req, res) => {
  try {
    const { q } = req.query;
    if (!q || q.length < 2) {
      return errorResponse(res, 'Search query must be at least 2 characters', 400);
    }
    const medicines = await orderAutomationService.searchMedicines(q);
    successResponse(res, { medicines }, 'Medicines found');
  } catch (error) {
    errorResponse(res, error.message);
  }
};

// Get all medicines for chat display
const getAllMedicines = async (req, res) => {
  try {
    const medicines = await orderAutomationService.getAllMedicines();
    successResponse(res, { medicines }, 'All medicines retrieved');
  } catch (error) {
    errorResponse(res, error.message);
  }
};

// Get featured medicines (top 3 for quick selection)
const getFeaturedMedicines = async (req, res) => {
  try {
    const allMeds = await orderAutomationService.getAllMedicines();
    const featured = orderAutomationService.getFeaturedMedicines(allMeds);
    successResponse(res, { featured, total: allMeds.length }, 'Featured medicines retrieved');
  } catch (error) {
    errorResponse(res, error.message);
  }
};

// Check stock availability
const checkStock = async (req, res) => {
  try {
    const { medicineId, quantity } = req.body;
    if (!medicineId) return errorResponse(res, 'Medicine ID required', 400);
    const result = await orderAutomationService.checkStock(medicineId, quantity || 1);
    successResponse(res, result, result.available ? 'In stock' : 'Not available');
  } catch (error) {
    errorResponse(res, error.message);
  }
};

// Create automated order from chat
const createAutomatedOrder = async (req, res) => {
  try {
    const userId = req.user.id;
    const { items, shippingAddress, paymentMethod, deliveryOption } = req.body;

    if (!items || !items.length) {
      return errorResponse(res, 'At least one item is required', 400);
    }
    if (!shippingAddress || !shippingAddress.street || !shippingAddress.city || !shippingAddress.pincode) {
      return errorResponse(res, 'Complete shipping address is required', 400);
    }

    const result = await orderAutomationService.createAutomatedOrder({
      userId,
      items,
      shippingAddress,
      paymentMethod: paymentMethod || 'cod',
      deliveryOption: deliveryOption || 'standard',
    });

    if (!result.success) {
      return errorResponse(res, result.error, 400);
    }

    // Send confirmation email asynchronously
    orderAutomationService.sendOrderConfirmationEmail(userId, result.order.orderId).catch(err => {
      console.error('Failed to send order confirmation email:', err.message);
    });

    // Send WhatsApp invoice asynchronously
    orderAutomationService.sendOrderInvoiceWhatsApp(userId, result.order.orderId).catch(err => {
      console.error('Failed to send WhatsApp invoice:', err.message);
    });

    successResponse(res, {
      orderId: result.order.orderId,
      orderDbId: result.order._id,
      total: result.total,
      subtotal: result.subtotal,
      gst: result.gst,
      deliveryCharge: result.deliveryCharge,
      status: result.order.status,
      paymentMethod: result.order.paymentMethod,
    }, 'Order created successfully', 201);
  } catch (error) {
    errorResponse(res, error.message);
  }
};

// Confirm payment (after Razorpay success callback)
const confirmPayment = async (req, res) => {
  try {
    const { orderId, razorpayPaymentId, razorpayOrderId, razorpaySignature } = req.body;
    const Order = require('../models/Order');
    
    const order = await Order.findOne({ orderId });
    if (!order) return errorResponse(res, 'Order not found', 404);

    order.status = 'confirmed';
    order.paymentStatus = 'paid';
    order.paymentDetails = {
      razorpayPaymentId,
      razorpayOrderId,
      razorpaySignature,
      paidAt: new Date(),
    };
    await order.save();

    // Send confirmation email
    const userId = order.userId;
    orderAutomationService.sendOrderConfirmationEmail(userId, orderId).catch(console.error);
    orderAutomationService.sendOrderInvoiceWhatsApp(userId, orderId).catch(console.error);

    successResponse(res, { orderId, status: 'confirmed' }, 'Payment confirmed');
  } catch (error) {
    errorResponse(res, error.message);
  }
};

// Accept order (pharmacist) — triggers acceptance email
const acceptOrder = async (req, res) => {
  try {
    const { orderId } = req.params;
    const Order = require('../models/Order');
    
    const order = await Order.findOne({ orderId });
    if (!order) return errorResponse(res, 'Order not found', 404);

    order.status = 'approved';
    order.acceptedBy = req.user.id;
    order.acceptedAt = new Date();
    await order.save();

    // Send acceptance email + WhatsApp
    orderAutomationService.sendOrderAcceptanceEmail(order.userId, orderId).catch(console.error);

    successResponse(res, { orderId, status: 'approved' }, 'Order accepted');
  } catch (error) {
    errorResponse(res, error.message);
  }
};

module.exports = {
  searchMedicines,
  getAllMedicines,
  getFeaturedMedicines,
  checkStock,
  createAutomatedOrder,
  confirmPayment,
  acceptOrder,
};
