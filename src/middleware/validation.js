// Prompt 88: Validation Middleware
const { body, param, query, validationResult } = require('express-validator');

// Validation error formatter
const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      error: {
        message: 'Validation Error',
        code: 'VALIDATION_ERROR',
        details: errors.array().map(err => ({
          field: err.path || err.param,
          message: err.msg,
          value: err.value
        }))
      }
    });
  }
  
  next();
};

// Validate signup
const validateSignup = [
  body('name')
    .trim()
    .notEmpty().withMessage('Name is required')
    .isLength({ min: 2, max: 100 }).withMessage('Name must be between 2 and 100 characters'),
  
  body('email')
    .trim()
    .notEmpty().withMessage('Email is required')
    .isEmail().withMessage('Please provide a valid email address')
    .normalizeEmail(),
  
  body('phone')
    .trim()
    .notEmpty().withMessage('Phone number is required')
    .matches(/^[6-9]\d{9}$/).withMessage('Please provide a valid 10-digit Indian phone number'),
  
  body('password')
    .notEmpty().withMessage('Password is required')
    .isLength({ min: 8 }).withMessage('Password must be at least 8 characters long')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/).withMessage('Password must contain at least one uppercase letter, one lowercase letter, and one number'),
  
  body('role')
    .optional()
    .isIn(['user', 'pharmacist', 'admin']).withMessage('Invalid role'),
  
  handleValidationErrors
];

// Validate signin
const validateSignin = [
  body('email')
    .optional()
    .trim()
    .isEmail().withMessage('Please provide a valid email address'),
  
  body('phone')
    .optional()
    .trim()
    .matches(/^[6-9]\d{9}$/).withMessage('Please provide a valid phone number'),
  
  body('password')
    .notEmpty().withMessage('Password is required'),
  
  // Must provide either email or phone
  body().custom((value, { req }) => {
    if (!req.body.email && !req.body.phone) {
      throw new Error('Please provide either email or phone number');
    }
    return true;
  }),
  
  handleValidationErrors
];

// Validate order creation
const validateOrder = [
  body('medicines')
    .isArray({ min: 1 }).withMessage('Order must contain at least one medicine')
    .custom((medicines) => {
      for (const item of medicines) {
        if (!item.medicine || !item.quantity) {
          throw new Error('Each medicine must have medicine ID and quantity');
        }
        if (item.quantity < 1 || item.quantity > 100) {
          throw new Error('Quantity must be between 1 and 100');
        }
      }
      return true;
    }),
  
  body('deliveryAddress')
    .optional()
    .isObject().withMessage('Delivery address must be an object'),
  
  body('deliveryAddress.fullAddress')
    .optional()
    .trim()
    .notEmpty().withMessage('Full address is required'),
  
  body('deliveryAddress.pincode')
    .optional()
    .matches(/^\d{6}$/).withMessage('Please provide a valid 6-digit pincode'),
  
  body('deliveryOption')
    .optional()
    .isIn(['standard', 'express', 'emergency']).withMessage('Invalid delivery option'),
  
  body('prescription')
    .optional()
    .isMongoId().withMessage('Invalid prescription ID'),
  
  handleValidationErrors
];

// Validate prescription upload
const validatePrescription = [
  body('orderId')
    .optional()
    .isMongoId().withMessage('Invalid order ID'),
  
  // File validation is done via multer middleware
  
  handleValidationErrors
];

// Validate medicine creation/update
const validateMedicine = [
  body('name')
    .trim()
    .notEmpty().withMessage('Medicine name is required')
    .isLength({ min: 2, max: 200 }).withMessage('Name must be between 2 and 200 characters'),
  
  body('genericName')
    .optional()
    .trim()
    .isLength({ min: 2, max: 200 }).withMessage('Generic name must be between 2 and 200 characters'),
  
  body('dosage')
    .optional()
    .trim(),
  
  body('form')
    .optional()
    .isIn(['tablet', 'capsule', 'syrup', 'injection', 'cream', 'drops', 'inhaler', 'other'])
    .withMessage('Invalid medicine form'),
  
  body('stock')
    .optional()
    .isInt({ min: 0 }).withMessage('Stock must be a non-negative integer'),
  
  body('price')
    .optional()
    .isFloat({ min: 0 }).withMessage('Price must be a positive number'),
  
  body('requiresPrescription')
    .optional()
    .isBoolean().withMessage('requiresPrescription must be boolean'),
  
  body('category')
    .optional()
    .trim(),
  
  body('manufacturer')
    .optional()
    .trim(),
  
  handleValidationErrors
];

// Validate feedback submission
const validateFeedback = [
  body('orderId')
    .notEmpty().withMessage('Order ID is required')
    .isMongoId().withMessage('Invalid order ID'),
  
  body('medicineId')
    .notEmpty().withMessage('Medicine ID is required')
    .isMongoId().withMessage('Invalid medicine ID'),
  
  body('feedbackType')
    .optional()
    .isIn(['effectiveness', 'side_effects', 'general']).withMessage('Invalid feedback type'),
  
  body('effectiveness')
    .optional()
    .isIn(['better', 'same', 'worse']).withMessage('Invalid effectiveness value'),
  
  body('rating')
    .optional()
    .isInt({ min: 1, max: 5 }).withMessage('Rating must be between 1 and 5'),
  
  body('sideEffects')
    .optional()
    .isArray().withMessage('Side effects must be an array'),
  
  body('notes')
    .optional()
    .trim()
    .isLength({ max: 1000 }).withMessage('Notes must not exceed 1000 characters'),
  
  handleValidationErrors
];

// Validate MongoDB ObjectId
const validateObjectId = (paramName = 'id') => [
  param(paramName)
    .isMongoId().withMessage(`Invalid ${paramName}`),
  
  handleValidationErrors
];

// Validate query pagination
const validatePagination = [
  query('page')
    .optional()
    .isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  
  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
  
  handleValidationErrors
];

// Validate password reset
const validatePasswordReset = [
  body('email')
    .trim()
    .notEmpty().withMessage('Email is required')
    .isEmail().withMessage('Please provide a valid email address'),
  
  handleValidationErrors
];

// Validate new password
const validateNewPassword = [
  body('password')
    .notEmpty().withMessage('Password is required')
    .isLength({ min: 8 }).withMessage('Password must be at least 8 characters long')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/).withMessage('Password must contain at least one uppercase letter, one lowercase letter, and one number'),
  
  body('confirmPassword')
    .notEmpty().withMessage('Please confirm your password')
    .custom((value, { req }) => {
      if (value !== req.body.password) {
        throw new Error('Passwords do not match');
      }
      return true;
    }),
  
  handleValidationErrors
];

module.exports = {
  validateSignup,
  validateSignin,
  validateOrder,
  validatePrescription,
  validateMedicine,
  validateFeedback,
  validateObjectId,
  validatePagination,
  validatePasswordReset,
  validateNewPassword,
  handleValidationErrors
};
