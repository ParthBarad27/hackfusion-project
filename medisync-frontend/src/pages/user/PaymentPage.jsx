import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useQuery, useMutation } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  CheckCircle2,
  Lock,
  Pill,
  Package,
  ShoppingBag,
  AlertCircle,
  MessageCircle,
  Send,
} from 'lucide-react';
import { orderService } from '../../services/order.service';
import { paymentService } from '../../services/payment.service';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Spinner } from '../../components/ui/Spinner';
import useAuthStore from '../../stores/authStore';
import { RAZORPAY_KEY } from '../../lib/constants';
import { formatCurrency } from '../../utils/format';

const loadRazorpayScript = () => {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
};

export default function PaymentPage() {
  const { orderId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const [paymentSuccess, setPaymentSuccess] = useState(false);
  const [paymentCancelled, setPaymentCancelled] = useState(false);
  const [processingPayment, setProcessingPayment] = useState(false);
  const [sendingInvoice, setSendingInvoice] = useState(false);

  // Fetch order details
  const { data: order, isLoading: orderLoading } = useQuery({
    queryKey: ['order', orderId],
    queryFn: () => orderService.getById(orderId),
    enabled: !!orderId,
  });

  // Fetch payment status (only after payment is created)
  const { data: paymentStatus } = useQuery({
    queryKey: ['payment-status', orderId],
    queryFn: () => paymentService.getPaymentStatus(orderId),
    enabled: false, // Disable by default - only fetch after payment is created
    retry: 2,
  });

  // Create Razorpay order mutation
  const createOrderMutation = useMutation({
    mutationFn: () => paymentService.createOrder(orderId),
  });

  // Verify payment mutation
  const verifyPaymentMutation = useMutation({
    mutationFn: (paymentData) => paymentService.verifyPayment(paymentData),
    onSuccess: () => {
      setPaymentSuccess(true);
      setProcessingPayment(false);
    },
    onError: () => {
      setProcessingPayment(false);
      alert('Payment verification failed. Please contact support.');
    },
  });

  const handlePayment = async () => {
    if (!RAZORPAY_KEY) {
      alert('Payment gateway not configured');
      return;
    }

    setProcessingPayment(true);

    // Load Razorpay script
    const scriptLoaded = await loadRazorpayScript();
    if (!scriptLoaded) {
      alert('Failed to load payment gateway');
      setProcessingPayment(false);
      return;
    }

    try {
      // Create Razorpay order
      const createOrderResponse = await createOrderMutation.mutateAsync();
      const paymentData = createOrderResponse?.data || createOrderResponse;
      const razorpayOrderId = paymentData?.razorpayOrderId;
      const amount = paymentData?.amount;
      const amountInPaise = typeof amount === 'number' ? Math.round(amount * 100) : undefined;

      if (!razorpayOrderId || !amountInPaise) {
        setProcessingPayment(false);
        alert('Payment gateway initialization failed. Please try again.');
        return;
      }

      const options = {
        key: RAZORPAY_KEY,
        amount: amountInPaise, // in paise
        currency: 'INR',
        name: 'KlugMed',
        description: `Medicine Order ${orderId}`,
        order_id: razorpayOrderId,
        prefill: {
          name: user?.name || '',
          email: user?.email || '',
          contact: user?.phone || '',
        },
        theme: {
          color: '#117cec',
        },
        handler: async (response) => {
          // Log raw response for debugging missing fields
          console.log('💳 [RAZORPAY] Checkout response:', response);

          if (!response?.razorpay_payment_id || !response?.razorpay_signature) {
            setProcessingPayment(false);
            alert('Payment did not complete. Please try again.');
            return;
          }

          // Verify payment on backend
          await verifyPaymentMutation.mutateAsync({
            razorpay_order_id: response.razorpay_order_id || razorpayOrderId,
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_signature: response.razorpay_signature,
            orderId,
          });
        },
        modal: {
          ondismiss: () => {
            setPaymentCancelled(true);
            setProcessingPayment(false);
          },
        },
      };

      const razorpay = new window.Razorpay(options);
      razorpay.open();
    } catch (error) {
      console.error('Payment error:', error);
      setProcessingPayment(false);
      alert('Failed to initiate payment');
    }
  };

  // Send invoice to WhatsApp via n8n webhook
  const handleSendInvoiceToWhatsApp = async () => {
    setSendingInvoice(true);
    try {
      // Call backend API to send invoice via WhatsApp
      const response = await orderService.sendInvoiceToWhatsApp(orderId);
      
      if (response?.orderId) {
        toast.success('Invoice sent to WhatsApp successfully!');
      } else {
        toast.error('Failed to send invoice. Please try again.');
      }
    } catch (error) {
      console.error('Error sending invoice:', error);
      toast.error(error?.response?.data?.message || 'Error sending invoice to WhatsApp');
    } finally {
      setSendingInvoice(false);
    }
  };

  if (orderLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  // Payment Success State
  if (paymentSuccess || paymentStatus?.status === 'completed') {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-white">
        <div className="w-full max-w-md space-y-6 px-4 text-center">
          <div className="flex justify-center">
            <div className="flex h-20 w-20 items-center justify-center rounded-full bg-brand.green animate-scaleIn">
              <CheckCircle2 className="h-12 w-12 text-black" />
            </div>
          </div>

          <div>
            <h1 className="mb-2 font-['Fraunces'] text-3xl font-bold text-gray-900">
              Payment Successful!
            </h1>
            <p className="text-gray-600">
              Your order has been confirmed and will be delivered soon.
            </p>
          </div>

          <div className="rounded-xl bg-gray-50 p-4">
            <div className="mb-1 text-sm text-gray-600">Order ID</div>
            <div className="font-mono text-lg font-semibold text-gray-900">
              #{orderId}
            </div>
            <div className="mt-3 text-sm text-gray-600">Amount Paid</div>
            <div className="text-2xl font-bold text-brand.blue">
              {formatCurrency(order.totalAmount)}
            </div>
          </div>

          <div className="space-y-3">
            <Button
              variant="primary"
              fullWidth
              icon={MessageCircle}
              onClick={handleSendInvoiceToWhatsApp}
              disabled={sendingInvoice}
              loading={sendingInvoice}
              className="bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700 text-white font-bold shadow-lg"
            >
              {sendingInvoice ? 'Sending to WhatsApp...' : 'Send Invoice to WhatsApp'}
            </Button>
            <Button
              variant="secondary"
              fullWidth
              icon={Package}
              onClick={() => navigate(`/orders/${orderId}`)}
            >
              Track Order
            </Button>
            <Button
              variant="ghost"
              fullWidth
              icon={ShoppingBag}
              onClick={() => navigate('/medicines')}
            >
              Continue Shopping
            </Button>
            <Button
              variant="ghost"
              fullWidth
              icon={Package}
              onClick={() => navigate('/orders')}
              className="border border-gray-200 text-gray-700 hover:bg-gray-50 font-semibold"
            >
              📋 View All My Orders
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // Two Column Payment Page
  const subtotal =
    order.subtotal ??
    (order.items?.reduce((sum, item) => sum + (item.price || 0) * (item.quantity || 0), 0) || 0);
  const gst = order.gst ?? (subtotal * 0.12);
  const delivery = order.deliveryCharge ?? 0;
  const total = order.total ?? (subtotal + gst + delivery);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="mb-6 font-['Fraunces'] text-2xl font-bold text-gray-900">
        Checkout
      </h1>

      <div className="grid gap-8 lg:grid-cols-2">
        {/* LEFT: Order Summary */}
        <div>
          <Card>
            <div>
              <h2 className="mb-1 text-lg font-semibold text-gray-900">
                Order Summary
              </h2>
              <p className="text-sm text-gray-600 mb-4">
                Total Items: <span className="font-bold text-brand.blue">{order.items?.reduce((sum, item) => sum + (item.quantity || 1), 0) || 0}</span>
              </p>
            </div>

            {/* Items */}
            <div className="space-y-3 border-b pb-4">
              {order.items?.map((item) => (
                <div key={item._id} className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-brand.blue/10">
                      <Pill className="h-5 w-5 text-brand.blue" />
                    </div>
                    <div>
                      <p className="font-medium text-gray-900">
                        {item.medicine?.name || item.medicineName}
                      </p>
                      <p className="text-sm text-gray-500">Qty: {item.quantity}</p>
                    </div>
                  </div>
                  <p className="font-semibold text-gray-900">
                    {formatCurrency(item.totalPrice)}
                  </p>
                </div>
              ))}
            </div>

            {/* Pricing Breakdown */}
            <div className="space-y-2 border-b py-4">
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Subtotal</span>
                <span>{formatCurrency(subtotal)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">GST (12%)</span>
                <span>{formatCurrency(gst)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-600">Delivery Charges</span>
                <span>{formatCurrency(delivery)}</span>
              </div>
            </div>

            <div className="flex justify-between pt-4 text-lg font-bold">
              <span>Total</span>
              <span className="text-brand.blue">{formatCurrency(total)}</span>
            </div>

            {/* Notification Schedule */}
            {order.notificationPreferences && (
              <div className="mt-6 rounded-lg bg-blue-50 p-4">
                <p className="mb-2 text-sm font-semibold text-gray-900">
                  Your medication reminders:
                </p>
                <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-gray-700">
                  {order.notificationPreferences.morning && (
                    <div className="flex items-center gap-1">
                      <span>🌅</span>
                      <span>Morning: 8:15 AM</span>
                    </div>
                  )}
                  {order.notificationPreferences.noon && (
                    <div className="flex items-center gap-1">
                      <span>🌞</span>
                      <span>Noon: 1:15 PM</span>
                    </div>
                  )}
                  {order.notificationPreferences.evening && (
                    <div className="flex items-center gap-1">
                      <span>🌙</span>
                      <span>Evening: 8:15 PM</span>
                    </div>
                  )}
                </div>
              </div>
            )}
          </Card>
        </div>

        {/* RIGHT: Payment */}
        <div>
          <Card>
            <div className="mb-6 flex items-center gap-2">
              <Lock className="h-5 w-5 text-green-600" />
              <h2 className="text-lg font-semibold text-gray-900">
                Secure Checkout
              </h2>
            </div>

            <div className="mb-6">
              <p className="mb-1 text-sm text-gray-600">Order Total</p>
              <p className="text-3xl font-bold text-brand.blue">
                {formatCurrency(total)}
              </p>
            </div>

            {paymentCancelled && (
              <div className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
                Payment was cancelled. Please try again.
              </div>
            )}

            <Button
              variant="primary"
              fullWidth
              size="lg"
              onClick={handlePayment}
              disabled={processingPayment || order.paymentStatus === 'completed'}
              loading={processingPayment}
              icon={Lock}
              className="mt-2 mb-4 text-lg font-bold"
            >
              {processingPayment ? 'Processing...' : `Pay ${formatCurrency(total)}`}
            </Button>

            {/* Trust Badges */}
            <div className="mt-6 flex items-center justify-center gap-4 border-t pt-4 text-xs text-gray-500">
              <div className="flex items-center gap-1">
                <Lock className="h-3 w-3" />
                <span>SSL Secured</span>
              </div>
              <div className="h-3 w-px bg-gray-300" />
              <div>Rozarpay Protected</div>
              <div className="h-3 w-px bg-gray-300" />
              <div>256-bit Encryption</div>
            </div>

            {/* Cancel Order */}
            {order.status === 'pending_payment' && (
              <div className="mt-4 text-center">
                <button
                  type="button"
                  onClick={() => navigate('/orders')}
                  className="text-sm text-gray-500 underline hover:text-gray-700"
                >
                  Cancel Order
                </button>
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}


