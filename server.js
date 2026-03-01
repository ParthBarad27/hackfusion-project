require('dotenv').config();
const express = require('express');
const cors = require('cors');
const session = require('express-session');
const cookieParser = require('cookie-parser');
const connectDB = require('./src/config/database');
const sessionConfig = require('./src/config/session');
const { initializeJobs } = require('./src/jobs');
const { httpLogger, requestLogger } = require('./src/middleware/requestLogger');
const { apiLimiter } = require('./src/middleware/rateLimiter');
const { errorHandler } = require('./src/middleware/errorHandler');
const { setupSwagger } = require('./src/config/swagger');
const { apiActivityTracker } = require('./src/middleware/apiActivityTracker');

const app = express();

// Trust proxy — fixes express-rate-limit ERR_ERL_UNDEFINED_IP_ADDRESS warning
app.set('trust proxy', 1);

// Connect to MongoDB
connectDB();

// Initialize scheduled jobs (commented out temporarily to debug)
// initializeJobs();

// Initialize Swagger documentation
setupSwagger(app);

// CORS Configuration (must come before routes)
app.use(cors({
  origin: ['http://localhost:5173', 'http://localhost:5174', 'http://localhost:5175', 'http://localhost:5176'],
  credentials: true, // Important for cookies
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

// Cookie parser (must come before session)
app.use(cookieParser());

// Session middleware (must come before routes)
app.use(session(sessionConfig));

// Middleware (in correct order)
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Request logging
app.use(httpLogger);
app.use(requestLogger);

// API activity tracking (for live dashboard)
app.use(apiActivityTracker);

// Rate limiting (global)
app.use('/api', apiLimiter);

// Serve static files (for uploaded prescriptions, invoices, etc.)
app.use('/uploads', express.static('uploads'));

// Routes
app.get('/', (req, res) => {
  res.json({ 
    message: 'Welcome to Pharmacy Management System API',
    version: '1.0.0',
    status: 'Running'
  });
});

// API Routes
app.use('/api/v1/auth', require('./src/routes/authRoutes'));
app.use('/api/v1/cart', require('./src/routes/cartRoutes'));
app.use('/api/v1/users', require('./src/routes/userRoutes'));
app.use('/api/v1/medicines', require('./src/routes/medicineRoutes'));
app.use('/api/v1/orders', require('./src/routes/orderRoutes'));
app.use('/api/v1/prescriptions', require('./src/routes/prescriptionRoutes'));
app.use('/api/v1/payments', require('./src/routes/paymentRoutes'));
app.use('/api/v1/invoices', require('./src/routes/invoiceRoutes'));
app.use('/api/v1/refills', require('./src/routes/refillRoutes'));
app.use('/api/v1/feedback', require('./src/routes/feedbackRoutes'));
app.use('/api/v1/pharmacist', require('./src/routes/pharmacistRoutes'));
app.use('/api/v1/warehouse', require('./src/routes/warehouseRoutes'));
app.use('/api/v1/admin', require('./src/routes/adminRoutes'));
app.use('/api/v1/notifications', require('./src/routes/notificationRoutes'));
app.use('/api/v1/webhooks', require('./src/routes/webhookRoutes'));
app.use('/api/v1/observability', require('./src/routes/observabilityRoutes'));
app.use('/api/v1/health', require('./src/routes/healthRoutes'));
app.use('/api/v1/chat', require('./src/routes/chatRoutes'));
app.use('/api/v1/voice', require('./src/routes/voiceRoutes'));
app.use('/api/v1/email-send', require('./src/routes/emailRoutes'));
app.use('/api/v1/order-automation', require('./src/routes/orderAutomationRoutes'));
app.use('/endpoints', require('./src/routes/endpointsRoutes'));

// 404 handler (must be before error handler)
app.use((req, res, next) => {
  res.status(404).json({ 
    success: false,
    error: {
      message: 'Route not found',
      code: 'NOT_FOUND',
      path: req.originalUrl
    }
  });
});

// Global error handling middleware (must be last)
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

const server = app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
  console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`\n❌ Port ${PORT} is already in use.`);
    console.error(`   Run this to fix: npx kill-port ${PORT}\n`);
    process.exit(1);
  } else {
    throw err;
  }
});

module.exports = app;
