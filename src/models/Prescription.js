const mongoose = require('mongoose');

const prescriptionSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  fileUrl: {
    type: String,
    required: true
  },
  cloudinary_public_id: {
    // Stored when uploaded via Cloudinary — used for deletion
    type: String,
    default: null
  },
  fileName: {
    type: String,
    required: true
  },
  fileType: {
    type: String,
    required: true,
    enum: ['image/jpeg', 'image/jpg', 'image/png', 'application/pdf']
  },
  extractedData: {
    doctorName: String,
    doctorAddress: String,
    registrationNo: String,
    hospitalName: String,
    date: Date,
    medicines: [{
      medicineId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Medicine',
      },
      name: String,
      dosage: String,
      frequency: String,
      duration: String,
      quantity: Number,
      // Extended fields extracted via OCR + Ollama
      brandName:        String,
      drugClass:        String,
      medicineCategory: String,
      prescriptionType: { type: String, enum: ['OTC', 'Prescription'], default: 'Prescription' },
      form:             String,
      strength:         String,
    }],
    signaturePresent: Boolean,
    stampPresent: Boolean,
    rawOcrText: String,
  },
  validated: {
    type: Boolean,
    default: false
  },
  confidenceScore: {
    type: Number,
    min: 0,
    max: 100
  },
  validationStatus: {
    type: String,
    enum: ['pending', 'validated', 'rejected', 'manual_review_required'],
    default: 'pending',
    index: true
  },
  validatedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  rejectionReason: String,
  expiresAt: {
    type: Date,
    // Will be set to 6 months from prescription date when analyzed
  },
  isActive: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

// Index for efficient queries
prescriptionSchema.index({ userId: 1, validationStatus: 1 });
prescriptionSchema.index({ createdAt: -1 });

// Virtual for checking if prescription is expired
prescriptionSchema.virtual('isExpired').get(function() {
  if (!this.expiresAt) return false;
  return new Date() > this.expiresAt;
});

// Ensure virtuals are included in JSON
prescriptionSchema.set('toJSON', { virtuals: true });
prescriptionSchema.set('toObject', { virtuals: true });

const Prescription = mongoose.model('Prescription', prescriptionSchema);

module.exports = Prescription;
