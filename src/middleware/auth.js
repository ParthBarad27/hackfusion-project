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

module.exports = { 
  authenticate, 
  requireRole,
  protect: authenticate, // Alias for common naming convention
  authorize: requireRole, // Alias for backward compatibility
  restrictTo: requireRole // Alias for restrictTo pattern
};
