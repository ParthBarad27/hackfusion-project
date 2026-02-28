const jwt = require('jsonwebtoken');

/**
 * Generate Access Token
 * @param {String} userId - User ID
 * @param {String} role - User role
 * @returns {String} Access token (expires in 30 minutes)
 */
const generateAccessToken = (userId, role) => {
  return jwt.sign(
    { 
      id: userId, 
      role: role 
    },
    process.env.JWT_ACCESS_SECRET,
    { expiresIn: process.env.JWT_ACCESS_EXPIRE || '30m' }
  );
};

/**
 * Generate Refresh Token
 * @param {String} userId - User ID
 * @param {String} role - User role
 * @returns {String} Refresh token (expires in 7 days)
 */
const generateRefreshToken = (userId, role) => {
  return jwt.sign(
    { 
      id: userId, 
      role: role 
    },
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: process.env.JWT_REFRESH_EXPIRE || '7d' }
  );
};

/**
 * Verify Token
 * @param {String} token - JWT token to verify
 * @param {String} tokenType - 'access' or 'refresh'
 * @returns {Object} Decoded payload
 * @throws {Error} If token is invalid or expired
 */
const verifyToken = (token, tokenType = 'access') => {
  try {
    const secret = tokenType === 'access' 
      ? process.env.JWT_ACCESS_SECRET 
      : process.env.JWT_REFRESH_SECRET;
    
    const decoded = jwt.verify(token, secret);
    return decoded;
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      throw new Error('Token has expired');
    } else if (error.name === 'JsonWebTokenError') {
      throw new Error('Invalid token');
    } else {
      throw new Error('Token verification failed');
    }
  }
};

/**
 * Verify Access Token
 * @param {String} token - Access token
 * @returns {Object} Decoded payload
 */
const verifyAccessToken = (token) => {
  return verifyToken(token, 'access');
};

/**
 * Verify Refresh Token
 * @param {String} token - Refresh token
 * @returns {Object} Decoded payload
 */
const verifyRefreshToken = (token) => {
  return verifyToken(token, 'refresh');
};

/**
 * Decode token without verification (useful for debugging)
 * @param {String} token - JWT token
 * @returns {Object} Decoded payload
 */
const decodeToken = (token) => {
  return jwt.decode(token);
};

module.exports = {
  generateAccessToken,
  generateRefreshToken,
  verifyToken,
  verifyAccessToken,
  verifyRefreshToken,
  decodeToken
};
