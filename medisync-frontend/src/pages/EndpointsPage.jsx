/**
 * EndpointsPage — Full API & Route Reference at localhost:5173/endpoints
 * Shows backend API endpoints (port 5000) + all frontend routes (port 5173)
 */

const BACKEND = 'http://localhost:5000';

const METHOD_COLORS = {
  GET: 'bg-emerald-500',
  POST: 'bg-blue-600',
  PUT: 'bg-amber-500',
  PATCH: 'bg-orange-500',
  DELETE: 'bg-red-500',
};

// ─── Backend API Endpoints ─────────────────────────────────────────────────────
const BACKEND_GROUPS = [
  {
    name: 'Auth',
    endpoints: [
      { method: 'POST', path: '/api/v1/auth/signup', desc: 'Register a new user', auth: false },
      { method: 'POST', path: '/api/v1/auth/signin', desc: 'Login (returns JWT)', auth: false },
      { method: 'POST', path: '/api/v1/auth/signout', desc: 'Logout current session', auth: true },
      { method: 'POST', path: '/api/v1/auth/refresh-token', desc: 'Refresh JWT access token', auth: false },
      { method: 'POST', path: '/api/v1/auth/forgot-password', desc: 'Send forgot-password email', auth: false },
      { method: 'POST', path: '/api/v1/auth/reset-password', desc: 'Reset password via token', auth: false },
      { method: 'POST', path: '/api/v1/auth/verify-otp', desc: 'Verify OTP code', auth: false },
    ],
  },
  {
    name: 'User',
    endpoints: [
      { method: 'GET', path: '/api/v1/users/profile', desc: 'Get my profile', auth: true },
      { method: 'PUT', path: '/api/v1/users/profile', desc: 'Update my profile', auth: true },
      { method: 'POST', path: '/api/v1/users/profile/avatar', desc: 'Upload avatar', auth: true },
      { method: 'GET', path: '/api/v1/users/addresses', desc: 'List my addresses', auth: true },
      { method: 'POST', path: '/api/v1/users/addresses', desc: 'Add new address', auth: true },
      { method: 'PUT', path: '/api/v1/users/addresses/:id', desc: 'Update an address', auth: true },
      { method: 'DELETE', path: '/api/v1/users/addresses/:id', desc: 'Delete an address', auth: true },
    ],
  },
  {
    name: 'Medicines',
    endpoints: [
      { method: 'GET', path: '/api/v1/medicines', desc: 'List all medicines (paginated)', auth: false },
      { method: 'GET', path: '/api/v1/medicines/:id', desc: 'Get medicine by ID', auth: false },
      { method: 'GET', path: '/api/v1/medicines/search', desc: 'Search medicines', auth: false },
      { method: 'GET', path: '/api/v1/medicines/categories', desc: 'List categories', auth: false },
      { method: 'POST', path: '/api/v1/medicines', desc: 'Create medicine (admin)', auth: true },
      { method: 'PUT', path: '/api/v1/medicines/:id', desc: 'Update medicine (admin)', auth: true },
      { method: 'DELETE', path: '/api/v1/medicines/:id', desc: 'Delete medicine (admin)', auth: true },
    ],
  },
  {
    name: 'Cart',
    endpoints: [
      { method: 'GET', path: '/api/v1/cart', desc: 'Get my cart', auth: true },
      { method: 'POST', path: '/api/v1/cart/items', desc: 'Add item to cart', auth: true },
      { method: 'PUT', path: '/api/v1/cart/items/:medicineId', desc: 'Update cart item quantity', auth: true },
      { method: 'DELETE', path: '/api/v1/cart/items/:medicineId', desc: 'Remove item from cart', auth: true },
      { method: 'DELETE', path: '/api/v1/cart', desc: 'Clear entire cart', auth: true },
    ],
  },
  {
    name: 'Orders',
    endpoints: [
      { method: 'POST', path: '/api/v1/orders', desc: 'Create new order', auth: true },
      { method: 'GET', path: '/api/v1/orders', desc: 'List my orders', auth: true },
      { method: 'GET', path: '/api/v1/orders/:id', desc: 'Get order by ID', auth: true },
      { method: 'POST', path: '/api/v1/orders/:id/cancel', desc: 'Cancel order', auth: true },
      { method: 'GET', path: '/api/v1/orders/track/:id', desc: 'Track order status', auth: true },
    ],
  },
  {
    name: 'Prescriptions',
    endpoints: [
      { method: 'POST', path: '/api/v1/prescriptions/upload', desc: 'Upload prescription image', auth: true },
      { method: 'GET', path: '/api/v1/prescriptions', desc: 'List my prescriptions', auth: true },
      { method: 'GET', path: '/api/v1/prescriptions/:id', desc: 'Get prescription by ID', auth: true },
      { method: 'GET', path: '/api/v1/prescriptions/family', desc: 'List family prescriptions', auth: true },
      { method: 'POST', path: '/api/v1/prescriptions/:id/validate', desc: 'Validate prescription (pharmacist)', auth: true },
      { method: 'DELETE', path: '/api/v1/prescriptions/:id', desc: 'Delete prescription', auth: true },
    ],
  },
  {
    name: 'Payments',
    endpoints: [
      { method: 'POST', path: '/api/v1/payments/create-order', desc: 'Create Razorpay payment order', auth: true },
      { method: 'POST', path: '/api/v1/payments/verify', desc: 'Verify Razorpay payment signature', auth: true },
      { method: 'GET', path: '/api/v1/payments/history', desc: 'Payment history', auth: true },
    ],
  },
  {
    name: 'Invoices',
    endpoints: [
      { method: 'GET', path: '/api/v1/invoices/:orderId', desc: 'Get invoice for an order', auth: true },
      { method: 'GET', path: '/api/v1/invoices/:orderId/pdf', desc: 'Download invoice PDF', auth: true },
      { method: 'GET', path: '/api/v1/invoices', desc: 'List all my invoices', auth: true },
    ],
  },
  {
    name: 'Refills',
    endpoints: [
      { method: 'POST', path: '/api/v1/refills', desc: 'Set up refill reminder', auth: true },
      { method: 'GET', path: '/api/v1/refills', desc: 'List my refill reminders', auth: true },
      { method: 'PUT', path: '/api/v1/refills/:id', desc: 'Update refill reminder', auth: true },
      { method: 'DELETE', path: '/api/v1/refills/:id', desc: 'Delete refill reminder', auth: true },
    ],
  },
  {
    name: 'Chat',
    endpoints: [
      { method: 'POST', path: '/api/v1/chat/start', desc: 'Start new chat session', auth: true },
      { method: 'POST', path: '/api/v1/chat/message', desc: 'Send text message', auth: true },
      { method: 'POST', path: '/api/v1/chat/stream', desc: 'Stream response via SSE (groqApproch.md)', auth: true },
      { method: 'POST', path: '/api/v1/chat/voice', desc: 'Send voice message (Whisper transcription)', auth: true },
      { method: 'POST', path: '/api/v1/chat/image', desc: 'Send image message', auth: true },
      { method: 'GET', path: '/api/v1/chat/session/:sessionId', desc: 'Get specific chat session', auth: true },
      { method: 'GET', path: '/api/v1/chat/history', desc: "Get user's chat history", auth: true },
      { method: 'POST', path: '/api/v1/chat/session/:sessionId/extract', desc: 'Extract medicines from conversation', auth: true },
      { method: 'POST', path: '/api/v1/chat/session/:sessionId/safety', desc: 'Run safety check on medicines', auth: true },
      { method: 'POST', path: '/api/v1/chat/session/:sessionId/order', desc: 'Create order from chat session', auth: true },
      { method: 'POST', path: '/api/v1/chat/session/:sessionId/end', desc: 'End chat session', auth: true },
      { method: 'POST', path: '/api/v1/chat/session/:sessionId/escalate', desc: 'Escalate to human support', auth: true },
    ],
  },
  {
    name: 'Email',
    endpoints: [
      { method: 'POST', path: '/api/v1/email-send', desc: 'Send email (to, message, subject)', auth: false },
    ],
  },
  {
    name: 'Feedback',
    endpoints: [
      { method: 'POST', path: '/api/v1/feedback', desc: 'Submit feedback / rating', auth: true },
      { method: 'GET', path: '/api/v1/feedback', desc: 'List my feedback', auth: true },
      { method: 'GET', path: '/api/v1/feedback/all', desc: 'List all feedback (admin)', auth: true },
    ],
  },
  {
    name: 'Notifications',
    endpoints: [
      { method: 'GET', path: '/api/v1/notifications', desc: 'List my notifications', auth: true },
      { method: 'PUT', path: '/api/v1/notifications/:id/read', desc: 'Mark notification as read', auth: true },
      { method: 'PUT', path: '/api/v1/notifications/read-all', desc: 'Mark all as read', auth: true },
      { method: 'DELETE', path: '/api/v1/notifications/:id', desc: 'Delete notification', auth: true },
      { method: 'POST', path: '/api/v1/notifications/test/email', desc: 'Test email notification (admin)', auth: true },
    ],
  },
  {
    name: 'Pharmacist',
    endpoints: [
      { method: 'GET', path: '/api/v1/pharmacist/dashboard', desc: 'Pharmacist dashboard stats', auth: true },
      { method: 'GET', path: '/api/v1/pharmacist/orders/pending', desc: 'List pending orders', auth: true },
      { method: 'POST', path: '/api/v1/pharmacist/orders/:id/approve', desc: 'Approve an order', auth: true },
      { method: 'POST', path: '/api/v1/pharmacist/orders/:id/reject', desc: 'Reject an order', auth: true },
      { method: 'GET', path: '/api/v1/pharmacist/prescriptions/pending', desc: 'List pending prescriptions', auth: true },
      { method: 'POST', path: '/api/v1/pharmacist/prescriptions/:id/validate', desc: 'Validate prescription', auth: true },
      { method: 'GET', path: '/api/v1/pharmacist/inventory', desc: 'View inventory', auth: true },
      { method: 'PUT', path: '/api/v1/pharmacist/inventory/:id', desc: 'Update inventory item', auth: true },
    ],
  },
  {
    name: 'Warehouse',
    endpoints: [
      { method: 'GET', path: '/api/v1/warehouse/inventory', desc: 'Full inventory list', auth: true },
      { method: 'POST', path: '/api/v1/warehouse/inventory', desc: 'Add inventory item', auth: true },
      { method: 'PUT', path: '/api/v1/warehouse/inventory/:id', desc: 'Update stock level', auth: true },
      { method: 'GET', path: '/api/v1/warehouse/low-stock', desc: 'Low stock alert list', auth: true },
    ],
  },
  {
    name: 'Admin',
    endpoints: [
      { method: 'GET', path: '/api/v1/admin/dashboard', desc: 'Admin dashboard KPIs', auth: true },
      { method: 'GET', path: '/api/v1/admin/users', desc: 'List all users', auth: true },
      { method: 'GET', path: '/api/v1/admin/users/:id', desc: 'Get user by ID', auth: true },
      { method: 'PUT', path: '/api/v1/admin/users/:id/role', desc: 'Update user role', auth: true },
      { method: 'DELETE', path: '/api/v1/admin/users/:id', desc: 'Delete user', auth: true },
      { method: 'GET', path: '/api/v1/admin/orders', desc: 'List all orders', auth: true },
      { method: 'GET', path: '/api/v1/admin/analytics', desc: 'Analytics data', auth: true },
      { method: 'GET', path: '/api/v1/admin/config', desc: 'Get system config', auth: true },
      { method: 'PUT', path: '/api/v1/admin/config', desc: 'Update system config', auth: true },
    ],
  },
  {
    name: 'Health',
    endpoints: [
      { method: 'GET', path: '/api/v1/health', desc: 'Health check (server + DB)', auth: false },
      { method: 'GET', path: '/api/v1/health/db', desc: 'Database health', auth: false },
    ],
  },
  {
    name: 'Webhooks',
    endpoints: [
      { method: 'POST', path: '/api/v1/webhooks/razorpay', desc: 'Razorpay payment webhook', auth: false },
      { method: 'POST', path: '/api/v1/webhooks/whatsapp', desc: 'WhatsApp incoming message hook', auth: false },
      { method: 'POST', path: '/api/v1/webhooks/n8n/emailbot', desc: 'n8n email bot proxy', auth: false },
    ],
  },
  {
    name: 'Observability',
    endpoints: [
      { method: 'GET', path: '/api/v1/observability/logs', desc: 'Agent action logs (admin)', auth: true },
      { method: 'GET', path: '/api/v1/observability/stats', desc: 'System stats (admin)', auth: true },
      { method: 'GET', path: '/api/v1/observability/traces', desc: 'Get all traces with filters', auth: true },
      { method: 'GET', path: '/api/v1/observability/traces/:id', desc: 'Get specific trace by ID', auth: true },
      { method: 'GET', path: '/api/v1/observability/sessions/:sessionId', desc: 'Get all traces for a session', auth: true },
      { method: 'GET', path: '/api/v1/observability/agent-workflow', desc: 'Agent workflow topology & analytics', auth: true },
    ],
  },
  {
    name: 'Docs',
    endpoints: [
      { method: 'GET', path: '/api-docs', desc: 'Swagger UI — interactive API docs', auth: false },
      { method: 'GET', path: '/endpoints', desc: 'This HTML endpoints reference', auth: false },
    ],
  },
];

// ─── Frontend Routes ────────────────────────────────────────────────────────────
const FRONTEND_GROUPS = [
  {
    name: 'Public',
    endpoints: [
      { path: '/login', desc: 'Login page', auth: false },
      { path: '/signup', desc: 'Register / Sign-up', auth: false },
      { path: '/forgot-password', desc: 'Forgot password form', auth: false },
      { path: '/reset-password', desc: 'Reset password via email link', auth: false },
      { path: '/verify-otp', desc: 'OTP verification', auth: false },
      { path: '/endpoints', desc: 'This page — API & route reference', auth: false },
      { path: '/endpoints/runbook', desc: 'Run all features one-by-one (commands)', auth: false },
      { path: '/endpoints/workflows', desc: 'Agent workflow and dispatch flow', auth: false },
      { path: '/endpoints/agents', desc: 'Integrated agents index', auth: false },
      { path: '/endpoints/terminal-health', desc: 'Live terminal/service health checks', auth: false },
    ],
  },
  {
    name: 'User',
    endpoints: [
      { path: '/', desc: 'Home / landing page', auth: true },
      { path: '/medicines', desc: 'Browse medicines catalogue', auth: true },
      { path: '/medicines/:id', desc: 'Medicine detail page', auth: true },
      { path: '/barcode-scanner', desc: 'Barcode scanner', auth: true },
      { path: '/cart', desc: 'Shopping cart', auth: true },
      { path: '/checkout', desc: 'Checkout flow', auth: true },
      { path: '/orders', desc: 'My orders list', auth: true },
      { path: '/orders/:id', desc: 'Order detail & tracking', auth: true },
      { path: '/profile', desc: 'User profile & addresses', auth: true },
      { path: '/prescriptions', desc: 'My prescriptions (incl. family)', auth: true },
      { path: '/payments/:orderId', desc: 'Payment page', auth: true },
      { path: '/refills', desc: 'Refill reminders', auth: true },
      { path: '/feedback', desc: 'Submit feedback / ratings', auth: true },
      { path: '/notifications', desc: 'Notification centre', auth: true },
      { path: '/chat', desc: 'AI pharmacy chat (Groq streaming)', auth: true },
      { path: '/invoice/:orderId', desc: 'Invoice view & PDF download', auth: true },
      { path: '/testing', desc: 'Developer testing utilities', auth: true },
    ],
  },
  {
    name: 'Pharmacist',
    endpoints: [
      { path: '/pharmacist', desc: 'Pharmacist dashboard', auth: true },
      { path: '/pharmacist/orders/pending', desc: 'Pending orders review queue', auth: true },
      { path: '/pharmacist/orders/history', desc: 'Order history', auth: true },
      { path: '/pharmacist/prescriptions', desc: 'Prescriptions review', auth: true },
      { path: '/pharmacist/inventory', desc: 'Inventory management', auth: true },
      { path: '/pharmacist/inventory/low-stock', desc: 'Low stock alerts', auth: true },
      { path: '/pharmacist/notifications', desc: 'Pharmacist notifications', auth: true },
    ],
  },
  {
    name: 'Admin',
    endpoints: [
      { path: '/admin', desc: 'Admin dashboard', auth: true },
      { path: '/admin/users', desc: 'Users management', auth: true },
      { path: '/admin/pharmacists', desc: 'Pharmacists management', auth: true },
      { path: '/admin/medicines', desc: 'Medicines management', auth: true },
      { path: '/admin/orders', desc: 'All orders', auth: true },
      { path: '/admin/analytics', desc: 'Analytics & reports', auth: true },
      { path: '/admin/config', desc: 'System configuration', auth: true },
      { path: '/admin/notifications', desc: 'Notification management', auth: true },
      { path: '/admin/observability', desc: 'Agent logs & observability', auth: true },
      { path: '/admin/health', desc: 'System health', auth: true },
      { path: '/admin/data', desc: 'Data dashboard', auth: true },
      { path: '/langfuse-langchain', desc: 'LangChain + Langfuse agent workflow dashboard', auth: true },
    ],
  },
];

function MethodBadge({ method }) {
  return (
    <span className={`inline-block min-w-13 rounded px-1.5 py-0.5 text-[11px] font-bold text-white text-center ${METHOD_COLORS[method] || 'bg-gray-500'}`}>
      {method}
    </span>
  );
}

function BackendGroup({ group }) {
  return (
    <div id={`group-${group.name.toLowerCase()}`} className="mb-8">
      <h2 className="mb-3 flex items-center gap-2 text-lg font-bold text-gray-900">
        {group.name}
        <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-500">
          {group.endpoints.length} endpoints
        </span>
      </h2>
      <div className="overflow-hidden rounded-xl border border-gray-200">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-200 bg-gray-50 text-xs font-semibold uppercase tracking-wider text-gray-500">
              <th className="px-4 py-2 text-left w-20">Method</th>
              <th className="px-4 py-2 text-left">Path</th>
              <th className="px-4 py-2 text-left hidden md:table-cell">Description</th>
              <th className="px-4 py-2 text-left w-24">Auth</th>
            </tr>
          </thead>
          <tbody>
            {group.endpoints.map((ep, i) => (
              <tr key={i} className="border-b border-gray-100 last:border-0 hover:bg-gray-50">
                <td className="px-4 py-2.5">
                  <MethodBadge method={ep.method} />
                </td>
                <td className="px-4 py-2.5 font-mono text-xs text-gray-700">
                  <a href={`${BACKEND}${ep.path}`} target="_blank" rel="noopener noreferrer" className="hover:text-blue-600 hover:underline">
                    {ep.path}
                  </a>
                </td>
                <td className="px-4 py-2.5 text-gray-600 hidden md:table-cell">{ep.desc}</td>
                <td className="px-4 py-2.5">
                  {ep.auth
                    ? <span className="text-amber-600 text-xs font-medium">🔒 Auth</span>
                    : <span className="text-green-600 text-xs font-medium">🌐 Public</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function FrontendGroup({ group }) {
  return (
    <div id={`fe-${group.name.toLowerCase()}`} className="mb-8">
      <h2 className="mb-3 flex items-center gap-2 text-lg font-bold text-gray-900">
        {group.name}
        <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-600">
          {group.endpoints.length} routes
        </span>
      </h2>
      <div className="overflow-hidden rounded-xl border border-gray-200">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-gray-200 bg-gray-50 text-xs font-semibold uppercase tracking-wider text-gray-500">
              <th className="px-4 py-2 text-left">Route</th>
              <th className="px-4 py-2 text-left hidden md:table-cell">Description</th>
              <th className="px-4 py-2 text-left w-24">Auth</th>
            </tr>
          </thead>
          <tbody>
            {group.endpoints.map((ep, i) => (
              <tr key={i} className="border-b border-gray-100 last:border-0 hover:bg-gray-50">
                <td className="px-4 py-2.5 font-mono text-xs text-gray-700">
                  <a href={ep.path} className="hover:text-indigo-600 hover:underline">
                    {ep.path}
                  </a>
                </td>
                <td className="px-4 py-2.5 text-gray-600 hidden md:table-cell">{ep.desc}</td>
                <td className="px-4 py-2.5">
                  {ep.auth
                    ? <span className="text-amber-600 text-xs font-medium">🔒 Login required</span>
                    : <span className="text-green-600 text-xs font-medium">🌐 Public</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const totalBackend = BACKEND_GROUPS.reduce((s, g) => s + g.endpoints.length, 0);
const totalFrontend = FRONTEND_GROUPS.reduce((s, g) => s + g.endpoints.length, 0);
const authRequired = BACKEND_GROUPS.reduce(
  (s, g) => s + g.endpoints.filter((e) => e.auth).length, 0,
);
const publicCount = totalBackend - authRequired;

export default function EndpointsPage() {
  return (
    <div className="min-h-screen bg-gray-50 pb-20">
      {/* Header */}
      <div className="bg-blue-700 px-6 py-10 text-white">
        <h1 className="text-3xl font-extrabold tracking-tight">KlugMed — Endpoints Reference</h1>
        <p className="mt-1 text-blue-200 text-sm">
          All routes registered in this project. Backend base: <code className="bg-blue-900/50 px-1 rounded">{BACKEND}</code> · Frontend: <code className="bg-blue-900/50 px-1 rounded">http://localhost:5173</code>
        </p>
        {/* Stats */}
        <div className="mt-6 flex flex-wrap gap-4">
          {[
            { label: 'Backend Endpoints', value: totalBackend },
            { label: 'Frontend Routes', value: totalFrontend },
            { label: 'Public', value: publicCount },
            { label: 'Auth Required', value: authRequired },
          ].map((s) => (
            <div key={s.label} className="rounded-xl bg-white/10 px-5 py-3 text-center min-w-25">
              <p className="text-2xl font-bold">{s.value}</p>
              <p className="text-xs text-blue-200 mt-0.5">{s.label}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-4 pt-8">
        {/* Quick nav */}
        <div className="mb-8 flex flex-wrap gap-2">
          {BACKEND_GROUPS.map((g) => (
            <a
              key={g.name}
              href={`#group-${g.name.toLowerCase()}`}
              className="rounded-full border border-gray-200 bg-white px-3 py-1 text-xs font-medium text-gray-700 hover:bg-blue-50 hover:border-blue-300 hover:text-blue-700 transition-colors"
            >
              {g.name}
            </a>
          ))}
          <span className="rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-600">
            — Frontend Routes Below —
          </span>
          {FRONTEND_GROUPS.map((g) => (
            <a
              key={g.name}
              href={`#fe-${g.name.toLowerCase()}`}
              className="rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-100 transition-colors"
            >
              {g.name}
            </a>
          ))}
        </div>

        <div className="mb-8 grid gap-3 md:grid-cols-3">
          <a href="/endpoints/runbook" className="rounded-xl border border-gray-200 bg-white p-4 hover:border-blue-300 hover:bg-blue-50">
            <p className="text-sm font-semibold text-gray-900">Feature Runbook</p>
            <p className="mt-1 text-xs text-gray-600">Command-by-command startup and testing flow.</p>
          </a>
          <a href="/endpoints/workflows" className="rounded-xl border border-gray-200 bg-white p-4 hover:border-blue-300 hover:bg-blue-50">
            <p className="text-sm font-semibold text-gray-900">Agent Workflows</p>
            <p className="mt-1 text-xs text-gray-600">Intent routing and automation execution pipeline.</p>
          </a>
          <a href="/endpoints/agents" className="rounded-xl border border-gray-200 bg-white p-4 hover:border-blue-300 hover:bg-blue-50">
            <p className="text-sm font-semibold text-gray-900">Agents Index</p>
            <p className="mt-1 text-xs text-gray-600">All integrated Python automation agents.</p>
          </a>
          <a href="/endpoints/terminal-health" className="rounded-xl border border-gray-200 bg-white p-4 hover:border-blue-300 hover:bg-blue-50">
            <p className="text-sm font-semibold text-gray-900">Terminal Health</p>
            <p className="mt-1 text-xs text-gray-600">Live green/red status for local services and ports.</p>
          </a>
          <a href="/langfuse-langchain" className="rounded-xl border border-gray-200 bg-white p-4 hover:border-purple-300 hover:bg-purple-50">
            <p className="text-sm font-semibold text-gray-900">Agent Workflow Dashboard</p>
            <p className="mt-1 text-xs text-gray-600">LangChain + Langfuse observability, infrastructure & agent topology.</p>
          </a>
        </div>

        {/* Email quick-ref */}
        <div className="mb-8 rounded-xl border border-blue-200 bg-blue-700 p-5 text-white">
          <p className="font-semibold mb-2">📧 Send Email — Quick Reference</p>
          <pre className="bg-blue-900/60 rounded-lg p-3 text-xs font-mono whitespace-pre-wrap leading-relaxed">
{`POST ${BACKEND}/api/v1/email-send
Content-Type: application/json

{ "to": "user@example.com", "message": "Your order is confirmed!", "subject": "Order Confirmation" }`}
          </pre>
        </div>

        {/* Backend section */}
        <h2 className="mb-6 mt-2 text-xl font-extrabold text-gray-900 border-b border-gray-200 pb-2">
          🔌 Backend API  <span className="text-sm font-normal text-gray-400">port 5000</span>
        </h2>
        {BACKEND_GROUPS.map((g) => <BackendGroup key={g.name} group={g} />)}

        {/* Frontend section */}
        <h2 className="mb-6 mt-10 text-xl font-extrabold text-gray-900 border-b border-gray-200 pb-2">
          🖥️ Frontend Routes  <span className="text-sm font-normal text-gray-400">port 5173</span>
        </h2>
        {FRONTEND_GROUPS.map((g) => <FrontendGroup key={g.name} group={g} />)}
      </div>
    </div>
  );
}
