import api from '../lib/axios';

/**
 * Agent Service - Handles AI agent integrations and workflow execution
 * Integrates with n8n workflows and custom business logic agents
 */
export const agentService = {
  /**
   * Execute medicine extraction agent
   * Extracts medicines from text, voice, or prescription
   */
  extractMedicines: (input, format = 'text') =>
    api.post('/agents/medicine-extraction', {
      input,
      format, // 'text', 'voice', 'prescription'
    }).then((res) => res.data),

  /**
   * Execute safety check agent
   * Checks for drug interactions, side effects, contraindications
   */
  performSafetyCheck: (medicines, patientInfo = {}) =>
    api.post('/agents/safety-check', {
      medicines,
      patientInfo,
    }).then((res) => res.data),

  /**
   * Execute refill prediction agent
   * Predicts when user should refill medicines based on usage
   */
  predictRefills: (orderHistory, medicineUsage = []) =>
    api.post('/agents/refill-prediction', {
      orderHistory,
      medicineUsage,
    }).then((res) => res.data),

  /**
   * Execute payment processing agent
   * Processes payment and generates invoice
   */
  processPayment: (orderData) =>
    api.post('/agents/payment-processing', orderData).then((res) => res.data),

  /**
   * Execute notification agent
   * Sends email, SMS, WhatsApp notifications
   */
  sendNotification: (type, recipientData) =>
    api.post(`/agents/notifications/${type}`, recipientData).then((res) => res.data),

  /**
   * Execute chat agent
   * AI-powered chat for medicine recommendations and queries
   */
  executeChat: (message, context = {}) =>
    api.post('/agents/chat', {
      message,
      context,
    }).then((res) => res.data),

  /**
   * Get agent status and metadata
   */
  getAgentStatus: (agentName) =>
    api.get(`/agents/${agentName}/status`).then((res) => res.data),

  /**
   * List all available agents
   */
  listAgents: () =>
    api.get('/agents').then((res) => res.data),

  /**
   * Get agent workflow details
   */
  getAgentWorkflow: (agentName) =>
    api.get(`/agents/${agentName}/workflow`).then((res) => res.data),

  /**
   * Execute custom workflow by name
   */
  executeWorkflow: (workflowName, payload) =>
    api.post(`/agents/workflows/${workflowName}`, payload).then((res) => res.data),

  /**
   * Get agent execution logs
   */
  getExecutionLogs: (agentName, limit = 10) =>
    api.get(`/agents/${agentName}/logs`, { params: { limit } }).then((res) => res.data),
};

/**
 * Predefined agent workflows available in the system
 */
export const availableAgents = {
  MEDICINE_EXTRACTION: 'medicine-extraction',
  SAFETY_CHECK: 'safety-check',
  REFILL_PREDICTION: 'refill-prediction',
  PAYMENT_PROCESSING: 'payment-processing',
  NOTIFICATIONS: 'notifications',
  CHAT: 'chat',
  ORDER_FULFILLMENT: 'order-fulfillment',
  INVENTORY_MANAGEMENT: 'inventory-management',
};
