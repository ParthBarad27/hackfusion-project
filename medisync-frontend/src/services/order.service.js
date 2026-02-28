import api from '../lib/axios';

export const orderService = {
  getById: (orderId) => api.get(`/orders/${orderId}`).then((res) => res.data?.data || res.data),

  list: (params) => api.get('/orders', { params }).then((res) => res.data?.data || res.data),

  create: (payload) => api.post('/orders', payload).then((res) => res.data?.data || res.data),

  cancel: (orderId) =>
    api.delete(`/orders/${orderId}`).then((res) => res.data?.data || res.data),

  reorder: (orderId) =>
    api.post(`/orders/${orderId}/reorder`).then((res) => res.data?.data || res.data),

  getInvoice: (orderId) =>
    api.get(`/orders/${orderId}/invoice`, { responseType: 'blob' }).then((res) => res.data),

  track: (orderId) =>
    api.get(`/orders/${orderId}/tracking`).then((res) => res.data?.data || res.data),

  getStatus: (orderId) =>
    api.get(`/orders/${orderId}/status`).then((res) => res.data?.data || res.data),

  sendInvoiceToWhatsApp: (orderId) =>
    api.post(`/orders/${orderId}/send-invoice-whatsapp`).then((res) => res.data?.data || res.data),
};
