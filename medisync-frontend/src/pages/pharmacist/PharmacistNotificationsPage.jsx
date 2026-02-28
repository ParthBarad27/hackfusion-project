import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Bell, Clock, CheckCircle, XCircle, Trash2 } from 'lucide-react';
import { notificationService } from '../../services/notification.service';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Spinner } from '../../components/ui/Spinner';
import { EmptyState } from '../../components/ui/EmptyState';
import { formatDate, formatTime } from '../../utils/format';
import toast from 'react-hot-toast';

export default function PharmacistNotificationsPage() {
  const queryClient = useQueryClient();

  // Fetch notifications
  const { data: notifications, isLoading } = useQuery({
    queryKey: ['pharmacist-notifications'],
    queryFn: () => notificationService.list(),
    refetchInterval: 3000,
    refetchIntervalInBackground: true,
    refetchOnMount: true,
    refetchOnWindowFocus: true,
    staleTime: 0,
  });

  // Mark as read mutation
  const markReadMutation = useMutation({
    mutationFn: (id) => notificationService.markRead(id),
    onSuccess: () => {
      queryClient.invalidateQueries(['pharmacist-notifications']);
      toast.success('Notification marked as read');
    },
  });

  // Mark all as read mutation
  const markAllReadMutation = useMutation({
    mutationFn: () => notificationService.markAllRead(),
    onSuccess: () => {
      queryClient.invalidateQueries(['pharmacist-notifications']);
      toast.success('All notifications marked as read');
    },
  });

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: (id) => notificationService.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries(['pharmacist-notifications']);
      toast.success('Notification deleted');
    },
  });

  const notificationList = Array.isArray(notifications?.data?.notifications) ? notifications.data.notifications : [];

  const unreadCount = notifications?.data?.unreadCount ?? 0;

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-['Fraunces'] text-3xl font-bold text-brand.blue border-b-4 border-brand.green pb-4">
            💬 Notifications
          </h1>
          <p className="mt-1 text-sm text-gray-600">
            {unreadCount > 0 ? `${unreadCount} unread notifications` : 'All caught up!'}
          </p>
        </div>
        {notificationList.length > 0 && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => markAllReadMutation.mutate()}
            disabled={markAllReadMutation.isLoading}
          >
            <CheckCircle className="h-4 w-4 mr-2" />
            Mark All Read
          </Button>
        )}
      </div>

      {/* Notifications List */}
      {notificationList.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="No notifications yet"
          description="You'll see updates about orders, prescriptions, and inventory here."
        />
      ) : (
        <div className="space-y-3">
          {notificationList.map((notification) => (
            <Card
              key={notification._id}
              className={`p-4 ${
                notification.isRead ? 'bg-white' : 'bg-blue-50/50 border-l-4 border-l-blue-500'
              }`}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3 flex-1">
                  <div
                    className={`mt-1 rounded-full p-2 ${
                      notification.isRead ? 'bg-gray-100' : 'bg-blue-100'
                    }`}
                  >
                    <Bell
                      className={`h-5 w-5 ${
                        notification.isRead ? 'text-gray-500' : 'text-blue-600'
                      }`}
                    />
                  </div>
                  <div className="flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <h3
                        className={`text-sm font-semibold ${
                          notification.isRead ? 'text-gray-700' : 'text-gray-900'
                        }`}
                      >
                        {notification.title}
                      </h3>
                      <div className="flex items-center gap-2 text-xs text-gray-500">
                        <Clock className="h-3 w-3" />
                        {formatTime(notification.createdAt)}
                      </div>
                    </div>
                    <p className="mt-1 text-sm text-gray-600">
                      {notification.message}
                    </p>
                    {notification.data && (
                      <div className="mt-2 flex gap-2">
                        <Badge size="sm" variant="secondary">
                          {notification.data.type || notification.type}
                        </Badge>
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex gap-1">
                  {!notification.isRead && (
                    <button
                      onClick={() => markReadMutation.mutate(notification._id)}
                      className="rounded-lg p-2 text-blue-600 hover:bg-blue-100"
                      title="Mark as read"
                    >
                      <CheckCircle className="h-4 w-4" />
                    </button>
                  )}
                  <button
                    onClick={() => deleteMutation.mutate(notification._id)}
                    className="rounded-lg p-2 text-red-600 hover:bg-red-100"
                    title="Delete"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

