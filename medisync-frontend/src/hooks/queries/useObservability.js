import { useQuery } from '@tanstack/react-query';
import { observabilityService } from '../../services/observability.service';

export const useTraces = (filters) =>
  useQuery({
    queryKey: ['observability-traces', filters],
    queryFn: () => observabilityService.getTraces(filters),
  });

export const useTrace = (id) =>
  useQuery({
    queryKey: ['observability-trace', id],
    queryFn: () => observabilityService.getTrace(id),
    enabled: !!id,
  });

export const useAgentStats = () =>
  useQuery({
    queryKey: ['observability-stats'],
    queryFn: () => observabilityService.getAgentStats(),
  });
