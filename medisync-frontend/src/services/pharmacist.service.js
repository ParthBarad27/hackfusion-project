import axios from '../lib/axios';

const unwrap = (res) => res.data?.data || res.data;

export const pharmacistService = {
  // Dashboard Stats
  getStats: () => axios.get('/pharmacist/stats').then(unwrap),
  
  getActivityTimeline: () => axios.get('/pharmacist/activity').then(unwrap),

  // Pending Orders
  getPendingOrders: (params) => axios.get('/pharmacist/orders/pending', { params }).then(unwrap),

  getPendingOrdersAutoApproveSetting: () => axios.get('/pharmacist/orders/auto-approve').then(unwrap),

  updatePendingOrdersAutoApproveSetting: (enabled) =>
    axios.patch('/pharmacist/orders/auto-approve', { enabled }).then(unwrap),

  // All Orders (History)
  getAllOrders: (params) => axios.get('/pharmacist/orders/history', { params }).then(unwrap),

  reviewOrder: (orderId, data) => 
    axios.post(`/pharmacist/orders/${orderId}/review`, data).then(unwrap),

  approveOrder: (orderId, data) =>
    axios.post(`/pharmacist/orders/${orderId}/approve`, data).then(unwrap),

  rejectOrder: (orderId, data) =>
    axios.post(`/pharmacist/orders/${orderId}/reject`, data).then(unwrap),

  // Prescriptions Review
  getPendingPrescriptions: (params) => 
    axios.get('/pharmacist/prescriptions/pending', { params }).then(unwrap),

  validatePrescription: (prescriptionId, data) =>
    axios.post(`/pharmacist/prescriptions/${prescriptionId}/validate`, data).then(unwrap),

  rejectPrescription: (prescriptionId, data) =>
    axios.post(`/pharmacist/prescriptions/${prescriptionId}/reject`, data).then(unwrap),

  // Low Stock Alerts
  getLowStockAlerts: () => axios.get('/pharmacist/inventory/low-stock').then(unwrap),
};
