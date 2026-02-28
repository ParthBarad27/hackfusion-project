import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { feedbackService } from '../../services/feedback.service';
import toast from 'react-hot-toast';

export const useFeedbacks = (filters) =>
  useQuery({
    queryKey: ['feedbacks', filters],
    queryFn: () => feedbackService.list(filters),
  });

export const useFeedback = (id) =>
  useQuery({
    queryKey: ['feedback', id],
    queryFn: () => feedbackService.getById(id),
    enabled: !!id,
  });

export const useSubmitFeedback = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (feedbackData) => feedbackService.submit(feedbackData),
    onSuccess: () => {
      queryClient.invalidateQueries(['feedbacks']);
      toast.success('Thank you for your feedback!');
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || 'Failed to submit feedback');
    },
  });
};

export const useUpdateFeedback = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, data }) => feedbackService.update(id, data),
    onSuccess: () => {
      queryClient.invalidateQueries(['feedbacks']);
      toast.success('Feedback updated');
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || 'Failed to update feedback');
    },
  });
};

export const useDeleteFeedback = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id) => feedbackService.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries(['feedbacks']);
      toast.success('Feedback deleted');
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || 'Failed to delete feedback');
    },
  });
};
