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
    const { items, paymentMethod, deliveryOption, prescriptionId } = req.body;
    // Normalize address: accept both "pincode" and "zipCode" field names
    const rawAddr = req.body.shippingAddress || {};
    const shippingAddress = {
      ...rawAddr,
      pincode: rawAddr.pincode || rawAddr.zipCode, // normalize zipCode → pincode
    };

    if (!items || !items.length) {
      return errorResponse(res, 'At least one item is required', 400);
    }
    if (!shippingAddress.street || !shippingAddress.city || !shippingAddress.pincode) {
      return errorResponse(res, 'Complete shipping address is required (street, city, pincode)', 400);
    }

    const result = await orderAutomationService.createAutomatedOrder({
      userId,
      items,
      shippingAddress,
      paymentMethod: paymentMethod || 'cod',
      deliveryOption: deliveryOption || 'standard',
      prescriptionId,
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

// Initiate Razorpay payment — creates order in DB + Razorpay, returns razorpayOrderId
const initRazorpayPayment = async (req, res) => {
  try {
    const { createRazorpayOrder } = require('../utils/razorpay');
    const Order = require('../models/Order');
    const userId = req.user.id;
    const { items, deliveryOption, prescriptionId } = req.body;
    const rawAddr = req.body.shippingAddress || {};
    const shippingAddress = { ...rawAddr, pincode: rawAddr.pincode || rawAddr.zipCode };

    if (!items || !items.length)
      return errorResponse(res, 'At least one item is required', 400);
    if (!shippingAddress.street || !shippingAddress.city || !shippingAddress.pincode)
      return errorResponse(res, 'Complete shipping address required', 400);

    // Create order in DB with pending_payment status
    const result = await orderAutomationService.createAutomatedOrder({
      userId, items, shippingAddress,
      paymentMethod: 'razorpay',
      deliveryOption: deliveryOption || 'standard',
      prescriptionId,
    });
    if (!result.success) return errorResponse(res, result.error, 400);

    // Create Razorpay order
    const rzpOrder = await createRazorpayOrder(result.total, result.order._id.toString());

    // Store Razorpay order ID on our DB record
    await Order.findByIdAndUpdate(result.order._id, {
      status: 'pending_payment',
      'paymentDetails.razorpayOrderId': rzpOrder.id,
    });

    successResponse(res, {
      razorpayOrderId: rzpOrder.id,
      orderId: result.order.orderId,
      orderDbId: result.order._id,
      amount: result.total,
      keyId: process.env.RAZORPAY_KEY_ID,
    }, 'Payment initiated');
  } catch (error) {
    console.error('[Razorpay init]', error.message);
    // Return success:false — frontend falls back to COD
    res.status(200).send({ success: false, message: 'Razorpay not available. Use COD.', error: error.message });
  }
};

// Confirm payment (after Razorpay success callback)
const confirmPayment = async (req, res) => {
  try {
    const { verifyPaymentSignature } = require('../utils/razorpay');
    const Order = require('../models/Order');
    const {
      orderId, orderDbId,
      razorpay_payment_id, razorpay_order_id, razorpay_signature,
      // legacy field names
      razorpayPaymentId, razorpayOrderId, razorpaySignature,
    } = req.body;

    const paymentId  = razorpay_payment_id  || razorpayPaymentId;
    const rzpOrderId = razorpay_order_id    || razorpayOrderId;
    const signature  = razorpay_signature   || razorpaySignature;

    // Find order by MongoDB _id or ORD_xxx string
    let order = null;
    if (orderDbId && orderDbId.match(/^[a-f\d]{24}$/i)) {
      order = await Order.findById(orderDbId);
    }
    if (!order && orderId) {
      if (orderId.match(/^[a-f\d]{24}$/i)) order = await Order.findById(orderId);
      if (!order) order = await Order.findOne({ orderId });
    }
    if (!order) return errorResponse(res, 'Order not found', 404);

    // Verify Razorpay signature
    if (rzpOrderId && paymentId && signature) {
      const valid = verifyPaymentSignature(rzpOrderId, paymentId, signature);
      if (!valid) return errorResponse(res, 'Payment signature verification failed', 400);
    }

    order.status = 'confirmed';
    order.paymentStatus = 'paid';
    order.paymentDetails = {
      ...(order.paymentDetails || {}),
      razorpay_payment_id: paymentId,
      razorpay_order_id:   rzpOrderId,
      razorpay_signature:  signature,
      paidAt: new Date(),
    };
    await order.save();

    const userId = order.userId;
    orderAutomationService.sendOrderConfirmationEmail(userId, order.orderId).catch(console.error);
    orderAutomationService.sendOrderInvoiceWhatsApp(userId, order.orderId).catch(console.error);

    successResponse(res, {
      orderId: order.orderId,
      orderDbId: order._id,
      status: 'confirmed',
    }, 'Payment confirmed');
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
  initRazorpayPayment,
  confirmPayment,
  acceptOrder,
};
