import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

const API_BASE = 'http://localhost:5000/endpoints';

export default function EndpointsWorkflowsPage() {
  const [workflow, setWorkflow] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch(`${API_BASE}/workflows`)
      .then((res) => res.json())
      .then((data) => setWorkflow(data.workflows?.[0] || null))
      .catch((err) => setError(err.message || 'Failed to load workflows'));
  }, []);

  return (
    <div className="min-h-screen bg-gray-50 px-4 py-8 md:px-8">
      <div className="mx-auto max-w-5xl">
        <div className="mb-5 flex items-center justify-between">
          <h1 className="text-2xl font-bold text-gray-900">Agent Workflow</h1>
          <Link to="/endpoints" className="rounded-md bg-blue-600 px-3 py-2 text-sm font-semibold text-white">Back to Endpoints</Link>
        </div>

        {error ? <p className="rounded-md bg-red-50 p-3 text-red-700">{error}</p> : null}

        {workflow ? (
          <div className="space-y-5">
            <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
              <h2 className="text-lg font-semibold text-gray-900">{workflow.name}</h2>
              <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-gray-700">
                {(workflow.steps || []).map((step, idx) => (
                  <li key={idx}>{step}</li>
                ))}
              </ol>
            </div>

            <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
              <h3 className="text-lg font-semibold text-gray-900">Agents</h3>
              <div className="mt-3 space-y-2">
                {(workflow.agents || []).map((agent) => (
                  <div key={agent.id} className="rounded-md bg-gray-50 p-3">
                    <p className="font-mono text-xs text-blue-700">{agent.id}</p>
                    <p className="text-sm text-gray-700">{agent.responsibility}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
