import api from '../lib/axios';
import { API_BASE } from '../lib/constants';

const unwrapData = (response) => response?.data ?? response;

const normalizeChatPayload = (response) => {
  const payload = unwrapData(response) || {};
  return payload.data || payload;
};

export const chatService = {
  startSession: () =>
    api.post('/chat/start').then((res) => normalizeChatPayload(res.data)),

  sendMessage: ({ sessionId, message }) =>
    api
      .post('/chat/message', { sessionId, message })
      .then((res) => normalizeChatPayload(res.data)),

  /**
   * Stream a message using SSE (groqApproch.md: streaming prevents burst RPM usage).
   * Calls onDelta(token) for each arriving token.
   * Calls onDone(fullText) when complete.
   * Calls onError(msg) on rate-limit or network failure.
   */
  streamMessage: ({ sessionId, message, language, onDelta, onDone, onError }) => {
    const token = window.localStorage.getItem('accessToken');
    const url = `${API_BASE}/chat/stream`;

    fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      credentials: 'include',
      body: JSON.stringify({ sessionId, message, language: language || 'en' }),
    })
      .then(async (res) => {
        if (!res.ok) {
          const body = await res.json().catch(() => ({}));
          const msg = body?.message || `HTTP ${res.status}`;
          if (onError) onError(msg);
          return;
        }
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        const pump = async () => {
          const { done, value } = await reader.read();
          if (done) return;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split('\n');
          buffer = lines.pop();
          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed || !trimmed.startsWith('data: ')) continue;
            const raw = trimmed.slice(6);
            if (raw === '[DONE]') continue;
            try {
              const evt = JSON.parse(raw);
              if (evt.type === 'delta' && evt.content) {
                if (onDelta) onDelta(evt.content);
              } else if (evt.type === 'done') {
                if (onDone) onDone(evt.fullText || '');
                return;
              } else if (evt.type === 'rate_limit') {
                if (onError) onError(evt.message);
                return;
              } else if (evt.type === 'error') {
                if (onError) onError(evt.message);
                return;
              }
            } catch (_) { /* skip malformed line */ }
          }
          return pump();
        };
        return pump();
      })
      .catch((err) => {
        if (onError) onError(err.message || 'Network error');
      });
  },

  sendVoice: (formData) =>
    api.post('/chat/voice', formData).then((res) => normalizeChatPayload(res.data)),

  sendImage: (formData) =>
    api
      .post('/chat/image', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      .then((res) => normalizeChatPayload(res.data)),

  getHistory: () => api.get('/chat/history').then((res) => normalizeChatPayload(res.data)),

  getSession: (sessionId) =>
    api.get(`/chat/session/${sessionId}`).then((res) => normalizeChatPayload(res.data)),

  endSession: (sessionId) =>
    api.post(`/chat/session/${sessionId}/end`).then((res) => normalizeChatPayload(res.data)),

  // Symptom consultation: symptoms + age + allergies → medicine suggestions
  symptomSuggest: (symptoms, age, allergies) =>
    api.post('/chat/symptom-suggest', { symptoms, age, allergies })
      .then((res) => res.data?.data || res.data),
};

