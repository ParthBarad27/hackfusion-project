import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, Eye, X } from 'lucide-react';
import { adminService } from '../../services/admin.service';
import { formatCurrency, formatDate, getStatusBadge } from '../../utils/format';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';

export default function AdminOrdersPage() {
  const [filters, setFilters] = useState({ search: '', status: '', startDate: '', endDate: '' });
  const [selectedOrder, setSelectedOrder] = useState(null);

  const { data: orders, isLoading } = useQuery({
    queryKey: ['admin-all-orders', filters],
    queryFn: () => adminService.getOrderAnalytics(filters),
  });

  const handleExport = async () => {
    const blob = await adminService.exportSales(filters);
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `orders-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
  };

  const ordersList = Array.isArray(orders?.orders)
    ? orders.orders
    : Array.isArray(orders?.data?.orders)
      ? orders.data.orders
      : Array.isArray(orders)
        ? orders
        : [];

  if (isLoading) {
    return <div className="p-4">Loading...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-brand.blue border-b-2 border-brand.green pb-2">System Orders</h1>
        <Button onClick={handleExport} variant="outline">
          <Download className="w-4 h-4" />
          Export CSV
        </Button>
      </div>

      {/* Filters */}
      <Card className="p-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Input
            placeholder="Search by order ID or customer"
            value={filters.search}
            onChange={(e) => setFilters({ ...filters, search: e.target.value })}
          />
          <select
            value={filters.status}
            onChange={(e) => setFilters({ ...filters, status: e.target.value })}
            className="px-3 py-2 border rounded-md"
          >
            <option value="">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="preparing">Preparing</option>
            <option value="dispatched">Dispatched</option>
            <option value="delivered">Delivered</option>
            <option value="cancelled">Cancelled</option>
          </select>
          <Input
            type="date"
            value={filters.startDate}
            onChange={(e) => setFilters({ ...filters, startDate: e.target.value })}
            placeholder="Start Date"
          />
          <Input
            type="date"
            value={filters.endDate}
            onChange={(e) => setFilters({ ...filters, endDate: e.target.value })}
            placeholder="End Date"
          />
        </div>
      </Card>

      {/* Orders Table */}
      <Card className="p-6">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b">
                <th className="text-left py-3 px-4 font-medium text-gray-700">Order ID</th>
                <th className="text-left py-3 px-4 font-medium text-gray-700">Customer</th>
                <th className="text-left py-3 px-4 font-medium text-gray-700">Status</th>
                <th className="text-left py-3 px-4 font-medium text-gray-700">Safety Decision</th>
                <th className="text-right py-3 px-4 font-medium text-gray-700">Total</th>
                <th className="text-left py-3 px-4 font-medium text-gray-700">Pharmacist</th>
                <th className="text-left py-3 px-4 font-medium text-gray-700">Date</th>
                <th className="text-right py-3 px-4 font-medium text-gray-700">Actions</th>
              </tr>
            </thead>
            <tbody>
              {ordersList.map((order) => (
                <tr
                  key={order._id}
                  className="border-b hover:bg-gray-50 cursor-pointer"
                  onClick={() => setSelectedOrder(order)}
                >
                  <td className="py-3 px-4 font-mono text-sm">{order.orderId}</td>
                  <td className="py-3 px-4">
                    <div>
                      <div className="font-medium">{order.customerName}</div>
                      <div className="text-xs text-gray-500">{order.customerEmail}</div>
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <Badge variant={getStatusBadge(order.status).variant}>
                      {order.status}
                    </Badge>
                  </td>
                  <td className="py-3 px-4">
                    {order.safetyDecision && (
                      <Badge
                        variant={
                          order.safetyDecision === 'approved'
                            ? 'success'
                            : order.safetyDecision === 'rejected'
                            ? 'danger'
                            : 'warning'
                        }
                      >
                        {order.safetyDecision}
                      </Badge>
                    )}
                  </td>
                  <td className="text-right py-3 px-4 font-semibold">
                    {formatCurrency(order.totalAmount)}
                  </td>
                  <td className="py-3 px-4 text-sm text-gray-600">
                    {order.pharmacistName || '-'}
                  </td>
                  <td className="py-3 px-4 text-sm text-gray-600">
                    {formatDate(order.createdAt)}
                  </td>
                  <td className="text-right py-3 px-4">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedOrder(order);
                      }}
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

      {/* Order Detail Modal */}
      {selectedOrder && (
        <Modal isOpen={true} onClose={() => setSelectedOrder(null)} title="Order Details">
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-gray-600">Order ID</p>
                <p className="font-mono font-semibold">{selectedOrder.orderId}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Status</p>
                <Badge variant={getStatusBadge(selectedOrder.status).variant}>
                  {selectedOrder.status}
                </Badge>
              </div>
              <div>
                <p className="text-sm text-gray-600">Customer</p>
                <p className="font-medium">{selectedOrder.customerName}</p>
                <p className="text-xs text-gray-500">{selectedOrder.customerEmail}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Total Amount</p>
                <p className="font-semibold text-lg">{formatCurrency(selectedOrder.totalAmount)}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Safety Decision</p>
                {selectedOrder.safetyDecision ? (
                  <Badge variant={getStatusBadge(selectedOrder.safetyDecision).variant}>
                    {selectedOrder.safetyDecision}
                  </Badge>
                ) : (
                  <span className="text-gray-400">N/A</span>
                )}
              </div>
              <div>
                <p className="text-sm text-gray-600">Pharmacist</p>
                <p className="font-medium">{selectedOrder.pharmacistName || 'Not assigned'}</p>
              </div>
              <div className="col-span-2">
                <p className="text-sm text-gray-600 mb-2">Medicines</p>
                <div className="space-y-2">
                  {(selectedOrder.medicines || []).map((med, idx) => (
                    <div key={idx} className="flex justify-between p-2 bg-gray-50 rounded">
                      <span>{med.name} x {med.quantity}</span>
                      <span className="font-semibold">{formatCurrency(med.price * med.quantity)}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

