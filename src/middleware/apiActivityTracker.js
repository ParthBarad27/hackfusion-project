/**
 * API Activity Tracker Middleware
 * Logs every API request in a circular buffer for real-time monitoring.
 * Also patches axios globally to capture outgoing service calls.
 */
const axios = require('axios');

// ── Circular buffer for activity logs ────────────────────────────────
const MAX_ENTRIES = 200;
const activityLog = [];
const serviceCallLog = [];
const routeCounters = {};    // { '/api/v1/chat': { count, lastHit, method } }
const serviceCounters = {};  // { 'ollama': { count, lastHit, avgLatency } }

let requestIdCounter = 0;

// ── Helper: trim buffer ─────────────────────────────────────────────
function pushToBuffer(buf, entry) {
  buf.push(entry);
  if (buf.length > MAX_ENTRIES) buf.shift();
}

// ── Express middleware: capture incoming API requests ────────────────
function apiActivityTracker(req, res, next) {
  // Skip static files and non-API routes (except root health)
  if (req.path.startsWith('/uploads') || req.path === '/favicon.ico') {
    return next();
  }

  const id = ++requestIdCounter;
  const startTime = Date.now();
  const entry = {
    id,
    type: 'incoming',
    method: req.method,
    path: req.path,
    fullUrl: req.originalUrl,
    from: req.headers['x-forwarded-for'] || req.ip || 'client',
    to: 'Express Backend',
    userAgent: (req.headers['user-agent'] || '').slice(0, 80),
    timestamp: new Date().toISOString(),
    status: null,
    latency: null,
    contentType: req.headers['content-type'] || null,
  };

  // Track route counter
  const routeKey = `${req.method} ${req.path}`;
  if (!routeCounters[routeKey]) routeCounters[routeKey] = { count: 0, lastHit: null, method: req.method, path: req.path };
  routeCounters[routeKey].count++;
  routeCounters[routeKey].lastHit = entry.timestamp;

  // Hook into response finish
  const origEnd = res.end;
  res.end = function (...args) {
    entry.status = res.statusCode;
    entry.latency = Date.now() - startTime;
    pushToBuffer(activityLog, entry);
    origEnd.apply(res, args);
  };

  next();
}

// ── Axios interceptor: capture outgoing service calls ───────────────
function detectService(url) {
  if (!url) return { name: 'unknown', icon: 'globe' };
  const u = url.toLowerCase();
  if (u.includes('11434') || u.includes('ollama')) return { name: 'Ollama LLM', icon: 'cpu' };
  if (u.includes('5002') || u.includes('piper'))   return { name: 'TTS (Piper)', icon: 'volume' };
  if (u.includes('5003') || u.includes('whisper')) return { name: 'STT (Whisper)', icon: 'mic' };
  if (u.includes('3001') || u.includes('avatar')) return { name: 'AI Avatar', icon: 'user-circle' };
  if (u.includes('generativelanguage.googleapis.com') || u.includes('gemini')) return { name: 'Gemini API', icon: 'sparkles' };
  if (u.includes('graph.facebook.com') || u.includes('whatsapp')) return { name: 'WhatsApp', icon: 'message-circle' };
  if (u.includes('razorpay')) return { name: 'Razorpay', icon: 'credit-card' };
  if (u.includes('n8n') || u.includes('webhook')) return { name: 'n8n Webhook', icon: 'workflow' };
  if (u.includes('langfuse')) return { name: 'Langfuse', icon: 'eye' };
  return { name: new URL(url).hostname, icon: 'globe' };
}

// Install axios interceptors (global)
axios.interceptors.request.use((config) => {
  config._activityStart = Date.now();
  config._activityId = ++requestIdCounter;
  return config;
});

axios.interceptors.response.use(
  (response) => {
    const url = response.config?.url || '';
    const svc = detectService(url);
    const latency = response.config._activityStart ? Date.now() - response.config._activityStart : null;

    const entry = {
      id: response.config._activityId || ++requestIdCounter,
      type: 'outgoing',
      method: (response.config?.method || 'GET').toUpperCase(),
      path: new URL(url).pathname || '/',
      fullUrl: url.length > 120 ? url.slice(0, 120) + '…' : url,
      from: 'Express Backend',
      to: svc.name,
      toIcon: svc.icon,
      timestamp: new Date().toISOString(),
      status: response.status,
      latency,
    };
    pushToBuffer(serviceCallLog, entry);

    // Track service counter
    if (!serviceCounters[svc.name]) serviceCounters[svc.name] = { count: 0, lastHit: null, totalLatency: 0 };
    serviceCounters[svc.name].count++;
    serviceCounters[svc.name].lastHit = entry.timestamp;
    if (latency) serviceCounters[svc.name].totalLatency += latency;

    return response;
  },
  (error) => {
    const config = error.config || {};
    const url = config.url || '';
    const svc = detectService(url);
    const latency = config._activityStart ? Date.now() - config._activityStart : null;

    try {
      const entry = {
        id: config._activityId || ++requestIdCounter,
        type: 'outgoing',
        method: (config.method || 'GET').toUpperCase(),
        path: url ? new URL(url).pathname : '/',
        fullUrl: url.length > 120 ? url.slice(0, 120) + '…' : url,
        from: 'Express Backend',
        to: svc.name,
        toIcon: svc.icon,
        timestamp: new Date().toISOString(),
        status: error.response?.status || 0,
        latency,
        error: error.message?.slice(0, 100),
      };
      pushToBuffer(serviceCallLog, entry);

      if (!serviceCounters[svc.name]) serviceCounters[svc.name] = { count: 0, lastHit: null, totalLatency: 0 };
      serviceCounters[svc.name].count++;
      serviceCounters[svc.name].lastHit = entry.timestamp;
    } catch (_) { /* ignore logging errors */ }

    return Promise.reject(error);
  }
);

// ── Retrieve live activity data ─────────────────────────────────────
function getLiveActivity() {
  // Merge & sort by timestamp descending
  const allActivity = [...activityLog, ...serviceCallLog]
    .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
    .slice(0, 100);

  // Top routes (most hit)
  const topRoutes = Object.values(routeCounters)
    .sort((a, b) => b.count - a.count)
    .slice(0, 20);

  // Service stats
  const serviceStats = Object.entries(serviceCounters).map(([name, s]) => ({
    name,
    count: s.count,
    lastHit: s.lastHit,
    avgLatency: s.count > 0 ? Math.round(s.totalLatency / s.count) : null,
  })).sort((a, b) => b.count - a.count);

  // Recent incoming
  const recentIncoming = activityLog.slice(-50).reverse();
  // Recent outgoing
  const recentOutgoing = serviceCallLog.slice(-50).reverse();

  // Active services (hit in last 60s)
  const now = Date.now();
  const activeServices = serviceStats.filter(s => s.lastHit && (now - new Date(s.lastHit).getTime()) < 60000);

  // Requests per minute (last 5 min)
  const fiveMinAgo = now - 5 * 60 * 1000;
  const recentCount = activityLog.filter(e => new Date(e.timestamp).getTime() > fiveMinAgo).length;
  const rpm = Math.round(recentCount / 5);

  return {
    feed: allActivity,
    recentIncoming,
    recentOutgoing,
    topRoutes,
    serviceStats,
    activeServices,
    summary: {
      totalIncoming: activityLog.length,
      totalOutgoing: serviceCallLog.length,
      requestsPerMinute: rpm,
      activeServiceCount: activeServices.length,
      trackedSince: activityLog.length > 0 ? activityLog[0].timestamp : null,
    }
  };
}

// ── Reset counters (useful for testing) ─────────────────────────────
function resetActivity() {
  activityLog.length = 0;
  serviceCallLog.length = 0;
  Object.keys(routeCounters).forEach(k => delete routeCounters[k]);
  Object.keys(serviceCounters).forEach(k => delete serviceCounters[k]);
}

module.exports = { apiActivityTracker, getLiveActivity, resetActivity };
