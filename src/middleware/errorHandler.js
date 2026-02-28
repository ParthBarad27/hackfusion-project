// Prompt 87: Global Error Handler
const mongoose = require('mongoose');

// Custom Error Classes
class AppError extends Error {
  constructor(message, statusCode) {
    super(message);
    this.statusCode = statusCode;
    this.status = `${statusCode}`.startsWith('4') ? 'fail' : 'error';
    this.isOperational = true;

    Error.captureStackTrace(this, this.constructor);
  }
}

// Handle mongoose validation errors
const handleValidationError = (err) => {
  const errors = Object.values(err.errors).map(el => ({
    field: el.path,
    message: el.message
  }));

  return {
    statusCode: 400,
    message: 'Validation Error',
    errors
  };
};

// Handle mongoose cast errors (invalid ObjectId)
const handleCastError = (err) => {
  return {
    statusCode: 400,
    message: `Invalid ${err.path}: ${err.value}`,
    errors: [{ field: err.path, message: 'Invalid ID format' }]
  };
};

// Handle duplicate key errors
const handleDuplicateKeyError = (err) => {
  const field = Object.keys(err.keyValue)[0];
  const value = err.keyValue[field];

  return {
    statusCode: 409,
    message: `${field} already exists`,
    errors: [{ field, message: `${field} "${value}" is already registered` }]
  };
};

// Handle JWT errors
const handleJWTError = () => {
  return {
    statusCode: 401,
    message: 'Invalid token. Please log in again.',
    errors: [{ field: 'token', message: 'Token is invalid' }]
  };
};

const handleJWTExpiredError = () => {
  return {
    statusCode: 401,
    message: 'Your token has expired. Please log in again.',
    errors: [{ field: 'token', message: 'Token has expired' }]
  };
};

// Send error response in development
const sendErrorDev = (err, res) => {
  res.status(err.statusCode || 500).json({
    success: false,
    error: {
      message: err.message,
      code: err.code || 'INTERNAL_ERROR',
      statusCode: err.statusCode,
      stack: err.stack,
      details: err.errors || []
    }
  });
};

// Send error response in production
const sendErrorProd = (err, res) => {
  // Operational, trusted error: send message to client
  if (err.isOperational) {
    res.status(err.statusCode || 500).json({
      success: false,
      error: {
        message: err.message,
        code: err.code || 'OPERATIONAL_ERROR',
        details: err.errors || []
      }
    });
  } 
  // Programming or unknown error: don't leak details
  else {
    console.error('💥 ERROR:', err);

    res.status(500).json({
      success: false,
      error: {
        message: 'Something went wrong',
        code: 'INTERNAL_SERVER_ERROR'
      }
    });
  }
};

// Global error handler middleware
const errorHandler = (err, req, res, next) => {
  // Log error details
  console.error('🚨 Error occurred:');
  console.error('Timestamp:', new Date().toISOString());
  console.error('User:', req.user?.email || 'Anonymous');
  console.error('Endpoint:', `${req.method} ${req.originalUrl}`);
  console.error('Error:', err.message);

  // Set default values
  err.statusCode = err.statusCode || 500;
  err.status = err.status || 'error';

  let error = { ...err };
  error.message = err.message;

  // Handle specific error types
  if (err.name === 'ValidationError') {
    const handled = handleValidationError(err);
    error.statusCode = handled.statusCode;
    error.message = handled.message;
    error.errors = handled.errors;
    error.isOperational = true;
  }

  if (err.name === 'CastError') {
    const handled = handleCastError(err);
    error.statusCode = handled.statusCode;
    error.message = handled.message;
    error.errors = handled.errors;
    error.isOperational = true;
  }

  if (err.code === 11000) {
    const handled = handleDuplicateKeyError(err);
    error.statusCode = handled.statusCode;
    error.message = handled.message;
    error.errors = handled.errors;
    error.isOperational = true;
  }

  if (err.name === 'JsonWebTokenError') {
    const handled = handleJWTError();
    error.statusCode = handled.statusCode;
    error.message = handled.message;
    error.errors = handled.errors;
    error.isOperational = true;
  }

  if (err.name === 'TokenExpiredError') {
    const handled = handleJWTExpiredError();
    error.statusCode = handled.statusCode;
    error.message = handled.message;
    error.errors = handled.errors;
    error.isOperational = true;
  }

  // Send error response based on environment
  if (process.env.NODE_ENV === 'development') {
    sendErrorDev(error, res);
  } else {
    sendErrorProd(error, res);
  }
};

// Async error wrapper
const catchAsync = (fn) => {
  return (req, res, next) => {
    fn(req, res, next).catch(next);
  };
};

module.exports = {
  errorHandler,
  AppError,
  catchAsync
};
