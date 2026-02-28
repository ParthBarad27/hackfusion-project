/**
 * ollamaTTSService.js
 * 
 * Full local AI voice pipeline for MediSync:
 *   Audio → Whisper (STT) → Ollama (LLM) → Piper (TTS) → Audio
 * 
 * Services required (all local, no cloud APIs):
 *   Whisper : http://localhost:9000   (python automation/whisper_server.py)
 *   Ollama  : http://localhost:11434  (ollama serve)
 *   Piper   : http://localhost:5500   (python automation/piper_server.py)
 */

const axios = require('axios');
const FormData = require('form-data');

const OLLAMA_URL   = process.env.OLLAMA_URL   || 'http://localhost:11434';
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || 'mistral';
const TTS_URL      = process.env.TTS_URL      || 'http://localhost:5002';
const TTS_VOICE    = process.env.TTS_VOICE    || 'en_US-lessac-medium';
const WHISPER_URL  = process.env.WHISPER_URL  || 'http://localhost:5003';

// ── Step 1: Speech → Text via local Whisper ───────────────────────────────────
async function transcribeAudio(audioBuffer, filename = 'voice.webm') {
  const form = new FormData();
  form.append('audio', audioBuffer, {
    filename,
    contentType: _mimeFromFilename(filename)
  });

  const response = await axios.post(`${WHISPER_URL}/asr`, form, {
    headers: form.getHeaders(),
    timeout: 30000
  });

  return response.data.text;
}

// ── Step 2: Text → Response Text via local Ollama ─────────────────────────────
async function generateResponse(userText, systemPrompt, messageHistory = []) {
  const messages = [
    { role: 'system', content: systemPrompt },
    ...messageHistory.slice(-6),    // keep last 6 turns for context
    { role: 'user', content: userText }
  ];

  const response = await axios.post(
    `${OLLAMA_URL}/api/chat`,
    {
      model: OLLAMA_MODEL,
      messages,
      stream: false,
      options: {
        temperature: 0.3,
        num_predict: 400   // max tokens — keep responses short for TTS
      }
    },
    { timeout: 60000 }
  );

  return response.data.message.content;
}

// ── Step 3: Text → Audio via local Piper TTS ──────────────────────────────────
async function synthesizeSpeech(text, voice = TTS_VOICE, speed = 1.0) {
  const response = await axios.post(
    `${TTS_URL}/synthesize`,
    { text, voice, speed },
    { responseType: 'arraybuffer', timeout: 30000 }
  );

  return Buffer.from(response.data);
}

// ── Full pipeline: Audio blob → transcribe → LLM → TTS → Audio buffer ─────────
async function processVoiceMessage(audioBuffer, systemPrompt, messageHistory = [], filename = 'voice.webm') {
  const transcribedText = await transcribeAudio(audioBuffer, filename);
  const llmResponse     = await generateResponse(transcribedText, systemPrompt, messageHistory);
  const audioResponse   = await synthesizeSpeech(llmResponse);

  return {
    transcribedText,
    llmResponse,
    audioBuffer: audioResponse
  };
}

// ── Health check for all three services ───────────────────────────────────────
async function checkServicesHealth() {
  const results = { whisper: false, ollama: false, piper: false };

  try {
    await axios.get(`${WHISPER_URL}/health`, { timeout: 3000 });
    results.whisper = true;
  } catch (_) {}

  try {
    await axios.get(`${OLLAMA_URL}/api/tags`, { timeout: 3000 });
    results.ollama = true;
  } catch (_) {}

  try {
    await axios.get(`${TTS_URL}/health`, { timeout: 3000 });
    results.piper = true;
  } catch (_) {}

  return results;
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function _mimeFromFilename(filename) {
  const ext = filename.split('.').pop().toLowerCase();
  const map = {
    webm: 'audio/webm',
    wav:  'audio/wav',
    mp3:  'audio/mpeg',
    ogg:  'audio/ogg',
    m4a:  'audio/mp4',
    flac: 'audio/flac'
  };
  return map[ext] || 'audio/webm';
}

module.exports = {
  transcribeAudio,
  generateResponse,
  synthesizeSpeech,
  processVoiceMessage,
  checkServicesHealth
};
