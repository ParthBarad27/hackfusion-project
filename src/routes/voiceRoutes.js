/**
 * voiceRoutes.js
 * 
 * Local AI voice pipeline endpoints for MediSync.
 * Uses: Whisper STT + Ollama LLM + Piper TTS (all local, no cloud).
 * 
 * Routes:
 *   POST /api/v1/voice/process   audio file → audio response (full pipeline)
 *   POST /api/v1/voice/tts       text → audio (TTS only)
 *   POST /api/v1/voice/chat      text → text  (LLM only)
 *   POST /api/v1/voice/transcribe audio → text (STT only)
 *   GET  /api/v1/voice/health    check all three services
 */

const express  = require('express');
const router   = express.Router();
const multer   = require('multer');
const {
  processVoiceMessage,
  synthesizeSpeech,
  generateResponse,
  transcribeAudio,
  checkServicesHealth
} = require('../services/ollamaTTSService');

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 25 * 1024 * 1024 } });

const PHARMACY_SYSTEM_PROMPT = `You are Dr. MediSync, a helpful pharmacy assistant for an online pharmacy.
Help users order medicines, check drug interactions, and answer health questions.
Always respond in 2-3 short sentences maximum — responses are read aloud as voice, so be concise.
Mention medicine names and prices clearly. Always confirm before adding to cart.`;

// ── Full voice pipeline: audio in → audio out ─────────────────────────────────
router.post('/process', upload.single('audio'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No audio file provided' });
  }

  try {
    const history  = JSON.parse(req.body.history || '[]');
    const filename = req.file.originalname || 'voice.webm';

    const { transcribedText, llmResponse, audioBuffer } = await processVoiceMessage(
      req.file.buffer,
      PHARMACY_SYSTEM_PROMPT,
      history,
      filename
    );

    res.set({
      'Content-Type': 'audio/wav',
      'X-Transcribed-Text': encodeURIComponent(transcribedText),
      'X-LLM-Response':     encodeURIComponent(llmResponse)
    });
    return res.send(audioBuffer);

  } catch (err) {
    console.error('[voice/process] error:', err.message);
    return res.status(500).json({ error: err.message });
  }
});

// ── TTS only: text → audio ────────────────────────────────────────────────────
router.post('/tts', async (req, res) => {
  const { text, voice, speed } = req.body;

  if (!text) return res.status(400).json({ error: 'text is required' });

  try {
    const audioBuffer = await synthesizeSpeech(text, voice, speed);
    res.set('Content-Type', 'audio/wav');
    return res.send(audioBuffer);
  } catch (err) {
    console.error('[voice/tts] error:', err.message);
    return res.status(500).json({ error: err.message });
  }
});

// ── LLM only: text → text ─────────────────────────────────────────────────────
router.post('/chat', async (req, res) => {
  const { message, history, systemPrompt } = req.body;

  if (!message) return res.status(400).json({ error: 'message is required' });

  try {
    const response = await generateResponse(
      message,
      systemPrompt || PHARMACY_SYSTEM_PROMPT,
      history || []
    );
    return res.json({ response });
  } catch (err) {
    console.error('[voice/chat] error:', err.message);
    return res.status(500).json({ error: err.message });
  }
});

// ── STT only: audio → text ────────────────────────────────────────────────────
router.post('/transcribe', upload.single('audio'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No audio file provided' });

  try {
    const filename = req.file.originalname || 'voice.webm';
    const text = await transcribeAudio(req.file.buffer, filename);
    return res.json({ text });
  } catch (err) {
    console.error('[voice/transcribe] error:', err.message);
    return res.status(500).json({ error: err.message });
  }
});

// ── Health: check all three services ─────────────────────────────────────────
router.get('/health', async (req, res) => {
  const services = await checkServicesHealth();
  const allUp = Object.values(services).every(Boolean);

  return res.status(allUp ? 200 : 503).json({
    status: allUp ? 'ok' : 'degraded',
    services: {
      whisper_stt: services.whisper ? 'up' : 'down',
      ollama_llm:  services.ollama  ? 'up' : 'down',
      piper_tts:   services.piper   ? 'up' : 'down'
    },
    endpoints: {
      whisper: process.env.WHISPER_URL || 'http://localhost:5003',
      ollama:  process.env.OLLAMA_URL  || 'http://localhost:11434',
      piper:   process.env.TTS_URL     || 'http://localhost:5002'
    }
  });
});

module.exports = router;
