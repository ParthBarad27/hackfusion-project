/**
 * Order Automation Service
 * Handles the full automated ordering flow from chatbot/avatar:
 * 1. Medicine search & add to cart
 * 2. Checkout automation (address, payment, delivery)
 * 3. Order creation & inventory update
 * 4. Email + WhatsApp notifications (invoice, acceptance)
 */

const Medicine = require('../models/Medicine');
const Order = require('../models/Order');
const User = require('../models/User');
const Prescription = require('../models/Prescription');
const { sendInvoiceWhatsApp, sendOrderStatusWhatsApp } = require('./whatsappService');
const { createNotification } = require('../services/notificationService');
const invoiceService = require('./invoiceService');
const { generateInvoicePDF, formatOrderForInvoice } = require('../utils/invoice');
const nodemailer = require('nodemailer');
const path = require('path');
const fs = require('fs');

// ── Email transporter ────────────────────────────────────────────────────
function getEmailTransporter() {
  return nodemailer.createTransport({
    host: process.env.EMAIL_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.EMAIL_PORT) || 587,
    secure: false,
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASSWORD,
    },
  });
}

// ── Search medicines from DB ─────────────────────────────────────────────
async function searchMedicines(query) {
  try {
    const regex = new RegExp(query, 'i');
    const medicines = await Medicine.find({
      isActive: true,
      $or: [
        { name: regex },
        { genericName: regex },
        { category: regex },
      ],
    }).limit(10).lean();
    return medicines;
  } catch (err) {
    console.error('[OrderAutomation] searchMedicines error:', err.message);
    return [];
  }
}

// ── Get all available medicines ──────────────────────────────────────────
async function getAllMedicines() {
  try {
    const medicines = await Medicine.find({ isActive: true })
      .select('name genericName category form price stockQuantity prescriptionRequired _id')
      .lean();
    return medicines;
  } catch (err) {
    console.error('[OrderAutomation] getAllMedicines error:', err.message);
    return [];
  }
}

// ── Get featured/popular medicines (top 3) ───────────────────────────────
function getFeaturedMedicines(allMeds) {
  const featured = [
    'Augentropfen RedCare',
    'Aveeno Skin Relief Body Lotion',
    'Bepanthen WUND- UND HEILSALBE, 50 mg/g Salbe',
  ];
  return featured.map(name => {
    const med = allMeds.find(m => m.name === name);
    return med || { name, stockQuantity: 0, price: 0 };
  }).filter(m => m._id);
}

// ── Check stock availability ─────────────────────────────────────────────
async function checkStock(medicineId, quantity) {
  try {
    const medicine = await Medicine.findById(medicineId).lean();
    if (!medicine) return { available: false, reason: 'Medicine not found' };
    if (!medicine.isActive) return { available: false, reason: 'Medicine not available' };
    if (medicine.stockQuantity < quantity) {
      return {
        available: false,
        reason: `Only ${medicine.stockQuantity} units in stock`,
        currentStock: medicine.stockQuantity,
      };
    }
    return { available: true, medicine };
  } catch (err) {
    return { available: false, reason: err.message };
  }
}

// ── Create order from automation ─────────────────────────────────────────
async function createAutomatedOrder({
  userId,
  items, // [{medicineId, quantity}]
  shippingAddress, // {street, city, state, pincode, phone}
  paymentMethod, // 'razorpay' or 'cod'
  deliveryOption, // 'standard', 'express', 'urgent'
  prescriptionId,
}) {
  try {
    const user = await User.findById(userId);
    if (!user) throw new Error('User not found');

    const orderItems = [];
    let subtotal = 0;
    let requiresPrescription = false;
    const prescriptionMedicineNames = [];

    for (const item of items) {
      const medicine = await Medicine.findById(item.medicineId);
      if (!medicine) throw new Error(`Medicine ${item.medicineId} not found`);
      if (!medicine.isActive) throw new Error(`${medicine.name} is not available`);
      if (medicine.stockQuantity < item.quantity) {
        throw new Error(`Insufficient stock for ${medicine.name}. Available: ${medicine.stockQuantity}`);
      }

      if (medicine.prescriptionRequired) {
        requiresPrescription = true;
        prescriptionMedicineNames.push(medicine.name);
      }

      const itemPrice = medicine.price * item.quantity;
      subtotal += itemPrice;

      orderItems.push({
        medicineId: medicine._id,
        quantity: item.quantity,
        dosage: medicine.dosage,
        price: medicine.price,
      });
    }

    if (requiresPrescription && !prescriptionId) {
      return {
        success: false,
        error: `Prescription is required for: ${prescriptionMedicineNames.join(', ')}. Please upload and validate your prescription before placing this order.`
      };
    }

    if (requiresPrescription && prescriptionId) {
      const prescription = await Prescription.findById(prescriptionId).select('userId validationStatus isActive expiresAt');

      if (!prescription || String(prescription.userId) !== String(userId) || !prescription.isActive) {
        return {
          success: false,
          error: 'Valid prescription record not found for this user. Please upload your prescription first.'
        };
      }

      if (prescription.validationStatus !== 'validated') {
        return {
          success: false,
          error: 'Prescription is under pharmacist review. Please place the order after approval.'
        };
      }

      if (prescription.expiresAt && new Date(prescription.expiresAt) < new Date()) {
        return {
          success: false,
          error: 'Prescription has expired. Please upload a new valid prescription.'
        };
      }
    }

    // Calculate pricing
    const gst = subtotal * 0.12;
    const deliveryCharges = { standard: 0, express: 50, urgent: 100 };
    const deliveryCharge = deliveryCharges[deliveryOption] || 0;
    const total = subtotal + gst + deliveryCharge;

    // Create order
    const order = new Order({
      userId,
      items: orderItems,
      subtotal,
      gst,
      deliveryCharge,
      total,
      deliveryOption: deliveryOption || 'standard',
      shippingAddress,
      contactPhone: shippingAddress.phone || user.phone,
      paymentMethod: paymentMethod || 'cod',
      prescriptionId: prescriptionId || undefined,
      status: paymentMethod === 'cod' ? 'pending' : 'pending_payment',
    });

    await order.save();

    // Update inventory
    for (const item of items) {
      await Medicine.findByIdAndUpdate(item.medicineId, {
        $inc: { stockQuantity: -item.quantity },
      });
    }

    // Notify pharmacists
    const pharmacists = await User.find({ role: { $in: ['pharmacist', 'admin'] } });
    for (const pharmacist of pharmacists) {
      await createNotification(
        pharmacist._id,
        'order',
        'New Order Received',
        `Order ${order.orderId} placed by ${user.name || user.email}`,
        { orderId: order._id, actionUrl: `/pharmacist/orders/pending` }
      );
    }

    return { success: true, order, total, subtotal, gst, deliveryCharge };
  } catch (err) {
    console.error('[OrderAutomation] createAutomatedOrder error:', err.message);
    return { success: false, error: err.message };
  }
}

// ── Send order confirmation email ────────────────────────────────────────
async function sendOrderConfirmationEmail(userId, orderId) {
  try {
    const user = await User.findById(userId);
    const order = await Order.findOne({ orderId }).populate('items.medicineId');
    if (!user || !order) return { success: false, error: 'User or order not found' };

    const transporter = getEmailTransporter();

    const itemsList = order.items.map(item => {
      const name = item.medicineId?.name || 'Medicine';
      return `<tr><td style="padding:8px;border:1px solid #ddd">${name}</td><td style="padding:8px;border:1px solid #ddd;text-align:center">${item.quantity}</td><td style="padding:8px;border:1px solid #ddd;text-align:right">₹${item.price}</td><td style="padding:8px;border:1px solid #ddd;text-align:right">₹${(item.price * item.quantity).toFixed(2)}</td></tr>`;
    }).join('');

    const html = `
      <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;background:#fff;border:1px solid #e0e0e0;border-radius:8px;overflow:hidden">
        <div style="background:linear-gradient(135deg,#4ade80,#22c55e);padding:24px;text-align:center">
          <h1 style="color:#fff;margin:0;font-size:24px">✅ Order Confirmed!</h1>
          <p style="color:#dcfce7;margin:8px 0 0">KlugMed Pharmacy</p>
        </div>
        <div style="padding:24px">
          <p>Dear ${user.name || 'Customer'},</p>
          <p>Your order <strong>${order.orderId}</strong> has been placed successfully!</p>
          <h3 style="border-bottom:2px solid #4ade80;padding-bottom:8px">Order Details</h3>
          <table style="width:100%;border-collapse:collapse;margin:16px 0">
            <thead><tr style="background:#f3f4f6"><th style="padding:8px;border:1px solid #ddd;text-align:left">Medicine</th><th style="padding:8px;border:1px solid #ddd">Qty</th><th style="padding:8px;border:1px solid #ddd;text-align:right">Price</th><th style="padding:8px;border:1px solid #ddd;text-align:right">Total</th></tr></thead>
            <tbody>${itemsList}</tbody>
          </table>
          <div style="background:#f0fdf4;padding:16px;border-radius:8px;margin:16px 0">
            <p style="margin:4px 0">Subtotal: <strong>₹${order.subtotal?.toFixed(2)}</strong></p>
            <p style="margin:4px 0">GST (12%): <strong>₹${order.gst?.toFixed(2)}</strong></p>
            <p style="margin:4px 0">Delivery: <strong>₹${order.deliveryCharge?.toFixed(2)}</strong></p>
            <p style="margin:4px 0;font-size:18px;color:#16a34a"><strong>Total: ₹${order.total?.toFixed(2)}</strong></p>
          </div>
          <p style="margin:4px 0">Payment: <strong>${order.paymentMethod === 'cod' ? 'Cash on Delivery' : 'Razorpay (Online)'}</strong></p>
          <p style="margin:4px 0">Delivery: <strong>${order.deliveryOption || 'Standard'}</strong></p>
          <div style="text-align:center;margin:24px 0">
            <a href="${process.env.FRONTEND_URL || 'http://localhost:5173'}/orders/${order._id}" style="background:#4ade80;color:#000;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:bold;display:inline-block">Track Your Order</a>
          </div>
          <p style="color:#6b7280;font-size:12px;text-align:center">Thank you for choosing KlugMed Pharmacy! 💊</p>
        </div>
      </div>`;

    if (process.env.EMAIL_USER && process.env.EMAIL_PASSWORD) {
      // Generate invoice PDF to attach
      let attachments = [];
      try {
        const invoiceData = formatOrderForInvoice(order, user, order.paymentMethod === 'cod' ? { status: 'COD', paymentMethod: 'Cash on Delivery' } : null);
        const invoicePath = await generateInvoicePDF(invoiceData);
        const absolutePath = path.resolve(invoicePath.startsWith('/') ? invoicePath.slice(1) : invoicePath);
        if (fs.existsSync(absolutePath)) {
          attachments.push({
            filename: `Invoice_${order.orderId}.pdf`,
            path: absolutePath,
            contentType: 'application/pdf'
          });
          console.log(`📄 Invoice PDF generated for email attachment: ${absolutePath}`);
        }
      } catch (pdfErr) {
        console.error('⚠️ Failed to generate invoice PDF for email, sending without attachment:', pdfErr.message);
      }

      await transporter.sendMail({
        from: `"KlugMed Pharmacy" <${process.env.EMAIL_FROM || process.env.EMAIL_USER}>`,
        to: user.email,
        subject: `✅ Order Confirmed - ${order.orderId} | KlugMed Pharmacy`,
        html,
        attachments,
      });
      console.log(`📧 Order confirmation email sent to ${user.email} (with${attachments.length ? '' : 'out'} invoice)`);
    }

    return { success: true };
  } catch (err) {
    console.error('[OrderAutomation] sendOrderConfirmationEmail error:', err.message);
    return { success: false, error: err.message };
  }
}

// ── Send order invoice via WhatsApp (with full order details + invoice image) ─
async function sendOrderInvoiceWhatsApp(userId, orderId) {
  try {
    const user = await User.findById(userId);
    const order = await Order.findOne({ orderId }).populate('items.medicineId', 'name price');
    if (!user || !order) return { success: false, error: 'User or order not found' };

    const phone = user.phone || order.contactPhone;
    if (!phone) return { success: false, error: 'No phone number found' };

    // Generate invoice PDF if not already generated
    let invoicePdfPath = order.invoiceUrl;
    if (!invoicePdfPath) {
      const Payment = require('../models/Payment');
      const payment = order.paymentId ? await Payment.findById(order.paymentId) : null;
      const invoiceData = formatOrderForInvoice(order, user, payment || (order.paymentMethod === 'cod' ? { status: 'COD', paymentMethod: 'Cash on Delivery' } : null));
      invoicePdfPath = await generateInvoicePDF(invoiceData);
      order.invoiceUrl = invoicePdfPath;
      await order.save();
      console.log(`📄 [WHATSAPP] Invoice PDF generated: ${invoicePdfPath}`);
    }

    // Upload invoice PDF to Cloudinary as image
    let invoiceImageUrl;
    try {
      // Reuse existing Cloudinary URL if already uploaded
      if (order.invoiceImageUrl) {
        invoiceImageUrl = order.invoiceImageUrl;
        console.log(`♻️ [WHATSAPP] Reusing existing Cloudinary invoice: ${invoiceImageUrl}`);
      } else {
        const { uploadInvoiceToCloudinary } = require('../utils/invoice');
        const cloudinaryResult = await uploadInvoiceToCloudinary(invoicePdfPath);
        invoiceImageUrl = cloudinaryResult.imageUrl;
        order.invoiceImageUrl = invoiceImageUrl;
        await order.save();
        console.log(`☁️ [WHATSAPP] Invoice image uploaded: ${invoiceImageUrl}`);
      }
    } catch (cloudErr) {
      console.error('⚠️ [WHATSAPP] Cloudinary upload failed, sending text-only:', cloudErr.message);
      invoiceImageUrl = `${process.env.FRONTEND_URL || 'http://localhost:5173'}/orders/${order._id}`;
    }

    // Build order details for rich WhatsApp message
    const orderDetails = {
      items: order.items.map(item => ({
        name: item.medicineId?.name || 'Medicine',
        quantity: item.quantity,
        price: item.price,
      })),
      subtotal: order.subtotal,
      gst: order.gst,
      deliveryCharge: order.deliveryCharge,
      total: order.total,
      paymentMethod: order.paymentMethod,
      deliveryOption: order.deliveryOption,
      customerName: user.name || user.email,
    };

    const result = await sendInvoiceWhatsApp(phone, order.orderId, invoiceImageUrl, orderDetails);
    return { success: !result.error, ...result };
  } catch (err) {
    console.error('[OrderAutomation] sendOrderInvoiceWhatsApp error:', err.message);
    return { success: false, error: err.message };
  }
}

// ── Send pharmacist acceptance email ─────────────────────────────────────
async function sendOrderAcceptanceEmail(userId, orderId) {
  try {
    const user = await User.findById(userId);
    const order = await Order.findOne({ orderId });
    if (!user || !order) return { success: false, error: 'User or order not found' };

    const transporter = getEmailTransporter();

    const html = `
      <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;background:#fff;border:1px solid #e0e0e0;border-radius:8px;overflow:hidden">
        <div style="background:linear-gradient(135deg,#60a5fa,#3b82f6);padding:24px;text-align:center">
          <h1 style="color:#fff;margin:0;font-size:24px">✅ Order Accepted!</h1>
          <p style="color:#dbeafe;margin:8px 0 0">KlugMed Pharmacy</p>
        </div>
        <div style="padding:24px">
          <p>Dear ${user.name || 'Customer'},</p>
          <p>Great news! Your order <strong>${order.orderId}</strong> has been accepted by our pharmacist and is being prepared for delivery.</p>
          <div style="background:#eff6ff;padding:16px;border-radius:8px;margin:16px 0;border-left:4px solid #3b82f6">
            <p style="margin:4px 0;font-weight:bold">Order Status: Approved ✓</p>
            <p style="margin:4px 0">Your medicines are being prepared.</p>
            <p style="margin:4px 0">Estimated delivery: ${order.deliveryOption === 'urgent' ? 'Within 24 hours' : order.deliveryOption === 'express' ? '1-2 business days' : '3-5 business days'}</p>
          </div>
          <div style="text-align:center;margin:24px 0">
            <a href="${process.env.FRONTEND_URL || 'http://localhost:5173'}/orders/${order._id}" style="background:#3b82f6;color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;font-weight:bold;display:inline-block">Track Your Order</a>
          </div>
          <p style="color:#6b7280;font-size:12px;text-align:center">Thank you for choosing KlugMed Pharmacy! 💊</p>
        </div>
      </div>`;

    if (process.env.EMAIL_USER && process.env.EMAIL_PASSWORD) {
      await transporter.sendMail({
        from: `"KlugMed Pharmacy" <${process.env.EMAIL_FROM || process.env.EMAIL_USER}>`,
        to: user.email,
        subject: `✅ Order Accepted - ${order.orderId} | KlugMed Pharmacy`,
        html,
      });
      console.log(`📧 Order acceptance email sent to ${user.email}`);
    }

    // Also send WhatsApp
    const phone = user.phone || order.contactPhone;
    if (phone) {
      await sendOrderStatusWhatsApp(phone, order.orderId, 'approved', 'Your order has been accepted and is being prepared for delivery.');
    }

    return { success: true };
  } catch (err) {
    console.error('[OrderAutomation] sendOrderAcceptanceEmail error:', err.message);
    return { success: false, error: err.message };
  }
}

module.exports = {
  searchMedicines,
  getAllMedicines,
  getFeaturedMedicines,
  checkStock,
  createAutomatedOrder,
  sendOrderConfirmationEmail,
  sendOrderInvoiceWhatsApp,
  sendOrderAcceptanceEmail,
};
