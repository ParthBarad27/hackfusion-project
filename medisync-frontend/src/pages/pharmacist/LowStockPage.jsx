import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Package,
  TrendingUp,
  CheckSquare,
  Square,
} from 'lucide-react';
import { inventoryService } from '../../services/inventory.service';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Spinner } from '../../components/ui/Spinner';
import { EmptyState } from '../../components/ui/EmptyState';
import { Modal } from '../../components/ui/Modal';
import { getMedicineIcon, formatCurrency } from '../../utils/format';
import toast from 'react-hot-toast';

export default function LowStockPage() {
  const queryClient = useQueryClient();
  const [selectedItems, setSelectedItems] = useState(new Set());
  const [adjustModalOpen, setAdjustModalOpen] = useState(false);
  const [selectedMedicine, setSelectedMedicine] = useState(null);
  const [adjustQuantity, setAdjustQuantity] = useState('');

  // Fetch low stock items
  const { data: lowStock, isLoading } = useQuery({
    queryKey: ['pharmacist-low-stock'],
    queryFn: inventoryService.getLowStock,
    refetchInterval: 3000,
    refetchIntervalInBackground: true,
    refetchOnMount: true,
    refetchOnWindowFocus: true,
    staleTime: 0,
  });

  // Restock mutation
  const restockMutation = useMutation({
    mutationFn: inventoryService.restock,
    onSuccess: () => {
      queryClient.invalidateQueries(['pharmacist-low-stock']);
      queryClient.invalidateQueries(['inventory']);
      queryClient.invalidateQueries(['pharmacist-stats']);
      toast.success('Restock request submitted');
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || 'Failed to restock');
    },
  });

  // Bulk restock mutation
  const bulkRestockMutation = useMutation({
    mutationFn: inventoryService.bulkRestock,
    onSuccess: () => {
      queryClient.invalidateQueries(['pharmacist-low-stock']);
      queryClient.invalidateQueries(['inventory']);
      toast.success('Bulk restock request submitted');
      setSelectedItems(new Set());
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || 'Failed to restock selected items');
    },
  });

  // Adjust stock mutation
  const adjustMutation = useMutation({
    mutationFn: ({ id, data }) => inventoryService.adjustStock(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries(['pharmacist-low-stock']);
      queryClient.invalidateQueries(['inventory']);
      toast.success('Stock adjusted successfully');
      setAdjustModalOpen(false);
      setSelectedMedicine(null);
      setAdjustQuantity('');
    },
  });

  // Extract lowStock and outOfStock arrays from response
  // inventoryService.getLowStock already unwraps (res.data?.data), so lowStock = { lowStock: [], outOfStock: [], counts: {} }
  const lowStockData = lowStock || {};
  const lowStockItems = Array.isArray(lowStockData.lowStock) ? lowStockData.lowStock : [];
  const outOfStockItems = Array.isArray(lowStockData.outOfStock) ? lowStockData.outOfStock : [];
  const lowStockList = [...outOfStockItems, ...lowStockItems]; // Out of stock items first

  // Calculate urgency score
  const calculateUrgency = (item) => {
    const daysUntilStockout = item.daysUntilStockout || 0;
    if (daysUntilStockout < 3) return { level: 'critical', color: 'red' };
    if (daysUntilStockout < 7) return { level: 'urgent', color: 'orange' };
    return { level: 'warning', color: 'yellow' };
  };

  // Sort by urgency
  const sortedList = [...lowStockList].sort((a, b) => {
    const urgencyA = calculateUrgency(a);
    const urgencyB = calculateUrgency(b);
    const urgencyOrder = { critical: 0, urgent: 1, warning: 2 };
    return urgencyOrder[urgencyA.level] - urgencyOrder[urgencyB.level];
  });

  const handleSelectItem = (id) => {
    const newSelected = new Set(selectedItems);
    if (newSelected.has(id)) {
      newSelected.delete(id);
    } else {
      newSelected.add(id);
    }
    setSelectedItems(newSelected);
  };

  const handleSelectAll = () => {
    if (selectedItems.size === lowStockList.length) {
      setSelectedItems(new Set());
    } else {
      setSelectedItems(new Set(lowStockList.map((item) => item._id)));
    }
  };

  const handleBulkRestock = () => {
    const items = Array.from(selectedItems).map((id) => {
      const item = lowStockList.find((i) => i._id === id);
      const suggestedQuantity = Math.ceil((item.dailyVelocity || 1) * 30);
      return {
        medicineId: id,
        quantity: suggestedQuantity,
      };
    });

    bulkRestockMutation.mutate({ items });
  };

  const handleRestockNow = (item) => {
    const suggestedQuantity = Math.ceil((item.dailyVelocity || 1) * 30);
    restockMutation.mutate({
      medicineId: item._id,
      quantity: suggestedQuantity,
    });
  };

  const handleAdjustStock = (item) => {
    setSelectedMedicine(item);
    setAdjustModalOpen(true);
  };

  const onAdjustSubmit = () => {
    if (!selectedMedicine || !adjustQuantity) return;

    const quantity = parseInt(adjustQuantity, 10);
    if (Number.isNaN(quantity) || quantity <= 0) {
      toast.error('Please enter a valid quantity');
      return;
    }

    adjustMutation.mutate({
      id: selectedMedicine._id,
      data: {
        quantity,
        action: 'add',
        reason: 'Manual stock adjustment from low stock page',
      },
    });
  };

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="font-['Fraunces'] text-3xl font-bold text-brand.blue border-b-4 border-brand.green pb-4">
          Low Stock Alerts
        </h1>
        <p className="mt-1 text-sm text-gray-600">
          Medicines that need restocking
        </p>
      </div>

      {/* Alert Banner */}
      {lowStockList.length > 0 && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4">
          <div className="flex items-center gap-3">
            <AlertTriangle className="h-6 w-6 text-red-600" />
            <div className="flex-1">
              <p className="font-semibold text-red-900">
                {lowStockList.length} item{lowStockList.length !== 1 ? 's' : ''} need
                restocking
              </p>
              <p className="text-sm text-red-700">
                Address these low stock items to maintain smooth operations
              </p>
            </div>
            {selectedItems.size > 0 && (
              <Button
                variant="danger"
                size="sm"
                onClick={handleBulkRestock}
                loading={bulkRestockMutation.isPending}
              >
                Restock Selected ({selectedItems.size})
              </Button>
            )}
          </div>
        </div>
      )}

      {/* Bulk Select */}
      {lowStockList.length > 0 && (
        <div className="flex items-center gap-2">
          <button
            onClick={handleSelectAll}
            className="flex items-center gap-2 rounded-lg border border-gray-300 px-3 py-2 text-sm hover:bg-gray-50"
          >
            {selectedItems.size === lowStockList.length ? (
              <CheckSquare className="h-4 w-4 text-brand-blue" />
            ) : (
              <Square className="h-4 w-4" />
            )}
            <span>Select All</span>
          </button>
        </div>
      )}

      {/* Low Stock Items */}
      {sortedList.length === 0 ? (
        <EmptyState
          icon={Package}
          title="All medicines are well stocked"
          message="No low stock alerts at the moment. Great job!"
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {sortedList.map((item) => {
            const { Icon, bgColor, iconColor } = getMedicineIcon(item.form);
            const urgency = calculateUrgency(item);
            const daysUntilStockout = item.daysUntilStockout || 0;
            const suggestedReorder = Math.ceil((item.dailyVelocity || 1) * 30);

            return (
              <Card
                key={item._id}
                className={`relative p-5 border-l-4 ${
                  urgency.color === 'red'
                    ? 'border-l-red-500'
                    : urgency.color === 'orange'
                    ? 'border-l-orange-500'
                    : 'border-l-yellow-500'
                }`}
              >
                {/* Select Checkbox */}
                <button
                  onClick={() => handleSelectItem(item._id)}
                  className="absolute right-3 top-3"
                >
                  {selectedItems.has(item._id) ? (
                    <CheckSquare className="h-5 w-5 text-brand-blue" />
                  ) : (
                    <Square className="h-5 w-5 text-gray-400" />
                  )}
                </button>

                <div className="space-y-4">
                  {/* Medicine Info */}
                  <div className="flex items-start gap-3 pr-8">
                    <div
                      className={`flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-lg ${bgColor}`}
                    >
                      <Icon className={`h-6 w-6 ${iconColor}`} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold text-gray-900 truncate">
                        {item.name}
                      </h3>
                      <p className="text-xs text-gray-500 truncate">
                        {item.genericName || 'N/A'}
                      </p>
                    </div>
                  </div>

                  {/* Stock Info */}
                  <div className="space-y-2">
                    <div className="flex items-end gap-2">
                      <p className="text-3xl font-bold text-red-600">
                        {item.stockQuantity}
                      </p>
                      <p className="mb-1 text-sm text-gray-600">units left</p>
                    </div>
                    <p className="text-xs text-gray-500">
                      Min threshold: {item.minStockLevel} units
                    </p>
                  </div>

                  {/* Velocity & Days */}
                  <div className="grid grid-cols-2 gap-3 rounded-lg bg-gray-50 p-3">
                    <div>
                      <p className="text-xs text-gray-600">Daily velocity</p>
                      <p className="text-sm font-semibold text-gray-900">
                        {item.dailyVelocity?.toFixed(1) || '1.0'}/day
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-600">Days until out</p>
                      <p
                        className={`text-sm font-semibold ${
                          daysUntilStockout < 3
                            ? 'text-red-600'
                            : daysUntilStockout < 7
                            ? 'text-orange-600'
                            : 'text-yellow-600'
                        }`}
                      >
                        {daysUntilStockout} days
                      </p>
                    </div>
                  </div>

                  {/* Suggested Reorder */}
                  <div className="rounded-lg border border-blue-200 bg-blue-50 p-3">
                    <p className="text-xs text-blue-700">Suggested reorder</p>
                    <p className="mt-1 text-lg font-bold text-blue-900">
                      {suggestedReorder} units
                    </p>
                    <p className="mt-1 text-xs text-blue-600">
                      30 days supply • {formatCurrency(item.price * suggestedReorder)}
                    </p>
                  </div>

                  {/* Priority Badge */}
                  <Badge
                    variant={
                      urgency.level === 'critical'
                        ? 'danger'
                        : urgency.level === 'urgent'
                        ? 'warning'
                        : 'secondary'
                    }
                  >
                    {urgency.level === 'critical'
                      ? '🔴 URGENT'
                      : urgency.level === 'urgent'
                      ? '🟠 WARNING'
                      : '🟡 LOW'}
                  </Badge>

                  {/* Actions */}
                  <div className="flex gap-2">
                    <Button
                      variant="primary"
                      size="sm"
                      className="flex-1"
                      onClick={() => handleRestockNow(item)}
                      loading={restockMutation.isPending}
                      icon={Package}
                    >
                      Restock Now
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      className="flex-1"
                      onClick={() => handleAdjustStock(item)}
                      icon={TrendingUp}
                    >
                      Adjust
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Adjust Stock Modal */}
      <Modal
        isOpen={adjustModalOpen}
        onClose={() => {
          setAdjustModalOpen(false);
          setSelectedMedicine(null);
          setAdjustQuantity('');
        }}
        title="Quick Stock Adjustment"
      >
        {selectedMedicine && (
          <div className="space-y-4">
            <div>
              <h3 className="font-semibold text-gray-900">{selectedMedicine.name}</h3>
              <p className="mt-2 text-2xl font-bold text-gray-900">
                Current: {selectedMedicine.stockQuantity} units
              </p>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-700">
                Add Quantity
              </label>
              <input
                type="number"
                value={adjustQuantity}
                onChange={(e) => setAdjustQuantity(e.target.value)}
                placeholder="Enter quantity to add"
                min="1"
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
                  setAdjustQuantity('');
                }}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                className="flex-1"
                onClick={onAdjustSubmit}
                loading={adjustMutation.isPending}
                disabled={!adjustQuantity || adjustQuantity <= 0}
              >
                Add Stock
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

