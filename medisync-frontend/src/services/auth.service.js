import api from '../lib/axios';

const normalizeAuthPayload = (data) => {
  const payload = data?.data || data || {};
  const user = payload.user || payload.profile || payload.account || null;
  const accessToken = payload.accessToken || payload.token || null;
  const refreshToken = payload.refreshToken || null;
  const role = payload.role || user?.role || null;

  return {
    user,
    accessToken,
    refreshToken,
    role,
  };
};

export const authService = {
  signup: (payload) => api.post('/auth/signup', payload).then((res) => res.data?.data || res.data),

  signin: async (payload) => {
    const data = await api.post('/auth/signin', payload).then((res) => res.data?.data || res.data);
    return normalizeAuthPayload(data);
  },

  signout: () => api.post('/auth/signout').then((res) => res.data?.data || res.data),

  forgotPassword: (payload) =>
    api.post('/auth/forgot-password', payload).then((res) => res.data?.data || res.data),

  verifyOtp: (payload) =>
    api.post('/auth/verify-otp', payload).then((res) => res.data?.data || res.data),

  resetPassword: (payload) =>
    api.post('/auth/reset-password', payload).then((res) => res.data?.data || res.data),
};
