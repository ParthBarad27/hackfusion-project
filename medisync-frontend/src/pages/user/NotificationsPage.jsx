import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Bell,
  Package,
  RefreshCw,
  AlertCircle,
  MessageCircle,
  CheckCheck,
  Trash2,
  X,
} from 'lucide-react';
import { notificationService } from '../../services/notification.service';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Tabs } from '../../components/ui/Tabs';
import { Spinner } from '../../components/ui/Spinner';
import { EmptyState } from '../../components/ui/EmptyState';
import { formatDate } from '../../utils/format';
import toast from 'react-hot-toast';

const typeIcons = {
  order: { icon: Package, color: 'text-blue-500', bgColor: 'bg-blue-50' },
  refill: { icon: RefreshCw, color: 'text-green-500', bgColor: 'bg-green-50' },
  alert: { icon: AlertCircle, color: 'text-red-500', bgColor: 'bg-red-50' },
  feedback: { icon: MessageCircle, color: 'text-yellow-500', bgColor: 'bg-yellow-50' },
};

export default function NotificationsPage() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState('all');

  // Fetch notifications with refetch every 30s
  const { data: notifications, isLoading } = useQuery({
    queryKey: ['notifications', activeTab],
    queryFn: () =>
      notificationService.list(activeTab !== 'all' ? { type: activeTab } : {}),
    refetchInterval: 30000, // Poll every 30s
  });

  // Fetch unread count
  const { data: unreadCount } = useQuery({
    queryKey: ['notifications-unread-count'],
    queryFn: notificationService.getUnreadCount,
    refetchInterval: 30000,
  });

  // Mark as read mutation
  const markReadMutation = useMutation({
    mutationFn: notificationService.markRead,
    onSuccess: () => {
      queryClient.invalidateQueries(['notifications']);
      queryClient.invalidateQueries(['notifications-unread-count']);
    },
  });

  // Mark all read mutation
  const markAllReadMutation = useMutation({
    mutationFn: notificationService.markAllRead,
    onSuccess: () => {
      queryClient.invalidateQueries(['notifications']);
      queryClient.invalidateQueries(['notifications-unread-count']);
      toast.success('All notifications marked as read');
    },
  });

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: notificationService.delete,
    onSuccess: () => {
      queryClient.invalidateQueries(['notifications']);
      queryClient.invalidateQueries(['notifications-unread-count']);
      toast.success('Notification deleted');
    },
  });

  const tabs = [
    { id: 'all', label: 'All', icon: Bell },
    { id: 'order', label: 'Orders', icon: Package },
    { id: 'refill', label: 'Refills', icon: RefreshCw },
    { id: 'alert', label: 'Alerts', icon: AlertCircle },
    { id: 'feedback', label: 'Feedback', icon: MessageCircle },
  ];

  const notificationList = Array.isArray(notifications?.data?.notifications)
    ? notifications.data.notifications
    : Array.isArray(notifications?.notifications)
      ? notifications.notifications
      : [];
  const unread = unreadCount?.data?.count || unreadCount?.count || 0;

  const handleNotificationClick = (notification) => {
    if (!notification.isRead) {
      markReadMutation.mutate(notification._id);
    }
  };

  const handleDelete = (e, id) => {
    e.stopPropagation();
    deleteMutation.mutate(id);
  };

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      {/* Header */}
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="font-['Fraunces'] text-3xl font-bold text-brand.blue border-b-4 border-brand.green pb-4">
            Notifications
          </h1>
          {unread > 0 && (
            <p className="mt-1 text-sm text-gray-600">
              You have {unread} unread notification{unread !== 1 ? 's' : ''}
            </p>
          )}
        </div>
        {notificationList.length > 0 && unread > 0 && (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => markAllReadMutation.mutate()}
            loading={markAllReadMutation.isPending}
            icon={CheckCheck}
          >
            Mark All Read
          </Button>
        )}
      </div>

      <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

      <div className="mt-6">
        {notificationList.length === 0 ? (
          <EmptyState
            icon={Bell}
            title="No notifications"
            message="You're all caught up! New notifications will appear here."
          />
        ) : (
          <div className="space-y-3">
            {notificationList.map((notification) => {
              const typeConfig = typeIcons[notification.type] || typeIcons.alert;
              const Icon = typeConfig.icon;
              const isUnread = !notification.isRead;

              return (
                <Card
                  key={notification._id}
                  className={`cursor-pointer transition-all hover:shadow-md ${
                    isUnread
                      ? 'border-l-4 border-l-brand-blue bg-blue-50/30'
                      : ''
                  }`}
                  onClick={() => handleNotificationClick(notification)}
                >
                  <div className="flex items-start gap-4 p-4">
                    {/* Icon */}
                    <div
                      className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full ${typeConfig.bgColor}`}
                    >
                      <Icon className={`h-5 w-5 ${typeConfig.color}`} />
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex-1">
                          <h3 className="font-medium text-gray-900">
                            {notification.title}
                          </h3>
                          <p className="mt-1 text-sm text-gray-600">
                            {notification.message}
                          </p>
                          <p className="mt-2 text-xs text-gray-500">
                            {formatDate(notification.createdAt)}
                          </p>
                        </div>

                        {/* Badge & Delete */}
                        <div className="flex items-center gap-2">
                          {isUnread && (
                            <Badge variant="primary" size="sm">
                              New
                            </Badge>
                          )}
                          <button
                            onClick={(e) => handleDelete(e, notification._id)}
                            className="inline-flex items-center justify-center h-8 w-8 rounded-lg bg-gradient-to-r from-red-400 to-red-500 hover:from-red-500 hover:to-red-600 text-white font-semibold shadow-sm hover:shadow-md transition-all transform hover:scale-105"
                            disabled={deleteMutation.isPending}
                            title="Delete notification"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      {/* Action Link */}
                      {notification.actionUrl && (
                        <a
                          href={notification.actionUrl}
                          onClick={(e) => e.stopPropagation()}
                          className="mt-2 inline-block text-sm font-medium text-brand-blue hover:underline"
                        >
                          View Details →
                        </a>
                      )}
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

