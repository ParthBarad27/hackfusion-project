const mongoose = require('mongoose');

// Order Item Schema
const orderItemSchema = new mongoose.Schema({
  medicineId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Medicine',
    required: true
  },
  quantity: {
    type: Number,
    required: [true, 'Quantity is required'],
    min: [1, 'Quantity must be at least 1']
  },
  dosage: {
    type: String,
    trim: true
  },
  frequency: {
    type: String,
    trim: true
  },
  price: {
    type: Number,
    required: true,
    min: [0, 'Price cannot be negative']
  }
}, { _id: true });

// Status History Schema
const statusHistorySchema = new mongoose.Schema({
  status: {
    type: String,
    required: true
  },
  timestamp: {
    type: Date,
    default: Date.now
  },
  note: {
    type: String,
    trim: true
  }
}, { _id: false });

const orderSchema = new mongoose.Schema({
  orderId: {
    type: String,
    unique: true,
    default: function() {
      // Generate a fallback orderId immediately
      const timestamp = Date.now();
      const randomStr = Math.random().toString(36).substring(2, 9).toUpperCase();
      return `ORD_${timestamp}_${randomStr}`;
    }
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  items: {
    type: [orderItemSchema],
    required: true,
    validate: {
      validator: function(items) {
        return items && items.length > 0;
      },
      message: 'Order must have at least one item'
    }
  },
  familyMemberId: {
    type: mongoose.Schema.Types.ObjectId
  },
  subtotal: {
    type: Number,
    required: true,
    min: [0, 'Subtotal cannot be negative']
  },
  gst: {
    type: Number,
    required: true,
    min: [0, 'GST cannot be negative']
  },
  deliveryCharge: {
    type: Number,
    required: true,
    default: 0,
    min: [0, 'Delivery charge cannot be negative']
  },
  total: {
    type: Number,
    required: true,
    min: [0, 'Total cannot be negative']
  },
  deliveryOption: {
    type: String,
    enum: ['standard', 'express', 'emergency', 'urgent'],
    default: 'standard',
    required: true
  },
  shippingAddress: {
    street: {
      type: String,
      trim: true
    },
    city: {
      type: String,
      trim: true
    },
    state: {
      type: String,
      trim: true
    },
    pincode: {
      type: String,
      trim: true
    }
  },
  contactPhone: {
    type: String,
    trim: true
  },
  paymentMethod: {
    type: String,
    enum: ['razorpay', 'cod', 'card', 'upi', 'wallet'],
    default: 'razorpay'
  },
  prescriptionId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Prescription'
  },
  status: {
    type: String,
    enum: [
      'pending',
      'pending_payment',
      'confirmed',
      'payment_successful',
      'approved',
      'rejected',
      'preparing',
      'dispatched',
      'delivered',
      'cancelled'
    ],
    default: 'pending_payment',
    required: true,
    index: true
  },
  paymentId: {
    type: String,
    trim: true
  },
  invoiceUrl: {
    type: String,
    trim: true
  },
  invoiceImageUrl: {
    type: String,
    trim: true
  },
  notificationSchedule: {
    morning: { type: String, default: '08:00' },
    afternoon: { type: String, default: '14:00' },
    evening: { type: String, default: '20:00' }
  },
  rejectionReason: {
    type: String,
    trim: true
  },
  approvedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  trackingId: {
    type: String,
    trim: true
  },
  statusHistory: [statusHistorySchema],
  deliveredAt: {
    type: Date
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes
orderSchema.index({ userId: 1, status: 1 });
orderSchema.index({ createdAt: -1 });

// Pre-save middleware to generate orderId with better format
orderSchema.pre('save', async function() {
  try {
    const date = new Date();
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    
    // Count today's orders
    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const endOfDay = new Date();
    endOfDay.setHours(23, 59, 59, 999);
    
    const count = await this.constructor.countDocuments({
      createdAt: { $gte: startOfDay, $lte: endOfDay }
    });
    
    const orderNumber = String(count + 1).padStart(3, '0');
    const randomSuffix = Math.random().toString(36).substring(2, 6).toUpperCase();
    this.orderId = `ORD_${year}${month}${day}_${orderNumber}_${randomSuffix}`;
  } catch (error) {
    // If counting fails, just keep the default orderId that was already set
    console.warn('⚠️ [ORDER] Could not enhance orderId format:', error.message);
    // orderId is already set from the default function, so we don't need to do anything
  }
});

// Pre-save middleware to add status to history
orderSchema.pre('save', function() {
  if (this.isModified('status') && !this.isNew) {
    this.statusHistory.push({
      status: this.status,
      timestamp: new Date()
    });
  } else if (this.isNew && this.status) {
    // Initialize status history for new orders
    this.statusHistory = [{
      status: this.status,
      timestamp: new Date()
    }];
  }
});

// Virtual for calculating total
orderSchema.virtual('calculatedTotal').get(function() {
  return this.subtotal + this.gst + this.deliveryCharge;
});

module.exports = mongoose.model('Order', orderSchema);
