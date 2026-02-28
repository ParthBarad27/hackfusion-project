const mongoose = require('mongoose');

const medicineSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Please provide medicine name'],
    trim: true
  },
  genericName: {
    type: String,
    trim: true
  },
  dosage: {
    type: String,
    trim: true
  },
  form: {
    type: String,
    required: [true, 'Please provide medicine form'],
    enum: ['tablet', 'syrup', 'injection', 'capsule', 'ointment', 'drops', 'inhaler', 'cream', 'gel', 'powder', 'suspension', 'other'],
    lowercase: true
  },
  stockQuantity: {
    type: Number,
    required: [true, 'Please provide stock quantity'],
    min: [0, 'Stock quantity cannot be negative'],
    default: 0
  },
  unit: {
    type: String,
    default: 'pieces',
    trim: true
  },
  price: {
    type: Number,
    required: [true, 'Please provide medicine price'],
    min: [0, 'Price cannot be negative']
  },
  prescriptionRequired: {
    type: Boolean,
    default: false
  },
  riskLevel: {
    type: String,
    enum: ['low', 'medium', 'high'],
    default: 'low',
    lowercase: true
  },
  category: {
    type: String,
    required: [true, 'Please provide medicine category'],
    trim: true
  },
  manufacturer: {
    type: String,
    required: [true, 'Please provide manufacturer name'],
    trim: true
  },
  description: {
    type: String,
    maxlength: [1000, 'Description cannot be more than 1000 characters']
  },
  sideEffects: [{
    type: String,
    trim: true
  }],
  contraindications: [{
    type: String,
    trim: true
  }],
  activeIngredients: [{
    type: String,
    trim: true
  }],
  isActive: {
    type: Boolean,
    default: true
  },
  minStockLevel: {
    type: Number,
    default: 10,
    min: [0, 'Minimum stock level cannot be negative']
  },
  expiryDate: {
    type: Date
  },
  manufacturingDate: {
    type: Date
  },
  batchNumber: {
    type: String,
    trim: true
  },
  imageUrl: {
    type: String
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes for faster search
medicineSchema.index({ name: 1 }, { unique: true });
medicineSchema.index({ genericName: 1 });
medicineSchema.index({ name: 'text', genericName: 'text', description: 'text' });
medicineSchema.index({ category: 1, isActive: 1 });
medicineSchema.index({ prescriptionRequired: 1 });

// Virtual for stock status
medicineSchema.virtual('stockStatus').get(function() {
  if (this.stockQuantity === 0) return 'Out of Stock';
  if (this.stockQuantity <= this.minStockLevel) return 'Low Stock';
  return 'In Stock';
});

// Virtual for expiry status
medicineSchema.virtual('expiryStatus').get(function() {
  if (!this.expiryDate) return 'Not Set';
  
  const today = new Date();
  const thirtyDaysFromNow = new Date();
  thirtyDaysFromNow.setDate(today.getDate() + 30);
  
  if (this.expiryDate < today) return 'Expired';
  if (this.expiryDate <= thirtyDaysFromNow) return 'Expiring Soon';
  return 'Valid';
});

module.exports = mongoose.model('Medicine', medicineSchema);
