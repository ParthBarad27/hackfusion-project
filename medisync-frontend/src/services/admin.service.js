import axios from '../lib/axios';

export const adminService = {
  // Analytics
  getAnalytics: (params) => axios.get('/admin/analytics', { params }),
  getOrderAnalytics: (params) => axios.get('/admin/analytics/orders', { params }),

  // Users Management
  getUsers: (params) => axios.get('/admin/users', { params }),
  getUser: (id) => axios.get(`/admin/users/${id}`),
  updateUserStatus: (id, data) => axios.put(`/admin/users/${id}/status`, data),
  deleteUser: (id) => axios.delete(`/admin/users/${id}`),

  // Pharmacists Management
  getPharmacists: (params) => axios.get('/admin/pharmacists', { params }),
  getPharmacist: (id) => axios.get(`/admin/pharmacists/${id}`),
  getPharmacistStats: (id) => axios.get(`/admin/pharmacists/${id}/stats`),
  createPharmacist: (data) => axios.post('/admin/pharmacists', data),
  updatePharmacist: (id, data) => axios.put(`/admin/pharmacists/${id}`, data),
  deletePharmacist: (id) => axios.delete(`/admin/pharmacists/${id}`),

  // Medicines Management (Admin CRUD)
  getMedicines: (params) => axios.get('/medicines', { params }),
  getMedicine: (id) => axios.get(`/medicines/${id}`),
  createMedicine: (data) => axios.post('/admin/medicines', data),
  updateMedicine: (id, data) => axios.put(`/admin/medicines/${id}`, data),
  deleteMedicine: (id) => axios.delete(`/admin/medicines/${id}`),
  bulkUploadMedicines: (formData) => 
    axios.post('/admin/medicines/bulk-upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' }
    }),

  // Orders (Admin view)
  getOrders: (params) => axios.get('/admin/orders', { params }),
  getAllOrders: (params) => axios.get('/admin/analytics/orders', { params }),

  // Config
  getConfig: () => axios.get('/admin/config'),
  updateConfig: (data) => axios.put('/admin/config', data),
  getFeatures: () => axios.get('/admin/config/features'),
  updateFeature: (data) => axios.put('/admin/config/features', data),

  // Reports
  exportSales: (params) => 
    axios.get('/admin/reports/sales', { 
      params, 
      responseType: 'blob' 
    }),
  exportInventory: (params) => 
    axios.get('/admin/reports/inventory', { 
      params, 
      responseType: 'blob' 
    }),

  // Notifications (Admin)
  getNotifications: (params) => axios.get('/notifications', { params }),
  sendTestEmail: (data) => axios.post('/notifications/test/email', data),
  sendTestWhatsApp: (data) => axios.post('/notifications/test/whatsapp', data),
};
