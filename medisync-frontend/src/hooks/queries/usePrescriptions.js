import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { prescriptionService } from '../../services/prescription.service';
import toast from 'react-hot-toast';

export const usePrescriptions = (filters) =>
  useQuery({
    queryKey: ['prescriptions', filters],
    queryFn: () => prescriptionService.list(filters),
  });

export const usePrescription = (id) =>
  useQuery({
    queryKey: ['prescription', id],
    queryFn: () => prescriptionService.getById(id),
    enabled: !!id,
  });

export const useUploadPrescription = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (formData) => prescriptionService.upload(formData),
    onSuccess: () => {
      queryClient.invalidateQueries(['prescriptions']);
      toast.success('Prescription uploaded successfully');
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || 'Failed to upload prescription');
    },
  });
};

export const useDeletePrescription = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id) => prescriptionService.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries(['prescriptions']);
      toast.success('Prescription deleted');
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || 'Failed to delete prescription');
    },
  });
};
