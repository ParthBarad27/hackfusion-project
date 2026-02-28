import { useState } from 'react';
import { Send, CheckCircle2, XCircle, Loader2, Webhook, Play, AlertCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';

const BACKEND_BASE = import.meta.env.VITE_API_BASE_URL?.replace('/api/v1', '') || 'http://localhost:5000';

// All available backend webhook endpoints (always go via backend — avoids browser CORS)
const WEBHOOK_ENDPOINTS = {
  emailbot:       `${BACKEND_BASE}/api/v1/webhooks/n8n/emailbot`,
  orderConfirmed: `${BACKEND_BASE}/api/v1/webhooks/n8n/order-confirmed`,
  refillReminder: `${BACKEND_BASE}/api/v1/webhooks/n8n/refill-reminder`,
  lowStock:       `${BACKEND_BASE}/api/v1/webhooks/n8n/low-stock`,
};

/**
 * Rewrite direct n8n URLs to go through the backend proxy so the browser
 * never hits n8n directly (CORS / localhost unreachable in production).
 * Rules:
 *   localhost:5678/webhook/emailbot   → BACKEND/api/v1/webhooks/n8n/emailbot
 *   <any-host>/webhook/<name>         → BACKEND/api/v1/webhooks/n8n/<name>
 */
const resolveUrl = (raw) => {
  try {
    const u = new URL(raw);
    const webhookMatch = u.pathname.match(/\/webhook\/(.+)/);
    if (webhookMatch) {
      const webhookName = webhookMatch[1]; // e.g. "emailbot"
      return `${BACKEND_BASE}/api/v1/webhooks/n8n/${webhookName}`;
    }
  } catch {
    // not a valid URL — return as-is and let fetch fail naturally
  }
  return raw;
};

const DEFAULT_PAYLOAD = {
  event: 'test_event',
  timestamp: new Date().toISOString(),
  data: {
    userId: 'test-user-123',
    message: 'Hello from KlugMed Testing Page',
    action: 'test',
  },
};

export default function TestingPage() {
  const [method, setMethod] = useState('POST');
  // Default to the backend emailbot proxy (set VITE_N8N_WEBHOOK_URL to override)
  const [url, setUrl] = useState(
    import.meta.env.VITE_N8N_WEBHOOK_URL || WEBHOOK_ENDPOINTS.emailbot
  );
  const [payload, setPayload] = useState(JSON.stringify(DEFAULT_PAYLOAD, null, 2));
  const [response, setResponse] = useState(null);
  const [loading, setLoading] = useState(false);
  const [statusCode, setStatusCode] = useState(null);
  const [duration, setDuration] = useState(null);
  const [payloadError, setPayloadError] = useState('');
  const [logs, setLogs] = useState([]);

  const validatePayload = () => {
    try {
      // Only validate if payload is provided
      if (payload.trim()) {
        JSON.parse(payload);
      }
      setPayloadError('');
      return true;
    } catch {
      setPayloadError('Invalid JSON payload');
      return false;
    }
  };

  const addLog = (entry) => {
    setLogs((prev) => [{ ...entry, time: new Date().toLocaleTimeString() }, ...prev.slice(0, 19)]);
  };

  const handleSend = async () => {
    if (!url) {
      toast.error('Please enter a webhook URL');
      return;
    }
    if (!validatePayload()) return;

    setLoading(true);
    setResponse(null);
    setStatusCode(null);

    const start = Date.now();
    const resolvedUrl = resolveUrl(url);
    if (resolvedUrl !== url) {
      toast(`Routing via backend proxy → ${resolvedUrl}`, { icon: '🔀' });
    }
    try {
      const options = {
        method,
        headers: { 'Content-Type': 'application/json' },
      };

      // Only include body if payload is provided (non-empty)
      if (method !== 'GET' && method !== 'DELETE' && payload.trim()) {
        options.body = payload;
      }

      const res = await fetch(resolvedUrl, options);
      const elapsed = Date.now() - start;
      setDuration(elapsed);
      setStatusCode(res.status);

      let data;
      const contentType = res.headers.get('content-type');
      
      // Check if response has content before parsing
      const responseText = await res.text();
      
      if (responseText) {
        // Only try JSON parsing if content-type says it's JSON AND there's actual content
        if (contentType?.includes('application/json')) {
          try {
            data = JSON.parse(responseText);
          } catch {
            // If JSON parsing fails, treat as text
            data = responseText;
          }
        } else {
          data = responseText;
        }
      } else {
        // Empty response body
        data = `[${res.status}] ${res.statusText || 'No content'}`;
      }

      setResponse(typeof data === 'string' ? data : JSON.stringify(data, null, 2));

      addLog({
        method,
        url: resolvedUrl,
        status: res.status,
        success: res.ok,
        elapsed,
      });

      if (res.ok) {
        toast.success(`${method} request successful (${res.status})`);
      } else {
        toast.error(`Request failed: ${res.status}`);
      }
    } catch (err) {
      const elapsed = Date.now() - start;
      setDuration(elapsed);
      setResponse(`Error: ${err.message}`);
      setStatusCode(0);
      addLog({ method, url: resolvedUrl, status: 0, success: false, elapsed });
      toast.error(`Request failed: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const methodColors = {
    POST: 'bg-green-100 text-green-700',
    PUT: 'bg-blue-100 text-blue-700',
    DELETE: 'bg-red-100 text-red-700',
    GET: 'bg-yellow-100 text-yellow-700',
  };

  const statusColor =
    statusCode === null
      ? 'bg-gray-100 text-gray-600'
      : statusCode >= 200 && statusCode < 300
      ? 'bg-green-100 text-green-700'
      : 'bg-red-100 text-red-700';

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-blue-50 to-green-50 p-6">
      {/* Header */}
      <div className="mb-8 flex items-center gap-4">
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-blue-700 shadow-lg">
          <Webhook className="h-7 w-7 text-white" />
        </div>
        <div>
          <h1 className="text-3xl font-bold text-gray-900">n8n Webhook Testing</h1>
          <p className="text-gray-500 text-sm mt-1">
            Send POST / PUT / DELETE requests to your n8n webhook URL
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* LEFT: Request Builder */}
        <div className="space-y-5">
          <Card className="p-5">
            <h2 className="mb-4 text-lg font-semibold text-gray-900">Request Builder</h2>

            {/* Method + URL */}
            <div className="mb-3 flex gap-2">
              <select
                value={method}
                onChange={(e) => setMethod(e.target.value)}
                className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-semibold text-gray-900 focus:border-blue-500 focus:outline-none"
              >
                <option value="POST">POST</option>
                <option value="PUT">PUT</option>
                <option value="DELETE">DELETE</option>
                <option value="GET">GET</option>
              </select>
              <input
                type="text"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="URL (n8n /webhook/* URLs are auto-proxied through backend)"
                className="flex-1 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-blue-500 focus:outline-none"
              />
            </div>

            {/* Quick Endpoint Buttons */}
            <div className="mb-4 rounded-lg border border-blue-100 bg-blue-50 p-3">
              <p className="mb-2 text-xs font-semibold text-blue-700 uppercase tracking-wider">Backend Endpoints (click to load)</p>
              <div className="flex flex-wrap gap-2">
                {[
                  { label: '� Email Bot', url: WEBHOOK_ENDPOINTS.emailbot, payload: { event: 'email.send', to: 'user@example.com', subject: 'Test Email', body: 'Hello from MediSync' } },
                  { label: '�📦 Order Confirmed', url: WEBHOOK_ENDPOINTS.orderConfirmed, payload: { event: 'order.confirmed', orderId: 'ORD-001', userId: 'USR-001', total: 250, items: [{ name: 'Paracetamol', qty: 2 }] } },
                  { label: '💊 Refill Reminder', url: WEBHOOK_ENDPOINTS.refillReminder, payload: { event: 'refill.reminder', userId: 'USR-001', medicineId: 'MED-001', medicineName: 'Metformin', daysLeft: 5 } },
                  { label: '⚠️ Low Stock Alert', url: WEBHOOK_ENDPOINTS.lowStock, payload: { event: 'low.stock', medicineId: 'MED-001', medicineName: 'Amoxicillin', currentStock: 3, threshold: 10 } },
                ].map((ep) => (
                  <button
                    key={ep.label}
                    type="button"
                    onClick={() => {
                      setUrl(ep.url);
                      setMethod('POST');
                      setPayload(JSON.stringify({ ...ep.payload, timestamp: new Date().toISOString() }, null, 2));
                      setPayloadError('');
                    }}
                    className="rounded-md border border-blue-200 bg-white px-3 py-1.5 text-xs text-blue-800 font-medium hover:bg-blue-100 transition-colors"
                  >
                    {ep.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Payload */}
            {method !== 'GET' && method !== 'DELETE' && (
              <div className="mb-4">
                <div className="mb-1 flex items-center justify-between">
                  <label className="text-sm font-medium text-gray-700">JSON Payload (Optional)</label>
                  <button
                    type="button"
                    onClick={() =>
                      setPayload(
                        JSON.stringify(
                          { ...DEFAULT_PAYLOAD, timestamp: new Date().toISOString() },
                          null,
                          2
                        )
                      )
                    }
                    className="text-xs text-blue-500 hover:underline"
                  >
                    Reset to default
                  </button>
                </div>
                <textarea
                  value={payload}
                  onChange={(e) => {
                    setPayload(e.target.value);
                    setPayloadError('');
                  }}
                  rows={12}
                  className={`w-full rounded-lg border bg-white px-3 py-2 font-mono text-sm text-gray-900 focus:outline-none ${
                    payloadError ? 'border-red-400' : 'border-gray-300 focus:border-blue-500'
                  }`}
                />
                {payloadError && (
                  <p className="mt-1 flex items-center gap-1 text-xs text-red-600">
                    <AlertCircle className="h-3 w-3" />
                    {payloadError}
                  </p>
                )}
              </div>
            )}

            {/* Quick Payloads */}
            <div className="mb-4">
              <p className="mb-2 text-xs font-medium text-gray-600 uppercase tracking-wider">Quick Payloads</p>
              <div className="flex flex-wrap gap-2">
                {[
                  {
                    label: 'Order Created',
                    data: { event: 'order.confirmed', orderId: 'ORD-001', userId: 'USR-001', total: 250 },
                    endpoint: WEBHOOK_ENDPOINTS.orderConfirmed,
                  },
                  {
                    label: 'Refill Reminder',
                    data: { event: 'refill.reminder', userId: 'USR-001', medicineId: 'MED-001', medicineName: 'Metformin', daysLeft: 5 },
                    endpoint: WEBHOOK_ENDPOINTS.refillReminder,
                  },
                  {
                    label: 'Low Stock Alert',
                    data: { event: 'low.stock', medicineId: 'MED-001', medicineName: 'Amoxicillin', currentStock: 3 },
                    endpoint: WEBHOOK_ENDPOINTS.lowStock,
                  },
                ].map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => {
                      setUrl(item.endpoint);
                      setPayload(
                        JSON.stringify({ ...item.data, timestamp: new Date().toISOString() }, null, 2)
                      );
                      setPayloadError('');
                    }}
                    className="rounded-full border border-gray-300 px-3 py-1 text-xs text-gray-700 hover:bg-gray-100"
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <Button
              onClick={handleSend}
              disabled={loading}
              className="w-full bg-gradient-to-r from-blue-600 to-blue-700 font-bold text-white hover:from-blue-700 hover:to-blue-800"
              icon={loading ? null : Play}
            >
              {loading ? (
                <span className="flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Sending...
                </span>
              ) : (
                `Send ${method} Request`
              )}
            </Button>
          </Card>

          {/* Request Log */}
          <Card className="p-5">
            <h2 className="mb-3 text-sm font-semibold text-gray-900">Request Log</h2>
            {logs.length === 0 ? (
              <p className="text-xs text-gray-400">No requests sent yet.</p>
            ) : (
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {logs.map((log, i) => (
                  <div key={i} className="flex items-center gap-2 text-xs text-gray-700">
                    {log.success ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-green-500 flex-shrink-0" />
                    ) : (
                      <XCircle className="h-3.5 w-3.5 text-red-500 flex-shrink-0" />
                    )}
                    <span className={`font-mono font-bold ${methodColors[log.method]?.split(' ')[1]}`}>
                      {log.method}
                    </span>
                    <span className="flex-1 truncate text-gray-500">{log.url}</span>
                    <span
                      className={`rounded px-1.5 py-0.5 font-mono ${
                        log.success ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                      }`}
                    >
                      {log.status || 'ERR'}
                    </span>
                    <span className="text-gray-400">{log.elapsed}ms</span>
                    <span className="text-gray-400">{log.time}</span>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* RIGHT: Response */}
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold text-gray-900">Response</h2>
            <div className="flex items-center gap-2">
              {statusCode !== null && (
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${statusColor}`}>
                  {statusCode === 0 ? 'Network Error' : `HTTP ${statusCode}`}
                </span>
              )}
              {duration !== null && (
                <span className="rounded-full bg-gray-100 px-2.5 py-0.5 text-xs text-gray-600">
                  {duration}ms
                </span>
              )}
              {method && (
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${methodColors[method]}`}>
                  {method}
                </span>
              )}
            </div>
          </div>

          {loading ? (
            <div className="flex h-64 items-center justify-center">
              <div className="flex flex-col items-center gap-3">
                <Loader2 className="h-10 w-10 animate-spin text-blue-500" />
                <p className="text-sm text-gray-500">Sending request...</p>
              </div>
            </div>
          ) : response ? (
            <div className="relative">
              {statusCode !== null && statusCode >= 200 && statusCode < 300 && (
                <div className="mb-3 flex items-center gap-2 rounded-lg bg-green-50 border border-green-200 p-3">
                  <CheckCircle2 className="h-5 w-5 text-green-600" />
                  <p className="text-sm font-semibold text-green-800">Request successful!</p>
                </div>
              )}
              {statusCode !== null && (statusCode < 200 || statusCode >= 300) && (
                <div className="mb-3 flex items-center gap-2 rounded-lg bg-red-50 border border-red-200 p-3">
                  <XCircle className="h-5 w-5 text-red-600" />
                  <p className="text-sm font-semibold text-red-800">Request failed</p>
                </div>
              )}
              <div className="relative rounded-lg bg-gray-900 p-4 font-mono text-sm text-green-400 max-h-[500px] overflow-y-auto">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(response);
                    toast.success('Copied!');
                  }}
                  className="absolute right-3 top-3 rounded bg-gray-700 px-2 py-1 text-xs text-gray-300 hover:bg-gray-600"
                >
                  Copy
                </button>
                <pre className="whitespace-pre-wrap break-words">{response}</pre>
              </div>
            </div>
          ) : (
            <div className="flex h-64 items-center justify-center rounded-xl border-2 border-dashed border-gray-200">
              <div className="text-center">
                <Send className="mx-auto mb-3 h-10 w-10 text-gray-300" />
                <p className="text-sm text-gray-400">Send a request to see the response</p>
                <p className="mt-1 text-xs text-gray-300">Configure method & URL above, then click Send</p>
              </div>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
