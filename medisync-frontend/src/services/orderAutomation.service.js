/**
 * Order Automation Frontend Service
 * Handles API calls for the chat-driven ordering flow
 */
import api from '../lib/axios';

const unwrapData = (response) => response?.data?.data ?? response?.data ?? response;

export const orderAutomationService = {
  // Search medicines by name
  searchMedicines: (query) =>
    api.get(`/order-automation/medicines/search?q=${encodeURIComponent(query)}`)
      .then(res => unwrapData(res)),

  // Get all medicines
  getAllMedicines: () =>
    api.get('/order-automation/medicines/all')
      .then(res => unwrapData(res)),

  // Get featured medicines (top 3)
  getFeaturedMedicines: () =>
    api.get('/order-automation/medicines/featured')
      .then(res => unwrapData(res)),

  // Check stock availability
  checkStock: (medicineId, quantity = 1) =>
    api.post('/order-automation/stock/check', { medicineId, quantity })
      .then(res => unwrapData(res)),

  // Create automated order
  createOrder: ({ items, shippingAddress, paymentMethod, deliveryOption, prescriptionId }) =>
    api.post('/order-automation/order/create', {
      items,
      shippingAddress,
      paymentMethod,
      deliveryOption,
      prescriptionId,
    }).then(res => unwrapData(res)),

  // Create order + Razorpay order for online payment flows
  initRazorpayPayment: ({ items, shippingAddress, deliveryOption, prescriptionId }) =>
    api.post('/order-automation/order/razorpay-init', {
      items,
      shippingAddress,
      deliveryOption,
      prescriptionId,
    }).then(res => unwrapData(res)),

  // Confirm payment after Razorpay success
  confirmPayment: ({ orderId, orderDbId, razorpayPaymentId, razorpayOrderId, razorpaySignature }) =>
    api.post('/order-automation/order/confirm-payment', {
      orderId,
      orderDbId,
      razorpayPaymentId,
      razorpayOrderId,
      razorpaySignature,
    }).then(res => unwrapData(res)),
};
