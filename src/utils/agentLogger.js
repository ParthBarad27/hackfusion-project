const mongoose = require('mongoose');
const langfuseService = require('../services/langfuseService');

// Agent Log Model
const agentLogSchema = new mongoose.Schema({
  agentName: {
    type: String,
    required: true,
    index: true
  },
  action: {
    type: String,
    required: true
  },
  input: {
    type: mongoose.Schema.Types.Mixed
  },
  output: {
    type: mongoose.Schema.Types.Mixed
  },
  sessionId: {
    type: String,
    index: true
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  duration: {
    type: Number // milliseconds
  },
  success: {
    type: Boolean,
    default: true
  },
  error: {
    type: String
  },
  metadata: {
    type: mongoose.Schema.Types.Mixed
  },
  langfuseTraceUrl: {
    type: String
  }
}, {
  timestamps: true
});

// Indexes for efficient queries
agentLogSchema.index({ sessionId: 1, createdAt: -1 });
agentLogSchema.index({ agentName: 1, success: 1 });
agentLogSchema.index({ userId: 1, createdAt: -1 });

const AgentLog = mongoose.model('AgentLog', agentLogSchema);

// Prompt 72: Log Agent Action
const logAgentAction = async (agentName, action, input, output, metadata = {}) => {
  if (agentName && typeof agentName === 'object') {
    const payload = agentName;
    return logAgentAction(
      payload.agentName,
      payload.action,
      payload.input,
      payload.output,
      {
        sessionId: payload.sessionId,
        userId: payload.userId,
        startTime: payload.startTime,
        duration: payload.duration,
        reasoning: payload.reasoning,
        confidence: payload.confidence,
        model: payload.model,
        tokens: payload.tokens,
        success: payload.success,
        error: payload.error,
        metadata: payload.metadata,
      },
    );
  }
  try {
    // Use provided duration if available, otherwise calculate from startTime
    let duration = metadata.duration;
    if (!duration && metadata.startTime) {
      const endTime = Date.now();
      duration = endTime - metadata.startTime;
    }
    duration = duration || 0;

    // Create log entry in database
    const log = new AgentLog({
      agentName,
      action,
      input,
      output,
      sessionId: metadata.sessionId || null,
      userId: metadata.userId || null,
      duration,
      success: metadata.success !== undefined ? metadata.success : true,
      error: metadata.error || null,
      metadata: {
        reasoning: metadata.reasoning || null,
        confidence: metadata.confidence || null,
        model: metadata.model || null,
        tokens: metadata.tokens || null
      }
    });

    await log.save();

    // Also log to Langfuse if available
    if (metadata.sessionId) {
      const langfuseResult = langfuseService.logTrace(
        metadata.sessionId,
        agentName,
        action,
        input,
        output,
        metadata.reasoning,
        {
          userId: metadata.userId,
          duration,
          startTime: metadata.startTime,
          success: metadata.success !== undefined ? metadata.success : true,
          error: metadata.error || null,
          confidence: metadata.confidence || null,
          model: metadata.model || null,
          decision: metadata.decision || null,
          tags: metadata.tags || [],
          metadata: metadata.metadata || null,
        }
      );

      if (langfuseResult.success && langfuseResult.traceUrl) {
        log.langfuseTraceUrl = langfuseResult.traceUrl;
        await log.save();
      }
    }

    console.log(`[Agent Logger] ${agentName} - ${action} (${duration}ms)`);
    return { success: true, log };
  } catch (error) {
    console.error('Error logging agent action:', error.message);
    return { success: false, error: error.message };
  }
};

// Get agent logs with filters
const getAgentLogs = async (filters = {}) => {
  try {
    const query = {};
    
    if (filters.agentName) query.agentName = filters.agentName;
    if (filters.sessionId) query.sessionId = filters.sessionId;
    if (filters.userId) query.userId = filters.userId;
    if (filters.success !== undefined) query.success = filters.success;
    
    if (filters.startDate || filters.endDate) {
      query.createdAt = {};
      if (filters.startDate) query.createdAt.$gte = new Date(filters.startDate);
      if (filters.endDate) query.createdAt.$lte = new Date(filters.endDate);
    }

    const page = parseInt(filters.page) || 1;
    const limit = parseInt(filters.limit) || 50;
    const skip = (page - 1) * limit;

    const logs = await AgentLog.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate('userId', 'name email');

    const total = await AgentLog.countDocuments(query);

    return {
      success: true,
      logs,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      }
    };
  } catch (error) {
    console.error('Error getting agent logs:', error.message);
    return { success: false, error: error.message, logs: [] };
  }
};

// Get session logs
const getSessionLogs = async (sessionId) => {
  return await getAgentLogs({ sessionId });
};

module.exports = {
  AgentLog,
  logAgentAction,
  getAgentLogs,
  getSessionLogs
};
