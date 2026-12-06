const twilio = require('twilio');

/**
 * Initialize Twilio client
 * Set these in your .env file:
 * - TWILIO_ACCOUNT_SID
 * - TWILIO_AUTH_TOKEN
 * - TWILIO_WHATSAPP_NUMBER (format: whatsapp:+14155238886)
 */
let twilioClient = null;

function getTwilioClient() {
  if (!twilioClient) {
    const accountSid = process.env.TWILIO_ACCOUNT_SID;
    const authToken = process.env.TWILIO_AUTH_TOKEN;
    
    if (!accountSid || !authToken) {
      console.warn('⚠️ [WHATSAPP] Twilio credentials not configured. WhatsApp notifications will be skipped.');
      return null;
    }
    
    twilioClient = twilio(accountSid, authToken);
  }
  
  return twilioClient;
}

/**
 * Format phone number for WhatsApp (Twilio format)
 */
function formatWhatsAppNumber(phone) {
  let toNumber = phone;
  if (!toNumber.startsWith('whatsapp:')) {
    toNumber = toNumber.replace(/[\s\-()]/g, '');
    if (!toNumber.startsWith('+')) {
      if (toNumber.length === 10) {
        toNumber = `+91${toNumber}`;
      } else {
        toNumber = `+${toNumber}`;
      }
    }
    toNumber = `whatsapp:${toNumber}`;
  }
  return toNumber;
}

/**
 * Send invoice via WhatsApp with full order details + invoice image
 * @param {string} userPhone - User's phone number (format: +91XXXXXXXXXX)
 * @param {string} orderId - Order ID
 * @param {string} invoiceUrl - Public URL to download/view invoice image
 * @param {Object} [orderDetails] - Full order details for rich message
 * @param {Array}  [orderDetails.items] - [{name, quantity, price}]
 * @param {number} [orderDetails.subtotal]
 * @param {number} [orderDetails.gst]
 * @param {number} [orderDetails.deliveryCharge]
 * @param {number} [orderDetails.total]
 * @param {string} [orderDetails.paymentMethod]
 * @param {string} [orderDetails.deliveryOption]
 * @param {string} [orderDetails.customerName]
 * @returns {Promise<Object>} - Twilio message response
 */
async function sendInvoiceWhatsApp(userPhone, orderId, invoiceUrl, orderDetails = {}) {
  try {
    const client = getTwilioClient();
    
    if (!client) {
      console.log('⏭️ [WHATSAPP] Skipping WhatsApp notification (not configured)');
      return { skipped: true, reason: 'Twilio not configured' };
    }
    
    const fromNumber = process.env.TWILIO_WHATSAPP_NUMBER || 'whatsapp:+14155238886';
    const toNumber = formatWhatsAppNumber(userPhone);
    
    // Build rich order details message
    const { items, subtotal, gst, deliveryCharge, total, paymentMethod, deliveryOption, customerName } = orderDetails;

    let itemsText = '';
    if (items && items.length > 0) {
      itemsText = items.map((item, i) => {
        const itemTotal = (item.price * item.quantity).toFixed(2);
        return `  ${i + 1}. ${item.name} × ${item.quantity} — ₹${itemTotal}`;
      }).join('\n');
    }

    const paymentLabel = paymentMethod === 'cod' ? 'Cash on Delivery' : paymentMethod === 'razorpay' ? 'Razorpay (Online)' : paymentMethod || 'Online';
    const deliveryLabel = deliveryOption === 'urgent' ? 'Urgent (24h)' : deliveryOption === 'express' ? 'Express (1-2 days)' : 'Standard (3-5 days)';
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';

    const message = `🎉 *Payment Successful!*

Hello ${customerName || 'Customer'}, your order has been confirmed!

🆔 *Order ID:* ${orderId}

🛒 *Order Items:*
${itemsText || '  (See attached invoice for details)'}

💰 *Price Breakdown:*
  Subtotal: ₹${subtotal?.toFixed(2) || '—'}
  GST (12%): ₹${gst?.toFixed(2) || '—'}
  Delivery: ₹${deliveryCharge?.toFixed(2) || '0.00'}
  ─────────────
  *Total: ₹${total?.toFixed(2) || '—'}*

💳 *Payment:* ${paymentLabel}
🚚 *Delivery:* ${deliveryLabel}

📄 *Invoice:* ${invoiceUrl || 'Will be sent shortly'}
🔗 *Track Order:* ${frontendUrl}/orders/${orderId}

💊 Your medicines will be delivered soon!

Thank you for choosing KlugMed Pharmacy! 🏥
_For any queries, contact our support team._`;

    console.log('📱 [WHATSAPP] Sending order details + invoice to:', toNumber);
    
    const messagePayload = {
      from: fromNumber,
      to: toNumber,
      body: message,
    };

    // Attach invoice image if available (Cloudinary or any public URL)
    if (invoiceUrl && (invoiceUrl.startsWith('http://') || invoiceUrl.startsWith('https://'))) {
      messagePayload.mediaUrl = [invoiceUrl];
      console.log('🖼️ [WHATSAPP] Attaching invoice image:', invoiceUrl);
    }

    const response = await client.messages.create(messagePayload);
    
    console.log('✅ [WHATSAPP] Message sent successfully:', response.sid);
    return response;
  } catch (error) {
    console.error('❌ [WHATSAPP] Error sending message:', error.message);
    // Don't throw error - WhatsApp is optional
    return { error: error.message };
  }
}

/**
 * Send order status update via WhatsApp
 * @param {string} userPhone - User's phone number
 * @param {string} orderId - Order ID
 * @param {string} status - Order status
 * @param {string} message - Custom message
 * @returns {Promise<Object>}
 */
/**
 * Send order status update via WhatsApp (with optional invoice image)
 * @param {string} userPhone - User's phone number
 * @param {string} orderId - Order ID
 * @param {string} status - Order status
 * @param {string} message - Custom message
 * @param {string} [invoiceImageUrl] - Optional invoice image URL to attach
 * @returns {Promise<Object>}
 */
async function sendOrderStatusWhatsApp(userPhone, orderId, status, message, invoiceImageUrl) {
  try {
    const client = getTwilioClient();
    
    if (!client) {
      return { skipped: true, reason: 'Twilio not configured' };
    }
    
    const fromNumber = process.env.TWILIO_WHATSAPP_NUMBER || 'whatsapp:+14155238886';
    const toNumber = formatWhatsAppNumber(userPhone);
    
    const statusEmojis = {
      approved: '✅',
      rejected: '❌',
      preparing: '📦',
      dispatched: '🚚',
      delivered: '🎉',
    };
    
    const emoji = statusEmojis[status] || '📋';
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
    
    const whatsappMessage = `${emoji} *Order Update*

Order ID: *${orderId}*
Status: *${status.toUpperCase()}*

${message}

🔗 Track your order: ${frontendUrl}/orders/${orderId}

_KlugMed Pharmacy_`;

    const payload = {
      from: fromNumber,
      to: toNumber,
      body: whatsappMessage,
    };

    // Attach invoice image if provided
    if (invoiceImageUrl && (invoiceImageUrl.startsWith('http://') || invoiceImageUrl.startsWith('https://'))) {
      payload.mediaUrl = [invoiceImageUrl];
      console.log('🖼️ [WHATSAPP] Attaching image to status update:', invoiceImageUrl);
    }

    const response = await client.messages.create(payload);
    
    console.log('✅ [WHATSAPP] Status update sent:', response.sid);
    return response;
  } catch (error) {
    console.error('❌ [WHATSAPP] Error sending status update:', error.message);
    return { error: error.message };
  }
}

module.exports = {
  sendInvoiceWhatsApp,
  sendOrderStatusWhatsApp,
};
