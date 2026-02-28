import { Link } from 'react-router-dom';

const AGENTS = [
  'inventory_agent',
  'order_agent',
  'prescription_agent',
  'email_agent',
  'invoice_agent',
  'whatsapp_agent',
  'notification_agent',
  'refill_agent',
];

export default function EndpointsAgentsPage() {
  return (
    <div className="min-h-screen bg-gray-50 px-4 py-8 md:px-8">
      <div className="mx-auto max-w-5xl">
        <div className="mb-5 flex items-center justify-between">
          <h1 className="text-2xl font-bold text-gray-900">Agents Index</h1>
          <Link to="/endpoints" className="rounded-md bg-blue-600 px-3 py-2 text-sm font-semibold text-white">Back to Endpoints</Link>
        </div>

        <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
          <p className="mb-3 text-sm text-gray-700">Core automation agents currently integrated in Dr.Engineer:</p>
          <ul className="grid gap-2 sm:grid-cols-2">
            {AGENTS.map((agent) => (
              <li key={agent} className="rounded-md bg-gray-50 p-3 font-mono text-xs text-gray-800">{agent}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
