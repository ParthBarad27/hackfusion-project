const express = require('express');
const router = express.Router();
const {
  signup,
  signin,
  signout,
  refreshToken,
  forgotPassword,
  resetPassword,
  verifyOTP,
  avatarLogin,
} = require('../controllers/authController');
const { authenticate } = require('../middleware/auth');

/**
 * @route   POST /api/v1/auth/signup
 * @desc    Register a new user
 * @access  Public
 */
router.post('/signup', signup);

/**
 * @route   POST /api/v1/auth/signin
 * @desc    Login user with email/phone and password
 * @access  Public
 */
router.post('/signin', signin);

/**
 * @route   POST /api/v1/auth/signout
 * @desc    Logout user and clear refresh token
 * @access  Private
 */
router.post('/signout', authenticate, signout);

/**
 * @route   POST /api/v1/auth/refresh-token
 * @desc    Get new access token using refresh token
 * @access  Public
 */
router.post('/refresh-token', refreshToken);

/**
 * @route   POST /api/v1/auth/forgot-password
 * @desc    Send password reset email
 * @access  Public
 */
router.post('/forgot-password', forgotPassword);

/**
 * @route   POST /api/v1/auth/reset-password
 * @desc    Reset password using reset token
 * @access  Public
 */
router.post('/reset-password', resetPassword);

/**
 * @route   POST /api/v1/auth/verify-otp
 * @desc    Verify phone OTP
 * @access  Public
 */
router.post('/verify-otp', verifyOTP);

/**
 * @route   POST /api/v1/auth/avatar-login
 * @desc    AI Avatar service: generate JWT for user identified by phone (requires x-avatar-key)
 * @access  Service (x-avatar-key header)
 */
router.post('/avatar-login', avatarLogin);

module.exports = router;
