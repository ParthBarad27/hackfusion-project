const axios = require('axios');
const Order = require('../models/Order');
const RefillNotification = require('../models/RefillNotification');
const Medicine = require('../models/Medicine');

// Prompt 70: Webhook Controllers

// Proxy emailbot request to n8n — keeps browser CORS out of the picture
const proxyEmailbot = async (req, res) => {
  const n8nUrl =
    process.env.N8N_EMAILBOT_URL || 'http://localhost:5678/webhook/emailbot';
  try {
    const response = await axios.post(n8nUrl, req.body, {
      headers: { 'Content-Type': 'application/json' },
      timeout: 15000,
    });
    return res.status(response.status).json(response.data);
  } catch (error) {
    const status = error.response?.status || 500;
    const data = error.response?.data || { error: error.message };
    console.error('proxyEmailbot: failed to reach n8n', error.message);
    return res.status(status).json(data);
  }
};

// Handle n8n order confirmation callback
const handleOrderConfirmed = async (req, res) => {
  try {
    const { orderId, status, message } = req.body;

    if (!orderId) {
      return res.status(400).json({
        success: false,
        error: 'Missing orderId'
      });
    }

    console.log(`n8n webhook: Order ${orderId} confirmation received. Status: ${status}`);

    // Log the webhook event (you could store this in a WebhookLog model)
    // const log = new WebhookLog({ source: 'n8n', event: 'order_confirmed', data: req.body });
    // await log.save();

    res.status(200).json({ 
      success: true, 
      message: 'Order confirmation webhook received' 
    });
  } catch (error) {
    console.error('Error handling order confirmation webhook:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
};

// Handle n8n refill reminder callback
const handleRefillReminder = async (req, res) => {
  try {
    const { userId, medicineId, status } = req.body;

    console.log(`n8n webhook: Refill reminder sent. UserId: ${userId}, MedicineId: ${medicineId}`);

    // Update notification sent status if needed
    if (medicineId && userId) {
      await RefillNotification.updateMany(
        { userId, medicineId, status: 'pending' },
        { $set: { notificationSentAt: new Date() } }
      );
    }

    res.status(200).json({ 
      success: true, 
      message: 'Refill reminder webhook received' 
    });
  } catch (error) {
    console.error('Error handling refill reminder webhook:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
};

// Handle n8n low stock alert callback
const handleLowStock = async (req, res) => {
  try {
    const { medicineId, action, status } = req.body;

    console.log(`n8n webhook: Low stock alert processed. MedicineId: ${medicineId}, Action: ${action}`);

    // You could update medicine or create restock order based on action
    // if (action === 'restock_initiated') {
    //   const medicine = await Medicine.findById(medicineId);
    //   // Update medicine with restock status
    // }

    res.status(200).json({ 
      success: true, 
      message: 'Low stock webhook received' 
    });
  } catch (error) {
    console.error('Error handling low stock webhook:', error);
    res.status(500).json({
      success: false,
      error: error.message
    });
  }
};

module.exports = {
  proxyEmailbot,
  handleOrderConfirmed,
  handleRefillReminder,
  handleLowStock
};
