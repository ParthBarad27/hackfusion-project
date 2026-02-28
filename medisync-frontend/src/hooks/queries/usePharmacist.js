import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { pharmacistService } from '../../services/pharmacist.service';
import toast from 'react-hot-toast';

export const usePendingOrders = (filters) =>
  useQuery({
    queryKey: ['pharmacist-pending-orders', filters],
    queryFn: () => pharmacistService.getPendingOrders(filters),
  });

export const usePharmacistStats = () =>
  useQuery({
    queryKey: ['pharmacist-stats'],
    queryFn: () => pharmacistService.getStats(),
  });

export const useApproveOrder = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ orderId, notes }) => pharmacistService.approveOrder(orderId, notes),
    onSuccess: () => {
      queryClient.invalidateQueries(['pharmacist-pending-orders']);
      queryClient.invalidateQueries(['orders']);
      queryClient.invalidateQueries(['pharmacist-stats']);
      toast.success('Order approved successfully');
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || 'Failed to approve order');
    },
  });
};

export const useRejectOrder = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ orderId, reason, notes }) => pharmacistService.rejectOrder(orderId, reason, notes),
    onSuccess: () => {
      queryClient.invalidateQueries(['pharmacist-pending-orders']);
      queryClient.invalidateQueries(['orders']);
      queryClient.invalidateQueries(['pharmacist-stats']);
      toast.success('Order rejected');
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || 'Failed to reject order');
    },
  });
};

export const useRequestInfo = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ orderId, message }) => pharmacistService.requestInfo(orderId, message),
    onSuccess: () => {
      queryClient.invalidateQueries(['pharmacist-pending-orders']);
      queryClient.invalidateQueries(['orders']);
      toast.success('Information request sent');
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || 'Failed to request information');
    },
  });
};

export const useInventoryPreview = () =>
  useQuery({
    queryKey: ['pharmacist-inventory-preview'],
    queryFn: () => pharmacistService.getInventoryPreview(),
  });

export const useLowStockPreview = () =>
  useQuery({
    queryKey: ['pharmacist-low-stock-preview'],
    queryFn: () => pharmacistService.getLowStockPreview(),
  });
