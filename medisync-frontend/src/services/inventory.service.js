import axios from '../lib/axios';

const unwrap = (res) => res.data?.data || res.data;

export const inventoryService = {
  // Get inventory list
  getInventory: (params) => axios.get('/pharmacist/inventory', { params }).then(unwrap),

  // Get single medicine inventory
  getMedicine: (id) => axios.get(`/pharmacist/inventory/${id}`).then(unwrap),

  // Create new medicine
  createMedicine: (data) => axios.post('/pharmacist/inventory', data).then(unwrap),

  // Update medicine details (not stock quantity)
  updateMedicine: (id, data) => axios.patch(`/pharmacist/inventory/${id}`, data).then(unwrap),

  // Delete/archive medicine
  deleteMedicine: (id) => axios.delete(`/pharmacist/inventory/${id}`).then(unwrap),

  // Stock adjustment
  adjustStock: (id, data) => 
    axios.put(`/pharmacist/inventory/${id}`, data).then(unwrap),

  // Inventory history
  getHistory: (medicineId) => 
    axios.get(`/pharmacist/inventory/${medicineId}/history`).then(unwrap),

  // Low stock alerts
  getLowStock: () => axios.get('/pharmacist/inventory/low-stock').then(unwrap),

  // Restock
  restock: (data) => axios.post('/pharmacist/inventory/restock', data).then(unwrap),

  // Bulk restock
  bulkRestock: (data) => axios.post('/pharmacist/inventory/bulk-restock', data).then(unwrap),
};
