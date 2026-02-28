const mongoose = require('mongoose');

const feedbackSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  orderId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Order',
    required: true
  },
  medicineId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Medicine'
  },
  feedbackType: {
    type: String,
    enum: ['effectiveness', 'side_effects', 'general'],
    required: true
  },
  effectiveness: {
    type: String,
    enum: ['better', 'same', 'worse'],
    required: function() {
      return this.feedbackType === 'effectiveness';
    }
  },
  sideEffects: [{
    type: String
  }],
  severity: {
    type: String,
    enum: ['mild', 'moderate', 'severe'],
    required: function() {
      return this.feedbackType === 'side_effects' && this.sideEffects.length > 0;
    }
  },
  rating: {
    type: Number,
    min: 1,
    max: 5,
    required: function() {
      return this.feedbackType === 'general';
    }
  },
  notes: {
    type: String
  },
  responseStatus: {
    type: String,
    enum: ['pending', 'acknowledged', 'action_taken'],
    default: 'pending'
  },
  requiresPharmacistReview: {
    type: Boolean,
    default: false
  },
  reviewedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  reviewedAt: {
    type: Date
  },
  pharmacistNotes: {
    type: String
  }
}, {
  timestamps: true
});

// Index for efficient queries
feedbackSchema.index({ userId: 1, orderId: 1 });
feedbackSchema.index({ requiresPharmacistReview: 1, responseStatus: 1 });

// Pre-save middleware to flag serious side effects for review
feedbackSchema.pre('save', function(next) {
  if (this.feedbackType === 'side_effects' && this.severity === 'severe') {
    this.requiresPharmacistReview = true;
  }
  next();
});

const Feedback = mongoose.model('Feedback', feedbackSchema);

module.exports = Feedback;
