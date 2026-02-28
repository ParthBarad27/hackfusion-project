import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  User, Users, Settings, Lock, Camera, Plus, Trash2, Edit2, ShieldCheck, Bell, Globe,
  Package, FileText, Clock, CheckCircle, XCircle, ChevronRight, Activity
} from 'lucide-react';
import { userService } from '../../services/user.service';
import { orderService } from '../../services/order.service';
import { prescriptionService } from '../../services/prescription.service';
import { Card } from '../../components/ui/Card';
import { MedicinesBackground } from '../../components/ui';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Tabs } from '../../components/ui/Tabs';
import { Modal } from '../../components/ui/Modal';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { Spinner } from '../../components/ui/Spinner';
import { FileUpload } from '../../components/ui/FileUpload';
import toast from 'react-hot-toast';

const profileSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  phone: z.string().min(10, 'Phone must be at least 10 digits'),
  age: z.number().min(1).max(120).optional(),
  gender: z.enum(['male', 'female', 'other']).optional(),
  address: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  pincode: z.string().optional(),
  chronicCondition: z.string().optional(),
});

const familyMemberSchema = z.object({
  name: z.string().min(2, 'Name is required'),
  relation: z.string().min(2, 'Relation is required'),
  age: z.number().min(1).max(120),
  chronicCondition: z.string().optional(),
});

const passwordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(8, 'Password must be at least 8 characters'),
  confirmPassword: z.string(),
}).refine((data) => data.newPassword === data.confirmPassword, {
  message: "Passwords don't match",
  path: ['confirmPassword'],
});

export default function ProfilePage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { i18n } = useTranslation();
  const [activeTab, setActiveTab] = useState('profile');
  const [familyModalOpen, setFamilyModalOpen] = useState(false);
  const [editingFamily, setEditingFamily] = useState(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deletingMemberId, setDeletingMemberId] = useState(null);
  const [familyPrescriptionFile, setFamilyPrescriptionFile] = useState(null);
  const [isUploadingPrescription, setIsUploadingPrescription] = useState(false);
  const [analyzingId, setAnalyzingId] = useState(null);
  const [analyzeModalOpen, setAnalyzeModalOpen] = useState(false);
  const [selectedPrescriptionForAnalysis, setSelectedPrescriptionForAnalysis] = useState(null);

  // Fetch user data
  const { data: user, isLoading: userLoading } = useQuery({
    queryKey: ['user-me'],
    queryFn: userService.getMe,
  });

  // Fetch preferences
  const { data: preferences } = useQuery({
    queryKey: ['user-preferences'],
    queryFn: userService.getPreferences,
  });

  // Fetch family members
  const { data: familyMembers } = useQuery({
    queryKey: ['family-members'],
    queryFn: userService.getFamilyMembers,
  });

  // Profile form
  const profileForm = useForm({
    resolver: zodResolver(profileSchema),
    values: user || {},
  });

  // Family member form
  const familyForm = useForm({
    resolver: zodResolver(familyMemberSchema),
    values: editingFamily || { name: '', relation: '', age: 0, chronicCondition: '' },
  });

  // Password form
  const passwordForm = useForm({
    resolver: zodResolver(passwordSchema),
  });

  // Update profile mutation
  const updateProfileMutation = useMutation({
    mutationFn: userService.updateMe,
    onSuccess: () => {
      queryClient.invalidateQueries(['user-me']);
      toast.success('Profile updated successfully');
    },
  });

  // Update preferences mutation
  const updatePreferencesMutation = useMutation({
    mutationFn: userService.updatePreferences,
    onSuccess: () => {
      queryClient.invalidateQueries(['user-preferences']);
      toast.success('Preferences updated successfully');
    },
  });

  // Change password mutation
  const changePasswordMutation = useMutation({
    mutationFn: userService.changePassword,
    onSuccess: () => {
      passwordForm.reset();
      toast.success('Password changed successfully');
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || 'Failed to change password');
    },
  });

  // Add/Update family member mutation
  const saveFamilyMutation = useMutation({
    mutationFn: (data) =>
      editingFamily
        ? userService.updateFamilyMember(editingFamily._id, data)
        : userService.addFamilyMember(data),
    onSuccess: () => {
      queryClient.invalidateQueries(['family-members']);
      setFamilyModalOpen(false);
      setEditingFamily(null);
      familyForm.reset();
      toast.success(editingFamily ? 'Family member updated' : 'Family member added');
    },
  });

  // Delete family member mutation
  const deleteFamilyMutation = useMutation({
    mutationFn: userService.deleteFamilyMember,
    onSuccess: () => {
      queryClient.invalidateQueries(['family-members']);
      setDeleteConfirmOpen(false);
      setDeletingMemberId(null);
      toast.success('Family member removed');
    },
  });

  // Analyze prescription mutation
  const analyzePrescriptionMutation = useMutation({
    mutationFn: prescriptionService.analyze,
    onSuccess: (data) => {
      queryClient.invalidateQueries(['user-prescriptions']);
      setSelectedPrescriptionForAnalysis(data);
      setAnalyzingId(null);
      setAnalyzeModalOpen(true);
      toast.success('Analysis complete');
    },
    onError: () => {
      setAnalyzingId(null);
      toast.error('Failed to analyze prescription');
    },
  });

  const tabs = [
    { id: 'profile', label: 'Profile', icon: User },
    { id: 'family', label: 'Family', icon: Users },
    { id: 'orders', label: 'My Orders', icon: Package },
    { id: 'prescriptions', label: 'Prescriptions', icon: FileText },
    { id: 'preferences', label: 'Preferences', icon: Settings },
    { id: 'security', label: 'Security', icon: Lock },
  ];

  // Fetch user orders (only when tab is active for performance)
  const { data: ordersData, isLoading: ordersLoading } = useQuery({
    queryKey: ['user-orders'],
    queryFn: () => orderService.list({ limit: 10 }),
    enabled: activeTab === 'orders',
  });

  // Fetch prescriptions (only when tab is active)
  const { data: prescriptionsData, isLoading: prescriptionsLoading } = useQuery({
    queryKey: ['user-prescriptions'],
    queryFn: () => prescriptionService.list(),
    enabled: activeTab === 'prescriptions',
  });

  const handleProfileSubmit = profileForm.handleSubmit((data) => {
    updateProfileMutation.mutate(data);
  });

  const handleFamilySubmit = familyForm.handleSubmit(async (data) => {
    try {
      setIsUploadingPrescription(true);
      // Save family member first
      const result = await (editingFamily
        ? userService.updateFamilyMember(editingFamily._id, data)
        : userService.addFamilyMember(data));

      // Upload prescription if a file was selected
      if (familyPrescriptionFile) {
        const formData = new FormData();
        formData.append('prescription', familyPrescriptionFile);
        if (result?.data?._id || result?._id) {
          formData.append('familyMemberId', result?.data?._id || result?._id);
        }
        formData.append('notes', `Prescription for ${data.name} (${data.relation})`);
        try {
          await prescriptionService.upload(formData);
          toast.success('Prescription uploaded for family member');
        } catch (err) {
          console.warn('Prescription upload failed:', err);
          toast.error('Family member saved but prescription upload failed');
        }
      }

      queryClient.invalidateQueries(['family-members']);
      queryClient.invalidateQueries(['user-prescriptions']);
      setFamilyModalOpen(false);
      setEditingFamily(null);
      setFamilyPrescriptionFile(null);
      familyForm.reset();
      toast.success(editingFamily ? 'Family member updated' : 'Family member added');
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to save family member');
    } finally {
      setIsUploadingPrescription(false);
    }
  });

  const handlePasswordSubmit = passwordForm.handleSubmit((data) => {
    changePasswordMutation.mutate({
      currentPassword: data.currentPassword,
      newPassword: data.newPassword,
    });
  });

  const handleEditFamily = (member) => {
    setEditingFamily(member);
    familyForm.reset(member);
    setFamilyPrescriptionFile(null);
    setFamilyModalOpen(true);
  };

  const handleDeleteFamily = (memberId) => {
    setDeletingMemberId(memberId);
    setDeleteConfirmOpen(true);
  };

  const handleAnalyzePrescription = (id) => {
    setAnalyzingId(id);
    analyzePrescriptionMutation.mutate(id);
  };

  if (userLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  return (
    <div className="relative min-h-screen bg-gradient-to-br from-brand.white via-brand.blue/5 to-brand.green/5">
      {/* Premium Medicines Background */}
      <div className="absolute inset-0 -z-10">
        <MedicinesBackground intensity="medium" />
      </div>

      {/* Animated Gradient Blobs */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none -z-10">
        <div className="absolute top-20 right-20 w-96 h-96 bg-brand.green/10 rounded-full blur-3xl animate-float" />
        <div className="absolute bottom-20 left-20 w-80 h-80 bg-brand.blue/10 rounded-full blur-3xl animate-float" style={{ animationDelay: '2s' }} />
      </div>

      <div className="relative mx-auto max-w-6xl px-4 py-8">
        {/* Header Section */}
        <div className="mb-8 animate-fadeInUp">
          <div className="flex items-center gap-4 mb-4">
            <div className="p-3 rounded-2xl bg-gradient-to-br from-brand.green to-brand.greenDark shadow-lg">
              <User className="h-7 w-7 text-gray-900" />
            </div>
            <div>
              <h1 className="text-4xl font-black text-gray-900">
                My <span className="bg-gradient-to-r from-brand.green to-brand.blue bg-clip-text text-transparent">Profile</span>
              </h1>
              <p className="text-sm text-gray-600 mt-1">Manage your account and preferences</p>
            </div>
          </div>
        </div>

      <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

      <div className="mt-6 animate-fadeInUp" style={{ animationDelay: '100ms' }}>
        {/* PROFILE TAB */}
        {activeTab === 'profile' && (
          <Card className="border-0 bg-white/95 backdrop-blur shadow-xl">
            <form onSubmit={handleProfileSubmit} className="space-y-6">
              {/* Avatar */}
              <div className="flex items-center gap-6 p-6 rounded-2xl bg-gradient-to-br from-brand.blue/5 to-brand.green/5 border border-brand.green/20">
                <div className="relative">
                  <div className="flex h-28 w-28 items-center justify-center rounded-2xl bg-gradient-to-br from-brand.blue to-brand.blueLight shadow-xl">
                    <User className="h-14 w-14 text-gray-900" />
                  </div>
                  <button
                    type="button"
                    className="absolute bottom-0 right-0 flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-r from-brand.green to-brand.greenDark hover:shadow-lg transition-all transform hover:scale-110 shadow-md"
                  >
                    <Camera className="h-5 w-5 text-gray-900" />
                  </button>
                </div>
                <div>
                  <p className="text-2xl font-black text-gray-900">{user?.name}</p>
                  <p className="text-sm text-gray-600 mt-1">{user?.email}</p>
                  <div className="mt-3 inline-flex items-center gap-2 px-3 py-1 rounded-full bg-gradient-to-r from-brand.green/20 to-brand.blue/20 text-xs font-semibold text-brand.blue">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Verified User
                  </div>
                </div>
              </div>

              {/* Form Fields */}
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Full Name"
                  {...profileForm.register('name')}
                  error={profileForm.formState.errors.name?.message}
                />
                <Input
                  label="Email"
                  value={user?.email}
                  disabled
                  className="bg-gray-50"
                />
                <Input
                  label="Phone"
                  {...profileForm.register('phone')}
                  error={profileForm.formState.errors.phone?.message}
                />
                <Input
                  label="Age"
                  type="number"
                  {...profileForm.register('age', { valueAsNumber: true })}
                  error={profileForm.formState.errors.age?.message}
                />
                <div>
                  <label className="mb-1 block text-sm font-medium text-gray-700">
                    Gender
                  </label>
                  <select
                    {...profileForm.register('gender')}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2 focus:border-brand.blue focus:outline-none"
                  >
                    <option value="">Select gender</option>
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                    <option value="other">Other</option>
                  </select>
                </div>
                <Input
                  label="City"
                  {...profileForm.register('city')}
                />
              </div>

              <Input
                label="Address"
                {...profileForm.register('address')}
              />

              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="State"
                  {...profileForm.register('state')}
                />
                <Input
                  label="Pincode"
                  {...profileForm.register('pincode')}
                />
              </div>

              <Input
                label="Chronic Condition (if any)"
                {...profileForm.register('chronicCondition')}
                placeholder="e.g., Diabetes, Hypertension"
              />

              <Button
                type="submit"
                className="bg-gradient-to-r from-brand.green to-brand.greenDark hover:from-brand.greenDark hover:to-brand.green text-brand.blue font-bold shadow-lg hover:shadow-xl transition-all transform hover:scale-105"
                loading={updateProfileMutation.isPending}
              >
                Save Changes
              </Button>
            </form>
          </Card>
        )}

        {/* FAMILY TAB */}
        {activeTab === 'family' && (
          <div className="space-y-6">
            <div className="flex justify-end">
              <Button
                className="bg-gradient-to-r from-brand.blue to-brand.blueLight hover:from-brand.blueLight hover:to-brand.blue text-gray-900 font-bold shadow-lg hover:shadow-xl transition-all transform hover:scale-105"
                icon={Plus}
                onClick={() => {
                  setEditingFamily(null);
                  familyForm.reset({ name: '', relation: '', age: 0, chronicCondition: '' });
                  setFamilyPrescriptionFile(null);
                  setFamilyModalOpen(true);
                }}
              >
                Add Family Member
              </Button>
            </div>

            <div className="grid gap-6 sm:grid-cols-2">
              {familyMembers?.map((member) => (
                <Card key={member._id} className="border-0 bg-white/95 backdrop-blur shadow-xl hover:shadow-2xl transition-all transform hover:scale-105 hover:border-brand.green">
                  <div className="flex items-start justify-between">
                    <div className="flex items-start gap-4">
                      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-brand.green/20 to-brand.blue/20 border-2 border-brand.green/30">
                        <Users className="h-7 w-7 text-brand.green" />
                      </div>
                      <div>
                        <p className="font-semibold text-gray-900">{member.name}</p>
                        <p className="text-sm text-gray-600">
                          {member.relation} • {member.age} years
                        </p>
                        {member.chronicCondition && (
                          <p className="mt-1 text-xs text-orange-600">
                            {member.chronicCondition}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleEditFamily(member)}
                        className="text-gray-400 hover:text-brand.blue"
                      >
                        <Edit2 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteFamily(member._id)}
                        className="text-gray-400 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </Card>
              ))}
              {(!familyMembers || familyMembers.length === 0) && (
                <div className="col-span-2 py-12 text-center">
                  <Users className="mx-auto h-12 w-12 text-gray-300" />
                  <p className="mt-2 text-gray-600">No family members added</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* PREFERENCES TAB */}
        {activeTab === 'preferences' && (
          <Card className="border-0 bg-white/95 backdrop-blur shadow-xl">
            <div className="space-y-8">
              <div className="p-6 rounded-2xl bg-gradient-to-br from-brand.blue/5 to-brand.blueLight/5 border border-brand.blue/20">
                <div className="flex items-center gap-3 mb-4">
                  <div className="p-2 rounded-lg bg-gradient-to-br from-brand.blue to-brand.blueLight">
                    <Bell className="h-5 w-5 text-gray-900" />
                  </div>
                  <h3 className="text-lg font-bold text-gray-900">
                    Notification Preferences
                  </h3>
                </div>
                <div className="space-y-3">
                  {['email', 'whatsapp', 'sms'].map((channel) => (
                    <label key={channel} className="flex items-center justify-between">
                      <span className="text-sm text-gray-700 capitalize">{channel}</span>
                      <input
                        type="checkbox"
                        defaultChecked={preferences?.[channel]}
                        className="h-5 w-5 rounded border-gray-300 text-brand.blue focus:ring-brand.blue"
                        onChange={(e) =>
                          updatePreferencesMutation.mutate({
                            ...preferences,
                            [channel]: e.target.checked,
                          })
                        }
                      />
                    </label>
                  ))}
                </div>
              </div>

              <div className="p-6 rounded-2xl bg-gradient-to-br from-brand.green/5 to-brand.greenDark/5 border border-brand.green/20">
                <div className="flex items-center gap-3 mb-4">
                  <div className="p-2 rounded-lg bg-gradient-to-br from-brand.green to-brand.greenDark">
                    <Globe className="h-5 w-5 text-gray-900" />
                  </div>
                  <label className="text-lg font-bold text-gray-900">
                    Language
                  </label>
                </div>
                <select
                  defaultValue={preferences?.language || 'english'}
                  onChange={(e) => {
                    const langValue = e.target.value;
                    // Map preference value to i18n language code
                    const langMap = { english: 'en', hindi: 'hi', marathi: 'en', deutsch: 'de' };
                    const langCode = langMap[langValue] || 'en';
                    i18n.changeLanguage(langCode);
                    localStorage.setItem('klugmed-language', langCode);
                    document.documentElement.lang = langCode;
                    updatePreferencesMutation.mutate({
                      ...preferences,
                      language: langValue,
                    });
                  }}
                  className="w-full rounded-xl border-2 border-gray-200 px-4 py-3 text-base font-medium focus:border-brand.green focus:ring-2 focus:ring-brand.green/20 transition-all"
                >
                  <option value="english">English</option>
                  <option value="hindi">Hindi (हिन्दी)</option>
                  <option value="marathi">Marathi</option>
                  <option value="deutsch">Deutsch</option>
                </select>
              </div>

              <div className="p-6 rounded-2xl bg-gradient-to-br from-purple-50 to-pink-50 border border-purple-200/50">
                <label className="mb-4 flex items-center gap-3 text-lg font-bold text-gray-900">
                  <div className="p-2 rounded-lg bg-gradient-to-br from-purple-500 to-pink-500">
                    <Bell className="h-5 w-5 text-gray-900" />
                  </div>
                  Refill Reminder (days before)
                </label>
                <div className="flex gap-3">
                  {[3, 5, 7].map((days) => (
                    <button
                      key={days}
                      type="button"
                      onClick={() =>
                        updatePreferencesMutation.mutate({
                          ...preferences,
                          refillReminderDays: days,
                        })
                      }
                      className={`flex-1 rounded-xl px-6 py-3 text-base font-bold transition-all transform hover:scale-105 ${
                        preferences?.refillReminderDays === days
                          ? 'bg-gradient-to-r from-brand.blue to-brand.blueLight text-gray-900 shadow-lg'
                          : 'bg-white text-gray-700 hover:bg-gray-50 border-2 border-gray-200'
                      }`}
                    >
                      {days} days
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </Card>
        )}

        {/* SECURITY TAB */}
        {activeTab === 'security' && (
          <Card className="border-0 bg-white/95 backdrop-blur shadow-xl">
            <form onSubmit={handlePasswordSubmit} className="max-w-md space-y-6">
              <div className="flex items-center gap-3 mb-6">
                <div className="p-3 rounded-xl bg-gradient-to-br from-red-500 to-orange-500">
                  <Lock className="h-6 w-6 text-gray-900" />
                </div>
                <h3 className="text-xl font-bold text-gray-900">Change Password</h3>
              </div>

              <Input
                label="Current Password"
                type="password"
                {...passwordForm.register('currentPassword')}
                error={passwordForm.formState.errors.currentPassword?.message}
              />

              <Input
                label="New Password"
                type="password"
                {...passwordForm.register('newPassword')}
                error={passwordForm.formState.errors.newPassword?.message}
              />

              <Input
                label="Confirm New Password"
                type="password"
                {...passwordForm.register('confirmPassword')}
                error={passwordForm.formState.errors.confirmPassword?.message}
              />

              <Button
                type="submit"
                className="bg-gradient-to-r from-red-500 to-orange-500 hover:from-red-600 hover:to-orange-600 text-gray-900 font-bold shadow-lg hover:shadow-xl transition-all transform hover:scale-105"
                loading={changePasswordMutation.isPending}
              >
                Update Password
              </Button>
            </form>
          </Card>
        )}

        {/* ORDERS TAB */}
        {activeTab === 'orders' && (
          <Card className="border-0 bg-white/95 backdrop-blur shadow-xl">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-3">
                <div className="p-3 rounded-xl bg-gradient-to-br from-blue-500 to-cyan-500">
                  <Package className="h-6 w-6 text-white" />
                </div>
                <h3 className="text-xl font-bold text-gray-900">My Recent Orders</h3>
              </div>
              <button
                type="button"
                onClick={() => navigate('/orders')}
                className="flex items-center gap-1 text-sm text-brand-blue hover:underline font-medium"
              >
                View all <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            {ordersLoading ? (
              <div className="flex justify-center py-12"><Spinner /></div>
            ) : (() => {
              const list = ordersData?.data?.orders || ordersData?.orders || [];
              return list.length === 0 ? (
                <div className="flex flex-col items-center py-16 text-gray-400">
                  <Package className="h-16 w-16 mb-4 opacity-30" />
                  <p className="text-lg font-medium">No orders yet</p>
                  <button
                    type="button"
                    onClick={() => navigate('/medicines')}
                    className="mt-4 px-6 py-2 rounded-full bg-brand-blue text-white text-sm font-semibold hover:opacity-90"
                  >
                    Start Shopping
                  </button>
                </div>
              ) : (
                <div className="divide-y divide-gray-100">
                  {list.map((order) => {
                    const statusColors = {
                      pending: 'bg-yellow-100 text-yellow-800',
                      confirmed: 'bg-blue-100 text-blue-800',
                      processing: 'bg-purple-100 text-purple-800',
                      shipped: 'bg-indigo-100 text-indigo-800',
                      delivered: 'bg-green-100 text-green-800',
                      cancelled: 'bg-red-100 text-red-800',
                    };
                    return (
                      <div key={order._id} className="flex items-center justify-between py-4 px-2 hover:bg-gray-50 rounded-lg transition-colors">
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-gray-900 text-sm truncate">#{order.orderNumber || order._id?.slice(-8)}</p>
                          <p className="text-xs text-gray-500 mt-0.5">{new Date(order.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
                          <p className="text-xs text-gray-600 mt-0.5">{order.items?.length || 0} item(s) · ₹{order.totalAmount?.toFixed(2)}</p>
                        </div>
                        <span className={`ml-3 px-3 py-1 rounded-full text-xs font-bold capitalize ${statusColors[order.status] || 'bg-gray-100 text-gray-700'}`}>
                          {order.status}
                        </span>
                      </div>
                    );
                  })}
                </div>
              );
            })()}
          </Card>
        )}

        {/* PRESCRIPTIONS TAB */}
        {activeTab === 'prescriptions' && (
          <Card className="border-0 bg-white/95 backdrop-blur shadow-xl">
            <div className="flex items-center gap-3 mb-6">
              <div className="p-3 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-500">
                <FileText className="h-6 w-6 text-white" />
              </div>
              <h3 className="text-xl font-bold text-gray-900">My Prescriptions</h3>
            </div>

            {prescriptionsLoading ? (
              <div className="flex justify-center py-12"><Spinner /></div>
            ) : (() => {
              const list = prescriptionsData?.data?.prescriptions || prescriptionsData?.prescriptions || [];
              return list.length === 0 ? (
                <div className="flex flex-col items-center py-16 text-gray-400">
                  <FileText className="h-16 w-16 mb-4 opacity-30" />
                  <p className="text-lg font-medium">No prescriptions uploaded yet</p>
                  <button
                    type="button"
                    onClick={() => navigate('/prescriptions')}
                    className="mt-4 px-6 py-2 rounded-full bg-emerald-600 text-white text-sm font-semibold hover:opacity-90"
                  >
                    Upload Prescription
                  </button>
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {list.map((rx) => {
                    const statusMap = {
                      pending: { color: 'bg-yellow-100 text-yellow-800', icon: Clock },
                      analyzed: { color: 'bg-green-100 text-green-800', icon: CheckCircle },
                      approved: { color: 'bg-green-100 text-green-800', icon: CheckCircle },
                      verified: { color: 'bg-green-100 text-green-800', icon: CheckCircle },
                      rejected: { color: 'bg-red-100 text-red-800', icon: XCircle },
                    };
                    const s = statusMap[rx.status] || statusMap.pending;
                    const StatusIcon = s.icon;
                    return (
                      <Card key={rx._id} hoverable className="p-4">
                        {/* Thumbnail */}
                        <div className="mb-3 aspect-video overflow-hidden rounded-lg bg-gray-100">
                          {rx.fileUrl ? (
                            <img
                              src={rx.fileUrl}
                              alt="Prescription"
                              className="h-full w-full object-cover"
                              onError={(e) => { e.target.style.display = 'none'; }}
                            />
                          ) : (
                            <div className="flex h-full items-center justify-center">
                              <FileText className="h-12 w-12 text-gray-300" />
                            </div>
                          )}
                        </div>

                        {/* Analyze Button */}
                        <button
                          onClick={() => handleAnalyzePrescription(rx._id)}
                          disabled={analyzingId === rx._id || rx.status === 'analyzed'}
                          className="w-full mb-3 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white rounded-lg font-semibold text-sm flex items-center justify-center gap-2 transition-colors duration-200"
                        >
                          <Activity className="h-4 w-4" />
                          {analyzingId === rx._id ? 'Analyzing...' : 'Analyze Prescription'}
                        </button>

                        {/* Info */}
                        <div className="space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex-1">
                              {rx.doctorName && (
                                <p className="font-semibold text-gray-900 text-sm">{rx.doctorName}</p>
                              )}
                              <p className="text-xs text-gray-500 mt-0.5">
                                {new Date(rx.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                              </p>
                              {rx.notes && <p className="text-xs text-gray-600 mt-0.5 line-clamp-2">{rx.notes}</p>}
                            </div>
                          </div>
                          <div className="flex justify-end">
                            <span className={`flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold capitalize ${s.color}`}>
                              <StatusIcon className="h-3 w-3" />
                              {rx.status}
                            </span>
                          </div>
                        </div>
                      </Card>
                    );
                  })}
                </div>
              );
            })()}
          </Card>
        )}
      </div>

      {/* Family Member Modal */}
      <Modal
        isOpen={familyModalOpen}
        onClose={() => {
          setFamilyModalOpen(false);
          setEditingFamily(null);
        }}
        title={editingFamily ? 'Edit Family Member' : 'Add Family Member'}
      >
        <form onSubmit={handleFamilySubmit} className="space-y-4 p-6">
          <Input
            label="Name"
            {...familyForm.register('name')}
            error={familyForm.formState.errors.name?.message}
          />
          <Input
            label="Relation"
            {...familyForm.register('relation')}
            placeholder="e.g., Father, Mother, Spouse"
            error={familyForm.formState.errors.relation?.message}
          />
          <Input
            label="Age"
            type="number"
            {...familyForm.register('age', { valueAsNumber: true })}
            error={familyForm.formState.errors.age?.message}
          />
          <Input
            label="Chronic Condition (if any)"
            {...familyForm.register('chronicCondition')}
            placeholder="e.g., Diabetes, Hypertension"
          />

          {/* Prescription Upload */}
          <div className="rounded-xl border-2 border-dashed border-gray-200 bg-gray-50 p-4">
            <div className="flex items-center gap-2 mb-3">
              <FileText className="h-4 w-4 text-brand.blue" />
              <span className="text-sm font-semibold text-gray-700">
                Prescription (Optional)
              </span>
            </div>
            <p className="text-xs text-gray-500 mb-3">
              Upload a prescription for this family member. Supported formats: JPG, PNG, PDF.
            </p>
            <FileUpload
              label="Select prescription file"
              accept="image/*,.pdf"
              onFileSelect={(file) => {
                const f = Array.isArray(file) ? file[0] : file;
                setFamilyPrescriptionFile(f || null);
              }}
              maxSizeMB={50}
            />
            {familyPrescriptionFile && (
              <div className="mt-2 flex items-center justify-between rounded-lg bg-blue-50 border border-blue-200 px-3 py-2">
                <span className="text-xs font-medium text-blue-700 truncate">
                  📎 {familyPrescriptionFile.name}
                </span>
                <button
                  type="button"
                  onClick={() => setFamilyPrescriptionFile(null)}
                  className="ml-2 text-xs text-red-600 hover:text-red-700 flex-shrink-0"
                >
                  Remove
                </button>
              </div>
            )}
          </div>

          <div className="flex gap-3">
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setFamilyModalOpen(false);
                setEditingFamily(null);
                setFamilyPrescriptionFile(null);
              }}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="bg-gradient-to-r from-brand.blue to-brand.blueLight hover:from-brand.blueLight hover:to-brand.blue text-gray-900 font-bold shadow-lg"
              loading={isUploadingPrescription}
            >
              {editingFamily ? 'Update' : 'Add Member'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={deleteConfirmOpen}
        onClose={() => setDeleteConfirmOpen(false)}
        onConfirm={() => deleteFamilyMutation.mutate(deletingMemberId)}
        title="Remove Family Member"
        message="Are you sure you want to remove this family member?"
        confirmLabel="Remove"
        confirmVariant="danger"
      />

      {/* Prescription Analysis Modal */}
      <Modal
        isOpen={analyzeModalOpen}
        onClose={() => {
          setAnalyzeModalOpen(false);
          setSelectedPrescriptionForAnalysis(null);
        }}
        title="Prescription Analysis Results"
      >
        <div className="space-y-4 p-6 max-h-[70vh] overflow-y-auto">
          {selectedPrescriptionForAnalysis?.extractedData?.medicines && selectedPrescriptionForAnalysis.extractedData.medicines.length > 0 ? (
            <div>
              <h4 className="font-semibold text-gray-900 mb-3">Extracted Medicines:</h4>
              <div className="space-y-2">
                {selectedPrescriptionForAnalysis.extractedData.medicines.map((med, idx) => (
                    <div key={idx} className="p-3 bg-blue-50 rounded-lg border border-blue-200">
                      <p className="font-medium text-gray-900">{med.name || med}</p>
                      {med.dosage && <p className="text-sm text-gray-600">Dosage: {med.dosage}</p>}
                      {med.frequency && <p className="text-sm text-gray-600">Frequency: {med.frequency}</p>}
                      {med.duration && <p className="text-sm text-gray-600">Duration: {med.duration}</p>}
                    </div>
                  ))
                }
              </div>
            </div>
          ) : (
            <p className="text-gray-600">No medicines extracted from this prescription.</p>
          )}

          <div className="flex gap-3 pt-4">
            <Button
              variant="ghost"
              onClick={() => {
                setAnalyzeModalOpen(false);
                setSelectedPrescriptionForAnalysis(null);
              }}
              className="flex-1"
            >
              Close
            </Button>
          </div>
        </div>
      </Modal>
      </div>
    </div>
  );
}


