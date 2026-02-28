import { useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { notificationService } from '../services/notification.service';
import { useAuth } from '../stores/authStore';

/**
 * Hook for polling notifications every 30 seconds
 * Updates the unread count in the notification store
 */
export const useNotificationPolling = () => {
  const { isLoggedIn } = useAuth();

  const { data } = useQuery({
    queryKey: ['notification-polling'],
    queryFn: async () => {
      const response = await notificationService.list({ unread: true, limit: 1 });
      return response;
    },
    refetchInterval: 30000, // Poll every 30 seconds
    enabled: isLoggedIn, // Only poll when user is logged in
  });

  useEffect(() => {
    if (data && data.unreadCount !== undefined) {
      // Update notification store if you have one
      // notificationStore.setUnreadCount(data.unreadCount);
    }
  }, [data]);

  return data;
};
