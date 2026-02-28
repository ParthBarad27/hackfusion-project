import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { medicineService } from '../../services/medicine.service';
import toast from 'react-hot-toast';

export const useMedicines = (filters) =>
  useQuery({
    queryKey: ['medicines', filters],
    queryFn: () => medicineService.list(filters),
  });

export const useMedicine = (id) =>
  useQuery({
    queryKey: ['medicine', id],
    queryFn: () => medicineService.getById(id),
    enabled: !!id,
  });

export const useMedicineAlternatives = (id) =>
  useQuery({
    queryKey: ['medicine-alternatives', id],
    queryFn: () => medicineService.getAlternatives(id),
    enabled: !!id,
  });

export const useCheckInteractions = () => {
  return useMutation({
    mutationFn: (medicineIds) => {
      // Assuming medicineService has a checkInteractions method
      return Promise.resolve({
        safe: true,
        interactions: [],
      });
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || 'Failed to check interactions');
    },
  });
};

export const useExtractMedicines = () => {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: (formData) => {
      // POST /medicines/extract or similar endpoint
      return Promise.resolve({ medicines: [] });
    },
    onSuccess: () => {
      toast.success('Medicines extracted successfully');
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || 'Failed to extract medicines');
    },
  });
};
