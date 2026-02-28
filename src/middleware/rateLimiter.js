// Prompt 90: Rate Limiter
const rateLimit = require('express-rate-limit');
const RedisStore = require('rate-limit-redis');
const redis = require('redis');

// Redis client (optional, for distributed rate limiting)
let redisClient = null;
let redisStore = null;

// Initialize Redis if URL is provided
if (process.env.REDIS_URL) {
  try {
    redisClient = redis.createClient({
      url: process.env.REDIS_URL,
      socket: {
        reconnectStrategy: (retries) => {
          if (retries > 10) {
            console.error('Redis: Too many connection attempts, giving up');
            return new Error('Too many retries');
          }
          return retries * 100; // Exponential backoff
        }
      }
    });

    redisClient.on('error', (err) => {
      console.warn('Redis Client Error:', err.message);
      console.warn('Falling back to memory store for rate limiting');
    });

    redisClient.on('connect', () => {
      console.log('✅ Redis connected for rate limiting');
    });

    redisClient.connect().then(() => {
      redisStore = new RedisStore({
        client: redisClient,
        prefix: 'rl:' // Rate limit prefix
      });
    }).catch((err) => {
      console.warn('Failed to connect to Redis:', err.message);
    });
  } catch (error) {
    console.warn('Redis initialization failed:', error.message);
  }
}

// Custom rate limit message
const rateLimitMessage = {
  success: false,
  error: {
    message: 'Too many requests from this IP, please try again later.',
    code: 'RATE_LIMIT_EXCEEDED'
  }
};

// General API rate limiter: 1000 requests per 15 minutes (development-friendly)
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 1000, // Allow 1000 requests per 15 minutes
  message: rateLimitMessage,
  standardHeaders: true,
  legacyHeaders: false,
  store: redisStore, // Uses memory store if Redis not available
  skip: (req) => {
    // Skip rate limiting for health check endpoint
    return req.path === '/api/v1/health';
  }
});

// Auth endpoints: 5 requests per 15 minutes (stricter)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5,
  message: {
    success: false,
    error: {
      message: 'Too many login/signup attempts, please try again after 15 minutes.',
      code: 'AUTH_RATE_LIMIT_EXCEEDED'
    }
  },
  standardHeaders: true,
  legacyHeaders: false,
  store: redisStore,
  skipSuccessfulRequests: true // Don't count successful requests
});

// Chat endpoints: 50 requests per hour per user
const chatLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 50,
  message: {
    success: false,
    error: {
      message: 'Too many chat messages, please slow down.',
      code: 'CHAT_RATE_LIMIT_EXCEEDED'
    }
  },
  standardHeaders: true,
  legacyHeaders: false,
  store: redisStore,
  keyGenerator: (req) => {
    // Use user ID instead of IP for authenticated requests
    return req.user?.id || req.ip;
  }
});

// Admin endpoints: 200 requests per hour (higher limit)
const adminLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 200,
  message: {
    success: false,
    error: {
      message: 'Too many admin requests, please try again later.',
      code: 'ADMIN_RATE_LIMIT_EXCEEDED'
    }
  },
  standardHeaders: true,
  legacyHeaders: false,
  store: redisStore,
  keyGenerator: (req) => {
    return req.user?.id || req.ip;
  }
});

// File upload limiter: 10 uploads per hour
const uploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 10,
  message: {
    success: false,
    error: {
      message: 'Too many file uploads, please try again later.',
      code: 'UPLOAD_RATE_LIMIT_EXCEEDED'
    }
  },
  standardHeaders: true,
  legacyHeaders: false,
  store: redisStore,
  keyGenerator: (req) => {
    return req.user?.id || req.ip;
  }
});

// Payment endpoints: 3 payment attempts per 10 minutes
const paymentLimiter = rateLimit({
  windowMs: 10 * 60 * 1000, // 10 minutes
  max: 3,
  message: {
    success: false,
    error: {
      message: 'Too many payment attempts, please try again later.',
      code: 'PAYMENT_RATE_LIMIT_EXCEEDED'
    }
  },
  standardHeaders: true,
  legacyHeaders: false,
  store: redisStore,
  keyGenerator: (req) => {
    return req.user?.id || req.ip;
  }
});

// OTP/verification limiter: 3 requests per 5 minutes
const otpLimiter = rateLimit({
  windowMs: 5 * 60 * 1000, // 5 minutes
  max: 3,
  message: {
    success: false,
    error: {
      message: 'Too many OTP requests, please try again after 5 minutes.',
      code: 'OTP_RATE_LIMIT_EXCEEDED'
    }
  },
  standardHeaders: true,
  legacyHeaders: false,
  store: redisStore
});

module.exports = {
  apiLimiter,
  authLimiter,
  chatLimiter,
  adminLimiter,
  uploadLimiter,
  paymentLimiter,
  otpLimiter,
  redisClient
};
