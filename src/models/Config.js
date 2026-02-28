const mongoose = require('mongoose');

const configSchema = new mongoose.Schema({
  key: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  value: {
    type: mongoose.Schema.Types.Mixed,
    required: true
  },
  description: {
    type: String
  },
  category: {
    type: String,
    enum: ['system', 'features', 'delivery', 'notifications', 'payment', 'inventory'],
    default: 'system'
  },
  updatedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }
}, {
  timestamps: true
});

// Default system configurations
const defaultConfigs = [
  { key: 'refill_reminder_days', value: 7, description: 'Days before refill to send reminder', category: 'system' },
  { key: 'low_stock_threshold', value: 20, description: 'Stock quantity threshold for low stock alert', category: 'inventory' },
  { key: 'delivery_charge_standard', value: 50, description: 'Delivery charge for standard delivery (INR)', category: 'delivery' },
  { key: 'delivery_charge_express', value: 100, description: 'Delivery charge for express delivery (INR)', category: 'delivery' },
  { key: 'delivery_charge_emergency', value: 200, description: 'Delivery charge for emergency delivery (INR)', category: 'delivery' },
  { key: 'gst_rate', value: 12, description: 'GST rate percentage', category: 'system' },
  { key: 'supported_languages', value: ['en', 'hi', 'mr', 'gu'], description: 'Supported languages', category: 'system' },
  { key: 'feature_voice_ordering', value: true, description: 'Enable voice ordering feature', category: 'features' },
  { key: 'feature_proactive_refills', value: true, description: 'Enable proactive refill reminders', category: 'features' },
  { key: 'feature_drug_interaction_check', value: true, description: 'Enable drug interaction checking', category: 'features' },
  { key: 'feature_ai_chat', value: true, description: 'Enable AI chat for ordering', category: 'features' }
];

const Config = mongoose.model('Config', configSchema);

module.exports = { Config, defaultConfigs };
