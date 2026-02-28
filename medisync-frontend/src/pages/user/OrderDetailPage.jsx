import { useParams, Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Home,
  ChevronRight,
  Pill,
  Bell,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  Truck,
  User,
  MapPin,
  Phone,
  Mail,
  Download,
} from 'lucide-react';
import { orderService } from '../../services/order.service';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Spinner } from '../../components/ui/Spinner';
import { StatusTimeline } from '../../components/ui/StatusTimeline';
import { formatDate, formatCurrency } from '../../utils/format';

const statusBadgeMap = {
  pending_payment: 'warning',
  pending_approval: 'warning',
  approved: 'success',
  processing: 'secondary',
  dispatched: 'secondary',
  delivered: 'success',
  cancelled: 'danger',
  rejected: 'danger',
};

const safetyBadgeMap = {
  AUTO_APPROVE: 'success',
  PENDING_PHARMACIST: 'warning',
  REJECTED: 'danger',
  APPROVED: 'success',
};

export default function OrderDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const { data: order, isLoading } = useQuery({
    queryKey: ['order', id],
    queryFn: () => orderService.getById(id),
    enabled: !!id,
  });

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4">
        <AlertCircle className="h-16 w-16 text-gray-400" />
        <p className="text-lg text-gray-600">Order not found</p>
        <Button onClick={() => navigate('/orders')}>Back to Orders</Button>
      </div>
    );
  }

  const timelineSteps = [
    {
      label: 'Order Placed',
      status: 'completed',
      date: order.createdAt,
    },
    {
      label: 'Payment Confirmed',
      status: order.paymentStatus === 'completed' ? 'completed' : 'pending',
      date: order.paymentDate,
    },
    {
      label: 'Approved',
      status: order.status === 'rejected' ? 'failed' : 
             ['approved', 'processing', 'dispatched', 'delivered'].includes(order.status) ? 'completed' : 'pending',
      date: order.approvedAt,
    },
    {
      label: 'Processing',
      status: ['processing', 'dispatched', 'delivered'].includes(order.status) ? 'completed' : 'pending',
      date: order.processingAt,
    },
    {
      label: 'Dispatched',
      status: ['dispatched', 'delivered'].includes(order.status) ? 'completed' : 'pending',
      date: order.dispatchedAt,
    },
    {
      label: 'Delivered',
      status: order.status === 'delivered' ? 'completed' : 'pending',
      date: order.deliveredAt,
    },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      {/* Breadcrumb */}
      <nav className="mb-6 flex items-center gap-2 text-sm text-gray-600">
        <Link to="/" className="hover:text-brand.blue">
          <Home className="h-4 w-4" />
        </Link>
        <ChevronRight className="h-4 w-4" />
        <Link to="/orders" className="hover:text-brand.blue">
          Orders
        </Link>
        <ChevronRight className="h-4 w-4" />
        <span className="text-gray-900">#{order._id?.slice(-8) || id}</span>
      </nav>

      {/* Header */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-['Fraunces'] text-3xl font-bold text-gray-900">
            Order #{order._id?.slice(-8) || id}
          </h1>
          <p className="mt-1 text-gray-600">
            Placed on {formatDate(order.createdAt)}
          </p>
        </div>
        <div className="flex gap-3">
          <Badge
            variant={statusBadgeMap[order.status] || 'secondary'}
            className="text-sm font-semibold"
          >
            {order.status?.replace('_', ' ').toUpperCase()}
          </Badge>
          {order.safetyDecision && (
            <Badge
              variant={safetyBadgeMap[order.safetyDecision] || 'secondary'}
              className="text-sm"
            >
              {order.safetyDecision.replace('_', ' ')}
            </Badge>
          )}
        </div>
      </div>

      {/* Two Column Layout */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* LEFT COLUMN */}
        <div className="space-y-6 lg:col-span-2">
          {/* Order Items */}
          <Card>
            <h2 className="mb-4 font-semibold text-gray-900">Order Items</h2>
            <div className="space-y-3">
              {order.items?.map((item) => (
                <div
                  key={item._id}
                  className="flex items-center justify-between border-b pb-3 last:border-0"
                >
                  <div className="flex items-center gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-full bg-brand-blue/10">
                      <Pill className="h-6 w-6 text-brand-blue" />
                    </div>
                    <div>
                      <p className="font-medium text-gray-900">
                        {item.medicine?.name || item.medicineName}
                      </p>
                      <p className="text-sm text-gray-600">
                        {item.dosage} • Qty: {item.quantity}
                      </p>
                    </div>
                  </div>
                  <p className="font-semibold text-gray-900">
                    {formatCurrency(item.totalPrice || item.price * item.quantity)}
                  </p>
                </div>
              ))}
            </div>

            {/* Pricing */}
            <div className="mt-4 space-y-2 border-t pt-4">
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Subtotal</span>
                <span>{formatCurrency(order.subtotal || order.totalAmount * 0.85)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">GST (12%)</span>
                <span>{formatCurrency((order.subtotal || order.totalAmount * 0.85) * 0.12)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Delivery</span>
                <span>{formatCurrency(40)}</span>
              </div>
              <div className="flex justify-between border-t pt-2 font-bold">
                <span>Total</span>
                <span className="text-brand-blue">{formatCurrency(order.totalAmount)}</span>
              </div>
            </div>
          </Card>

          {/* Notification Reminders */}
          {order.notificationPreferences && (
            <Card>
              <div className="flex items-center gap-2 mb-4">
                <Bell className="h-5 w-5 text-brand-blue" />
                <h2 className="font-semibold text-gray-900">Medication Reminders</h2>
              </div>
              <div className="flex flex-wrap gap-4 text-sm">
                {order.notificationPreferences.morning && (
                  <div className="flex items-center gap-2 rounded-lg bg-blue-50 px-3 py-2">
                    <span>🌅</span>
                    <span>Morning: 8:15 AM</span>
                  </div>
                )}
                {order.notificationPreferences.noon && (
                  <div className="flex items-center gap-2 rounded-lg bg-blue-50 px-3 py-2">
                    <span>🌞</span>
                    <span>Noon: 1:15 PM</span>
                  </div>
                )}
                {order.notificationPreferences.evening && (
                  <div className="flex items-center gap-2 rounded-lg bg-blue-50 px-3 py-2">
                    <span>🌙</span>
                    <span>Evening: 8:15 PM</span>
                  </div>
                )}
              </div>
            </Card>
          )}

          {/* Safety Report */}
          {order.safetyReport && (
            <Card>
              <div className="flex items-center gap-2 mb-4">
                <ShieldCheck className="h-5 w-5 text-brand-blue" />
                <h2 className="font-semibold text-gray-900">Safety Report</h2>
              </div>

              <div className="space-y-3">
                {order.safetyReport.checks?.map((check, idx) => (
                  <div key={idx} className="flex items-center gap-3">
                    {check.passed ? (
                      <CheckCircle2 className="h-5 w-5 flex-shrink-0 text-green-500" />
                    ) : check.warning ? (
                      <AlertCircle className="h-5 w-5 flex-shrink-0 text-yellow-500" />
                    ) : (
                      <AlertCircle className="h-5 w-5 flex-shrink-0 text-red-500" />
                    )}
                    <div className="flex-1">
                      <p className="text-sm font-medium text-gray-900">{check.name}</p>
                      <p className="text-sm text-gray-600">{check.result}</p>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-4 border-t pt-4">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-gray-900">Overall Decision</span>
                  <Badge variant={safetyBadgeMap[order.safetyDecision] || 'secondary'}>
                    {order.safetyDecision?.replace('_', ' ')}
                  </Badge>
                </div>
                {order.safetyReport.reason && (
                  <p className="mt-2 text-sm text-gray-600">{order.safetyReport.reason}</p>
                )}
                {order.safetyReport.traceId && (
                  <Link
                    to={`/admin/observability/${order.safetyReport.traceId}`}
                    className="mt-2 block text-xs text-gray-400 hover:text-gray-600"
                  >
                    AI Trace: {order.safetyReport.traceId}
                  </Link>
                )}
              </div>
            </Card>
          )}
        </div>

        {/* RIGHT COLUMN */}
        <div className="space-y-6">
          {/* Status Timeline */}
          <Card>
            <h2 className="mb-4 font-semibold text-gray-900">Order Timeline</h2>
            <StatusTimeline steps={timelineSteps} />
          </Card>

          {/* Tracking Info */}
          {order.status === 'dispatched' && order.trackingInfo && (
            <Card>
              <div className="flex items-center gap-2 mb-4">
                <Truck className="h-5 w-5 text-brand-blue" />
                <h2 className="font-semibold text-gray-900">Tracking Info</h2>
              </div>
              <div className="space-y-2 text-sm">
                <div>
                  <p className="text-gray-600">Courier</p>
                  <p className="font-medium">{order.trackingInfo.courier || 'Delhivery'}</p>
                </div>
                <div>
                  <p className="text-gray-600">Tracking ID</p>
                  <p className="font-mono text-xs font-medium">
                    {order.trackingInfo.trackingId || 'DH1234567890'}
                  </p>
                </div>
                <div>
                  <p className="text-gray-600">Estimated Delivery</p>
                  <p className="font-medium">
                    {formatDate(order.estimatedDelivery)}
                  </p>
                </div>
              </div>
            </Card>
          )}

          {/* Customer Info */}
          <Card>
            <h2 className="mb-4 font-semibold text-gray-900">Delivery Details</h2>
            <div className="space-y-3 text-sm">
              <div className="flex items-start gap-2">
                <User className="h-4 w-4 mt-0.5 text-gray-400" />
                <div>
                  <p className="text-gray-600">Name</p>
                  <p className="font-medium">{order.user?.name || 'Customer'}</p>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <MapPin className="h-4 w-4 mt-0.5 text-gray-400" />
                <div>
                  <p className="text-gray-600">Address</p>
                  <p className="font-medium">
                    {order.deliveryAddress || order.user?.address || 'Address'}
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <Phone className="h-4 w-4 mt-0.5 text-gray-400" />
                <div>
                  <p className="text-gray-600">Phone</p>
                  <p className="font-medium">{order.user?.phone || 'Phone'}</p>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <Mail className="h-4 w-4 mt-0.5 text-gray-400" />
                <div>
                  <p className="text-gray-600">Email</p>
                  <p className="font-medium">{order.user?.email || 'Email'}</p>
                </div>
              </div>
            </div>
          </Card>

          {/* Actions */}
          {order.invoiceUrl && (
            <Button
              variant="primary"
              fullWidth
              icon={Download}
              onClick={() => navigate(`/invoice/${order._id}`)}
            >
              View Invoice
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

