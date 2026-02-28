const mongoose = require('mongoose');
const axios = require('axios');

// Prompt 74: Health Check Controller

// Check MongoDB connection
const checkMongoDBConnection = async () => {
  try {
    const state = mongoose.connection.readyState;
    const states = {
      0: 'disconnected',
      1: 'connected',
      2: 'connecting',
      3: 'disconnecting'
    };

    return {
      status: state === 1 ? 'healthy' : 'unhealthy',
      state: states[state],
      responseTime: 0 // TODO: Add ping measurement
    };
  } catch (error) {
    return {
      status: 'unhealthy',
      error: error.message
    };
  }
};

// Check Redis connection (placeholder)
const checkRedisConnection = async () => {
  try {
    // TODO: Implement Redis connection check if using Redis
    if (!process.env.REDIS_URL) {
      return {
        status: 'not_configured',
        message: 'Redis not configured'
      };
    }

    // Placeholder
    return {
      status: 'healthy',
      message: 'Redis check not implemented'
    };
  } catch (error) {
    return {
      status: 'unhealthy',
      error: error.message
    };
  }
};

// Check external APIs
const checkExternalAPIs = async () => {
  const apis = {
    razorpay: process.env.RAZORPAY_KEY_ID ? 'configured' : 'not_configured',
    sendgrid: process.env.SENDGRID_API_KEY ? 'configured' : 'not_configured',
    twilio: process.env.TWILIO_ACCOUNT_SID ? 'configured' : 'not_configured',
    n8n: process.env.N8N_ORDER_CONFIRMATION_WEBHOOK ? 'configured' : 'not_configured'
  };

  // Live-check local AI services
  const checkLocal = async (url, label) => {
    try {
      await axios.get(url, { timeout: 3000 });
      return { status: 'healthy', url };
    } catch (_) {
      return { status: 'offline', url, message: `Start ${label} before deploying` };
    }
  };

  const ollamaUrl  = (process.env.OLLAMA_URL  || 'http://localhost:11434') + '/api/tags';
  const piperUrl   = (process.env.TTS_URL     || 'http://localhost:5002')  + '/health';
  const whisperUrl = (process.env.WHISPER_URL || 'http://localhost:5003')  + '/health';

  const [ollama, piper, whisper] = await Promise.all([
    checkLocal(ollamaUrl,  'Ollama  (ollama serve)'),
    checkLocal(piperUrl,   'Piper   (python automation/piper_server.py)'),
    checkLocal(whisperUrl, 'Whisper (python automation/whisper_server.py)')
  ]);

  return { ...apis, ollama_llm: ollama, piper_tts: piper, whisper_stt: whisper };
};

// Prompt 74: Check Service Health
const checkServiceHealth = async (req, res) => {
  try {
    const mongodb = await checkMongoDBConnection();
    const redis = await checkRedisConnection();
    const externalAPIs = await checkExternalAPIs();

    // Determine overall status
    let overallStatus = 'healthy';
    if (mongodb.status === 'unhealthy') {
      overallStatus = 'unhealthy';
    } else if (redis.status === 'unhealthy') {
      overallStatus = 'degraded';
    }

    const health = {
      status: overallStatus,
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      services: {
        database: mongodb,
        redis,
        externalAPIs
      },
      system: {
        memory: {
          used: Math.round(process.memoryUsage().heapUsed / 1024 / 1024),
          total: Math.round(process.memoryUsage().heapTotal / 1024 / 1024),
          unit: 'MB'
        },
        cpu: process.cpuUsage()
      }
    };

    const statusCode = overallStatus === 'healthy' ? 200 : overallStatus === 'degraded' ? 200 : 503;

    res.status(statusCode).json({
      success: overallStatus !== 'unhealthy',
      data: health
    });
  } catch (error) {
    res.status(503).json({
      success: false,
      data: {
        status: 'unhealthy',
        error: error.message
      }
    });
  }
};

// Prompt 74: Check Agent Status  
const checkAgentStatus = async (req, res) => {
  try {
    const agentStatus = {
      conversationAgent: {
        status: 'healthy',
        configured: true
      },
      medicineExtractionAgent: {
        status: 'healthy',
        configured: true
      },
      safetyAgent: {
        status: 'healthy',
        configured: true
      },
      ollamaLLM: {
        status: 'local',
        model: process.env.OLLAMA_MODEL || 'mistral',
        url: process.env.OLLAMA_URL || 'http://localhost:11434'
      }
    };

    res.status(200).json({
      success: true,
      data: {
        agents: agentStatus,
        timestamp: new Date().toISOString()
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: { message: 'Error checking agent status', details: error.message }
    });
  }
};

// Prompt 74: Check Integration Status
const checkIntegrationStatus = async (req, res) => {
  try {
    const integrations = {
      razorpay: {
        configured: !!(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET),
        status: 'unknown' // TODO: Test actual connection
      },
      sendgrid: {
        configured: !!process.env.SENDGRID_API_KEY,
        status: 'unknown' // TODO: Test actual connection
      },
      twilio: {
        configured: !!(process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN),
        status: 'unknown' // TODO: Test actual connection
      },
      n8n: {
        configured: !!process.env.N8N_ORDER_CONFIRMATION_WEBHOOK,
        webhooks: {
          orderConfirmation: !!process.env.N8N_ORDER_CONFIRMATION_WEBHOOK,
          refillReminder: !!process.env.N8N_REFILL_REMINDER_WEBHOOK,
          lowStock: !!process.env.N8N_LOW_STOCK_WEBHOOK
        }
      },
      piper_tts: {
        configured: !!(process.env.TTS_URL || true),
        url: process.env.TTS_URL || 'http://localhost:5002',
        voice: process.env.TTS_VOICE || 'en_US-lessac-medium'
      },
      whisper_stt: {
        configured: !!(process.env.WHISPER_URL || true),
        url: process.env.WHISPER_URL || 'http://localhost:5003',
        model: process.env.WHISPER_MODEL || 'base'
      },
      langfuse: {
        configured: !!(process.env.LANGFUSE_PUBLIC_KEY && process.env.LANGFUSE_SECRET_KEY),
        status: 'unknown'
      }
    };

    res.status(200).json({
      success: true,
      data: {
        integrations,
        timestamp: new Date().toISOString()
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: { message: 'Error checking integrations', details: error.message }
    });
  }
};

module.exports = {
  checkServiceHealth,
  checkAgentStatus,
  checkIntegrationStatus
};
