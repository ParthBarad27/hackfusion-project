const axios = require('axios');
const { logAgentAction } = require('../utils/agentLogger');

// ─────────────────────────────────────────────────────────────────────────────
// OllamaService — drop-in replacement for the old GroqService.
// Keeps the exact same public interface so conversationAgent, medicineExtractionAgent,
// safetyAgent, and chatController need ZERO changes.
//
// Local services required:
//   ollama serve          → http://localhost:11434
//   python piper_server   → http://localhost:5002  (TTS — handled in voiceRoutes)
//   python whisper_server → http://localhost:5003  (STT — handled in voiceRoutes)
// ─────────────────────────────────────────────────────────────────────────────

class GroqService {
  constructor() {
    // No API key needed — Ollama runs locally
    this.apiKey = null;
    this.model   = process.env.OLLAMA_MODEL || 'mistral';
    this.apiUrl  = (process.env.OLLAMA_URL || 'http://localhost:11434') + '/api/chat';
    this.maxTokens   = parseInt(process.env.GROQ_MAX_TOKENS, 10) || 4096;
    this.temperature = parseFloat(process.env.GROQ_TEMPERATURE) || 0.7;
    this.maxRetries  = 0; // Ollama never rate-limits — no retries needed
  }

  // ─── Check if Ollama is reachable ────────────────────────────────────────────
  isConfigured() {
    // Synchronous compatibility shim — we always optimistically return true.
    // Use checkAlive() for async liveness checks.
    return true;
  }

  async checkAlive() {
    try {
      await axios.get(
        (process.env.OLLAMA_URL || 'http://localhost:11434') + '/api/tags',
        { timeout: 3000 }
      );
      return true;
    } catch (_) {
      return false;
    }
  }

  // ─── Build message array with optional system prompt ─────────────────────────
  buildMessages(messages, systemPrompt) {
    if (!systemPrompt) return messages;
    return [{ role: 'system', content: systemPrompt }, ...messages];
  }

  // ─── Legacy no-op stubs (kept so any existing callers don't crash) ───────────
  isRateLimitError()   { return false; }
  extractWaitTime()    { return null; }
  sleep(ms)            { return new Promise(r => setTimeout(r, ms)); }

  // ─── Core send ────────────────────────────────────────────────────────────────
  async sendMessage(messages, systemPrompt = null, options = {}) {
    const startTime = Date.now();
    const sessionId = options.sessionId || null;
    const userId    = options.userId    || null;

    // If options.model references a Groq-specific model name, silently fall back
    // to the local mistral model (we only have one model locally).
    const requestedModel = options.model || this.model;
    const model = requestedModel.includes('llama') || requestedModel.includes('groq')
      ? this.model
      : requestedModel;

    const body = {
      model,
      messages: this.buildMessages(messages, systemPrompt),
      stream:   false,
      options: {
        temperature: options.temperature ?? this.temperature,
        num_predict: options.maxTokens   || this.maxTokens
      }
    };

    try {
      const response = await axios.post(this.apiUrl, body, {
        headers: { 'Content-Type': 'application/json' },
        timeout: options.timeout || 120000   // Ollama can be slower than cloud APIs
      });

      const content  = response.data?.message?.content || '';
      const duration = Date.now() - startTime;

      await logAgentAction({
        agentName: 'ollama_api',
        action:    'send_message',
        input:     { messages, systemPrompt },
        output:    response.data,
        sessionId,
        userId,
        duration,
        success:   true,
        metadata:  { model: response.data.model, done: response.data.done }
      });

      return {
        success:     true,
        content,
        usage:       response.data.eval_count ? { total_tokens: response.data.eval_count } : null,
        finishReason: response.data.done_reason || 'stop',
        model:       response.data.model || model
      };
    } catch (error) {
      const duration = Date.now() - startTime;

      await logAgentAction({
        agentName: 'ollama_api',
        action:    'send_message',
        input:     { messages, systemPrompt },
        output:    null,
        sessionId,
        userId,
        duration,
        success:   false,
        error:     error.message,
        metadata:  { statusCode: error.response?.status }
      });

      if (error.code === 'ECONNREFUSED' || error.code === 'ENOTFOUND') {
        throw new Error('OLLAMA_OFFLINE: Please start Ollama with "ollama serve" and ensure the mistral model is pulled.');
      }

      throw new Error(`Ollama API Error: ${error.response?.data?.error || error.message}`);
    }
  }

  async sendPrompt(prompt, systemPrompt = null, options = {}) {
    const messages = [{ role: 'user', content: prompt }];
    return this.sendMessage(messages, systemPrompt, options);
  }

  async continueConversation(conversationHistory, newMessage, systemPrompt = null, options = {}) {
    const messages = [...conversationHistory, { role: 'user', content: newMessage }];
    return this.sendMessage(messages, systemPrompt, options);
  }

  // ─── Streaming — Ollama returns NDJSON (one JSON object per line) ─────────────
  async streamMessage(messages, systemPrompt = null, options = {}, onChunk = null, onComplete = null, onError = null) {
    const body = {
      model:   options.model || this.model,
      messages: this.buildMessages(messages, systemPrompt),
      stream:  true,
      options: {
        temperature: options.temperature ?? 0.2,
        num_predict: options.maxTokens   || 500
      }
    };

    let fullText = '';

    try {
      const response = await axios.post(this.apiUrl, body, {
        headers:      { 'Content-Type': 'application/json' },
        responseType: 'stream',
        timeout:      options.timeout || 120000
      });

      return new Promise((resolve, reject) => {
        let buffer = '';

        response.data.on('data', (chunk) => {
          buffer += chunk.toString();
          const lines = buffer.split('\n');
          buffer = lines.pop(); // keep partial last line

          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed) continue;
            try {
              const json = JSON.parse(trimmed);
              const delta = json.message?.content;
              if (delta) {
                fullText += delta;
                if (onChunk) onChunk(delta);
              }
              if (json.done) {
                if (onComplete) onComplete(fullText, null);
                resolve({ success: true, content: fullText, model: body.model });
              }
            } catch (_) {
              // malformed NDJSON line — skip
            }
          }
        });

        response.data.on('end', () => {
          // Safety: fire onComplete even if 'done' line was missed
          if (onComplete && fullText) onComplete(fullText, null);
          resolve({ success: true, content: fullText, model: body.model });
        });

        response.data.on('error', (err) => {
          if (onError) onError(err);
          reject(err);
        });
      });
    } catch (error) {
      if (error.code === 'ECONNREFUSED') {
        const err = new Error('OLLAMA_OFFLINE: Please start Ollama with "ollama serve".');
        if (onError) return onError(err);
        throw err;
      }
      if (onError) return onError(error);
      throw error;
    }
  }

  // ─── extractText — identical contract to the old Groq version ─────────────────
  extractText(response) {
    if (!response || !response.success) return '';
    return response.content || '';
  }
}

module.exports = new GroqService();
