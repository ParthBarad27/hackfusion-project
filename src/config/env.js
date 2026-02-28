// Validate required environment variables
const requiredEnvVars = [
  'MONGODB_URI',
  'JWT_ACCESS_SECRET',
  'JWT_REFRESH_SECRET',
  'PORT'
];

const validateEnv = () => {
  const missingVars = requiredEnvVars.filter(varName => !process.env[varName]);
  
  if (missingVars.length > 0) {
    console.error('❌ Missing required environment variables:');
    missingVars.forEach(varName => {
      console.error(`   - ${varName}`);
    });
    console.error('\n💡 Please check your .env file');
    process.exit(1);
  }
  
  console.log('✅ All required environment variables are set');
};

// Get configuration values with defaults
const getConfig = () => {
  return {
    // Server
    port: process.env.PORT || 5000,
    nodeEnv: process.env.NODE_ENV || 'development',
    
    // Database
    mongoUri: process.env.MONGODB_URI,
    
    // JWT
    jwtAccessSecret: process.env.JWT_ACCESS_SECRET,
    jwtAccessExpire: process.env.JWT_ACCESS_EXPIRE || '30m',
    jwtRefreshSecret: process.env.JWT_REFRESH_SECRET,
    jwtRefreshExpire: process.env.JWT_REFRESH_EXPIRE || '7d',
    
    // Files
    maxFileSize: parseInt(process.env.MAX_FILE_SIZE) || 5242880,
    fileUploadPath: process.env.FILE_UPLOAD_PATH || './uploads',
    corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:3000',
    
    // ========================================
    // OLLAMA (Local LLM — replaces Groq)
    // ========================================
    ollamaUrl:       process.env.OLLAMA_URL        || 'http://localhost:11434',
    ollamaModel:     process.env.OLLAMA_MODEL       || 'mistral',
    ollamaProxyPort: process.env.OLLAMA_PROXY_PORT  || 5001,

    // GROQ keys kept as dead stubs so any stale code that reads them gets undefined
    // gracefully instead of crashing. Remove after full validation.
    groqApiKey:      undefined,
    groqModel:       process.env.OLLAMA_MODEL       || 'mistral',

    // ========================================
    // PIPER TTS (Local TTS — replaces ElevenLabs)
    // ========================================
    ttsUrl:          process.env.TTS_URL   || 'http://localhost:5002',
    ttsPort:         process.env.TTS_PORT  || 5002,
    ttsVoice:        process.env.TTS_VOICE || 'en_US-lessac-medium',

    // ElevenLabs keys kept as dead stubs — same reason as groqApiKey above.
    elevenLabsApiKey: undefined,

    // ========================================
    // WHISPER STT (Local STT — faster-whisper)
    // ========================================
    whisperUrl:      process.env.WHISPER_URL      || 'http://localhost:5003',
    whisperPort:     process.env.WHISPER_PORT      || 5003,
    whisperModel:    process.env.WHISPER_MODEL     || 'base',
    whisperLanguage: process.env.WHISPER_LANGUAGE  || 'en',
    
    // ========================================
    // RAZORPAY PAYMENT GATEWAY
    // ========================================
    razorpayKeyId: process.env.RAZORPAY_KEY_ID,
    razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET,
    razorpayWebhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET,
    
    // ========================================
    // WHATSAPP INTEGRATION
    // ========================================
    whatsappPhoneNumberId: process.env.WHATSAPP_PHONE_NUMBER_ID,
    whatsappAccessToken: process.env.WHATSAPP_ACCESS_TOKEN,
    whatsappApiVersion: process.env.WHATSAPP_API_VERSION || 'v17.0',
    
    // ========================================
    // N8N AGENT INTEGRATION
    // ========================================
    n8nWebhookUrl: process.env.N8N_WEBHOOK_URL,
    n8nApiKey: process.env.N8N_API_KEY,
    
    // ========================================
    // BACKEND API (for n8n to call back)
    // ========================================
    backendApiUrl: process.env.BACKEND_API_URL || 'http://localhost:5000',
    backendApiKey: process.env.BACKEND_API_KEY || 'dev-key',
    
    // ========================================
    // GOOGLE CLOUD (OCR for prescriptions)
    // ========================================
    googleCloudProjectId: process.env.GOOGLE_CLOUD_PROJECT_ID,
    googleCloudKeyPath: process.env.GOOGLE_CLOUD_KEY_PATH,
    
    // ========================================
    // LANGFUSE (Monitoring & Observability)
    // ========================================
    langfusePublicKey: process.env.LANGFUSE_PUBLIC_KEY,
    langfuseSecretKey: process.env.LANGFUSE_SECRET_KEY,
    langfuseBaseUrl: process.env.LANGFUSE_BASE_URL || 'https://cloud.langfuse.com'
  };
};

module.exports = {
  validateEnv,
  getConfig
};
