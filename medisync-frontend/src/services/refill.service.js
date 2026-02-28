import api from '../lib/axios';

export const refillService = {
  getPredictions: () =>
    api.get('/refills/predictions').then((res) => res.data),

  getNotifications: () =>
    api.get('/refills/notifications').then((res) => res.data),

  getHistory: () =>
    api.get('/refills/history').then((res) => res.data),

  accept: (id) =>
    api.post(`/refills/${id}/accept`).then((res) => res.data),

  snooze: (id) =>
    api.put(`/refills/${id}/snooze`).then((res) => res.data),

  dismiss: (id) =>
    api.delete(`/refills/${id}`).then((res) => res.data),
};
