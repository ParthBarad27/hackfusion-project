import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Activity, Database, Cloud, DollarSign, Mic, Workflow, Eye, TrendingUp, CheckCircle, XCircle, AlertTriangle } from 'lucide-react';
import { healthService } from '../../services/health.service';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { formatRelativeTime } from '../../utils/format';

export default function HealthPage() {
  const [countdown, setCountdown] = useState(30);

  const { data: health, refetch: refetchHealth } = useQuery({
    queryKey: ['system-health'],
    queryFn: () => healthService.getHealth(),
    refetchInterval: 30000,
  });

  const { data: agents, refetch: refetchAgents } = useQuery({
    queryKey: ['agent-health'],
    queryFn: () => healthService.getAgentHealth(),
    refetchInterval: 30000,
  });

  const { data: integrations, refetch: refetchIntegrations } = useQuery({
    queryKey: ['integration-health'],
    queryFn: () => healthService.getIntegrations(),
    refetchInterval: 30000,
  });

  useEffect(() => {
    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          refetchHealth();
          refetchAgents();
          refetchIntegrations();
          return 30;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [refetchHealth, refetchAgents, refetchIntegrations]);

  const getStatusColor = (status) => {
    switch (status) {
      case 'operational':
      case 'healthy':
        return 'text-green-600 bg-green-50';
      case 'degraded':
        return 'text-yellow-600 bg-yellow-50';
      case 'down':
      case 'error':
        return 'text-red-600 bg-red-50';
      default:
        return 'text-gray-600 bg-gray-50';
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'operational':
      case 'healthy':
        return <CheckCircle className="w-5 h-5 text-green-600" />;
      case 'degraded':
        return <AlertTriangle className="w-5 h-5 text-yellow-600" />;
      case 'down':
      case 'error':
        return <XCircle className="w-5 h-5 text-red-600" />;
      default:
        return <Activity className="w-5 h-5 text-gray-600" />;
    }
  };

  const integrationIcons = {
    MongoDB: Database,
    'Claude API': Cloud,
    Razorpay: DollarSign,
    ElevenLabs: Mic,
    N8N: Workflow,
    'Google Vision': Eye,
    Langfuse: TrendingUp,
  };

  const overallStatus = health?.status || 'unknown';

  return (
    <div className="space-y-6">
      {/* Header with Countdown */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-brand.blue border-b-2 border-brand.green pb-2">System Health</h1>
        <div className="text-sm text-gray-600">
          Auto-refresh in <span className="font-semibold">{countdown}s</span>
        </div>
      </div>

      {/* Overall Status Banner */}
      <Card className={`p-6 ${getStatusColor(overallStatus)}`}>
        <div className="flex items-center gap-3">
          {getStatusIcon(overallStatus)}
          <div>
            <h2 className="text-xl font-bold">
              {overallStatus === 'operational' && 'All Systems Operational'}
              {overallStatus === 'degraded' && 'Some Systems Degraded'}
              {overallStatus === 'down' && 'System Down'}
              {overallStatus === 'unknown' && 'Status Unknown'}
            </h2>
            <p className="text-sm mt-1">
              Last checked: {health?.timestamp ? formatRelativeTime(health.timestamp) : 'Never'}
            </p>
          </div>
        </div>
      </Card>

      {/* Agents Grid */}
      <div>
        <h2 className="text-lg font-semibold mb-4">AI Agents</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {(agents?.agents || []).map((agent) => (
            <Card key={agent.name} className="p-5">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <div
                      className={`w-3 h-3 rounded-full ${
                        agent.status === 'healthy' ? 'bg-green-500' : 'bg-red-500'
                      }`}
                    />
                    <h3 className="font-semibold">{agent.name}</h3>
                  </div>
                  <p className="text-sm text-gray-600">
                    {agent.lastRun ? `Last run ${formatRelativeTime(agent.lastRun)}` : 'Never run'}
                  </p>
                  {agent.avgDuration && (
                    <p className="text-xs text-gray-500 mt-1">Avg: {agent.avgDuration}ms</p>
                  )}
                </div>
                {getStatusIcon(agent.status)}
              </div>
            </Card>
          ))}
        </div>
      </div>

      {/* Integrations Grid */}
      <div>
        <h2 className="text-lg font-semibold mb-4">Integrations</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {(integrations?.integrations || []).map((integration) => {
            const Icon = integrationIcons[integration.name] || Activity;
            return (
              <Card key={integration.name} className="p-5">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <Icon className="w-5 h-5 text-gray-600" />
                      <h3 className="font-semibold text-sm">{integration.name}</h3>
                    </div>
                    <div className="flex items-center gap-2">
                      <div
                        className={`w-2 h-2 rounded-full ${
                          integration.status === 'operational' ? 'bg-green-500' : 'bg-red-500'
                        }`}
                      />
                      <span className="text-xs text-gray-600 capitalize">{integration.status}</span>
                    </div>
                    {integration.latency && (
                      <p className="text-xs text-gray-500 mt-2">Latency: {integration.latency}ms</p>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      </div>

      {/* System Metrics (if available) */}
      {health?.metrics && (
        <Card className="p-6">
          <h2 className="text-lg font-semibold mb-4">System Metrics</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            {health.metrics.cpu && (
              <div>
                <p className="text-sm text-gray-600">CPU Usage</p>
                <p className="text-2xl font-bold mt-1">{health.metrics.cpu}%</p>
              </div>
            )}
            {health.metrics.memory && (
              <div>
                <p className="text-sm text-gray-600">Memory Usage</p>
                <p className="text-2xl font-bold mt-1">{health.metrics.memory}%</p>
              </div>
            )}
            {health.metrics.uptime && (
              <div>
                <p className="text-sm text-gray-600">Uptime</p>
                <p className="text-2xl font-bold mt-1">{Math.floor(health.metrics.uptime / 3600)}h</p>
              </div>
            )}
            {health.metrics.requestCount && (
              <div>
                <p className="text-sm text-gray-600">Requests (24h)</p>
                <p className="text-2xl font-bold mt-1">{health.metrics.requestCount.toLocaleString()}</p>
              </div>
            )}
          </div>
        </Card>
      )}
    </div>
  );
}

