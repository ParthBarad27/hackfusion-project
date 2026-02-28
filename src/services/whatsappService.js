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
 * Send invoice via WhatsApp
 * @param {string} userPhone - User's phone number (format: +91XXXXXXXXXX)
 * @param {string} orderId - Order ID
 * @param {string} invoiceUrl - Public URL to download invoice
 * @returns {Promise<Object>} - Twilio message response
 */
async function sendInvoiceWhatsApp(userPhone, orderId, invoiceUrl) {
  try {
    const client = getTwilioClient();
    
    if (!client) {
      console.log('⏭️ [WHATSAPP] Skipping WhatsApp notification (not configured)');
      return { skipped: true, reason: 'Twilio not configured' };
    }
    
    const fromNumber = process.env.TWILIO_WHATSAPP_NUMBER || 'whatsapp:+14155238886';
    
    // Format user phone number for WhatsApp
    let toNumber = userPhone;
    if (!toNumber.startsWith('whatsapp:')) {
      // Remove any spaces, dashes, or special characters except +
      toNumber = toNumber.replace(/[\s\-()]/g, '');
      
      // If number doesn't start with +, add country code (India +91)
      if (!toNumber.startsWith('+')) {
        // If 10 digit number (no country code), add +91
        if (toNumber.length === 10) {
          toNumber = `+91${toNumber}`;
        } else if (!toNumber.startsWith('+')) {
          // Already has some prefix, just add +
          toNumber = `+${toNumber}`;
        }
      }
      toNumber = `whatsapp:${toNumber}`;
    }
    
    const message = `🎉 *Payment Successful!*

Your order *${orderId}* has been confirmed.

📄 *Invoice Details:*
View your invoice here: ${invoiceUrl}

💊 Your medicines will be delivered soon!

Thank you for choosing MediSync Pharmacy! 🏥

_For any queries, contact our support team._`;

    console.log('📱 [WHATSAPP] Sending invoice to:', toNumber);
    
    const messagePayload = {
      from: fromNumber,
      to: toNumber,
      body: message,
    };

    // If we have a media URL (invoice image from Cloudinary), attach it
    if (invoiceUrl && (invoiceUrl.includes('cloudinary') || invoiceUrl.includes('res.cloudinary'))) {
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
async function sendOrderStatusWhatsApp(userPhone, orderId, status, message) {
  try {
    const client = getTwilioClient();
    
    if (!client) {
      return { skipped: true, reason: 'Twilio not configured' };
    }
    
    const fromNumber = process.env.TWILIO_WHATSAPP_NUMBER || 'whatsapp:+14155238886';
    let toNumber = userPhone;
    
    if (!toNumber.startsWith('whatsapp:')) {
      // Remove any spaces, dashes, or special characters except +
      toNumber = toNumber.replace(/[\s\-()]/g, '');
      
      // If number doesn't start with +, add country code (India +91)
      if (!toNumber.startsWith('+')) {
        // If 10 digit number (no country code), add +91
        if (toNumber.length === 10) {
          toNumber = `+91${toNumber}`;
        } else if (!toNumber.startsWith('+')) {
          // Already has some prefix, just add +
          toNumber = `+${toNumber}`;
        }
      }
      toNumber = `whatsapp:${toNumber}`;
    }
    
    const statusEmojis = {
      approved: '✅',
      rejected: '❌',
      preparing: '📦',
      dispatched: '🚚',
      delivered: '🎉',
    };
    
    const emoji = statusEmojis[status] || '📋';
    
    const whatsappMessage = `${emoji} *Order Update*

Order ID: *${orderId}*
Status: *${status.toUpperCase()}*

${message}

Track your order: ${process.env.FRONTEND_URL || 'http://localhost:5173'}/orders/${orderId}

_MediSync Pharmacy_`;

    const response = await client.messages.create({
      from: fromNumber,
      to: toNumber,
      body: whatsappMessage,
    });
    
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
