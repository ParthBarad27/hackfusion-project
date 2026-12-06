const mongoose = require('mongoose');

const doctorSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    specialization: { type: String, required: true, trim: true },
    qualification: { type: String, default: '', trim: true },
    experienceYears: { type: Number, default: 0, min: 0 },
    contactNumber: { type: String, required: true, trim: true },
    email: { type: String, default: '', trim: true, lowercase: true },
    clinicName: { type: String, default: '', trim: true },
    location: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true },
    state: { type: String, required: true, trim: true },
    pincode: { type: String, default: '', trim: true },
    consultationFee: { type: Number, default: 0, min: 0 },
    availableDays: { type: [String], default: [] },
    availableTime: { type: String, default: '' },
    rating: { type: Number, default: 4.2, min: 1, max: 5 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

doctorSchema.index({ city: 1, specialization: 1, isActive: 1 });
doctorSchema.index({ contactNumber: 1 }, { unique: true });

module.exports = mongoose.model('Doctor', doctorSchema);