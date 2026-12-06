const crypto = require('crypto');
const { Langfuse } = require('langfuse');

class LangfuseService {
  constructor() {
    this.enabled = false;
    this.client = null;
    this.baseUrl = process.env.LANGFUSE_BASE_URL || 'https://us.cloud.langfuse.com';

    if (process.env.LANGFUSE_PUBLIC_KEY && process.env.LANGFUSE_SECRET_KEY) {
      try {
        this.client = new Langfuse({
          publicKey: process.env.LANGFUSE_PUBLIC_KEY,
          secretKey: process.env.LANGFUSE_SECRET_KEY,
          baseUrl: this.baseUrl,
        });
        this.enabled = true;
        console.log('[Langfuse] Client initialized');
      } catch (error) {
        console.error('[Langfuse] Failed to initialize:', error.message);
      }
    } else {
      console.warn('[Langfuse] Credentials not configured. Tracing is disabled.');
    }
  }

  buildTraceId(sessionId, agentName, action) {
    const seed = `${sessionId || 'no-session'}:${agentName || 'unknown'}:${action || 'action'}:${Date.now()}:${Math.random()}`;
    return crypto.createHash('sha256').update(seed).digest('hex').slice(0, 32);
  }

  sanitizePayload(payload) {
    if (payload === undefined) return null;
    if (payload === null) return null;

    try {
      if (typeof payload === 'string') {
        return payload.length > 20000 ? `${payload.slice(0, 20000)}...[truncated]` : payload;
      }

      const serialized = JSON.stringify(payload);
      if (serialized.length > 20000) {
        return {
          truncated: true,
          preview: `${serialized.slice(0, 20000)}...[truncated]`,
        };
      }

      return payload;
    } catch (error) {
      return { unserializable: true, message: error.message };
    }
  }

  toLangfuseTrace(trace) {
    const metadata = trace.metadata || {};
    const standardized = metadata.standardized || {};

    return {
      id: trace.id,
      sessionId: trace.sessionId,
      userId: trace.userId,
      agentName: standardized.agentName || metadata.agentName || trace.name || 'unknown',
      action: standardized.action || metadata.action || 'unknown',
      agentsCount: standardized.agentsCount || 1,
      decision: standardized.decision || metadata.decision || 'completed',
      duration: standardized.durationMs || Math.round((trace.latency || 0) * 1000),
      createdAt: trace.timestamp,
      metadata,
      langfuseUrl: trace.htmlPath ? `${this.baseUrl}${trace.htmlPath}` : `${this.baseUrl}/traces/${trace.id}`,
    };
  }

  parseDateInput(value) {
    if (!value) return null;
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return null;
    return date.toISOString();
  }

  logTrace(sessionId, agentName, action, input, output, reasoning = null, options = {}) {
    try {
      if (!this.enabled || !this.client) {
        return { success: false, message: 'Langfuse not enabled' };
      }

      const traceId = this.buildTraceId(sessionId, agentName, action);
      const startedAt = options.startTime ? new Date(options.startTime) : new Date();
      const endedAt = options.endTime ? new Date(options.endTime) : new Date();
      const durationMs = typeof options.duration === 'number'
        ? options.duration
        : Math.max(0, endedAt.getTime() - startedAt.getTime());

      const trace = this.client.trace({
        id: traceId,
        name: `agent.${agentName}.${action}`,
        sessionId: sessionId || undefined,
        userId: options.userId || undefined,
        input: this.sanitizePayload(input),
        output: this.sanitizePayload(output),
        metadata: {
          source: 'dr-engineer-backend',
          standardized: {
            schemaVersion: '1.0.0',
            traceType: 'agent_action',
            agentName,
            action,
            decision: options.decision || (options.success === false ? 'failed' : 'completed'),
            durationMs,
            success: options.success !== false,
            agentsCount: 1,
          },
          error: options.error || null,
          reasoning: reasoning || null,
          confidence: options.confidence || null,
          model: options.model || null,
          tags: options.tags || [],
          custom: options.metadata || null,
        },
        tags: ['agent', agentName, action, options.success === false ? 'failed' : 'success'],
      });

      const span = trace.span({
        name: `${agentName}.${action}.execution`,
        startTime: startedAt,
        input: this.sanitizePayload(input),
        metadata: {
          phase: 'execution',
          action,
          agentName,
        },
      });

      span.end({
        endTime: endedAt,
        output: this.sanitizePayload(output),
        metadata: {
          reasoning: reasoning || null,
          success: options.success !== false,
        },
      });

      return {
        success: true,
        traceId,
        traceUrl: `${this.baseUrl}/traces/${traceId}`,
      };
    } catch (error) {
      console.error('[Langfuse] Error logging trace:', error.message);
      return { success: false, error: error.message };
    }
  }

  logGeneration(traceId, prompt, completion, model, tokens = {}, options = {}) {
    try {
      if (!this.enabled || !this.client) {
        return { success: false, message: 'Langfuse not enabled' };
      }

      this.client.generation({
        traceId,
        name: options.name || `llm.${model || 'unknown'}`,
        model: model || undefined,
        input: this.sanitizePayload(prompt),
        output: this.sanitizePayload(completion),
        metadata: {
          source: 'dr-engineer-backend',
          standardized: {
            schemaVersion: '1.0.0',
            observationType: 'generation',
            model: model || 'unknown',
          },
          provider: options.provider || null,
          temperature: options.temperature ?? null,
          maxTokens: options.maxTokens ?? null,
        },
        usageDetails: {
          input: Number(tokens.prompt || tokens.promptTokens || 0),
          output: Number(tokens.completion || tokens.completionTokens || 0),
          total: Number(tokens.total || tokens.totalTokens || 0),
        },
      });

      return { success: true };
    } catch (error) {
      console.error('[Langfuse] Error logging generation:', error.message);
      return { success: false, error: error.message };
    }
  }

  async getTraces(filters = {}) {
    try {
      if (!this.enabled || !this.client) {
        return { success: false, message: 'Langfuse not enabled', traces: [] };
      }

      const query = {
        page: Number(filters.page) || 1,
        limit: Number(filters.limit) || 50,
        orderBy: 'timestamp.desc',
      };

      if (filters.sessionId) query.sessionId = filters.sessionId;
      if (filters.userId) query.userId = filters.userId;
      if (filters.agentName) query.name = `agent.${filters.agentName}`;

      const fromTimestamp = this.parseDateInput(filters.startDate);
      const toTimestamp = this.parseDateInput(filters.endDate);

      if (fromTimestamp) query.fromTimestamp = fromTimestamp;
      if (toTimestamp) query.toTimestamp = toTimestamp;

      const response = await this.client.api.traceList(query);
      const traces = (response?.data || []).map((trace) => this.toLangfuseTrace(trace));

      return {
        success: true,
        traces,
        pagination: response?.meta || null,
      };
    } catch (error) {
      console.error('[Langfuse] Error getting traces:', error.message);
      return { success: false, error: error.message, traces: [] };
    }
  }

  async getSessionTraces(sessionId) {
    return this.getTraces({ sessionId, limit: 200 });
  }

  async flush() {
    try {
      if (!this.enabled || !this.client) {
        return { success: true };
      }

      if (typeof this.client.flushAsync === 'function') {
        await this.client.flushAsync();
      } else if (typeof this.client.flush === 'function') {
        await Promise.resolve(this.client.flush());
      }

      return { success: true };
    } catch (error) {
      console.error('[Langfuse] Error flushing queue:', error.message);
      return { success: false, error: error.message };
    }
  }
}

module.exports = new LangfuseService();
