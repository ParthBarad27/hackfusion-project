const mongoose = require('mongoose');

// Prompt 77: Chat Session Model & Service

const chatSessionSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  sessionId: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  conversationHistory: [{
    role: {
      type: String,
      enum: ['user', 'assistant'],
      required: true
    },
    content: {
      type: String,
      required: true
    },
    timestamp: {
      type: Date,
      default: Date.now
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {}
    }
  }],
  context: {
    currentOrder: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order'
    },
    extractedMedicines: [{
      name: String,
      quantity: Number,
      dosage: String,
      confidence: Number
    }],
    userPreferences: {
      type: mongoose.Schema.Types.Mixed,
      default: {}
    },
    deliveryAddress: {
      type: mongoose.Schema.Types.Mixed
    }
  },
  status: {
    type: String,
    enum: ['active', 'completed', 'abandoned', 'escalated'],
    default: 'active'
  },
  summary: {
    type: String
  },
  outcome: {
    orderPlaced: { type: Boolean, default: false },
    orderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order'
    },
    escalatedToHuman: { type: Boolean, default: false },
    escalationReason: String
  },
  startedAt: {
    type: Date,
    default: Date.now
  },
  endedAt: {
    type: Date
  },
  lastActivity: {
    type: Date,
    default: Date.now
  }
}, { timestamps: true });

// Index for finding active sessions
chatSessionSchema.index({ status: 1, lastActivity: -1 });

// Update last activity on any change
chatSessionSchema.pre('save', function(next) {
  if (this.isModified('conversationHistory') || this.isModified('context')) {
    this.lastActivity = Date.now();
  }
  next();
});

const ChatSession = mongoose.model('ChatSession', chatSessionSchema);

// Chat Session Service
class ChatSessionService {
  // Create new chat session
  async createSession(userId) {
    const sessionId = `chat_${userId}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    
    const session = await ChatSession.create({
      userId,
      sessionId,
      conversationHistory: [],
      context: {},
      status: 'active'
    });

    return session;
  }

  // Get active session for user
  async getActiveSession(userId) {
    const session = await ChatSession.findOne({
      userId,
      status: 'active'
    }).sort({ lastActivity: -1 });

    return session;
  }

  // Get session by ID
  async getSessionById(sessionId) {
    return await ChatSession.findOne({ sessionId });
  }

  // Add message to conversation
  async addMessage(sessionId, role, content, metadata = {}) {
    const session = await ChatSession.findOne({ sessionId });
    
    if (!session) {
      throw new Error('Session not found');
    }

    // Guard: content is required by the schema — skip saving empty/null messages
    const safeContent = (typeof content === 'string' ? content : String(content || '')).trim();
    if (!safeContent) {
      console.warn(`[ChatSessionService] Skipping empty content for role=${role} in session=${sessionId}`);
      return session;
    }

    session.conversationHistory.push({
      role,
      content: safeContent,
      timestamp: new Date(),
      metadata
    });

    session.lastActivity = new Date();
    await session.save();

    return session;
  }

  // Update session context
  async updateContext(sessionId, contextUpdates) {
    const session = await ChatSession.findOne({ sessionId });
    
    if (!session) {
      throw new Error('Session not found');
    }

    session.context = {
      ...session.context,
      ...contextUpdates
    };

    await session.save();
    return session;
  }

  // Mark session as completed
  async completeSession(sessionId, outcome = {}) {
    const session = await ChatSession.findOneAndUpdate(
      { sessionId },
      {
        status: 'completed',
        endedAt: new Date(),
        outcome: {
          ...outcome
        }
      },
      { new: true }
    );

    return session;
  }

  // Escalate to human
  async escalateSession(sessionId, reason) {
    const session = await ChatSession.findOneAndUpdate(
      { sessionId },
      {
        status: 'escalated',
        'outcome.escalatedToHuman': true,
        'outcome.escalationReason': reason,
        endedAt: new Date()
      },
      { new: true }
    );

    return session;
  }

  // Get conversation history for the chat model
  getChatMessages(session) {
    return session.conversationHistory.map(msg => ({
      role: msg.role,
      content: msg.content
    }));
  }

  // Clean up abandoned sessions (older than 24 hours with no activity)
  async cleanupAbandonedSessions() {
    const cutoffTime = new Date(Date.now() - 24 * 60 * 60 * 1000);
    
    const result = await ChatSession.updateMany(
      {
        status: 'active',
        lastActivity: { $lt: cutoffTime }
      },
      {
        status: 'abandoned',
        endedAt: new Date()
      }
    );

    return result;
  }

  // Get user's session history
  async getUserSessions(userId, limit = 10) {
    return await ChatSession.find({ userId })
      .sort({ createdAt: -1 })
      .limit(limit)
      .select('-conversationHistory'); // Exclude full conversation for list view
  }

  // Get session statistics
  async getSessionStats(userId = null) {
    const matchStage = userId ? { userId: mongoose.Types.ObjectId(userId) } : {};

    const stats = await ChatSession.aggregate([
      { $match: matchStage },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
          avgDuration: {
            $avg: {
              $subtract: ['$endedAt', '$startedAt']
            }
          }
        }
      }
    ]);

    return stats;
  }
}

module.exports = {
  ChatSession,
  ChatSessionService: new ChatSessionService()
};
