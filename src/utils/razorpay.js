const Razorpay = require('razorpay');
const crypto = require('crypto');

// Initialize Razorpay instance
let razorpayInstance = null;

const initializeRazorpay = () => {
  if (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET) {
    console.warn('Razorpay credentials not configured. Payment features will not work.');
    return null;
  }

  if (!razorpayInstance) {
    razorpayInstance = new Razorpay({
      key_id: process.env.RAZORPAY_KEY_ID,
      key_secret: process.env.RAZORPAY_KEY_SECRET
    });
  }

  return razorpayInstance;
};

// Prompt 38: Create Razorpay Order
const createRazorpayOrder = async (amount, orderId) => {
  try {
    const instance = initializeRazorpay();
    
    if (!instance) {
      throw new Error('Razorpay not configured');
    }

    const options = {
      amount: Math.round(amount * 100), // Convert to paise (smallest currency unit)
      currency: 'INR',
      receipt: orderId.toString(),
      notes: {
        orderId: orderId.toString()
      }
    };

    const razorpayOrder = await instance.orders.create(options);
    return razorpayOrder;
  } catch (error) {
    console.error('Error creating Razorpay order:', error);
    throw error;
  }
};

// Prompt 38: Verify Payment Signature
const verifyPaymentSignature = (razorpayOrderId, razorpayPaymentId, razorpaySignature) => {
  try {
    if (!process.env.RAZORPAY_KEY_SECRET) {
      console.error('Razorpay key secret not configured');
      return false;
    }

    // Create HMAC signature
    const text = razorpayOrderId + '|' + razorpayPaymentId;
    const generated_signature = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(text)
      .digest('hex');

    const isValid = generated_signature === razorpaySignature;
    
    if (!isValid) {
      console.error('💳 [RAZORPAY] Signature verification failed');
      console.error('   Generated:', generated_signature.substring(0, 20) + '...');
      console.error('   Received:', razorpaySignature.substring(0, 20) + '...');
      console.error('   Text:', text);
    } else {
      console.log('✅ [RAZORPAY] Signature verified successfully');
    }
    
    return isValid;
  } catch (error) {
    console.error('Error verifying payment signature:', error);
    return false;
  }
};

// Verify webhook signature
const verifyWebhookSignature = (webhookBody, webhookSignature) => {
  try {
    if (!process.env.RAZORPAY_WEBHOOK_SECRET) {
      console.error('Razorpay webhook secret not configured');
      return false;
    }

    const generated_signature = crypto
      .createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET)
      .update(JSON.stringify(webhookBody))
      .digest('hex');

    return generated_signature === webhookSignature;
  } catch (error) {
    console.error('Error verifying webhook signature:', error);
    return false;
  }
};

module.exports = {
  initializeRazorpay,
  createRazorpayOrder,
  verifyPaymentSignature,
  verifyWebhookSignature
};
