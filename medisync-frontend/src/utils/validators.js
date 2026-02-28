import { z } from 'zod';

// Auth Schemas
export const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

export const signupSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Invalid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  confirmPassword: z.string(),
  phone: z.string().regex(/^\+?[1-9]\d{1,14}$/, 'Invalid phone number'),
  address: z.string().optional(),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords don't match",
  path: ['confirmPassword'],
});

export const profileSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Invalid email address'),
  phone: z.string().regex(/^\+?[1-9]\d{1,14}$/, 'Invalid phone number'),
  address: z.string().optional(),
  dateOfBirth: z.string().optional(),
  gender: z.enum(['male', 'female', 'other']).optional(),
  emergencyContact: z.object({
    name: z.string().optional(),
    phone: z.string().optional(),
    relationship: z.string().optional(),
  }).optional(),
});

// Medicine Schemas
export const medicineSchema = z.object({
  name: z.string().min(2, 'Medicine name is required'),
  genericName: z.string().optional(),
  form: z.enum([
    'tablet',
    'capsule',
    'syrup',
    'injection',
    'drops',
    'inhaler',
    'cream',
    'ointment',
    'gel',
    'powder',
    'suspension',
  ]),
  price: z.number().positive('Price must be greater than 0'),
  stockQuantity: z.number().min(0, 'Stock cannot be negative'),
  category: z.string().optional(),
  manufacturer: z.string().optional(),
  description: z.string().optional(),
  prescriptionRequired: z.boolean().optional(),
  dosage: z.string().optional(),
  sideEffects: z.array(z.string()).optional(),
  contraindications: z.array(z.string()).optional(),
});

// Stock Adjustment Schema
export const stockSchema = z.object({
  adjustmentType: z.enum(['add', 'remove', 'set']),
  quantity: z.number().positive('Quantity must be greater than 0'),
  reason: z.enum([
    'received_delivery',
    'manual_count',
    'damaged',
    'returned',
    'expired',
    'sold',
    'other',
  ]),
  notes: z.string().optional(),
});

// Prescription Schema
export const prescriptionSchema = z.object({
  doctorName: z.string().min(2, 'Doctor name is required'),
  doctorContact: z.string().optional(),
  hospitalName: z.string().optional(),
  diagnosis: z.string().optional(),
  medicines: z.array(
    z.object({
      name: z.string(),
      dosage: z.string(),
      frequency: z.string(),
      duration: z.string(),
    })
  ).min(1, 'At least one medicine is required'),
  notes: z.string().optional(),
});

// Order Schema
export const orderSchema = z.object({
  deliveryAddress: z.string().min(10, 'Please provide a complete delivery address'),
  deliveryType: z.enum(['standard', 'express', 'emergency']),
  paymentMethod: z.enum(['online', 'cod']),
  prescriptionId: z.string().optional(),
  notes: z.string().optional(),
});

// Feedback Schema
export const feedbackSchema = z.object({
  medicineId: z.string(),
  rating: z.number().min(1).max(5),
  comment: z.string().min(10, 'Please provide at least 10 characters').max(500),
  sideEffects: z.array(z.string()).optional(),
  wouldRecommend: z.boolean(),
});

// Pharmacist Review Schema
export const pharmacistReviewSchema = z.object({
  decision: z.enum(['approve', 'reject', 'request_info']),
  notes: z.string().min(10, 'Please provide detailed notes'),
  alternativeMedicines: z.array(z.string()).optional(),
  warnings: z.string().optional(),
});

// Config Schema
export const configSchema = z.object({
  pharmacyName: z.string().min(2),
  contactNumber: z.string().regex(/^\+?[1-9]\d{1,14}$/),
  email: z.string().email(),
  address: z.string().min(10),
  operatingHours: z.string(),
  deliveryCharges: z.object({
    standard: z.number().min(0),
    express: z.number().min(0),
    emergency: z.number().min(0),
  }),
  gstPercentage: z.number().min(0).max(100),
  pharmacistReviewSLA: z.number().positive(),
});

// Validator Helper Functions
export const validateForm = (schema, data) => {
  try {
    schema.parse(data);
    return { success: true, errors: {} };
  } catch (error) {
    if (error instanceof z.ZodError) {
      const errors = {};
      error.errors.forEach((err) => {
        const path = err.path.join('.');
        errors[path] = err.message;
      });
      return { success: false, errors };
    }
    return { success: false, errors: { _form: 'Validation failed' } };
  }
};

export const validateField = (schema, field, value) => {
  try {
    const fieldSchema = schema.shape[field];
    if (fieldSchema) {
      fieldSchema.parse(value);
      return { success: true, error: null };
    }
    return { success: true, error: null };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return { success: false, error: error.errors[0].message };
    }
    return { success: false, error: 'Validation failed' };
  }
};
