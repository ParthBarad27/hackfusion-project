import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';

const API_BASE = 'http://localhost:5000/endpoints';

export default function EndpointsTerminalHealthPage() {
  const [payload, setPayload] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    const loadHealth = async () => {
      try {
        if (active) {
          setLoading(true);
          setError('');
        }
        const response = await fetch(`${API_BASE}/terminal-health`);
        const json = await response.json();
        if (active) {
          setPayload(json);
        }
      } catch (err) {
        if (active) {
          setError(err.message || 'Failed to fetch service health');
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    loadHealth();
    const timer = setInterval(loadHealth, 5000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  const healthBadge = useMemo(() => {
    if (!payload) return { text: 'Checking...', cls: 'bg-gray-100 text-gray-700' };
    if (payload.offline === 0) return { text: 'All Services Online', cls: 'bg-green-100 text-green-800' };
    return { text: `${payload.offline} Service(s) Offline`, cls: 'bg-red-100 text-red-800' };
  }, [payload]);

  return (
    <div className="min-h-screen bg-gray-50 px-4 py-8 md:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="mb-5 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Terminal Health Monitor</h1>
            <p className="mt-1 text-sm text-gray-600">Live-pings all configured local services every 5 seconds.</p>
          </div>
          <Link to="/endpoints" className="rounded-md bg-blue-600 px-3 py-2 text-sm font-semibold text-white">Back to Endpoints</Link>
        </div>

        <div className="mb-4 flex items-center gap-3">
          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${healthBadge.cls}`}>
            {healthBadge.text}
          </span>
          {payload?.checkedAt ? (
            <span className="text-xs text-gray-500">Last checked: {new Date(payload.checkedAt).toLocaleString()}</span>
          ) : null}
        </div>

        {error ? <p className="mb-4 rounded-md bg-red-50 p-3 text-red-700">{error}</p> : null}
        {loading && !payload ? <p className="text-sm text-gray-600">Checking services…</p> : null}

        <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50 text-left text-xs font-semibold uppercase tracking-wider text-gray-500">
                <th className="px-4 py-3">Service</th>
                <th className="px-4 py-3">URL</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">HTTP</th>
                <th className="px-4 py-3">Latency</th>
              </tr>
            </thead>
            <tbody>
              {(payload?.services || []).map((service) => (
                <tr key={service.name} className="border-b border-gray-100 last:border-0">
                  <td className="px-4 py-3 font-medium text-gray-900">{service.name}</td>
                  <td className="px-4 py-3 font-mono text-xs text-gray-700">{service.url}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${service.status === 'online' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                      {service.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-700">{service.httpStatus ?? '-'}</td>
                  <td className="px-4 py-3 text-gray-700">{service.latencyMs != null ? `${service.latencyMs} ms` : '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
