import { useNavigate } from 'react-router-dom';
import { Trash2, ShoppingCart, Plus, Minus, Package, Sparkles, Lock, Truck, ArrowRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import { Button, Card, EmptyState, Badge } from '../../components/ui';
import { MedicinesBackground } from '../../components/ui';
import useCartStore from '../../stores/cartStore';

export default function CartPage() {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { items, removeItem, updateQuantity, clearCart, getTotal } = useCartStore();
  const total = getTotal();

  const handleQuantityChange = (medicineId, newQuantity) => {
    if (newQuantity <= 0) {
      removeItem(medicineId);
    } else {
      updateQuantity(medicineId, newQuantity);
    }
  };

  const handleCheckout = () => {
    if (items.length === 0) {
      toast.error(t('cart.cartEmpty'));
      return;
    }
    navigate('/checkout');
  };

  const handleContinueShopping = () => {
    navigate('/medicines');
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-brand.white via-brand.blue/5 to-brand.green/5">
      {/* Header Section */}
      <section className="relative overflow-hidden bg-gradient-to-br from-brand.green via-brand.greenDark to-brand.blue pt-12 pb-20">
        {/* Math Background */}
        <div className="absolute inset-0 -z-10">
          <MedicinesBackground intensity="low" />
        </div>

        {/* Animated background elements */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute top-10 right-10 w-80 h-80 bg-white/15 rounded-full blur-3xl animate-float" />
          <div className="absolute bottom-10 left-10 w-72 h-72 bg-brand.blue/10 rounded-full blur-3xl animate-float" style={{ animationDelay: '2s' }} />
        </div>

        <div className="relative z-10 mx-auto max-w-7xl px-4">
          <div className="animate-fadeInUp">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-3 rounded-full bg-white/20 backdrop-blur">
                <ShoppingCart className="h-6 w-6 text-gray-900" />
              </div>
              <Badge className="bg-white/90 text-brand.blue border-white/30 backdrop-blur">
                {t('cart.title')}
              </Badge>
            </div>
            <h1 className="text-5xl lg:text-6xl font-black text-gray-900 mb-3">
              {t('cart.title')}
            </h1>
            <p className="text-lg text-gray-700">
              {items.length === 0
                ? t('cart.empty')
                : `${items.length} ${items.length !== 1 ? t('cart.items') : t('cart.item')}`}
            </p>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <div className="relative z-0 mx-auto max-w-7xl px-4 py-12">
        {items.length === 0 ? (
          <div className="rounded-2xl bg-white/90 backdrop-blur border border-gray-200 p-12 animate-fadeInUp">
            <EmptyState
              icon={ShoppingCart}
              title={t('cart.empty')}
              message={t('cart.emptyMessage', 'Add medicines from our catalog to get started on your pharmacy journey.')}
              action={{
                label: t('home.browseMedicines'),
                onClick: handleContinueShopping,
              }}
            />
          </div>
        ) : (
          <div className="grid gap-8 lg:grid-cols-[1fr_420px]">
            {/* Cart Items */}
            <div className="space-y-4 animate-fadeInUp">
              {items.map((item, idx) => (
                <Card 
                  key={item._id || item.id} 
                  className="overflow-hidden border-0 bg-white/95 backdrop-blur shadow-lg hover:shadow-xl transition-all hover:-translate-y-1 group"
                  style={{ animationDelay: `${idx * 50}ms` }}
                >
                  <div className="flex gap-6 p-6">
                    {/* Product Image */}
                    <div className="h-28 w-28 flex-shrink-0 overflow-hidden rounded-2xl bg-gradient-to-br from-gray-100 to-gray-50 ring-4 ring-brand.green/10">
                      <img
                        src={item.image || '/images/medicines-palm-hand.jpg'}
                        alt={item.name}
                        className="h-full w-full object-cover group-hover:scale-110 transition-transform duration-300"
                      />
                    </div>

                    {/* Product Details */}
                    <div className="flex-1 flex flex-col justify-between">
                      <div className="space-y-2">
                        <div className="flex items-start justify-between">
                          <div>
                            <h3 className="text-lg font-bold text-gray-900 group-hover:text-brand.blue transition-colors">
                              {item.name}
                            </h3>
                            <p className="mt-1 text-sm text-gray-600">
                              {item.category || 'General care'}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              removeItem(item._id || item.id);
                              toast.success(t('cart.removedFromCart'));
                            }}
                            className="inline-flex items-center justify-center h-9 w-9 rounded-lg bg-gradient-to-r from-red-400 to-red-500 hover:from-red-500 hover:to-red-600 text-white font-semibold shadow-sm hover:shadow-md transition-all transform hover:scale-105"
                            title="Remove from cart"
                          >
                            <Trash2 className="h-5 w-5" />
                          </button>
                        </div>
                      </div>

                      {/* Quantity & Price */}
                      <div className="flex items-center justify-between gap-4 pt-4 border-t border-gray-100">
                        {/* Quantity Controls */}
                        <div className="flex items-center gap-2 bg-gray-100 rounded-full p-2">
                          <button
                            type="button"
                            onClick={() =>
                              handleQuantityChange(item._id || item.id, item.quantity - 1)
                            }
                            className="inline-flex items-center justify-center h-8 w-8 rounded-lg bg-gradient-to-r from-brand.green to-brand.greenDark hover:from-brand.greenDark hover:to-brand.green text-brand.blue font-semibold shadow-sm hover:shadow-md transition-all transform hover:scale-105"
                            title="Decrease quantity"
                          >
                            <Minus className="h-4 w-4" />
                          </button>
                          <span className="w-8 text-center font-bold text-gray-900">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              handleQuantityChange(item._id || item.id, item.quantity + 1)
                            }
                            className="inline-flex items-center justify-center h-8 w-8 rounded-lg bg-gradient-to-r from-brand.green to-brand.greenDark hover:from-brand.greenDark hover:to-brand.green text-brand.blue font-semibold shadow-sm hover:shadow-md transition-all transform hover:scale-105"
                            title="Increase quantity"
                          >
                            <Plus className="h-4 w-4" />
                          </button>
                        </div>

                        {/* Price */}
                        <div className="text-right">
                          <p className="text-3xl font-black text-black">
                            ₹{(item.price * item.quantity).toFixed(2)}
                          </p>
                          <p className="text-xs text-gray-500 mt-1">
                            ₹{item.price} × {item.quantity}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                </Card>
              ))}
            </div>

            {/* Order Summary Sidebar */}
            <div className="h-fit sticky top-24 animate-fadeInUp" style={{ animationDelay: '100ms' }}>
              <Card className="overflow-hidden border-0 bg-white/95 backdrop-blur shadow-xl p-0">
                {/* Header */}
                <div className="border-b border-gray-200/50 bg-gradient-to-r from-brand.green/10 to-brand.blue/10 p-6">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-brand.green/20">
                      <Package className="h-5 w-5 text-brand.green" />
                    </div>
                    <div>
                      <h2 className="text-lg font-bold text-gray-900">
                        {t('cart.orderSummary', 'Order Summary')}
                      </h2>
                      <p className="text-sm text-gray-600 mt-1">
                        {t('cart.totalItems')} <span className="font-bold text-brand.blue">{items.reduce((sum, item) => sum + item.quantity, 0)}</span>
                      </p>
                    </div>
                  </div>
                </div>

                {/* Summary Details */}
                <div className="p-6 space-y-5">
                  {/* Subtotal */}
                  <div className="flex justify-between items-center">
                    <span className="text-gray-700 font-medium">{t('cart.subtotal', 'Subtotal')}</span>
                    <span className="font-bold text-gray-900">₹{total.toFixed(2)}</span>
                  </div>

                  {/* Shipping */}
                  <div className="flex justify-between items-center p-4 rounded-xl bg-brand.green/5 border border-brand.green/20">
                    <div className="flex items-center gap-2">
                      <Truck className="h-4 w-4 text-brand.green" />
                      <span className="text-gray-700 font-medium">{t('cart.shipping', 'Shipping')}</span>
                    </div>
                    <span className="font-bold text-brand.green">{t('cart.free')}</span>
                  </div>

                  {/* Tax */}
                  <div className="flex justify-between items-center">
                    <span className="text-gray-700 font-medium">{t('cart.tax')}</span>
                    <span className="font-bold text-gray-900">₹{(total * 0.05).toFixed(2)}</span>
                  </div>

                  {/* Divider */}
                  <div className="border-t border-gray-200/50" />

                  {/* Total */}
                  <div className="bg-gradient-to-r from-brand.green/20 to-brand.blue/20 rounded-xl p-4 border border-brand.green/30">
                    <div className="flex justify-between items-end">
                      <span className="text-gray-700 font-bold">{t('cart.totalAmount')}</span>
                      <div className="text-right">
                        <p className="text-sm text-gray-600 mb-1">{t('cart.finalPrice')}</p>
                        <p className="text-3xl font-black text-gray-900">
                          ₹{(total * 1.05).toFixed(2)}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Security Badge */}
                  <div className="flex items-center gap-2 justify-center p-3 rounded-lg bg-blue-50/50 border border-blue-100/50">
                    <Lock className="h-4 w-4 text-blue-600" />
                    <span className="text-xs font-semibold text-blue-700">{t('cart.secureCheckout')}</span>
                  </div>

                  {/* Action Buttons */}
                  <div className="space-y-3 pt-4">
                    <Button
                      fullWidth
                      onClick={handleCheckout}
                      className="bg-gradient-to-r from-brand.green to-brand.greenDark hover:from-brand.greenDark hover:to-brand.green text-gray-900 font-bold shadow-xl hover:shadow-2xl transition-all transform hover:scale-105 h-14 text-base"
                    >
                      <span className="flex items-center justify-center w-full gap-2">
                        <Lock className="h-5 w-5" />
                        <span className="flex-1">{t('cart.checkout')}</span>
                        <ArrowRight className="h-5 w-5" />
                      </span>
                    </Button>
                    <Button
                      fullWidth
                      variant="outline"
                      onClick={handleContinueShopping}
                      className="border-2 border-brand.blue text-brand.blue hover:bg-brand.blue/5 font-semibold h-12"
                    >
                      {t('cart.continueShopping')}
                    </Button>
                    <button
                      type="button"
                      onClick={() => {
                        clearCart();
                        toast.success(t('cart.cartCleared'));
                      }}
                      className="w-full py-3 rounded-lg text-sm font-bold text-red-600 hover:bg-red-50 transition-colors border border-red-200/50"
                    >
                      {t('cart.clearCart', 'Clear Cart')}
                    </button>
                  </div>
                </div>
              </Card>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
