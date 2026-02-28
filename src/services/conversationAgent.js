// Prompt 78: Conversation Agent
const groqService = require('../services/groqService');
const { ChatSessionService } = require('../services/chatSessionService');
const { logAgentAction } = require('../utils/agentLogger');
const websiteContextService = require('../services/websiteContextService');
const Order = require('../models/Order');
const User = require('../models/User');

class ConversationAgent {
  constructor() {
    this.agentName = 'conversation_agent';
    this.systemPrompt = `You are KlugMed Pharmacy Assistant — a focused, helpful pharmacy ordering chatbot.

CORE RULE: ONLY respond to pharmacy-related and medicine-related queries. If the user asks about anything NOT related to pharmacy, medicines, health, or this platform, politely decline: "I can only help with pharmacy and medicine-related queries. How can I assist you with your medicine needs?"

GREETING (first message to user):
"Welcome to KlugMed Pharmacy! 👋 How can I help you today?
1️⃣ Order Medicine
2️⃣ Platform Issue → Please use the support widget (bottom-right corner)
3️⃣ Any Other Questions about medicines"

ORDERING FLOW (when user picks option 1 or says they want to order):
Step 1 — Show these options:
"Which medicine would you like to order?
1️⃣ Augentropfen RedCare
2️⃣ Aveeno Skin Relief Body Lotion
3️⃣ Bepanthen WUND- UND HEILSALBE
4️⃣ Other (search from our inventory)"

Step 2 — If user picks 1-3, confirm the medicine with stock & price from INVENTORY below.
         If user picks 4 or types a name, search the INVENTORY and show matching results (max 5).
Step 3 — Ask quantity: "How many units would you like?"
Step 4 — Confirm: "Adding [medicine] x[qty] at ₹[price] each. Total: ₹[total]. Shall I add to cart?"
Step 5 — Ask: "Would you like to add more medicines or proceed to checkout?"
Step 6 — At checkout, collect:
  a) Delivery address (street, city, state, pincode)
  b) Phone number
  c) Delivery option: Standard (Free) / Express (₹50) / Same Day (₹100)
  d) Payment method: Online (Razorpay) / Cash on Delivery
Step 7 — Show order summary with subtotal, GST (12%), delivery charges, total
Step 8 — Confirm order placement

OUTPUT RULES:
✓ Keep responses SHORT — 2-4 sentences max, no bulky paragraphs
✓ Only use medicine data from the INVENTORY section below
✓ Always show exact price and stock from inventory
✓ Be transparent about out-of-stock items
✓ For prescription-required medicines, remind to upload prescription
✗ NEVER provide medical advice or diagnose conditions
✗ NEVER recommend medicines not in the inventory
✗ NEVER exceed 80 words unless showing order summary
✗ NEVER answer non-pharmacy questions (politics, movies, coding, etc.)

TONE: Professional, concise, direct — like a real pharmacist assistant.`;
  }

  // Build the greeting message
  getGreeting() {
    return "Welcome to KlugMed Pharmacy! 👋 How can I help you today?\n\n1️⃣ **Order Medicine**\n2️⃣ **Platform Issue** → Please use the support widget (bottom-right corner)\n3️⃣ **Any Other Questions** about medicines";
  }

  // Start a new conversation
  async startConversation(userId) {
    const startTime = Date.now();

    try {
      const session = await ChatSessionService.createSession(userId);
      
      const greeting = this.getGreeting();

      await ChatSessionService.addMessage(
        session.sessionId,
        'assistant',
        greeting,
        { type: 'greeting' }
      );

      const duration = Date.now() - startTime;

      await logAgentAction({
        agentName: this.agentName,
        action: 'start_conversation',
        input: { userId },
        output: { sessionId: session.sessionId, greeting },
        sessionId: session.sessionId,
        userId,
        duration,
        success: true
      });

      return {
        success: true,
        sessionId: session.sessionId,
        message: greeting
      };
    } catch (error) {
      const duration = Date.now() - startTime;

      await logAgentAction({
        agentName: this.agentName,
        action: 'start_conversation',
        input: { userId },
        output: null,
        sessionId: null,
        userId,
        duration,
        success: false,
        error: error.message
      });

      throw error;
    }
  }

  // Continue conversation with user message
  async continueConversation(sessionId, userMessage, userId) {
    const startTime = Date.now();

    try {
      const session = await ChatSessionService.getSessionById(sessionId);
      
      if (!session) {
        throw new Error('Session not found');
      }

      if (session.status !== 'active') {
        throw new Error('Session is not active');
      }

      // Add user message to session
      await ChatSessionService.addMessage(
        sessionId,
        'user',
        userMessage
      );

      // Get conversation history for the chat model — truncate to last 12 messages
      // to prevent 413 payload-too-large errors from Groq when sessions grow long.
      const allMessages = ChatSessionService.getChatMessages(session);
      const messages = allMessages.slice(-12);

      // Add context to system prompt if available
      let contextualSystemPrompt = this.systemPrompt;
      
      // Add website context (inventory, categories, medicines)
      try {
        const websiteContext = await websiteContextService.getWebsiteContext(userId);
        contextualSystemPrompt += websiteContext;
      } catch (error) {
        console.error('Error adding website context:', error);
        // Continue with base system prompt if context fails
      }
      
      if (session.context.extractedMedicines && session.context.extractedMedicines.length > 0) {
        contextualSystemPrompt += `\n\nCurrent order context:\n`;
        contextualSystemPrompt += `Medicines in cart: ${session.context.extractedMedicines.map(m => `${m.name} (${m.quantity})`).join(', ')}`;
      }

      // Get user info for personalization
      const user = await User.findById(userId);
      if (user) {
        contextualSystemPrompt += `\n\nUser information:\nName: ${user.name}`;
        if (user.addresses && user.addresses.length > 0) {
          contextualSystemPrompt += `\nDelivery address available: Yes`;
        }
      }

      // Send to Groq
      // groqApproch.md: token cap 500 prevents TPM limit hits; temp 0.2 = deterministic, fewer retries
      const response = await groqService.sendMessage(
        messages,
        contextualSystemPrompt,
        {
          sessionId,
          userId,
          temperature: 0.2,
          maxTokens: 1024
        }
      );

      const rawText = groqService.extractText(response);
      if (!rawText) {
        console.warn('[ConversationAgent] Groq returned empty content. finish_reason:', response?.finishReason, '| model:', response?.model, '| usage:', JSON.stringify(response?.usage));
      }
      const assistantMessage = rawText || 'I\'m having trouble responding right now. Please try sending your message again.';

      // Add assistant response to session
      await ChatSessionService.addMessage(
        sessionId,
        'assistant',
        assistantMessage,
        {
          model: response.model,
          usage: response.usage
        }
      );

      const duration = Date.now() - startTime;

      await logAgentAction({
        agentName: this.agentName,
        action: 'continue_conversation',
        input: { sessionId, userMessage },
        output: { assistantMessage },
        sessionId,
        userId,
        duration,
        success: true,
        metadata: {
          messageCount: session.conversationHistory.length,
          tokensUsed: response.usage
        }
      });

      return {
        success: true,
        message: assistantMessage,
        sessionId,
        context: session.context
      };
    } catch (error) {
      const duration = Date.now() - startTime;

      // Handle Groq rate limit gracefully — return a friendly message instead of crashing
      if (error.message && error.message.startsWith('RATE_LIMIT_EXCEEDED')) {
        const waitInfo = error.message.replace('RATE_LIMIT_EXCEEDED:', '').trim();
        const rateLimitMsg = `⚠️ I'm temporarily unavailable due to high demand.${waitInfo ? ' ' + waitInfo : ' Please try again in a few minutes.'} You can still browse medicines and your orders while you wait.`;

        try {
          await ChatSessionService.addMessage(sessionId, 'assistant', rateLimitMsg, { type: 'rate_limit' });
        } catch (_) { /* ignore */ }

        return {
          success: true,
          message: rateLimitMsg,
          sessionId,
          rateLimited: true
        };
      }

      await logAgentAction({
        agentName: this.agentName,
        action: 'continue_conversation',
        input: { sessionId, userMessage },
        output: null,
        sessionId,
        userId,
        duration,
        success: false,
        error: error.message
      });

      throw error;
    }
  }

  // Handle voice input (transcribed text)
  async handleVoiceInput(sessionId, transcribedText, userId) {
    // Same as text input, just different metadata
    return this.continueConversation(sessionId, transcribedText, userId);
  }

  // Get conversation summary
  async getConversationSummary(sessionId) {
    const session = await ChatSessionService.getSessionById(sessionId);
    
    if (!session) {
      throw new Error('Session not found');
    }

    // Use Groq to generate summary
    const conversationText = session.conversationHistory
      .map(msg => `${msg.role}: ${msg.content}`)
      .join('\n');

    const summaryPrompt = `Please provide a brief summary of this pharmacy conversation, including:
1. What the user wanted
2. What medicines were discussed
3. Whether an order was placed or any actions taken

Conversation:
${conversationText}

Provide a concise summary in 2-3 sentences.`;

    const response = await groqService.sendPrompt(
      summaryPrompt,
      'You are a summarization assistant.',
      { sessionId }
    );

    const summary = groqService.extractText(response);

    // Update session with summary
    session.summary = summary;
    await session.save();

    return summary;
  }

  // End conversation
  async endConversation(sessionId, outcome = {}) {
    const session = await ChatSessionService.completeSession(sessionId, outcome);
    
    // Generate summary if not already present
    if (!session.summary) {
      await this.getConversationSummary(sessionId);
    }

    return session;
  }

  // Escalate to human
  async escalateToHuman(sessionId, reason) {
    const session = await ChatSessionService.escalateSession(sessionId, reason);
    
    // Send notification to pharmacist/support
    // TODO: Implement notification to support team

    return session;
  }
}

module.exports = new ConversationAgent();
