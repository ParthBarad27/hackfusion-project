import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { adminService } from '../../services/admin.service';
import toast from 'react-hot-toast';

export const useAnalytics = (filters) =>
  useQuery({
    queryKey: ['admin-analytics', filters],
    queryFn: () => adminService.getAnalytics(filters),
  });

export const useUsers = (filters) =>
  useQuery({
    queryKey: ['admin-users', filters],
    queryFn: () => adminService.getUsers(filters),
  });

export const useUser = (id) =>
  useQuery({
    queryKey: ['admin-user', id],
    queryFn: () => adminService.getUser(id),
    enabled: !!id,
  });

export const useUpdateUserStatus = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ userId, isActive }) => adminService.updateUserStatus(userId, isActive),
    onSuccess: () => {
      queryClient.invalidateQueries(['admin-users']);
      toast.success('User status updated');
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || 'Failed to update user status');
    },
  });
};

export const useDeleteUser = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (userId) => adminService.deleteUser(userId),
    onSuccess: () => {
      queryClient.invalidateQueries(['admin-users']);
      toast.success('User deleted');
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || 'Failed to delete user');
    },
  });
};

export const usePharmacists = () =>
  useQuery({
    queryKey: ['admin-pharmacists'],
    queryFn: () => adminService.getPharmacists(),
  });

export const useCreatePharmacist = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data) => adminService.createPharmacist(data),
    onSuccess: () => {
      queryClient.invalidateQueries(['admin-pharmacists']);
      toast.success('Pharmacist created successfully');
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || 'Failed to create pharmacist');
    },
  });
};

export const useConfig = () =>
  useQuery({
    queryKey: ['admin-config'],
    queryFn: () => adminService.getConfig(),
  });

export const useUpdateConfig = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data) => adminService.updateConfig(data),
    onSuccess: () => {
      queryClient.invalidateQueries(['admin-config']);
      toast.success('Configuration updated');
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || 'Failed to update configuration');
    },
  });
};
