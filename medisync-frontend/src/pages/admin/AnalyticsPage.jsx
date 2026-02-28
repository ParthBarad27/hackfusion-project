import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { LineChart, Line, PieChart, Pie, BarChart, Bar, Cell, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { Download, TrendingUp, ShoppingCart, DollarSign, Users } from 'lucide-react';
import { adminService } from '../../services/admin.service';
import { formatCurrency, formatDate } from '../../utils/format';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';

export default function AnalyticsPage() {
  const [dateRange, setDateRange] = useState('30d');

  const { data: analytics, isLoading } = useQuery({
    queryKey: ['admin-analytics', dateRange],
    queryFn: () => adminService.getAnalytics({ range: dateRange }),
  });

  const { data: orderAnalytics } = useQuery({
    queryKey: ['admin-order-analytics', dateRange],
    queryFn: () => adminService.getOrderAnalytics({ range: dateRange }),
  });

  const handleExportSales = async () => {
    const blob = await adminService.exportSales({ range: dateRange });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sales-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
  };

  const handleExportInventory = async () => {
    const blob = await adminService.exportInventory();
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `inventory-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
  };

  const kpis = [
    { label: 'Total Orders', value: analytics?.totalOrders || 0, icon: ShoppingCart, color: 'text-blue-600', bg: 'bg-blue-50' },
    { label: 'Total Revenue', value: formatCurrency(analytics?.totalRevenue || 0), icon: DollarSign, color: 'text-green-600', bg: 'bg-green-50' },
    { label: 'Avg Order Value', value: formatCurrency(analytics?.avgOrderValue || 0), icon: TrendingUp, color: 'text-brand-green', bg: 'bg-brand-green/10' },
    { label: 'Total Customers', value: analytics?.totalCustomers || 0, icon: Users, color: 'text-purple-600', bg: 'bg-purple-50' },
  ];

  const statusColors = {
    pending: '#f59e0b',
    approved: '#10b981',
    preparing: '#3b82f6',
    dispatched: '#8b5cf6',
    delivered: '#22c55e',
    cancelled: '#ef4444',
    rejected: '#dc2626',
  };

  if (isLoading) {
    return <div className="p-4">Loading...</div>;
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-brand.blue border-b-2 border-brand.green pb-2">Analytics</h1>
        <div className="flex items-center gap-3">
          <div className="flex gap-2">
            {['7d', '30d', '90d'].map((range) => (
              <button
                key={range}
                onClick={() => setDateRange(range)}
                className={`px-3 py-1.5 text-sm rounded-md transition-colors ${
                  dateRange === range
                    ? 'bg-brand-blue text-black'
                    : 'bg-white text-gray-700 border hover:bg-gray-50'
                }`}
              >
                {range}
              </button>
            ))}
          </div>
          <Button onClick={handleExportSales} variant="outline" size="sm">
            <Download className="w-4 h-4" />
            Export Sales
          </Button>
          <Button onClick={handleExportInventory} variant="outline" size="sm">
            <Download className="w-4 h-4" />
            Export Inventory
          </Button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((kpi) => (
          <Card key={kpi.label} className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">{kpi.label}</p>
                <p className="text-2xl font-bold mt-1">{kpi.value}</p>
              </div>
              <div className={`p-3 rounded-xl ${kpi.bg}`}>
                <kpi.icon className={`w-6 h-6 ${kpi.color}`} />
              </div>
            </div>
          </Card>
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Orders Trend */}
        <Card className="p-6">
          <h3 className="text-lg font-semibold mb-4">Orders Trend</h3>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={orderAnalytics?.ordersTrend || []}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="date" />
              <YAxis />
              <Tooltip />
              <Legend />
              <Line type="monotone" dataKey="count" stroke="#117cec" strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        </Card>

        {/* Orders by Status */}
        <Card className="p-6">
          <h3 className="text-lg font-semibold mb-4">Orders by Status</h3>
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie
                data={orderAnalytics?.ordersByStatus || []}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                outerRadius={100}
                label
              >
                {(orderAnalytics?.ordersByStatus || []).map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={statusColors[entry.name] || '#gray'} />
                ))}
              </Pie>
              <Tooltip />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </Card>
      </div>

      {/* Revenue by Category */}
      <Card className="p-6">
        <h3 className="text-lg font-semibold mb-4">Revenue by Category</h3>
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={orderAnalytics?.revenueByCategory || []}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="category" />
            <YAxis />
            <Tooltip />
            <Legend />
            <Bar dataKey="revenue" fill="#76da65" />
          </BarChart>
        </ResponsiveContainer>
      </Card>

      {/* AI Agent Analytics */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="p-6">
          <h3 className="text-lg font-semibold mb-4">Auto-Approval Rate</h3>
          <div className="text-center">
            <div className="text-4xl font-bold text-brand-green">
              {analytics?.aiStats?.autoApprovalRate || 0}%
            </div>
            <p className="text-sm text-gray-600 mt-2">AI auto-approved</p>
          </div>
        </Card>

        <Card className="p-6">
          <h3 className="text-lg font-semibold mb-4">Pharmacist Review Rate</h3>
          <div className="text-center">
            <div className="text-4xl font-bold text-blue-600">
              {analytics?.aiStats?.pharmacistReviewRate || 0}%
            </div>
            <p className="text-sm text-gray-600 mt-2">Required manual review</p>
          </div>
        </Card>

        <Card className="p-6">
          <h3 className="text-lg font-semibold mb-4">AI Override Count</h3>
          <div className="text-center">
            <div className="text-4xl font-bold text-orange-600">
              {analytics?.aiStats?.overrideCount || 0}
            </div>
            <p className="text-sm text-gray-600 mt-2">Decisions overridden</p>
          </div>
        </Card>
      </div>

      {/* Top Medicines */}
      <Card className="p-6">
        <h3 className="text-lg font-semibold mb-4">Top 10 Medicines by Revenue</h3>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b">
                <th className="text-left py-3 px-4 font-medium text-gray-700">Medicine</th>
                <th className="text-left py-3 px-4 font-medium text-gray-700">Category</th>
                <th className="text-right py-3 px-4 font-medium text-gray-700">Units Sold</th>
                <th className="text-right py-3 px-4 font-medium text-gray-700">Revenue</th>
              </tr>
            </thead>
            <tbody>
              {(analytics?.topMedicines || []).map((medicine, idx) => (
                <tr key={idx} className="border-b hover:bg-gray-50">
                  <td className="py-3 px-4">{medicine.name}</td>
                  <td className="py-3 px-4 text-gray-600">{medicine.category}</td>
                  <td className="text-right py-3 px-4">{medicine.unitsSold}</td>
                  <td className="text-right py-3 px-4 font-semibold">{formatCurrency(medicine.revenue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}


