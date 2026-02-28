const mongoose = require('mongoose');

/**
 * Chat Session Schema
 * Stores conversation history for voice/text agent interactions
 * Includes TTL (Time-To-Live) for automatic expiration
 */
const chatSessionSchema = new mongoose.Schema({
  sessionId: {
    type: String,
    required: [true, 'Session ID is required'],
    unique: true,
    index: true,
    trim: true
  },

  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'User ID is required'],
    index: true
  },

  phone: {
    type: String,
    trim: true
  },

  isVoice: {
    type: Boolean,
    default: true,
    description: 'Whether this session is voice-based'
  },

  language: {
    type: String,
    default: 'en',
    enum: ['en', 'hi', 'mr', 'gu', 'marathi', 'hindi', 'english'],
    description: 'Preferred language for this session'
  },

  messageHistory: [{
    role: {
      type: String,
      enum: ['user', 'assistant'],
      required: true
    },
    content: {
      type: String,
      required: true
    },
    timestamp: {
      type: Date,
      default: Date.now
    },
    messageType: {
      type: String,
      enum: ['text', 'voice', 'image'],
      default: 'text'
    },
    audioUrl: {
      type: String,
      description: 'URL to audio file for voice messages'
    },
    confidence: {
      type: Number,
      min: 0,
      max: 1,
      description: 'Confidence score for NLU extraction'
    }
  }],

  lastMessage: {
    content: String,
    timestamp: Date,
    role: String
  },

  context: {
    intent: {
      type: String,
      enum: [
        'order_medicine',
        'check_refill',
        'order_status',
        'upload_prescription',
        'chat_support',
        'other'
      ],
      description: 'Detected user intent'
    },
    confidence: {
      type: Number,
      min: 0,
      max: 1,
      description: 'Intent detection confidence'
    },
    cartStage: {
      type: String,
      enum: [
        'INITIATED',
        'MEDICINES_SELECTED',
        'PRESCRIPTION_UPLOADED',
        'QUANTITY_CONFIRMED',
        'DELIVERY_METHOD_SELECTED',
        'PAYMENT_METHOD_SELECTED',
        'ORDER_PLACED'
      ],
      default: 'INITIATED',
      description: 'Current stage in order creation flow'
    },
    medicines: [
      {
        type: String,
        description: 'Medicine names extracted from conversation'
      }
    ],
    totalAmount: {
      type: Number,
      default: 0,
      description: 'Running total for items selected'
    },
    prescriptionRequired: Boolean,
    prescriptionUploaded: Boolean,
    selectedDeliveryOption: String,
    selectedPaymentMethod: String
  },

  createdAt: {
    type: Date,
    default: Date.now,
    index: true
  },

  updatedAt: {
    type: Date,
    default: Date.now
  },

  expiresAt: {
    type: Date,
    default: function() {
      // 7 days from now
      return new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    },
    index: true,
    description: 'Session will be automatically deleted after this date'
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true }
});

// TTL index - MongoDB will automatically delete documents 0 seconds after expiresAt
chatSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

// Text search index
chatSessionSchema.index({
  'messageHistory.content': 'text',
  'context.medicines': 'text'
});

// Compound indexes for common queries
chatSessionSchema.index({ userId: 1, createdAt: -1 });
chatSessionSchema.index({ sessionId: 1, updatedAt: -1 });
chatSessionSchema.index({ 'context.intent': 1, createdAt: -1 });

/**
 * Find active sessions for a user
 */
chatSessionSchema.statics.findActiveByUser = function(userId) {
  return this.find({
    userId,
    expiresAt: { $gt: new Date() }
  }).sort({ updatedAt: -1 });
};

/**
 * Find or create session
 */
chatSessionSchema.statics.findOrCreate = function(sessionId, userId, data = {}) {
  return this.findOneAndUpdate(
    { sessionId },
    {
      ...data,
      userId,
      updatedAt: new Date()
    },
    {
      upsert: true,
      new: true,
      setDefaultsOnInsert: true
    }
  );
};

/**
 * Add message to history
 */
chatSessionSchema.methods.addMessage = function(role, content, options = {}) {
  this.messageHistory.push({
    role,
    content,
    ...options
  });
  this.lastMessage = {
    content,
    timestamp: new Date(),
    role
  };
  this.updatedAt = new Date();
  return this.save();
};

/**
 * Update context
 */
chatSessionSchema.methods.updateContext = function(contextUpdates) {
  Object.assign(this.context, contextUpdates);
  this.updatedAt = new Date();
  return this.save();
};

/**
 * Mark cart stage
 */
chatSessionSchema.methods.setCartStage = function(stage) {
  this.context.cartStage = stage;
  this.updatedAt = new Date();
  return this.save();
};

module.exports = mongoose.model('ChatSession', chatSessionSchema);
