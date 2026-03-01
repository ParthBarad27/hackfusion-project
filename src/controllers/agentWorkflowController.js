/**
 * Agent Workflow Controller
 * Returns full topology of all AI agents, services, API keys, and their interconnections
 * for the Langfuse/Langchain analytics dashboard.
 */
const mongoose = require('mongoose');
const axios = require('axios');
const fs = require('fs');
const path = require('path');

// ── Live-check helper ────────────────────────────────────────────────
async function ping(url, timeoutMs = 3000) {
  const start = Date.now();
  try {
    await axios.get(url, { timeout: timeoutMs });
    return { status: 'online', latency: Date.now() - start };
  } catch {
    return { status: 'offline', latency: null };
  }
}

// ── Gemini API key health ────────────────────────────────────────────
async function checkGeminiKey() {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return { status: 'not_configured', masked: null };

  try {
    const res = await axios.get(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${key}`,
      { timeout: 5000 }
    );
    const models = (res.data?.models || []).map(m => m.name.replace('models/', ''));
    return { status: 'valid', masked: key.slice(0, 8) + '…' + key.slice(-4), modelsAvailable: models.length };
  } catch (err) {
    return { status: 'invalid', masked: key.slice(0, 8) + '…' + key.slice(-4), error: err.response?.data?.error?.message || err.message };
  }
}

// ── Main handler ─────────────────────────────────────────────────────
const getAgentWorkflow = async (_req, res) => {
  try {
    const ollamaUrl  = process.env.OLLAMA_URL  || 'http://localhost:11434';
    const ttsUrl     = process.env.TTS_URL     || 'http://localhost:5002';
    const whisperUrl = process.env.WHISPER_URL || 'http://localhost:5003';
    const avatarUrl  = process.env.AVATAR_URL  || 'http://localhost:3001';

    // Run all pings + Gemini check in parallel
    const [ollamaPing, ttsPing, whisperPing, avatarPing, geminiHealth, mongoState] = await Promise.all([
      ping(ollamaUrl + '/api/tags'),
      ping(ttsUrl   + '/health'),
      ping(whisperUrl + '/health'),
      ping(avatarUrl + '/'),          // Avatar root returns status JSON
      checkGeminiKey(),
      Promise.resolve(mongoose.connection.readyState)
    ]);

    // ── Live DB stats (actual document counts) ───────────────────────
    let liveDbStats = { medicines: 0, orders: 0, users: 0, sessions: 0, prescriptions: 0, agentLogs: 0, feedback: 0 };
    try {
      const db = mongoose.connection.db;
      if (db) {
        const collections = await db.listCollections().toArray();
        const colNames = collections.map(c => c.name);
        const countPromises = [];
        const countKeys = [];
        const statsMap = {
          medicines: 'medicines', orders: 'orders', users: 'users',
          chatsessions: 'sessions', prescriptions: 'prescriptions',
          agentlogs: 'agentLogs', feedbacks: 'feedback'
        };
        for (const [col, key] of Object.entries(statsMap)) {
          if (colNames.includes(col)) {
            countKeys.push(key);
            countPromises.push(db.collection(col).countDocuments());
          }
        }
        const counts = await Promise.all(countPromises);
        counts.forEach((c, i) => { liveDbStats[countKeys[i]] = c; });
      }
    } catch (_) { /* stats are best-effort */ }

    // ── File existence helper ────────────────────────────────────────
    const rootDir = path.resolve(__dirname, '../..');
    const fileExists = (f) => {
      try { return fs.existsSync(path.join(rootDir, f)); } catch { return false; }
    };

    // ── Agent / Service nodes ────────────────────────────────────────
    const nodes = [
      // ─ Core Orchestrator ─
      {
        id: 'user_input',
        label: 'User Input',
        type: 'entry',
        icon: 'user',
        description: 'User sends text, voice, prescription image, or barcode',
        status: 'always_on',
        category: 'input'
      },
      {
        id: 'conversation_orchestrator',
        label: 'Conversation Orchestrator',
        type: 'agent',
        icon: 'brain',
        description: 'Entry-point agent — classifies intent, routes to sub-agents',
        techStack: 'Ollama (Mistral)',
        file: 'src/services/conversationAgent.js',
        fileFound: fileExists('src/services/conversationAgent.js'),
        status: ollamaPing.status === 'online' ? 'healthy' : 'degraded',
        latency: ollamaPing.latency,
        category: 'core'
      },

      // ─ NLP / Extraction ─
      {
        id: 'medicine_extraction',
        label: 'Medicine Extraction Agent',
        type: 'agent',
        icon: 'pill',
        description: 'Extracts medicine names, dosages, quantities from natural language',
        techStack: 'Ollama (Mistral)',
        file: 'src/services/medicineExtractionAgent.js',
        fileFound: fileExists('src/services/medicineExtractionAgent.js'),
        status: ollamaPing.status === 'online' ? 'healthy' : 'degraded',
        category: 'nlp'
      },
      {
        id: 'symptom_consult',
        label: 'Symptom Consultation',
        type: 'agent',
        icon: 'stethoscope',
        description: 'Symptom → Age → Allergies → AI medicine suggestion → inventory match',
        techStack: 'Ollama (Mistral)',
        file: 'src/services/symptomConsultService.js',
        fileFound: fileExists('src/services/symptomConsultService.js'),
        status: ollamaPing.status === 'online' ? 'healthy' : 'degraded',
        category: 'nlp'
      },

      // ─ Vision / OCR ─
      {
        id: 'prescription_ocr',
        label: 'Prescription OCR',
        type: 'agent',
        icon: 'scan',
        description: 'Image → Gemini OCR (6-model fallback) → extract medicines → inventory match → dosage via Ollama',
        techStack: 'Gemini API + Ollama',
        file: 'src/services/prescriptionOcrService.js',
        fileFound: fileExists('src/services/prescriptionOcrService.js'),
        status: geminiHealth.status === 'valid' ? 'healthy' : 'degraded',
        category: 'vision'
      },
      {
        id: 'barcode_scanner',
        label: 'Barcode Scanner',
        type: 'agent',
        icon: 'barcode',
        description: 'Scan barcode → look up medicine in DB or Claude fallback',
        file: 'medisync-frontend/src/pages/BarcodeScannerPage.jsx',
        fileFound: fileExists('medisync-frontend/src/pages/BarcodeScannerPage.jsx'),
        status: fileExists('medisync-frontend/src/pages/BarcodeScannerPage.jsx') ? 'healthy' : 'degraded',
        category: 'vision'
      },

      // ─ Safety & Policy ─
      {
        id: 'safety_agent',
        label: 'Safety & Policy Agent',
        type: 'agent',
        icon: 'shield',
        description: 'Stock check, prescription validation, risk level, drug interaction, dosage limit',
        techStack: 'Ollama (Mistral)',
        file: 'src/services/safetyAgent.js',
        fileFound: fileExists('src/services/safetyAgent.js'),
        status: ollamaPing.status === 'online' ? 'healthy' : 'degraded',
        category: 'safety'
      },

      // ─ Order & Inventory ─
      {
        id: 'order_agent',
        label: 'Order Agent',
        type: 'agent',
        icon: 'shopping-cart',
        description: 'Creates order, calculates pricing, GST, delivery, notification schedule',
        file: 'src/services/orderAutomationService.js',
        fileFound: fileExists('src/services/orderAutomationService.js'),
        status: fileExists('src/services/orderAutomationService.js') && mongoState === 1 ? 'healthy' : 'degraded',
        category: 'order'
      },
      {
        id: 'inventory',
        label: 'Inventory & Warehouse',
        type: 'service',
        icon: 'warehouse',
        description: `Stock management, low-stock alerts, warehouse fulfillment (${liveDbStats.medicines} medicines in DB)`,
        file: 'src/controllers/pharmacistController.js',
        fileFound: fileExists('src/controllers/pharmacistController.js'),
        status: fileExists('src/controllers/pharmacistController.js') && mongoState === 1 ? 'healthy' : 'degraded',
        liveCount: liveDbStats.medicines,
        category: 'order'
      },

      // ─ Notifications ─
      {
        id: 'notification_agent',
        label: 'Notification Agent',
        type: 'service',
        icon: 'bell',
        description: 'In-app, email, WhatsApp notifications; medication reminders',
        file: 'src/services/notificationService.js',
        fileFound: fileExists('src/services/notificationService.js'),
        status: fileExists('src/services/notificationService.js') ? 'healthy' : 'degraded',
        category: 'communication'
      },
      {
        id: 'refill_agent',
        label: 'Proactive Refill Agent',
        type: 'agent',
        icon: 'refresh',
        description: 'Predicts when medicines run out, triggers refill reminders (cron 9AM)',
        file: 'src/jobs/refillPredictionJob.js',
        fileFound: fileExists('src/jobs/refillPredictionJob.js'),
        status: fileExists('src/jobs/refillPredictionJob.js') ? 'healthy' : 'degraded',
        category: 'automation'
      },

      // ─ Voice & Avatar ─
      {
        id: 'tts',
        label: 'Text-to-Speech (TTS)',
        type: 'service',
        icon: 'volume',
        description: 'Piper TTS / Web Speech API — converts bot responses to audio',
        techStack: 'Piper TTS (local) + Web Speech API',
        status: ttsPing.status === 'online' ? 'healthy' : (typeof window !== 'undefined' ? 'browser_fallback' : 'offline'),
        latency: ttsPing.latency,
        category: 'voice'
      },
      {
        id: 'stt',
        label: 'Speech-to-Text (STT)',
        type: 'service',
        icon: 'mic',
        description: 'Whisper / Web Speech Recognition — converts voice to text',
        techStack: 'Faster-Whisper (local) + Web Speech API',
        status: whisperPing.status === 'online' ? 'healthy' : 'browser_fallback',
        latency: whisperPing.latency,
        category: 'voice'
      },
      {
        id: 'ai_avatar',
        label: 'AI Avatar',
        type: 'service',
        icon: 'user-circle',
        description: 'Animated avatar with lip-sync & TTS for visual interaction',
        techStack: 'Node.js backend (port 3001) + React frontend (port 5174)',
        url: avatarUrl,
        status: avatarPing.status === 'online' ? 'healthy' : 'offline',
        latency: avatarPing.latency,
        category: 'voice'
      },

      // ─ Human-in-the-Loop ─
      {
        id: 'pharmacist_agent',
        label: 'Pharmacist Agent (HITL)',
        type: 'human',
        icon: 'user-check',
        description: `Human-in-the-loop — reviews flagged orders (${liveDbStats.orders} total orders in DB)`,
        status: mongoState === 1 ? 'healthy' : 'degraded',
        liveCount: liveDbStats.orders,
        category: 'hitl'
      },

      // ─ Data Stores ─
      {
        id: 'mongodb',
        label: 'MongoDB Atlas',
        type: 'datastore',
        icon: 'database',
        description: `Primary data store — ${liveDbStats.medicines} medicines, ${liveDbStats.orders} orders, ${liveDbStats.users} users, ${liveDbStats.sessions} sessions`,
        status: mongoState === 1 ? 'healthy' : 'offline',
        liveStats: liveDbStats,
        category: 'infrastructure'
      },
      {
        id: 'langfuse',
        label: 'Langfuse Observability',
        type: 'observability',
        icon: 'eye',
        description: 'Traces every agent decision for transparency & debugging',
        techStack: 'Langfuse SDK',
        file: 'src/services/langfuseService.js',
        fileFound: fileExists('src/services/langfuseService.js'),
        status: process.env.LANGFUSE_PUBLIC_KEY ? 'configured' : 'not_configured',
        category: 'infrastructure'
      },

      // ─ External APIs ─
      {
        id: 'ollama',
        label: 'Ollama LLM',
        type: 'model',
        icon: 'cpu',
        description: 'Local LLM server (Mistral) — powers conversation, extraction, symptom, safety agents',
        techStack: `Model: ${process.env.OLLAMA_MODEL || 'mistral'}`,
        url: ollamaUrl,
        status: ollamaPing.status === 'online' ? 'healthy' : 'offline',
        latency: ollamaPing.latency,
        category: 'model'
      },
      {
        id: 'gemini',
        label: 'Gemini API',
        type: 'model',
        icon: 'sparkles',
        description: '6-model fallback chain for prescription OCR & vision tasks',
        techStack: 'gemini-2.5-flash-lite → gemini-2.0-flash-lite-001',
        status: geminiHealth.status === 'valid' ? 'healthy' : geminiHealth.status,
        keyHealth: geminiHealth,
        category: 'model'
      },
      {
        id: 'whatsapp',
        label: 'WhatsApp',
        type: 'integration',
        icon: 'message-circle',
        description: 'WhatsApp Business API for order confirmations & reminders',
        status: process.env.WHATSAPP_ACCESS_TOKEN ? 'configured' : 'not_configured',
        category: 'communication'
      },
      {
        id: 'razorpay',
        label: 'Razorpay',
        type: 'integration',
        icon: 'credit-card',
        description: 'Payment gateway for order payments',
        status: process.env.RAZORPAY_KEY_ID ? 'configured' : 'not_configured',
        category: 'payment'
      },
      {
        id: 'n8n',
        label: 'n8n Workflows',
        type: 'integration',
        icon: 'workflow',
        description: 'Automation workflows for order confirmation, refill, low-stock alerts',
        status: process.env.N8N_WEBHOOK_URL ? 'configured' : 'not_configured',
        category: 'automation'
      }
    ];

    // ── Edges (connections between agents) ────────────────────────────
    const edges = [
      // User → Orchestrator
      { from: 'user_input', to: 'conversation_orchestrator', label: 'text / voice message', type: 'primary' },
      { from: 'user_input', to: 'prescription_ocr', label: 'prescription image', type: 'primary' },
      { from: 'user_input', to: 'barcode_scanner', label: 'barcode scan', type: 'primary' },
      { from: 'user_input', to: 'symptom_consult', label: 'symptom description', type: 'primary' },

      // Voice pipeline
      { from: 'user_input', to: 'stt', label: 'voice audio', type: 'voice' },
      { from: 'stt', to: 'conversation_orchestrator', label: 'transcribed text', type: 'voice' },
      { from: 'conversation_orchestrator', to: 'tts', label: 'bot response text', type: 'voice' },
      { from: 'tts', to: 'ai_avatar', label: 'audio + visemes', type: 'voice' },

      // Orchestrator → Sub-agents
      { from: 'conversation_orchestrator', to: 'medicine_extraction', label: 'order intent', type: 'agent' },
      { from: 'conversation_orchestrator', to: 'ollama', label: 'LLM inference', type: 'model' },

      // Medicine pipeline
      { from: 'medicine_extraction', to: 'mongodb', label: 'inventory fuzzy match', type: 'data' },
      { from: 'medicine_extraction', to: 'safety_agent', label: 'extracted medicines', type: 'agent' },
      { from: 'medicine_extraction', to: 'ollama', label: 'NLP extraction', type: 'model' },

      // Symptom pipeline
      { from: 'symptom_consult', to: 'ollama', label: 'symptom analysis', type: 'model' },
      { from: 'symptom_consult', to: 'mongodb', label: 'inventory match', type: 'data' },

      // Prescription OCR pipeline
      { from: 'prescription_ocr', to: 'gemini', label: 'image → text OCR', type: 'model' },
      { from: 'prescription_ocr', to: 'ollama', label: 'dosage info enrichment', type: 'model' },
      { from: 'prescription_ocr', to: 'mongodb', label: 'inventory match', type: 'data' },

      // Safety → Order
      { from: 'safety_agent', to: 'order_agent', label: 'approved medicines', type: 'agent' },
      { from: 'safety_agent', to: 'pharmacist_agent', label: 'flagged for review', type: 'hitl' },
      { from: 'safety_agent', to: 'ollama', label: 'drug interaction check', type: 'model' },

      // Pharmacist → Order
      { from: 'pharmacist_agent', to: 'order_agent', label: 'manual approval', type: 'hitl' },

      // Order flow
      { from: 'order_agent', to: 'mongodb', label: 'create order', type: 'data' },
      { from: 'order_agent', to: 'inventory', label: 'update stock', type: 'data' },
      { from: 'order_agent', to: 'razorpay', label: 'payment initiation', type: 'integration' },
      { from: 'order_agent', to: 'notification_agent', label: 'order confirmation', type: 'agent' },

      // Notification channels
      { from: 'notification_agent', to: 'whatsapp', label: 'WhatsApp alerts', type: 'integration' },
      { from: 'notification_agent', to: 'n8n', label: 'automation workflows', type: 'integration' },

      // Inventory alerts
      { from: 'inventory', to: 'refill_agent', label: 'low stock trigger', type: 'agent' },
      { from: 'refill_agent', to: 'notification_agent', label: 'refill reminder', type: 'agent' },

      // Barcode → order
      { from: 'barcode_scanner', to: 'mongodb', label: 'medicine lookup', type: 'data' },
      { from: 'barcode_scanner', to: 'conversation_orchestrator', label: 'found medicine', type: 'agent' },

      // Observability
      { from: 'conversation_orchestrator', to: 'langfuse', label: 'trace', type: 'observability' },
      { from: 'medicine_extraction', to: 'langfuse', label: 'span', type: 'observability' },
      { from: 'safety_agent', to: 'langfuse', label: 'span', type: 'observability' },
      { from: 'prescription_ocr', to: 'langfuse', label: 'span', type: 'observability' },
      { from: 'order_agent', to: 'langfuse', label: 'span', type: 'observability' },
      { from: 'pharmacist_agent', to: 'langfuse', label: 'span', type: 'observability' },
    ];

    // ── API Key health summary ───────────────────────────────────────
    const apiKeys = {
      gemini: {
        label: 'Gemini API Key',
        ...geminiHealth,
        models: [
          'gemini-2.5-flash-lite', 'gemini-2.5-flash', 'gemini-2.0-flash',
          'gemini-2.0-flash-001', 'gemini-2.0-flash-lite', 'gemini-2.0-flash-lite-001'
        ]
      },
      langfuse: {
        label: 'Langfuse Keys',
        publicKey: process.env.LANGFUSE_PUBLIC_KEY ? '✓ set' : '✗ missing',
        secretKey: process.env.LANGFUSE_SECRET_KEY ? '✓ set' : '✗ missing',
        status: (process.env.LANGFUSE_PUBLIC_KEY && process.env.LANGFUSE_SECRET_KEY) ? 'configured' : 'not_configured'
      },
      razorpay: {
        label: 'Razorpay',
        keyId: process.env.RAZORPAY_KEY_ID ? '✓ set' : '✗ missing',
        status: process.env.RAZORPAY_KEY_ID ? 'configured' : 'not_configured'
      },
      whatsapp: {
        label: 'WhatsApp Business',
        status: process.env.WHATSAPP_ACCESS_TOKEN ? 'configured' : 'not_configured'
      },
      n8n: {
        label: 'n8n Webhooks',
        status: process.env.N8N_WEBHOOK_URL ? 'configured' : 'not_configured'
      }
    };

    // ── Category summary ─────────────────────────────────────────────
    const categories = [
      { id: 'input',          label: 'User Input',          color: '#6366f1' },
      { id: 'core',           label: 'Core Orchestration',  color: '#0ea5e9' },
      { id: 'nlp',            label: 'NLP & Extraction',    color: '#8b5cf6' },
      { id: 'vision',         label: 'Vision & OCR',        color: '#f59e0b' },
      { id: 'safety',         label: 'Safety & Policy',     color: '#ef4444' },
      { id: 'order',          label: 'Order & Inventory',   color: '#10b981' },
      { id: 'communication',  label: 'Notifications',       color: '#f97316' },
      { id: 'automation',     label: 'Automation',          color: '#14b8a6' },
      { id: 'voice',          label: 'Voice & Avatar',      color: '#ec4899' },
      { id: 'hitl',           label: 'Human-in-the-Loop',   color: '#a855f7' },
      { id: 'model',          label: 'AI Models',           color: '#3b82f6' },
      { id: 'infrastructure', label: 'Infrastructure',      color: '#64748b' },
      { id: 'payment',        label: 'Payment',             color: '#22c55e' },
    ];

    // ── Pipeline definitions ─────────────────────────────────────────
    const pipelines = [
      {
        id: 'order_pipeline',
        label: 'Medicine Order Pipeline',
        description: 'User → Orchestrator → Extraction → Safety → Order → Payment → Inventory',
        steps: ['user_input', 'conversation_orchestrator', 'medicine_extraction', 'safety_agent', 'order_agent', 'razorpay', 'inventory', 'notification_agent'],
        color: '#10b981'
      },
      {
        id: 'prescription_pipeline',
        label: 'Prescription OCR Pipeline',
        description: 'Image Upload → Gemini OCR → Inventory Match → Ollama Dosage → Cart',
        steps: ['user_input', 'prescription_ocr', 'gemini', 'mongodb', 'ollama', 'conversation_orchestrator'],
        color: '#f59e0b'
      },
      {
        id: 'symptom_pipeline',
        label: 'Symptom Consultation Pipeline',
        description: 'Symptoms → Age → Allergies → Ollama Suggestion → Inventory Match → Cart',
        steps: ['user_input', 'symptom_consult', 'ollama', 'mongodb', 'conversation_orchestrator'],
        color: '#8b5cf6'
      },
      {
        id: 'voice_pipeline',
        label: 'Voice Interaction Pipeline',
        description: 'Voice → STT → Orchestrator → Response → TTS → Avatar',
        steps: ['user_input', 'stt', 'conversation_orchestrator', 'tts', 'ai_avatar'],
        color: '#ec4899'
      },
      {
        id: 'refill_pipeline',
        label: 'Proactive Refill Pipeline',
        description: 'Cron Job → Predict Refill → Notify User → One-click Reorder',
        steps: ['refill_agent', 'mongodb', 'notification_agent', 'whatsapp'],
        color: '#14b8a6'
      }
    ];

    res.status(200).json({
      success: true,
      data: {
        nodes,
        edges,
        apiKeys,
        categories,
        pipelines,
        liveDbStats,

        // ── 1. System Requirements / Infrastructure ──────────────────
        infrastructure: {
          backend: {
            runtime: 'Node.js ' + process.version,
            framework: 'Express.js',
            port: process.env.PORT || 5000,
            env: process.env.NODE_ENV || 'development',
            status: 'running',
            uptime: Math.floor(process.uptime()),
            memory: {
              heapUsed: Math.round(process.memoryUsage().heapUsed / 1024 / 1024),
              heapTotal: Math.round(process.memoryUsage().heapTotal / 1024 / 1024),
              rss: Math.round(process.memoryUsage().rss / 1024 / 1024),
              unit: 'MB'
            }
          },
          database: {
            primary: {
              name: 'MongoDB Atlas',
              status: mongoState === 1 ? 'connected' : mongoState === 2 ? 'connecting' : 'disconnected',
              uri: process.env.MONGODB_URI ? '✓ configured' : '✗ missing',
              database: 'pharmacy_management'
            },
            langfuseDb: {
              name: 'PostgreSQL (Langfuse)',
              required: true,
              status: (process.env.LANGFUSE_PUBLIC_KEY && process.env.LANGFUSE_SECRET_KEY) ? 'cloud_hosted' : 'not_configured',
              note: 'Required for Langfuse self-hosted; cloud version uses managed PostgreSQL'
            },
            redis: {
              name: 'Redis',
              status: process.env.REDIS_URL ? 'configured' : 'not_configured',
              note: 'Optional — for caching / queues'
            }
          },
          storage: {
            uploads: { path: './uploads', types: ['invoices', 'prescriptions', 'temp'] },
            logs: { path: './logs', types: ['application logs'] }
          },
          deployment: {
            type: 'Local Development',
            recommended: 'Docker / Kubernetes for production',
            apiGateway: 'Express middleware (CORS, rate-limit, auth)'
          }
        },

        // ── 2. LangChain Requirements ────────────────────────────────
        langchain: {
          coreSetup: {
            library: { name: 'LangChain (JS/TS)', installed: false, requiredVersion: '>=0.1.0', note: 'Not yet installed — using custom agent services' },
            llmProviders: [
              { name: 'Ollama (Mistral)', type: 'local', status: ollamaPing.status === 'online' ? 'active' : 'offline', model: process.env.OLLAMA_MODEL || 'mistral', url: ollamaUrl, latency: ollamaPing.latency },
              { name: 'Gemini API', type: 'cloud', status: geminiHealth.status === 'valid' ? 'active' : geminiHealth.status, models: 6, fallbackChain: true },
              { name: 'Groq API', type: 'cloud', status: 'deprecated', note: 'Replaced by local Ollama' },
            ],
            agentArchitecture: {
              tools: [
                { name: 'Medicine Lookup', file: 'src/services/medicineExtractionAgent.js', fileFound: fileExists('src/services/medicineExtractionAgent.js'), description: 'Fuzzy search MongoDB medicines' },
                { name: 'Prescription OCR', file: 'src/services/prescriptionOcrService.js', fileFound: fileExists('src/services/prescriptionOcrService.js'), description: 'Image → Gemini → extract medicines' },
                { name: 'Symptom Consultant', file: 'src/services/symptomConsultService.js', fileFound: fileExists('src/services/symptomConsultService.js'), description: 'Symptoms → Ollama → medicine suggestions' },
                { name: 'Safety Checker', file: 'src/services/safetyAgent.js', fileFound: fileExists('src/services/safetyAgent.js'), description: 'Drug interactions, dosage, prescription validation' },
                { name: 'Order Creator', file: 'src/services/orderAutomationService.js', fileFound: fileExists('src/services/orderAutomationService.js'), description: 'Build & submit orders' },
                { name: 'Notification Sender', file: 'src/services/notificationService.js', fileFound: fileExists('src/services/notificationService.js'), description: 'In-app, email, WhatsApp' },
              ],
              memory: { type: 'MongoDB Chat Sessions', file: 'src/services/chatSessionService.js', fileFound: fileExists('src/services/chatSessionService.js'), persistent: true },
              chains: [
                'Conversation → Extraction → Safety → Order',
                'Prescription → OCR → Inventory Match → Dosage → Cart',
                'Symptom → Ollama → Inventory → Cart',
                'Voice → STT → Orchestrator → TTS → Avatar'
              ]
            },
            promptManagement: {
              location: 'Inline in service files',
              systemPrompt: 'src/services/conversationAgent.js',
              ocrPrompt: 'src/services/prescriptionOcrService.js',
              symptomPrompt: 'src/services/symptomConsultService.js',
              versioning: false,
              note: 'Recommended: move to Langfuse prompt management for A/B testing'
            }
          },
          production: {
            errorHandling: { implemented: true, details: 'try/catch in all agents, Gemini 6-model fallback chain' },
            tokenTracking: { implemented: false, note: 'Ollama does not report token counts by default; add via Langfuse generation logging' },
            loggingHooks: { implemented: true, file: 'src/utils/agentLogger.js', langfuseConnected: !!(process.env.LANGFUSE_PUBLIC_KEY) },
            asyncSupport: { implemented: true, details: 'All agent services are async/await' },
            retries: { implemented: true, details: 'Gemini 6-model fallback chain; Ollama timeout retries' }
          }
        },

        // ── 3. Langfuse Requirements ─────────────────────────────────
        langfuseSetup: {
          platform: {
            server: process.env.LANGFUSE_BASE_URL || 'https://cloud.langfuse.com',
            type: process.env.LANGFUSE_BASE_URL && !process.env.LANGFUSE_BASE_URL.includes('cloud.langfuse.com') ? 'self-hosted' : 'cloud',
            status: (process.env.LANGFUSE_PUBLIC_KEY && process.env.LANGFUSE_SECRET_KEY) ? 'configured' : 'not_configured',
            database: 'PostgreSQL (managed by Langfuse Cloud)',
          },
          keys: {
            publicKey: process.env.LANGFUSE_PUBLIC_KEY ? '✓ set' : '✗ missing',
            secretKey: process.env.LANGFUSE_SECRET_KEY ? '✓ set' : '✗ missing',
            baseUrl: process.env.LANGFUSE_BASE_URL || 'https://cloud.langfuse.com (default)',
          },
          sdk: {
            installed: false,
            package: 'langfuse',
            currentFile: 'src/services/langfuseService.js',
            status: 'placeholder',
            note: 'SDK class exists but actual Langfuse SDK not installed yet (npm install langfuse)'
          },
          instrumentation: {
            callbackHandlers: { status: 'placeholder', note: 'logTrace/logGeneration methods exist but are no-ops without SDK' },
            tracking: [
              { feature: 'Agent runs', status: 'partial', via: 'agentLogger.js → database' },
              { feature: 'Tool calls', status: 'partial', via: 'agentLogger.js' },
              { feature: 'Prompts', status: 'not_tracked', note: 'Prompts are inline, not versioned' },
              { feature: 'Responses', status: 'partial', via: 'chat session history' },
              { feature: 'Latency', status: 'partial', via: 'health endpoint pings' },
              { feature: 'Cost', status: 'not_tracked', note: 'Ollama is free; Gemini cost not tracked' },
              { feature: 'Errors', status: 'logged', via: 'console + agentLogger' },
              { feature: 'User sessions', status: 'tracked', via: 'chatSessionService.js → MongoDB' },
            ]
          }
        },

        // ── 4. Integration Layer ─────────────────────────────────────
        integrationLayer: {
          flow: 'Agents → Custom Service Layer → agentLogger → (Langfuse placeholder)',
          components: [
            { name: 'Callback Handlers', file: 'src/utils/agentLogger.js', fileFound: fileExists('src/utils/agentLogger.js'), status: fileExists('src/utils/agentLogger.js') ? 'active' : 'not_implemented', description: 'Logs agent actions to MongoDB; Langfuse hooks are placeholder' },
            { name: 'Tracing Middleware', file: 'src/services/langfuseService.js', fileFound: fileExists('src/services/langfuseService.js'), status: 'placeholder', description: 'logTrace() / logGeneration() — no-op without SDK installed' },
            { name: 'Request ID / Session Tracking', file: 'src/services/chatSessionService.js', fileFound: fileExists('src/services/chatSessionService.js'), status: fileExists('src/services/chatSessionService.js') ? 'active' : 'not_implemented', description: 'Every chat message has sessionId; traces use sessionId + timestamp' },
            { name: 'Structured Logging', file: 'src/utils/agentLogger.js', fileFound: fileExists('src/utils/agentLogger.js'), status: fileExists('src/utils/agentLogger.js') ? 'active' : 'not_implemented', description: 'AgentLog schema: agentName, action, input, output, decision, confidence, userId' },
            { name: 'Observability Routes', file: 'src/routes/observabilityRoutes.js', fileFound: fileExists('src/routes/observabilityRoutes.js'), status: fileExists('src/routes/observabilityRoutes.js') ? 'active' : 'not_implemented', description: 'GET /traces, /traces/:id, /sessions/:sessionId, /agent-workflow, /live-activity' },
            { name: 'Health Routes', file: 'src/routes/healthRoutes.js', fileFound: fileExists('src/routes/healthRoutes.js'), status: fileExists('src/routes/healthRoutes.js') ? 'active' : 'not_implemented', description: 'GET /health, /health/agents, /health/integrations' },
          ],
          missing: [
            'npm install langfuse — SDK not installed',
            'LangChain callback handler → Langfuse (needs langfuse-langchain package)',
            'Token usage tracking per request',
            'Cost calculation per Gemini API call',
            'Prompt versioning (currently inline)',
          ]
        },

        // ── 5. Production Dashboard Features ─────────────────────────
        productionFeatures: [
          { feature: 'Tracing (agent steps)',           status: 'partial',         icon: 'eye',       details: 'agentLogger logs steps to MongoDB; Langfuse trace placeholder exists' },
          { feature: 'Prompt Versioning',               status: 'not_implemented', icon: 'file-text', details: 'Prompts are inline in service files; move to Langfuse prompt management' },
          { feature: 'Evaluation Metrics',              status: 'not_implemented', icon: 'bar-chart', details: 'No automatic evaluation; manual via pharmacist override logging' },
          { feature: 'Cost Tracking',                   status: 'not_implemented', icon: 'dollar',    details: 'Ollama is free; Gemini cost not tracked; add via Langfuse generation logging' },
          { feature: 'Latency Monitoring',              status: 'implemented',     icon: 'clock',     details: 'Health endpoint pings Ollama, TTS, STT, Avatar with ms latency' },
          { feature: 'Failure Alerts',                  status: 'partial',         icon: 'alert',     details: 'Console errors logged; no push/email alerts on agent failure' },
          { feature: 'User Feedback Logging',           status: 'implemented',     icon: 'message',   details: 'Feedback model exists; feedbackReminderJob sends post-delivery surveys' },
          { feature: 'Experiment Tracking (A/B prompts)', status: 'not_implemented', icon: 'flask',   details: 'No A/B testing; implement via Langfuse prompt variants' },
        ],

        meta: {
          totalAgents: nodes.filter(n => n.type === 'agent').length,
          totalServices: nodes.filter(n => n.type === 'service').length,
          totalModels: nodes.filter(n => n.type === 'model').length,
          totalIntegrations: nodes.filter(n => n.type === 'integration').length,
          healthyCount: nodes.filter(n => n.status === 'healthy').length,
          degradedCount: nodes.filter(n => ['degraded', 'offline', 'not_configured', 'browser_fallback'].includes(n.status)).length,
          timestamp: new Date().toISOString()
        }
      }
    });
  } catch (error) {
    console.error('[AgentWorkflow] Error:', error.message);
    res.status(500).json({
      success: false,
      error: { message: 'Failed to build agent workflow', details: error.message }
    });
  }
};

module.exports = { getAgentWorkflow };
