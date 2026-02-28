const Payment = require('../models/Payment');
const Order = require('../models/Order');
const User = require('../models/User');
const { createRazorpayOrder, verifyPaymentSignature, fetchPaymentDetails, refundPayment } = require('../utils/razorpay');
const { generateInvoice } = require('../services/invoiceService');
const { sendInvoiceWhatsApp } = require('../services/whatsappService');
const { createNotification } = require('../services/notificationService');

// Prompt 39: Create Payment Order with Razorpay
const createPaymentOrder = async (req, res) => {
  try {
    const { orderId } = req.body;

    if (!orderId) {
      return res.status(400).json({
        success: false,
        error: {
          message: 'Order ID is required',
          code: 'MISSING_ORDER_ID'
        }
      });
    }

    // Find order
    const order = await Order.findById(orderId);

    if (!order) {
      return res.status(404).json({
        success: false,
        error: {
          message: 'Order not found',
          code: 'ORDER_NOT_FOUND'
        }
      });
    }

    // Check if order belongs to current user
    if (order.userId.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        error: {
          message: 'Access denied. This order does not belong to you.',
          code: 'FORBIDDEN'
        }
      });
    }

    // Check order status
    if (order.status !== 'pending_payment') {
      return res.status(400).json({
        success: false,
        error: {
          message: `Cannot create payment for order with status: ${order.status}`,
          code: 'INVALID_ORDER_STATUS'
        }
      });
    }

    // Check if payment already exists for this order
    const existingPayment = await Payment.findOne({ 
      orderId: order._id,
      status: { $in: ['created', 'issued', 'processing'] }
    });

    if (existingPayment) {
      // Return existing payment details
      return res.status(200).json({
        success: true,
        data: {
          razorpayOrderId: existingPayment.razorpayOrderId,
          amount: existingPayment.amount,
          currency: existingPayment.currency.toUpperCase(),
          orderId: order._id.toString(),
          keyId: process.env.RAZORPAY_KEY_ID
        }
      });
    }

    // Create Razorpay order
    const razorpayOrder = await createRazorpayOrder(
      order.total,
      order._id
    );

    // Create payment record
    const payment = new Payment({
      orderId: order._id,
      userId: req.user.id,
      razorpayOrderId: razorpayOrder.id,
      amount: order.total,
      currency: 'INR',
      status: razorpayOrder.status
    });

    await payment.save();

    res.status(201).json({
      success: true,
      data: {
        razorpayOrderId: razorpayOrder.id,
        amount: order.total,
        currency: 'INR',
        orderId: order._id.toString(),
        keyId: process.env.RAZORPAY_KEY_ID
      }
    });
  } catch (error) {
    console.error('Error creating payment order:', error);
    res.status(500).json({
      success: false,
      error: {
        message: 'Error creating payment order',
        details: error.message
      }
    });
  }
};

// Prompt 40: Verify Payment with Razorpay
const verifyPayment = async (req, res) => {
  try {
    // Handle both camelCase and snake_case
    const razorpayOrderId = req.body.razorpayOrderId || req.body.razorpay_order_id;
    const razorpayPaymentId = req.body.razorpayPaymentId || req.body.razorpay_payment_id;
    const razorpaySignature = req.body.razorpaySignature || req.body.razorpay_signature;
    const orderId = req.body.orderId;

    console.log('💳 [PAYMENT] Verify payment request:', {
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature: razorpaySignature ? '***' : 'missing',
      orderId
    });

    if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
      console.warn('⚠️ [PAYMENT] Missing required fields');
      return res.status(400).json({
        success: false,
        error: {
          message: 'Razorpay Order ID, Payment ID, and Signature are required',
          code: 'MISSING_DETAILS',
          received: {
            orderId: !!razorpayOrderId,
            paymentId: !!razorpayPaymentId,
            signature: !!razorpaySignature
          }
        }
      });
    }

    // Verify payment signature
    const isSignatureValid = verifyPaymentSignature(razorpayOrderId, razorpayPaymentId, razorpaySignature);
    
    console.log('✓ [PAYMENT] Signature valid:', isSignatureValid);
    
    if (!isSignatureValid) {
      console.warn('⚠️ [PAYMENT] Invalid signature');
      return res.status(400).json({
        success: false,
        error: {
          message: 'Invalid payment signature',
          code: 'INVALID_SIGNATURE'
        }
      });
    }

    // Find payment
    const payment = await Payment.findOne({ razorpayOrderId: razorpayOrderId });

    if (!payment) {
      console.warn('⚠️ [PAYMENT] Payment not found for order:', razorpayOrderId);
      return res.status(404).json({
        success: false,
        error: {
          message: 'Payment not found',
          code: 'PAYMENT_NOT_FOUND'
        }
      });
    }

    // Update payment status to captured
    payment.status = 'captured';
    payment.razorpayPaymentId = razorpayPaymentId;
    payment.capturedAt = new Date();
    await payment.save();

    // Update order status
    const order = await Order.findById(payment.orderId)
      .populate('userId', 'name email phone')
      .populate('items.medicineId', 'name dosage price');
      
    if (order) {
      order.status = 'payment_successful';
      order.paymentId = payment._id;
      await order.save();
      
      console.log('✅ [PAYMENT] Order updated:', order._id);
      
      // Generate invoice with QR code
      try {
        const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
        const invoiceUrl = `${frontendUrl}/invoice/${order._id}`;
        const invoicePath = await generateInvoice(order, order.userId, invoiceUrl);
        
        // Update order with invoice URL
        order.invoiceUrl = invoicePath;
        await order.save();
        
        console.log('✅ [INVOICE] Invoice generated:', invoicePath);
        
        // Send invoice via WhatsApp
        if (order.userId.phone) {
          await sendInvoiceWhatsApp(order.userId.phone, order.orderId, invoiceUrl);
        }
        
        // Create notification
        await createNotification(
          order.userId._id,
          'payment_status',
          'Payment Successful! 🎉',
          `Your payment for order ${order.orderId} has been confirmed. Total: ₹${order.total}`,
          {
            orderId: order._id,
            orderNumber: order.orderId,
            amount: order.total,
            invoiceUrl: invoiceUrl,
            actionUrl: `/orders/${order._id}`,
            priority: 'high'
          }
        );
      } catch (invoiceError) {
        console.error('❌ [INVOICE] Failed to generate invoice:', invoiceError);
        // Don't fail the payment if invoice generation fails
      }
    }

    res.status(200).json({
      success: true,
      data: {
        message: 'Payment verified successfully',
        paymentId: payment._id,
        orderId: order.orderId,
        status: 'captured',
        invoiceUrl: order.invoiceUrl
      }
    });
  } catch (error) {
    console.error('Error verifying payment:', error);
    res.status(500).json({
      success: false,
      error: {
        message: 'Error verifying payment',
        details: error.message
      }
    });
  }
};

// Prompt 41: Payment Webhook (Razorpay)
const paymentWebhook = async (req, res) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

    // Verify webhook signature
    let isValid;
    try {
      isValid = verifyPaymentSignature(razorpay_order_id, razorpay_payment_id, razorpay_signature);
    } catch (err) {
      console.error('Invalid webhook signature:', err.message);
      return res.status(400).json({
        success: false,
        error: 'Invalid signature'
      });
    }

    if (!isValid) {
      return res.status(400).json({
        success: false,
        error: 'Invalid signature'
      });
    }

    console.log('Razorpay webhook event received for order:', razorpay_order_id);

    // Handle payment successful event
    await handlePaymentSucceeded(razorpay_order_id, razorpay_payment_id);

    // Return 200 OK to Razorpay
    res.status(200).json({ success: true, received: true });
  } catch (error) {
    console.error('Error processing webhook:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
};

// Helper function to handle payment succeeded event
const handlePaymentSucceeded = async (razorpayOrderId, razorpayPaymentId) => {
  try {
    const payment = await Payment.findOne({ razorpayOrderId: razorpayOrderId });

    if (payment) {
      payment.razorpayPaymentId = razorpayPaymentId;
      payment.status = 'captured';
      payment.capturedAt = new Date();
      await payment.save();

      // Update order status
      const order = await Order.findById(payment.orderId);
      if (order) {
        order.status = 'payment_successful';
        order.paymentId = payment._id;
        await order.save();

        // TODO: Trigger order fulfillment workflow
        // TODO: Send confirmation notification
        console.log(`Order ${order.orderId} payment succeeded`);
      }
    }
  } catch (error) {
    console.error('Error handling payment succeeded:', error);
  }
};

// Prompt 42: Get Payment Status
const getPaymentStatus = async (req, res) => {
  try {
    const { orderId } = req.params;

    // Find order
    const order = await Order.findById(orderId);

    if (!order) {
      return res.status(404).json({
        success: false,
        error: {
          message: 'Order not found',
          code: 'ORDER_NOT_FOUND'
        }
      });
    }

    // Check if order belongs to current user
    if (order.userId.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        error: {
          message: 'Access denied',
          code: 'FORBIDDEN'
        }
      });
    }

    // Find payment
    const payment = await Payment.findOne({ orderId: order._id });

    if (!payment) {
      // Return pending status if no payment record exists yet
      return res.status(200).json({
        success: true,
        data: {
          paymentId: null,
          orderId: order._id,
          status: 'pending',
          message: 'Payment not yet initiated'
        }
      });
    }

    // Get Razorpay payment details
    const paymentDetails = await fetchPaymentDetails(payment.razorpayPaymentId);

    res.status(200).json({
      success: true,
      data: {
        paymentId: payment._id,
        razorpayOrderId: payment.razorpayOrderId,
        razorpayPaymentId: payment.razorpayPaymentId,
        amount: payment.amount,
        currency: payment.currency.toUpperCase(),
        status: payment.status,
        razorpayStatus: paymentDetails?.status,
        capturedAt: payment.capturedAt,
        createdAt: payment.createdAt
      }
    });
  } catch (error) {
    console.error('Error fetching payment status:', error);
    res.status(500).json({
      success: false,
      error: {
        message: 'Error fetching payment status',
        details: error.message
      }
    });
  }
};

module.exports = {
  createPaymentOrder,
  verifyPayment,
  paymentWebhook,
  getPaymentStatus
};
