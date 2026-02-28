# Ollama-Based Text-to-Audio Architecture
## Replacing ElevenLabs + Groq with a Fully Local Stack

---

## ⚠️ Critical Clarification First

**Ollama is NOT a Text-to-Speech (TTS) engine.**

Ollama is a local LLM runner — it generates *text*, not *audio*. So replacing ElevenLabs with Ollama alone is not possible directly. You need **two separate local services**:

| Current Cloud Service | What It Does | Local Replacement |
|---|---|---|
| **Groq API** | LLM text generation (chat responses) | **Ollama** (local LLM runner) |
| **ElevenLabs API** | Converts text → spoken audio | **Piper / Coqui / Kokoro TTS** (local TTS engine) |

The complete local voice pipeline becomes:

```
User speaks
    ↓
[STT] Whisper (local) — speech → text
    ↓
[LLM] Ollama — text → response text
    ↓
[TTS] Piper / Coqui / Kokoro — response text → audio
    ↓
User hears the response
```

---

## 🏗️ Full Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                        BROWSER / CLIENT                         │
│                                                                 │
│  🎤 Microphone Input                                            │
│       │                                                         │
│  MediaRecorder API (WebM/OGG audio blob)                        │
│       │  POST /api/v1/voice/transcribe                          │
└───────┼─────────────────────────────────────────────────────────┘
        │
        ▼
┌─────────────────────────────────────────────────────────────────┐
│                     NODE.JS BACKEND (Express)                   │
│                                                                 │
│  1. Receive audio blob                                          │
│       │                                                         │
│  2. Forward to Whisper Service (STT)                            │
│       │  HTTP POST → localhost:9000/asr                         │
│       │  returns: { text: "I need paracetamol" }                │
│       │                                                         │
│  3. Send transcribed text to Ollama (LLM)                       │
│       │  HTTP POST → localhost:11434/api/chat                   │
│       │  model: llama3 / mistral / phi3                         │
│       │  returns: { response: "Sure, paracetamol 500mg..." }    │
│       │                                                         │
│  4. Send Ollama response to TTS Service                         │
│       │  HTTP POST → localhost:5002/api/tts  (Coqui)            │
│       │         OR → localhost:5500/synthesize (Piper)          │
│       │  returns: audio/wav binary                              │
│       │                                                         │
│  5. Return audio buffer to browser                              │
│       │  Content-Type: audio/wav                                │
└───────┼─────────────────────────────────────────────────────────┘
        │
        ▼
┌─────────────────────────────────────────────────────────────────┐
│                        BROWSER / CLIENT                         │
│                                                                 │
│  Web Audio API plays the audio                                  │
│       │                                                         │
│  🔊 User hears the response                                     │
└─────────────────────────────────────────────────────────────────┘
```

---

## 📦 Required Local Services

### 1. Ollama (LLM Server)

**What it does:** Runs the language model locally — replaces Groq API.

**Installation:**
```bash
# Windows
winget install Ollama.Ollama
# OR download from: https://ollama.com/download

# After install, pull a model
ollama pull llama3           # General purpose (4.7 GB)
ollama pull mistral          # Faster, 4.1 GB
ollama pull phi3             # Very fast, 2.3 GB (good for low VRAM)
ollama pull llama3.2:3b      # Smallest, fastest (1.9 GB)
```

**Run:**
```bash
ollama serve
# Runs on http://localhost:11434
```

**Test:**
```bash
curl http://localhost:11434/api/chat -d '{
  "model": "llama3",
  "messages": [{"role": "user", "content": "hello"}],
  "stream": false
}'
```

---

### 2. TTS Engine Options (Pick One)

#### Option A — Piper TTS ⭐ (Recommended: Fast, Lightweight)

**What it is:** Mozilla-backed TTS, very fast, runs on CPU, produces WAV audio.

**Installation:**
```bash
pip install piper-tts

# Download a voice model (Hindi or English)
# English voice:
python -m piper --download-dir ./piper-voices en_US-lessac-medium

# Hindi voice:
python -m piper --download-dir ./piper-voices hi-inltts-medium
```

**Run as HTTP Server (custom wrapper):**
```python
# piper_server.py
from flask import Flask, request, send_file
import subprocess, io, tempfile, os

app = Flask(__name__)

@app.route('/synthesize', methods=['POST'])
def synthesize():
    text = request.json.get('text', '')
    voice = request.json.get('voice', 'en_US-lessac-medium')
    
    with tempfile.NamedTemporaryFile(suffix='.wav', delete=False) as f:
        out_path = f.name
    
    subprocess.run([
        'python', '-m', 'piper',
        '--model', f'./piper-voices/{voice}.onnx',
        '--output_file', out_path
    ], input=text.encode(), check=True)
    
    return send_file(out_path, mimetype='audio/wav')

if __name__ == '__main__':
    app.run(port=5500)
```

```bash
python piper_server.py
# Runs on http://localhost:5500
```

---

#### Option B — Coqui TTS (High Quality, Slower)

**What it is:** Deep learning TTS, many voice models, good quality.

**Installation:**
```bash
pip install TTS
```

**Run as Server:**
```bash
tts-server --model_name tts_models/en/ljspeech/tacotron2-DDC --port 5002
# Runs on http://localhost:5002
```

**API Call:**
```bash
curl "http://localhost:5002/api/tts?text=Hello+World" --output output.wav
```

---

#### Option C — Kokoro TTS (Best Quality, ONNX-based)

**What it is:** High-quality neural TTS, supports English/Hindi, runs on CPU.

**Installation:**
```bash
pip install kokoro-onnx soundfile numpy
```

**Run as Python Server:**
```python
# kokoro_server.py
from flask import Flask, request, send_file
from kokoro_onnx import Kokoro
import soundfile as sf, io, numpy as np

app = Flask(__name__)
kokoro = Kokoro("kokoro-v0_19.onnx", "voices.bin")

@app.route('/synthesize', methods=['POST'])
def synthesize():
    text = request.json.get('text', '')
    voice = request.json.get('voice', 'af')  # af=African English, am=American Male
    speed = request.json.get('speed', 1.0)
    
    samples, sample_rate = kokoro.create(text, voice=voice, speed=speed)
    
    buf = io.BytesIO()
    sf.write(buf, samples, sample_rate, format='WAV')
    buf.seek(0)
    return send_file(buf, mimetype='audio/wav')

if __name__ == '__main__':
    app.run(port=5500)
```

---

#### Option D — OpenedAI Speech (OpenAI-Compatible API Server)

**What it is:** Drops in as a local replacement for OpenAI TTS API — zero backend code change if you already use OpenAI TTS format.

```bash
git clone https://github.com/matatonic/openedai-speech
cd openedai-speech
pip install -r requirements.txt
python speech.py
# Runs on http://localhost:8000
# Endpoint: POST /v1/audio/speech  (same as OpenAI)
```

---

### 3. Whisper (STT — Speech-to-Text)

**Replaces:** Browser Web Speech API or any cloud STT.

**Option A — faster-whisper (Python, CPU-friendly):**
```bash
pip install faster-whisper flask

# faster_whisper_server.py
from flask import Flask, request, jsonify
from faster_whisper import WhisperModel
import tempfile, os

app = Flask(__name__)
model = WhisperModel("base", device="cpu", compute_type="int8")  # use "small" or "medium" for better accuracy

@app.route('/asr', methods=['POST'])
def transcribe():
    audio_file = request.files['audio']
    with tempfile.NamedTemporaryFile(suffix='.webm', delete=False) as f:
        audio_file.save(f.name)
        tmp_path = f.name
    
    segments, info = model.transcribe(tmp_path, language="en")
    text = " ".join([seg.text for seg in segments])
    os.unlink(tmp_path)
    
    return jsonify({"text": text.strip(), "language": info.language})

if __name__ == '__main__':
    app.run(port=9000)
```

**Option B — whisper.cpp (C++, extremely fast on CPU):**
```bash
git clone https://github.com/ggerganov/whisper.cpp
cd whisper.cpp
make
./models/download-ggml-model.sh base.en
./server -m models/ggml-base.en.bin --port 9000
```

---

## 🔧 Backend Integration (Node.js)

### Updated Service File

Create `src/services/ollamaTTSService.js`:

```javascript
const axios = require('axios');
const FormData = require('form-data');
const fs = require('fs');

const OLLAMA_URL = process.env.OLLAMA_URL || 'http://localhost:11434';
const TTS_URL = process.env.TTS_URL || 'http://localhost:5500';
const WHISPER_URL = process.env.WHISPER_URL || 'http://localhost:9000';
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || 'llama3';

/**
 * Step 1: Transcribe audio blob → text via local Whisper
 */
async function transcribeAudio(audioBuffer, mimeType = 'audio/webm') {
  const form = new FormData();
  form.append('audio', audioBuffer, {
    filename: 'voice.webm',
    contentType: mimeType
  });

  const response = await axios.post(`${WHISPER_URL}/asr`, form, {
    headers: form.getHeaders()
  });

  return response.data.text;
}

/**
 * Step 2: Generate LLM response via local Ollama
 */
async function generateResponse(userText, systemPrompt, messageHistory = []) {
  const messages = [
    { role: 'system', content: systemPrompt },
    ...messageHistory.slice(-6), // last 6 messages for context
    { role: 'user', content: userText }
  ];

  const response = await axios.post(`${OLLAMA_URL}/api/chat`, {
    model: OLLAMA_MODEL,
    messages,
    stream: false,
    options: {
      temperature: 0.3,
      num_predict: 400  // max tokens
    }
  });

  return response.data.message.content;
}

/**
 * Step 3: Convert text → audio via local TTS
 */
async function synthesizeSpeech(text, voice = 'en_US-lessac-medium', speed = 1.0) {
  const response = await axios.post(
    `${TTS_URL}/synthesize`,
    { text, voice, speed },
    { responseType: 'arraybuffer' }
  );

  return Buffer.from(response.data);
}

/**
 * Full pipeline: audio blob → transcribe → LLM → TTS → audio buffer
 */
async function processVoiceMessage(audioBuffer, systemPrompt, messageHistory) {
  const transcribedText = await transcribeAudio(audioBuffer);
  const llmResponse = await generateResponse(transcribedText, systemPrompt, messageHistory);
  const audioResponse = await synthesizeSpeech(llmResponse);

  return {
    transcribedText,
    llmResponse,
    audioBuffer: audioResponse
  };
}

module.exports = {
  transcribeAudio,
  generateResponse,
  synthesizeSpeech,
  processVoiceMessage
};
```

---

### Updated Route (`src/routes/voiceRoutes.js`)

```javascript
const express = require('express');
const router = express.Router();
const multer = require('multer');
const { processVoiceMessage, synthesizeSpeech, generateResponse } = require('../services/ollamaTTSService');

const upload = multer({ storage: multer.memoryStorage() });

const PHARMACY_SYSTEM_PROMPT = `You are Dr. MediSync, a helpful pharmacy assistant.
Help users order medicines, check drug interactions, and answer health questions.
Keep responses concise and clear for voice output (max 2-3 sentences).
Always mention medicine names clearly.`;

// Full voice pipeline: audio in → audio out
router.post('/voice/process', upload.single('audio'), async (req, res) => {
  try {
    const { transcribedText, llmResponse, audioBuffer } = await processVoiceMessage(
      req.file.buffer,
      PHARMACY_SYSTEM_PROMPT,
      JSON.parse(req.body.history || '[]')
    );

    res.set({
      'X-Transcribed-Text': encodeURIComponent(transcribedText),
      'X-LLM-Response': encodeURIComponent(llmResponse),
      'Content-Type': 'audio/wav'
    });
    res.send(audioBuffer);

  } catch (err) {
    console.error('Voice pipeline error:', err.message);
    res.status(500).json({ error: err.message });
  }
});

// Text-only TTS: text in → audio out
router.post('/voice/tts', async (req, res) => {
  const { text, voice } = req.body;
  const audioBuffer = await synthesizeSpeech(text, voice);
  res.set('Content-Type', 'audio/wav');
  res.send(audioBuffer);
});

// Text-only LLM: text in → text out
router.post('/voice/chat', async (req, res) => {
  const { message, history } = req.body;
  const response = await generateResponse(message, PHARMACY_SYSTEM_PROMPT, history || []);
  res.json({ response });
});

module.exports = router;
```

---

### `.env` Updates

Replace ElevenLabs/Groq keys with:

```dotenv
# ── Ollama (replaces GROQ_API_KEY) ──────────────────────────────
OLLAMA_URL=http://localhost:11434
OLLAMA_MODEL=llama3
# Options: llama3, mistral, phi3, llama3.2:3b, gemma2:2b

# ── Local TTS (replaces ELEVENLABS_API_KEY) ──────────────────────
TTS_URL=http://localhost:5500
TTS_VOICE=en_US-lessac-medium
# For Hindi: hi-inltts-medium

# ── Local Whisper (STT) ──────────────────────────────────────────
WHISPER_URL=http://localhost:9000
```

---

## 💻 Hardware Requirements

| Component | Minimum | Recommended | Notes |
|---|---|---|---|
| **RAM** | 8 GB | 16 GB | Ollama loads model into RAM/VRAM |
| **GPU (VRAM)** | None (CPU OK) | 4 GB+ VRAM | GPU makes Ollama ~10x faster |
| **CPU** | 4-core x86 | 8-core modern | For CPU-only inference |
| **Disk space** | 10 GB | 20 GB | Models take 2–8 GB each |
| **OS** | Windows 10+ / Linux / macOS | Same | Ollama supports all |

### Model Selection by Hardware

| Your Hardware | Recommended Ollama Model | Speed |
|---|---|---|
| No GPU (CPU only, 8 GB RAM) | `phi3:mini` or `llama3.2:3b` | ~3–6 tokens/sec |
| GTX 1060 / RX 580 (4 GB VRAM) | `llama3.2:3b` or `mistral:7b-q4` | ~15–25 tokens/sec |
| RTX 3060+ (8 GB VRAM) | `llama3:8b` or `mistral:7b` | ~40–80 tokens/sec |
| RTX 3090 / A100 (16+ GB VRAM) | `llama3:70b-q4` | ~30–50 tokens/sec |

### TTS Speed (per 100 words)

| TTS Engine | CPU Speed | GPU Speed | Quality |
|---|---|---|---|
| **Piper** | ~0.2 sec | ~0.1 sec | Good |
| **Kokoro** | ~1–2 sec | ~0.3 sec | Excellent |
| **Coqui TTS** | ~3–5 sec | ~0.5 sec | Very Good |
| **Bark** | ~15–30 sec | ~3 sec | Best (but slow) |
| **ElevenLabs (cloud)** | ~0.5 sec (network) | — | Excellent |

---

## 📊 ElevenLabs + Groq vs Ollama + Local TTS Comparison

| Factor | ElevenLabs + Groq (Cloud) | Ollama + Piper/Kokoro (Local) |
|---|---|---|
| **Cost** | ~$0.30/1000 chars TTS + LLM tokens | **Free after setup** |
| **Internet required** | Yes | **No** |
| **Data privacy** | Data sent to cloud | **100% local** |
| **Voice quality** | Excellent (cloned voices) | Good (Kokoro) / Very good (future models) |
| **Response latency** | 0.5–2 sec (network) | 1–5 sec (hardware dependent) |
| **Scalability** | Unlimited (pay as you go) | Limited by local hardware |
| **Setup complexity** | Low (just API key) | High (multiple services) |
| **Voice cloning** | Yes | Not yet (open source in progress) |
| **Hindi/multilingual** | Yes | Limited (Piper has some Hindi models) |
| **Streaming audio** | Yes | Yes (with server-sent events) |
| **Rate limits** | Yes (plan dependent) | **None** |

---

## 🚀 Quick Start — Run All Services

### Option A: Manual (each in separate terminal)

```bash
# Terminal 1: Ollama
ollama serve

# Terminal 2: Whisper STT
python faster_whisper_server.py

# Terminal 3: Piper TTS
python piper_server.py

# Terminal 4: Node.js backend
npm start
```

### Option B: Docker Compose (Recommended for Production)

```yaml
# docker-compose.local-ai.yml
version: '3.8'

services:
  ollama:
    image: ollama/ollama
    ports:
      - "11434:11434"
    volumes:
      - ollama_models:/root/.ollama
    environment:
      - OLLAMA_HOST=0.0.0.0

  whisper:
    image: onerahmet/openai-whisper-asr-webservice:latest
    ports:
      - "9000:9000"
    environment:
      - ASR_MODEL=base
      - ASR_ENGINE=faster_whisper

  piper-tts:
    image: rhasspy/wyoming-piper
    ports:
      - "5500:10200"
    volumes:
      - piper_voices:/data
    command: --voice en_US-lessac-medium

  backend:
    build: .
    ports:
      - "5000:5000"
    environment:
      - OLLAMA_URL=http://ollama:11434
      - WHISPER_URL=http://whisper:9000
      - TTS_URL=http://piper-tts:5500
    depends_on:
      - ollama
      - whisper
      - piper-tts

volumes:
  ollama_models:
  piper_voices:
```

```bash
docker-compose -f docker-compose.local-ai.yml up -d

# Pull the Ollama model after container starts
docker exec -it ollama ollama pull llama3
```

---

## 🔄 Migration Checklist

If migrating from ElevenLabs + Groq to local Ollama stack:

- [ ] Install Ollama and pull a model (`ollama pull llama3`)
- [ ] Install Python 3.10+ and required packages (`pip install piper-tts flask faster-whisper`)
- [ ] Download Piper voice model for target language
- [ ] Create `piper_server.py` and `faster_whisper_server.py`
- [ ] Create `src/services/ollamaTTSService.js`
- [ ] Update `.env` — add `OLLAMA_URL`, `TTS_URL`, `WHISPER_URL`
- [ ] Remove `ELEVENLABS_API_KEY` and `GROQ_API_KEY` from config
- [ ] Update `src/config/env.js` — replace ElevenLabs config with Ollama config
- [ ] Update `src/controllers/healthController.js` — update health check keys
- [ ] Update voice route to use new service
- [ ] Test full pipeline: mic → transcribe → LLM → TTS → audio playback
- [ ] Benchmark latency and tune model (use smaller model if too slow)

---

## ⚡ Streaming Audio (Advanced)

For real-time audio streaming (like ElevenLabs streaming), use:

```javascript
// Streaming Ollama response directly into TTS chunks
async function streamVoiceResponse(text, res) {
  res.setHeader('Content-Type', 'audio/wav');
  res.setHeader('Transfer-Encoding', 'chunked');

  // Stream Ollama response sentence by sentence
  const ollamaStream = await axios.post(`${OLLAMA_URL}/api/chat`, {
    model: OLLAMA_MODEL,
    messages: [{ role: 'user', content: text }],
    stream: true
  }, { responseType: 'stream' });

  let buffer = '';
  
  ollamaStream.data.on('data', async (chunk) => {
    const json = JSON.parse(chunk.toString());
    buffer += json.message?.content || '';
    
    // Synthesize when we have a complete sentence
    if (buffer.match(/[.!?]\s*$/)) {
      const audioChunk = await synthesizeSpeech(buffer);
      res.write(audioChunk);
      buffer = '';
    }
  });

  ollamaStream.data.on('end', async () => {
    if (buffer.trim()) {
      const audioChunk = await synthesizeSpeech(buffer);
      res.write(audioChunk);
    }
    res.end();
  });
}
```

---

## 📝 Python Requirements File

Create `automation/requirements_local_ai.txt`:

```txt
# Local AI stack requirements
flask>=3.0.0
faster-whisper>=1.0.3
piper-tts>=1.2.0
coqui-tts>=0.24.0       # optional, if using Coqui instead of Piper
kokoro-onnx>=0.3.0      # optional, if using Kokoro
soundfile>=0.12.1
numpy>=1.26.0
requests>=2.31.0
```

```bash
pip install -r automation/requirements_local_ai.txt
```

---

## 🌐 Recommended Stack for This Project (Dr.Engineer / MediSync)

Given the project uses Node.js backend + React frontend + MongoDB:

| Layer | Recommendation | Why |
|---|---|---|
| **LLM** | `Ollama` + `mistral` | Best all-rounder for pharmacy voice responses |
| **TTS** | `Piper TTS` (English) | Fastest, lightest, good quality |
| **TTS (Hindi)** | `Piper` + `hi-inltts-medium` | Only mature Hindi Piper model |
| **STT** | `faster-whisper` `base.en` | Fast, accurate, low RAM |
| **Serving** | Flask micro-servers | Easy Node.js HTTP calls |
| **Deployment** | Docker Compose | Reproducible, scalable |

> **Note:** If your machine has no GPU, use `llama3.2` for Ollama — runs on CPU, fast enough for pharmacy assistant tasks.

---

## 🏆 Which Ollama Model is Best for THIS Project?

### Project-Specific Needs

This project (MediSync) has very specific voice output requirements:
- **Pharmacy domain knowledge** — must know medicine names, dosages, drug interactions
- **Short, clear sentences** — TTS reads every word; long responses feel horrible in audio
- **Accurate medicine extraction** — must identify medicine names exactly from speech
- **Conversational flow** — voice ordering feels unnatural with stiff or verbose replies
- **Current Groq model was:** `llama-3.3-70b-versatile` — high quality benchmark to match locally

---

### Model Comparison for This Project

| Model | Size | RAM Needed | Speed (CPU) | Medical Knowledge | Voice Response Quality | Verdict |
|---|---|---|---|---|---|---|
| `tinyllama` | 1.1B | ~1.5 GB | ⚡⚡⚡⚡ Very fast | ❌ Poor — hallucinated names | ❌ Too short/robotic | ❌ **Do NOT use** |
| `llama3.2` | 3B | ~3 GB | ⚡⚡⚡ Fast | ✅ Decent | ✅ Good conversational | ✅ **Good fallback** |
| `mistral` | 7B | ~5 GB | ⚡⚡ Medium | ✅✅ Strong | ✅✅ Concise + natural | ⭐ **BEST for this project** |
| `llama3.1:8b` | 8B | ~6 GB | ⚡⚡ Medium | ✅✅ Strong | ✅✅ Detailed responses | ✅ **Best quality** |
| `codellama` | 7B | ~5 GB | ⚡⚡ Medium | ❌ Wrong domain | ❌ Technical/dry | ❌ **Do NOT use** |

---

### ✅ Final Recommendation

```
# ─── FOR MOST MACHINES (8 GB RAM, no GPU or any GPU) ──────────────
ollama pull mistral
```

**Why `mistral` wins for MediSync voice:**

1. **Concise outputs by default** — Mistral naturally gives 2–3 sentence answers, ideal for TTS.
   Bad for voice → *"Paracetamol is a widely used analgesic and antipyretic medication that belongs to the class of para-aminophenol derivatives and is commonly used for..."*
   Mistral gives → *"Paracetamol 500mg is available. It relieves pain and fever. Do you want 1 strip?"* ✅

2. **Strong pharmacy/medical domain knowledge** — Trained on high-quality medical text, correctly names Indian generic medicines (Crocin, Dolo, Combiflam etc.).

3. **Fastest among 7B models** — Mistral uses sliding window attention (smaller context overhead), making it faster than llama3.1:8b on the same hardware.

4. **Closest to current Groq model behaviour** — The project currently uses `llama-3.3-70b-versatile` via Groq. Mistral's instruction-following style is the most similar among local 7B models.

---

### Fallback Decision Tree

```
Do you have a GPU with 6+ GB VRAM?
├── YES → ollama pull llama3.1:8b   (best quality, ~50 tokens/sec)
└── NO  → Do you have 8+ GB RAM?
          ├── YES → ollama pull mistral       ⭐ (RECOMMENDED)
          └── NO  → ollama pull llama3.2      (3B, runs on 4 GB RAM)
```

---

### Quick Voice Quality Test

After pulling, run this to verify voice response quality for your pharmacy use case:

```bash
ollama run mistral "A patient says: I need paracetamol and cough syrup. Extract medicines and respond naturally in 2 sentences as a pharmacy assistant."
```

Good response for TTS looks like:
> *"I found Paracetamol 500mg at ₹45 and Cough Syrup at ₹120. Shall I add both to your cart?"*

If the response is longer than 3 sentences — add this to your system prompt:
```
Always respond in 2-3 short sentences maximum. Be concise for voice output.
```
