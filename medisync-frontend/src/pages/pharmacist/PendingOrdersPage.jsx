import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import {
  Shield,
  User,
  Package,
  AlertTriangle,
  CheckCircle,
  XCircle,
  ChevronDown,
  ChevronUp,
  FileText,
  Phone,
  ExternalLink,
  Sparkles,
} from 'lucide-react';
import { pharmacistService } from '../../services/pharmacist.service';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Tabs } from '../../components/ui/Tabs';
import { Spinner } from '../../components/ui/Spinner';
import { EmptyState } from '../../components/ui/EmptyState';
import { Modal } from '../../components/ui/Modal';
import { Table } from '../../components/ui/Table';
import { formatDate, formatCurrency } from '../../utils/format';
import { UPLOADS_BASE } from '../../lib/constants';
import toast from 'react-hot-toast';
import { useForm } from 'react-hook-form';

const riskBadgeMap = {
  low: { variant: 'success', label: 'Low Risk' },
  medium: { variant: 'warning', label: 'Medium Risk' },
  high: { variant: 'danger', label: 'High Risk' },
  critical: { variant: 'danger', label: 'Critical' },
};

const rejectionReasons = [
  'Invalid prescription',
  'Expired prescription',
  'Medication contraindication detected',
  'Dosage exceeds safe limits',
  'Patient history concerns',
  'Requires doctor consultation',
  'Incomplete information',
  'Other',
];

export default function PendingOrdersPage() {
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedOrder, setExpandedOrder] = useState(searchParams.get('orderId') || null);
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState(null);

  const { register, handleSubmit, watch, reset } = useForm({
    defaultValues: {
      reason: '',
      notes: '',
    },
  });

  // Fetch pending orders
  const { data: orders, isLoading } = useQuery({
    queryKey: ['pharmacist-pending-orders', activeTab, searchQuery],
    queryFn: () =>
      pharmacistService.getPendingOrders({
        riskLevel: activeTab !== 'all' ? activeTab : undefined,
        search: searchQuery || undefined,
      }),
    refetchInterval: 3000, // Refresh every 3 seconds for near-real-time updates
    refetchIntervalInBackground: true,
    refetchOnMount: true,
    refetchOnWindowFocus: true,
    staleTime: 0,
  });

  const { data: autoApproveSetting } = useQuery({
    queryKey: ['pharmacist-orders-auto-approve'],
    queryFn: () => pharmacistService.getPendingOrdersAutoApproveSetting(),
  });

  const autoApproveMutation = useMutation({
    mutationFn: (enabled) => pharmacistService.updatePendingOrdersAutoApproveSetting(enabled),
    onSuccess: (data) => {
      queryClient.invalidateQueries(['pharmacist-orders-auto-approve']);
      queryClient.invalidateQueries(['pharmacist-pending-orders']);
      queryClient.invalidateQueries(['pharmacist-stats']);
      toast.success(data?.message || 'Auto-approve setting updated');
    },
    onError: (error) => {
      toast.error(error?.response?.data?.error?.message || 'Failed to update auto-approve setting');
    },
  });

  // Approve mutation
  const approveMutation = useMutation({
    mutationFn: ({ orderId, notes }) =>
      pharmacistService.approveOrder(orderId, { notes }),
    onSuccess: () => {
      queryClient.invalidateQueries(['pharmacist-pending-orders']);
      queryClient.invalidateQueries(['pharmacist-stats']);
      toast.success('Order approved successfully');
      setExpandedOrder(null);
    },
  });

  // Reject mutation
  const rejectMutation = useMutation({
    mutationFn: ({ orderId, reason, notes }) =>
      pharmacistService.rejectOrder(orderId, { reason, notes }),
    onSuccess: () => {
      queryClient.invalidateQueries(['pharmacist-pending-orders']);
      queryClient.invalidateQueries(['pharmacist-stats']);
      toast.success('Order rejected');
      setRejectModalOpen(false);
      setSelectedOrder(null);
      setExpandedOrder(null);
      reset();
    },
  });

  const tabs = [
    { id: 'all', label: 'All', icon: Package },
    { id: 'low', label: 'Low Risk', icon: CheckCircle },
    { id: 'medium', label: 'Medium Risk', icon: AlertTriangle },
    { id: 'high', label: 'High Risk', icon: Shield },
    { id: 'critical', label: 'Critical', icon: XCircle },
  ];

  const ordersList = orders?.orders || [];

  const handleApprove = (orderId, notes = '') => {
    approveMutation.mutate({ orderId, notes });
  };

  const handleReject = (order) => {
    setSelectedOrder(order);
    setRejectModalOpen(true);
  };

  const onRejectSubmit = (data) => {
    if (!selectedOrder) return;
    rejectMutation.mutate({
      orderId: selectedOrder._id,
      reason: data.reason,
      notes: data.notes,
    });
  };

  const selectedReason = watch('reason');
  const autoApproveEnabled = Boolean(autoApproveSetting?.enabled);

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
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-['Fraunces'] text-3xl font-bold text-brand.blue border-b-4 border-brand.green pb-4">
            Pending Orders
          </h1>
          <p className="mt-1 text-sm text-gray-600">
            Review and approve medication orders
          </p>
        </div>

        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div>
              <p className="text-sm font-semibold text-gray-900">Auto-Approve Incoming Orders</p>
              <p className="text-xs text-gray-600">
                {autoApproveEnabled
                  ? 'ON: new pending orders are approved automatically'
                  : 'OFF: orders require manual approval'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => autoApproveMutation.mutate(!autoApproveEnabled)}
              className={`relative inline-flex h-8 w-14 items-center rounded-full transition-colors ${
                autoApproveEnabled ? 'bg-emerald-600' : 'bg-rose-400'
              }`}
              disabled={autoApproveMutation.isPending}
              aria-label="Toggle auto approve pending orders"
            >
              <span
                className={`inline-block h-6 w-6 transform rounded-full bg-white shadow-sm transition-transform ${
                  autoApproveEnabled ? 'translate-x-7' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
        </Card>
      </div>

      {/* Search */}
      <div className="flex gap-4">
        <input
          type="text"
          placeholder="Search by patient name or order ID..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="flex-1 rounded-lg border border-gray-300 px-4 py-2 text-sm focus:border-brand-blue focus:outline-none"
        />
      </div>

      <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

      <div className="space-y-4">
        {ordersList.length === 0 ? (
          <EmptyState
            icon={Package}
            title="No pending orders"
            message="All orders have been reviewed."
          />
        ) : (
          ordersList.map((order) => {
            const isExpanded = expandedOrder === order._id;
            const riskLevel = order.safetyReport?.overallRisk?.level || 'low';
            const riskBadge = riskBadgeMap[riskLevel] || riskBadgeMap.low;
            const aiRecommendation = order.safetyReport?.overallRisk?.aiRecommendation;
            const confidence = order.safetyReport?.overallRisk?.confidence;

            return (
              <Card key={order._id}>
                {/* Collapsed View */}
                <div
                  className="flex cursor-pointer items-center justify-between p-4 hover:bg-gray-50"
                  onClick={() => setExpandedOrder(isExpanded ? null : order._id)}
                >
                  <div className="flex flex-1 items-center gap-4">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-50">
                      <Package className="h-5 w-5 text-blue-600" />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <h3 className="font-semibold text-gray-900">
                          Order #{order._id.slice(-8)}
                        </h3>
                        <Badge variant={riskBadge.variant} size="sm">
                          <Shield className="mr-1 h-3 w-3" />
                          {riskBadge.label}
                        </Badge>
                      </div>
                      <div className="mt-1 flex items-center gap-4 text-sm text-gray-600">
                        <span className="flex items-center gap-1">
                          <User className="h-4 w-4" />
                          {order.userId?.name || 'N/A'}
                        </span>
                        <span>{formatDate(order.createdAt)}</span>
                        <span>{order.items?.length || 0} items</span>
                      </div>
                      {aiRecommendation && !isExpanded && (
                        <p className="mt-1 text-sm text-blue-600">
                          💡 {aiRecommendation}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {/* Quick action buttons on collapsed view */}
                    {!isExpanded && (
                      <div className="flex gap-2" onClick={(e) => e.stopPropagation()}>
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => handleApprove(order._id)}
                          loading={approveMutation.isPending}
                          icon={CheckCircle}
                        >
                          Approve
                        </Button>
                        <Button
                          variant="danger"
                          size="sm"
                          onClick={() => handleReject(order)}
                          icon={XCircle}
                        >
                          Reject
                        </Button>
                      </div>
                    )}
                    {isExpanded ? (
                      <ChevronUp className="h-5 w-5 text-gray-400" />
                    ) : (
                      <ChevronDown className="h-5 w-5 text-gray-400" />
                    )}
                  </div>
                </div>

                {/* Expanded View */}
                {isExpanded && (
                  <div className="border-t border-gray-200 px-4 py-6">
                    <div className="grid gap-6 lg:grid-cols-2">
                      {/* Left Column - Order Details */}
                      <div className="space-y-6">
                        {/* Medications Table */}
                        <div>
                          <h4 className="mb-3 font-semibold text-gray-900">
                            Medications
                          </h4>
                          <Table
                            columns={[
                              { key: 'name', label: 'Medicine' },
                              { key: 'quantity', label: 'Qty' },
                              { key: 'dosage', label: 'Dosage' },
                            ]}
                            data={(order.items || []).map((item) => ({
                              name: item.medicineId?.name || 'N/A',
                              quantity: item.quantity,
                              dosage: item.medicineId?.dosage || item.dosage || 'N/A',
                            }))}
                          />
                        </div>

                        {/* Safety Checks */}
                        {order.safetyReport?.checks && (
                          <div>
                            <h4 className="mb-3 font-semibold text-gray-900">
                              Safety Checks
                            </h4>
                            <div className="space-y-2">
                              {order.safetyReport.checks.map((check, idx) => (
                                <div
                                  key={idx}
                                  className="flex items-center gap-2 text-sm"
                                >
                                  {check.passed ? (
                                    <CheckCircle className="h-4 w-4 text-green-500" />
                                  ) : (
                                    <XCircle className="h-4 w-4 text-red-500" />
                                  )}
                                  <span className={check.passed ? 'text-gray-700' : 'text-red-700'}>
                                    {check.description || check.name}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Prescription Preview */}
                        {order.prescription && (
                          <div>
                            <h4 className="mb-3 font-semibold text-gray-900">
                              Prescription
                            </h4>
                            <img
                              src={`${UPLOADS_BASE}/${order.prescription.filePath}`}
                              alt="Prescription"
                              className="h-48 w-full rounded-lg border object-cover"
                            />
                            <Button
                              variant="ghost"
                              size="sm"
                              className="mt-2"
                              icon={ExternalLink}
                              onClick={() => window.open(`${UPLOADS_BASE}/${order.prescription.filePath}`, '_blank')}
                            >
                              View Full Size
                            </Button>
                          </div>
                        )}
                      </div>

                      {/* Right Column - AI & Actions */}
                      <div className="space-y-6">
                        {/* AI Recommendation */}
                        {aiRecommendation && (
                          <div className="rounded-lg border border-blue-200 bg-blue-50 p-4">
                            <div className="flex items-start gap-3">
                              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-100">
                                <Sparkles className="h-5 w-5 text-blue-600" />
                              </div>
                              <div className="flex-1">
                                <h4 className="font-semibold text-blue-900">
                                  AI Recommendation
                                </h4>
                                <p className="mt-1 text-sm text-blue-800">
                                  {aiRecommendation}
                                </p>
                                {confidence && (
                                  <div className="mt-2">
                                    <div className="flex items-center justify-between text-xs text-blue-700">
                                      <span>Confidence</span>
                                      <span>{Math.round(confidence * 100)}%</span>
                                    </div>
                                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-blue-200">
                                      <div
                                        className="h-full bg-blue-600"
                                        style={{ width: `${confidence * 100}%` }}
                                      />
                                    </div>
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        )}

                        {/* Patient History */}
                        {order.user && (
                          <div>
                            <h4 className="mb-3 font-semibold text-gray-900">
                              Patient Details
                            </h4>
                            <div className="space-y-2 text-sm">
                              <div className="flex justify-between">
                                <span className="text-gray-600">Name:</span>
                                <span className="font-medium text-gray-900">
                                  {order.user.name}
                                </span>
                              </div>
                              <div className="flex justify-between">
                                <span className="text-gray-600">Phone:</span>
                                <span className="font-medium text-gray-900">
                                  {order.user.phone || 'N/A'}
                                </span>
                              </div>
                              {order.user.chronicConditions && (
                                <div>
                                  <span className="text-gray-600">
                                    Chronic Conditions:
                                  </span>
                                  <div className="mt-1 flex flex-wrap gap-1">
                                    {order.user.chronicConditions.map((condition) => (
                                      <Badge key={condition} variant="secondary" size="sm">
                                        {condition}
                                      </Badge>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        )}

                        {/* Notes */}
                        <div>
                          <label className="mb-2 block text-sm font-medium text-gray-700">
                            Pharmacist Notes (Optional)
                          </label>
                          <textarea
                            id={`notes-${order._id}`}
                            rows={3}
                            placeholder="Add any notes or observations..."
                            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-brand-blue focus:outline-none"
                          />
                        </div>

                        {/* Actions */}
                        <div className="flex gap-3">
                          <Button
                            variant="primary"
                            className="flex-1"
                            onClick={() => {
                              const notes = document.getElementById(`notes-${order._id}`)?.value || '';
                              handleApprove(order._id, notes);
                            }}
                            loading={approveMutation.isPending}
                            icon={CheckCircle}
                          >
                            Approve Order
                          </Button>
                          <Button
                            variant="danger"
                            className="flex-1"
                            onClick={() => handleReject(order)}
                            icon={XCircle}
                          >
                            Reject
                          </Button>
                          {order.user?.phone && (
                            <Button
                              variant="secondary"
                              onClick={() => window.location.href = `tel:${order.user.phone}`}
                              icon={Phone}
                            >
                              Contact
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </Card>
            );
          })
        )}
      </div>

      {/* Reject Modal */}
      <Modal
        isOpen={rejectModalOpen}
        onClose={() => {
          setRejectModalOpen(false);
          setSelectedOrder(null);
          reset();
        }}
        title="Reject Order"
      >
        <form onSubmit={handleSubmit(onRejectSubmit)} className="space-y-4">
          <div>
            <label className="mb-2 block text-sm font-medium text-gray-700">
              Rejection Reason *
            </label>
            <select
              {...register('reason', { required: true })}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-brand-blue focus:outline-none"
            >
              <option value="">Select a reason...</option>
              {rejectionReasons.map((reason) => (
                <option key={reason} value={reason}>
                  {reason}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-gray-700">
              Additional Notes {selectedReason === 'Other' ? '*' : '(Optional)'}
            </label>
            <textarea
              {...register('notes', {
                required: selectedReason === 'Other',
              })}
              rows={4}
              placeholder="Provide detailed explanation..."
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-brand-blue focus:outline-none"
            />
          </div>

          <div className="flex gap-3">
            <Button
              type="button"
              variant="secondary"
              className="flex-1"
              onClick={() => {
                setRejectModalOpen(false);
                setSelectedOrder(null);
                reset();
              }}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="danger"
              className="flex-1"
              loading={rejectMutation.isPending}
              disabled={!selectedReason}
            >
              Confirm Rejection
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

