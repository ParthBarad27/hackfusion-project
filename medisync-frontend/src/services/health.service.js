import axios from '../lib/axios';

export const healthService = {
  // System health
  getHealth: () => axios.get('/health'),

  // Agent health
  getAgentHealth: () => axios.get('/health/agents'),

  // Integrations health
  getIntegrations: () => axios.get('/health/integrations'),
};
