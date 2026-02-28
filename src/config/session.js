const session = require('express-session');
const MongoStore = require('connect-mongo').default;

/**
 * Session configuration for authentication and cart management
 * Using MongoDB URI for session storage
 */
const sessionConfig = {
  // Secret key for signing session ID cookie
  secret: process.env.SESSION_SECRET || 'pharmacy-super-secret-key-change-in-production',
  
  // Session store using MongoDB
  store: MongoStore.create({
    mongoUrl: process.env.MONGODB_URI,
    collectionName: 'sessions',
    ttl: 14 * 24 * 60 * 60, // 14 days
    autoRemove: 'native',
    touchAfter: 24 * 3600, // Lazy session update (24 hours)
    crypto: {
      secret: process.env.SESSION_SECRET || 'pharmacy-super-secret-key-change-in-production'
    }
  }),
  
  // Cookie settings
  cookie: {
    maxAge: 14 * 24 * 60 * 60 * 1000, // 14 days
    httpOnly: true, // Prevent XSS attacks
    secure: process.env.NODE_ENV === 'production', // HTTPS only in production
    sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax', // CSRF protection
    domain: process.env.NODE_ENV === 'production' ? process.env.COOKIE_DOMAIN :undefined,
    path: '/'
  },
  
  // Session settings
  name: 'pharmacy_sid', // Custom session name
  resave: false, // Don't save session if unmodified
  saveUninitialized: false, // Don't create session until something stored
  rolling: true, // Reset maxAge on every response
  
  // Proxy settings (important for production behind reverse proxy)
  proxy: process.env.NODE_ENV === 'production'
};

module.exports = sessionConfig;
