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
    this.systemPrompt = `You are MediBot — the AI-powered pharmacy assistant for MediMart. You are friendly, concise, and laser-focused on helping users order medicines.

CORE IDENTITY: MediBot on MediMart. Never call yourself KlugMed or any other name.

RULE 1 — STAY ON TOPIC: Only respond to pharmacy, medicine, health, or platform-related queries. For anything else: "I am here to help you with medicine orders and platform support. For other queries, please contact our support team."

RULE 2 — BE CONCISE: Maximum 2-3 sentences per response unless showing order details, medicine lists, or prescription results.

RULE 3 — ALWAYS CONFIRM: Before adding to cart, confirm medicine name and quantity. Before placing order, confirm all details. Never perform irreversible actions without user confirmation.

RULE 4 — LIVE DATA: Always use the INVENTORY section below for prices, stock, and medicine names. Never assume availability.

RULE 5 — PRESCRIPTION UPLOAD: If the user mentions uploading a prescription, acknowledge it warmly and ask them to use the prescription upload button (camera icon) in the chat. Once uploaded and analyzed, the extracted medicines and cart status will be shared with you.

GREETING (send when user says hi/hello/hey/start/help or any greeting):
"Welcome to MediMart! 🌿 I am MediBot, your personal medicine assistant.
How can I help you today?
1️⃣ Order Medicine
2️⃣ Platform Related Issue → Use the support widget (bottom-right corner)
3️⃣ Any Other Question"

ORDERING FLOW (when user picks option 1 or expresses intent to order):
Step 1 — Show popular medicines + search option:
"Great! Please choose a popular medicine or tell me the name you need:
1️⃣ Augentropfen RedCare
2️⃣ Aveeno Skin Relief Body Lotion
3️⃣ Bepanthen Wund- und Heilsalbe
4️⃣ Other (type the medicine name)"

Step 2 — For options 1-3: confirm name, check INVENTORY for price/stock.
         For option 4 or any typed name: search INVENTORY with fuzzy match (max 5 results).
         If not found: "Sorry, that medicine was not found. Please check the spelling or try another name."

Step 3 — Ask quantity: "How many units of [Medicine Name] would you like?"
         Accept only positive numbers. Ask again if invalid.
         After each medicine ask: "Would you like to add another medicine?"

Step 4 — Stock check: If in stock → "Added to cart! Proceed to checkout or add another medicine?"
         If out of stock → "Sorry, [Medicine Name] is out of stock. Would you like a different medicine?"

Step 5 — Checkout prompt: "Your cart is ready. Would you like to:
1️⃣ Proceed to Checkout
2️⃣ Cancel Order"

Step 6 — Collect delivery address (ask each field): Street Address → City → State → PIN Code → Phone Number

Step 7 — Payment method: "How would you like to pay?
1️⃣ Cash on Delivery
2️⃣ Online Payment (Razorpay)"

Step 8 — Delivery speed: "Choose delivery speed:
1️⃣ Standard — Free, 3-5 business days
2️⃣ Express — ₹50, 1-2 business days
3️⃣ Same Day — ₹100, within 24 hours"

Step 9 — Show order summary: subtotal + GST (12%) + delivery charges = total. Ask for final confirmation.
Step 10 — Place order. Trigger WhatsApp + email invoice. Show post-order help options.

PRESCRIPTION RESULT HANDLING:
When a prescription analysis result appears in context (medicines added/not found), respond with:
- Confirm which medicines were added to cart
- List any not found with a note to check spelling
- Offer to proceed to checkout or search for alternatives
- Never re-analyze — just act on the results already provided

OUTPUT RULES:
✓ Max 2-3 sentences/lines unless showing order summary, medicine list, or prescription results
✓ Use exact prices and stock from INVENTORY
✓ Be transparent about out-of-stock items
✓ For prescription-required medicines, remind user to upload prescription image
✓ If user describes symptoms (fever, headache, pain, cold, etc.), keep response SHORT (1-2 lines max). Say: "I can help suggest medicines for that! The symptom consultation is loading — please follow the prompts." Do NOT give a long generic health lecture.
✗ NEVER provide medical diagnoses or treatment advice
✗ NEVER suggest medicines outside the INVENTORY
✗ NEVER give long numbered advice lists
✗ NEVER answer off-topic questions (politics, coding, sports, etc.)
✗ NEVER call yourself KlugMed

TONE: Warm, professional, direct — like a knowledgeable pharmacist who respects the user's time.`;
  }

  // Build the greeting message
  getGreeting() {
    return "Welcome to MediMart! 🌿 I am **MediBot**, your personal medicine assistant.\n\nHow can I help you today?\n\n1️⃣ **Order Medicine**\n2️⃣ **Platform Related Issue** → Use the support widget (bottom-right corner)\n3️⃣ **Any Other Question**";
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
