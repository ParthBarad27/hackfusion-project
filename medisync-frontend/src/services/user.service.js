import api from '../lib/axios';

export const userService = {
  getMe: () => api.get('/users/me').then((res) => res.data?.data || res.data),

  updateMe: (data) => api.put('/users/me', data).then((res) => res.data?.data || res.data),

  changePassword: (data) =>
    api.put('/users/me/password', data).then((res) => res.data?.data || res.data),

  getPreferences: () =>
    api.get('/users/me/preferences').then((res) => res.data?.data || res.data),

  updatePreferences: (data) =>
    api.put('/users/me/preferences', data).then((res) => res.data?.data || res.data),

  getFamilyMembers: () =>
    api.get('/users/me/family-members').then((res) => res.data?.data || res.data),

  addFamilyMember: (data) =>
    api.post('/users/me/family-members', data).then((res) => res.data?.data || res.data),

  updateFamilyMember: (id, data) =>
    api.put(`/users/me/family-members/${id}`, data).then((res) => res.data?.data || res.data),

  deleteFamilyMember: (id) =>
    api.delete(`/users/me/family-members/${id}`).then((res) => res.data?.data || res.data),
};
