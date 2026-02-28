import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { Bell, Send, Settings as SettingsIcon, Trash2, Mail, MessageCircle, CheckCircle, XCircle } from 'lucide-react';
import { notificationService } from '../../services/notification.service';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import toast from 'react-hot-toast';
import { formatTime } from '../../utils/format';

export default function AdminNotificationsPage() {
  const [activeTab, setActiveTab] = useState('inbox');
  const [selectedUser, setSelectedUser] = useState('');
  const [selectedNotifs, setSelectedNotifs] = useState(new Set());
  const [testStatus, setTestStatus] = useState(null);
  const queryClient = useQueryClient();

  const { register: registerEmail, handleSubmit: handleEmailSubmit } = useForm();
  const { register: registerWhatsApp, handleSubmit: handleWhatsAppSubmit } = useForm();

  const { data: notifications } = useQuery({
    queryKey: ['admin-notifications', selectedUser],
    queryFn: () => notificationService.list({ userId: selectedUser }),
  });

  const bulkDeleteMutation = useMutation({
    mutationFn: () => Promise.all(Array.from(selectedNotifs).map(id => notificationService.delete(id))),
    onSuccess: () => {
      queryClient.invalidateQueries(['admin-notifications']);
      setSelectedNotifs(new Set());
      toast.success('Notifications deleted');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => notificationService.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries(['admin-notifications']);
      toast.success('Notification deleted');
    },
  });

  const sendTestEmail = async (data) => {
    try {
      setTestStatus({ type: 'loading', message: 'Sending email...' });
      // Simulated API call
      await new Promise(resolve => setTimeout(resolve, 1500));
      setTestStatus({ type: 'success', message: 'Email sent successfully!' });
      toast.success('Test email sent');
    } catch (error) {
      setTestStatus({ type: 'error', message: 'Failed to send email' });
      toast.error('Failed to send email');
    }
  };

  const sendTestWhatsApp = async (data) => {
    try {
      setTestStatus({ type: 'loading', message: 'Sending WhatsApp message...' });
      await new Promise(resolve => setTimeout(resolve, 1500));
      setTestStatus({ type: 'success', message: 'WhatsApp message sent!' });
      toast.success('Test WhatsApp sent');
    } catch (error) {
      setTestStatus({ type: 'error', message: 'Failed to send WhatsApp' });
      toast.error('Failed to send WhatsApp');
    }
  };

  const toggleSelect = (id) => {
    const newSelected = new Set(selectedNotifs);
    if (newSelected.has(id)) {
      newSelected.delete(id);
    } else {
      newSelected.add(id);
    }
    setSelectedNotifs(newSelected);
  };

  const selectAll = () => {
    if (selectedNotifs.size === notifications?.notifications?.length) {
      setSelectedNotifs(new Set());
    } else {
      setSelectedNotifs(new Set(notifications?.notifications?.map(n => n._id) || []));
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-brand.blue border-b-2 border-brand.green pb-2">Admin Notifications</h1>

      {/* Tabs */}
      <div className="flex gap-2 border-b">
        {['inbox', 'test', 'settings'].map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 font-medium border-b-2 transition-colors capitalize ${
              activeTab === tab
                ? 'border-brand-blue text-brand-blue'
                : 'border-transparent text-gray-600 hover:text-gray-900'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Inbox Tab */}
      {activeTab === 'inbox' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <select
              value={selectedUser}
              onChange={(e) => setSelectedUser(e.target.value)}
              className="px-3 py-2 border rounded-md"
            >
              <option value="">All Users</option>
              <option value="user1">User 1</option>
              <option value="user2">User 2</option>
            </select>
            <div className="flex gap-2">
              {selectedNotifs.size > 0 && (
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => bulkDeleteMutation.mutate()}
                  isLoading={bulkDeleteMutation.isPending}
                >
                  <Trash2 className="w-4 h-4" />
                  Delete Selected ({selectedNotifs.size})
                </Button>
              )}
              <Button variant="outline" size="sm" onClick={selectAll}>
                {selectedNotifs.size === notifications?.notifications?.length ? 'Deselect All' : 'Select All'}
              </Button>
            </div>
          </div>

          <Card className="divide-y">
            {(notifications?.notifications || []).map((notif) => (
              <div key={notif._id} className="p-4 flex items-start gap-3 hover:bg-gray-50">
                <input
                  type="checkbox"
                  checked={selectedNotifs.has(notif._id)}
                  onChange={() => toggleSelect(notif._id)}
                  className="mt-1"
                />
                <div className="flex-1">
                  <div className="flex items-start justify-between">
                    <div>
                      <h3 className="font-semibold">{notif.title}</h3>
                      <p className="text-sm text-gray-600 mt-1">{notif.message}</p>
                      <p className="text-xs text-gray-400 mt-2">{formatTime(notif.createdAt)}</p>
                    </div>
                    <Badge variant={notif.type === 'success' ? 'success' : 'default'}>
                      {notif.type}
                    </Badge>
                  </div>
                </div>
                <ConfirmDialog
                  title="Delete Notification"
                  message="Are you sure you want to delete this notification?"
                  onConfirm={() => deleteMutation.mutate(notif._id)}
                  trigger={
                    <button className="p-2 hover:bg-red-50 rounded text-red-600">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  }
                />
              </div>
            ))}
          </Card>
        </div>
      )}

      {/* Test Notifications Tab */}
      {activeTab === 'test' && (
        <div className="space-y-6">
          {testStatus && (
            <Card className={`p-4 flex items-center gap-3 ${
              testStatus.type === 'success' ? 'bg-green-50 border-green-200' :
              testStatus.type === 'error' ? 'bg-red-50 border-red-200' :
              'bg-blue-50 border-blue-200'
            }`}>
              {testStatus.type === 'success' && <CheckCircle className="w-5 h-5 text-green-600" />}
              {testStatus.type === 'error' && <XCircle className="w-5 h-5 text-red-600" />}
              {testStatus.type === 'loading' && <div className="w-5 h-5 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />}
              <span className="font-medium">{testStatus.message}</span>
            </Card>
          )}

          <Card className="p-6">
            <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <Mail className="w-5 h-5" />
              Test Email Notification
            </h3>
            <form onSubmit={handleEmailSubmit(sendTestEmail)} className="space-y-4">
              <Input
                label="To Email"
                type="email"
                {...registerEmail('to', { required: true })}
                placeholder="user@example.com"
              />
              <Input
                label="Subject"
                {...registerEmail('subject', { required: true })}
                placeholder="Test Notification"
              />
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Message</label>
                <textarea
                  {...registerEmail('message', { required: true })}
                  className="w-full px-3 py-2 border rounded-md"
                  rows={4}
                  placeholder="This is a test notification..."
                />
              </div>
              <Button type="submit">
                <Send className="w-4 h-4" />
                Send Test Email
              </Button>
            </form>
          </Card>

          <Card className="p-6">
            <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
              <MessageCircle className="w-5 h-5" />
              Test WhatsApp Notification
            </h3>
            <form onSubmit={handleWhatsAppSubmit(sendTestWhatsApp)} className="space-y-4">
              <Input
                label="Phone Number"
                {...registerWhatsApp('phone', { required: true })}
                placeholder="+91 1234567890"
              />
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Message</label>
                <textarea
                  {...registerWhatsApp('message', { required: true })}
                  className="w-full px-3 py-2 border rounded-md"
                  rows={4}
                  placeholder="Hello from MediSync!"
                />
              </div>
              <Button type="submit">
                <Send className="w-4 h-4" />
                Send Test WhatsApp
              </Button>
            </form>
          </Card>
        </div>
      )}

      {/* Settings Tab */}
      {activeTab === 'settings' && (
        <Card className="p-6">
          <h3 className="text-lg font-semibold mb-4">Global Notification Settings</h3>
          <div className="space-y-4">
            <div className="flex items-center justify-between p-4 border rounded-md">
              <div>
                <h4 className="font-medium">Enable Email Notifications</h4>
                <p className="text-sm text-gray-600">Send email notifications to users</p>
              </div>
              <input type="checkbox" className="w-5 h-5" defaultChecked />
            </div>
            <div className="flex items-center justify-between p-4 border rounded-md">
              <div>
                <h4 className="font-medium">Enable WhatsApp Notifications</h4>
                <p className="text-sm text-gray-600">Send WhatsApp updates</p>
              </div>
              <input type="checkbox" className="w-5 h-5" defaultChecked />
            </div>
            <div className="flex items-center justify-between p-4 border rounded-md">
              <div>
                <h4 className="font-medium">Enable Push Notifications</h4>
                <p className="text-sm text-gray-600">Browser push notifications</p>
              </div>
              <input type="checkbox" className="w-5 h-5" defaultChecked />
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}

