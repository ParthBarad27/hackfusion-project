const mongoose = require('mongoose');

const refillNotificationSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  orderId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Order'
  },
  medicineId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Medicine',
    required: true
  },
  medicineName: {
    type: String,
    required: true
  },
  quantitySuggested: {
    type: Number,
    required: true
  },
  daysRemaining: {
    type: Number,
    default: 0
  },
  lastOrderDate: {
    type: Date
  },
  nextRefillDate: {
    type: Date,
    required: true
  },
  status: {
    type: String,
    enum: ['pending', 'snoozed', 'accepted', 'dismissed'],
    default: 'pending',
    index: true
  },
  notificationSentAt: {
    type: Date
  },
  responseReceivedAt: {
    type: Date
  },
  snoozeUntil: {
    type: Date
  }
}, {
  timestamps: true
});

// Index for efficient queries
refillNotificationSchema.index({ userId: 1, status: 1 });
refillNotificationSchema.index({ nextRefillDate: 1 });

const RefillNotification = mongoose.model('RefillNotification', refillNotificationSchema);

module.exports = RefillNotification;
