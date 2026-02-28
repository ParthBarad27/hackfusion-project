import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import {
  Package,
  CheckCircle,
  FileText,
  AlertTriangle,
  Clock,
  Shield,
  ArrowRight,
  TrendingUp,
  Pill,
  User,
} from 'lucide-react';
import { pharmacistService } from '../../services/pharmacist.service';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Spinner } from '../../components/ui/Spinner';
import { formatDate, formatTime } from '../../utils/format';
import { UltraMathBackground } from '../../components/ui';

const riskBadgeMap = {
  low: { bg: 'from-green-50 to-green-100', border: 'border-green-200', badge: 'bg-green-100 text-green-700 border-green-200', label: '✓ Low Risk', icon: '🟢' },
  medium: { bg: 'from-yellow-50 to-yellow-100', border: 'border-yellow-200', badge: 'bg-yellow-100 text-yellow-700 border-yellow-200', label: '⚠ Medium Risk', icon: '🟡' },
  high: { bg: 'from-orange-50 to-orange-100', border: 'border-orange-200', badge: 'bg-orange-100 text-orange-700 border-orange-200', label: '⚠ High Risk', icon: '🟠' },
  critical: { bg: 'from-red-50 to-red-100', border: 'border-red-200', badge: 'bg-red-100 text-red-700 border-red-200', label: '✕ Critical', icon: '🔴' },
};

export default function PharmacistDashboard() {
  const navigate = useNavigate();

  // Fetch stats
  const { data: stats, isLoading: statsLoading, error: statsError } = useQuery({
    queryKey: ['pharmacist-stats'],
    queryFn: pharmacistService.getStats,
    refetchInterval: 3000, // Refresh every 3 seconds for near-real-time updates
    refetchIntervalInBackground: true,
    refetchOnMount: true,
    refetchOnWindowFocus: true,
    staleTime: 0,
  });

  // Fetch recent pending orders (top 20 for better visibility)
  const { data: pendingOrders, error: ordersError } = useQuery({
    queryKey: ['pharmacist-pending-orders-preview'],
    queryFn: () => pharmacistService.getPendingOrders({ limit: 20 }),
    refetchInterval: 3000,
    refetchIntervalInBackground: true,
    refetchOnMount: true,
    refetchOnWindowFocus: true,
    staleTime: 0,
  });

  // Fetch activity timeline
  const { data: activity, error: activityError } = useQuery({
    queryKey: ['pharmacist-activity'],
    queryFn: pharmacistService.getActivityTimeline,
    refetchInterval: 3000,
    refetchIntervalInBackground: true,
    refetchOnMount: true,
    refetchOnWindowFocus: true,
    staleTime: 0,
  });

  // Fetch low stock alerts (top 3)
  const { data: lowStock, error: lowStockError } = useQuery({
    queryKey: ['pharmacist-low-stock-preview'],
    queryFn: pharmacistService.getLowStockAlerts,
    refetchInterval: 3000,
    refetchIntervalInBackground: true,
    refetchOnMount: true,
    refetchOnWindowFocus: true,
    staleTime: 0,
  });

  // Log errors and data for debugging
  if (statsError) console.error('Stats error:', statsError);
  if (ordersError) console.error('Orders error:', ordersError);
  if (activityError) console.error('Activity error:', activityError);
  if (lowStockError) console.error('Low stock error:', lowStockError);
  
  const statsData = stats || {};
  const pendingList = Array.isArray(pendingOrders?.orders) ? pendingOrders.orders : [];
  const activityList = Array.isArray(activity) ? activity : [];
  
  // Low stock data structure: { lowStock: [], outOfStock: [], counts: {} }
  const lowStockData = lowStock || {};
  const lowStockItems = Array.isArray(lowStockData.lowStock) ? lowStockData.lowStock : [];
  const outOfStockItems = Array.isArray(lowStockData.outOfStock) ? lowStockData.outOfStock : [];
  const lowStockList = [...outOfStockItems, ...lowStockItems].slice(0, 3);

  if (statsLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  const statCards = [
    {
      title: 'Pending Orders',
      value: statsData.pendingOrders || 0,
      icon: Package,
      gradient: 'from-blue-500 to-blue-600',
      bgGradient: 'from-blue-50 to-blue-100/50',
      link: '/pharmacist/orders/pending',
    },
    {
      title: 'Approved Today',
      value: statsData.approvedToday || 0,
      icon: CheckCircle,
      gradient: 'from-green-500 to-green-600',
      bgGradient: 'from-green-50 to-green-100/50',
    },
    {
      title: 'Prescriptions to Review',
      value: statsData.pendingPrescriptions || 0,
      icon: FileText,
      gradient: 'from-purple-500 to-purple-600',
      bgGradient: 'from-purple-50 to-purple-100/50',
      link: '/pharmacist/prescriptions',
    },
    {
      title: 'Low Stock Alerts',
      value: statsData.lowStockCount || 0,
      icon: AlertTriangle,
      gradient: 'from-red-500 to-red-600',
      bgGradient: 'from-red-50 to-red-100/50',
      link: '/pharmacist/inventory/low-stock',
    },
  ];

  return (
    <div className="relative min-h-screen space-y-6 bg-gradient-to-br from-brand.white via-brand.blue/5 to-brand.green/5 p-6">
      <div className="absolute inset-0 -z-10">
        <UltraMathBackground intensity="low" />
      </div>

      {/* Enhanced Header */}
      <div className="animate-fadeInUp">
        <h1 className="text-4xl font-bold text-brand.blue border-b-4 border-brand.green pb-3">
          💊 Pharmacist Dashboard
        </h1>
        <p className="mt-2 text-sm font-medium text-gray-600">
          Welcome back! Here's your overview for today.
        </p>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 animate-fadeInUp" style={{ animationDelay: '100ms' }}>
        {statCards.map((stat, idx) => {
          const Icon = stat.icon;
          return (
            <div
              key={stat.title}
              className="animate-fadeInUp"
              style={{ animationDelay: `${150 + idx * 50}ms` }}
            >
              <Card
                className={`cursor-pointer overflow-hidden border-0 h-full bg-gradient-to-br ${stat.bgGradient} shadow-lg hover:shadow-xl transition-all transform hover:scale-105 ${stat.link ? '' : ''}`}
                onClick={stat.link ? () => navigate(stat.link) : undefined}
              >
                <div className={`border-b border-white/50 bg-gradient-to-r ${stat.gradient} bg-opacity-10 p-4`}>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-gray-700 uppercase tracking-wider">
                      {stat.title}
                    </span>
                    <div className={`rounded-lg p-2.5 bg-gradient-to-br ${stat.gradient} shadow-md`}>
                      <Icon className="h-5 w-5 text-white" />
                    </div>
                  </div>
                </div>
                <div className="p-4">
                  <p className="text-3xl font-bold text-gray-900">
                    {stat.value}
                  </p>
                </div>
              </Card>
            </div>
          );
        })}
      </div>

      {/* Additional Stats - System Overview */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 animate-fadeInUp" style={{ animationDelay: '200ms' }}>
        <Card className="p-4 bg-gradient-to-br from-indigo-50 to-indigo-100/50">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-indigo-500 p-3">
              <User className="h-5 w-5 text-white" />
            </div>
            <div>
              <p className="text-xs text-gray-600 font-medium">Total Users</p>
              <p className="text-2xl font-bold text-gray-900">{statsData.totalUsers || 0}</p>
            </div>
          </div>
        </Card>
        <Card className="p-4 bg-gradient-to-br from-pink-50 to-pink-100/50">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-pink-500 p-3">
              <Package className="h-5 w-5 text-white" />
            </div>
            <div>
              <p className="text-xs text-gray-600 font-medium">Total Orders</p>
              <p className="text-2xl font-bold text-gray-900">{statsData.totalOrders || 0}</p>
            </div>
          </div>
        </Card>
        <Card className="p-4 bg-gradient-to-br from-teal-50 to-teal-100/50">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-teal-500 p-3">
              <Pill className="h-5 w-5 text-white" />
            </div>
            <div>
              <p className="text-xs text-gray-600 font-medium">Total Medicines</p>
              <p className="text-2xl font-bold text-gray-900">{statsData.totalMedicines || 0}</p>
            </div>
          </div>
        </Card>
        <Card className="p-4 bg-gradient-to-br from-amber-50 to-amber-100/50">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-amber-500 p-3">
              <TrendingUp className="h-5 w-5 text-white" />
            </div>
            <div>
              <p className="text-xs text-gray-600 font-medium">Inventory Value</p>
              <p className="text-2xl font-bold text-gray-900">
                ₹{(statsData.totalInventoryValue || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}
              </p>
            </div>
          </div>
        </Card>
      </div>

      {/* Two Column Layout */}
      <div className="grid gap-6 lg:grid-cols-3 animate-fadeInUp" style={{ animationDelay: '250ms' }}>
        {/* Pending Orders Queue - 2/3 width */}
        <div className="lg:col-span-2">
          <Card className="overflow-hidden border-0 bg-gradient-to-br from-blue-50 to-blue-100/50 shadow-lg">
            <div className="border-b border-blue-200/50 bg-gradient-to-r from-brand.blue/20 to-brand.blueLight/20 p-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-lg bg-gradient-to-br from-brand.blue to-brand.blueLight shadow-lg">
                    <Package className="h-5 w-5 text-white" />
                  </div>
                  <div>
                    <h2 className="font-bold text-gray-900">📋 Pending Orders Queue</h2>
                    <p className="text-xs font-medium text-gray-600 mt-0.5">
                      {pendingList.length} orders awaiting review
                    </p>
                  </div>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => navigate('/pharmacist/orders/pending')}
                  icon={ArrowRight}
                  className="hover:bg-blue-100"
                >
                  View All
                </Button>
              </div>
            </div>
            <div className="divide-y divide-blue-100/50 max-h-[600px] overflow-y-auto">
              {pendingList.length === 0 ? (
                <div className="p-12 text-center">
                  <div className="flex h-16 w-16 items-center justify-center rounded-full bg-blue-100 mx-auto">
                    <CheckCircle className="h-8 w-8 text-blue-500" />
                  </div>
                  <p className="mt-3 text-sm font-medium text-gray-700">
                    No pending orders at the moment
                  </p>
                </div>
              ) : (
                pendingList.map((order, idx) => {
                  const riskLevel = order.safetyReport?.overallRisk?.level || 'low';
                  const riskConfig = riskBadgeMap[riskLevel] || riskBadgeMap.low;
                  const aiRecommendation = order.safetyReport?.overallRisk?.aiRecommendation;

                  return (
                    <div 
                      key={order._id} 
                      className="p-4 bg-white/50 hover:bg-white/80 transition-all"
                      style={{ animationDelay: `${idx * 30}ms` }}
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="font-bold text-gray-900">
                              Order #{order._id.slice(-8)}
                            </h3>
                            <Badge className={`${riskConfig.badge} border font-bold`}>
                              {riskConfig.icon} {riskConfig.label}
                            </Badge>
                          </div>
                          <p className="mt-1 text-sm font-medium text-gray-700">
                            👤 Patient: {order.userId?.name || 'N/A'}
                          </p>
                          <p className="text-xs text-gray-600">
                            📦 {order.items?.length || 0} item(s) • ⏰ {formatTime(order.createdAt)}
                          </p>
                          {aiRecommendation && (
                            <div className="mt-2 rounded-lg bg-gradient-to-r from-blue-100/50 to-blue-50 border border-blue-200/50 px-3 py-2">
                              <p className="text-xs font-medium text-blue-900">
                                💡 AI Insight: {aiRecommendation}
                              </p>
                            </div>
                          )}
                        </div>
                        <Button
                          className="bg-gradient-to-r from-blue-100 to-blue-200 hover:from-blue-200 hover:to-blue-300 text-gray-900 font-bold shadow-md border border-blue-200 whitespace-nowrap"
                          size="sm"
                          onClick={() => navigate(`/pharmacist/orders/pending?orderId=${order._id}`)}
                        >
                          Review →
                        </Button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </Card>
        </div>

        {/* Right Column - 1/3 width */}
        <div className="space-y-6">
          {/* Today's Activity */}
          <Card className="overflow-hidden border-0 bg-gradient-to-br from-purple-50 to-purple-100/50 shadow-lg">
            <div className="border-b border-purple-200/50 bg-gradient-to-r from-purple-200/30 to-pink-200/30 p-5">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-lg bg-gradient-to-br from-purple-500 to-pink-600 shadow-lg">
                  <Clock className="h-5 w-5 text-white" />
                </div>
                <h2 className="font-bold text-gray-900">⏱️ Today's Activity</h2>
              </div>
            </div>
            <div className="p-4">
              {activityList.length === 0 ? (
                <p className="text-center text-sm text-gray-600 py-6">
                  No activity yet
                </p>
              ) : (
                <div className="space-y-3">
                  {activityList.slice(0, 5).map((item, idx) => (
                    <div key={idx} className="flex items-start gap-3 p-2.5 rounded-lg bg-white/60 hover:bg-white/80 transition-colors">
                      <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-purple-200 to-pink-200">
                        <Clock className="h-4 w-4 text-purple-700 font-bold" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-900">{item.action}</p>
                        <p className="text-xs text-gray-600 mt-0.5">{formatTime(item.timestamp)}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Card>

          {/* Low Stock Alerts */}
          <Card className="overflow-hidden border-0 bg-gradient-to-br from-red-50 to-red-100/50 shadow-lg">
            <div className="border-b border-red-200/50 bg-gradient-to-r from-red-200/30 to-orange-200/30 p-5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-lg bg-gradient-to-br from-red-500 to-orange-600 shadow-lg">
                    <AlertTriangle className="h-5 w-5 text-white" />
                  </div>
                  <h2 className="font-bold text-gray-900">⚠️ Low Stock Alerts</h2>
                </div>
                {lowStockList.length > 0 && (
                  <Badge className="bg-red-100 text-red-700 border border-red-200 font-bold">
                    {lowStockList.length}
                  </Badge>
                )}
              </div>
            </div>
            <div className="p-4">
              {lowStockList.length === 0 ? (
                <div className="py-6">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-green-100 mx-auto">
                    <CheckCircle className="h-6 w-6 text-green-600" />
                  </div>
                  <p className="text-center text-sm font-medium text-gray-700 mt-2">
                    All medicines in stock
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {lowStockList.map((item, idx) => (
                    <div key={item._id} className="flex items-center justify-between p-2.5 rounded-lg bg-white/60 hover:bg-white/80 transition-colors">
                      <div className="flex items-center gap-2 flex-1 min-w-0">
                        <div className="p-1.5 rounded bg-red-100 flex-shrink-0">
                          <Pill className="h-4 w-4 text-red-600" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-gray-900 truncate">
                            {item.name || item.medicine?.name || item.medicineName}
                          </p>
                          <p className="text-xs text-gray-600">
                            📊 Stock: {item.stockQuantity ?? item.currentStock ?? 0} units
                          </p>
                        </div>
                      </div>
                      <Badge className="bg-red-100 text-red-700 border border-red-200 font-bold whitespace-nowrap ml-2">
                        {item.stockQuantity === 0 ? 'Out of Stock' : 'Low'}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
              {lowStockList.length > 0 && (
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-3 w-full border-red-300 text-red-600 hover:bg-red-50 font-bold"
                  onClick={() => navigate('/pharmacist/low-stock')}
                >
                  View All Alerts →
                </Button>
              )}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

