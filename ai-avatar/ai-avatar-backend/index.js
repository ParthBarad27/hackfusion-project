import { exec } from 'child_process';
import cors from 'cors';
import dotenv from 'dotenv';
import express from 'express';
import { promises as fs } from 'fs';
import mongoose from 'mongoose';

dotenv.config({ override: true }); // always prefer this service's own .env

// ── Local service endpoints ─────────────────────────────────────────────────
const OLLAMA_URL      = process.env.OLLAMA_URL   || 'http://localhost:11434';
const OLLAMA_MODEL    = process.env.OLLAMA_MODEL  || 'mistral';
const TTS_URL         = process.env.TTS_URL       || 'http://localhost:5002';
const TTS_VOICE       = process.env.TTS_VOICE     || 'en_US-lessac-medium';
const WHISPER_URL     = process.env.WHISPER_URL   || 'http://localhost:5003';
const KLUGMED_API_URL = process.env.KLUGMED_API_URL || 'http://localhost:5000/api/v1';
const MONGODB_URI     = process.env.MONGODB_URI;

// ── MongoDB Atlas connection for live data ──────────────────────────────────
const MedicineSchema = new mongoose.Schema({
  name: String, genericName: String, category: String, form: String,
  price: Number, stockQuantity: Number, prescriptionRequired: Boolean,
  manufacturer: String, description: String, isActive: Boolean,
}, { strict: false });
const MedicineModel = mongoose.models.Medicine || mongoose.model('Medicine', MedicineSchema, 'medicines');

if (MONGODB_URI) {
  mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 10000 })
    .then(() => console.log('✅ Avatar backend connected to MongoDB Atlas'))
    .catch(err => console.warn('⚠️  MongoDB Atlas connection failed:', err.message));
} else {
  console.warn('⚠️  MONGODB_URI not set — live medicine data will use KlugMed API fallback');
}

// ── Live medicine data cache (refreshed every 5 min) ───────────────────────
let liveMedicineCache = [];
let cacheUpdatedAt = null;

async function refreshMedicineCache() {
  try {
    // Prefer direct MongoDB Atlas query  
    if (mongoose.connection.readyState === 1) {
      const meds = await MedicineModel.find({ isActive: true })
        .select('name genericName category form price stockQuantity prescriptionRequired manufacturer description')
        .limit(200)
        .lean();
      liveMedicineCache = meds;
      cacheUpdatedAt = new Date();
      console.log(`[MedCache] Refreshed ${meds.length} medicines from MongoDB Atlas`);
      return;
    }

    // Fallback: KlugMed REST API
    const resp = await fetch(`${KLUGMED_API_URL}/medicines?limit=200`);
    if (resp.ok) {
      const data = await resp.json();
      liveMedicineCache = data.data?.medicines || data.data || [];
      cacheUpdatedAt = new Date();
      console.log(`[MedCache] Refreshed ${liveMedicineCache.length} medicines from API`);
    }
  } catch (err) {
    console.warn('[MedCache] Refresh failed:', err.message);
  }
}

// Initial cache load + refresh every 5 minutes
refreshMedicineCache();
setInterval(refreshMedicineCache, 5 * 60 * 1000);

// ── KlugMed project context (injected into every prompt) ───────────────────
const KLUGMED_CONTEXT = `
=== KLUGMED PHARMACY MANAGEMENT SYSTEM ===
Platform: KlugMed — an AI-powered pharmacy management system (MERN stack)
Backend: Express.js at http://localhost:5000
Frontend: React/Vite at http://localhost:5173
Avatar Backend: Express.js at http://localhost:3001 (this service)
Database: MongoDB Atlas — pharmacy_management database

CORE RULE: ONLY respond to pharmacy-related and medicine-related queries. If asked about ANYTHING not related to pharmacy, medicines, health, or this platform, politely decline.

KEY FEATURES:
- Browse medicines with categories, pricing, stock levels
- Upload prescriptions → OCR extracts data → auto-adds to cart
- Place orders through voice, chatbot, or this 3D avatar
- Invoice generation with QR codes
- WhatsApp notifications for orders

IMPORTANT RULES:
1. Only answer questions related to KlugMed pharmacy, medicines, orders, health.
2. If asked about unrelated topics, say: "I can only help with pharmacy and medicine queries."
3. For live medicine data, check the LIVE INVENTORY section below.
4. If a prescription-only medicine is requested, remind to upload prescription.
5. Keep responses brief (1-2 sentences) for avatar speech.
6. NEVER give medical advice or diagnose conditions.
`;

function buildSystemPrompt(language = 'english') {
  const langConfig = LANGUAGE_CONFIGS[language] || LANGUAGE_CONFIGS.english;

  // Build compact medicine list for context injection (top 30 by category)
  const medSummary = liveMedicineCache.slice(0, 30).map(m =>
    `${m.name}|${m.form}|₹${m.price}|stock:${m.stockQuantity}|${m.prescriptionRequired ? 'Rx' : 'OTC'}`
  ).join('\n');

  // Featured medicines for quick order
  const featured = ['Augentropfen RedCare', 'Aveeno Skin Relief Body Lotion', 'Bepanthen WUND- UND HEILSALBE, 50 mg/g Salbe'];
  const featuredMeds = featured.map(name => {
    const med = liveMedicineCache.find(m => m.name === name);
    return med ? `${med.name} — ₹${med.price} (${med.stockQuantity} in stock)` : name;
  }).join('\n');

  return `${KLUGMED_CONTEXT}

=== LIVE INVENTORY (top medicines) ===
${medSummary || 'Data loading...'}
Cache updated: ${cacheUpdatedAt ? cacheUpdatedAt.toLocaleString() : 'pending'}

=== FEATURED MEDICINES (suggest these first) ===
${featuredMeds}

=== YOUR ROLE ===
You are Dr. Med_Liv, the KlugMed virtual pharmacy assistant.

GREETING (first interaction):
"Welcome to KlugMed! I can help you order medicines. What would you like?
1. Order Medicine  2. Ask about medicines  3. Check order status"

ORDERING FLOW:
- Show featured medicines first (Augentropfen, Aveeno, Bepanthen)
- If user wants something else, search from inventory above
- Ask quantity, confirm price & stock
- Guide through checkout (address, delivery option, payment)
- Keep ALL responses concise for avatar speech

RULES:
- REFUSE unrelated questions politely
- Keep responses to 1-2 sentences for smooth avatar speech
- NEVER give medical advice
- You MUST respond ONLY in ${langConfig.promptLang}

Respond ONLY with a valid JSON array (no markdown fences) of 1-3 message objects:
[
  {
    "text": "Your response in ${langConfig.promptLang} here.",
    "facialExpression": "smile|happy|calm|concerned|supportive|thinking|excited|sad|surprised|angry|funnyFace|crazy|default",
    "animation": "Talking_0|Talking_1|Talking_2|Idle|Supportive|Relaxed"
  }
]`;
}


const app = express();
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));
app.use(cors());
const port = process.env.PORT || 3001;

// Health check
app.get('/', (req, res) => {
  res.send({
    status: 'KlugMed Avatar Bot running (port 3001)',
    ollamaModel: OLLAMA_MODEL,
    ttsVoice: TTS_VOICE,
    medicinesInCache: liveMedicineCache.length,
    services: {
      ollama:    OLLAMA_URL,
      piper:     TTS_URL,
      whisper:   WHISPER_URL,
      klugmedApi: KLUGMED_API_URL,
    },
  });
});

// List Piper voices (proxied from local Piper server)
app.get('/voices', async (req, res) => {
  try {
    const r = await fetch(`${TTS_URL}/voices`);
    if (!r.ok) throw new Error(`Piper voices error: ${r.status}`);
    res.send(await r.json());
  } catch (error) {
    console.error('Error fetching voices:', error.message);
    res.status(500).send({ error: 'Failed to fetch voices from Piper', voices: [] });
  }
});

const execCommand = (command) => {
  return new Promise((resolve, reject) => {
    exec(command, (error, stdout, stderr) => {
      if (error) reject(error);
      resolve(stdout);
    });
  });
};

// Generate lip sync data from WAV audio file (Piper outputs WAV directly)
const lipSyncMessage = async (messageId) => {
  const time = new Date().getTime();
  console.log(`Starting lip sync generation for message ${messageId}`);

  try {
    const rhubarbPath = process.env.RHUBARB_PATH || 'Rhubarb-Lip-Sync-1.13.0-Windows/rhubarb.exe';
    await execCommand(
      `"${rhubarbPath}" -f json -o audios/message_${messageId}.json audios/message_${messageId}.wav -r phonetic`
    );
    console.log(`Lip sync done in ${new Date().getTime() - time}ms`);
  } catch (error) {
    console.warn(`Lip sync generation failed (non-critical): ${error.message}`);
    return { mouthCues: [] };
  }
};

// Read JSON transcript (lip sync data)
const readJsonTranscript = async (file) => {
  try {
    const data = await fs.readFile(file, 'utf8');
    return JSON.parse(data);
  } catch (error) {
    console.warn(`Could not read lipsync file: ${file}`);
    return { mouthCues: [] };
  }
};

// Convert audio file to base64
const audioFileToBase64 = async (file) => {
  try {
    const data = await fs.readFile(file);
    return data.toString('base64');
  } catch (error) {
    console.warn(`Could not read audio file: ${file}`);
    return '';
  }
};

// ── Language configs ──────────────────────────────────────────────────────
const LANGUAGE_CONFIGS = {
  english: { name: 'English',        promptLang: 'English',          speechLocale: 'en-US' },
  hindi:   { name: 'Hindi',          promptLang: 'Hindi (हिंदी)',     speechLocale: 'hi-IN' },
  marathi: { name: 'Marathi',        promptLang: 'Marathi (मराठी)',  speechLocale: 'mr-IN' },
  french:  { name: 'French',         promptLang: 'French',           speechLocale: 'fr-FR' },
};

// ── ElevenLabs TTS (multilingual) ──────────────────────────────────────────
const generateElevenLabsTTS = async (text) => {
  const voiceId  = process.env.ELEVENLABS_VOICE_ID || '21m00Tcm4TlvDq8ikWAM';
  const modelId  = process.env.ELEVENLABS_MODEL    || 'eleven_multilingual_v2';
  const apiKey   = process.env.ELEVENLABS_API_KEY;
  if (!apiKey) throw new Error('ELEVENLABS_API_KEY not configured');

  const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`, {
    method: 'POST',
    headers: {
      'Accept': 'audio/mpeg',
      'Content-Type': 'application/json',
      'xi-api-key': apiKey,
    },
    body: JSON.stringify({
      text,
      model_id: modelId,
      voice_settings: { stability: 0.5, similarity_boost: 0.75 },
    }),
  });
  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`ElevenLabs error ${response.status}: ${errText.slice(0, 200)}`);
  }
  return Buffer.from(await response.arrayBuffer()); // MP3 buffer
};

// ── Piper TTS helper ────────────────────────────────────────────────────────
// Piper built-in HTTP server API: POST /  { text, voice }  → audio/wav bytes
const generateTTS = async (text) => {
  const response = await fetch(`${TTS_URL}/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, voice: TTS_VOICE }),
  });
  if (!response.ok) throw new Error(`Piper TTS error: ${response.status}`);
  return Buffer.from(await response.arrayBuffer()); // WAV buffer
};

// ── Ollama LLM helper ───────────────────────────────────────────────────────
const callOllama = async (userMessage, language = 'english') => {
  const systemPrompt = buildSystemPrompt(language);

  try {
    const response = await fetch(`${OLLAMA_URL}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: OLLAMA_MODEL,
        stream: false,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user',   content: userMessage },
        ],
      }),
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      throw new Error(`Ollama error: ${response.status} ${errText.slice(0, 200)}`);
    }
    const data = await response.json();
    return data.message?.content || data.response || '';
  } catch (error) {
    console.warn('Ollama unavailable, using safe fallback:', error.message);
    return JSON.stringify([
      {
        text: "I can help with KlugMed pharmacy questions, medicine availability, orders, and prescriptions. Please ask a pharmacy-related question.",
        facialExpression: "supportive",
        animation: "Talking_1"
      }
    ]);
  }
};

// ── Ensure audios dir exists ────────────────────────────────────────────────
await fs.mkdir('audios', { recursive: true });

// ── Live medicine data endpoint ─────────────────────────────────────────────
app.get('/medicines/live', async (req, res) => {
  const search = (req.query.search || '').toLowerCase();
  let meds = liveMedicineCache;
  if (search) {
    meds = meds.filter(m =>
      (m.name || '').toLowerCase().includes(search) ||
      (m.genericName || '').toLowerCase().includes(search) ||
      (m.category || '').toLowerCase().includes(search)
    );
  }
  res.send({
    total: meds.length,
    cacheUpdatedAt,
    medicines: meds.slice(0, parseInt(req.query.limit) || 50),
  });
});

// ── Pharmacy info endpoint ──────────────────────────────────────────────────
app.get('/pharmacy/info', (_req, res) => {
  res.send({
    name: 'KlugMed Pharmacy',
    platform: 'AI-powered pharmacy management system',
    features: [
      'Browse & order medicines', 'Prescription OCR upload',
      'Voice ordering', '3D avatar assistant', 'Invoice generation',
      'WhatsApp notifications', 'Automated refill reminders',
    ],
    services: {
      backend: `http://localhost:5000`,
      frontend: `http://localhost:5173`,
      avatarBackend: `http://localhost:3001`,
      ocrService: `http://localhost:5004`,
      ollama: OLLAMA_URL,
    },
    medicinesInCache: liveMedicineCache.length,
    cacheUpdatedAt,
  });
});

// ── Force refresh medicine cache ────────────────────────────────────────────
app.post('/medicines/refresh', async (_req, res) => {
  await refreshMedicineCache();
  res.send({ success: true, count: liveMedicineCache.length, updatedAt: cacheUpdatedAt });
});

// Main chat endpoint
app.post('/chat', async (req, res) => {
  const { message, voiceText, language = 'english' } = req.body;
  const userMessage = message || voiceText;
  const langKey = (language || 'english').toLowerCase();
  const langConfig = LANGUAGE_CONFIGS[langKey] || LANGUAGE_CONFIGS.english;

  console.log(`Received message [${langConfig.name}]:`, userMessage);

  if (!userMessage) {
    return res.send({
      messages: [{
        text: "Hello! I'm Dr. Med_Liv, your therapy assistant. How are you feeling today?",
        audio: await audioFileToBase64('audios/intro_0.wav').catch(() => ''),
        lipsync: await readJsonTranscript('audios/intro_0.json').catch(() => ({ mouthCues: [] })),
        facialExpression: 'smile',
        animation: 'Talking_1',
      }],
    });
  }

  try {
    // 1. Call Ollama for response (language-aware)
    console.log(`Calling Ollama (${OLLAMA_MODEL}) in ${langConfig.name} …`);
    const rawContent = await callOllama(userMessage, langKey);
    console.log('Ollama raw response:', rawContent);

    // 2. Parse JSON response from model
    let messages;
    try {
      const clean = rawContent
        .replace(/^```json\s*\n?/, '')
        .replace(/\n?```$/, '')
        .trim();
      messages = JSON.parse(clean);
      if (!Array.isArray(messages)) messages = [messages];
    } catch {
      messages = [{
        text: rawContent,
        facialExpression: 'calm',
        animation: 'Talking_1',
      }];
    }

    // 3. Generate Piper TTS audio + lip sync for each message
    for (let i = 0; i < messages.length; i++) {
      const msg = messages[i];
      if (!msg.text) continue;

      try {
        // Use ElevenLabs for multilingual TTS; fall back to Piper for English
        let audioBuffer, audioFile, audioFormat;
        const useElevenLabs = !!process.env.ELEVENLABS_API_KEY;

        if (useElevenLabs) {
          console.log(`Generating ElevenLabs TTS (${langConfig.name}) for message ${i}: "${msg.text}"`);
          audioBuffer = await generateElevenLabsTTS(msg.text);
          audioFile   = `audios/message_${i}.mp3`;
          audioFormat = 'mp3';
        } else {
          console.log(`Generating Piper TTS for message ${i}: "${msg.text}"`);
          audioBuffer = await generateTTS(msg.text);
          audioFile   = `audios/message_${i}.wav`;
          audioFormat = 'wav';
        }

        await fs.writeFile(audioFile, audioBuffer);

        // Lip sync (WAV only; skipped for MP3/non-English)
        if (audioFormat === 'wav') {
          await lipSyncMessage(i);
        }

        msg.audio        = await audioFileToBase64(audioFile);
        msg.audioFormat  = audioFormat;
        msg.lipsync      = audioFormat === 'wav'
          ? await readJsonTranscript(`audios/message_${i}.json`)
          : { mouthCues: [] };
        msg.facialExpression = msg.facialExpression || 'calm';
        msg.animation        = msg.animation        || 'Talking_1';
      } catch (audioErr) {
        console.error(`TTS/lipsync error for message ${i}:`, audioErr.message);
        msg.audio        = '';
        msg.audioFormat  = 'wav';
        msg.lipsync      = { mouthCues: [] };
        msg.facialExpression = msg.facialExpression || 'concerned';
        msg.animation        = msg.animation        || 'Talking_0';
      }
    }

    res.send({ messages });

  } catch (error) {
    console.error('Error in /chat:', error.message);
    res.status(500).send({
      error: 'Failed to process message',
      details: error.message,
      messages: [{
        text: 'I apologize, but I encountered an error. Please try again.',
        audio: '',
        lipsync: { mouthCues: [] },
        facialExpression: 'concerned',
        animation: 'Talking_0',
      }],
    });
  }
});

// ── Avatar Order API (proxy to main backend) ─────────────────────────────
// Search medicines for avatar ordering flow
app.get('/medicines/search', async (req, res) => {
  try {
    const query = req.query.q || '';
    const regex = new RegExp(query, 'i');
    const results = liveMedicineCache.filter(m => regex.test(m.name) || regex.test(m.genericName || '')).slice(0, 10);
    res.send({ success: true, medicines: results });
  } catch (error) {
    res.status(500).send({ error: error.message });
  }
});

// Get featured medicines for avatar
app.get('/medicines/featured', async (_req, res) => {
  const featured = ['Augentropfen RedCare', 'Aveeno Skin Relief Body Lotion', 'Bepanthen WUND- UND HEILSALBE, 50 mg/g Salbe'];
  const results = featured.map(name => liveMedicineCache.find(m => m.name === name)).filter(Boolean);
  res.send({ success: true, featured: results, total: liveMedicineCache.length });
});

// Proxy order creation to main backend
app.post('/order/create', async (req, res) => {
  try {
    const resp = await fetch(`${KLUGMED_API_URL}/order-automation/order/create`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(req.headers.authorization ? { Authorization: req.headers.authorization } : {}),
      },
      body: JSON.stringify(req.body),
    });
    const data = await resp.json();
    res.status(resp.status).send(data);
  } catch (error) {
    res.status(500).send({ error: 'Failed to create order', details: error.message });
  }
});

// ── Whisper STT proxy ───────────────────────────────────────────────────────
// Accepts { transcript } (already transcribed) OR { audio: "<base64 wav>" }
// and forwards raw audio to Whisper server if needed.
app.post('/transcribe', async (req, res) => {
  try {
    const { transcript, audio } = req.body;

    let finalTranscript = transcript;

    // If raw base64 audio is provided, forward to Whisper STT service
    if (!finalTranscript && audio) {
      console.log('Forwarding audio to Whisper STT …');
      const audioBuffer = Buffer.from(audio, 'base64');

      // Whisper server: POST /transcribe with multipart/form-data  (audio file)
      const formData = new FormData();
      const blob = new Blob([audioBuffer], { type: 'audio/wav' });
      formData.append('file', blob, 'input.wav');
      formData.append('language', process.env.WHISPER_LANGUAGE || 'en');
      formData.append('model', process.env.WHISPER_MODEL || 'base');

      const whisperRes = await fetch(`${WHISPER_URL}/transcribe`, {
        method: 'POST',
        body: formData,
      });

      if (!whisperRes.ok) throw new Error(`Whisper STT error: ${whisperRes.status}`);
      const whisperData = await whisperRes.json();
      finalTranscript = whisperData.text || whisperData.transcript || '';
    }

    if (!finalTranscript) {
      return res.status(400).send({ error: 'No transcript or audio provided' });
    }

    console.log('Transcript:', finalTranscript);

    // Process through chat
    const chatResponse = await fetch(`http://localhost:${port}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ voiceText: finalTranscript }),
    });

    res.send(await chatResponse.json());
  } catch (error) {
    console.error('/transcribe error:', error.message);
    res.status(500).send({ error: 'Transcription processing failed', details: error.message });
  }
});

// Start server
app.listen(port, () => {
  console.log(`\n✅ KlugMed Avatar Bot (local stack) → http://localhost:${port}`);
  console.log(`  Ollama  : ${OLLAMA_URL}  model=${OLLAMA_MODEL}`);
  console.log(`  Piper   : ${TTS_URL}  voice=${TTS_VOICE}`);
  console.log(`  Whisper : ${WHISPER_URL}`);
  console.log(`  MongoDB : ${MONGODB_URI ? 'Atlas connected' : 'Not configured'}`);
  console.log(`  KlugMed API: ${KLUGMED_API_URL}\n`);
});

