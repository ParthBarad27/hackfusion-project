import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

const API_BASE = 'http://localhost:5000/endpoints';

export default function EndpointsRunbookPage() {
  const [steps, setSteps] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch(`${API_BASE}/runbook`)
      .then((res) => res.json())
      .then((data) => setSteps(data.sequence || []))
      .catch((err) => setError(err.message || 'Failed to load runbook'));
  }, []);

  return (
    <div className="min-h-screen bg-gray-50 px-4 py-8 md:px-8">
      <div className="mx-auto max-w-5xl">
        <div className="mb-5 flex items-center justify-between">
          <h1 className="text-2xl font-bold text-gray-900">Feature Runbook</h1>
          <Link to="/endpoints" className="rounded-md bg-blue-600 px-3 py-2 text-sm font-semibold text-white">Back to Endpoints</Link>
        </div>

        {error ? <p className="rounded-md bg-red-50 p-3 text-red-700">{error}</p> : null}

        <div className="space-y-4">
          {steps.map((item) => (
            <div key={item.step} className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
              <h2 className="text-lg font-semibold text-gray-900">{item.step}. {item.name}</h2>
              <pre className="mt-3 overflow-x-auto rounded-lg bg-gray-900 p-4 text-xs text-emerald-300">
{(item.commands || []).join('\n')}
              </pre>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
