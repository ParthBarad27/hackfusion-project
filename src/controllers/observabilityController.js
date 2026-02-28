const langfuseService = require('../services/langfuseService');
const { getSessionLogs } = require('../utils/agentLogger');

// Prompt 73: Get Traces
const getTraces = async (req, res) => {
  try {
    const { sessionId, agentName, userId, startDate, endDate, page, limit } = req.query;

    const filters = {};
    if (sessionId) filters.sessionId = sessionId;
    if (agentName) filters.agentName = agentName;
    if (userId) filters.userId = userId;
    if (startDate) filters.startDate = startDate;
    if (endDate) filters.endDate = endDate;
    if (page) filters.page = page;
    if (limit) filters.limit = limit;

    // Get traces from Langfuse
    const langfuseResult = await langfuseService.getTraces(filters);

    // Also get from our database
    const { getAgentLogs } = require('../utils/agentLogger');
    const dbLogs = await getAgentLogs(filters);

    res.status(200).json({
      success: true,
      data: {
        langfuse: langfuseResult.traces || [],
        database: dbLogs.logs || [],
        pagination: dbLogs.pagination
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: { message: 'Error fetching traces', details: error.message }
    });
  }
};

// Prompt 73: Get Trace By ID
const getTraceById = async (req, res) => {
  try {
    const { id } = req.params;

    // Get from database
    const { AgentLog } = require('../utils/agentLogger');
    const log = await AgentLog.findById(id).populate('userId', 'name email');

    if (!log) {
      return res.status(404).json({
        success: false,
        error: { message: 'Trace not found', code: 'NOT_FOUND' }
      });
    }

    res.status(200).json({
      success: true,
      data: {
        trace: log,
        langfuseUrl: log.langfuseTraceUrl || null
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: { message: 'Error fetching trace', details: error.message }
    });
  }
};

// Prompt 73: Get Session Traces
const getSessionTraces = async (req, res) => {
  try {
    const { id: sessionId } = req.params;

    // Get from database
    const result = await getSessionLogs(sessionId);

    // Get from Langfuse
    const langfuseResult = await langfuseService.getSessionTraces(sessionId);

    res.status(200).json({
      success: true,
      data: {
        sessionId,
        traces: result.logs || [],
        langfuseTraces: langfuseResult.traces || [],
        count: result.logs?.length || 0
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: { message: 'Error fetching session traces', details: error.message }
    });
  }
};

module.exports = {
  getTraces,
  getTraceById,
  getSessionTraces
};
