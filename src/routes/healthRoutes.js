const express = require('express');
const router = express.Router();
const { protect, restrictTo } = require('../middleware/auth');
const {
  checkServiceHealth,
  checkAgentStatus,
  checkIntegrationStatus
} = require('../controllers/healthController');

// Prompt 75: Health Check Routes

// Public health check endpoint
router.get('/', checkServiceHealth);

// Admin-only endpoints for detailed health checks
router.get('/agents', protect, restrictTo('admin'), checkAgentStatus);
router.get('/integrations', protect, restrictTo('admin'), checkIntegrationStatus);

module.exports = router;
