import toast from 'react-hot-toast';

/**
 * Loads the Razorpay SDK script dynamically
 * @returns {Promise<boolean>} - true if loaded successfully, false otherwise
 */
export const loadRazorpayScript = () => {
  return new Promise((resolve) => {
    // Check if Razorpay is already loaded
    if (window.Razorpay) {
      resolve(true);
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    
    script.onload = () => {
      console.log('Razorpay SDK loaded successfully');
      resolve(true);
    };
    
    script.onerror = () => {
      console.error('Failed to load Razorpay SDK');
      resolve(false);
    };
    
    document.body.appendChild(script);
  });
};

/**
 * Opens Razorpay checkout modal
 * @param {Object} options - Checkout options
 * @param {number} options.amount - Amount in paise (multiply rupees by 100)
 * @param {string} options.currency - Currency code (default: 'INR')
 * @param {string} options.orderId - Order ID from backend
 * @param {Object} options.user - User details
 * @param {Function} options.onSuccess - Success callback
 * @param {Function} options.onFailure - Failure callback
 */
export const openRazorpayCheckout = async ({
  amount,
  currency = 'INR',
  orderId,
  user,
  onSuccess,
  onFailure,
}) => {
  const loaded = await loadRazorpayScript();
  
  if (!loaded) {
    toast.error('Payment gateway failed to load. Please try again.');
    return;
  }

  const options = {
    key: import.meta.env.VITE_RAZORPAY_KEY_ID,
    amount, // Amount in paise
    currency,
    name: 'MediSync Pharmacy',
    description: 'Medicine Order Payment',
    order_id: orderId,
    prefill: {
      name: user.name,
      email: user.email,
      contact: user.phone,
    },
    theme: {
      color: '#0c45b3', // Brand blue
    },
    handler: (response) => {
      // Payment successful
      console.log('Payment successful:', response);
      if (onSuccess) {
        onSuccess(response);
      }
    },
    modal: {
      ondismiss: () => {
        // User closed the checkout modal
        console.log('Payment cancelled by user');
        if (onFailure) {
          onFailure(new Error('Payment cancelled'));
        }
      },
    },
  };

  try {
    const rzp = new window.Razorpay(options);
    
    // Handle payment errors
    rzp.on('payment.failed', (response) => {
      console.error('Payment failed:', response.error);
      toast.error(response.error.description || 'Payment failed');
      if (onFailure) {
        onFailure(response.error);
      }
    });
    
    // Open checkout modal
    rzp.open();
  } catch (error) {
    console.error('Error opening Razorpay:', error);
    toast.error('Failed to open payment gateway');
    if (onFailure) {
      onFailure(error);
    }
  }
};

/**
 * Verify payment on backend
 * @param {Object} paymentData - Payment response from Razorpay
 * @returns {Promise} - Backend verification response
 */
export const verifyPayment = async (paymentData, apiService) => {
  try {
    const response = await apiService.post('/payments/verify', {
      razorpay_order_id: paymentData.razorpay_order_id,
      razorpay_payment_id: paymentData.razorpay_payment_id,
      razorpay_signature: paymentData.razorpay_signature,
    });
    return response.data;
  } catch (error) {
    console.error('Payment verification failed:', error);
    throw error;
  }
};
