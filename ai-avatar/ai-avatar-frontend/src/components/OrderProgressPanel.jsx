/**
 * OrderProgressPanel — Left-side voice-driven order dashboard for Avatar page
 * Shows real-time order progress and interactive widgets for all 8 steps
 * Listens to voice transcript and avatar messages to auto-advance steps
 */
import { useState, useEffect, useCallback, useRef } from 'react';

const AVATAR_BACKEND = 'http://localhost:3001';
const MAIN_FRONTEND = 'http://localhost:5173';

// ───────────────────────────────────────────────────────────────────────────
// Step / Stage Configuration
// ───────────────────────────────────────────────────────────────────────────
const STAGES = [
  { id: 1, label: 'Medicine Selection', icon: '💊' },
  { id: 2, label: 'Cart Review', icon: '🛒' },
  { id: 3, label: 'Checkout Details', icon: '📦' },
  { id: 4, label: 'Payment', icon: '💳' },
  { id: 5, label: 'Order Placed', icon: '✅' },
];

// Sub-step → Stage mapping
const subStepToStage = { 1: 1, 2: 1, 3: 2, 4: 3, 5: 3, 6: 4, 7: 4, 8: 5 };

// ───────────────────────────────────────────────────────────────────────────
// Voice keyword detection helpers
// ───────────────────────────────────────────────────────────────────────────
const hasAny = (text, words) => words.some(w => text.includes(w));

function detectVoiceIntent(text, currentSubStep) {
  const t = text.toLowerCase();
  // Step 1 triggers
  if (currentSubStep <= 1) {
    if (hasAny(t, ['order medicine', 'order', 'buy', 'purchase', 'medicine', 'need medicine', 'dawa', 'दवाई', '1'])) return 'START_ORDER';
  }
  // Medicine selection (sub-step 1)
  if (currentSubStep === 1) {
    if (hasAny(t, ['aveeno', 'skin relief', 'lotion', 'body lotion', '1'])) return 'SELECT_MED_1';
    if (hasAny(t, ['bepanthen', 'ointment', 'wound healing', 'wund', '2'])) return 'SELECT_MED_2';
    if (hasAny(t, ['colpofix', 'other', 'search', 'different', 'another', '3', 'something else', 'else', 'not listed', 'kuch aur', 'aur medicine'])) return 'SELECT_MED_3';
    if (hasAny(t, ['4', 'search for', 'find', 'look up', 'find medicine', 'search medicine'])) return 'OPEN_SEARCH';
  }
  // Quantity (sub-step 2)
  if (currentSubStep === 2) {
    const numMatch = t.match(/\b(one|two|three|four|five|six|seven|eight|nine|ten|[1-9][0-9]?)\b/);
    if (numMatch) {
      const numMap = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
      const qty = numMap[numMatch[1]] || parseInt(numMatch[1]);
      if (qty >= 1 && qty <= 99) return `SET_QTY_${qty}`;
    }
    if (hasAny(t, ['add to cart', 'confirm', 'yes', 'haan', 'ha', 'add', 'okay'])) return 'ADD_TO_CART';
    if (hasAny(t, ['cancel', 'no', 'nahi', 'back'])) return 'CANCEL';
  }
  // Cart review (sub-step 3)
  if (currentSubStep === 3) {
    if (hasAny(t, ['add another', 'more medicine', 'add more', '1', 'another'])) return 'ADD_MORE';
    if (hasAny(t, ['proceed', 'checkout', 'continue', '2', 'aage', 'आगे'])) return 'PROCEED_CHECKOUT';
    if (hasAny(t, ['cancel', 'clear cart', 'cancel order'])) return 'CANCEL';
  }
  // Address (sub-step 4) — captured via form
  if (currentSubStep === 4) {
    if (hasAny(t, ['continue', 'next', 'done', 'save address', 'proceed'])) return 'ADDRESS_DONE';
    if (hasAny(t, ['back'])) return 'BACK';
  }
  // Delivery (sub-step 5)
  if (currentSubStep === 5) {
    if (hasAny(t, ['standard', 'free', 'normal', '1', 'regular'])) return 'DELIVERY_STANDARD';
    if (hasAny(t, ['express', 'fast', '2', '₹50', '1 to 2', 'quick'])) return 'DELIVERY_EXPRESS';
    if (hasAny(t, ['same day', 'emergency', 'urgent', '3', 'today', '24 hour'])) return 'DELIVERY_SAMEDAY';
  }
  // Payment (sub-step 6)
  if (currentSubStep === 6) {
    if (hasAny(t, ['cash on delivery', 'cod', 'cash', 'paytm nahi', '1', 'नगद'])) return 'PAY_COD';
    if (hasAny(t, ['razorpay', 'online', 'card', 'upi', 'net banking', '2', 'digital'])) return 'PAY_ONLINE';
  }
  // Summary (sub-step 7)
  if (currentSubStep === 7) {
    if (hasAny(t, ['place order', 'confirm order', 'yes', 'haan', 'go ahead', 'confirm', 'place it'])) return 'CONFIRM_ORDER';
    if (hasAny(t, ['back', 'change', 'no'])) return 'BACK_FROM_SUMMARY';
  }
  // Post order (sub-step 8)
  if (currentSubStep === 8) {
    if (hasAny(t, ['view orders', 'my orders', 'all orders', '1'])) return 'NAV_ORDERS';
    if (hasAny(t, ['continue shopping', 'home', 'shop more', '2'])) return 'NAV_HOME';
    if (hasAny(t, ['track order', 'track', 'where is', '3'])) return 'NAV_TRACK';
    if (hasAny(t, ['view invoice', 'invoice', 'show invoice', '4'])) return 'NAV_INVOICE';
  }
  return null;
}

// ───────────────────────────────────────────────────────────────────────────
// Main Component
// ───────────────────────────────────────────────────────────────────────────
export function OrderProgressPanel({ transcript, lastMessage, onStateChange, isListening, isLoading, isBusy, isSpeaking }) {
  const [subStep, setSubStep] = useState(0);            // 0=idle, 1-8=active step
  const [featuredMeds, setFeaturedMeds] = useState([]);
  const [featuredLoading, setFeaturedLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [selectedMed, setSelectedMed] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const [cartItems, setCartItems] = useState([]);
  const [address, setAddress] = useState({ street: '', city: '', state: '', pincode: '', phone: '' });
  const [addressErrors, setAddressErrors] = useState({});
  const [deliveryOption, setDeliveryOption] = useState('standard');
  const [paymentMethod, setPaymentMethod] = useState('cod');
  const [placingOrder, setPlacingOrder] = useState(false);
  const [placedOrder, setPlacedOrder] = useState(null);
  const [orderError, setOrderError] = useState('');
  const prevTranscript = useRef('');
  const featuredRetryRef = useRef(null);
  const razorpayKeyId = 'rzp_test_SK3yNBLIFAKi90';

  // ── Fetch featured medicines — retry until cache is populated ───────────
  const fetchFeatured = useCallback(async () => {
    try {
      const r = await fetch(`${AVATAR_BACKEND}/medicines/featured`);
      const d = await r.json();
      if (d.featured && d.featured.length > 0) {
        setFeaturedMeds(d.featured);
        setFeaturedLoading(false);
      } else {
        // Cache empty: retry in 3s (backend is still loading from MongoDB)
        setFeaturedLoading(true);
        featuredRetryRef.current = setTimeout(fetchFeatured, 3000);
      }
    } catch {
      featuredRetryRef.current = setTimeout(fetchFeatured, 3000);
    }
  }, []);

  useEffect(() => {
    fetchFeatured();
    return () => clearTimeout(featuredRetryRef.current);
  }, [fetchFeatured]);

  // ── Re-fetch featured medicines every time user enters Step 1 ───────────
  useEffect(() => {
    if (subStep === 1) {
      clearTimeout(featuredRetryRef.current);
      fetchFeatured();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subStep]);

  // ── Reset prevTranscript when step/search-state changes (allow re-speaking) ──
  useEffect(() => { prevTranscript.current = ''; }, [subStep, showSearch]);

  // ── Broadcast current order state to parent (UI.jsx → useChat → backend) ──
  useEffect(() => {
    if (!onStateChange) return;
    const cartSubtotalNow = cartItems.reduce((s, i) => s + i.total, 0);
    onStateChange({
      step: subStep,
      selectedMedicine: selectedMed
        ? { name: selectedMed.name, price: selectedMed.price, id: selectedMed._id }
        : null,
      quantity,
      cartItems: cartItems.map(i => ({
        name: i.medicine.name,
        qty: i.quantity,
        total: i.total,
      })),
      cartSubtotal: parseFloat(cartSubtotalNow.toFixed(2)),
      deliveryOption,
      paymentMethod,
      address: address.street ? address : null,
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subStep, selectedMed, quantity, cartItems, deliveryOption, paymentMethod, address]);

  // ── Process voice transcript for order flow ──────────────────────────────
  useEffect(() => {
    if (!transcript) return;
    const t = transcript.trim().toLowerCase();
    if (!t || t === prevTranscript.current) return;
    prevTranscript.current = t;

    // ── GLOBAL CANCEL — works at any step, any time ──────────────────────
    if (subStep >= 1 && hasAny(t, [
      'cancel order', 'cancel karo', 'band karo', 'start over', 'stop order',
      'naya order', 'new order', 'reset', 'ruk jao', 'sab band karo',
    ])) {
      resetFlow();
      return;
    }
    // Also cancel on just "cancel" at any active step
    if (subStep >= 1 && t.trim() === 'cancel') {
      resetFlow();
      return;
    }

    // Start order if idle
    if (subStep === 0) {
      if (hasAny(t, ['order', 'medicine', 'buy', 'purchase', 'dawa', 'दवाई', 'start', 'hello', 'hi'])) {
        setSubStep(1);
        return;
      }
    }

    // ── Search mode: voice becomes the search query ──────────────────────
    if (subStep === 1 && showSearch) {
      // Select from search results by spoken number
      const numMap = { 'one': 0, 'first': 0, '1': 0, 'two': 1, 'second': 1, '2': 1,
        'three': 2, 'third': 2, '3': 2, 'four': 3, '4': 3, 'five': 4, '5': 4 };
      for (const [word, idx] of Object.entries(numMap)) {
        if (t.includes(word) && searchResults[idx]) {
          selectMedicine(searchResults[idx]);
          return;
        }
      }
      // Cancel search
      if (hasAny(t, ['cancel', 'back', 'close', 'nahi', 'stop'])) {
        setShowSearch(false);
        return;
      }
      // Treat transcript as medicine search query
      if (t.length >= 2) {
        setSearchQuery(transcript.trim());
      }
      return; // Do NOT fall through to detectVoiceIntent
    }

    const intent = detectVoiceIntent(transcript, subStep);
    if (!intent) {
      // ── Step 1 catch-all: any spoken text that isn't a keyword → auto-search ──
      // This handles medicine names like "Paracetamol", "Aspirin", etc.
      if (subStep === 1 && t.length >= 2 &&
          !hasAny(t, ['cancel', 'back', 'stop', 'nahi', 'start', 'hello', 'hi', 'okay', 'ok', 'yes', 'no'])) {
        setShowSearch(true);
        setSearchQuery(transcript.trim());
      }
      return;
    }
    handleIntent(intent);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transcript]);

  // ── Drive panel from avatar's spoken response ───────────────────────────
  // This is the primary advancement mechanism when the LLM handles the flow.
  // We detect intent from what the avatar SAYS and push the panel forward.
  useEffect(() => {
    if (!lastMessage?.text) return;
    const t = lastMessage.text.toLowerCase();

    // 0 → 1 : avatar starts the ordering flow
    if (subStep === 0 && hasAny(t, [
      'which medicine', 'would you like to order', 'great! here are',
      'order medicine', 'help you order', 'what medicine', 'medicine would you like',
      "let's start", 'let me help', 'choose a medicine', 'select a medicine',
      'medicine name', 'medicine do you need', 'medicine are you looking',
    ])) {
      setSubStep(1);
      return;
    }

    // 1 → 2 : avatar confirms a specific medicine and shows its details
    if (subStep <= 1 && hasAny(t, [
      "you've requested", "you have requested", "you've selected", "you have selected",
      "you've chosen", "you have chosen", 'here are its details',
      'details for', 'found for you', 'would you like to proceed with ordering',
      'how many would you like', 'how many do you', 'what quantity',
      'how many units', 'units would you like',
      'per tablet', 'per capsule', 'per strip', 'in stock',
      'currently priced at', 'is available at', 'i found',
    ])) {
      if (selectedMed) {
        setSubStep(2);
      } else if (showSearch && searchResults.length > 0) {
        selectMedicine(searchResults[0]);
      } else {
        const nameMatch =
          lastMessage.text.match(/you(?:'ve|'ve| have) (?:selected|chosen|requested) ([A-Za-z0-9][A-Za-z0-9\s\-\.]+?)(?:\s+at\s+[₹\$]|\s+for\s+[₹\$]|[,\.!])/i) ||
          lastMessage.text.match(/details for ([A-Za-z0-9\s\-]+)[:\.,]/i) ||
          lastMessage.text.match(/^([A-Za-z0-9\s\-]+) is an?\s/im);
        if (nameMatch) {
          const medName = nameMatch[1].trim();
          setShowSearch(true);
          setSearchQuery(medName);
        } else {
          setSubStep(2);
        }
      }
      return;
    }

    // 2 → 3 (cart) : avatar confirms item added / asks about cart options
    if (subStep <= 2 && hasAny(t, [
      'added to your cart', 'has been added', 'added successfully', 'added to cart',
      'want to add more', 'add more medicine', 'would you like to add more',
      'add another medicine', 'more medicine or proceed', 'proceed to checkout',
      'continue shopping', 'ready for checkout', 'item has been',
    ])) {
      setSubStep(3);
      return;
    }

    // 3 → 4 (address) : avatar asks for delivery address
    if (subStep <= 3 && hasAny(t, [
      'delivery address', 'shipping address', 'your address', 'enter your address',
      'provide your address', 'where should we deliver', 'where to deliver',
      'street address', 'city and state', 'complete address',
    ])) {
      if (subStep < 4) setSubStep(4);
      return;
    }

    // 4 → 5 (delivery option) : avatar asks about delivery speed
    // Guard: don't match 'standard' if it's inside 'standard delivery' and we're already past this step
    if (subStep <= 4 && hasAny(t, [
      'delivery option', 'delivery speed', 'which delivery', 'shipping option',
      'standard delivery', 'express delivery', '3-5 days',
      'delivery preference', 'how fast', 'delivery type',
      'moving to payment', // avatar sometimes says this before asking delivery
      'choose: 1. standard', 'choose: 1. free', '1. standard',
    ])) {
      if (subStep < 5) setSubStep(5);
      return;
    }

    // 5 → 6 (payment) : avatar asks about payment method
    if (subStep <= 5 && hasAny(t, [
      'payment method', 'how would you like to pay', 'cash on delivery',
      'razorpay', 'online payment', 'payment option', 'mode of payment',
      'pay with', 'choose payment', 'select payment',
    ])) {
      if (subStep < 6) setSubStep(6);
      return;
    }

    // 6 → 7 (order summary) : avatar shows order summary before confirming
    if (subStep <= 6 && hasAny(t, [
      'order summary', 'here is your order', 'here are the details of your order',
      'total amount', 'grand total', 'confirm your order', 'ready to place',
      'shall i place', 'confirm the order', 'order details are',
      'confirm order?', '(yes/confirm', 'your order summary',
    ])) {
      if (subStep < 7) setSubStep(7);
      return;
    }

    // 7 → 8 (order placed) : avatar confirms order placed
    if (subStep <= 7 && hasAny(t, [
      'order has been placed', 'order placed', 'order confirmed',
      'order id', 'order number', 'order successfully', 'placed successfully',
      'your order is confirmed', 'thank you for your order',
      'has been placed!', 'has been placed.', 'has been placed,',
    ])) {
      if (placedOrder) {
        setSubStep(8);
      } else if (cartItems.length > 0 && address.street && address.phone) {
        // Avatar said order placed, cart & address filled — trigger real API call
        placeOrder();
      } else if (cartItems.length > 0 && !address.street) {
        // Avatar skipped address step — send user there first
        setSubStep(4);
      }
      return;
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lastMessage]);

  // ── Derived: current stage for progress bar ──────────────────────────────
  const activeStage = subStep > 0 ? (subStepToStage[subStep] || 1) : 0;

  // ── Calculate order pricing ──────────────────────────────────────────────
  const cartSubtotal = cartItems.reduce((s, i) => s + i.total, 0);
  const gst = parseFloat((cartSubtotal * 0.12).toFixed(2));
  const deliveryFee = deliveryOption === 'standard' ? 0 : deliveryOption === 'express' ? 50 : 100;
  const grandTotal = parseFloat((cartSubtotal + gst + deliveryFee).toFixed(2));

  // ── Medicine search ──────────────────────────────────────────────────────
  const doSearch = useCallback(async (q) => {
    if (!q.trim()) { setSearchResults([]); return; }
    setSearching(true);
    try {
      const r = await fetch(`${AVATAR_BACKEND}/medicines/search?q=${encodeURIComponent(q)}`);
      const d = await r.json();
      setSearchResults(d.medicines || []);
    } catch { setSearchResults([]); }
    finally { setSearching(false); }
  }, []);

  // Debounce: 250ms (faster than before for voice responsiveness)
  useEffect(() => {
    const t = setTimeout(() => doSearch(searchQuery), 250);
    return () => clearTimeout(t);
  }, [searchQuery, doSearch]);

  // ── Auto-select when search yields exactly 1 result (voice searched a specific name) ──
  useEffect(() => {
    if (subStep === 1 && showSearch && searchResults.length === 1 && !searching && searchQuery.length >= 3) {
      // Short delay so user can see the result before auto-selecting
      const t = setTimeout(() => selectMedicine(searchResults[0]), 800);
      return () => clearTimeout(t);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchResults, searching]);

  // ── Auto-revert from step 2 if no medicine was found (prevents forever spinner) ──
  useEffect(() => {
    if (subStep === 2 && !selectedMed) {
      const t = setTimeout(() => {
        setSubStep(1);
        setShowSearch(true);
      }, 2500);
      return () => clearTimeout(t);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subStep, selectedMed]);

  // ── Validate address fields ──────────────────────────────────────────────
  const validateAddress = () => {
    const errors = {};
    if (!address.street.trim()) errors.street = 'Required';
    if (!address.city.trim()) errors.city = 'Required';
    if (!address.state.trim()) errors.state = 'Required';
    if (!/^\d{6}$/.test(address.pincode)) errors.pincode = '6 digits required';
    if (!/^[6-9]\d{9}$/.test(address.phone)) errors.phone = 'Valid 10-digit mobile required';
    setAddressErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // ── Place Order ──────────────────────────────────────────────────────────
  const placeOrder = async () => {
    setPlacingOrder(true);
    setOrderError('');
    try {
      const orderData = {
        items: cartItems.map(i => ({
          medicineId: i.medicine._id,
          quantity: i.quantity,
          unitPrice: i.medicine.price,
        })),
        shippingAddress: {
          street: address.street,
          city: address.city,
          state: address.state,
          pincode: address.pincode,
          phone: address.phone,
        },
        paymentMethod: paymentMethod === 'razorpay' ? 'razorpay' : 'cod',
        deliveryOption,
        subtotal: cartSubtotal,
        gst,
        deliveryFee,
        total: grandTotal,
      };

      if (paymentMethod === 'razorpay') {
        // Init Razorpay — successResponse wraps payload under .data
        const initRaw = await fetch(`${AVATAR_BACKEND}/order/razorpay-init`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(orderData),
        }).then(r => r.json());
        const initResp = initRaw.data || initRaw; // unwrap successResponse envelope

        if (!initRaw.success || !initResp.razorpayOrderId) {
          // Fallback: create order directly as COD (Razorpay not available)
          const fallback = await createOrderDirect({ ...orderData, paymentMethod: 'cod' });
          return fallback;
        }

        // Open Razorpay popup
        const options = {
          key: initResp.keyId || razorpayKeyId,
          amount: grandTotal * 100,
          currency: 'INR',
          name: 'MediMart',
          description: 'Medicine Order',
          order_id: initResp.razorpayOrderId,
          handler: async (response) => {
            try {
              const confirmResp = await fetch(`${AVATAR_BACKEND}/order/confirm-payment`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  orderId: initResp.orderId,
                  orderDbId: initResp.orderDbId,
                  razorpay_order_id: response.razorpay_order_id,
                  razorpay_payment_id: response.razorpay_payment_id,
                  razorpay_signature: response.razorpay_signature,
                }),
              }).then(r => r.json());
              const cp = confirmResp.data || confirmResp;
              const finalOrderId  = cp.orderId  || initResp.orderId;
              const finalOrderDbId = cp.orderDbId || initResp.orderDbId;

              // Auto-login so main frontend shows the order without re-login
              let autoToken = null, autoRefreshToken = null;
              try {
                const loginResp = await fetch(`${AVATAR_BACKEND}/auto-login`, {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ phone: address.phone }),
                });
                const ld = (await loginResp.json());
                const d = ld.data || ld;
                autoToken = d.accessToken || null;
                autoRefreshToken = d.refreshToken || null;
              } catch { /* non-fatal */ }

              setPlacedOrder({
                orderId: finalOrderId,
                orderDbId: finalOrderDbId,
                autoToken,
                autoRefreshToken,
                total: grandTotal,
                paymentMethod: 'Razorpay',
              });
              setSubStep(8);
            } catch {
              setOrderError('Payment confirmation failed. Contact support with your payment ID.');
            }
          },
          prefill: { contact: address.phone },
          theme: { color: '#fda625' },
        };
        if (window.Razorpay) {
          const rzp = new window.Razorpay(options);
          rzp.open();
        } else {
          // Load Razorpay script dynamically
          const script = document.createElement('script');
          script.src = 'https://checkout.razorpay.com/v1/checkout.js';
          script.onload = () => {
            const rzp = new window.Razorpay(options);
            rzp.open();
          };
          document.body.appendChild(script);
        }
        setPlacingOrder(false);
        return;
      }

      // COD order
      await createOrderDirect(orderData);
    } catch (err) {
      setOrderError(err.message || 'Order placement failed. Please try again.');
      setPlacingOrder(false);
    }
  };

  const createOrderDirect = async (orderData) => {
    const resp = await fetch(`${AVATAR_BACKEND}/order/create`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(orderData),
    });
    const data = await resp.json();
    // successResponse wraps payload under data.data: { orderId, orderDbId, total, ... }
    const payload = data.data || data;
    if (data.success || payload.orderId || payload.order) {
      const orderId = payload.orderId || payload.order?.orderId || `ORD_${Date.now()}`;
      const orderDbId = payload.orderDbId || payload.order?._id || null;

      // Get auto-login token so main frontend can show orders without requiring separate login
      let autoToken = null;
      let autoRefreshToken = null;
      try {
        const loginResp = await fetch(`${AVATAR_BACKEND}/auto-login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ phone: address.phone }),
        });
        const loginData = await loginResp.json();
        const d = loginData.data || loginData;
        autoToken = d.accessToken || null;
        autoRefreshToken = d.refreshToken || null;
      } catch { /* non-fatal — user can still manually log in */ }

      setPlacedOrder({
        orderId,
        orderDbId,  // MongoDB _id — used for /orders/:id navigation
        autoToken,  // JWT for auto-login on main frontend
        autoRefreshToken,  // refresh token for persistent session
        total: grandTotal,
        paymentMethod: paymentMethod === 'cod' ? 'Cash on Delivery' : 'Razorpay',
      });
      setSubStep(8);
    } else {
      throw new Error(payload.message || data.message || data.error || 'Order creation failed');
    }
    setPlacingOrder(false);
  };

  // ── Intent handler ───────────────────────────────────────────────────────
  const handleIntent = (intent) => {
    if (intent === 'START_ORDER') { setSubStep(1); setShowSearch(false); }
    else if (intent === 'SELECT_MED_1') selectMedicine(featuredMeds[0]);
    else if (intent === 'SELECT_MED_2') selectMedicine(featuredMeds[1]);
    else if (intent === 'SELECT_MED_3') selectMedicine(featuredMeds[2]);
    else if (intent === 'OPEN_SEARCH') { setShowSearch(true); }
    else if (intent.startsWith('SET_QTY_')) {
      const q = parseInt(intent.replace('SET_QTY_', ''));
      setQuantity(q);
      // Voice UX: saying "2" at quantity step means "2 units, add to cart"
      addToCart(q);
    }
    else if (intent === 'ADD_TO_CART') addToCart();
    else if (intent === 'CANCEL') resetFlow();
    // Global cancel also handled via top-of-effect guard above
    else if (intent === 'ADD_MORE') { setSubStep(1); setShowSearch(false); }
    else if (intent === 'PROCEED_CHECKOUT') setSubStep(4);
    else if (intent === 'ADDRESS_DONE') { if (validateAddress()) setSubStep(5); }
    else if (intent === 'BACK') setSubStep(prev => Math.max(1, prev - 1));
    else if (intent === 'DELIVERY_STANDARD') { setDeliveryOption('standard'); setSubStep(6); }
    else if (intent === 'DELIVERY_EXPRESS') { setDeliveryOption('express'); setSubStep(6); }
    else if (intent === 'DELIVERY_SAMEDAY') { setDeliveryOption('sameday'); setSubStep(6); }
    else if (intent === 'PAY_COD') { setPaymentMethod('cod'); setSubStep(7); }
    else if (intent === 'PAY_ONLINE') { setPaymentMethod('razorpay'); setSubStep(7); }
    else if (intent === 'CONFIRM_ORDER') placeOrder();
    else if (intent === 'BACK_FROM_SUMMARY') setSubStep(6);
    else if (intent === 'NAV_ORDERS') window.open(`${MAIN_FRONTEND}/orders`, '_blank');
    else if (intent === 'NAV_HOME') window.open(`${MAIN_FRONTEND}/`, '_blank');
    else if (intent === 'NAV_TRACK') window.open(`${MAIN_FRONTEND}/orders/${placedOrder?.orderId}`, '_blank');
    else if (intent === 'NAV_INVOICE') window.open(`${MAIN_FRONTEND}/orders/${placedOrder?.orderId}/invoice`, '_blank');
  };

  const selectMedicine = (med) => {
    if (!med) return;
    setSelectedMed(med);
    setQuantity(1);
    setSubStep(2);
    setShowSearch(false);
  };

  const addToCart = (overrideQty) => {
    if (!selectedMed) return;
    if (selectedMed.prescriptionRequired) {
      setOrderError('This medicine requires a valid prescription. Please upload your prescription first, then continue checkout.');
      return;
    }
    const qty = (overrideQty !== undefined && overrideQty >= 1) ? overrideQty : quantity;
    setCartItems(prev => {
      const existing = prev.find(i => i.medicine._id === selectedMed._id);
      if (existing) {
        return prev.map(i => i.medicine._id === selectedMed._id
          ? { ...i, quantity: i.quantity + qty, total: parseFloat(((i.quantity + qty) * i.medicine.price).toFixed(2)) }
          : i
        );
      }
      return [...prev, { medicine: selectedMed, quantity: qty, total: parseFloat((qty * selectedMed.price).toFixed(2)) }];
    });
    setSubStep(3);
  };

  const removeFromCart = (medId) => {
    setCartItems(prev => prev.filter(i => i.medicine._id !== medId));
  };

  const resetFlow = () => {
    setSubStep(0);
    setCartItems([]);
    setSelectedMed(null);
    setQuantity(1);
    setAddress({ street: '', city: '', state: '', pincode: '', phone: '' });
    setDeliveryOption('standard');
    setPaymentMethod('cod');
    setPlacedOrder(null);
    setOrderError('');
    setShowSearch(false);
    setSearchQuery('');
  };

  // ───────────────────────────────────────────────────────────────────────
  // Render
  // ───────────────────────────────────────────────────────────────────────
  return (
    <div
      className="pointer-events-auto"
      style={{
        width: '340px',
        height: '100vh',
        display: 'flex',
        flexDirection: 'column',
        background: 'rgba(10, 12, 30, 0.88)',
        backdropFilter: 'blur(18px)',
        borderRight: '1px solid rgba(255,204,126,0.2)',
        fontFamily: "'Segoe UI', sans-serif",
        overflow: 'hidden',
        flexShrink: 0,
      }}
    >
      {/* ── Header ──────────────────────────────────────────────────────── */}
      <div style={{
        padding: '14px 16px 10px',
        borderBottom: '1px solid rgba(255,204,126,0.15)',
        background: 'rgba(255,204,126,0.05)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: 20 }}>🏥</span>
          <div>
            <div style={{ color: '#ffcc7e', fontWeight: 700, fontSize: 13, letterSpacing: 0.5 }}>MediMart Voice Order</div>
            <div style={{ color: 'rgba(255,255,255,0.45)', fontSize: 10 }}>Dr. Med_Liv • Speak to order</div>
          </div>
          {subStep > 0 && (
            <button
              onClick={resetFlow}
              style={{ marginLeft: 'auto', background: 'rgba(255,80,80,0.15)', border: '1px solid rgba(255,80,80,0.3)', color: '#ff8080', borderRadius: 6, padding: '3px 8px', fontSize: 10, cursor: 'pointer' }}
            >✕ Reset</button>
          )}
        </div>
      </div>

      {/* ── Progress Stages Bar ──────────────────────────────────────────── */}
      <div style={{ padding: '12px 16px 8px' }}>
        <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
          {STAGES.map((st, idx) => {
            const done = activeStage > st.id;
            const active = activeStage === st.id;
            return (
              <div key={st.id} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
                <div style={{
                  width: 28, height: 28, borderRadius: '50%',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  fontSize: done ? 13 : 12,
                  background: done ? 'rgba(52,211,153,0.25)' : active ? 'rgba(255,204,126,0.25)' : 'rgba(255,255,255,0.05)',
                  border: `2px solid ${done ? '#34d399' : active ? '#ffcc7e' : 'rgba(255,255,255,0.12)'}`,
                  transition: 'all 0.3s',
                  boxShadow: active ? '0 0 10px rgba(255,204,126,0.4)' : 'none',
                }}>
                  {done ? '✓' : st.icon}
                </div>
                <div style={{
                  fontSize: 8, textAlign: 'center', lineHeight: 1.2,
                  color: done ? '#34d399' : active ? '#ffcc7e' : 'rgba(255,255,255,0.3)',
                  fontWeight: active ? 700 : 400,
                }}>
                  {st.label}
                </div>
                {idx < STAGES.length - 1 && (
                  <div style={{
                    position: 'absolute', display: 'none',
                  }} />
                )}
              </div>
            );
          })}
        </div>
        {/* Connecting line */}
        <div style={{ height: 2, background: 'rgba(255,255,255,0.08)', borderRadius: 1, marginTop: 4, position: 'relative' }}>
          <div style={{
            height: '100%', borderRadius: 1,
            background: 'linear-gradient(90deg, #34d399, #ffcc7e)',
            width: activeStage > 0 ? `${Math.min(100, ((activeStage - 1) / (STAGES.length - 1)) * 100)}%` : '0%',
            transition: 'width 0.5s ease',
          }} />
        </div>
      </div>

      {/* ── Live Processing Status Strip — always visible ─────────────── */}
      {(() => {
        const isActive = isListening || isLoading || isBusy || isSpeaking;
        const dotColor = isListening ? '#ef4444' : isLoading ? '#f59e0b' : isSpeaking ? '#3b82f6' : '#34d399';
        const bg       = isListening ? 'rgba(239,68,68,0.15)'  : isLoading ? 'rgba(251,191,36,0.15)' : isSpeaking ? 'rgba(96,165,250,0.15)' : 'rgba(52,211,153,0.08)';
        const border   = isListening ? 'rgba(239,68,68,0.35)'  : isLoading ? 'rgba(251,191,36,0.35)' : isSpeaking ? 'rgba(96,165,250,0.35)' : 'rgba(52,211,153,0.2)';
        const textColor= isListening ? '#fca5a5' : isLoading ? '#fde68a' : isSpeaking ? '#93c5fd' : '#6ee7b7';
        const label    = isListening
          ? (transcript ? `🎤 "${transcript.length > 30 ? transcript.slice(0, 30) + '…' : transcript}"` : '🎤 Listening…')
          : isLoading   ? '⏳ Processing your request…'
          : isSpeaking  ? '🔊 Avatar is speaking…'
          : (isBusy     ? '🔄 Working…'
                       : (transcript ? `💬 Heard: "${transcript.length > 28 ? transcript.slice(0, 28) + '…' : transcript}"` : '✅ Ready — speak or type'));
        return (
          <div style={{
            margin: '0 12px 6px',
            borderRadius: 8,
            padding: '7px 12px',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            fontSize: 11,
            fontWeight: 600,
            background: bg,
            border: `1px solid ${border}`,
            color: textColor,
            transition: 'background 0.4s, border 0.4s, color 0.4s',
          }}>
            <span style={{
              width: 7, height: 7, borderRadius: '50%', flexShrink: 0,
              background: dotColor,
              boxShadow: `0 0 6px ${dotColor}`,
              animation: isActive ? 'pulse 1s infinite' : 'none',
            }} />
            <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {label}
            </span>
          </div>
        );
      })()}

      {/* ── Active Step Panel (scrollable) ──────────────────────────────── */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '0 12px 12px' }}>
        {subStep === 0 && (
          <IdlePanel onStart={() => setSubStep(1)} />
        )}

        {/* ═══ LIVE ORDER PROGRESS CARD — always visible once order starts ═══ */}
        {subStep >= 1 && (selectedMed || cartItems.length > 0) && (
          <LiveOrderCard
            selectedMed={selectedMed}
            quantity={quantity}
            cartItems={cartItems}
            subtotal={cartSubtotal}
            deliveryOption={deliveryOption}
            paymentMethod={paymentMethod}
            placedOrder={placedOrder}
            subStep={subStep}
            gst={gst}
            deliveryFee={deliveryFee}
            grandTotal={grandTotal}
          />
        )}

        {/* ═══ STEP 1 — Medicine Selection ═══ */}
        {subStep === 1 && (
          <MedicineSelectionStep
            featuredMeds={featuredMeds}
            featuredLoading={featuredLoading}
            showSearch={showSearch}
            searchQuery={searchQuery}
            searchResults={searchResults}
            searching={searching}
            onSearchChange={setSearchQuery}
            onShowSearch={() => setShowSearch(true)}
            onSelect={selectMedicine}
            onRefreshFeatured={fetchFeatured}
            onRetrySearch={() => doSearch(searchQuery)}
          />
        )}

        {/* ═══ STEP 2 — Quantity + Add to Cart ═══ */}
        {subStep === 2 && selectedMed && (
          <QuantityStep
            medicine={selectedMed}
            quantity={quantity}
            onQuantityChange={setQuantity}
            onAddToCart={addToCart}
            onCancel={() => setSubStep(1)}
            orderError={orderError}
          />
        )}
        {subStep === 2 && !selectedMed && (
          <div>
            <div style={{ display:'flex', alignItems:'center', gap:6, margin:'8px 0 10px', padding:'7px 10px', borderRadius:8, background:'rgba(251,191,36,0.1)', border:'1px solid rgba(251,191,36,0.25)' }}>
              <span style={{ fontSize:14, animation:'pulse 1s infinite' }}>🔍</span>
              <div>
                <div style={{ color:'#fde68a', fontSize:11, fontWeight:600 }}>Searching medicine…</div>
                <div style={{ color:'rgba(255,255,255,0.35)', fontSize:9 }}>Reverting to selection in a moment</div>
              </div>
            </div>
            <MedicineSelectionStep
              featuredMeds={featuredMeds}
              featuredLoading={featuredLoading}
              showSearch={true}
              searchQuery={searchQuery}
              searchResults={searchResults}
              searching={searching}
              onSearchChange={setSearchQuery}
              onShowSearch={() => setShowSearch(true)}
              onSelect={selectMedicine}
              onRefreshFeatured={fetchFeatured}
              onRetrySearch={() => doSearch(searchQuery)}
            />
          </div>
        )}

        {/* ═══ STEP 3 — Cart Review ═══ */}
        {subStep === 3 && (
          <CartStep
            cartItems={cartItems}
            subtotal={cartSubtotal}
            onRemove={removeFromCart}
            onAddMore={() => { setSubStep(1); setShowSearch(false); }}
            onCheckout={() => setSubStep(4)}
            onCancel={resetFlow}
          />
        )}

        {/* ═══ STEP 4 — Delivery Address ═══ */}
        {subStep === 4 && (
          <AddressStep
            address={address}
            errors={addressErrors}
            onChange={(field, val) => setAddress(prev => ({ ...prev, [field]: val }))}
            onBack={() => setSubStep(3)}
            onContinue={() => { if (validateAddress()) setSubStep(5); }}
          />
        )}

        {/* ═══ STEP 5 — Delivery Option ═══ */}
        {subStep === 5 && (
          <DeliveryStep
            selected={deliveryOption}
            onSelect={(opt) => { setDeliveryOption(opt); setSubStep(6); }}
            onBack={() => setSubStep(4)}
          />
        )}

        {/* ═══ STEP 6 — Payment Method ═══ */}
        {subStep === 6 && (
          <PaymentStep
            selected={paymentMethod}
            onSelect={(m) => { setPaymentMethod(m); setSubStep(7); }}
            onBack={() => setSubStep(5)}
          />
        )}

        {/* ═══ STEP 7 — Order Summary ═══ */}
        {subStep === 7 && (
          <SummaryStep
            cartItems={cartItems}
            address={address}
            deliveryOption={deliveryOption}
            paymentMethod={paymentMethod}
            subtotal={cartSubtotal}
            gst={gst}
            deliveryFee={deliveryFee}
            grandTotal={grandTotal}
            placing={placingOrder}
            error={orderError}
            onBack={() => setSubStep(6)}
            onPlace={placeOrder}
          />
        )}

        {/* ═══ STEP 8 — Order Placed ═══ */}
        {subStep === 8 && placedOrder && (() => {
          // Build main-frontend URL, appending auto-login token if available
          const mkUrl = (path) => {
            const base = `${MAIN_FRONTEND}${path}`;
            if (!placedOrder.autoToken) return base;
            const params = new URLSearchParams({ at: placedOrder.autoToken });
            if (placedOrder.autoRefreshToken) params.set('rt', placedOrder.autoRefreshToken);
            return `${base}?${params.toString()}`;
          };
          const orderNavId = placedOrder.orderDbId || placedOrder.orderId;
          return (
            <PlacedStep
              orderId={placedOrder.orderId}
              total={placedOrder.total}
              paymentMethod={placedOrder.paymentMethod}
              onViewOrders={() => window.open(mkUrl('/orders'), '_blank')}
              onShopping={() => window.open(mkUrl('/'), '_blank')}
              onTrack={() => window.open(mkUrl(`/orders/${orderNavId}`), '_blank')}
              onInvoice={() => window.open(mkUrl(`/invoice/${orderNavId}`), '_blank')}
              onReset={resetFlow}
            />
          );
        })()}
      </div>

      {/* ── Voice Step Hint ───────────────────────────────────────────────── */}
      <VoiceHint subStep={subStep} />
    </div>
  );
}

// ───────────────────────────────────────────────────────────────────────────
// Sub-Components
// ───────────────────────────────────────────────────────────────────────────

// ── Live Order Progress Card ─────────────────────────────────────────────
function LiveRow({ icon, label, value, sub, color, done }) {
  return (
    <div style={{ padding: '6px 12px', borderBottom: '1px solid rgba(255,255,255,0.05)', display: 'flex', alignItems: 'center', gap: 8 }}>
      <span style={{ fontSize: 15, flexShrink: 0 }}>{icon}</span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
          <span style={{ color: 'rgba(255,255,255,0.3)', fontSize: 9, fontWeight: 700, letterSpacing: 0.5 }}>{label.toUpperCase()}</span>
          {done && <span style={{ color: '#34d399', fontSize: 9 }}>✓</span>}
        </div>
        <div style={{ color: color || '#fff', fontWeight: 700, fontSize: 11, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{value}</div>
        {sub && <div style={{ color: 'rgba(255,255,255,0.3)', fontSize: 9 }}>{sub}</div>}
      </div>
    </div>
  );
}

function LiveOrderCard({ selectedMed, quantity, cartItems, subtotal, deliveryOption, paymentMethod, placedOrder, subStep, gst, deliveryFee, grandTotal }) {
  if (!selectedMed && cartItems.length === 0) return null;
  return (
    <div style={{ marginBottom: 10, borderRadius: 10, border: '1px solid rgba(255,204,126,0.3)', background: 'rgba(10,12,30,0.6)', overflow: 'hidden' }}>
      <div style={{ padding: '7px 12px', background: 'rgba(255,204,126,0.12)', borderBottom: '1px solid rgba(255,204,126,0.2)', display: 'flex', alignItems: 'center', gap: 6 }}>
        <span style={{ fontSize: 12 }}>📋</span>
        <span style={{ color: '#ffcc7e', fontSize: 10, fontWeight: 700, letterSpacing: 1 }}>LIVE ORDER PROGRESS</span>
        {placedOrder && <span style={{ marginLeft: 'auto', color: '#34d399', fontSize: 10, fontWeight: 700 }}>✅ CONFIRMED</span>}
      </div>

      {/* Selected medicine */}
      {selectedMed && (
        <LiveRow
          icon="💊" label="Medicine"
          value={selectedMed.name}
          sub={`₹${selectedMed.price} per unit`}
          color="#93c5fd"
          done={cartItems.length > 0}
        />
      )}

      {/* Cart items */}
      {cartItems.map((item, i) => (
        <LiveRow
          key={i} icon="🛒" label={`Added to Cart`}
          value={`${item.quantity}x ${item.medicine.name}`}
          sub={`₹${item.medicine.price} × ${item.quantity} = ₹${item.total.toFixed(2)}`}
          color="#34d399" done
        />
      ))}

      {/* Cart subtotal */}
      {cartItems.length > 0 && (
        <LiveRow
          icon="🧮" label="Cart Subtotal"
          value={`₹${subtotal.toFixed(2)}`}
          sub={`+₹${gst.toFixed(2)} GST (12%)`}
          color="#a78bfa"
        />
      )}

      {/* Delivery */}
      {subStep >= 5 && (
        <LiveRow
          icon="🚚" label="Delivery Method"
          value={deliveryOption === 'standard' ? 'Standard (Free, 3–5 days)' : deliveryOption === 'express' ? 'Express (+₹50, 1–2 days)' : 'Same-Day (+₹100)'}
          color="#fb923c" done
        />
      )}

      {/* Payment */}
      {subStep >= 6 && (
        <LiveRow
          icon="💳" label="Payment Method"
          value={paymentMethod === 'cod' ? 'Cash on Delivery' : 'Razorpay (Online)'}
          color="#f472b6" done
        />
      )}

      {/* Grand total */}
      {subStep >= 7 && cartItems.length > 0 && (
        <LiveRow
          icon="🧾" label="Grand Total"
          value={`₹${grandTotal.toFixed(2)}`}
          sub={`Cart ₹${subtotal.toFixed(2)} + GST ₹${gst.toFixed(2)} + Delivery ₹${deliveryFee}`}
          color="#ffcc7e"
        />
      )}

      {/* Order Placed */}
      {placedOrder && (
        <div style={{ padding: '8px 12px', background: 'rgba(52,211,153,0.1)', borderTop: '1px solid rgba(52,211,153,0.25)', display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: 18 }}>✅</span>
          <div>
            <div style={{ color: '#34d399', fontWeight: 700, fontSize: 12 }}>Order Placed Successfully!</div>
            <div style={{ color: 'rgba(255,255,255,0.45)', fontSize: 10 }}>Order ID: #{placedOrder.orderId}</div>
            <div style={{ color: '#fde68a', fontSize: 10 }}>Total Paid: ₹{placedOrder.total?.toFixed(2)} via {placedOrder.paymentMethod}</div>
          </div>
        </div>
      )}
    </div>
  );
}

function IdlePanel({ onStart }) {
  return (
    <div style={{ paddingTop: 20, textAlign: 'center' }}>
      <div style={{ fontSize: 40, marginBottom: 12 }}>🎤</div>
      <p style={{ color: 'rgba(255,255,255,0.6)', fontSize: 12, lineHeight: 1.6, marginBottom: 16 }}>
        Say <strong style={{ color: '#ffcc7e' }}>"Order Medicine"</strong> or<br/>click below to start
      </p>
      <button onClick={onStart} style={{
        background: 'linear-gradient(135deg, #fda625, #ffcc7e)',
        border: 'none', borderRadius: 10, padding: '10px 28px',
        color: '#000', fontWeight: 700, fontSize: 13, cursor: 'pointer',
        boxShadow: '0 4px 15px rgba(253,166,37,0.3)',
      }}>
        🛒 Start Order
      </button>
    </div>
  );
}

function MedicineSelectionStep({ featuredMeds, featuredLoading, showSearch, searchQuery, searchResults, searching, onSearchChange, onShowSearch, onSelect, onRefreshFeatured, onRetrySearch }) {
  return (
    <div style={{ paddingTop: 10 }}>
      <StepHeader step={1} title="Which medicine would you like to order?" />

      {/* Loading shimmer for featured meds */}
      {featuredLoading && featuredMeds.length === 0 && (
        <div style={{ marginBottom: 6 }}>
          {[1, 2, 3].map(i => (
            <div key={i} style={{
              ...medicineCardStyle,
              cursor: 'default',
              background: 'rgba(255,255,255,0.04)',
              border: '1px solid rgba(255,255,255,0.07)',
              animation: 'pulse 1.5s infinite',
            }}>
              <div style={{ width: 22, height: 14, borderRadius: 4, background: 'rgba(255,204,126,0.15)' }} />
              <div style={{ flex: 1 }}>
                <div style={{ height: 12, borderRadius: 6, background: 'rgba(255,255,255,0.1)', marginBottom: 5, width: '70%' }} />
                <div style={{ height: 10, borderRadius: 5, background: 'rgba(255,255,255,0.06)', width: '45%' }} />
              </div>
            </div>
          ))}
          <div style={{ color: 'rgba(255,255,255,0.35)', fontSize: 10, textAlign: 'center', marginBottom: 8, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5 }}>
            <span style={{ display: 'inline-block', width: 6, height: 6, borderRadius: '50%', background: '#ffcc7e', animation: 'pulse 1s infinite' }} />
            Loading medicines from inventory…
            <button onClick={onRefreshFeatured} style={{ marginLeft: 6, background: 'rgba(255,204,126,0.2)', border: '1px solid rgba(255,204,126,0.35)', color: '#ffcc7e', borderRadius: 4, padding: '1px 7px', fontSize: 9, cursor: 'pointer' }}>↺ Retry</button>
          </div>
        </div>
      )}

      {featuredMeds.slice(0, 3).map((med, idx) => (
        <button key={med._id || idx} onClick={() => onSelect(med)} style={medicineCardStyle}>
          <span style={{ fontWeight: 700, color: '#ffcc7e', fontSize: 14, minWidth: 22 }}>{idx + 1}️⃣</span>
          <div style={{ flex: 1, textAlign: 'left', minWidth: 0 }}>
            <div style={{ color: '#fff', fontSize: 12, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{med.name}</div>
            <div style={{ display: 'flex', gap: 6, marginTop: 3 }}>
              <PillBadge color="#34d399">₹{med.price}</PillBadge>
              <PillBadge color={med.stockQuantity > 0 ? '#60a5fa' : '#f87171'}>
                {med.stockQuantity > 0 ? `${med.stockQuantity} in stock` : 'Out of stock'}
              </PillBadge>
            </div>
          </div>
          <span style={{ color: '#ffcc7e', fontSize: 16 }}>›</span>
        </button>
      ))}

      {/* Other / Search */}
      {!showSearch ? (
        <button onClick={onShowSearch} style={{ ...medicineCardStyle, borderColor: 'rgba(255,204,126,0.3)' }}>
          <span style={{ fontWeight: 700, color: '#ffcc7e', fontSize: 14 }}>4️⃣</span>
          <span style={{ color: 'rgba(255,255,255,0.7)', fontSize: 12 }}>Other Medicine (Search)</span>
          <span style={{ color: '#ffcc7e', fontSize: 14 }}>🔍</span>
        </button>
      ) : (
        <div style={{ marginTop: 8 }}>
          <div style={{ color: 'rgba(255,255,255,0.5)', fontSize: 10, marginBottom: 4 }}>
            🎙️ Just <strong style={{ color: '#ffcc7e' }}>say the medicine name</strong> — or type below
          </div>
          <input
            autoFocus
            value={searchQuery}
            onChange={e => onSearchChange(e.target.value)}
            placeholder="e.g. paracetamol, dolo, calpol..."
            style={{
              width: '100%', background: 'rgba(255,255,255,0.08)',
              border: '1px solid rgba(255,204,126,0.5)',
              borderRadius: 8, padding: '9px 12px', color: '#fff', fontSize: 12, outline: 'none',
              boxSizing: 'border-box',
            }}
          />
          {searching && (
            <div style={{ color: 'rgba(255,255,255,0.4)', fontSize: 11, marginTop: 4, display: 'flex', alignItems: 'center', gap: 4 }}>
              <span style={{ display: 'inline-block', width: 8, height: 8, borderRadius: '50%', background: '#ffcc7e', animation: 'pulse 1s infinite' }} />
              Searching database...
            </div>
          )}
          {searchResults.map((med, idx) => (
            <button key={med._id || idx} onClick={() => onSelect(med)} style={{ ...medicineCardStyle, marginTop: 4 }}>
              <span style={{ fontWeight: 700, color: '#ffcc7e', fontSize: 13, minWidth: 20 }}>{idx + 1}.</span>
              <div style={{ flex: 1, textAlign: 'left' }}>
                <div style={{ color: '#fff', fontSize: 11, fontWeight: 600 }}>{med.name}</div>
                <div style={{ display: 'flex', gap: 4, marginTop: 2 }}>
                  <PillBadge color="#34d399">₹{med.price}</PillBadge>
                  <PillBadge color={med.stockQuantity > 0 ? '#60a5fa' : '#f87171'}>
                    {med.stockQuantity > 0 ? `${med.stockQuantity} in stock` : 'Out of stock'}
                  </PillBadge>
                </div>
              </div>
              <span style={{ color: '#ffcc7e' }}>›</span>
            </button>
          ))}
          {!searching && searchQuery && searchResults.length === 0 && (
            <div style={{ marginTop: 6, textAlign: 'center' }}>
              <div style={{ color: '#f87171', fontSize: 11, marginBottom: 5 }}>❌ No medicines found for "{searchQuery}"</div>
              <button onClick={onRetrySearch} style={{ background: 'rgba(255,204,126,0.15)', border: '1px solid rgba(255,204,126,0.4)', color: '#ffcc7e', borderRadius: 5, padding: '3px 10px', fontSize: 10, cursor: 'pointer' }}>↺ Retry Search</button>
              <div style={{ color: 'rgba(255,255,255,0.3)', fontSize: 9, marginTop: 3 }}>Server cache may still be warming up</div>
            </div>
          )}
          {searchResults.length > 0 && (
            <div style={{ color: 'rgba(255,255,255,0.35)', fontSize: 10, marginTop: 4, textAlign: 'center' }}>🎙️ Say "one", "two", "three" to select</div>
          )}
        </div>
      )}
    </div>
  );
}

function QuantityStep({ medicine, quantity, onQuantityChange, onAddToCart, onCancel, orderError }) {
  const total = parseFloat((quantity * medicine.price).toFixed(2));
  return (
    <div style={{ paddingTop: 10 }}>
      <StepHeader step={2} title="Selected Medicine" />
      <div style={{ background: 'rgba(255,204,126,0.08)', border: '1px solid rgba(255,204,126,0.2)', borderRadius: 10, padding: 12, marginBottom: 12 }}>
        <div style={{ color: '#ffcc7e', fontWeight: 700, fontSize: 13, marginBottom: 4 }}>{medicine.name}</div>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
          <span style={{ color: 'rgba(255,255,255,0.5)', fontSize: 11 }}>Price per unit</span>
          <span style={{ color: '#34d399', fontWeight: 700, fontSize: 13 }}>₹{medicine.price}</span>
        </div>

        {/* Quantity Selector */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, justifyContent: 'center', margin: '10px 0' }}>
          <button onClick={() => onQuantityChange(Math.max(1, quantity - 1))} style={qtyBtnStyle}>−</button>
          <span style={{ color: '#fff', fontWeight: 700, fontSize: 18, minWidth: 32, textAlign: 'center' }}>{quantity}</span>
          <button onClick={() => onQuantityChange(Math.min(medicine.stockQuantity || 99, quantity + 1))} style={qtyBtnStyle}>+</button>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: 8, borderTop: '1px solid rgba(255,255,255,0.1)' }}>
          <span style={{ color: 'rgba(255,255,255,0.6)', fontSize: 12 }}>Total:</span>
          <span style={{ color: '#ffcc7e', fontWeight: 700, fontSize: 14 }}>₹{total}</span>
        </div>
      </div>

      {medicine.prescriptionRequired && (
        <div style={{
          background: 'rgba(248,113,113,0.12)',
          border: '1px solid rgba(248,113,113,0.35)',
          borderRadius: 8,
          padding: '8px 10px',
          color: '#fca5a5',
          fontSize: 11,
          marginBottom: 10,
          lineHeight: 1.5,
        }}>
          Prescription required for this medicine. Please upload and validate your prescription before adding to cart.
          <div style={{ marginTop: 6 }}>
            <a
              href={`${MAIN_FRONTEND}/prescriptions`}
              target="_blank"
              rel="noreferrer"
              style={{ color: '#fde68a', fontSize: 11, fontWeight: 700, textDecoration: 'underline' }}
            >
              Open Prescription Upload
            </a>
          </div>
        </div>
      )}

      {orderError && (
        <div style={{ color: '#f87171', fontSize: 11, marginBottom: 8 }}>{orderError}</div>
      )}

      <div style={{ display: 'flex', gap: 8 }}>
        <button onClick={onCancel} style={{ ...actionBtnStyle, background: 'rgba(255,80,80,0.15)', color: '#ff8080', border: '1px solid rgba(255,80,80,0.3)', flex: 1 }}>
          Cancel
        </button>
        <button onClick={onAddToCart} disabled={medicine.prescriptionRequired} style={{ ...actionBtnStyle, background: 'linear-gradient(135deg,#22c55e,#16a34a)', color: '#fff', flex: 2, opacity: medicine.prescriptionRequired ? 0.55 : 1, cursor: medicine.prescriptionRequired ? 'not-allowed' : 'pointer' }}>
          🛒 Add to Cart
        </button>
      </div>
    </div>
  );
}

function CartStep({ cartItems, subtotal, onRemove, onAddMore, onCheckout, onCancel }) {
  return (
    <div style={{ paddingTop: 10 }}>
      <StepHeader step={3} title={`Your Cart (${cartItems.length} item${cartItems.length !== 1 ? 's' : ''})`} />

      {cartItems.length === 0 ? (
        <div style={{ textAlign: 'center', color: 'rgba(255,255,255,0.4)', fontSize: 12, padding: '20px 0' }}>Cart is empty</div>
      ) : (
        <div style={{ marginBottom: 10 }}>
          {cartItems.map((item, idx) => (
            <div key={idx} style={{
              background: 'rgba(255,255,255,0.04)', borderRadius: 8, padding: '8px 10px',
              marginBottom: 6, display: 'flex', alignItems: 'center', gap: 8,
              border: '1px solid rgba(255,255,255,0.08)',
            }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ color: '#fff', fontSize: 11, fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{item.medicine.name}</div>
                <div style={{ color: 'rgba(255,255,255,0.5)', fontSize: 10, marginTop: 2 }}>₹{item.medicine.price} × {item.quantity}</div>
              </div>
              <span style={{ color: '#34d399', fontWeight: 700, fontSize: 12 }}>₹{item.total}</span>
              <button onClick={() => onRemove(item.medicine._id)} style={{ background: 'none', border: 'none', color: '#f87171', cursor: 'pointer', fontSize: 14, padding: '0 4px' }}>✕</button>
            </div>
          ))}
          <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderTop: '1px solid rgba(255,255,255,0.1)', marginTop: 4 }}>
            <span style={{ color: 'rgba(255,255,255,0.6)', fontSize: 12 }}>Subtotal</span>
            <span style={{ color: '#ffcc7e', fontWeight: 700, fontSize: 13 }}>₹{subtotal.toFixed(2)}</span>
          </div>
        </div>
      )}

      <div style={{ color: 'rgba(255,255,255,0.5)', fontSize: 11, marginBottom: 8 }}>Want to add more medicines to this order?</div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <button onClick={onAddMore} style={{ ...actionBtnStyle, background: 'rgba(96,165,250,0.15)', color: '#60a5fa', border: '1px solid rgba(96,165,250,0.3)' }}>
          1️⃣ Add Another Medicine
        </button>
        <button onClick={onCheckout} disabled={cartItems.length === 0} style={{ ...actionBtnStyle, background: 'linear-gradient(135deg,#fda625,#ffcc7e)', color: '#000', opacity: cartItems.length === 0 ? 0.4 : 1 }}>
          2️⃣ Proceed to Checkout →
        </button>
        <button onClick={onCancel} style={{ ...actionBtnStyle, background: 'rgba(255,80,80,0.1)', color: '#f87171', border: '1px solid rgba(255,80,80,0.2)' }}>
          Cancel Order
        </button>
      </div>
    </div>
  );
}

function AddressStep({ address, errors, onChange, onBack, onContinue }) {
  const fields = [
    { key: 'street', label: 'Street Address *', placeholder: 'Building name, street, area' },
    { key: 'city', label: 'City *', placeholder: 'City name' },
    { key: 'state', label: 'State *', placeholder: 'State name' },
    { key: 'pincode', label: 'Pincode *', placeholder: '6-digit pincode' },
    { key: 'phone', label: 'Phone *', placeholder: '10-digit mobile number' },
  ];
  return (
    <div style={{ paddingTop: 10 }}>
      <StepHeader step={4} title="Delivery Address" />
      {fields.map(f => (
        <div key={f.key} style={{ marginBottom: 8 }}>
          <label style={{ color: 'rgba(255,255,255,0.5)', fontSize: 10, display: 'block', marginBottom: 3 }}>{f.label}</label>
          <input
            value={address[f.key]}
            onChange={e => onChange(f.key, e.target.value)}
            placeholder={f.placeholder}
            style={{
              width: '100%', background: errors[f.key] ? 'rgba(248,113,113,0.1)' : 'rgba(255,255,255,0.07)',
              border: `1px solid ${errors[f.key] ? 'rgba(248,113,113,0.5)' : 'rgba(255,255,255,0.15)'}`,
              borderRadius: 7, padding: '7px 10px', color: '#fff', fontSize: 11, outline: 'none',
              boxSizing: 'border-box',
            }}
          />
          {errors[f.key] && <div style={{ color: '#f87171', fontSize: 10, marginTop: 2 }}>{errors[f.key]}</div>}
        </div>
      ))}
      <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
        <button onClick={onBack} style={{ ...actionBtnStyle, background: 'rgba(255,255,255,0.08)', color: '#fff', flex: 1 }}>← Back</button>
        <button onClick={onContinue} style={{ ...actionBtnStyle, background: 'linear-gradient(135deg,#fda625,#ffcc7e)', color: '#000', flex: 2 }}>Continue →</button>
      </div>
    </div>
  );
}

function DeliveryStep({ selected, onSelect, onBack }) {
  const options = [
    { id: 'standard', icon: '📦', title: 'Standard Delivery', sub: '3-5 business days', price: 'FREE', color: '#34d399' },
    { id: 'express', icon: '🚀', title: 'Express Delivery', sub: '1-2 business days', price: '₹50', color: '#60a5fa' },
    { id: 'sameday', icon: '⚡', title: 'Same Day Delivery', sub: 'Within 24 hours', price: '₹100', color: '#f59e0b' },
  ];
  return (
    <div style={{ paddingTop: 10 }}>
      <StepHeader step={5} title="Choose Delivery Option" />
      {options.map(opt => (
        <button key={opt.id} onClick={() => onSelect(opt.id)} style={{
          display: 'flex', alignItems: 'center', gap: 10, width: '100%', marginBottom: 8,
          background: selected === opt.id ? `rgba(${opt.id === 'standard' ? '52,211,153' : opt.id === 'express' ? '96,165,250' : '245,158,11'},0.15)` : 'rgba(255,255,255,0.04)',
          border: `1px solid ${selected === opt.id ? opt.color : 'rgba(255,255,255,0.1)'}`,
          borderRadius: 10, padding: '10px 12px', cursor: 'pointer', transition: 'all 0.2s', textAlign: 'left',
        }}>
          <span style={{ fontSize: 22 }}>{opt.icon}</span>
          <div style={{ flex: 1 }}>
            <div style={{ color: '#fff', fontWeight: 600, fontSize: 12 }}>{opt.title}</div>
            <div style={{ color: 'rgba(255,255,255,0.4)', fontSize: 10 }}>{opt.sub}</div>
          </div>
          <span style={{ color: opt.color, fontWeight: 700, fontSize: 12 }}>{opt.price}</span>
        </button>
      ))}
      <button onClick={onBack} style={{ ...actionBtnStyle, background: 'rgba(255,255,255,0.08)', color: '#fff', marginTop: 4 }}>← Back</button>
    </div>
  );
}

function PaymentStep({ selected, onSelect, onBack }) {
  return (
    <div style={{ paddingTop: 10 }}>
      <StepHeader step={6} title="Choose Payment Method" />
      <button onClick={() => onSelect('razorpay')} style={{
        display: 'flex', gap: 12, width: '100%', marginBottom: 10,
        background: selected === 'razorpay' ? 'rgba(96,165,250,0.15)' : 'rgba(255,255,255,0.04)',
        border: `1px solid ${selected === 'razorpay' ? '#60a5fa' : 'rgba(255,255,255,0.1)'}`,
        borderRadius: 10, padding: '12px 14px', cursor: 'pointer', textAlign: 'left', alignItems: 'flex-start',
      }}>
        <span style={{ fontSize: 24 }}>💳</span>
        <div>
          <div style={{ color: '#fff', fontWeight: 700, fontSize: 13 }}>Pay Online (Razorpay)</div>
          <div style={{ color: 'rgba(255,255,255,0.4)', fontSize: 10 }}>UPI, Card, Net Banking, Wallets</div>
        </div>
      </button>
      <button onClick={() => onSelect('cod')} style={{
        display: 'flex', gap: 12, width: '100%', marginBottom: 10,
        background: selected === 'cod' ? 'rgba(52,211,153,0.15)' : 'rgba(255,255,255,0.04)',
        border: `1px solid ${selected === 'cod' ? '#34d399' : 'rgba(255,255,255,0.1)'}`,
        borderRadius: 10, padding: '12px 14px', cursor: 'pointer', textAlign: 'left', alignItems: 'flex-start',
      }}>
        <span style={{ fontSize: 24 }}>💵</span>
        <div>
          <div style={{ color: '#fff', fontWeight: 700, fontSize: 13 }}>Cash on Delivery</div>
          <div style={{ color: 'rgba(255,255,255,0.4)', fontSize: 10 }}>Pay when you receive your order</div>
        </div>
      </button>
      <button onClick={onBack} style={{ ...actionBtnStyle, background: 'rgba(255,255,255,0.08)', color: '#fff' }}>← Back</button>
    </div>
  );
}

function SummaryStep({ cartItems, address, deliveryOption, paymentMethod, subtotal, gst, deliveryFee, grandTotal, placing, error, onBack, onPlace }) {
  const deliveryLabels = { standard: 'Standard Delivery (FREE)', express: 'Express Delivery (₹50)', sameday: 'Same Day (₹100)' };
  return (
    <div style={{ paddingTop: 10 }}>
      <StepHeader step={7} title="Order Summary" />

      {/* Items */}
      {cartItems.map((item, idx) => (
        <div key={idx} style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
          <span style={{ color: 'rgba(255,255,255,0.75)', fontSize: 11, flex: 1 }}>
            {item.medicine.name} × {item.quantity}
          </span>
          <span style={{ color: '#ffcc7e', fontSize: 11, fontWeight: 600 }}>₹{item.total}</span>
        </div>
      ))}

      {/* Pricing */}
      <div style={{ marginTop: 8, background: 'rgba(255,255,255,0.04)', borderRadius: 8, padding: '10px 12px' }}>
        <SummaryRow label="Subtotal" value={`₹${subtotal.toFixed(2)}`} />
        <SummaryRow label="GST (12%)" value={`₹${gst}`} />
        <SummaryRow label={`Delivery (${deliveryOption})`} value={deliveryFee === 0 ? 'FREE' : `₹${deliveryFee}`} valueColor={deliveryFee === 0 ? '#34d399' : '#ffcc7e'} />
        <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: 6, marginTop: 4, borderTop: '1px solid rgba(255,255,255,0.1)' }}>
          <span style={{ color: '#fff', fontWeight: 700, fontSize: 13 }}>Total</span>
          <span style={{ color: '#ffcc7e', fontWeight: 800, fontSize: 14 }}>₹{grandTotal}</span>
        </div>
      </div>

      {/* Address & method */}
      <div style={{ marginTop: 8, fontSize: 10, color: 'rgba(255,255,255,0.45)', lineHeight: 1.7 }}>
        <div>📍 {address.street}, {address.city}, {address.state} — {address.pincode}</div>
        <div>📞 {address.phone}</div>
        <div>💳 {paymentMethod === 'cod' ? 'Cash on Delivery' : 'Razorpay (Online)'}</div>
        <div>🚚 {deliveryLabels[deliveryOption]}</div>
      </div>

      {error && <div style={{ color: '#f87171', fontSize: 11, marginTop: 8, padding: '6px 10px', background: 'rgba(248,113,113,0.1)', borderRadius: 6 }}>{error}</div>}

      <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
        <button onClick={onBack} disabled={placing} style={{ ...actionBtnStyle, background: 'rgba(255,255,255,0.08)', color: '#fff', flex: 1 }}>← Back</button>
        <button onClick={onPlace} disabled={placing} style={{ ...actionBtnStyle, background: 'linear-gradient(135deg,#22c55e,#16a34a)', color: '#fff', flex: 2, opacity: placing ? 0.7 : 1 }}>
          {placing ? '⏳ Placing...' : '✅ Place Order'}
        </button>
      </div>
    </div>
  );
}

function PlacedStep({ orderId, total, paymentMethod, onViewOrders, onShopping, onTrack, onInvoice, onReset }) {
  return (
    <div style={{ paddingTop: 16, textAlign: 'center' }}>
      <div style={{ fontSize: 44, marginBottom: 8 }}>🎉</div>
      <div style={{ color: '#34d399', fontWeight: 800, fontSize: 15, marginBottom: 4 }}>Order Placed Successfully!</div>
      <div style={{
        background: 'rgba(52,211,153,0.1)', border: '1px solid rgba(52,211,153,0.3)',
        borderRadius: 10, padding: '10px 12px', margin: '12px 0', textAlign: 'left',
      }}>
        <div style={{ color: 'rgba(255,255,255,0.55)', fontSize: 10 }}>Order ID</div>
        <div style={{ color: '#ffcc7e', fontWeight: 700, fontSize: 12, wordBreak: 'break-all' }}>{orderId}</div>
        <div style={{ color: 'rgba(255,255,255,0.55)', fontSize: 10, marginTop: 6 }}>Total Paid</div>
        <div style={{ color: '#34d399', fontWeight: 700, fontSize: 13 }}>₹{typeof total === 'number' ? total.toFixed(2) : total}</div>
        <div style={{ color: 'rgba(255,255,255,0.55)', fontSize: 10, marginTop: 6 }}>Payment</div>
        <div style={{ color: '#fff', fontSize: 11 }}>{paymentMethod}</div>
      </div>
      <div style={{ color: '#60a5fa', fontSize: 11, marginBottom: 14 }}>
        📧 Confirmation email & WhatsApp sent
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
        <button onClick={onViewOrders} style={{ ...postOrderBtn, background: 'rgba(96,165,250,0.15)', borderColor: 'rgba(96,165,250,0.4)', color: '#60a5fa' }}>
          📋 View Orders
        </button>
        <button onClick={onShopping} style={{ ...postOrderBtn, background: 'rgba(52,211,153,0.15)', borderColor: 'rgba(52,211,153,0.4)', color: '#34d399' }}>
          🛍️ Continue Shopping
        </button>
        <button onClick={onTrack} style={{ ...postOrderBtn, background: 'rgba(245,158,11,0.15)', borderColor: 'rgba(245,158,11,0.4)', color: '#fbbf24' }}>
          📍 Track Order
        </button>
        <button onClick={onInvoice} style={{ ...postOrderBtn, background: 'rgba(167,139,250,0.15)', borderColor: 'rgba(167,139,250,0.4)', color: '#c4b5fd' }}>
          🧾 View Invoice
        </button>
        <button onClick={onReset} style={{ ...postOrderBtn, background: 'rgba(255,255,255,0.05)', borderColor: 'rgba(255,255,255,0.15)', color: 'rgba(255,255,255,0.4)', marginTop: 4 }}>
          ↩ New Order
        </button>
      </div>
    </div>
  );
}

// ───────────────────────────────────────────────────────────────────────────
// Helper Components
// ───────────────────────────────────────────────────────────────────────────

function StepHeader({ step, title }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
      <div style={{
        background: 'rgba(255,204,126,0.2)', border: '1px solid rgba(255,204,126,0.4)',
        borderRadius: 6, padding: '3px 8px', color: '#ffcc7e', fontWeight: 700, fontSize: 11, flexShrink: 0,
      }}>Step {step}</div>
      <div style={{ color: 'rgba(255,255,255,0.8)', fontSize: 11, fontWeight: 600, lineHeight: 1.3 }}>{title}</div>
    </div>
  );
}

function SummaryRow({ label, value, valueColor = 'rgba(255,255,255,0.7)' }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 0' }}>
      <span style={{ color: 'rgba(255,255,255,0.45)', fontSize: 11 }}>{label}</span>
      <span style={{ color: valueColor, fontSize: 11, fontWeight: 600 }}>{value}</span>
    </div>
  );
}

function PillBadge({ children, color }) {
  return (
    <span style={{
      background: `${color}20`, border: `1px solid ${color}40`,
      color, borderRadius: 100, padding: '1px 6px', fontSize: 9, fontWeight: 600,
    }}>{children}</span>
  );
}

function VoiceHint({ subStep }) {
  const hints = {
    0: 'Say "Order Medicine" to start',
    1: 'Say medicine number (1/2/3) or "Other"',
    2: 'Say a number for quantity, then "Add to Cart"',
    3: 'Say "Proceed to Checkout" or "Add Another"',
    4: 'Fill address form, then say "Continue"',
    5: 'Say "Standard", "Express", or "Same Day"',
    6: 'Say "Cash on Delivery" or "Razorpay"',
    7: 'Say "Place Order" to confirm',
    8: 'Say "View Orders", "Track Order", etc.',
  };
  return (
    <div style={{
      padding: '8px 14px',
      borderTop: '1px solid rgba(255,255,255,0.07)',
      background: 'rgba(255,204,126,0.04)',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <span style={{ fontSize: 12 }}>🎤</span>
        <span style={{ color: 'rgba(255,255,255,0.4)', fontSize: 10, fontStyle: 'italic' }}>
          {hints[subStep] || hints[0]}
        </span>
      </div>
    </div>
  );
}

// ───────────────────────────────────────────────────────────────────────────
// Shared styles
// ───────────────────────────────────────────────────────────────────────────
const medicineCardStyle = {
  display: 'flex', alignItems: 'center', gap: 10, width: '100%', marginBottom: 7,
  background: 'rgba(255,255,255,0.04)', border: '1px solid rgba(255,255,255,0.1)',
  borderRadius: 10, padding: '9px 12px', cursor: 'pointer', transition: 'all 0.15s',
  textAlign: 'left',
};

const actionBtnStyle = {
  border: 'none', borderRadius: 8, padding: '9px 14px',
  fontWeight: 700, fontSize: 12, cursor: 'pointer', transition: 'all 0.2s',
  letterSpacing: 0.3, width: '100%',
};

const qtyBtnStyle = {
  width: 32, height: 32, borderRadius: 8,
  background: 'rgba(255,204,126,0.15)', border: '1px solid rgba(255,204,126,0.3)',
  color: '#ffcc7e', fontSize: 18, fontWeight: 700, cursor: 'pointer',
  display: 'flex', alignItems: 'center', justifyContent: 'center',
};

const postOrderBtn = {
  border: '1px solid', borderRadius: 8, padding: '9px 12px',
  fontWeight: 600, fontSize: 12, cursor: 'pointer', transition: 'all 0.2s',
  textAlign: 'left', width: '100%',
};
