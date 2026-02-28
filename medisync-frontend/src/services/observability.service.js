import axios from '../lib/axios';

export const observabilityService = {
  // Get traces
  getTraces: (params) => axios.get('/observability/traces', { params }),

  // Get single trace details
  getTrace: (id) => axios.get(`/observability/traces/${id}`),

  // Get agent stats
  getAgentStats: () => axios.get('/observability/stats'),
};
