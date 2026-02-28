import api from '../lib/axios';

export const paymentService = {
  createOrder: (orderId) =>
    api.post('/payments/create-order', { orderId }).then((res) => res.data?.data || res.data),

  verifyPayment: (paymentData) =>
    api.post('/payments/verify', paymentData).then((res) => res.data?.data || res.data),

  getPaymentStatus: (orderId) =>
    api.get(`/payments/${orderId}/status`).then((res) => res.data?.data || res.data),
};
