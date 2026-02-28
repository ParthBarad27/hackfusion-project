const axios = require('axios');

// Prompt 69: n8n Webhook Utility

// Trigger order confirmation workflow
const triggerOrderConfirmation = async (orderData) => {
  try {
    const webhookUrl = process.env.N8N_ORDER_CONFIRMATION_WEBHOOK;
    
    if (!webhookUrl) {
      console.warn('n8n order confirmation webhook URL not configured');
      return { success: false, message: 'Webhook not configured' };
    }

    const payload = {
      orderId: orderData.orderId,
      customerName: orderData.customerName,
      customerEmail: orderData.customerEmail,
      customerPhone: orderData.customerPhone,
      total: orderData.total,
      items: orderData.items,
      deliveryOption: orderData.deliveryOption,
      timestamp: new Date().toISOString()
    };

    const response = await axios.post(webhookUrl, payload, {
      headers: { 'Content-Type': 'application/json' },
      timeout: 10000 // 10 seconds timeout
    });

    console.log('Order confirmation webhook triggered:', response.data);
    return { success: true, data: response.data };
  } catch (error) {
    console.error('Error triggering order confirmation webhook:', error.message);
    return { success: false, error: error.message };
  }
};

// Trigger refill reminder workflow
const triggerRefillReminder = async (refillData) => {
  try {
    const webhookUrl = process.env.N8N_REFILL_REMINDER_WEBHOOK;
    
    if (!webhookUrl) {
      console.warn('n8n refill reminder webhook URL not configured');
      return { success: false, message: 'Webhook not configured' };
    }

    const payload = {
      userId: refillData.userId,
      userName: refillData.userName,
      userPhone: refillData.userPhone,
      userEmail: refillData.userEmail,
      medicineName: refillData.medicineName,
      daysRemaining: refillData.daysRemaining,
      quantitySuggested: refillData.quantitySuggested,
      nextRefillDate: refillData.nextRefillDate,
      timestamp: new Date().toISOString()
    };

    const response = await axios.post(webhookUrl, payload, {
      headers: { 'Content-Type': 'application/json' },
      timeout: 10000
    });

    console.log('Refill reminder webhook triggered:', response.data);
    return { success: true, data: response.data };
  } catch (error) {
    console.error('Error triggering refill reminder webhook:', error.message);
    return { success: false, error: error.message };
  }
};

// Trigger low stock alert workflow
const triggerLowStockAlert = async (medicineData) => {
  try {
    const webhookUrl = process.env.N8N_LOW_STOCK_WEBHOOK;
    
    if (!webhookUrl) {
      console.warn('n8n low stock webhook URL not configured');
      return { success: false, message: 'Webhook not configured' };
    }

    const payload = {
      medicineId: medicineData.medicineId,
      medicineName: medicineData.medicineName,
      currentStock: medicineData.currentStock,
      threshold: medicineData.threshold,
      category: medicineData.category,
      supplier: medicineData.supplier,
      timestamp: new Date().toISOString()
    };

    const response = await axios.post(webhookUrl, payload, {
      headers: { 'Content-Type': 'application/json' },
      timeout: 10000
    });

    console.log('Low stock alert webhook triggered:', response.data);
    return { success: true, data: response.data };
  } catch (error) {
    console.error('Error triggering low stock alert webhook:', error.message);
    return { success: false, error: error.message };
  }
};

// Generic webhook trigger
const triggerWebhook = async (webhookUrl, payload) => {
  try {
    if (!webhookUrl) {
      return { success: false, message: 'Webhook URL not provided' };
    }

    const response = await axios.post(webhookUrl, payload, {
      headers: { 'Content-Type': 'application/json' },
      timeout: 10000
    });

    return { success: true, data: response.data };
  } catch (error) {
    console.error('Error triggering webhook:', error.message);
    return { success: false, error: error.message };
  }
};

module.exports = {
  triggerOrderConfirmation,
  triggerRefillReminder,
  triggerLowStockAlert,
  triggerWebhook
};
