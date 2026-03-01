import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Package, Pill, ChevronRight, Calendar, DollarSign, FileText } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { orderService } from '../../services/order.service';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Pagination } from '../../components/ui/Pagination';
import { Spinner } from '../../components/ui/Spinner';
import { EmptyState } from '../../components/ui/EmptyState';
import { formatDate, formatCurrency } from '../../utils/format';
import { MedicinesBackground } from '../../components/ui';

const statusBadgeMap = {
  pending: { bg: 'from-yellow-50 to-yellow-100', badge: 'bg-yellow-100 text-yellow-700 border-yellow-200', label: '⏳ Pending' },
  pending_payment: { bg: 'from-yellow-50 to-yellow-100', badge: 'bg-yellow-100 text-yellow-700 border-yellow-200', label: '⏳ Pending Payment' },
  pending_approval: { bg: 'from-yellow-50 to-yellow-100', badge: 'bg-yellow-100 text-yellow-700 border-yellow-200', label: '⏳ Pending' },
  confirmed: { bg: 'from-blue-50 to-blue-100', badge: 'bg-blue-100 text-blue-700 border-blue-200', label: '✓ Confirmed' },
  payment_successful: { bg: 'from-green-50 to-green-100', badge: 'bg-green-100 text-green-700 border-green-200', label: '✓ Paid' },
  approved: { bg: 'from-green-50 to-green-100', badge: 'bg-green-100 text-green-700 border-green-200', label: '✓ Approved' },
  preparing: { bg: 'from-blue-50 to-blue-100', badge: 'bg-blue-100 text-blue-700 border-blue-200', label: '⚙ Preparing' },
  processing: { bg: 'from-blue-50 to-blue-100', badge: 'bg-blue-100 text-blue-700 border-blue-200', label: '⚙ Processing' },
  dispatched: { bg: 'from-purple-50 to-purple-100', badge: 'bg-purple-100 text-purple-700 border-purple-200', label: '📦 Dispatched' },
  delivered: { bg: 'from-green-50 to-green-100', badge: 'bg-green-100 text-green-700 border-green-200', label: '🎉 Delivered' },
  cancelled: { bg: 'from-red-50 to-red-100', badge: 'bg-red-100 text-red-700 border-red-200', label: '✕ Cancelled' },
  rejected: { bg: 'from-red-50 to-red-100', badge: 'bg-red-100 text-red-700 border-red-200', label: '✕ Rejected' },
};

const safetyBadgeMap = {
  AUTO_APPROVE: { badge: 'bg-green-100 text-green-700 border-green-200', label: '✓ Auto Approved' },
  PENDING_PHARMACIST: { badge: 'bg-yellow-100 text-yellow-700 border-yellow-200', label: '⏳ Review Pending' },
  REJECTED: { badge: 'bg-red-100 text-red-700 border-red-200', label: '✕ Rejected' },
  APPROVED: { badge: 'bg-green-100 text-green-700 border-green-200', label: '✓ Approved' },
};

const deliveryTypeBadgeMap = {
  standard: { badge: 'bg-gray-100 text-gray-700 border-gray-200', label: '🚚 Standard' },
  express: { badge: 'bg-orange-100 text-orange-700 border-orange-200', label: '⚡ Express' },
  urgent: { badge: 'bg-red-100 text-red-700 border-red-200', label: '🔥 Urgent' },
};

export default function OrdersPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const limit = 10;

  const { data, isLoading } = useQuery({
    queryKey: ['orders', statusFilter, page],
    queryFn: () =>
      orderService.list({
        status: statusFilter === 'all' ? undefined : statusFilter,
        page,
        limit,
      }),
  });

  const orders = Array.isArray(data?.data?.orders)
    ? data.data.orders
    : Array.isArray(data?.orders)
      ? data.orders
      : [];
  const totalPages = data?.totalPages || 1;
  const totalItems = data?.total || orders.length;

  const statusFilters = [
    { value: 'all', label: `📋 ${t('orders.allOrders')}` },
    { value: 'pending', label: `⏳ ${t('orders.pending')}` },
    { value: 'active', label: `⚙ ${t('orders.activeOrders')}` },
    { value: 'delivered', label: `✓ ${t('orders.delivered')}` },
    { value: 'cancelled', label: `✕ ${t('orders.cancelled')}` },
  ];

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  return (
    <div className="relative min-h-screen bg-gradient-to-br from-brand.white via-brand.blue/5 to-brand.green/5 p-6">
      <div className="absolute inset-0 -z-10">
        <MedicinesBackground intensity="low" />
      </div>

      <div className="mx-auto max-w-6xl space-y-6">
        {/* Enhanced Header */}
        <div className="animate-fadeInUp">
          <p className="mt-2 text-sm font-medium text-gray-800">
            {t('orders.trackManage')}
          </p>
        </div>

        {/* Enhanced Filter Tabs */}
        <div className="animate-fadeInUp flex gap-2 overflow-x-auto pb-2" style={{ animationDelay: '100ms' }}>
          {statusFilters.map((filter) => (
            <button
              key={filter.value}
              onClick={() => {
                setStatusFilter(filter.value);
                setPage(1);
              }}
              className={`whitespace-nowrap rounded-xl px-4 py-2.5 text-sm font-bold transition-all transform hover:scale-105 ${
                statusFilter === filter.value
                  ? 'bg-gradient-to-r from-brand.green to-brand.greenDark text-gray-900 shadow-lg'
                  : 'bg-white/80 backdrop-blur border-2 border-gray-200 text-gray-700 hover:border-brand.green hover:shadow-md'
              }`}
            >
              {filter.label}
            </button>
          ))}
        </div>

        {/* Orders List */}
        {orders.length === 0 ? (
          <EmptyState
            icon={Package}
            title={t('orders.noOrders')}
            message={t('orders.noOrdersDesc')}
            action={{
              label: `🏥 ${t('orders.browseMedicines')}`,
              onClick: () => navigate('/medicines'),
            }}
          />
        ) : (
          <div className="space-y-4">
            {orders.map((order, idx) => {
              const firstItem = order.items?.[0];
              const remainingCount = (order.items?.length || 1) - 1;
              const statusConfig = statusBadgeMap[order.status] || statusBadgeMap.pending_approval;

              return (
                <div
                  key={order._id || order.id}
                  className="animate-fadeInUp"
                  style={{ animationDelay: `${200 + idx * 50}ms` }}
                >
                  <Card 
                    className={`overflow-hidden border-0 bg-gradient-to-br ${statusConfig.bg} shadow-lg hover:shadow-xl transition-all`}
                  >
                    <div className="border-b border-white/50 bg-gradient-to-r from-white/30 to-white/10 p-4">
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <div className="flex items-center gap-3">
                          <div className="p-2.5 rounded-lg bg-brand.green/20">
                            <Package className="h-5 w-5 text-brand.green font-bold" />
                          </div>
                          <div>
                            <p className="font-bold text-gray-900">
                              {t('orders.orderNum')}{order._id?.slice(-8) || order.id}
                            </p>
                            <p className="text-xs text-gray-800 flex items-center gap-1 mt-0.5 font-medium">
                              <Calendar className="h-3 w-3" />
                              {formatDate(order.createdAt || order.date)}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <Badge className={`${statusConfig.badge} border font-bold`}>
                            {statusConfig.label}
                          </Badge>
                          {order.safetyDecision && (
                            <Badge className={`${safetyBadgeMap[order.safetyDecision]?.badge || safetyBadgeMap.AUTO_APPROVE.badge} border font-bold`}>
                              {safetyBadgeMap[order.safetyDecision]?.label || order.safetyDecision}
                            </Badge>
                          )}
                          {order.deliveryType && (
                            <Badge className={`${deliveryTypeBadgeMap[order.deliveryType]?.badge || deliveryTypeBadgeMap.standard.badge} border font-bold`}>
                              {deliveryTypeBadgeMap[order.deliveryType]?.label || order.deliveryType}
                            </Badge>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="p-5">
                      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                        {/* Left: Items Info */}
                        <div className="flex-1 space-y-3">
                          {/* Items Preview */}
                          <div className="rounded-lg bg-white/60 p-3 border border-white/50">
                            <div className="flex items-center gap-3">
                              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-gradient-to-br from-brand.green to-brand.greenDark">
                                <Pill className="h-6 w-6 text-gray-900 font-bold" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="font-bold text-gray-900 truncate">
                                  {firstItem?.medicine?.name || firstItem?.medicineName || `💊 ${t('orders.medicineFallback')}`}
                                </p>
                                {remainingCount > 0 && (
                                  <p className="text-sm font-bold text-gray-800 mt-0.5">
                                    {t('orders.moreItems', { count: remainingCount })}
                                  </p>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Summary Info */}
                          <div className="grid grid-cols-2 gap-3">
                            <div className="rounded-lg bg-white/60 p-2.5 border border-white/50">
                              <p className="text-xs font-bold text-gray-800 uppercase">{t('orders.items')}</p>
                              <p className="text-lg font-bold text-gray-900 mt-1">{order.items?.length || 0}</p>
                            </div>
                            <div className="rounded-lg bg-white/60 p-2.5 border border-white/50">
                              <p className="text-xs font-bold text-gray-800 uppercase">{t('orders.totalAmount')}</p>
                              <p className="text-lg font-bold text-green-700 mt-1">
                                {formatCurrency(order.totalAmount || order.total)}
                              </p>
                            </div>
                          </div>
                        </div>

                        {/* Right: Actions */}
                        <div className="flex items-center gap-3 sm:flex-col sm:items-stretch">
                          <Button
                            onClick={() => navigate(`/orders/${order._id || order.id}`)}
                            className="bg-gradient-to-r from-brand.green to-brand.greenDark hover:from-brand.greenDark hover:to-brand.green text-gray-900 font-bold shadow-md whitespace-nowrap"
                            size="sm"
                          >
                            {t('orders.viewDetails')}
                            <ChevronRight className="ml-1 h-4 w-4" />
                          </Button>
                          {(order.invoiceUrl || order.status === 'payment_successful' || order.status === 'dispatched' || order.status === 'delivered') && (
                            <Button
                              onClick={() => navigate(`/invoice/${order._id || order.id}`)}
                              variant="outline"
                              className="bg-white/80 border-brand.blue text-brand.blue hover:bg-brand.blue hover:text-gray-900 font-bold shadow-md whitespace-nowrap"
                              size="sm"
                            >
                              <FileText className="mr-1 h-4 w-4" />
                              {t('orders.viewInvoice')}
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  </Card>
                </div>
              );
            })}
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="mt-8 animate-fadeInUp" style={{ animationDelay: `${200 + orders.length * 50}ms` }}>
            <Pagination
              currentPage={page}
              totalPages={totalPages}
              totalItems={totalItems}
              limit={limit}
              onPageChange={setPage}
            />
          </div>
        )}
      </div>
    </div>
  );
}


