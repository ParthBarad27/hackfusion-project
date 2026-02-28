import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Users, ShoppingCart, DollarSign, AlertCircle, Package, Activity, TrendingUp, Clock, BarChart3, Database, Server, Eye, ArrowRight } from 'lucide-react';
import { adminService } from '../../services/admin.service';
import { healthService } from '../../services/health.service';
import { medicineService } from '../../services/medicine.service';
import { Card } from '../../components/ui/Card';
import { Spinner } from '../../components/ui/Spinner';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { formatCurrency, formatDate } from '../../utils/format';


export default function AdminDashboard() {
  const navigate = useNavigate();
  
  const { data: analytics, isLoading: analyticsLoading, error: analyticsError } = useQuery({
    queryKey: ['admin-analytics'],
    queryFn: () => adminService.getAnalytics(),
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  const { data: health, isLoading: healthLoading } = useQuery({
    queryKey: ['system-health'],
    queryFn: () => healthService.getHealth(),
    refetchInterval: 30 * 1000, // 30 seconds
  });

  // Fetch recent users
  const { data: recentUsersData } = useQuery({
    queryKey: ['admin-recent-users'],
    queryFn: () => adminService.getUsers({ page: 1, limit: 10, sort: '-createdAt' }),
  });

  // Fetch recent orders
  const { data: recentOrdersData } = useQuery({
    queryKey: ['admin-recent-orders'],
    queryFn: () => adminService.getOrders({ page: 1, limit: 10, sort: '-createdAt' }),
  });

  // Fetch low stock medicines
  const { data: lowStockData } = useQuery({
    queryKey: ['admin-low-stock'],
    queryFn: () => medicineService.list({ page: 1, limit: 10, lowStock: true }),
  });

  const stats = analytics?.data?.data || analytics?.data || analytics || {};
  const healthData = health?.data?.data || health?.data || health || {};
  const recentUsers = recentUsersData?.data?.data?.users || recentUsersData?.data?.users || [];
  const recentOrders = recentOrdersData?.data?.data?.orders || recentOrdersData?.data?.orders || [];
  const lowStockMedicines = lowStockData?.medicines || lowStockData?.data?.medicines || [];

  if (analyticsLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Spinner size="lg" color="blue" />
      </div>
    );
  }

  const kpiCards = [
    { 
      title: 'Total Users', 
      value: stats.totalUsers || 0, 
      icon: Users, 
      gradient: 'from-blue-500 to-blue-600',
      bgGradient: 'from-blue-50 to-blue-100/50',
      trend: '+2.5%'
    },
    { 
      title: 'Total Orders', 
      value: stats.totalOrders || 0, 
      icon: ShoppingCart, 
      gradient: 'from-brand.green to-brand.greenDark',
      bgGradient: 'from-green-50 to-green-100/50',
      trend: '+5.2%'
    },
    { 
      title: 'Revenue Today', 
      value: formatCurrency(stats.revenueToday || 0), 
      icon: DollarSign, 
      gradient: 'from-emerald-500 to-emerald-600',
      bgGradient: 'from-emerald-50 to-emerald-100/50',
      trend: '+8.1%'
    },
    { 
      title: 'Pending Reviews', 
      value: stats.pendingReviews || 0, 
      icon: AlertCircle, 
      gradient: 'from-amber-500 to-amber-600',
      bgGradient: 'from-amber-50 to-amber-100/50',
      highlight: true
    },
    { 
      title: 'Low Stock Items', 
      value: stats.lowStockCount || 0, 
      icon: Package, 
      gradient: 'from-red-500 to-red-600',
      bgGradient: 'from-red-50 to-red-100/50',
      highlight: true
    },
    { 
      title: 'System Activity', 
      value: stats.aiTraces || 0, 
      icon: Activity, 
      gradient: 'from-purple-500 to-purple-600',
      bgGradient: 'from-purple-50 to-purple-100/50',
      trend: '+12.3%'
    },
  ];

  return (
    <div className="relative min-h-screen space-y-6 bg-gradient-to-br from-brand.white via-brand.blue/5 to-brand.green/5 p-6">


      {/* Enhanced Header */}
      <div className="flex items-center justify-between animate-fadeInUp">
        <div>
          <h1 className="font-bold text-4xl text-brand.blue border-b-4 border-brand.green pb-3">
            📊 Admin Dashboard
          </h1>
          <p className="mt-2 text-sm font-medium text-gray-600">
            Real-time pharmacy management overview
          </p>
        </div>
        <Button 
          className="bg-gradient-to-r from-brand.blue to-brand.blueLight hover:from-brand.blueLight hover:to-brand.blue text-white font-bold shadow-lg transform hover:scale-105"
          size="sm"
          icon={Clock}
          onClick={() => window.location.reload()}
        >
          Refresh
        </Button>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6 animate-fadeInUp" style={{ animationDelay: '100ms' }}>
        {kpiCards.map((kpi, idx) => {
          const Icon = kpi.icon;
          
          return (
            <div
              key={kpi.title}
              className="animate-fadeInUp"
              style={{ animationDelay: `${150 + idx * 50}ms` }}
            >
              <Card 
                className={`overflow-hidden border-0 h-full bg-gradient-to-br ${kpi.bgGradient} shadow-lg hover:shadow-xl transition-all ${kpi.highlight ? 'ring-2 ring-red-400/50' : ''}`}
              >
                <div className={`border-b border-white/50 bg-gradient-to-r ${kpi.gradient} bg-opacity-10 p-4`}>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-gray-700 uppercase tracking-wider">
                      {kpi.title}
                    </span>
                    <div className={`rounded-lg p-2.5 bg-gradient-to-br ${kpi.gradient} shadow-md`}>
                      <Icon className="h-5 w-5 text-white" />
                    </div>
                  </div>
                </div>
                <div className="p-4 space-y-1">
                  <p className="text-2xl font-bold text-gray-900">{kpi.value}</p>
                  {kpi.trend && (
                    <p className="text-xs font-bold text-green-600 flex items-center gap-1.5">
                      <TrendingUp className="h-3.5 w-3.5" />
                      {kpi.trend} from last week
                    </p>
                  )}
                </div>
              </Card>
            </div>
          );
        })}
      </div>

      {/* Main Content Grid */}
      <div className="grid gap-6 lg:grid-cols-3 animate-fadeInUp" style={{ animationDelay: '250ms' }}>
        {/* Revenue Overview - 2 columns */}
        <Card className="lg:col-span-2 overflow-hidden border-0 bg-gradient-to-br from-blue-50 to-blue-100/50 shadow-lg">
          <div className="border-b border-blue-200/50 bg-gradient-to-r from-brand.blue/20 to-brand.blueLight/20 p-6">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-lg bg-gradient-to-br from-brand.blue to-brand.blueLight shadow-lg">
                <BarChart3 className="h-6 w-6 text-white" />
              </div>
              <div>
                <h3 className="font-bold text-gray-900">💰 Revenue Overview</h3>
                <p className="text-xs font-medium text-gray-600 mt-0.5">Last 7 days performance</p>
              </div>
            </div>
          </div>

          <div className="p-6 space-y-5">
            <div className="rounded-lg bg-gradient-to-br from-brand.blue/10 to-brand.blueLight/5 backdrop-blur p-4 border border-brand.blue/20">
              <div className="flex items-center justify-between mb-3">
                <span className="text-sm font-bold text-gray-700">Daily Average Revenue</span>
                <span className="text-lg font-bold bg-gradient-to-r from-brand.blue to-brand.blueLight bg-clip-text text-transparent">
                  {formatCurrency((stats.revenueToday || 0) * 7)}
                </span>
              </div>
              <div className="h-2.5 bg-white/60 rounded-full overflow-hidden border border-blue-100">
                <div 
                  className="h-full bg-gradient-to-r from-blue-500 to-blue-600 shadow-lg transition-all"
                  style={{ width: '75%' }}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 border-t border-blue-100/50 pt-4">
              <div className="rounded-lg bg-gradient-to-br from-brand.green/10 to-brand.blue/5 backdrop-blur p-3 hover:shadow-md transition-shadow border border-brand.green/20">
                <p className="text-xs font-bold text-gray-600 uppercase">Total Revenue</p>
                <p className="text-xl font-bold text-gray-900 mt-2">
                  {formatCurrency(stats.totalRevenue || 0)}
                </p>
              </div>
              <div className="rounded-lg bg-gradient-to-br from-brand.blue/10 to-brand.blueLight/5 backdrop-blur p-3 hover:shadow-md transition-shadow border border-brand.blue/20">
                <p className="text-xs font-bold text-gray-600 uppercase">Orders Done</p>
                <p className="text-xl font-bold text-gray-900 mt-2">
                  {stats.deliveredOrders || 0}
                </p>
              </div>
              <div className="rounded-lg bg-gradient-to-br from-brand.blueLight/10 to-brand.green/5 backdrop-blur p-3 hover:shadow-md transition-shadow border border-brand.blueLight/20">
                <p className="text-xs font-bold text-gray-600 uppercase">Avg Order</p>
                <p className="text-xl font-bold text-gray-900 mt-2">
                  {formatCurrency((stats.totalRevenue || 0) / (stats.deliveredOrders || 1))}
                </p>
              </div>
            </div>
          </div>
        </Card>

        {/* System Health - 1 column */}
        <Card className="overflow-hidden border-0 bg-gradient-to-br from-green-50 to-green-100/50 shadow-lg">
          <div className="border-b border-green-200/50 bg-gradient-to-r from-brand.green/20 to-brand.greenDark/20 p-6">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-lg bg-gradient-to-br from-brand.green to-brand.greenDark shadow-lg">
                <Server className="h-6 w-6 text-white" />
              </div>
              <div>
                <h3 className="font-bold text-gray-900">🔧 System Health</h3>
                <p className="text-xs font-medium text-gray-600 mt-0.5">Live status</p>
              </div>
            </div>
          </div>

          <div className="p-6 space-y-3">
            {[
              { label: 'Database', status: healthData?.services?.database?.status === 'healthy', icon: Database },
              { label: 'API Server', status: healthData?.status === 'healthy', icon: Server },
              { label: 'Cache System', status: healthData?.services?.redis?.status === 'healthy', icon: Activity },
              { label: 'External APIs', status: healthData?.services?.externalAPIs?.razorpay === 'configured', icon: Package },
            ].map((service, idx) => {
              const StatusIcon = service.icon;
              return (
                <div key={idx} className="rounded-lg bg-gradient-to-br from-brand.green/10 to-brand.greenDark/5 backdrop-blur p-3 border border-brand.green/20 hover:shadow-md transition-all">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className={`h-3 w-3 rounded-full ${service.status ? 'bg-green-500 shadow-lg' : 'bg-red-500'} animate-pulse`} />
                      <span className="text-sm font-bold text-gray-700">{service.label}</span>
                    </div>
                    <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                      service.status 
                        ? 'bg-green-100 text-green-700 border border-green-200' 
                        : 'bg-red-100 text-red-700 border border-red-200'
                    }`}>
                      {service.status ? '✓ Online' : '✕ Offline'}
                    </span>
                  </div>
                </div>
              );
            })}

            <div className="border-t border-green-100/50 pt-3 mt-3">
              <p className="text-xs font-medium text-gray-600">
                {healthLoading ? '🔄 Checking status...' : '✓ Last checked: Just now'}
              </p>
            </div>
          </div>
        </Card>
      </div>

      {/* Quick Actions */}
      <Card className="overflow-hidden border-0 bg-gradient-to-br from-purple-50 to-purple-100/50 shadow-lg animate-fadeInUp" style={{ animationDelay: '350ms' }}>
        <div className="border-b border-purple-200/50 bg-gradient-to-r from-purple-200/30 to-pink-200/30 p-6">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-lg bg-gradient-to-br from-purple-500 to-pink-600 shadow-lg">
              <BarChart3 className="h-6 w-6 text-white" />
            </div>
            <h3 className="font-bold text-gray-900 text-lg">⚡ Quick Actions</h3>
          </div>
        </div>

        <div className="p-6">
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            {[
              { label: '👥 Manage Users', href: '/admin/users' },
              { label: '💊 Pharmacists', href: '/admin/pharmacists' },
              { label: '📦 Medicines', href: '/admin/medicines' },
              { label: '🛒 View Orders', href: '/admin/orders' },
              { label: '🗃️ Full Database', href: '/admin/data' },
            ].map((action, idx) => (
              <Button
                key={idx}
                onClick={() => navigate(action.href)}
                className="border-2 border-gray-300 bg-white/80 text-gray-700 font-bold hover:border-brand.green hover:bg-brand.green/10 transition-all transform hover:scale-105"
                size="sm"
              >
                {action.label}
              </Button>
            ))}
          </div>
        </div>
      </Card>

      {/* Recent Users Section */}
      <Card className="overflow-hidden border-0 bg-gradient-to-br from-blue-50 to-blue-100/50 shadow-lg animate-fadeInUp" style={{ animationDelay: '400ms' }}>
        <div className="border-b border-blue-200/50 bg-gradient-to-r from-brand.blue/20 to-brand.blueLight/20 p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-lg bg-gradient-to-br from-brand.blue to-brand.blueLight shadow-lg">
                <Users className="h-5 w-5 text-white" />
              </div>
              <div>
                <h2 className="font-bold text-gray-900">👥 Recent Users</h2>
                <p className="text-xs font-medium text-gray-600 mt-0.5">Latest registrations</p>
              </div>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate('/admin/data')}
              icon={ArrowRight}
              className="hover:bg-blue-100"
            >
              View All
            </Button>
          </div>
        </div>
        <div className="overflow-x-auto">
          {recentUsers.length === 0 ? (
            <div className="p-12 text-center">
              <Users className="h-12 w-12 text-gray-400 mx-auto mb-3" />
              <p className="text-sm font-medium text-gray-500">No users found</p>
            </div>
          ) : (
            <table className="w-full">
              <thead className="bg-blue-100/50 border-b border-blue-200/50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-bold text-gray-700 uppercase">Name</th>
                  <th className="px-4 py-3 text-left text-xs font-bold text-gray-700 uppercase">Email</th>
                  <th className="px-4 py-3 text-left text-xs font-bold text-gray-700 uppercase">Role</th>
                  <th className="px-4 py-3 text-left text-xs font-bold text-gray-700 uppercase">Joined</th>
                  <th className="px-4 py-3 text-left text-xs font-bold text-gray-700 uppercase">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-blue-100/50">
                {recentUsers.slice(0, 10).map((user) => (
                  <tr key={user._id} className="hover:bg-blue-50/50 transition-colors">
                    <td className="px-4 py-3 text-sm font-medium text-gray-900">{user.name}</td>
                    <td className="px-4 py-3 text-sm text-gray-600">{user.email}</td>
                    <td className="px-4 py-3">
                      <Badge className={`text-xs font-bold ${
                        user.role === 'admin' ? 'bg-purple-100 text-purple-700 border-purple-200' :
                        user.role === 'pharmacist' ? 'bg-blue-100 text-blue-700 border-blue-200' :
                        'bg-green-100 text-green-700 border-green-200'
                      } border`}>
                        {user.role}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-600">{formatDate(user.createdAt)}</td>
                    <td className="px-4 py-3">
                      <Badge className={`text-xs font-bold ${
                        user.isActive ? 'bg-green-100 text-green-700 border-green-200' : 'bg-red-100 text-red-700 border-red-200'
                      } border`}>
                        {user.isActive ? '✓ Active' : '✕ Inactive'}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </Card>

      {/* Recent Orders Section */}
      <Card className="overflow-hidden border-0 bg-gradient-to-br from-green-50 to-green-100/50 shadow-lg animate-fadeInUp" style={{ animationDelay: '450ms' }}>
        <div className="border-b border-green-200/50 bg-gradient-to-r from-brand.green/20 to-brand.greenDark/20 p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-lg bg-gradient-to-br from-brand.green to-brand.greenDark shadow-lg">
                <ShoppingCart className="h-5 w-5 text-white" />
              </div>
              <div>
                <h2 className="font-bold text-gray-900">🛒 Recent Orders</h2>
                <p className="text-xs font-medium text-gray-600 mt-0.5">Latest transactions</p>
              </div>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate('/admin/data')}
              icon={ArrowRight}
              className="hover:bg-green-100"
            >
              View All
            </Button>
          </div>
        </div>
        <div className="overflow-x-auto">
          {recentOrders.length === 0 ? (
            <div className="p-12 text-center">
              <ShoppingCart className="h-12 w-12 text-gray-400 mx-auto mb-3" />
              <p className="text-sm font-medium text-gray-500">No orders found</p>
            </div>
          ) : (
            <table className="w-full">
              <thead className="bg-green-100/50 border-b border-green-200/50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-bold text-gray-700 uppercase">Order ID</th>
                  <th className="px-4 py-3 text-left text-xs font-bold text-gray-700 uppercase">Customer</th>
                  <th className="px-4 py-3 text-left text-xs font-bold text-gray-700 uppercase">Total</th>
                  <th className="px-4 py-3 text-left text-xs font-bold text-gray-700 uppercase">Status</th>
                  <th className="px-4 py-3 text-left text-xs font-bold text-gray-700 uppercase">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-green-100/50">
                {recentOrders.slice(0, 10).map((order) => (
                  <tr key={order._id} className="hover:bg-green-50/50 transition-colors">
                    <td className="px-4 py-3 text-sm font-mono font-medium text-gray-900">#{order._id?.slice(-8)}</td>
                    <td className="px-4 py-3 text-sm text-gray-900">{order.userId?.name || 'N/A'}</td>
                    <td className="px-4 py-3 text-sm font-bold text-gray-900">{formatCurrency(order.total || order.totalAmount || 0)}</td>
                    <td className="px-4 py-3">
                      <Badge className={`text-xs font-bold border ${
                        order.status === 'delivered' ? 'bg-green-100 text-green-700 border-green-200' :
                        order.status === 'pending' || order.status === 'pending_approval' ? 'bg-yellow-100 text-yellow-700 border-yellow-200' :
                        order.status === 'cancelled' || order.status === 'rejected' ? 'bg-red-100 text-red-700 border-red-200' :
                        'bg-blue-100 text-blue-700 border-blue-200'
                      }`}>
                        {order.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-600">{formatDate(order.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </Card>

      {/* Low Stock Medicines Section */}
      <Card className="overflow-hidden border-0 bg-gradient-to-br from-red-50 to-red-100/50 shadow-lg animate-fadeInUp" style={{ animationDelay: '500ms' }}>
        <div className="border-b border-red-200/50 bg-gradient-to-r from-red-200/30 to-orange-200/30 p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-lg bg-gradient-to-br from-red-500 to-orange-600 shadow-lg">
                <AlertCircle className="h-5 w-5 text-white" />
              </div>
              <div>
                <h2 className="font-bold text-gray-900">⚠️ Low Stock Medicines</h2>
                <p className="text-xs font-medium text-gray-600 mt-0.5">Requires attention</p>
              </div>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate('/admin/medicines')}
              icon={ArrowRight}
              className="hover:bg-red-100"
            >
              View All
            </Button>
          </div>
        </div>
        <div className="overflow-x-auto">
          {lowStockMedicines.length === 0 ? (
            <div className="p-12 text-center">
              <Package className="h-12 w-12 text-gray-400 mx-auto mb-3" />
              <p className="text-sm font-medium text-gray-500">All medicines are well stocked</p>
            </div>
          ) : (
            <table className="w-full">
              <thead className="bg-red-100/50 border-b border-red-200/50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-bold text-gray-700 uppercase">Medicine</th>
                  <th className="px-4 py-3 text-left text-xs font-bold text-gray-700 uppercase">Category</th>
                  <th className="px-4 py-3 text-left text-xs font-bold text-gray-700 uppercase">Current Stock</th>
                  <th className="px-4 py-3 text-left text-xs font-bold text-gray-700 uppercase">Reorder Level</th>
                  <th className="px-4 py-3 text-left text-xs font-bold text-gray-700 uppercase">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-red-100/50">
                {lowStockMedicines.slice(0, 10).map((medicine) => (
                  <tr key={medicine._id} className="hover:bg-red-50/50 transition-colors">
                    <td className="px-4 py-3 text-sm font-medium text-gray-900">{medicine.name}</td>
                    <td className="px-4 py-3 text-sm text-gray-600">{medicine.category || 'N/A'}</td>
                    <td className="px-4 py-3">
                      <span className="text-sm font-bold text-red-600">{medicine.stockQuantity || 0}</span>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-600">{medicine.reorderThreshold || 10}</td>
                    <td className="px-4 py-3">
                      <Badge className="bg-red-100 text-red-700 border-red-200 border text-xs font-bold">
                        {(medicine.stockQuantity || 0) === 0 ? '✕ Out of Stock' : '⚠️ Low Stock'}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </Card>
    </div>
  );
}

