import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Package,
  Search,
  Filter,
  Edit,
  Clock,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
} from 'lucide-react';
import { inventoryService } from '../../services/inventory.service';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { Spinner } from '../../components/ui/Spinner';
import { Table } from '../../components/ui/Table';
import { EmptyState } from '../../components/ui/EmptyState';
import { formatCurrency, getMedicineIcon } from '../../utils/format';
import toast from 'react-hot-toast';
import { useForm } from 'react-hook-form';

const adjustmentReasons = [
  'Received Delivery',
  'Manual Count',
  'Damaged',
  'Returned',
  'Expired',
  'Other',
];

export default function InventoryPage() {
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [adjustModalOpen, setAdjustModalOpen] = useState(false);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [selectedMedicine, setSelectedMedicine] = useState(null);
  const [adjustmentType, setAdjustmentType] = useState('add');

  const { register, handleSubmit, watch, reset, setValue } = useForm({
    defaultValues: {
      adjustmentType: 'add',
      quantity: '',
      reason: '',
      notes: '',
    },
  });

  // Fetch inventory
  const { data: inventory, isLoading } = useQuery({
    queryKey: ['inventory', searchQuery, categoryFilter, statusFilter],
    queryFn: () =>
      inventoryService.getInventory({
        search: searchQuery || undefined,
        category: categoryFilter !== 'all' ? categoryFilter : undefined,
        status: statusFilter !== 'all' ? statusFilter : undefined,
        limit: 100,
      }),
    refetchInterval: 3000,
    refetchIntervalInBackground: true,
    refetchOnMount: true,
    refetchOnWindowFocus: true,
    staleTime: 0,
  });

  // Fetch history for selected medicine
  const { data: history } = useQuery({
    queryKey: ['inventory-history', selectedMedicine?._id],
    queryFn: () => inventoryService.getHistory(selectedMedicine._id),
    enabled: !!selectedMedicine && historyModalOpen,
  });

  // Adjust stock mutation
  const adjustMutation = useMutation({
    mutationFn: ({ id, data }) => inventoryService.adjustStock(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries(['inventory']);
      queryClient.invalidateQueries(['pharmacist-low-stock-preview']);
      queryClient.invalidateQueries(['pharmacist-stats']);
      toast.success('Stock adjusted successfully');
      setAdjustModalOpen(false);
      setSelectedMedicine(null);
      reset();
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || 'Failed to adjust stock');
    },
  });

  const inventoryList = Array.isArray(inventory?.medicines) ? inventory.medicines : [];

  // Calculate stats
  const stats = {
    total: inventoryList.length,
    inStock: inventoryList.filter(
      (item) => item.stockQuantity > item.minStockLevel
    ).length,
    lowStock: inventoryList.filter(
      (item) =>
        item.stockQuantity > 0 && item.stockQuantity <= item.minStockLevel
    ).length,
    outOfStock: inventoryList.filter((item) => item.stockQuantity === 0).length,
  };

  const handleAdjustClick = (medicine) => {
    setSelectedMedicine(medicine);
    setAdjustModalOpen(true);
  };

  const handleHistoryClick = (medicine) => {
    setSelectedMedicine(medicine);
    setHistoryModalOpen(true);
  };

  const onAdjustSubmit = (data) => {
    if (!selectedMedicine) return;

    const quantity = parseInt(data.quantity);
    let action = 'adjust'; // Default to adjust (set to exact value)
    let finalQuantity = quantity;

    if (data.adjustmentType === 'add') {
      action = 'add';
      finalQuantity = quantity;
    } else if (data.adjustmentType === 'remove') {
      action = 'remove';
      finalQuantity = quantity;
    } else if (data.adjustmentType === 'set') {
      action = 'adjust';
      finalQuantity = quantity; // Set to exact value
    }

    adjustMutation.mutate({
      id: selectedMedicine._id,
      data: {
        quantity: finalQuantity,
        action: action,
        reason: data.reason || 'Manual stock adjustment',
      },
    });
  };

  const getStockStatus = (item) => {
    if (item.stockQuantity === 0) return { label: 'Out of Stock', variant: 'danger' };
    if (item.stockQuantity <= item.minStockLevel)
      return { label: 'Low Stock', variant: 'warning' };
    return { label: 'In Stock', variant: 'success' };
  };

  const getStockBarColor = (item) => {
    if (item.stockQuantity === 0) return 'bg-red-500';
    if (item.stockQuantity <= item.minStockLevel) return 'bg-orange-500';
    return 'bg-green-500';
  };

  const getStockPercentage = (item) => {
    const maxStock = item.maxStockLevel || item.stockQuantity + 100;
    return Math.min((item.stockQuantity / maxStock) * 100, 100);
  };

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  const historyList = Array.isArray(history?.data) ? history.data : Array.isArray(history) ? history : [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="font-['Fraunces'] text-3xl font-bold text-brand.blue border-b-4 border-brand.green pb-4">
          Inventory Management
        </h1>
        <p className="mt-1 text-sm text-gray-600">
          Manage medicine stock levels and adjustments
        </p>
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-blue-50 p-3">
              <Package className="h-6 w-6 text-blue-600" />
            </div>
            <div>
              <p className="text-sm text-gray-600">Total Items</p>
              <p className="text-2xl font-bold text-gray-900">{stats.total}</p>
            </div>
          </div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-green-50 p-3">
              <TrendingUp className="h-6 w-6 text-green-600" />
            </div>
            <div>
              <p className="text-sm text-gray-600">In Stock</p>
              <p className="text-2xl font-bold text-gray-900">{stats.inStock}</p>
            </div>
          </div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-orange-50 p-3">
              <TrendingDown className="h-6 w-6 text-orange-600" />
            </div>
            <div>
              <p className="text-sm text-gray-600">Low Stock</p>
              <p className="text-2xl font-bold text-orange-600">{stats.lowStock}</p>
            </div>
          </div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-red-50 p-3">
              <AlertTriangle className="h-6 w-6 text-red-600" />
            </div>
            <div>
              <p className="text-sm text-gray-600">Out of Stock</p>
              <p className="text-2xl font-bold text-red-600">{stats.outOfStock}</p>
            </div>
          </div>
        </Card>
      </div>

      {/* Filters */}
      <Card className="p-4">
        <div className="flex flex-wrap gap-4">
          <div className="flex-1 min-w-[200px]">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder="Search medicines..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-lg border border-gray-300 py-2 pl-10 pr-4 text-sm focus:border-brand-blue focus:outline-none"
              />
            </div>
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-gray-300 px-4 py-2 text-sm focus:border-brand-blue focus:outline-none"
          >
            <option value="all">All Status</option>
            <option value="in-stock">In Stock</option>
            <option value="low-stock">Low Stock</option>
            <option value="out-of-stock">Out of Stock</option>
          </select>
        </div>
      </Card>

      {/* Inventory Table */}
      {inventoryList.length === 0 ? (
        <EmptyState
          icon={Package}
          title="No inventory items"
          message="No medicines match your filters."
        />
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="border-b border-gray-200 bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600">
                    Medicine
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600">
                    Category
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600">
                    Form
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600">
                    Stock
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600">
                    Stock Bar
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600">
                    Status
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600">
                    Price
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {inventoryList.map((item) => {
                  const { Icon, bgColor, iconColor } = getMedicineIcon(item.form);
                  const status = getStockStatus(item);

                  return (
                    <tr key={item._id} className="hover:bg-gray-50">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${bgColor}`}>
                            <Icon className={`h-5 w-5 ${iconColor}`} />
                          </div>
                          <div>
                            <p className="font-medium text-gray-900">{item.name}</p>
                            <p className="text-xs text-gray-500">{item.genericName || 'N/A'}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600">
                        {item.category || 'N/A'}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600 capitalize">
                        {item.form}
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-sm">
                          <p className="font-semibold text-gray-900">
                            {item.stockQuantity} units
                          </p>
                          <p className="text-xs text-gray-500">
                            Min: {item.minStockLevel || 10}
                          </p>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="w-24">
                          <div className="h-2 overflow-hidden rounded-full bg-gray-200">
                            <div
                              className={`h-full ${getStockBarColor(item)}`}
                              style={{ width: `${getStockPercentage(item)}%` }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={status.variant} size="sm">
                          {status.label}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-sm font-medium text-gray-900">
                        {formatCurrency(item.price)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex gap-2">
                          <button
                            onClick={() => handleAdjustClick(item)}
                            className="rounded-lg p-2 text-gray-600 hover:bg-gray-100"
                          >
                            <Edit className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => handleHistoryClick(item)}
                            className="rounded-lg p-2 text-gray-600 hover:bg-gray-100"
                          >
                            <Clock className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Stock Adjustment Modal */}
      <Modal
        isOpen={adjustModalOpen}
        onClose={() => {
          setAdjustModalOpen(false);
          setSelectedMedicine(null);
          reset();
        }}
        title="Stock Adjustment"
      >
        {selectedMedicine && (
          <form onSubmit={handleSubmit(onAdjustSubmit)} className="space-y-4">
            <div>
              <h3 className="font-semibold text-gray-900">{selectedMedicine.name}</h3>
              <p className="mt-2 text-3xl font-bold text-gray-900">
                Current: {selectedMedicine.stockQuantity} units
              </p>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700">
                Adjustment Type
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { value: 'add', label: '+ Add', icon: TrendingUp },
                  { value: 'remove', label: '- Remove', icon: TrendingDown },
                  { value: 'set', label: '= Set to', icon: Package },
                ].map((type) => {
                  const Icon = type.icon;
                  return (
                    <button
                      key={type.value}
                      type="button"
                      {...register('adjustmentType')}
                      onClick={() => setValue('adjustmentType', type.value)}
                      className={`flex items-center justify-center gap-2 rounded-lg border-2 p-3 transition-all ${
                        watch('adjustmentType') === type.value
                          ? 'border-brand-blue bg-brand-blue/5'
                          : 'border-gray-200 hover:border-gray-300'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      <span className="text-sm font-medium">{type.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700">
                Quantity *
              </label>
              <input
                type="number"
                {...register('quantity', { required: true, min: 1 })}
                placeholder="Enter quantity"
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-brand-blue focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700">
                Reason *
              </label>
              <select
                {...register('reason', { required: true })}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-brand-blue focus:outline-none"
              >
                <option value="">Select reason...</option>
                {adjustmentReasons.map((reason) => (
                  <option key={reason} value={reason}>
                    {reason}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700">
                Notes (Optional)
              </label>
              <textarea
                {...register('notes')}
                rows={3}
                placeholder="Additional details..."
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-brand-blue focus:outline-none"
              />
            </div>

            <div className="flex gap-3">
              <Button
                type="button"
                variant="secondary"
                className="flex-1"
                onClick={() => {
                  setAdjustModalOpen(false);
                  setSelectedMedicine(null);
                  reset();
                }}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                className="flex-1"
                loading={adjustMutation.isPending}
              >
                Adjust Stock
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* History Modal */}
      <Modal
        isOpen={historyModalOpen}
        onClose={() => {
          setHistoryModalOpen(false);
          setSelectedMedicine(null);
        }}
        title="Stock History"
        size="lg"
      >
        {selectedMedicine && (
          <div className="space-y-4">
            <h3 className="font-semibold text-gray-900">{selectedMedicine.name}</h3>

            {historyList.length === 0 ? (
              <p className="py-8 text-center text-sm text-gray-500">
                No history available
              </p>
            ) : (
              <div className="space-y-3 max-h-96 overflow-y-auto">
                {historyList.map((log, idx) => (
                  <div
                    key={idx}
                    className="flex items-start gap-3 rounded-lg border border-gray-200 p-3"
                  >
                    <div
                      className={`flex h-10 w-10 items-center justify-center rounded-lg ${
                        log.action === 'ADDED'
                          ? 'bg-green-50'
                          : log.action === 'REMOVED'
                          ? 'bg-red-50'
                          : 'bg-blue-50'
                      }`}
                    >
                      {log.action === 'ADDED' ? (
                        <TrendingUp className="h-5 w-5 text-green-600" />
                      ) : log.action === 'REMOVED' ? (
                        <TrendingDown className="h-5 w-5 text-red-600" />
                      ) : (
                        <Package className="h-5 w-5 text-blue-600" />
                      )}
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center justify-between">
                        <p className="font-medium text-gray-900">{log.action}</p>
                        <Badge
                          variant={log.quantity > 0 ? 'success' : 'danger'}
                          size="sm"
                        >
                          {log.quantity > 0 ? '+' : ''}
                          {log.quantity}
                        </Badge>
                      </div>
                      <p className="mt-1 text-sm text-gray-600">{log.reason}</p>
                      {log.notes && (
                        <p className="mt-1 text-xs text-gray-500">{log.notes}</p>
                      )}
                      <p className="mt-2 text-xs text-gray-400">
                        {new Date(log.createdAt).toLocaleString()} • {log.performedBy?.name || 'System'}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}

