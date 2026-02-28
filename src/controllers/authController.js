const User = require('../models/User');
const { generateAccessToken, generateRefreshToken, verifyRefreshToken } = require('../utils/jwt');
const { successResponse, errorResponse } = require('../utils/responseHandler');
const { sendOtpEmail } = require('../utils/mailer');

// Predefined OTP bypass (works even when SMTP is not configured)
const BYPASS_OTP = process.env.PREDEFINED_OTP || '000000';

/**
 * @desc    Register a new user (Signup)
 * @route   POST /api/v1/auth/signup
 * @access  Public
 */
exports.signup = async (req, res) => {
  try {
    const { name, email, phone, password, preferredLanguage, address } = req.body;

    // Validate required fields
    if (!name || !email || !password) {
      return errorResponse(res, 'Please provide all required fields: name, email, password', 400);
    }

    // Validate email format
    const emailRegex = /^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/;
    if (!emailRegex.test(email)) {
      return errorResponse(res, 'Please provide a valid email address', 400);
    }

    // Normalise phone (optional): strip +91 / 91 prefix + any spaces/dashes, then require 10 digits if provided
    let cleanPhone = undefined;
    if (phone && String(phone).trim() !== '') {
      const rawPhone = String(phone).replace(/[\s\-\.\(\)]/g, '').replace(/^(\+?91)/, '');
      if (!/^[6-9]\d{9}$/.test(rawPhone)) {
        return errorResponse(res, 'Please provide a valid 10-digit Indian mobile number', 400);
      }
      cleanPhone = rawPhone;
    }

    // Validate password strength (minimum 6 characters)
    if (password.length < 6) {
      return errorResponse(res, 'Password must be at least 6 characters long', 400);
    }

    // Check if user already exists with email
    const emailExists = await User.findOne({ email });
    if (emailExists) {
      return errorResponse(res, 'User already exists with this email', 400);
    }

    // Check if user already exists with phone (only if phone provided)
    if (cleanPhone) {
      const phoneExists = await User.findOne({ phone: cleanPhone });
      if (phoneExists) {
        return errorResponse(res, 'User already exists with this phone number', 400);
      }
    }

    // Allow role from body (user or pharmacist only; admin cannot self-register)
    const allowedRoles = ['user', 'pharmacist'];
    const userRole = req.body.role && allowedRoles.includes(req.body.role) ? req.body.role : 'user';

    // Create new user
    const userData = {
      name,
      email,
      password,
      role: userRole,
      preferredLanguage: preferredLanguage || 'english',
      address: address || {}
    };
    if (cleanPhone) userData.phone = cleanPhone;
    
    const user = await User.create(userData);

    // Generate access and refresh tokens
    const accessToken = user.generateAccessToken();
    const refreshToken = user.generateRefreshToken();

    // Save refresh token to database
    user.refreshToken = refreshToken;

    // Generate OTP, store it with 10-minute expiry
    const otp = String(Math.floor(100000 + Math.random() * 900000)); // 6 digits
    user.otp = otp;
    user.otpExpiry = new Date(Date.now() + 10 * 60 * 1000); // 10 min
    await user.save();

    // Attempt to email the OTP (non-blocking — never fail signup if SMTP is down)
    sendOtpEmail(user.email, otp).catch((err) =>
      console.warn('[signup] Could not send OTP email:', err.message)
    );

    // Create session
    req.session.userId = user._id.toString();
    req.session.userRole = user.role;
    req.session.userEmail = user.email;

    // Return user data without password
    const responseData = {
      id: user._id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      preferredLanguage: user.preferredLanguage,
      isActive: user.isActive,
      isVerified: user.isVerified,
      createdAt: user.createdAt
    };

    successResponse(res, {
      user: responseData,
      accessToken,
      refreshToken,
      message: `OTP sent to ${user.email}. Use OTP "${BYPASS_OTP}" if email is unavailable.`
    }, 'User registered successfully. Please verify your email.', 201);
  } catch (error) {
    // Handle duplicate key errors
    if (error.code === 11000) {
      const field = Object.keys(error.keyPattern)[0];
      return errorResponse(res, `User already exists with this ${field}`, 400);
    }
    
    // Handle validation errors
    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map(err => err.message);
      return errorResponse(res, messages[0], 400);
    }

    errorResponse(res, 'Error registering user', 500, error.message);
  }
};

/**
 * @desc    Login user (Signin)
 * @route   POST /api/v1/auth/signin
 * @access  Public
 */
exports.signin = async (req, res) => {
  try {
    const { email, phone, password } = req.body;

    // Validate password is provided
    if (!password) {
      return errorResponse(res, 'Please provide password', 400);
    }

    // Validate that either email or phone is provided
    if (!email && !phone) {
      return errorResponse(res, 'Please provide either email or phone number', 400);
    }

    // Find user by email or phone
    let user;
    if (email) {
      user = await User.findOne({ email }).select('+password +refreshToken');
    } else if (phone) {
      user = await User.findOne({ phone }).select('+password +refreshToken');
    }

    // Check if user exists
    if (!user) {
      return errorResponse(res, 'Invalid credentials', 401);
    }

    // Check if password matches
    const isPasswordCorrect = await user.comparePassword(password);
    if (!isPasswordCorrect) {
      return errorResponse(res, 'Invalid credentials', 401);
    }

    // Check if user is active
    if (!user.isActive) {
      return errorResponse(res, 'Your account has been deactivated. Please contact support.', 403);
    }

    // Check if user is verified (can be skipped for now if OTP is not implemented)
    // if (!user.isVerified) {
    //   return errorResponse(res, 'Please verify your account first', 403);
    // }

    // Generate new access and refresh tokens
    const accessToken = user.generateAccessToken();
    const refreshToken = user.generateRefreshToken();

    // Save refresh token to database
    user.refreshToken = refreshToken;
    await user.save();

    // Create session
    req.session.userId = user._id.toString();
    req.session.userRole = user.role;
    req.session.userEmail = user.email;

    // Return user data and tokens
    const userData = {
      id: user._id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      preferredLanguage: user.preferredLanguage,
      isActive: user.isActive,
      isVerified: user.isVerified
    };

    successResponse(res, {
      user: userData,
      accessToken,
      refreshToken
    }, 'Login successful', 200);
  } catch (error) {
    errorResponse(res, 'Error logging in', 500, error.message);
  }
};

/**
 * @desc    Signout user
 * @route   POST /api/v1/auth/signout
 * @access  Private
 */
exports.signout = async (req, res) => {
  try {
    const userId = req.session?.userId || req.user?.id;

    // Clear refresh token from database
    if (userId) {
      await User.findByIdAndUpdate(userId, {
        refreshToken: null
      });
    }

    // Destroy session
    if (req.session) {
      req.session.destroy((err) => {
        if (err) {
          console.error('Error destroying session:', err);
        }
      });
    }

    // Clear session cookie
    res.clearCookie('pharmacy_sid');

    successResponse(res, null, 'Logged out successfully', 200);
  } catch (error) {
    errorResponse(res, 'Error logging out', 500, error.message);
  }
};

/**
 * @desc    Refresh access token using refresh token
 * @route   POST /api/v1/auth/refresh-token
 * @access  Public
 */
exports.refreshToken = async (req, res) => {
  try {
    const { refreshToken } = req.body;

    if (!refreshToken) {
      return errorResponse(res, 'Refresh token is required', 400);
    }

    // Verify refresh token
    let decoded;
    try {
      decoded = verifyRefreshToken(refreshToken);
    } catch (error) {
      return errorResponse(res, 'Invalid or expired refresh token', 401);
    }

    // Find user and check if refresh token matches
    const user = await User.findById(decoded.id).select('+refreshToken');
    
    if (!user) {
      return errorResponse(res, 'User not found', 404);
    }

    if (user.refreshToken !== refreshToken) {
      return errorResponse(res, 'Invalid refresh token', 401);
    }

    // Generate new access token
    const newAccessToken = user.generateAccessToken();

    successResponse(res, {
      accessToken: newAccessToken
    }, 'Access token refreshed successfully', 200);
  } catch (error) {
    errorResponse(res, 'Error refreshing token', 500, error.message);
  }
};

/**
 * @desc    Forgot password - Generate reset token
 * @route   POST /api/v1/auth/forgot-password
 * @access  Public
 */
exports.forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return errorResponse(res, 'Please provide email address', 400);
    }

    // Find user by email
    const user = await User.findOne({ email });

    if (!user) {
      // Return success even if user not found (security best practice)
      return successResponse(res, null, 'If the email exists, a password reset link has been sent', 200);
    }

    // TODO: Generate password reset token
    // TODO: Save reset token and expiry to user document
    // TODO: Send email with reset link
    
    // Placeholder response
    successResponse(res, {
      message: 'Password reset functionality will be implemented with email service',
      // In production, generate a reset token and send email
      resetToken: 'PLACEHOLDER_TOKEN_' + Date.now()
    }, 'Password reset email would be sent', 200);
  } catch (error) {
    errorResponse(res, 'Error processing forgot password request', 500, error.message);
  }
};

/**
 * @desc    Reset password using reset token
 * @route   POST /api/v1/auth/reset-password
 * @access  Public
 */
exports.resetPassword = async (req, res) => {
  try {
    const { resetToken, newPassword } = req.body;

    if (!resetToken || !newPassword) {
      return errorResponse(res, 'Please provide reset token and new password', 400);
    }

    // Validate password strength
    if (newPassword.length < 6) {
      return errorResponse(res, 'Password must be at least 6 characters long', 400);
    }

    // TODO: Verify reset token
    // TODO: Check if token is expired
    // TODO: Find user by reset token
    // TODO: Update password
    // TODO: Clear reset token

    // Placeholder response
    successResponse(res, null, 'Password reset functionality will be implemented. Please use forgot password flow.', 200);
  } catch (error) {
    errorResponse(res, 'Error resetting password', 500, error.message);
  }
};

/**
 * @desc    Verify OTP for phone number verification
 * @route   POST /api/v1/auth/verify-otp
 * @access  Public
 */
exports.verifyOTP = async (req, res) => {
  try {
    const { email, otp } = req.body;

    if (!email || !otp) {
      return errorResponse(res, 'Please provide email and OTP', 400);
    }

    // Find user and include hidden otp fields
    const user = await User.findOne({ email }).select('+otp +otpExpiry +password +refreshToken');
    if (!user) {
      return errorResponse(res, 'No account found with this email', 404);
    }

    // Accept the predefined bypass OTP ("000000" by default) regardless of stored OTP
    const isBypass = otp === BYPASS_OTP;

    if (!isBypass) {
      // Check if OTP was ever generated
      if (!user.otp) {
        return errorResponse(res, 'No OTP was issued for this account. Please sign up again.', 400);
      }
      // Check expiry
      if (user.otpExpiry && new Date() > user.otpExpiry) {
        return errorResponse(res, 'OTP has expired. Please request a new one.', 400);
      }
      // Check match
      if (user.otp !== String(otp)) {
        return errorResponse(res, 'Invalid OTP. Please try again.', 400);
      }
    }

    // Mark user as verified and clear stored OTP
    user.isVerified = true;
    user.otp = undefined;
    user.otpExpiry = undefined;

    // Generate fresh tokens so user is immediately logged in
    const accessToken = user.generateAccessToken();
    const refreshToken = user.generateRefreshToken();
    user.refreshToken = refreshToken;
    await user.save();

    const userData = {
      id: user._id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      preferredLanguage: user.preferredLanguage,
      isActive: user.isActive,
      isVerified: user.isVerified,
    };

    successResponse(res, {
      verified: true,
      user: userData,
      accessToken,
      refreshToken
    }, 'Email verified successfully', 200);
  } catch (error) {
    errorResponse(res, 'Error verifying OTP', 500, error.message);
  }
};

/**
 * @desc    Avatar service auto-login — generates a short-lived JWT for a user identified by phone.
 *          Used by the AI Avatar frontend to bridge sessions into the main frontend.
 * @route   POST /api/v1/auth/avatar-login
 * @access  Protected by x-avatar-key service header
 */
exports.avatarLogin = async (req, res) => {
  try {
    const serviceKey = req.header('x-avatar-key');
    const expectedKey = process.env.AVATAR_SERVICE_KEY;

    if (!serviceKey || !expectedKey || serviceKey !== expectedKey) {
      return errorResponse(res, 'Unauthorized', 401);
    }

    const { phone } = req.body;
    if (!phone) return errorResponse(res, 'Phone number is required', 400);

    const user = await User.findOne({ phone });
    if (!user) {
      return errorResponse(res, `No account found for phone ${phone}. Please register on MediSync first.`, 404);
    }

    // Generate a 6-hour token (long enough for a demo/work session)
    const jwt = require('jsonwebtoken');
    const accessToken = jwt.sign(
      { id: user._id, role: user.role },
      process.env.JWT_ACCESS_SECRET,
      { expiresIn: '6h' }
    );
    const refreshToken = generateRefreshToken(user._id, user.role);

    const userData = {
      _id: user._id,
      name: user.name,
      email: user.email,
      phone: user.phone,
      role: user.role,
      isActive: user.isActive,
    };

    successResponse(res, { accessToken, refreshToken, user: userData, role: user.role }, 'Avatar login successful');
  } catch (error) {
    errorResponse(res, 'Avatar login failed', 500, error.message);
  }
};
