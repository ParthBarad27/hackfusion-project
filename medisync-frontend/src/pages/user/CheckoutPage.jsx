import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import {
  ShoppingBag,
  MapPin,
  Phone,
  User,
  Home,
  Truck,
  CreditCard,
  Lock,
  CheckCircle2,
  Zap,
  Clock,
  Package,
  ArrowRight,
  AlertCircle,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { Button, Card, Badge, Spinner } from '../../components/ui';
import { MedicinesBackground } from '../../components/ui';
import { orderService } from '../../services/order.service';
import useCartStore from '../../stores/cartStore';
import useAuthStore from '../../stores/authStore';
import { formatCurrency } from '../../utils/format';

const DELIVERY_OPTIONS = [
  {
    id: 'standard',
    name: 'Standard Delivery',
    icon: Package,
    time: '3-5 business days',
    price: 0,
    description: 'Free standard shipping',
  },
  {
    id: 'express',
    name: 'Express Delivery',
    icon: Truck,
    time: '1-2 business days',
    price: 50,
    description: 'Fast delivery at your doorstep',
  },
  {
    id: 'urgent',
    name: 'Same Day Delivery',
    icon: Zap,
    time: 'Within 24 hours',
    price: 100,
    description: 'Emergency medicine delivery',
  },
];

const PAYMENT_METHODS = [
  {
    id: 'razorpay',
    name: 'Razorpay',
    icon: CreditCard,
    description: 'Pay with UPI, Cards, Wallets',
    recommended: true,
  },
];

export default function CheckoutPage() {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const { items, getTotal, clearCart, getUnfulfilledPrescriptionMedicines } = useCartStore();
  const subtotal = getTotal();

  const [deliveryOption, setDeliveryOption] = useState('standard');
  const [paymentMethod, setPaymentMethod] = useState('razorpay');
  const [shippingAddress, setShippingAddress] = useState({
    street: user?.address || '',
    city: user?.city || '',
    state: user?.state || '',
    pincode: user?.pincode || '',
    phone: user?.phone || '',
  });

  const selectedDelivery = DELIVERY_OPTIONS.find((opt) => opt.id === deliveryOption);
  const deliveryCharge = selectedDelivery?.price || 0;
  const tax = subtotal * 0.05;
  const total = subtotal + deliveryCharge + tax;

  // Create order mutation
  const createOrderMutation = useMutation({
    mutationFn: (orderData) => orderService.create(orderData),
    onSuccess: (response) => {
      // Order created successfully
      const orderId = response?.data?._id || response?.order?._id || response?._id;
      
      if (!orderId) {
        console.error('Order response:', response);
        toast.error('Order created but ID not found');
        return;
      }

      toast.success('Order placed successfully!');
      clearCart();

      // Navigate to payment page if not COD
      if (paymentMethod === 'razorpay') {
        navigate(`/payments/${orderId}`);
      } else {
        // For COD, go to order confirmation
        navigate(`/orders/${orderId}`);
      }
    },
    onError: (error) => {
      console.error('Order creation error:', error);
      toast.error(
        error?.response?.data?.message || 'Failed to place order. Please try again.'
      );
    },
  });

  const handlePlaceOrder = () => {
    // Validation
    if (items.length === 0) {
      toast.error('Your cart is empty');
      return;
    }

    if (!shippingAddress.street || !shippingAddress.city || !shippingAddress.pincode) {
      toast.error('Please fill in all address fields');
      return;
    }

    // Check for invalid medicine IDs (sample data)
    const hasInvalidIds = items.some(item => {
      const id = item._id || item.id;
      return !id || id.toString().startsWith('med-') || id.toString().startsWith('MED');
    });

    if (hasInvalidIds) {
      toast.error('Your cart contains invalid items. Please clear your cart and add medicines again from the catalog.');
      return;
    }

    // Prepare order data
    const orderData = {
      items: items.map((item) => ({
        medicineId: item._id || item.id,
        quantity: item.quantity,
        price: item.price,
      })),
      shippingAddress: {
        street: shippingAddress.street,
        city: shippingAddress.city,
        state: shippingAddress.state,
        pincode: shippingAddress.pincode,
      },
      contactPhone: shippingAddress.phone,
      deliveryOption: deliveryOption,
      paymentMethod: paymentMethod,
    };

    createOrderMutation.mutate(orderData);
  };

  if (items.length === 0) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-brand.white via-brand.blue/5 to-brand.green/5 flex items-center justify-center p-6">
        <Card className="max-w-md w-full p-8 text-center">
          <div className="mb-4 inline-flex p-4 rounded-full bg-yellow-100">
            <AlertCircle className="h-8 w-8 text-yellow-600" />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Cart is Empty</h2>
          <p className="text-gray-600 mb-6">
            Add items to your cart before checking out
          </p>
          <Button onClick={() => navigate('/medicines')} className="w-full">
            Browse Medicines
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-brand.white via-brand.blue/5 to-brand.green/5">
      {/* Background */}
      <div className="absolute inset-0 -z-10">
        <MedicinesBackground intensity="low" />
      </div>

      {/* Header */}
      <section className="relative overflow-hidden bg-gradient-to-br from-brand.green via-brand.greenDark to-brand.blue pt-12 pb-16">
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute top-10 right-10 w-80 h-80 bg-white/15 rounded-full blur-3xl animate-float" />
          <div className="absolute bottom-10 left-10 w-72 h-72 bg-brand.blue/10 rounded-full blur-3xl animate-float" style={{ animationDelay: '2s' }} />
        </div>

        <div className="relative z-10 mx-auto max-w-7xl px-4">
          <div className="animate-fadeInUp">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-3 rounded-full bg-white/20 backdrop-blur">
                <ShoppingBag className="h-6 w-6 text-gray-900" />
              </div>
              <Badge className="bg-white/90 text-brand.blue border-white/30 backdrop-blur">
                Secure Checkout
              </Badge>
            </div>
            <h1 className="text-5xl lg:text-6xl font-black text-gray-900 mb-3">
              Complete Your Order
            </h1>
            <p className="text-lg text-gray-700">
              Review your order and enter delivery details
            </p>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <div className="relative z-0 mx-auto max-w-7xl px-4 py-12">
        <div className="grid gap-8 lg:grid-cols-[1fr_420px]">
          {/* Left Column - Forms */}
          <div className="space-y-6">
            {/* Shipping Address */}
            <Card className="overflow-hidden border-0 bg-white/95 backdrop-blur shadow-lg animate-fadeInUp">
              <div className="border-b border-gray-200/50 bg-gradient-to-r from-brand.green/10 to-brand.blue/10 p-6">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-brand.green/20">
                    <MapPin className="h-5 w-5 text-brand.green" />
                  </div>
                  <h2 className="text-xl font-bold text-gray-900">Delivery Address</h2>
                </div>
              </div>

              <div className="p-6 space-y-4">
                <div>
                  <label className="block text-sm font-bold text-gray-700 mb-2">
                    Street Address *
                  </label>
                  <input
                    type="text"
                    value={shippingAddress.street}
                    onChange={(e) => setShippingAddress({ ...shippingAddress, street: e.target.value })}
                    placeholder="123 Main Street, Apartment 4B"
                    className="w-full px-4 py-3 rounded-lg border-2 border-gray-200 focus:border-brand.green focus:ring-2 focus:ring-brand.green/20 transition-all"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-2">
                      City *
                    </label>
                    <input
                      type="text"
                      value={shippingAddress.city}
                      onChange={(e) => setShippingAddress({ ...shippingAddress, city: e.target.value })}
                      placeholder="Mumbai"
                      className="w-full px-4 py-3 rounded-lg border-2 border-gray-200 focus:border-brand.green focus:ring-2 focus:ring-brand.green/20 transition-all"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-2">
                      State
                    </label>
                    <input
                      type="text"
                      value={shippingAddress.state}
                      onChange={(e) => setShippingAddress({ ...shippingAddress, state: e.target.value })}
                      placeholder="Maharashtra"
                      className="w-full px-4 py-3 rounded-lg border-2 border-gray-200 focus:border-brand.green focus:ring-2 focus:ring-brand.green/20 transition-all"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-2">
                      Pincode *
                    </label>
                    <input
                      type="text"
                      value={shippingAddress.pincode}
                      onChange={(e) => setShippingAddress({ ...shippingAddress, pincode: e.target.value })}
                      placeholder="400001"
                      className="w-full px-4 py-3 rounded-lg border-2 border-gray-200 focus:border-brand.green focus:ring-2 focus:ring-brand.green/20 transition-all"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-2">
                      Phone *
                    </label>
                    <input
                      type="tel"
                      value={shippingAddress.phone}
                      onChange={(e) => setShippingAddress({ ...shippingAddress, phone: e.target.value })}
                      placeholder="+91 9876543210"
                      className="w-full px-4 py-3 rounded-lg border-2 border-gray-200 focus:border-brand.green focus:ring-2 focus:ring-brand.green/20 transition-all"
                    />
                  </div>
                </div>
              </div>
            </Card>

            {/* Delivery Options */}
            <Card className="overflow-hidden border-0 bg-white/95 backdrop-blur shadow-lg animate-fadeInUp" style={{ animationDelay: '100ms' }}>
              <div className="border-b border-gray-200/50 bg-gradient-to-r from-brand.green/10 to-brand.blue/10 p-6">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-brand.blue/20">
                    <Truck className="h-5 w-5 text-brand.blue" />
                  </div>
                  <h2 className="text-xl font-bold text-gray-900">Delivery Speed</h2>
                </div>
              </div>

              <div className="p-6 space-y-3">
                {DELIVERY_OPTIONS.map((option) => {
                  const Icon = option.icon;
                  const isSelected = deliveryOption === option.id;

                  return (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => setDeliveryOption(option.id)}
                      className={`w-full text-left p-4 rounded-xl border-2 transition-all ${
                        isSelected
                          ? 'border-brand.green bg-brand.green/10 shadow-md'
                          : 'border-gray-200 hover:border-brand.green/50 hover:bg-gray-50'
                      }`}
                    >
                      <div className="flex items-center gap-4">
                        <div
                          className={`p-3 rounded-lg ${
                            isSelected ? 'bg-brand.green text-gray-900' : 'bg-gray-100 text-gray-600'
                          }`}
                        >
                          <Icon className="h-5 w-5" />
                        </div>

                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            <p className="font-bold text-gray-900">{option.name}</p>
                            {isSelected && (
                              <CheckCircle2 className="h-5 w-5 text-brand.green" />
                            )}
                          </div>
                          <p className="text-sm text-gray-600">{option.description}</p>
                          <p className="text-sm font-semibold text-brand.blue mt-1">
                            <Clock className="h-3 w-3 inline mr-1" />
                            {option.time}
                          </p>
                        </div>

                        <div className="text-right">
                          <p className="text-2xl font-black text-brand.green">
                            {option.price === 0 ? 'FREE' : `₹${option.price}`}
                          </p>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </Card>

            {/* Prescription Warning Alert */}
            {getUnfulfilledPrescriptionMedicines().length > 0 && (
              <Card className="overflow-hidden border-0 bg-orange-50/95 backdrop-blur shadow-lg animate-fadeInUp border-2 border-orange-300" style={{ animationDelay: '150ms' }}>
                <div className="p-6 flex gap-4">
                  <div className="flex-shrink-0">
                    <AlertCircle className="h-6 w-6 text-orange-600 mt-0.5" />
                  </div>
                  <div className="flex-1">
                    <h3 className="text-lg font-bold text-orange-900 mb-2">
                      Prescription Required
                    </h3>
                    <p className="text-orange-800 mb-3">
                      The following medicines require a prescription:
                    </p>
                    <div className="space-y-2 mb-4">
                      {getUnfulfilledPrescriptionMedicines().map((medicine) => (
                        <div key={medicine._id || medicine.id} className="flex items-center gap-2 text-orange-800">
                          <span className="inline-block w-1.5 h-1.5 rounded-full bg-orange-600"></span>
                          <span className="font-semibold">{medicine.name}</span>
                        </div>
                      ))}
                    </div>
                    <p className="text-sm text-orange-700 italic">
                      Please go back and upload prescriptions for these medicines before proceeding with payment.
                    </p>
                  </div>
                </div>
              </Card>
            )}

            {/* Payment Method */}
            <Card className="overflow-hidden border-0 bg-white/95 backdrop-blur shadow-lg animate-fadeInUp" style={{ animationDelay: '200ms' }}>
              <div className="border-b border-gray-200/50 bg-gradient-to-r from-brand.green/10 to-brand.blue/10 p-6">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-purple-500/20">
                    <CreditCard className="h-5 w-5 text-purple-600" />
                  </div>
                  <h2 className="text-xl font-bold text-gray-900">Payment Method</h2>
                </div>
              </div>

              <div className="p-6 space-y-3">
                {PAYMENT_METHODS.map((method) => {
                  const Icon = method.icon;
                  const isSelected = paymentMethod === method.id;

                  return (
                    <button
                      key={method.id}
                      type="button"
                      onClick={() => setPaymentMethod(method.id)}
                      className={`w-full text-left p-4 rounded-xl border-2 transition-all ${
                        isSelected
                          ? 'border-brand.green bg-brand.green/10 shadow-md'
                          : 'border-gray-200 hover:border-brand.green/50 hover:bg-gray-50'
                      }`}
                    >
                      <div className="flex items-center gap-4">
                        <div
                          className={`p-3 rounded-lg ${
                            isSelected ? 'bg-brand.green text-gray-900' : 'bg-gray-100 text-gray-600'
                          }`}
                        >
                          <Icon className="h-5 w-5" />
                        </div>

                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            <p className="font-bold text-gray-900">{method.name}</p>
                            {method.recommended && (
                              <Badge className="bg-brand.green text-gray-900 text-xs">
                                Recommended
                              </Badge>
                            )}
                            {isSelected && (
                              <CheckCircle2 className="h-5 w-5 text-brand.green ml-auto" />
                            )}
                          </div>
                          <p className="text-sm text-gray-600">{method.description}</p>
                        </div>
                      </div>
                    </button>
                  );
                })}

                <div className="flex items-center gap-2 justify-center p-3 rounded-lg bg-blue-50/50 border border-blue-100/50 mt-4">
                  <Lock className="h-4 w-4 text-blue-600" />
                  <span className="text-xs font-semibold text-blue-700">
                    All payments are secure and encrypted
                  </span>
                </div>
              </div>
            </Card>
          </div>

          {/* Right Column - Order Summary */}
          <div className="h-fit sticky top-24 animate-fadeInUp" style={{ animationDelay: '300ms' }}>
            <Card className="overflow-hidden border-0 bg-white/95 backdrop-blur shadow-xl p-0">
              {/* Header */}
              <div className="border-b border-gray-200/50 bg-gradient-to-r from-purple-500/10 to-pink-500/10 p-6">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-purple-500/20">
                    <Package className="h-5 w-5 text-purple-600" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-gray-900">Order Summary</h2>
                    <p className="text-sm text-gray-600 mt-1">
                      Total Items: <span className="font-bold text-brand.blue">{items.reduce((sum, item) => sum + item.quantity, 0)}</span>
                    </p>
                  </div>
                </div>
              </div>

              {/* Order Items */}
              <div className="p-6 space-y-4 max-h-64 overflow-y-auto">
                {items.map((item) => (
                  <div key={item._id || item.id} className="flex gap-3 pb-3 border-b border-gray-100">
                    <div className="h-16 w-16 flex-shrink-0 rounded-lg overflow-hidden bg-gray-100">
                      <img
                        src={item.image || '/images/medicines-palm-hand.jpg'}
                        alt={item.name}
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-gray-900 truncate">{item.name}</p>
                      <p className="text-sm text-gray-600">Qty: {item.quantity}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-gray-900">
                        ₹{(item.price * item.quantity).toFixed(2)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              {/* Price Breakdown */}
              <div className="p-6 space-y-3 border-t border-gray-200/50">
                <div className="flex justify-between items-center">
                  <span className="text-gray-700">Subtotal</span>
                  <span className="font-bold text-gray-900">{formatCurrency(subtotal)}</span>
                </div>

                <div className="flex justify-between items-center">
                  <span className="text-gray-700">Delivery ({selectedDelivery?.name})</span>
                  <span className="font-bold text-brand.green">
                    {deliveryCharge === 0 ? 'FREE' : formatCurrency(deliveryCharge)}
                  </span>
                </div>

                <div className="flex justify-between items-center">
                  <span className="text-gray-700">Tax (5%)</span>
                  <span className="font-bold text-gray-900">{formatCurrency(tax)}</span>
                </div>

                <div className="border-t border-gray-200/50 pt-3">
                  <div className="bg-gradient-to-r from-brand.green/20 to-brand.blue/20 rounded-xl p-4">
                    <div className="flex justify-between items-end">
                      <span className="text-gray-700 font-bold">Total Amount</span>
                      <div className="text-right">
                        <p className="text-3xl font-black text-gray-900">
                          {formatCurrency(total)}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Place Order Button */}
                <Button
                  fullWidth
                  onClick={handlePlaceOrder}
                  disabled={createOrderMutation.isPending}
                  className="bg-gradient-to-r from-brand.green to-brand.greenDark hover:from-brand.greenDark hover:to-brand.green text-gray-900 font-bold shadow-lg hover:shadow-xl transition-all transform hover:scale-105 h-14 text-lg mt-4"
                >
                  {createOrderMutation.isPending ? (
                    <>
                      <Spinner size="sm" className="mr-2" />
                      Processing...
                    </>
                  ) : (
                    <span className="flex items-center justify-center w-full gap-2">
                      <Lock className="h-5 w-5" />
                      <span className="flex-1">Place Order</span>
                      <ArrowRight className="h-5 w-5" />
                    </span>
                  )}
                </Button>
              </div>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}
