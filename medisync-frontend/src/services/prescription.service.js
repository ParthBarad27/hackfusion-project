import api from '../lib/axios';

export const prescriptionService = {
  list: () => api.get('/prescriptions').then((res) => res.data?.data || res.data),

  upload: (formData) =>
    api.post('/prescriptions/upload', formData).then((res) => res.data?.data || res.data),

  analyze: (id) =>
    api.post(`/prescriptions/${id}/analyze`).then((res) => res.data?.data || res.data),

  delete: (id) =>
    api.delete(`/prescriptions/${id}`).then((res) => res.data),

  getById: (id) =>
    api.get(`/prescriptions/${id}`).then((res) => res.data),
};
