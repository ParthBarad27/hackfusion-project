/**
 * ChatOrderFlow - Interactive ordering flow inside ChatPage
 * 
 * Renders clickable option buttons, medicine cards, quantity selectors,
 * address forms, delivery/payment options, order summary, and post-order actions.
 * 
 * Steps:
 * 1. Greeting → 3 options (Order Medicine, Platform Issue, Other Questions)
 * 2. Medicine selection → 4 options (3 featured + Other)
 * 3. Search results (if "Other" selected)
 * 4. Quantity selection
 * 5. Cart review → Add more or Checkout
 * 6. Address form
 * 7. Delivery option selection
 * 8. Payment method selection
 * 9. Order summary + confirmation
 * 10. Post-order buttons (View orders, Continue shopping, Track order, View invoice)
 */
import { useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ShoppingCart, Package, CreditCard, MapPin, Truck,
  Plus, Minus, Search, CheckCircle2, ArrowRight,
  FileText, Eye, ShoppingBag, Navigation
} from 'lucide-react';
import toast from 'react-hot-toast';
import { orderAutomationService } from '../../services/orderAutomation.service';
import useCartStore from '../../stores/cartStore';

// ── Step Constants ───────────────────────────────────────────────────────
const STEPS = {
  GREETING: 'greeting',
  MEDICINE_SELECT: 'medicine_select',
  MEDICINE_SEARCH: 'medicine_search',
  QUANTITY: 'quantity',
  CART_REVIEW: 'cart_review',
  ADDRESS: 'address',
  DELIVERY: 'delivery',
  PAYMENT: 'payment',
  SUMMARY: 'summary',
  RAZORPAY: 'razorpay',
  POST_ORDER: 'post_order',
};

// ── Greeting Options Component ───────────────────────────────────────────
export function GreetingOptions({ onSelect }) {
  const options = [
    { id: 'order', label: '🛒 Order Medicine', desc: 'Browse and order from our pharmacy', color: 'from-green-500 to-emerald-600' },
    { id: 'platform', label: '🛠️ Platform Issue', desc: 'Use the support widget →', color: 'from-blue-500 to-blue-600' },
    { id: 'questions', label: '❓ Other Questions', desc: 'Ask about medicines & health', color: 'from-purple-500 to-purple-600' },
  ];
  return (
    <div className="space-y-2 mt-3">
      {options.map(opt => (
        <button
          key={opt.id}
          onClick={() => onSelect(opt.id)}
          className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl bg-gradient-to-r ${opt.color} text-white font-medium text-sm shadow-md hover:shadow-lg transition-all transform hover:scale-[1.02] active:scale-95`}
        >
          <span className="text-lg">{opt.label.split(' ')[0]}</span>
          <div className="text-left">
            <p className="font-bold">{opt.label.split(' ').slice(1).join(' ')}</p>
            <p className="text-xs opacity-80">{opt.desc}</p>
          </div>
          <ArrowRight className="h-4 w-4 ml-auto" />
        </button>
      ))}
    </div>
  );
}

// ── Medicine Selection Component ─────────────────────────────────────────
export function MedicineSelectOptions({ medicines, onSelect, onOther }) {
  return (
    <div className="space-y-2 mt-3">
      <p className="text-sm font-bold text-gray-700 mb-2">Which medicine would you like to order?</p>
      {medicines.map((med, idx) => (
        <button
          key={med._id || idx}
          onClick={() => onSelect(med)}
          className="w-full flex items-center gap-3 px-4 py-3 rounded-xl border-2 border-green-200 bg-green-50 hover:bg-green-100 hover:border-green-400 transition-all text-left"
        >
          <span className="text-lg font-bold text-green-600">{idx + 1}️⃣</span>
          <div className="flex-1 min-w-0">
            <p className="font-bold text-gray-900 text-sm truncate">{med.name}</p>
            <div className="flex flex-wrap gap-2 mt-1">
              <span className="text-xs bg-white px-2 py-0.5 rounded-full text-green-700 font-medium">₹{med.price}</span>
              <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${med.stockQuantity > 0 ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                {med.stockQuantity > 0 ? `${med.stockQuantity} in stock` : 'Out of stock'}
              </span>
              {med.prescriptionRequired && (
                <span className="text-xs bg-yellow-100 text-yellow-700 px-2 py-0.5 rounded-full font-medium">Rx Required</span>
              )}
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-green-500 flex-shrink-0" />
        </button>
      ))}
      <button
        onClick={onOther}
        className="w-full flex items-center gap-3 px-4 py-3 rounded-xl border-2 border-blue-200 bg-blue-50 hover:bg-blue-100 hover:border-blue-400 transition-all"
      >
        <Search className="h-5 w-5 text-blue-500" />
        <div className="text-left">
          <p className="font-bold text-gray-900 text-sm">4️⃣ Other Medicine</p>
          <p className="text-xs text-gray-600">Search from our full inventory</p>
        </div>
        <ArrowRight className="h-4 w-4 text-blue-500 ml-auto" />
      </button>
    </div>
  );
}

// ── Medicine Search Results ──────────────────────────────────────────────
export function MedicineSearchResults({ results, onSelect, isLoading }) {
  if (isLoading) {
    return (
      <div className="mt-3 text-center py-4">
        <div className="animate-spin h-6 w-6 border-2 border-green-500 border-t-transparent rounded-full mx-auto mb-2" />
        <p className="text-sm text-gray-500">Searching medicines...</p>
      </div>
    );
  }
  if (!results || results.length === 0) {
    return (
      <div className="mt-3 text-center py-4 bg-yellow-50 rounded-xl border border-yellow-200">
        <p className="text-sm text-yellow-700">No medicines found. Try a different search term.</p>
      </div>
    );
  }
  return (
    <div className="space-y-2 mt-3">
      <p className="text-sm font-bold text-gray-700">Search Results ({results.length}):</p>
      {results.map((med, idx) => (
        <button
          key={med._id || idx}
          onClick={() => onSelect(med)}
          className="w-full flex items-center gap-3 px-4 py-3 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 hover:border-green-400 transition-all text-left"
        >
          <div className="flex-1 min-w-0">
            <p className="font-bold text-gray-900 text-sm truncate">{med.name}</p>
            <div className="flex flex-wrap gap-2 mt-1">
              <span className="text-xs bg-green-100 px-2 py-0.5 rounded-full text-green-700">₹{med.price}</span>
              <span className="text-xs bg-gray-100 px-2 py-0.5 rounded-full text-gray-600">{med.form}</span>
              <span className={`text-xs px-2 py-0.5 rounded-full ${med.stockQuantity > 0 ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>
                Stock: {med.stockQuantity}
              </span>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-gray-400" />
        </button>
      ))}
    </div>
  );
}

// ── Quantity Selector ────────────────────────────────────────────────────
export function QuantitySelector({ medicine, onConfirm, onCancel }) {
  const [qty, setQty] = useState(1);
  const total = (medicine?.price || 0) * qty;

  return (
    <div className="mt-3 bg-white rounded-xl border-2 border-green-200 p-4 shadow-md">
      <div className="flex items-center gap-3 mb-3">
        <div className="p-2 bg-green-100 rounded-lg">
          <Package className="h-5 w-5 text-green-600" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-bold text-gray-900 text-sm truncate">{medicine?.name}</p>
          <p className="text-xs text-gray-500">₹{medicine?.price} per unit</p>
        </div>
      </div>
      <div className="flex items-center justify-center gap-4 my-4">
        <button
          onClick={() => setQty(q => Math.max(1, q - 1))}
          className="h-10 w-10 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center transition-colors"
        >
          <Minus className="h-4 w-4" />
        </button>
        <span className="text-2xl font-bold text-gray-900 w-12 text-center">{qty}</span>
        <button
          onClick={() => setQty(q => Math.min(medicine?.stockQuantity || 99, q + 1))}
          className="h-10 w-10 rounded-full bg-green-100 hover:bg-green-200 flex items-center justify-center transition-colors"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>
      <div className="bg-green-50 rounded-lg p-3 mb-3 text-center">
        <p className="text-sm text-gray-600">Total: <span className="font-bold text-green-700 text-lg">₹{total.toFixed(2)}</span></p>
      </div>
      <div className="flex gap-2">
        <button
          onClick={onCancel}
          className="flex-1 px-4 py-2 rounded-lg border border-gray-300 text-gray-700 text-sm font-medium hover:bg-gray-50"
        >
          Cancel
        </button>
        <button
          onClick={() => onConfirm(qty)}
          className="flex-1 px-4 py-2 rounded-lg bg-gradient-to-r from-green-500 to-emerald-600 text-white text-sm font-bold shadow-md hover:shadow-lg transition-all"
        >
          <ShoppingCart className="h-4 w-4 inline mr-1" />
          Add to Cart
        </button>
      </div>
    </div>
  );
}

// ── Cart Review ──────────────────────────────────────────────────────────
export function CartReview({ cartItems, onAddMore, onCheckout, onRemove }) {
  const subtotal = cartItems.reduce((sum, item) => sum + (item.price * item.quantity), 0);

  return (
    <div className="mt-3 bg-white rounded-xl border-2 border-blue-200 p-4 shadow-md">
      <div className="flex items-center gap-2 mb-3 pb-2 border-b border-gray-200">
        <ShoppingCart className="h-5 w-5 text-blue-600" />
        <p className="font-bold text-gray-900">Your Cart ({cartItems.length} items)</p>
      </div>
      {cartItems.map((item, idx) => (
        <div key={idx} className="flex items-center justify-between py-2 border-b border-gray-100 last:border-0">
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-gray-900 truncate">{item.name}</p>
            <p className="text-xs text-gray-500">₹{item.price} × {item.quantity}</p>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold text-gray-900">₹{(item.price * item.quantity).toFixed(2)}</span>
            <button onClick={() => onRemove(idx)} className="text-red-400 hover:text-red-600 text-xs">✕</button>
          </div>
        </div>
      ))}
      <div className="flex justify-between mt-3 pt-2 border-t border-gray-200">
        <span className="text-sm font-medium text-gray-700">Subtotal</span>
        <span className="text-sm font-bold text-gray-900">₹{subtotal.toFixed(2)}</span>
      </div>
      {/* Prominent Add Another Medicine option */}
      <div className="bg-green-50 border-2 border-dashed border-green-300 rounded-lg p-3 mt-3 text-center">
        <p className="text-xs text-green-700 mb-2">Want to add more medicines to this order?</p>
        <button
          onClick={onAddMore}
          className="w-full px-4 py-2.5 rounded-lg bg-gradient-to-r from-green-500 to-emerald-600 text-white text-sm font-bold shadow-md hover:shadow-lg transition-all"
        >
          <Plus className="h-4 w-4 inline mr-1" />
          Add Another Medicine
        </button>
      </div>

      <button
        onClick={onCheckout}
        className="w-full mt-3 px-4 py-2.5 rounded-lg bg-gradient-to-r from-blue-500 to-blue-600 text-white text-sm font-bold shadow-md hover:shadow-lg"
      >
        Proceed to Checkout →
      </button>
    </div>
  );
}

// ── Address Form ─────────────────────────────────────────────────────────
export function AddressForm({ onSubmit, onBack }) {
  const [addr, setAddr] = useState({ street: '', city: '', state: '', pincode: '', phone: '' });

  const handleSubmit = () => {
    if (!addr.street || !addr.city || !addr.state || !addr.pincode || !addr.phone) {
      toast.error('Please fill in all fields');
      return;
    }
    if (addr.pincode.length !== 6) {
      toast.error('Pincode must be 6 digits');
      return;
    }
    onSubmit(addr);
  };

  return (
    <div className="mt-3 bg-white rounded-xl border-2 border-blue-200 p-4 shadow-md">
      <div className="flex items-center gap-2 mb-3">
        <MapPin className="h-5 w-5 text-blue-600" />
        <p className="font-bold text-gray-900">Delivery Address</p>
      </div>
      <div className="space-y-3">
        <input
          type="text"
          placeholder="Street Address *"
          value={addr.street}
          onChange={(e) => setAddr({ ...addr, street: e.target.value })}
          className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none"
        />
        <div className="flex gap-2">
          <input
            type="text"
            placeholder="City *"
            value={addr.city}
            onChange={(e) => setAddr({ ...addr, city: e.target.value })}
            className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none"
          />
          <input
            type="text"
            placeholder="State *"
            value={addr.state}
            onChange={(e) => setAddr({ ...addr, state: e.target.value })}
            className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none"
          />
        </div>
        <div className="flex gap-2">
          <input
            type="text"
            placeholder="Pincode *"
            value={addr.pincode}
            onChange={(e) => setAddr({ ...addr, pincode: e.target.value.replace(/\D/g, '').slice(0, 6) })}
            className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none"
          />
          <input
            type="text"
            placeholder="Phone *"
            value={addr.phone}
            onChange={(e) => setAddr({ ...addr, phone: e.target.value.replace(/\D/g, '').slice(0, 10) })}
            className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none"
          />
        </div>
      </div>
      <div className="flex gap-2 mt-3">
        <button onClick={onBack} className="flex-1 px-4 py-2 rounded-lg border border-gray-300 text-gray-700 text-sm font-medium hover:bg-gray-50">
          Back
        </button>
        <button onClick={handleSubmit} className="flex-1 px-4 py-2 rounded-lg bg-gradient-to-r from-blue-500 to-blue-600 text-white text-sm font-bold shadow-md hover:shadow-lg">
          Continue →
        </button>
      </div>
    </div>
  );
}

// ── Delivery Option Selector ─────────────────────────────────────────────
export function DeliveryOptionSelector({ onSelect, onBack }) {
  const options = [
    { id: 'standard', label: '📦 Standard Delivery', desc: '3-5 business days', price: 'FREE', priceVal: 0 },
    { id: 'express', label: '🚀 Express Delivery', desc: '1-2 business days', price: '₹50', priceVal: 50 },
    { id: 'urgent', label: '⚡ Same Day Delivery', desc: 'Within 24 hours', price: '₹100', priceVal: 100 },
  ];

  return (
    <div className="mt-3 space-y-2">
      <div className="flex items-center gap-2 mb-2">
        <Truck className="h-5 w-5 text-blue-600" />
        <p className="font-bold text-gray-900 text-sm">Choose Delivery Option</p>
      </div>
      {options.map(opt => (
        <button
          key={opt.id}
          onClick={() => onSelect(opt.id, opt.priceVal)}
          className="w-full flex items-center justify-between px-4 py-3 rounded-xl border-2 border-gray-200 bg-white hover:border-blue-400 hover:bg-blue-50 transition-all"
        >
          <div>
            <p className="font-bold text-gray-900 text-sm">{opt.label}</p>
            <p className="text-xs text-gray-500">{opt.desc}</p>
          </div>
          <span className={`text-sm font-bold ${opt.priceVal === 0 ? 'text-green-600' : 'text-gray-700'}`}>
            {opt.price}
          </span>
        </button>
      ))}
      <button onClick={onBack} className="w-full px-4 py-2 rounded-lg border border-gray-300 text-gray-700 text-sm font-medium hover:bg-gray-50 mt-2">
        ← Back
      </button>
    </div>
  );
}

// ── Payment Method Selector ──────────────────────────────────────────────
export function PaymentMethodSelector({ onSelect, onBack }) {
  return (
    <div className="mt-3 space-y-2">
      <div className="flex items-center gap-2 mb-2">
        <CreditCard className="h-5 w-5 text-blue-600" />
        <p className="font-bold text-gray-900 text-sm">Choose Payment Method</p>
      </div>
      <button
        onClick={() => onSelect('razorpay')}
        className="w-full flex items-center gap-3 px-4 py-3 rounded-xl border-2 border-blue-200 bg-blue-50 hover:border-blue-400 hover:bg-blue-100 transition-all"
      >
        <span className="text-2xl">💳</span>
        <div className="text-left">
          <p className="font-bold text-gray-900 text-sm">Pay Online (Razorpay)</p>
          <p className="text-xs text-gray-500">UPI, Card, Net Banking, Wallets</p>
        </div>
      </button>
      <button
        onClick={() => onSelect('cod')}
        className="w-full flex items-center gap-3 px-4 py-3 rounded-xl border-2 border-gray-200 bg-white hover:border-green-400 hover:bg-green-50 transition-all"
      >
        <span className="text-2xl">💵</span>
        <div className="text-left">
          <p className="font-bold text-gray-900 text-sm">Cash on Delivery</p>
          <p className="text-xs text-gray-500">Pay when you receive your order</p>
        </div>
      </button>
      <button onClick={onBack} className="w-full px-4 py-2 rounded-lg border border-gray-300 text-gray-700 text-sm font-medium hover:bg-gray-50 mt-2">
        ← Back
      </button>
    </div>
  );
}

// ── Order Summary ────────────────────────────────────────────────────────
export function OrderSummary({ cartItems, address, delivery, payment, deliveryCharge, onConfirm, onBack, isCreating }) {
  const subtotal = cartItems.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  const gst = subtotal * 0.12;
  const total = subtotal + gst + (deliveryCharge || 0);

  return (
    <div className="mt-3 bg-white rounded-xl border-2 border-green-200 p-4 shadow-md">
      <div className="flex items-center gap-2 mb-3 pb-2 border-b border-gray-200">
        <FileText className="h-5 w-5 text-green-600" />
        <p className="font-bold text-gray-900">Order Summary</p>
      </div>

      {/* Items */}
      {cartItems.map((item, idx) => (
        <div key={idx} className="flex justify-between py-1.5 text-sm">
          <span className="text-gray-700">{item.name} × {item.quantity}</span>
          <span className="font-medium">₹{(item.price * item.quantity).toFixed(2)}</span>
        </div>
      ))}

      <div className="border-t border-gray-200 mt-2 pt-2 space-y-1">
        <div className="flex justify-between text-sm">
          <span className="text-gray-600">Subtotal</span>
          <span>₹{subtotal.toFixed(2)}</span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-gray-600">GST (12%)</span>
          <span>₹{gst.toFixed(2)}</span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-gray-600">Delivery ({delivery})</span>
          <span>{deliveryCharge > 0 ? `₹${deliveryCharge}` : 'FREE'}</span>
        </div>
        <div className="flex justify-between text-base font-bold pt-1 border-t border-gray-200">
          <span className="text-green-700">Total</span>
          <span className="text-green-700">₹{total.toFixed(2)}</span>
        </div>
      </div>

      {/* Address */}
      <div className="bg-gray-50 rounded-lg p-3 mt-3 text-xs text-gray-600">
        <p className="font-bold text-gray-700 mb-1">📍 Delivery Address:</p>
        <p>{address?.street}, {address?.city}, {address?.state} - {address?.pincode}</p>
        <p>📞 {address?.phone}</p>
      </div>

      {/* Payment */}
      <div className="bg-gray-50 rounded-lg p-3 mt-2 text-xs text-gray-600">
        <p className="font-bold text-gray-700">💳 Payment: {payment === 'razorpay' ? 'Online (Razorpay)' : 'Cash on Delivery'}</p>
      </div>

      <div className="flex gap-2 mt-3">
        <button onClick={onBack} className="flex-1 px-4 py-2 rounded-lg border border-gray-300 text-gray-700 text-sm font-medium hover:bg-gray-50" disabled={isCreating}>
          Back
        </button>
        <button
          onClick={onConfirm}
          disabled={isCreating}
          className="flex-1 px-4 py-2 rounded-lg bg-gradient-to-r from-green-500 to-emerald-600 text-white text-sm font-bold shadow-md hover:shadow-lg transition-all disabled:opacity-50"
        >
          {isCreating ? (
            <span className="flex items-center justify-center gap-2">
              <div className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full" />
              Processing...
            </span>
          ) : (
            <span>✅ Place Order</span>
          )}
        </button>
      </div>
    </div>
  );
}

// ── Post Order Actions ───────────────────────────────────────────────────
export function PostOrderActions({ orderId, orderDbId }) {
  const navigate = useNavigate();

  return (
    <div className="mt-3 bg-gradient-to-br from-green-50 to-emerald-50 rounded-xl border-2 border-green-200 p-4 shadow-md">
      <div className="text-center mb-4">
        <div className="inline-flex h-16 w-16 items-center justify-center rounded-full bg-green-100 mb-3">
          <CheckCircle2 className="h-8 w-8 text-green-600" />
        </div>
        <h3 className="text-lg font-bold text-green-800">Order Placed Successfully! 🎉</h3>
        <p className="text-sm text-gray-600 mt-1">Order ID: <span className="font-mono font-bold">{orderId}</span></p>
        <p className="text-xs text-gray-500 mt-1">📧 Confirmation email & WhatsApp sent</p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button
          onClick={() => navigate('/orders')}
          className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg bg-white border-2 border-blue-200 text-blue-700 text-sm font-medium hover:bg-blue-50 transition-all"
        >
          <Eye className="h-4 w-4" />
          View Orders
        </button>
        <button
          onClick={() => navigate('/')}
          className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg bg-white border-2 border-green-200 text-green-700 text-sm font-medium hover:bg-green-50 transition-all"
        >
          <ShoppingBag className="h-4 w-4" />
          Continue Shopping
        </button>
        <button
          onClick={() => navigate(`/orders/${orderDbId}`)}
          className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg bg-white border-2 border-purple-200 text-purple-700 text-sm font-medium hover:bg-purple-50 transition-all"
        >
          <Navigation className="h-4 w-4" />
          Track Order
        </button>
        <button
          onClick={() => navigate(`/invoice/${orderDbId}`)}
          className="flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg bg-white border-2 border-orange-200 text-orange-700 text-sm font-medium hover:bg-orange-50 transition-all"
        >
          <FileText className="h-4 w-4" />
          View Invoice
        </button>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════
// MAIN HOOK: useOrderFlow 
// ══════════════════════════════════════════════════════════════════════════
export function useOrderFlow() {
  const [step, setStep] = useState(STEPS.GREETING);
  const [cartItems, setCartItems] = useState([]);
  const [selectedMedicine, setSelectedMedicine] = useState(null);
  const [featuredMeds, setFeaturedMeds] = useState([]);
  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [address, setAddress] = useState(null);
  const [deliveryOption, setDeliveryOption] = useState(null);
  const [deliveryCharge, setDeliveryCharge] = useState(0);
  const [paymentMethod, setPaymentMethod] = useState(null);
  const [prescriptionId, setPrescriptionId] = useState(null);
  const [isCreatingOrder, setIsCreatingOrder] = useState(false);
  const [orderResult, setOrderResult] = useState(null);

  const { addItem: addToGlobalCart, clearCart: clearGlobalCart } = useCartStore.getState();

  // Load featured medicines
  const loadFeatured = useCallback(async () => {
    try {
      const data = await orderAutomationService.getFeaturedMedicines();
      setFeaturedMeds(data.featured || []);
    } catch (err) {
      console.error('Failed to load featured:', err);
    }
  }, []);

  // Handle greeting selection
  const handleGreetingSelect = useCallback(async (option) => {
    if (option === 'order') {
      await loadFeatured();
      setStep(STEPS.MEDICINE_SELECT);
      return { type: 'user_action', text: '🛒 Order Medicine' };
    }
    if (option === 'platform') {
      return { type: 'redirect', text: 'Please use the support widget in the bottom-right corner for platform issues.' };
    }
    return { type: 'questions', text: 'Feel free to ask any questions about medicines!' };
  }, [loadFeatured]);

  // Handle medicine selection
  const handleMedicineSelect = useCallback((medicine) => {
    if (medicine?.prescriptionRequired) {
      return {
        type: 'prescription_required',
        medicineName: medicine.name,
        text: `${medicine.name} requires a valid prescription. Please upload your prescription in chat, then I will continue the prescription flow.`
      };
    }
    setSelectedMedicine(medicine);
    setStep(STEPS.QUANTITY);
    return { type: 'user_action', text: `Selected: ${medicine.name}` };
  }, []);

  // Handle "Other" medicine search
  const handleOtherSearch = useCallback(() => {
    setStep(STEPS.MEDICINE_SEARCH);
    return { type: 'user_action', text: 'Searching for a different medicine...' };
  }, []);

  // Search medicines
  const searchMedicines = useCallback(async (query) => {
    setIsSearching(true);
    try {
      const data = await orderAutomationService.searchMedicines(query);
      setSearchResults(data.medicines || []);
    } catch (err) {
      console.error('Search failed:', err);
      setSearchResults([]);
    } finally {
      setIsSearching(false);
    }
  }, []);

  // Add to cart
  const handleAddToCart = useCallback((quantity) => {
    if (!selectedMedicine) return;
    if (selectedMedicine?.prescriptionRequired) {
      return {
        type: 'prescription_required',
        medicineName: selectedMedicine.name,
        text: `${selectedMedicine.name} requires a valid prescription. Please upload your prescription in chat, then I will continue the prescription flow.`
      };
    }
    const item = {
      ...selectedMedicine,
      quantity,
    };
    setCartItems(prev => {
      const existing = prev.findIndex(i => i._id === item._id);
      if (existing >= 0) {
        const updated = [...prev];
        updated[existing] = { ...updated[existing], quantity: updated[existing].quantity + quantity };
        return updated;
      }
      return [...prev, item];
    });
    // Also add to global cart store
    for (let i = 0; i < quantity; i++) {
      addToGlobalCart(selectedMedicine);
    }
    setSelectedMedicine(null);
    setStep(STEPS.CART_REVIEW);
    return { type: 'user_action', text: `Added ${selectedMedicine.name} × ${quantity} to cart` };
  }, [selectedMedicine, addToGlobalCart]);

  // Remove from cart
  const handleRemoveFromCart = useCallback((index) => {
    setCartItems(prev => prev.filter((_, i) => i !== index));
  }, []);

  // Add more medicines
  const handleAddMore = useCallback(async () => {
    await loadFeatured();
    setStep(STEPS.MEDICINE_SELECT);
  }, [loadFeatured]);

  // Start checkout
  const handleCheckout = useCallback(() => {
    if (cartItems.length === 0) {
      toast.error('Cart is empty');
      return;
    }
    setStep(STEPS.ADDRESS);
  }, [cartItems]);

  // Submit address
  const handleAddressSubmit = useCallback((addr) => {
    setAddress(addr);
    setStep(STEPS.DELIVERY);
  }, []);

  // Select delivery
  const handleDeliverySelect = useCallback((option, charge) => {
    setDeliveryOption(option);
    setDeliveryCharge(charge);
    setStep(STEPS.PAYMENT);
  }, []);

  // Select payment
  const handlePaymentSelect = useCallback((method) => {
    setPaymentMethod(method);
    setStep(STEPS.SUMMARY);
  }, []);

  // Place order
  const handlePlaceOrder = useCallback(async () => {
    setIsCreatingOrder(true);
    try {
      const items = cartItems.map(item => ({
        medicineId: item._id,
        quantity: item.quantity,
      }));

      const result = paymentMethod === 'razorpay'
        ? await orderAutomationService.initRazorpayPayment({
            items,
            shippingAddress: address,
            deliveryOption,
            prescriptionId,
          })
        : await orderAutomationService.createOrder({
            items,
            shippingAddress: address,
            paymentMethod,
            deliveryOption,
            prescriptionId,
          });

      setOrderResult(result);

      // Clear global cart on successful order
      try { clearGlobalCart(); } catch (e) { /* ignore */ }

      // If Razorpay, open payment gateway
      if (paymentMethod === 'razorpay') {
        setStep(STEPS.RAZORPAY);
        openRazorpay(result);
      } else {
        setStep(STEPS.POST_ORDER);
      }

      return result;
    } catch (err) {
      console.error('Order creation failed:', err);
      const errorMessage = err?.response?.data?.message || 'Failed to create order';
      if (/prescription/i.test(errorMessage)) {
        return {
          requiresPrescription: true,
          type: 'prescription_required',
          message: errorMessage,
        };
      }
      toast.error(errorMessage);
      return null;
    } finally {
      setIsCreatingOrder(false);
    }
  }, [cartItems, address, paymentMethod, deliveryOption, prescriptionId]);

  // Open Razorpay
  const openRazorpay = useCallback((orderData) => {
    if (!orderData?.razorpayOrderId) {
      toast.error('Unable to initialize Razorpay order. Please try again.');
      setStep(STEPS.SUMMARY);
      return;
    }

    const options = {
      key: import.meta.env.VITE_RAZORPAY_KEY_ID || 'rzp_test_SK3yNBLIFAKi90',
      amount: Math.round(orderData.total * 100),
      currency: 'INR',
      name: 'MediMart Pharmacy',
      description: `Order ${orderData.orderId}`,
      order_id: orderData.razorpayOrderId,
      handler: async function (response) {
        try {
          await orderAutomationService.confirmPayment({
            orderId: orderData.orderId,
            orderDbId: orderData.orderDbId,
            razorpayPaymentId: response.razorpay_payment_id,
            razorpayOrderId: response.razorpay_order_id,
            razorpaySignature: response.razorpay_signature,
          });
          toast.success('Payment successful!');
          setStep(STEPS.POST_ORDER);
        } catch (err) {
          const message = err?.response?.data?.error?.message || err?.response?.data?.message || 'Payment confirmation failed';
          toast.error(message);
          console.error('Payment confirmation error:', err);
          setStep(STEPS.SUMMARY);
        }
      },
      prefill: {
        name: '',
        email: '',
        contact: address?.phone || '',
      },
      theme: {
        color: '#4ade80',
      },
      modal: {
        ondismiss: () => {
          toast.error('Payment cancelled. Please complete Razorpay payment to confirm the order.');
          setStep(STEPS.SUMMARY);
        },
      },
    };

    if (window.Razorpay) {
      const rzp = new window.Razorpay(options);
      rzp.open();
    } else {
      toast.error('Razorpay not loaded. Please try online payment again.');
      setStep(STEPS.SUMMARY);
    }
  }, [address]);

  // Reset flow
  const resetFlow = useCallback(() => {
    setStep(STEPS.GREETING);
    setCartItems([]);
    setSelectedMedicine(null);
    setSearchResults([]);
    setAddress(null);
    setDeliveryOption(null);
    setDeliveryCharge(0);
    setPaymentMethod(null);
    setPrescriptionId(null);
    setOrderResult(null);
  }, []);

  // Go back one step
  const goBack = useCallback(() => {
    const backMap = {
      [STEPS.MEDICINE_SELECT]: STEPS.GREETING,
      [STEPS.MEDICINE_SEARCH]: STEPS.MEDICINE_SELECT,
      [STEPS.QUANTITY]: STEPS.MEDICINE_SELECT,
      [STEPS.CART_REVIEW]: STEPS.MEDICINE_SELECT,
      [STEPS.ADDRESS]: STEPS.CART_REVIEW,
      [STEPS.DELIVERY]: STEPS.ADDRESS,
      [STEPS.PAYMENT]: STEPS.DELIVERY,
      [STEPS.SUMMARY]: STEPS.PAYMENT,
    };
    setStep(backMap[step] || STEPS.GREETING);
  }, [step]);

  return {
    step,
    setStep,
    cartItems,
    setCartItems,
    selectedMedicine,
    featuredMeds,
    searchResults,
    isSearching,
    address,
    deliveryOption,
    deliveryCharge,
    paymentMethod,
    prescriptionId,
    isCreatingOrder,
    orderResult,
    setPrescriptionId,
    handleGreetingSelect,
    handleMedicineSelect,
    handleOtherSearch,
    searchMedicines,
    handleAddToCart,
    handleRemoveFromCart,
    handleAddMore,
    handleCheckout,
    handleAddressSubmit,
    handleDeliverySelect,
    handlePaymentSelect,
    handlePlaceOrder,
    openRazorpay,
    resetFlow,
    goBack,
    STEPS,
  };
}
