const { verifyAccessToken } = require('../utils/jwt');

/**
 * Middleware to authenticate user using Session or JWT token
 * Supports both session-based and token-based authentication for backward compatibility
 */
const authenticate = async (req, res, next) => {
  try {
    // First, check if user is authenticated via session
    if (req.session && req.session.userId) {
      req.user = {
        id: req.session.userId,
        role: req.session.userRole,
        email: req.session.userEmail
      };
      return next();
    }

    // Fallback to JWT token authentication for backward compatibility
    const authHeader = req.header('Authorization');
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'No authentication token or session provided. Access denied.'
      });
    }

    // Extract token
    const token = authHeader.replace('Bearer ', '');

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'No authentication token, access denied'
      });
    }

    // Verify access token
    const decoded = verifyAccessToken(token);
    
    // Attach user info to request object
    req.user = {
      id: decoded.id,
      role: decoded.role,
      email: decoded.email
    };
    
    next();
  } catch (error) {
    // Handle different token errors
    if (error.message === 'Token has expired') {
      return res.status(401).json({
        success: false,
        message: 'Token has expired. Please login again.',
        error: 'TOKEN_EXPIRED'
      });
    } else if (error.message === 'Invalid token') {
      return res.status(401).json({
        success: false,
        message: 'Invalid authentication token',
        error: 'INVALID_TOKEN'
      });
    } else {
      return res.status(401).json({
        success: false,
        message: 'Authentication failed',
        error: error.message
      });
    }
  }
};

/**
 * Middleware to check if user has required role(s)
 * @param  {...String} roles - Allowed roles
 * @returns {Function} Express middleware function
 */
const requireRole = (...roles) => {
  return (req, res, next) => {
    // Check if user is authenticated
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: 'User not authenticated. Please login first.'
      });
    }

    // Check if user has required role
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: 'Access forbidden. You do not have permission to access this resource.',
        requiredRoles: roles,
        userRole: req.user.role
      });
    }

    next();
  };
};

/**
 * Middleware for avatar service requests.
 * Accepts either:
 *   (a) x-avatar-key header matching AVATAR_SERVICE_KEY  →  looks up user by shippingAddress.phone
 *       or by orderId/orderDbId (for confirm-payment where no shippingAddress is sent)
 *   (b) Normal Bearer JWT token (falls back to standard authenticate)
 */
const avatarServiceAuth = async (req, res, next) => {
  const serviceKey = req.header('x-avatar-key');
  const expectedKey = process.env.AVATAR_SERVICE_KEY;

  if (serviceKey && expectedKey && serviceKey === expectedKey) {
    try {
      const User = require('../models/User');
      const phone = req.body?.shippingAddress?.phone;

      // Path 1: phone present → look up user directly
      if (phone) {
        const user = await User.findOne({ phone });
        if (!user) {
          return res.status(404).json({
            success: false,
            message: `No registered account found for phone ${phone}. Please create an account on MediSync first.`,
          });
        }
        req.user = { id: user._id, role: user.role, email: user.email };
        return next();
      }

      // Path 2: no phone (e.g. confirm-payment) → look up via orderId / orderDbId
      const { orderId, orderDbId } = req.body || {};
      if (orderId || orderDbId) {
        const Order = require('../models/Order');
        let order = null;
        if (orderDbId && orderDbId.match(/^[a-f\d]{24}$/i)) order = await Order.findById(orderDbId).lean();
        if (!order && orderId) {
          if (orderId.match(/^[a-f\d]{24}$/i)) order = await Order.findById(orderId).lean();
          if (!order) order = await Order.findOne({ orderId }).lean();
        }
        if (order) {
          const user = await User.findById(order.userId).lean();
          req.user = user
            ? { id: user._id, role: user.role, email: user.email }
            : { id: order.userId, role: 'user' };
          return next();
        }
        // Order not found yet — still allow (payment confirmation creates nothing new)
        req.user = { id: null, role: 'service' };
        return next();
      }

      return res.status(400).json({
        success: false,
        message: 'Phone number is required in shippingAddress for avatar orders',
      });
    } catch (err) {
      return res.status(500).json({ success: false, message: 'Avatar auth failed', error: err.message });
    }
  }

  // Fall back to normal JWT / session auth
  return authenticate(req, res, next);
};

module.exports = { 
  authenticate, 
  requireRole,
  protect: authenticate, // Alias for common naming convention
  authorize: requireRole, // Alias for backward compatibility
  restrictTo: requireRole, // Alias for restrictTo pattern
  avatarServiceAuth,
};
