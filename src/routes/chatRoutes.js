const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const User = require('../models/User');
const { upload } = require('../middleware/upload');
const {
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
} = require('../controllers/chatController');
const { processSymptomConsultation } = require('../services/symptomConsultService');

// Prompt 81: Chat Routes

// ── Symptom Consultation (text-based medicine suggestion) ───────────
// POST /api/v1/chat/symptom-suggest
router.post('/symptom-suggest', protect, async (req, res) => {
  try {
    const { symptoms, age, allergies } = req.body;
    if (!symptoms || !age) {
      return res.status(400).json({ success: false, error: 'symptoms and age are required' });
    }

    let userCity = '';
    if (req.user?.id) {
      const me = await User.findById(req.user.id).select('address.city').lean();
      userCity = me?.address?.city || '';
    }

    const result = await processSymptomConsultation(symptoms, age, allergies || 'none', { userCity });
    return res.json({ success: true, data: result });
  } catch (err) {
    console.error('[SymptomConsult] Error:', err.message);
    return res.status(500).json({ success: false, error: err.message });
  }
});

// Start new chat session
router.post('/start', protect, startChat);

// Send text message
router.post('/message', protect, sendMessage);

// Stream chat response via SSE (groqApproch.md architecture)
// Streams tokens in real-time — lower RPM/TPM pressure, faster UX
router.post('/stream', protect, sendMessageStream);

// Send voice message (with transcription)
router.post('/voice', protect, sendVoiceMessage);

// Send image message
router.post('/image', protect, upload.single('image'), sendImageMessage);

// Get specific session
router.get('/session/:sessionId', protect, getSession);

// Get user's chat history
router.get('/history', protect, getChatHistory);

// Extract medicines from conversation
router.post('/session/:sessionId/extract', protect, extractMedicines);

// Run safety check
router.post('/session/:sessionId/safety', protect, checkSafety);

// Create order from chat
router.post('/session/:sessionId/order', protect, createOrderFromChat);

// End chat session
router.post('/session/:sessionId/end', protect, endChat);

// Escalate to human support
router.post('/session/:sessionId/escalate', protect, escalateToHuman);

module.exports = router;
