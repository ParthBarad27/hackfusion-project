import axios from '../lib/axios';

export const notificationService = {
  // Get notifications with optional filters
  list: (params) => axios.get('/notifications', { params }).then((res) => res.data),

  // Mark notification as read
  markRead: (id) => axios.patch(`/notifications/${id}/read`).then((res) => res.data),

  // Mark all notifications as read
  markAllRead: () => axios.patch('/notifications/read-all').then((res) => res.data),

  // Delete notification
  delete: (id) => axios.delete(`/notifications/${id}`).then((res) => res.data),

  // Get unread count
  getUnreadCount: () => axios.get('/notifications/unread-count').then((res) => res.data),
};
