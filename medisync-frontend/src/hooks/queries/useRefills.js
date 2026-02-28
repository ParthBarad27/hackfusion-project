import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { refillService } from '../../services/refill.service';
import toast from 'react-hot-toast';

export const useRefills = (filters) =>
  useQuery({
    queryKey: ['refills', filters],
    queryFn: () => refillService.list(filters),
  });

export const useRefill = (id) =>
  useQuery({
    queryKey: ['refill', id],
    queryFn: () => refillService.getById(id),
    enabled: !!id,
  });

export const useAcceptRefill = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (refillId) => refillService.accept(refillId),
    onSuccess: () => {
      queryClient.invalidateQueries(['refills']);
      queryClient.invalidateQueries(['orders']);
      toast.success('Refill accepted! Order created.');
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || 'Failed to accept refill');
    },
  });
};

export const useSnoozeRefill = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ refillId, snoozeUntil }) => refillService.snooze(refillId, snoozeUntil),
    onSuccess: () => {
      queryClient.invalidateQueries(['refills']);
      toast.success('Refill reminder snoozed');
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || 'Failed to snooze refill');
    },
  });
};

export const useDismissRefill = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (refillId) => refillService.dismiss(refillId),
    onSuccess: () => {
      queryClient.invalidateQueries(['refills']);
      toast.success('Refill reminder dismissed');
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || 'Failed to dismiss refill');
    },
  });
};
