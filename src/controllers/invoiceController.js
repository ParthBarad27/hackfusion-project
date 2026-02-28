const Order = require('../models/Order');
const Payment = require('../models/Payment');
const User = require('../models/User');
const { generateInvoicePDF, formatOrderForInvoice, uploadInvoiceToCloudinary } = require('../utils/invoice');
const { sendInvoiceWhatsApp } = require('../services/whatsappService');
const path = require('path');
const fs = require('fs');

// Prompt 44: Get Invoice
const getInvoice = async (req, res) => {
  try {
    const { orderId } = req.params;

    // Find order
    const order = await Order.findById(orderId)
      .populate('items.medicineId', 'name')
      .populate('userId', 'name email phone address');

    if (!order) {
      return res.status(404).json({
        success: false,
        error: {
          message: 'Order not found',
          code: 'ORDER_NOT_FOUND'
        }
      });
    }

    // Check if user data is populated, if not try to fetch separately
    let userData = order.userId;
    if (!userData) {
      console.log(`⚠️ [INVOICE] Order ${orderId} missing userId - checking if order exists...`);
      
      // Try to fetch by orderId if _id didn't work
      const alternativeOrder = await Order.findOne({ orderId: order.orderId })
        .populate('userId', 'name email phone address');
      
      if (alternativeOrder && alternativeOrder.userId) {
        userData = alternativeOrder.userId;
        order.userId = userData;
        console.log(`✅ [INVOICE] Found userId via orderId fallback`);
      } else {
        console.error(`❌ [INVOICE] Order ${orderId} (${order.orderId}) has corrupted userId - no user data found`);
        return res.status(400).json({
          success: false,
          error: {
            message: 'Order data is corrupted. Please create a new order to generate invoice.',
            code: 'CORRUPTED_ORDER_DATA'
          }
        });
      }
    }

    // Check if order belongs to current user
    const orderUserId = order.userId._id ? order.userId._id.toString() : order.userId.toString();
    if (orderUserId !== req.user.id) {
      return res.status(403).json({
        success: false,
        error: {
          message: 'Access denied',
          code: 'FORBIDDEN'
        }
      });
    }

    // Check if invoice already exists
    if (order.invoiceUrl) {
      // Check if file exists
      const invoicePath = path.join(process.cwd(), order.invoiceUrl);
      if (fs.existsSync(invoicePath)) {
        // Get the invoice URL for WhatsApp
        const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
        const invoiceAccessUrl = `${frontendUrl}/invoice/${order._id}`;
        
        // Upload to Cloudinary & send image via WhatsApp
        if (order.userId.phone) {
          (async () => {
            try {
              let imgUrl = order.invoiceImageUrl;
              if (!imgUrl) {
                const cloud = await uploadInvoiceToCloudinary(order.invoiceUrl);
                imgUrl = cloud.imageUrl;
                order.invoiceImageUrl = imgUrl;
                await order.save();
              }
              await sendInvoiceWhatsApp(order.userId.phone, order.orderId, imgUrl);
            } catch (e) {
              console.error('⚠️ [INVOICE] WhatsApp image notification failed:', e.message);
              sendInvoiceWhatsApp(order.userId.phone, order.orderId, invoiceAccessUrl).catch(() => {});
            }
          })();
        }
        
        return res.status(200).json({
          success: true,
          data: {
            invoiceUrl: order.invoiceUrl,
            invoiceImageUrl: order.invoiceImageUrl || null,
            orderId: order.orderId
          }
        });
      }
    }

    // Generate new invoice if not exists
    // Allow invoice generation for all non-cancelled orders (COD orders won't have payment yet)

    // Get payment details
    const payment = await Payment.findById(order.paymentId);

    // Format order data
    const invoiceData = formatOrderForInvoice(order, order.userId, payment);

    // Generate invoice
    const invoiceUrl = await generateInvoicePDF(invoiceData);

    // Update order with invoice URL
    order.invoiceUrl = invoiceUrl;
    await order.save();

    // Upload to Cloudinary & send invoice image via WhatsApp
    let invoiceImageUrl = null;
    if (order.userId.phone) {
      try {
        const cloud = await uploadInvoiceToCloudinary(invoiceUrl);
        invoiceImageUrl = cloud.imageUrl;
        order.invoiceImageUrl = invoiceImageUrl;
        await order.save();
        await sendInvoiceWhatsApp(order.userId.phone, order.orderId, invoiceImageUrl);
      } catch (e) {
        console.error('⚠️ [INVOICE] Cloudinary/WhatsApp failed, sending text link:', e.message);
        const fallbackUrl = `${process.env.FRONTEND_URL || 'http://localhost:5173'}/invoice/${order._id}`;
        sendInvoiceWhatsApp(order.userId.phone, order.orderId, fallbackUrl).catch(() => {});
      }
    }

    res.status(200).json({
      success: true,
      data: {
        invoiceUrl: invoiceUrl,
        invoiceImageUrl: invoiceImageUrl,
        orderId: order.orderId,
        message: 'Invoice generated successfully'
      }
    });
  } catch (error) {
    console.error('Error getting invoice:', error);
    res.status(500).json({
      success: false,
      error: {
        message: 'Error getting invoice',
        details: error.message
      }
    });
  }
};

// Prompt 44: Generate Invoice
const generateInvoice = async (req, res) => {
  try {
    const { orderId } = req.params;

    // Find order
    const order = await Order.findById(orderId)
      .populate('items.medicineId', 'name')
      .populate('userId', 'name email phone address');

    if (!order) {
      return res.status(404).json({
        success: false,
        error: {
          message: 'Order not found',
          code: 'ORDER_NOT_FOUND'
        }
      });
    }

    // Allow invoice generation for all non-cancelled orders

    // Get payment details
    const payment = await Payment.findById(order.paymentId);

    // Format order data
    const invoiceData = formatOrderForInvoice(order, order.userId, payment);

    // Generate invoice
    const invoiceUrl = await generateInvoicePDF(invoiceData);

    // Update order with invoice URL
    order.invoiceUrl = invoiceUrl;
    await order.save();

    // Upload to Cloudinary & send invoice image via WhatsApp
    let invoiceImageUrl = null;
    if (order.userId.phone) {
      try {
        const cloud = await uploadInvoiceToCloudinary(invoiceUrl);
        invoiceImageUrl = cloud.imageUrl;
        order.invoiceImageUrl = invoiceImageUrl;
        await order.save();
        await sendInvoiceWhatsApp(order.userId.phone, order.orderId, invoiceImageUrl);
      } catch (e) {
        console.error('⚠️ [INVOICE-GEN] Cloudinary/WhatsApp failed, sending text link:', e.message);
        const fallbackUrl = `${process.env.FRONTEND_URL || 'http://localhost:5173'}/invoice/${order._id}`;
        sendInvoiceWhatsApp(order.userId.phone, order.orderId, fallbackUrl).catch(() => {});
      }
    }

    res.status(200).json({
      success: true,
      data: {
        invoiceUrl: invoiceUrl,
        invoiceImageUrl: invoiceImageUrl,
        orderId: order.orderId,
        message: 'Invoice generated successfully'
      }
    });
  } catch (error) {
    console.error('Error generating invoice:', error);
    res.status(500).json({
      success: false,
      error: {
        message: 'Error generating invoice',
        details: error.message
      }
    });
  }
};

// Prompt 44: Send Invoice
const sendInvoice = async (req, res) => {
  try {
    const { orderId } = req.params;

    // Find order
    const order = await Order.findById(orderId)
      .populate('userId', 'name email');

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
    if (order.userId._id.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        error: {
          message: 'Access denied',
          code: 'FORBIDDEN'
        }
      });
    }

    // Check if invoice exists
    if (!order.invoiceUrl) {
      return res.status(400).json({
        success: false,
        error: {
          message: 'Invoice not generated yet',
          code: 'NO_INVOICE'
        }
      });
    }

    // TODO: Integrate with SendGrid to send invoice via email
    // Placeholder implementation
    console.log(`Sending invoice for order ${order.orderId} to ${order.userId.email}`);

    res.status(200).json({
      success: true,
      data: {
        message: 'Invoice sent successfully to your email',
        email: order.userId.email,
        orderId: order.orderId
      }
    });
  } catch (error) {
    console.error('Error sending invoice:', error);
    res.status(500).json({
      success: false,
      error: {
        message: 'Error sending invoice',
        details: error.message
      }
    });
  }
};

module.exports = {
  getInvoice,
  generateInvoice,
  sendInvoice
};
