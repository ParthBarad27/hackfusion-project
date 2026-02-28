const mongoose = require('mongoose');

const inventoryLogSchema = new mongoose.Schema({
  medicineId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Medicine',
    required: true,
    index: true
  },
  action: {
    type: String,
    enum: ['add', 'remove', 'adjust', 'sale', 'restock', 'adjustment', 'alert'],
    required: true
  },
  // Support both naming conventions
  previousQuantity: Number,
  newQuantity: Number,
  quantityBefore: Number,
  quantityAfter: Number,
  quantityChanged: {
    type: Number,
    required: true
  },
  reason: String,
  // Support both user field names
  updatedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  performedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  // Additional metadata for job-specific data
  metadata: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  }
}, {
  timestamps: true
});

// Index for faster queries
inventoryLogSchema.index({ medicineId: 1, createdAt: -1 });

module.exports = mongoose.model('InventoryLog', inventoryLogSchema);
