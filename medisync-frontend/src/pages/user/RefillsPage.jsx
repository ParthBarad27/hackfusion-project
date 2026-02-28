import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Pill, Clock, CheckCircle2, X, Bell, ShoppingCart
} from 'lucide-react';
import { refillService } from '../../services/refill.service';
import { orderService } from '../../services/order.service';
import { paymentService } from '../../services/payment.service';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Tabs } from '../../components/ui/Tabs';
import { Spinner } from '../../components/ui/Spinner';
import { EmptyState } from '../../components/ui/EmptyState';
import { formatDate } from '../../utils/format';
import { RAZORPAY_KEY } from '../../lib/constants';
import toast from 'react-hot-toast';

const getUrgencyStyle = (daysRemaining) => {
  if (daysRemaining <= 1) {
    return {
      badgeClass: 'bg-red-100 text-red-700',
      badgeText: daysRemaining === 1 ? '1 day left!' : 'Due today!',
      barColor: 'bg-red-500',
    };
  }
  if (daysRemaining <= 3) {
    return {
      badgeClass: 'bg-orange-100 text-orange-700',
      badgeText: `${daysRemaining} days left`,
      barColor: 'bg-orange-500',
    };
  }
  if (daysRemaining <= 5) {
    return {
      badgeClass: 'bg-yellow-100 text-yellow-700',
      badgeText: `${daysRemaining} days left`,
      barColor: 'bg-yellow-500',
    };
  }
  return {
    badgeClass: 'bg-green-100 text-green-700',
    badgeText: `${daysRemaining} days left`,
    barColor: 'bg-green-500',
  };
};

export default function RefillsPage() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState('predictions');

  // Fetch predictions
  const { data: predictions, isLoading: predictionsLoading } = useQuery({
    queryKey: ['refill-predictions'],
    queryFn: refillService.getPredictions,
  });

  // Fetch notifications
  const { data: notifications } = useQuery({
    queryKey: ['refill-notifications'],
    queryFn: refillService.getNotifications,
  });

  // Fetch history
  const { data: history } = useQuery({
    queryKey: ['refill-history'],
    queryFn: refillService.getHistory,
  });

  // Accept refill mutation
  const acceptMutation = useMutation({
    mutationFn: refillService.accept,
    onSuccess: () => {
      queryClient.invalidateQueries(['refill-predictions']);
      queryClient.invalidateQueries(['refill-history']);
      toast.success('Refill order placed successfully');
    },
  });

  // Snooze refill mutation
  const snoozeMutation = useMutation({
    mutationFn: refillService.snooze,
    onSuccess: () => {
      queryClient.invalidateQueries(['refill-predictions']);
      toast.success('Reminder snoozed for 2 days');
    },
  });

  // Dismiss refill mutation
  const dismissMutation = useMutation({
    mutationFn: refillService.dismiss,
    onSuccess: () => {
      queryClient.invalidateQueries(['refill-predictions']);
      toast.success('Refill reminder dismissed');
    },
  });

  // Reorder with payment mutation
  const reorderWithPaymentMutation = useMutation({
    mutationFn: async (prediction) => {
      // Create order from refill prediction
      const orderData = {
        items: [
          {
            medicineId: prediction.medicineId,
            quantity: prediction.quantitySuggested || 1,
          },
        ],
        deliveryOption: 'standard',
      };
      
      const orderResponse = await orderService.create(orderData);
      const order = orderResponse.data?.order || orderResponse.order;
      
      // Create Razorpay order
      const paymentOrder = await paymentService.createOrder(order._id);
      
      return { order, paymentOrder, prediction };
    },
    onSuccess: ({ order, paymentOrder, prediction }) => {
      // Load Razorpay script if not loaded
      if (!window.Razorpay) {
        const script = document.createElement('script');
        script.src = 'https://checkout.razorpay.com/v1/checkout.js';
        script.async = true;
        document.body.appendChild(script);
        script.onload = () => initiateRazorpayPayment(order, paymentOrder, prediction);
      } else {
        initiateRazorpayPayment(order, paymentOrder, prediction);
      }
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || 'Failed to create order');
    },
  });

  const initiateRazorpayPayment = (order, paymentOrder, prediction) => {
    const options = {
      key: RAZORPAY_KEY,
      amount: paymentOrder.amount,
      currency: paymentOrder.currency,
      name: 'MediSync Pharmacy',
      description: 'Refill Order Payment',
      order_id: paymentOrder.id,
      handler: async (response) => {
        try {
          await paymentService.verifyPayment({
            orderId: order._id,
            razorpay_order_id: response.razorpay_order_id,
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_signature: response.razorpay_signature,
          });
          
          // Accept the refill prediction
          await refillService.accept(prediction._id);
          
          queryClient.invalidateQueries(['refill-predictions']);
          queryClient.invalidateQueries(['refill-history']);
          queryClient.invalidateQueries(['orders']);
          
          toast.success('Payment successful! Order placed.');
        } catch (error) {
          toast.error('Payment verification failed');
        }
      },
      prefill: {
        name: order.userId?.name || '',
        email: order.userId?.email || '',
        contact: order.userId?.phone || '',
      },
      theme: {
        color: '#10b981',
      },
      modal: {
        ondismiss: () => {
          toast.error('Payment cancelled');
        },
      },
    };

    const razorpay = new window.Razorpay(options);
    razorpay.open();
  };

  const tabs = [
    { id: 'predictions', label: 'Predictions', icon: Clock },
    { id: 'reminders', label: 'Reminders', icon: Bell },
    { id: 'history', label: 'History', icon: CheckCircle2 },
  ];

  const predictionsList = Array.isArray(predictions?.data?.predictions)
    ? predictions.data.predictions
    : Array.isArray(predictions?.predictions)
      ? predictions.predictions
      : [];
  const notificationsList = Array.isArray(notifications?.data?.notifications)
    ? notifications.data.notifications
    : Array.isArray(notifications?.notifications)
      ? notifications.notifications
      : [];
  const historyList = Array.isArray(history?.data?.history)
    ? history.data.history
    : Array.isArray(history?.history)
      ? history.history
      : [];

  if (predictionsLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="mb-6 font-['Fraunces'] text-3xl font-bold text-brand.blue border-b-4 border-brand.green pb-4">
        Medication Refills
      </h1>

      <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

      <div className="mt-6">
        {/* PREDICTIONS TAB */}
        {activeTab === 'predictions' && (
          <div className="space-y-4">
            {predictionsList.length === 0 ? (
              <EmptyState
                icon={Pill}
                title="No refills needed"
                message="You're all set! We'll notify you when it's time to refill your medications."
              />
            ) : (
              predictionsList.map((prediction) => {
                const daysRemaining = prediction.daysRemaining || 7;
                const totalDays = prediction.totalDays || 30;
                const urgency = getUrgencyStyle(daysRemaining);
                const progressPercent = Math.max(0, (daysRemaining / totalDays) * 100);

                return (
                  <Card key={prediction._id} className="p-5 animate-fade-in">
                    <div className="space-y-4">
                      {/* Header */}
                      <div className="flex items-start justify-between">
                        <div className="flex items-start gap-3">
                          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-brand.blue/10">
                            <Pill className="h-6 w-6 text-brand.blue" />
                          </div>
                          <div>
                            <h3 className="font-semibold text-gray-900">
                              {prediction.medicine?.name || prediction.medicineName}
                            </h3>
                            {prediction.isChronic && (
                              <Badge variant="secondary" className="mt-1 bg-purple-100 text-purple-700">
                                Regular Medication
                              </Badge>
                            )}
                          </div>
                        </div>
                        <Badge className={urgency.badgeClass}>
                          {urgency.badgeText}
                        </Badge>
                      </div>

                      {/* Progress Bar */}
                      <div>
                        <div className="mb-1 flex justify-between text-sm">
                          <span className="text-gray-600">Days of supply remaining</span>
                          <span className="font-medium">{daysRemaining} days</span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-gray-200">
                          <div
                            className={`h-full transition-all ${urgency.barColor}`}
                            style={{ width: `${progressPercent}%` }}
                          />
                        </div>
                      </div>

                      {/* Last Order Info */}
                      {prediction.lastOrder && (
                        <p className="text-sm text-gray-600">
                          Last ordered: {formatDate(prediction.lastOrder.date)} •{' '}
                          Qty: {prediction.lastOrder.quantity}
                        </p>
                      )}

                      {/* Velocity */}
                      {prediction.velocity && (
                        <p className="text-sm text-gray-600">
                          Usage rate: {prediction.velocity.toFixed(1)} units/day
                        </p>
                      )}

                      {/* Actions */}
                      <div className="flex flex-col gap-2">
                        <div className="flex gap-2">
                          <Button
                            variant="success"
                            size="sm"
                            onClick={() => reorderWithPaymentMutation.mutate(prediction)}
                            loading={reorderWithPaymentMutation.isPending}
                            icon={ShoppingCart}
                            className="flex-1"
                          >
                            Order & Pay Now
                          </Button>
                        </div>
                        <div className="flex gap-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => snoozeMutation.mutate(prediction._id)}
                            loading={snoozeMutation.isPending}
                            className="flex-1"
                          >
                            Snooze 2 Days
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-red-600 hover:bg-red-50 flex-1"
                            onClick={() => dismissMutation.mutate(prediction._id)}
                            loading={dismissMutation.isPending}
                          >
                            Dismiss
                          </Button>
                        </div>
                      </div>
                    </div>
                  </Card>
                );
              })
            )}
          </div>
        )}

        {/* REMINDERS TAB */}
        {activeTab === 'reminders' && (
          <div className="space-y-4">
            {notificationsList.length === 0 ? (
              <EmptyState
                icon={Bell}
                title="No active reminders"
                message="You don't have any medication reminders at the moment."
              />
            ) : (
              notificationsList.map((reminder) => (
                <Card key={reminder._id} className="p-4">
                  <div className="flex items-start justify-between">
                    <div className="flex items-start gap-3">
                      <Bell className="h-5 w-5 text-brand.blue" />
                      <div>
                        <p className="font-medium text-gray-900">{reminder.message}</p>
                        <p className="text-sm text-gray-600">
                          {formatDate(reminder.scheduledFor)}
                        </p>
                      </div>
                    </div>
                    <Badge variant={reminder.type === 'urgent' ? 'danger' : 'warning'}>
                      {reminder.type}
                    </Badge>
                  </div>
                </Card>
              ))
            )}
          </div>
        )}

        {/* HISTORY TAB */}
        {activeTab === 'history' && (
          <div className="space-y-4">
            {historyList.length === 0 ? (
              <EmptyState
                icon={CheckCircle2}
                title="No refill history"
                message="Your refill history will appear here once you start ordering."
              />
            ) : (
              historyList.map((item) => (
                <Card key={item._id} className="p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <CheckCircle2 className="h-5 w-5 text-green-500" />
                      <div>
                        <p className="font-medium text-gray-900">
                          {item.medicine?.name || item.medicineName}
                        </p>
                        <p className="text-sm text-gray-600">
                          Refilled on {formatDate(item.refillDate)} • Qty: {item.quantity}
                        </p>
                      </div>
                    </div>
                    <Badge variant="success">Completed</Badge>
                  </div>
                </Card>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}

