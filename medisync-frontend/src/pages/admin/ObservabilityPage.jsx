import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Activity, Eye, X, ChevronDown, ChevronRight } from 'lucide-react';
import { observabilityService } from '../../services/observability.service';
import { formatDate, formatTime, getStatusBadge } from '../../utils/format';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Input } from '../../components/ui/Input';

export default function ObservabilityPage() {
  const [filters, setFilters] = useState({ search: '', agent: '', decision: '', startDate: '', endDate: '' });
  const [selectedTrace, setSelectedTrace] = useState(null);
  const [expandedSpans, setExpandedSpans] = useState(new Set());

  const { data: traces } = useQuery({
    queryKey: ['observability-traces', filters],
    queryFn: () => observabilityService.getTraces(filters),
  });

  const { data: stats } = useQuery({
    queryKey: ['observability-stats'],
    queryFn: () => observabilityService.getAgentStats(),
  });

  const { data: traceDetail } = useQuery({
    queryKey: ['observability-trace', selectedTrace],
    queryFn: () => observabilityService.getTrace(selectedTrace),
    enabled: !!selectedTrace,
  });

  const toggleSpan = (spanId) => {
    const newExpanded = new Set(expandedSpans);
    if (newExpanded.has(spanId)) {
      newExpanded.delete(spanId);
    } else {
      newExpanded.add(spanId);
    }
    setExpandedSpans(newExpanded);
  };

  const kpis = [
    { label: 'Total Traces (Today)', value: stats?.totalTraces || 0, color: 'text-blue-600', bg: 'bg-blue-50' },
    { label: 'Auto-Approval Rate', value: `${stats?.autoApprovalRate || 0}%`, color: 'text-green-600', bg: 'bg-green-50' },
    { label: 'Avg Pipeline Duration', value: `${stats?.avgDuration || 0}ms`, color: 'text-purple-600', bg: 'bg-purple-50' },
    { label: 'Override Count', value: stats?.overrideCount || 0, color: 'text-orange-600', bg: 'bg-orange-50' },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-brand.blue border-b-2 border-brand.green pb-2">AI Agent Observability</h1>
          <p className="text-sm text-gray-600 mt-1">Powered by Langfuse</p>
        </div>
      </div>

      {/* Stats Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((kpi) => (
          <Card key={kpi.label} className="p-6">
            <p className="text-sm text-gray-600">{kpi.label}</p>
            <p className={`text-2xl font-bold mt-1 ${kpi.color}`}>{kpi.value}</p>
          </Card>
        ))}
      </div>

      {/* Filters */}
      <Card className="p-4">
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
          <Input
            placeholder="Search by trace/order/user ID"
            value={filters.search}
            onChange={(e) => setFilters({ ...filters, search: e.target.value })}
          />
          <select
            value={filters.agent}
            onChange={(e) => setFilters({ ...filters, agent: e.target.value })}
            className="px-3 py-2 border rounded-md"
          >
            <option value="">All Agents</option>
            <option value="safety">Safety Agent</option>
            <option value="prescription">Prescription Agent</option>
            <option value="inventory">Inventory Agent</option>
            <option value="orchestrator">Orchestrator</option>
          </select>
          <select
            value={filters.decision}
            onChange={(e) => setFilters({ ...filters, decision: e.target.value })}
            className="px-3 py-2 border rounded-md"
          >
            <option value="">All Decisions</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
            <option value="needs_review">Needs Review</option>
          </select>
          <Input
            type="date"
            value={filters.startDate}
            onChange={(e) => setFilters({ ...filters, startDate: e.target.value })}
          />
          <Input
            type="date"
            value={filters.endDate}
            onChange={(e) => setFilters({ ...filters, endDate: e.target.value })}
          />
        </div>
      </Card>

      {/* Traces Table */}
      <Card className="p-6">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b">
                <th className="text-left py-3 px-4 font-medium text-gray-700">Trace ID</th>
                <th className="text-left py-3 px-4 font-medium text-gray-700">Session</th>
                <th className="text-left py-3 px-4 font-medium text-gray-700">Agents</th>
                <th className="text-left py-3 px-4 font-medium text-gray-700">Decision</th>
                <th className="text-right py-3 px-4 font-medium text-gray-700">Duration</th>
                <th className="text-left py-3 px-4 font-medium text-gray-700">Date</th>
                <th className="text-right py-3 px-4 font-medium text-gray-700">Actions</th>
              </tr>
            </thead>
            <tbody>
              {(traces?.traces || []).map((trace) => (
                <tr key={trace.id} className="border-b hover:bg-gray-50">
                  <td className="py-3 px-4 font-mono text-sm">{trace.id.slice(0, 8)}</td>
                  <td className="py-3 px-4 text-sm">{trace.sessionId?.slice(0, 8)}</td>
                  <td className="py-3 px-4">
                    <span className="text-sm font-semibold">{trace.agentsCount || 0}</span>
                  </td>
                  <td className="py-3 px-4">
                    <Badge variant={getStatusBadge(trace.decision).variant}>
                      {trace.decision}
                    </Badge>
                  </td>
                  <td className="text-right py-3 px-4 text-sm">{trace.duration}ms</td>
                  <td className="py-3 px-4 text-sm text-gray-600">{formatTime(trace.createdAt)}</td>
                  <td className="text-right py-3 px-4">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setSelectedTrace(trace.id)}
                    >
                      <Eye className="w-4 h-4" />
                      View
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Trace Detail Panel */}
      {selectedTrace && traceDetail && (
        <div className="fixed inset-y-0 right-0 w-[500px] bg-white shadow-2xl z-50 overflow-y-auto border-l">
          <div className="sticky top-0 bg-white border-b p-4 flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold">Trace Details</h2>
              <p className="text-sm text-gray-600 font-mono">{selectedTrace}</p>
            </div>
            <button
              onClick={() => setSelectedTrace(null)}
              className="p-2 hover:bg-gray-100 rounded-md"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-6 space-y-6">
            {/* Overview */}
            <div>
              <h3 className="font-semibold mb-2">Overview</h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-600">User:</span>
                  <span className="font-medium">{traceDetail.userId || 'N/A'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Timestamp:</span>
                  <span>{formatDate(traceDetail.createdAt)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-600">Total Duration:</span>
                  <span className="font-semibold">{traceDetail.duration}ms</span>
                </div>
              </div>
            </div>

            {/* Agent Pipeline Steps */}
            <div>
              <h3 className="font-semibold mb-3">Agent Pipeline</h3>
              <div className="space-y-3">
                {(traceDetail.spans || []).map((span, idx) => (
                  <Card key={idx} className="p-4">
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <Badge variant="primary">{span.agentName}</Badge>
                        <span className="text-xs text-gray-500">{span.duration}ms</span>
                      </div>
                      <button
                        onClick={() => toggleSpan(idx)}
                        className="p-1 hover:bg-gray-100 rounded"
                      >
                        {expandedSpans.has(idx) ? (
                          <ChevronDown className="w-4 h-4" />
                        ) : (
                          <ChevronRight className="w-4 h-4" />
                        )}
                      </button>
                    </div>

                    {expandedSpans.has(idx) && (
                      <div className="mt-3 space-y-3">
                        {/* Input */}
                        <div>
                          <p className="text-xs font-semibold text-gray-700 mb-1">Input:</p>
                          <pre className="text-xs bg-gray-50 p-2 rounded overflow-x-auto">
                            {JSON.stringify(span.input, null, 2)}
                          </pre>
                        </div>

                        {/* Output */}
                        <div>
                          <p className="text-xs font-semibold text-gray-700 mb-1">Output:</p>
                          <pre className="text-xs bg-gray-50 p-2 rounded overflow-x-auto">
                            {JSON.stringify(span.output, null, 2)}
                          </pre>
                        </div>

                        {/* Decision */}
                        {span.decision && (
                          <div>
                            <p className="text-xs font-semibold text-gray-700 mb-1">Decision:</p>
                            <Badge variant={getStatusBadge(span.decision).variant}>
                              {span.decision}
                            </Badge>
                          </div>
                        )}
                      </div>
                    )}
                  </Card>
                ))}
              </div>
            </div>

            {/* Overall Decision */}
            <div>
              <h3 className="font-semibold mb-2">Overall Decision</h3>
              <Badge variant={getStatusBadge(traceDetail.decision).variant} className="mb-2">
                {traceDetail.decision}
              </Badge>
              {traceDetail.explanation && (
                <div className="mt-2">
                  <details className="text-sm">
                    <summary className="cursor-pointer font-medium text-gray-700">
                      Why did AI make this decision?
                    </summary>
                    <p className="mt-2 text-gray-600 bg-blue-50 p-3 rounded">
                      {traceDetail.explanation}
                    </p>
                  </details>
                </div>
              )}
            </div>

            {/* Pharmacist Override */}
            {traceDetail.pharmacistOverride && (
              <div className="border-t pt-4">
                <h3 className="font-semibold mb-2 text-orange-600">Pharmacist Override</h3>
                <div className="bg-orange-50 p-3 rounded text-sm space-y-2">
                  <div>
                    <span className="font-medium">Pharmacist:</span> {traceDetail.pharmacistOverride.pharmacistName}
                  </div>
                  <div>
                    <span className="font-medium">New Decision:</span>
                    <Badge variant={getStatusBadge(traceDetail.pharmacistOverride.decision).variant} className="ml-2">
                      {traceDetail.pharmacistOverride.decision}
                    </Badge>
                  </div>
                  <div>
                    <span className="font-medium">Notes:</span>
                    <p className="mt-1 text-gray-700">{traceDetail.pharmacistOverride.notes}</p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Backdrop */}
      {selectedTrace && (
        <div
          className="fixed inset-0 bg-black/20 z-40"
          onClick={() => setSelectedTrace(null)}
        />
      )}
    </div>
  );
}

