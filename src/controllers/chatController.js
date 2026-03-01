// Prompt 81: Chat Controller with Voice Support
const conversationAgent = require('../services/conversationAgent');
const medicineExtractionAgent = require('../services/medicineExtractionAgent');
const safetyAgent = require('../services/safetyAgent');
const { ChatSessionService } = require('../services/chatSessionService');
const groqService = require('../services/groqService');
const { synthesizeSpeech } = require('../services/ollamaTTSService');
const websiteContextService = require('../services/websiteContextService');
const Order = require('../models/Order');
const Medicine = require('../models/Medicine');
const { successResponse, errorResponse } = require('../utils/responseHandler');

// Start new chat session
const startChat = async (req, res) => {
  try {
    const userId = req.user.id;

    // Check if user has active session
    let session = await ChatSessionService.getActiveSession(userId);

    if (session) {
      // Return existing session
      return successResponse(res, {
        sessionId: session.sessionId,
        message: 'Continuing your existing conversation. How can I help you?',
        isExisting: true
      }, 'Active session found');
    }

    // Start new session
    const result = await conversationAgent.startConversation(userId);

    successResponse(res, result, 'Chat session started', 201);
  } catch (error) {
    errorResponse(res, error.message);
  }
};

// Send message to chat
const sendMessage = async (req, res) => {
  try {
    const { sessionId, message } = req.body;
    const userId = req.user.id;

    if (!sessionId || !message) {
      return errorResponse(res, 'Session ID and message are required', 400);
    }

    // Continue conversation
    const result = await conversationAgent.continueConversation(
      sessionId,
      message,
      userId
    );

    // Skip medicine extraction if the main call was already rate-limited
    // (avoids firing a second Groq call that will also fail)
    if (!result.rateLimited) {
    try {
      // Try to extract medicines from the message
      const extraction = await medicineExtractionAgent.extractFromText(
        message,
        sessionId,
        userId
      );

      // If medicines were extracted, update session context
      if (extraction.medicines && extraction.medicines.length > 0) {
        const session = await ChatSessionService.getSessionById(sessionId);
        
        // Merge with existing extracted medicines
        const existingMedicines = session.context.extractedMedicines || [];
        const allMedicines = [...existingMedicines, ...extraction.medicines];

        await ChatSessionService.updateContext(sessionId, {
          extractedMedicines: allMedicines
        });

        try {
          // Run safety check on all medicines
          const userContext = await safetyAgent.getUserContext(userId);
          const safetyCheck = await safetyAgent.checkOrderSafety(
            allMedicines,
            userContext,
            sessionId,
            userId
          );

          result.extractedMedicines = allMedicines;
          result.safetyAssessment = safetyCheck.assessment;
        } catch (safetyError) {
          console.error('Safety check error:', safetyError.message);
          // Continue without safety check - don't fail the request
          result.extractedMedicines = allMedicines;
        }
      }
    } catch (extractionError) {
      console.error('Medicine extraction error:', extractionError.message);
      // Continue without extraction - don't fail the request
    }
    } // end rate-limit guard

    successResponse(res, result, 'Message sent');
  } catch (error) {
    errorResponse(res, error.message);
  }
};

// Handle voice input
const sendVoiceMessage = async (req, res) => {
  try {
    const { sessionId, transcribedText, audioMetadata } = req.body;
    const userId = req.user.id;

    if (!sessionId || !transcribedText) {
      return errorResponse(res, 'Session ID and transcribed text are required', 400);
    }

    // Process the same as text message
    const result = await conversationAgent.handleVoiceInput(
      sessionId,
      transcribedText,
      userId
    );

    try {
      // Extract medicines
      const extraction = await medicineExtractionAgent.extractFromText(
        transcribedText,
        sessionId,
        userId
      );

      if (extraction.medicines && extraction.medicines.length > 0) {
        const session = await ChatSessionService.getSessionById(sessionId);
        const existingMedicines = session.context.extractedMedicines || [];
        const allMedicines = [...existingMedicines, ...extraction.medicines];

        await ChatSessionService.updateContext(sessionId, {
          extractedMedicines: allMedicines
        });

        result.extractedMedicines = allMedicines;
      }
    } catch (extractionError) {
      console.error('Medicine extraction error in voice:', extractionError.message);
      // Continue without extraction - don't fail the request
    }

    // Synthesize the response text to speech using Piper TTS
    let audioBuffer = null;
    let voiceEnabled = false;

    if (result.message) {
      try {
        audioBuffer = await synthesizeSpeech(
          result.message,
          process.env.TTS_VOICE || 'en_US-lessac-medium',
          1.0
        );
        voiceEnabled = true;
      } catch (ttsError) {
        console.error('Piper TTS synthesis failed (falling back to text):', ttsError.message);
      }
    }

    if (voiceEnabled && audioBuffer) {
      // Return WAV audio with the text in a header so the frontend can also show it
      res.set({
        'Content-Type': 'audio/wav',
        'Content-Length': audioBuffer.length,
        'X-Response-Text': encodeURIComponent(result.message || ''),
        'X-Session-Id': sessionId,
        'X-Voice-Enabled': 'true'
      });
      return res.status(200).send(audioBuffer);
    }

    // Fallback: Piper offline or no message — return JSON as usual
    result.voiceEnabled = false;
    result.audioMetadata = audioMetadata;

    successResponse(res, result, 'Voice message processed');
  } catch (error) {
    errorResponse(res, error.message);
  }
};

// Handle image upload in chat
const sendImageMessage = async (req, res) => {
  try {
    const { sessionId, message } = req.body;
    const userId = req.user.id;

    if (!sessionId || !req.file) {
      return errorResponse(res, 'Session ID and image file are required', 400);
    }

    // Add user message about image
    const userMessage = message || 'Image sent';
    await ChatSessionService.addMessage(
      sessionId,
      'user',
      userMessage,
      {
        type: 'image',
        fileName: req.file.originalname,
        fileUrl: `/uploads/${req.file.path.split('uploads/')[1]}`
      }
    );

    // Process image with conversationAgent
    const result = await conversationAgent.continueConversation(
      sessionId,
      `User uploaded an image: ${req.file.originalname}. ${userMessage}`,
      userId
    );

    successResponse(res, result, 'Image message processed');
  } catch (error) {
    console.error('Image message error:', error);
    errorResponse(res, error.message);
  }
};

// Get chat session details
const getSession = async (req, res) => {
  try {
    const { sessionId } = req.params;
    const userId = req.user.id;

    const session = await ChatSessionService.getSessionById(sessionId);

    if (!session) {
      return errorResponse(res, 'Session not found', 404);
    }

    // Verify session belongs to user
    if (session.userId.toString() !== userId.toString()) {
      return errorResponse(res, 'Unauthorized', 403);
    }

    successResponse(res, session, 'Session retrieved');
  } catch (error) {
    errorResponse(res, error.message);
  }
};

// Get user's chat history
const getChatHistory = async (req, res) => {
  try {
    const userId = req.user.id;
    const { limit = 10 } = req.query;

    const sessions = await ChatSessionService.getUserSessions(userId, parseInt(limit));

    successResponse(res, {
      sessions,
      count: sessions.length
    }, 'Chat history retrieved');
  } catch (error) {
    errorResponse(res, error.message);
  }
};

// Extract medicines from current conversation
const extractMedicines = async (req, res) => {
  try {
    const { sessionId } = req.params;
    const userId = req.user.id;

    const session = await ChatSessionService.getSessionById(sessionId);

    if (!session) {
      return errorResponse(res, 'Session not found', 404);
    }

    if (session.userId.toString() !== userId.toString()) {
      return errorResponse(res, 'Unauthorized', 403);
    }

    // Get all user messages from the conversation
    const userMessages = session.conversationHistory
      .filter(msg => msg.role === 'user')
      .map(msg => msg.content)
      .join('\n');

    // Extract medicines
    const extraction = await medicineExtractionAgent.extractFromText(
      userMessages,
      sessionId,
      userId
    );

    // Update session context
    await ChatSessionService.updateContext(sessionId, {
      extractedMedicines: extraction.medicines
    });

    successResponse(res, {
      medicines: extraction.medicines,
      sessionId
    }, 'Medicines extracted');
  } catch (error) {
    errorResponse(res, error.message);
  }
};

// Run safety check on extracted medicines
const checkSafety = async (req, res) => {
  try {
    const { sessionId } = req.params;
    const userId = req.user.id;

    const session = await ChatSessionService.getSessionById(sessionId);

    if (!session) {
      return errorResponse(res, 'Session not found', 404);
    }

    if (session.userId.toString() !== userId.toString()) {
      return errorResponse(res, 'Unauthorized', 403);
    }

    const medicines = session.context.extractedMedicines || [];

    if (medicines.length === 0) {
      return errorResponse(res, 'No medicines found in session', 400);
    }

    // Get user context
    const userContext = await safetyAgent.getUserContext(userId);

    // Run safety check
    const safetyCheck = await safetyAgent.checkOrderSafety(
      medicines,
      userContext,
      sessionId,
      userId
    );

    // Check fulfillment
    const fulfillment = await safetyAgent.assessFulfillment(
      medicines,
      safetyCheck.assessment,
      !!session.context.prescriptionId
    );

    successResponse(res, {
      safetyAssessment: safetyCheck.assessment,
      fulfillment,
      medicines
    }, 'Safety check completed');
  } catch (error) {
    errorResponse(res, error.message);
  }
};

// Create order from chat session
const createOrderFromChat = async (req, res) => {
  try {
    const { sessionId } = req.params;
    const { deliveryAddress, prescriptionId } = req.body;
    const userId = req.user.id;

    const session = await ChatSessionService.getSessionById(sessionId);

    if (!session) {
      return errorResponse(res, 'Session not found', 404);
    }

    if (session.userId.toString() !== userId.toString()) {
      return errorResponse(res, 'Unauthorized', 403);
    }

    const medicines = session.context.extractedMedicines || [];

    if (medicines.length === 0) {
      return errorResponse(res, 'No medicines in cart', 400);
    }

    // Run safety check first
    const userContext = await safetyAgent.getUserContext(userId);
    const safetyCheck = await safetyAgent.checkOrderSafety(
      medicines,
      userContext,
      sessionId,
      userId
    );

    const fulfillment = await safetyAgent.assessFulfillment(
      medicines,
      safetyCheck.assessment,
      !!prescriptionId
    );

    if (!fulfillment.canFulfill) {
      return errorResponse(res, `Cannot fulfill order: ${fulfillment.reasons.join(', ')}`, 400);
    }

    // Calculate total — resolve medicineId from DB if not already stored
    let totalAmount = 0;
    const orderMedicines = [];

    for (const med of medicines) {
      let medicineId = med.medicineId;
      let price = med.price;

      // If no medicineId stored, look up by name (fuzzy match)
      if (!medicineId) {
        const dbMedicine = await Medicine.findOne({
          name: { $regex: med.name, $options: 'i' }
        }).select('_id price stock').lean();

        if (!dbMedicine) {
          return errorResponse(res, `Medicine "${med.name}" not found in database`, 400);
        }

        if (dbMedicine.stock !== undefined && dbMedicine.stock <= 0) {
          return errorResponse(res, `Medicine "${med.name}" is out of stock`, 400);
        }

        medicineId = dbMedicine._id;
        price = price || dbMedicine.price || 0;
      }

      const quantity = med.quantity || 1;
      const subtotal = price * quantity;

      orderMedicines.push({
        medicine: medicineId,
        quantity,
        price,
        subtotal
      });

      totalAmount += subtotal;
    }

    // Create order
    const order = await Order.create({
      user: userId,
      medicines: orderMedicines,
      totalAmount,
      deliveryAddress: deliveryAddress || session.context.deliveryAddress,
      prescription: prescriptionId,
      status: fulfillment.requiresPharmacistReview ? 'pending' : 'confirmed',
      paymentStatus: 'pending',
      chatSession: session._id,
      safetyCheckPassed: safetyCheck.assessment.overallRisk !== 'critical',
      safetyAssessment: safetyCheck.assessment
    });

    // Update session
    await ChatSessionService.updateContext(sessionId, {
      currentOrder: order._id
    });

    await ChatSessionService.completeSession(sessionId, {
      orderPlaced: true,
      orderId: order._id
    });

    successResponse(res, {
      order,
      requiresPharmacistReview: fulfillment.requiresPharmacistReview,
      safetyAssessment: safetyCheck.assessment
    }, 'Order created from chat', 201);
  } catch (error) {
    errorResponse(res, error.message);
  }
};

// End chat session
const endChat = async (req, res) => {
  try {
    const { sessionId } = req.params;
    const userId = req.user.id;

    const session = await ChatSessionService.getSessionById(sessionId);

    if (!session) {
      return errorResponse(res, 'Session not found', 404);
    }

    if (session.userId.toString() !== userId.toString()) {
      return errorResponse(res, 'Unauthorized', 403);
    }

    const outcome = {
      orderPlaced: !!session.context.currentOrder,
      orderId: session.context.currentOrder
    };

    let summary = '';
    try {
      const endedSession = await conversationAgent.endConversation(sessionId, outcome);
      summary = endedSession.summary || '';
    } catch (endErr) {
      // If LLM summary generation fails, still mark session completed
      console.warn('Failed to generate session summary:', endErr.message);
      await ChatSessionService.completeSession(sessionId, outcome);
    }

    successResponse(res, {
      sessionId,
      summary,
      outcome
    }, 'Chat session ended');
  } catch (error) {
    errorResponse(res, error.message);
  }
};

// Escalate to human support
const escalateToHuman = async (req, res) => {
  try {
    const { sessionId } = req.params;
    const { reason } = req.body;
    const userId = req.user.id;

    const session = await ChatSessionService.getSessionById(sessionId);

    if (!session) {
      return errorResponse(res, 'Session not found', 404);
    }

    if (session.userId.toString() !== userId.toString()) {
      return errorResponse(res, 'Unauthorized', 403);
    }

    const escalatedSession = await conversationAgent.escalateToHuman(
      sessionId,
      reason || 'User requested human assistance'
    );

    successResponse(res, {
      sessionId,
      status: 'escalated',
      message: 'Your conversation has been escalated to our support team. They will contact you shortly.'
    }, 'Session escalated');
  } catch (error) {
    errorResponse(res, error.message);
  }
};

/**
 * POST /api/v1/chat/stream
 * Streaming chat using Server-Sent Events (SSE).
 * Based on groqApproch.md: streams tokens as they generate instead of waiting for full response.
 * - Keeps a single long-lived connection open (no repeated short requests burning RPM)
 * - UX feels faster; partial tokens rendered in real-time
 * - token cap 500 + temperature 0.2 (groqApproch.md rate-limit prevention)
 *
 * Client usage:
 *   const es = new EventSource('/api/v1/chat/stream');  // SSE GET not suitable for POST body
 *   OR use fetch with ReadableStream:
 *   const res = await fetch('/api/v1/chat/stream', { method:'POST', headers:{...}, body: JSON.stringify({sessionId, message}) })
 *   const reader = res.body.getReader();
 *
 * Event format:
 *   data: {"type":"delta","content":"token text"}\n\n
 *   data: {"type":"done","fullText":"...","usage":{...}}\n\n
 *   data: {"type":"error","message":"..."}\n\n
 */
const sendMessageStream = async (req, res) => {
  const { sessionId, message, language } = req.body;
  const userId = req.user.id;

  if (!sessionId || !message) {
    return res.status(400).json({ success: false, message: 'sessionId and message are required' });
  }

  // Set SSE headers — groqApproch.md: keepalive streaming connection
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no'); // nginx: disable buffering
  res.flushHeaders();

  const sendEvent = (obj) => {
    if (!res.writableEnded) {
      res.write(`data: ${JSON.stringify(obj)}\n\n`);
    }
  };

  try {
    const session = await ChatSessionService.getSessionById(sessionId);
    if (!session) {
      sendEvent({ type: 'error', message: 'Session not found' });
      return res.end();
    }
    if (session.status !== 'active') {
      sendEvent({ type: 'error', message: 'Session is not active' });
      return res.end();
    }

    // Save user message to session
    await ChatSessionService.addMessage(sessionId, 'user', message);

    // Build messages array — truncate to last 12 messages to avoid 413 from Groq
    const allMessages = ChatSessionService.getChatMessages(session);
    const messages = allMessages.slice(-12);

    // Build contextual system prompt (same as conversationAgent — RAG context injection)
    // groqApproch.md: RAG keeps prompt tokens small (only relevant context, not full DB)
    let systemPrompt = conversationAgent.systemPrompt;

    // Multilingual: instruct LLM to respond in the user's chosen language
    const LANG_MAP = { hi: 'Hindi (हिन्दी)', mr: 'Marathi (मराठी)', en: 'English' };
    const responseLang = LANG_MAP[language] || LANG_MAP.en;
    systemPrompt += `\n\nIMPORTANT: Always respond in ${responseLang}. All your replies, greetings, questions, confirmations, and instructions must be in ${responseLang}.`;

    try {
      const websiteContext = await websiteContextService.getWebsiteContext(userId);
      systemPrompt += websiteContext;
    } catch (_) { /* non-fatal */ }
    if (session.context?.extractedMedicines?.length > 0) {
      systemPrompt += `\n\nCurrent order context:\nMedicines in cart: ${session.context.extractedMedicines.map(m => `${m.name} (${m.quantity})`).join(', ')}`;
    }

    // groqApproch.md: maxSteps guard — track step count in session context
    // Using Ollama locally (no cloud RPM/TPM limits), so raise the cap to 100
    const stepCount = (session.context?.streamSteps || 0) + 1;
    if (stepCount > 100) {
      sendEvent({ type: 'error', message: 'Conversation limit reached. Please start a new session.' });
      return res.end();
    }
    await ChatSessionService.updateContext(sessionId, { streamSteps: stepCount });

    let fullText = '';

    await groqService.streamMessage(
      messages,
      systemPrompt,
      {
        sessionId,
        userId,
        // groqApproch.md: cap at 500 tokens to stay within TPM limits
        maxTokens: 500,
        // groqApproch.md: low temperature = deterministic, fewer retries
        temperature: 0.2
      },
      // onChunk
      (delta) => {
        fullText += delta;
        sendEvent({ type: 'delta', content: delta });
      },
      // onComplete
      async (text, usage) => {
        fullText = text;
        // Save assistant response to session
        try {
          await ChatSessionService.addMessage(sessionId, 'assistant', fullText, { usage, streamed: true });
        } catch (_) { /* don't block response */ }
        sendEvent({ type: 'done', fullText, usage });
        res.end();
      },
      // onError
      (err) => {
        if (err.message?.startsWith('RATE_LIMIT_EXCEEDED')) {
          const msg = '⚠️ I\'m temporarily unavailable due to high demand. Please wait a moment and try again.';
          sendEvent({ type: 'rate_limit', message: msg });
        } else {
          sendEvent({ type: 'error', message: err.message || 'Stream error' });
        }
        if (!res.writableEnded) res.end();
      }
    );
  } catch (error) {
    sendEvent({ type: 'error', message: error.message || 'Unexpected error' });
    if (!res.writableEnded) res.end();
  }
};

module.exports = {
  startChat,
  sendMessage,
  sendVoiceMessage,
  sendImageMessage,
  getSession,
  getChatHistory,
  extractMedicines,
  checkSafety,
  createOrderFromChat,
  endChat,
  escalateToHuman,
  sendMessageStream
};
