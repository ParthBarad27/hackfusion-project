/**
 * GET /endpoints
 * Returns a full HTML page listing every API route in the KlugMed backend.
 * No auth required — for development reference only.
 */
const express = require('express');
const router = express.Router();
const axios = require('axios');

const ENDPOINTS = [
  // ── AUTH ──────────────────────────────────────────────────────────────
  { group: 'Auth', method: 'POST', path: '/api/v1/auth/signup',         auth: false, desc: 'Register a new user' },
  { group: 'Auth', method: 'POST', path: '/api/v1/auth/signin',         auth: false, desc: 'Login (returns JWT)' },
  { group: 'Auth', method: 'POST', path: '/api/v1/auth/signout',        auth: true,  desc: 'Logout current session' },
  { group: 'Auth', method: 'POST', path: '/api/v1/auth/refresh-token',  auth: false, desc: 'Refresh JWT access token' },
  { group: 'Auth', method: 'POST', path: '/api/v1/auth/forgot-password',auth: false, desc: 'Send password reset email' },
  { group: 'Auth', method: 'POST', path: '/api/v1/auth/reset-password', auth: false, desc: 'Reset password with token' },
  { group: 'Auth', method: 'POST', path: '/api/v1/auth/verify-otp',     auth: false, desc: 'Verify OTP code' },

  // ── USER ──────────────────────────────────────────────────────────────
  { group: 'User', method: 'GET',  path: '/api/v1/users/me',                      auth: true, desc: 'Get my profile' },
  { group: 'User', method: 'PUT',  path: '/api/v1/users/me',                      auth: true, desc: 'Update my profile' },
  { group: 'User', method: 'PUT',  path: '/api/v1/users/me/password',             auth: true, desc: 'Change password' },
  { group: 'User', method: 'GET',  path: '/api/v1/users/me/family-members',       auth: true, desc: 'List family members' },
  { group: 'User', method: 'POST', path: '/api/v1/users/me/family-members',       auth: true, desc: 'Add family member' },
  { group: 'User', method: 'PUT',  path: '/api/v1/users/me/family-members/:id',   auth: true, desc: 'Update family member' },
  { group: 'User', method: 'DELETE',path:'/api/v1/users/me/family-members/:id',   auth: true, desc: 'Remove family member' },
  { group: 'User', method: 'PUT',  path: '/api/v1/users/me/preferences',          auth: true, desc: 'Update preferences (language, notifications)' },
  { group: 'User', method: 'GET',  path: '/api/v1/users/me/preferences',          auth: true, desc: 'Get preferences' },

  // ── MEDICINES ─────────────────────────────────────────────────────────
  { group: 'Medicines', method: 'GET',  path: '/api/v1/medicines',                      auth: false, desc: 'List all medicines' },
  { group: 'Medicines', method: 'GET',  path: '/api/v1/medicines/search',               auth: false, desc: 'Search medicines by name/category' },
  { group: 'Medicines', method: 'GET',  path: '/api/v1/medicines/:id',                  auth: false, desc: 'Get medicine by ID' },
  { group: 'Medicines', method: 'GET',  path: '/api/v1/medicines/:id/alternatives',     auth: false, desc: 'Get generic alternatives' },
  { group: 'Medicines', method: 'POST', path: '/api/v1/medicines/check-interactions',   auth: true,  desc: 'Check drug interactions' },
  { group: 'Medicines', method: 'POST', path: '/api/v1/medicines/extract',              auth: true,  desc: 'Extract medicine names from text' },
  { group: 'Medicines', method: 'POST', path: '/api/v1/medicines/extract-from-message', auth: true,  desc: 'Extract medicines from chat message' },

  // ── CART ──────────────────────────────────────────────────────────────
  { group: 'Cart', method: 'GET',    path: '/api/v1/cart',                 auth: true, desc: 'Get cart' },
  { group: 'Cart', method: 'POST',   path: '/api/v1/cart/add',             auth: true, desc: 'Add item to cart' },
  { group: 'Cart', method: 'PUT',    path: '/api/v1/cart/update/:medicineId', auth: true, desc: 'Update cart item quantity' },
  { group: 'Cart', method: 'DELETE', path: '/api/v1/cart/remove/:medicineId',auth: true, desc: 'Remove item from cart' },
  { group: 'Cart', method: 'DELETE', path: '/api/v1/cart/clear',           auth: true, desc: 'Clear entire cart' },
  { group: 'Cart', method: 'POST',   path: '/api/v1/cart/sync',            auth: true, desc: 'Sync local cart to server' },

  // ── ORDERS ────────────────────────────────────────────────────────────
  { group: 'Orders', method: 'POST',   path: '/api/v1/orders',                          auth: true, desc: 'Create a new order' },
  { group: 'Orders', method: 'GET',    path: '/api/v1/orders',                          auth: true, desc: 'Get my orders' },
  { group: 'Orders', method: 'GET',    path: '/api/v1/orders/:id',                      auth: true, desc: 'Get order by ID' },
  { group: 'Orders', method: 'PUT',    path: '/api/v1/orders/:id',                      auth: true, desc: 'Update order' },
  { group: 'Orders', method: 'DELETE', path: '/api/v1/orders/:id',                      auth: true, desc: 'Cancel order' },
  { group: 'Orders', method: 'POST',   path: '/api/v1/orders/:id/reorder',              auth: true, desc: 'Reorder a previous order' },
  { group: 'Orders', method: 'GET',    path: '/api/v1/orders/:id/status',               auth: true, desc: 'Get order status' },
  { group: 'Orders', method: 'GET',    path: '/api/v1/orders/:id/tracking',             auth: true, desc: 'Get order tracking info' },
  { group: 'Orders', method: 'POST',   path: '/api/v1/orders/:id/send-invoice-whatsapp',auth: true, desc: 'Send invoice via WhatsApp' },

  // ── PRESCRIPTIONS ─────────────────────────────────────────────────────
  { group: 'Prescriptions', method: 'POST',   path: '/api/v1/prescriptions',            auth: true, desc: 'Upload prescription' },
  { group: 'Prescriptions', method: 'GET',    path: '/api/v1/prescriptions',            auth: true, desc: 'Get my prescriptions' },
  { group: 'Prescriptions', method: 'GET',    path: '/api/v1/prescriptions/:id',        auth: true, desc: 'Get prescription by ID' },
  { group: 'Prescriptions', method: 'POST',   path: '/api/v1/prescriptions/:id/analyze',auth: true, desc: 'AI analyze prescription' },
  { group: 'Prescriptions', method: 'GET',    path: '/api/v1/prescriptions/:id/validation', auth: true, desc: 'Get prescription validation result' },
  { group: 'Prescriptions', method: 'DELETE', path: '/api/v1/prescriptions/:id',        auth: true, desc: 'Delete prescription' },

  // ── PAYMENTS ──────────────────────────────────────────────────────────
  { group: 'Payments', method: 'POST', path: '/api/v1/payments/create-order',   auth: true,  desc: 'Create Razorpay order' },
  { group: 'Payments', method: 'POST', path: '/api/v1/payments/verify',         auth: true,  desc: 'Verify Razorpay payment' },
  { group: 'Payments', method: 'POST', path: '/api/v1/payments/webhook',        auth: false, desc: 'Razorpay webhook (raw body)' },

  // ── INVOICES ──────────────────────────────────────────────────────────
  { group: 'Invoices', method: 'GET',  path: '/api/v1/invoices/:orderId',          auth: true, desc: 'Get invoice for order' },
  { group: 'Invoices', method: 'POST', path: '/api/v1/invoices/:orderId/generate', auth: true, desc: 'Generate PDF invoice' },
  { group: 'Invoices', method: 'POST', path: '/api/v1/invoices/:orderId/send',     auth: true, desc: 'Email invoice to user' },

  // ── REFILLS ───────────────────────────────────────────────────────────
  { group: 'Refills', method: 'GET',    path: '/api/v1/refills/predictions',      auth: true, desc: 'Get refill predictions' },
  { group: 'Refills', method: 'GET',    path: '/api/v1/refills/notifications',    auth: true, desc: 'Get refill notifications' },
  { group: 'Refills', method: 'GET',    path: '/api/v1/refills/history',          auth: true, desc: 'Refill history' },
  { group: 'Refills', method: 'PUT',    path: '/api/v1/refills/:id/snooze',       auth: true, desc: 'Snooze refill reminder' },
  { group: 'Refills', method: 'POST',   path: '/api/v1/refills/:id/accept',       auth: true, desc: 'Accept refill reminder' },
  { group: 'Refills', method: 'DELETE', path: '/api/v1/refills/:id',              auth: true, desc: 'Dismiss refill reminder' },

  // ── CHAT ──────────────────────────────────────────────────────────────
  { group: 'Chat', method: 'POST', path: '/api/v1/chat/start',                      auth: true, desc: 'Start new chat session' },
  { group: 'Chat', method: 'POST', path: '/api/v1/chat/message',                    auth: true, desc: 'Send text message' },
  { group: 'Chat', method: 'POST', path: '/api/v1/chat/voice',                      auth: true, desc: 'Send voice message (transcribed)' },
  { group: 'Chat', method: 'POST', path: '/api/v1/chat/image',                      auth: true, desc: 'Send image in chat' },
  { group: 'Chat', method: 'GET',  path: '/api/v1/chat/session/:sessionId',         auth: true, desc: 'Get chat session details' },
  { group: 'Chat', method: 'GET',  path: '/api/v1/chat/history',                    auth: true, desc: 'Get chat history' },
  { group: 'Chat', method: 'POST', path: '/api/v1/chat/session/:sessionId/extract', auth: true, desc: 'Extract medicines from session' },
  { group: 'Chat', method: 'POST', path: '/api/v1/chat/session/:sessionId/safety',  auth: true, desc: 'Run safety check on session' },
  { group: 'Chat', method: 'POST', path: '/api/v1/chat/session/:sessionId/order',   auth: true, desc: 'Create order from chat session' },
  { group: 'Chat', method: 'POST', path: '/api/v1/chat/session/:sessionId/end',     auth: true, desc: 'End chat session' },
  { group: 'Chat', method: 'POST', path: '/api/v1/chat/session/:sessionId/escalate',auth: true, desc: 'Escalate to human support' },

  // ── EMAIL ─────────────────────────────────────────────────────────────
  { group: 'Email', method: 'POST', path: '/api/v1/email-send', auth: false, desc: 'Send an email — body: { to, message, subject? }' },

  // ── FEEDBACK ──────────────────────────────────────────────────────────
  { group: 'Feedback', method: 'POST', path: '/api/v1/feedback/medicine',     auth: true, desc: 'Submit medicine feedback' },
  { group: 'Feedback', method: 'GET',  path: '/api/v1/feedback/pending',      auth: true, desc: 'Get pending feedback requests' },
  { group: 'Feedback', method: 'POST', path: '/api/v1/feedback/side-effects', auth: true, desc: 'Report side effects' },
  { group: 'Feedback', method: 'GET',  path: '/api/v1/feedback/history',      auth: true, desc: 'Feedback history' },

  // ── NOTIFICATIONS ─────────────────────────────────────────────────────
  { group: 'Notifications', method: 'GET',    path: '/api/v1/notifications',                auth: true, desc: 'Get my notifications' },
  { group: 'Notifications', method: 'GET',    path: '/api/v1/notifications/unread-count',   auth: true, desc: 'Unread notification count' },
  { group: 'Notifications', method: 'PATCH',  path: '/api/v1/notifications/:id/read',       auth: true, desc: 'Mark notification as read' },
  { group: 'Notifications', method: 'PATCH',  path: '/api/v1/notifications/mark-all-read',  auth: true, desc: 'Mark all as read' },
  { group: 'Notifications', method: 'DELETE', path: '/api/v1/notifications/:id',            auth: true, desc: 'Delete notification' },
  { group: 'Notifications', method: 'PUT',    path: '/api/v1/notifications/preferences',    auth: true, desc: 'Update notification preferences' },
  { group: 'Notifications', method: 'POST',   path: '/api/v1/notifications/test/email',     auth: true, desc: 'Test email notification (admin)' },
  { group: 'Notifications', method: 'POST',   path: '/api/v1/notifications/test/whatsapp',  auth: true, desc: 'Test WhatsApp notification (admin)' },

  // ── PHARMACIST ────────────────────────────────────────────────────────
  { group: 'Pharmacist', method: 'GET',  path: '/api/v1/pharmacist/stats',                      auth: true, desc: 'Dashboard stats' },
  { group: 'Pharmacist', method: 'GET',  path: '/api/v1/pharmacist/activity',                   auth: true, desc: 'Activity timeline' },
  { group: 'Pharmacist', method: 'GET',  path: '/api/v1/pharmacist/orders/pending',             auth: true, desc: 'Pending orders' },
  { group: 'Pharmacist', method: 'POST', path: '/api/v1/pharmacist/orders/:id/approve',         auth: true, desc: 'Approve order' },
  { group: 'Pharmacist', method: 'POST', path: '/api/v1/pharmacist/orders/:id/reject',          auth: true, desc: 'Reject order' },
  { group: 'Pharmacist', method: 'POST', path: '/api/v1/pharmacist/orders/:id/review',          auth: true, desc: 'Review order' },
  { group: 'Pharmacist', method: 'GET',  path: '/api/v1/pharmacist/orders/history',             auth: true, desc: 'Approval history' },
  { group: 'Pharmacist', method: 'GET',  path: '/api/v1/pharmacist/prescriptions/review',       auth: true, desc: 'Prescriptions for review' },
  { group: 'Pharmacist', method: 'POST', path: '/api/v1/pharmacist/prescriptions/:id/verify',   auth: true, desc: 'Verify prescription' },
  { group: 'Pharmacist', method: 'POST', path: '/api/v1/pharmacist/prescriptions/:id/reject',   auth: true, desc: 'Reject prescription' },
  { group: 'Pharmacist', method: 'GET',  path: '/api/v1/pharmacist/inventory',                  auth: true, desc: 'View inventory' },
  { group: 'Pharmacist', method: 'GET',  path: '/api/v1/pharmacist/inventory/low-stock',        auth: true, desc: 'Low stock alerts' },
  { group: 'Pharmacist', method: 'POST', path: '/api/v1/pharmacist/inventory/restock',          auth: true, desc: 'Trigger restock' },
  { group: 'Pharmacist', method: 'POST', path: '/api/v1/pharmacist/inventory/bulk-restock',     auth: true, desc: 'Bulk restock' },
  { group: 'Pharmacist', method: 'POST', path: '/api/v1/pharmacist/inventory',                  auth: true, desc: 'Create medicine' },
  { group: 'Pharmacist', method: 'PATCH',path: '/api/v1/pharmacist/inventory/:id',              auth: true, desc: 'Update medicine details' },
  { group: 'Pharmacist', method: 'DELETE',path:'/api/v1/pharmacist/inventory/:id',              auth: true, desc: 'Delete medicine' },
  { group: 'Pharmacist', method: 'PUT',  path: '/api/v1/pharmacist/inventory/:id',              auth: true, desc: 'Update stock' },
  { group: 'Pharmacist', method: 'GET',  path: '/api/v1/pharmacist/inventory/:medicineId/history', auth: true, desc: 'Stock history' },

  // ── WAREHOUSE ─────────────────────────────────────────────────────────
  { group: 'Warehouse', method: 'POST', path: '/api/v1/warehouse/fulfill',        auth: true, desc: 'Fulfill order from warehouse' },
  { group: 'Warehouse', method: 'GET',  path: '/api/v1/warehouse/orders',         auth: true, desc: 'Get warehouse orders' },
  { group: 'Warehouse', method: 'POST', path: '/api/v1/warehouse/dispatch',       auth: true, desc: 'Dispatch order' },
  { group: 'Warehouse', method: 'POST', path: '/api/v1/warehouse/webhook/status', auth: false, desc: 'Warehouse status webhook' },

  // ── ADMIN ─────────────────────────────────────────────────────────────
  { group: 'Admin', method: 'GET',    path: '/api/v1/admin/users',                    auth: true, desc: 'List all users' },
  { group: 'Admin', method: 'GET',    path: '/api/v1/admin/users/:id',                auth: true, desc: 'User details' },
  { group: 'Admin', method: 'PUT',    path: '/api/v1/admin/users/:id/status',         auth: true, desc: 'Activate/deactivate user' },
  { group: 'Admin', method: 'DELETE', path: '/api/v1/admin/users/:id',                auth: true, desc: 'Delete user' },
  { group: 'Admin', method: 'GET',    path: '/api/v1/admin/pharmacists',              auth: true, desc: 'List pharmacists' },
  { group: 'Admin', method: 'POST',   path: '/api/v1/admin/pharmacists',              auth: true, desc: 'Add pharmacist' },
  { group: 'Admin', method: 'PUT',    path: '/api/v1/admin/pharmacists/:id',          auth: true, desc: 'Update pharmacist' },
  { group: 'Admin', method: 'DELETE', path: '/api/v1/admin/pharmacists/:id',          auth: true, desc: 'Remove pharmacist' },
  { group: 'Admin', method: 'GET',    path: '/api/v1/admin/orders',                   auth: true, desc: 'All orders' },
  { group: 'Admin', method: 'POST',   path: '/api/v1/admin/medicines',               auth: true, desc: 'Create medicine' },
  { group: 'Admin', method: 'PUT',    path: '/api/v1/admin/medicines/:id',            auth: true, desc: 'Update medicine' },
  { group: 'Admin', method: 'DELETE', path: '/api/v1/admin/medicines/:id',            auth: true, desc: 'Delete medicine' },
  { group: 'Admin', method: 'POST',   path: '/api/v1/admin/medicines/bulk-upload',    auth: true, desc: 'Bulk upload medicines (CSV)' },
  { group: 'Admin', method: 'GET',    path: '/api/v1/admin/config',                   auth: true, desc: 'System config' },
  { group: 'Admin', method: 'PUT',    path: '/api/v1/admin/config',                   auth: true, desc: 'Update system config' },
  { group: 'Admin', method: 'GET',    path: '/api/v1/admin/config/features',          auth: true, desc: 'Feature flags' },
  { group: 'Admin', method: 'PUT',    path: '/api/v1/admin/config/features',          auth: true, desc: 'Update feature flags' },
  { group: 'Admin', method: 'GET',    path: '/api/v1/admin/analytics',               auth: true, desc: 'System analytics' },
  { group: 'Admin', method: 'GET',    path: '/api/v1/admin/analytics/orders',        auth: true, desc: 'Order analytics' },
  { group: 'Admin', method: 'GET',    path: '/api/v1/admin/reports/sales',           auth: true, desc: 'Sales report' },
  { group: 'Admin', method: 'GET',    path: '/api/v1/admin/reports/inventory',       auth: true, desc: 'Inventory report' },

  // ── HEALTH ────────────────────────────────────────────────────────────
  { group: 'Health', method: 'GET',  path: '/api/v1/health',                    auth: false, desc: 'Service health check' },
  { group: 'Health', method: 'GET',  path: '/api/v1/health/agents',             auth: true,  desc: 'Agent status (admin)' },
  { group: 'Health', method: 'GET',  path: '/api/v1/health/integrations',       auth: true,  desc: 'Integrations status (admin)' },

  // ── WEBHOOKS ──────────────────────────────────────────────────────────
  { group: 'Webhooks', method: 'POST', path: '/api/v1/webhooks/n8n/emailbot',          auth: false, desc: 'n8n email bot proxy' },
  { group: 'Webhooks', method: 'POST', path: '/api/v1/webhooks/n8n/order-confirmed',   auth: false, desc: 'Order confirmed webhook' },
  { group: 'Webhooks', method: 'POST', path: '/api/v1/webhooks/n8n/refill-reminder',   auth: false, desc: 'Refill reminder webhook' },
  { group: 'Webhooks', method: 'POST', path: '/api/v1/webhooks/n8n/low-stock',         auth: false, desc: 'Low stock webhook' },

  // ── OBSERVABILITY ─────────────────────────────────────────────────────
  { group: 'Observability', method: 'GET', path: '/api/v1/observability/traces',                  auth: true, desc: 'List AI traces' },
  { group: 'Observability', method: 'GET', path: '/api/v1/observability/traces/:id',              auth: true, desc: 'Get trace by ID' },
  { group: 'Observability', method: 'GET', path: '/api/v1/observability/sessions/:sessionId',     auth: true, desc: 'Get traces for session' },

  // ── ENDPOINTS META ────────────────────────────────────────────────────
  { group: 'Endpoints', method: 'GET', path: '/endpoints',               auth: false, desc: 'HTML + JSON endpoint registry' },
  { group: 'Endpoints', method: 'GET', path: '/endpoints/summary',       auth: false, desc: 'Summary totals and service port map' },
  { group: 'Endpoints', method: 'GET', path: '/endpoints/workflows',     auth: false, desc: 'Agent workflow metadata' },
  { group: 'Endpoints', method: 'GET', path: '/endpoints/runbook',       auth: false, desc: 'Feature-by-feature command runbook' },
  { group: 'Endpoints', method: 'GET', path: '/endpoints/terminal-health', auth: false, desc: 'Live status of local services and ports' },
];

const METHOD_COLORS = {
  GET:    '#22c55e',
  POST:   '#3b82f6',
  PUT:    '#f59e0b',
  PATCH:  '#8b5cf6',
  DELETE: '#ef4444',
};

const SERVICE_PORTS = [
  { name: 'Main Backend API', url: 'http://localhost:5000', port: 5000 },
  { name: 'Main Frontend', url: 'http://localhost:5173', port: 5173 },
  { name: 'Avatar Backend', url: 'http://localhost:3001', port: 3001 },
  { name: 'Avatar Frontend', url: 'http://localhost:5174', port: 5174 },
  { name: 'Ollama', url: 'http://localhost:11434', port: 11434 },
  { name: 'Piper TTS', url: 'http://localhost:5002', port: 5002 },
  { name: 'Whisper STT', url: 'http://localhost:5003', port: 5003 },
];

const AGENT_WORKFLOW = {
  name: 'KlugMed Agent Workflow',
  steps: [
    'User request enters chat/voice/avatar channel',
    'Groq intent classifier maps message to agent intent',
    'Dispatcher selects target agent (inventory/order/prescription/etc.)',
    'Agent calls backend APIs and optional Gemini/Ollama services',
    'Agent writes response/event back to chat and automation logs',
    'Scheduler runs periodic jobs (refill reminders, low stock scans)',
  ],
  agents: [
    { id: 'inventory_agent', responsibility: 'Stock check, restock, low-stock scans' },
    { id: 'order_agent', responsibility: 'Order creation, confirmation, cancel, tracking' },
    { id: 'prescription_agent', responsibility: 'Prescription analysis and medicine extraction flow' },
    { id: 'email_agent', responsibility: 'SMTP notifications and invoice delivery' },
    { id: 'invoice_agent', responsibility: 'Generate invoice PDFs for orders' },
    { id: 'whatsapp_agent', responsibility: 'Send WhatsApp notifications' },
    { id: 'notification_agent', responsibility: 'Dispatch low-stock and alert notifications' },
    { id: 'refill_agent', responsibility: 'Schedule and process refill reminders' },
  ],
};

const RUN_FEATURES_SEQUENCE = [
  {
    step: 1,
    name: 'Start all services',
    commands: [
      'cd c:\\\\Dr.Engineer',
      '.\\start-all.ps1',
    ],
  },
  {
    step: 2,
    name: 'Verify core health endpoints',
    commands: [
      'curl http://localhost:5000/api/v1/health',
      'curl http://localhost:3001/',
    ],
  },
  {
    step: 3,
    name: 'Run main API + auth smoke tests',
    commands: [
      'node test-api.js',
      'node test-api-v2.js',
      'node test-api-v3.js',
    ],
  },
  {
    step: 4,
    name: 'Run order/cart/prescription focused tests',
    commands: [
      'node test-order.js',
      'node test-order-fix.js',
      'node test-pharmacist-data.js',
    ],
  },
  {
    step: 5,
    name: 'Run automation agents service',
    commands: [
      'cd c:\\\\Dr.Engineer\\\\Agents',
      'C:/Dr.Engineer/.venv/Scripts/python.exe service.py',
    ],
  },
];

const TERMINAL_HEALTH_TARGETS = [
  { name: 'Main Backend API', url: 'http://localhost:5000/api/v1/health' },
  { name: 'Main Frontend', url: 'http://localhost:5173' },
  { name: 'Avatar Backend', url: 'http://localhost:3001/' },
  { name: 'Avatar Frontend', url: 'http://localhost:5174' },
  { name: 'Ollama', url: 'http://localhost:11434/api/tags' },
  { name: 'Piper TTS', url: 'http://localhost:5002/voices' },
  { name: 'Whisper STT', url: 'http://localhost:5003/' },
];

router.get('/summary', (_req, res) => {
  res.json({
    totalEndpoints: ENDPOINTS.length,
    groups: [...new Set(ENDPOINTS.map((e) => e.group))],
    authRequired: ENDPOINTS.filter((e) => e.auth).length,
    publicEndpoints: ENDPOINTS.filter((e) => !e.auth).length,
    servicePorts: SERVICE_PORTS,
  });
});

router.get('/workflows', (_req, res) => {
  res.json({
    workflows: [AGENT_WORKFLOW],
  });
});

router.get('/runbook', (_req, res) => {
  res.json({
    sequence: RUN_FEATURES_SEQUENCE,
  });
});

router.get('/terminal-health', async (_req, res) => {
  const services = await Promise.all(
    TERMINAL_HEALTH_TARGETS.map(async (target) => {
      const startedAt = Date.now();
      try {
        const response = await axios.get(target.url, {
          timeout: 2500,
          validateStatus: () => true,
        });
        const latencyMs = Date.now() - startedAt;
        // For Vite dev servers (frontends), 404 means server is running
        const isFrontend = target.name.toLowerCase().includes('frontend');
        const online = isFrontend
          ? (response.status === 404 || (response.status >= 200 && response.status < 400))
          : (response.status >= 200 && response.status < 400);
        return {
          name: target.name,
          url: target.url,
          status: online ? 'online' : 'offline',
          httpStatus: response.status,
          latencyMs,
        };
      } catch (error) {
        return {
          name: target.name,
          url: target.url,
          status: 'offline',
          httpStatus: null,
          latencyMs: null,
          error: error.message,
        };
      }
    }),
  );

  const online = services.filter((service) => service.status === 'online').length;
  res.json({
    checkedAt: new Date().toISOString(),
    total: services.length,
    online,
    offline: services.length - online,
    services,
  });
});

router.get('/', (req, res) => {
  // ── JSON response ──────────────────────────────────────────────────────
  if (req.headers.accept && req.headers.accept.includes('application/json')) {
    return res.json({
      total: ENDPOINTS.length,
      groups: [...new Set(ENDPOINTS.map(e => e.group))],
      endpoints: ENDPOINTS,
    });
  }

  // ── HTML response ──────────────────────────────────────────────────────
  const groups = [...new Set(ENDPOINTS.map(e => e.group))];

  const rows = ENDPOINTS.map(e => `
    <tr>
      <td><span class="badge" style="background:${METHOD_COLORS[e.method] || '#6b7280'}">${e.method}</span></td>
      <td class="path"><code>${e.path}</code></td>
      <td>${e.desc}</td>
      <td style="text-align:center">${e.auth ? '<span class="lock">🔒 Auth</span>' : '<span class="open">🌐 Public</span>'}</td>
    </tr>`).join('');

  const navLinks = groups.map(g =>
    `<a href="#group-${g.toLowerCase()}">${g}</a>`).join('');

  const groupSections = groups.map(g => {
    const groupRows = ENDPOINTS.filter(e => e.group === g).map(e => `
      <tr>
        <td><span class="badge" style="background:${METHOD_COLORS[e.method] || '#6b7280'}">${e.method}</span></td>
        <td class="path"><code>${e.path}</code></td>
        <td>${e.desc}</td>
        <td style="text-align:center">${e.auth ? '<span class="lock">🔒 Auth</span>' : '<span class="open">🌐 Public</span>'}</td>
      </tr>`).join('');
    return `
      <h2 id="group-${g.toLowerCase()}" class="group-heading">${g}
        <span class="count">${ENDPOINTS.filter(e => e.group === g).length} endpoints</span>
      </h2>
      <table>
        <thead><tr><th style="width:80px">Method</th><th>Path</th><th>Description</th><th style="width:100px">Auth</th></tr></thead>
        <tbody>${groupRows}</tbody>
      </table>`;
  }).join('');

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>KlugMed API Endpoints</title>
  <style>
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #f8fafc; color: #1e293b; }
    header { background: #0c45b3; color: white; padding: 24px 40px; }
    header h1 { font-size: 24px; font-weight: 700; }
    header p  { font-size: 14px; opacity: 0.8; margin-top: 4px; }
    .stats    { display: flex; gap: 24px; margin-top: 16px; }
    .stat     { background: rgba(255,255,255,0.15); border-radius: 8px; padding: 8px 16px; font-size: 13px; }
    .stat strong { font-size: 20px; display: block; }
    nav       { background: white; border-bottom: 1px solid #e2e8f0; padding: 12px 40px; display: flex; gap: 8px; flex-wrap: wrap; position: sticky; top: 0; z-index: 10; }
    nav a     { text-decoration: none; font-size: 13px; font-weight: 600; color: #0c45b3; background: #eff6ff; border-radius: 6px; padding: 5px 12px; transition: background .15s; }
    nav a:hover { background: #dbeafe; }
    main      { max-width: 1200px; margin: 32px auto; padding: 0 40px 80px; }
    .group-heading { font-size: 18px; font-weight: 700; color: #0f172a; margin: 40px 0 12px; display: flex; align-items: center; gap: 12px; }
    .count    { font-size: 12px; background: #e2e8f0; color: #64748b; border-radius: 20px; padding: 2px 10px; font-weight: 500; }
    table     { width: 100%; border-collapse: collapse; background: white; border-radius: 12px; overflow: hidden; box-shadow: 0 1px 3px rgba(0,0,0,.08); margin-bottom: 8px; }
    th        { background: #f1f5f9; text-align: left; padding: 10px 14px; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: .05em; color: #64748b; }
    td        { padding: 10px 14px; border-top: 1px solid #f1f5f9; font-size: 13px; vertical-align: middle; }
    tr:hover td { background: #f8fafc; }
    .badge    { display: inline-block; color: white; font-weight: 700; font-size: 11px; border-radius: 4px; padding: 2px 7px; font-family: monospace; }
    .path code{ font-size: 13px; color: #1e293b; background: #f1f5f9; padding: 2px 6px; border-radius: 4px; }
    .lock     { font-size: 12px; color: #dc2626; }
    .open     { font-size: 12px; color: #16a34a; }
    .email-box{ background: #0c45b3; color: white; border-radius: 12px; padding: 20px 24px; margin: 8px 0 40px; }
    .email-box h3 { font-size: 16px; margin-bottom: 8px; }
    .email-box code { background: rgba(255,255,255,.15); padding: 12px 16px; border-radius: 8px; display: block; font-size: 13px; line-height: 1.8; white-space: pre; color: white; }
  </style>
</head>
<body>
  <header>
    <h1>KlugMed API — Endpoints Reference</h1>
    <p>All routes registered in this backend. Base URL: <code>http://localhost:5000</code></p>
    <div class="stats">
      <div class="stat"><strong>${ENDPOINTS.length}</strong>Total Endpoints</div>
      <div class="stat"><strong>${groups.length}</strong>Groups</div>
      <div class="stat"><strong>${ENDPOINTS.filter(e=>!e.auth).length}</strong>Public</div>
      <div class="stat"><strong>${ENDPOINTS.filter(e=>e.auth).length}</strong>Auth Required</div>
    </div>
  </header>
  <nav>${navLinks}</nav>
  <main>
    <div class="email-box">
      <h3>📧 Send Email — Quick Reference</h3>
      <code>POST http://localhost:5000/api/v1/email-send
Content-Type: application/json

{ "to": "user@example.com", "message": "Your order is confirmed!", "subject": "Order Confirmation" }</code>
    </div>
    ${groupSections}
  </main>
</body>
</html>`;

  res.setHeader('Content-Type', 'text/html');
  res.send(html);
});

module.exports = router;
