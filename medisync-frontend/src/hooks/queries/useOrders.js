import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { orderService } from '../../services/order.service';
import toast from 'react-hot-toast';

export const useOrders = (filters) =>
  useQuery({
    queryKey: ['orders', filters],
    queryFn: () => orderService.list(filters),
  });

export const useOrder = (id) =>
  useQuery({
    queryKey: ['order', id],
    queryFn: () => orderService.getById(id),
    enabled: !!id,
  });

export const useOrderStatus = (id, config = {}) => {
  const { refetchInterval = 10000, enabled = true } = config;
  
  return useQuery({
    queryKey: ['order-status', id],
    queryFn: () => orderService.getById(id),
    enabled: enabled && !!id,
    refetchInterval: (data) => {
      // Stop polling when order is delivered or cancelled
      if (data?.status === 'delivered' || data?.status === 'cancelled') {
        return false;
      }
      return refetchInterval;
    },
  });
};

export const useCreateOrder = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (orderData) => orderService.create(orderData),
    onSuccess: () => {
      queryClient.invalidateQueries(['orders']);
      queryClient.invalidateQueries(['notifications']);
      toast.success('Order placed successfully!');
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || 'Failed to create order');
    },
  });
};

export const useReorder = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (orderId) => orderService.reorder(orderId),
    onSuccess: () => {
      queryClient.invalidateQueries(['orders']);
      toast.success('Order placed again successfully!');
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || 'Failed to reorder');
    },
  });
};

export const useCancelOrder = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (orderId) => orderService.cancel(orderId),
    onSuccess: () => {
      queryClient.invalidateQueries(['orders']);
      queryClient.invalidateQueries(['notifications']);
      toast.success('Order cancelled successfully');
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || 'Failed to cancel order');
    },
  });
};
