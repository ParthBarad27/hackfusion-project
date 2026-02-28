import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { Save, Settings, Flag } from 'lucide-react';
import { adminService } from '../../services/admin.service';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import toast from 'react-hot-toast';
import { formatRelativeTime } from '../../utils/format';

export default function ConfigPage() {
  const [activeTab, setActiveTab] = useState('system');
  const queryClient = useQueryClient();

  const { data: config } = useQuery({
    queryKey: ['admin-config'],
    queryFn: () => adminService.getConfig(),
  });

  const { data: features } = useQuery({
    queryKey: ['admin-features'],
    queryFn: () => adminService.getFeatures(),
  });

  const { register, handleSubmit, formState: { isDirty } } = useForm({
    values: config || {},
  });

  const updateConfigMutation = useMutation({
    mutationFn: (data) => adminService.updateConfig(data),
    onSuccess: () => {
      queryClient.invalidateQueries(['admin-config']);
      toast.success('Configuration updated successfully');
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || 'Failed to update configuration');
    },
  });

  const updateFeatureMutation = useMutation({
    mutationFn: ({ feature, enabled }) => adminService.updateFeature(feature, enabled),
    onSuccess: () => {
      queryClient.invalidateQueries(['admin-features']);
      toast.success('Feature flag updated');
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || 'Failed to update feature');
    },
  });

  const onSubmit = (data) => {
    updateConfigMutation.mutate(data);
  };

  const toggleFeature = (feature, currentValue) => {
    updateFeatureMutation.mutate({ feature, enabled: !currentValue });
  };

  const featuresList = [
    { key: 'aiAutoApproval', label: 'AI Auto-Approval', description: 'Allow AI to auto-approve low-risk orders' },
    { key: 'voiceChat', label: 'Voice Chat', description: 'Enable voice interaction in chatbot' },
    { key: 'barcodeScanning', label: 'Barcode Scanning', description: 'Scan medicine barcodes for quick search' },
    { key: 'whatsappNotifications', label: 'WhatsApp Notifications', description: 'Send order updates via WhatsApp' },
    { key: 'emailNotifications', label: 'Email Notifications', description: 'Send email notifications to users' },
    { key: 'refillReminders', label: 'Proactive Refill Reminders', description: 'Automated refill reminder system' },
    { key: 'drugInteractionCheck', label: 'Drug Interaction Check', description: 'Check for drug interactions before ordering' },
    { key: 'ocrPrescription', label: 'OCR Prescription Analysis', description: 'Extract medicines from prescription images' },
    { key: 'autoRestock', label: 'Auto Restock', description: 'Automatically reorder low stock medicines' },
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold text-brand.blue border-b-2 border-brand.green pb-2">Configuration</h1>

      {/* Tabs */}
      <div className="flex gap-2 border-b">
        <button
          onClick={() => setActiveTab('system')}
          className={`px-4 py-2 font-medium border-b-2 transition-colors ${
            activeTab === 'system'
              ? 'border-brand-blue text-brand-blue'
              : 'border-transparent text-gray-600 hover:text-gray-900'
          }`}
        >
          <Settings className="w-4 h-4 inline mr-2" />
          System Config
        </button>
        <button
          onClick={() => setActiveTab('features')}
          className={`px-4 py-2 font-medium border-b-2 transition-colors ${
            activeTab === 'features'
              ? 'border-brand-blue text-brand-blue'
              : 'border-transparent text-gray-600 hover:text-gray-900'
          }`}
        >
          <Flag className="w-4 h-4 inline mr-2" />
          Feature Flags
        </button>
      </div>

      {/* System Config Tab */}
      {activeTab === 'system' && (
        <Card className="p-6">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <Input
                label="Pharmacy Name"
                {...register('pharmacyName')}
                placeholder="MediSync Pharmacy"
              />
              <Input
                label="Contact Number"
                {...register('contactNumber')}
                placeholder="+91 1234567890"
              />
              <Input
                label="Email"
                type="email"
                {...register('email')}
                placeholder="contact@medisync.com"
                className="md:col-span-2"
              />
              <Input
                label="Address"
                {...register('address')}
                placeholder="123 Medical Street"
                className="md:col-span-2"
              />
              <Input
                label="Operating Hours"
                {...register('operatingHours')}
                placeholder="Mon-Sat: 9AM-9PM, Sun: 10AM-6PM"
                className="md:col-span-2"
              />
            </div>

            <div className="border-t pt-6">
              <h3 className="text-lg font-semibold mb-4">Delivery Charges</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Input
                  label="Standard (₹)"
                  type="number"
                  step="0.01"
                  {...register('deliveryCharges.standard')}
                  placeholder="40"
                />
                <Input
                  label="Express (₹)"
                  type="number"
                  step="0.01"
                  {...register('deliveryCharges.express')}
                  placeholder="80"
                />
                <Input
                  label="Emergency (₹)"
                  type="number"
                  step="0.01"
                  {...register('deliveryCharges.emergency')}
                  placeholder="150"
                />
              </div>
            </div>

            <div className="border-t pt-6">
              <h3 className="text-lg font-semibold mb-4">Other Settings</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input
                  label="GST Percentage (%)"
                  type="number"
                  step="0.01"
                  {...register('gstPercentage')}
                  placeholder="18"
                />
                <Input
                  label="Pharmacist Review SLA (minutes)"
                  type="number"
                  {...register('pharmacistReviewSLA')}
                  placeholder="30"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <Button
                type="submit"
                disabled={!isDirty || updateConfigMutation.isPending}
                isLoading={updateConfigMutation.isPending}
              >
                <Save className="w-4 h-4" />
                Save Configuration
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* Feature Flags Tab */}
      {activeTab === 'features' && (
        <div className="space-y-4">
          {featuresList.map((feature) => {
            const isEnabled = features?.[feature.key] || false;
            const lastChanged = features?.[`${feature.key}UpdatedAt`];

            return (
              <Card key={feature.key} className="p-6">
                <div className="flex items-center justify-between">
                  <div className="flex-1">
                    <h3 className="text-lg font-semibold">{feature.label}</h3>
                    <p className="text-sm text-gray-600 mt-1">{feature.description}</p>
                    {lastChanged && (
                      <p className="text-xs text-gray-400 mt-2">
                        Last changed {formatRelativeTime(lastChanged)}
                      </p>
                    )}
                  </div>
                  <button
                    onClick={() => toggleFeature(feature.key, isEnabled)}
                    className={`relative inline-flex h-8 w-14 items-center rounded-full transition-colors ${
                      isEnabled ? 'bg-brand-green' : 'bg-gray-300'
                    }`}
                    disabled={updateFeatureMutation.isPending}
                  >
                    <span
                      className={`inline-block h-6 w-6 transform rounded-full bg-white transition-transform ${
                        isEnabled ? 'translate-x-7' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

