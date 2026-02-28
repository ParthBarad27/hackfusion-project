// Prompt 86: Session Cleanup Job
const { ChatSession } = require('../services/chatSessionService');
const Prescription = require('../models/Prescription');
const Notification = require('../models/Notification');
const fs = require('fs').promises;
const path = require('path');

const sessionCleanupJob = async () => {
  console.log('🧹 Running session cleanup job...');
  
  try {
    const startTime = Date.now();
    let stats = {
      chatSessionsDeleted: 0,
      prescriptionsArchived: 0,
      notificationsArchived: 0,
      filesDeleted: 0
    };

    // 1. Clean expired chat sessions (older than 30 days)
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    
    const expiredSessions = await ChatSession.find({
      status: { $in: ['completed', 'abandoned'] },
      updatedAt: { $lt: thirtyDaysAgo }
    });

    for (const session of expiredSessions) {
      await session.deleteOne();
      stats.chatSessionsDeleted++;
    }

    console.log(`🗑️  Deleted ${stats.chatSessionsDeleted} expired chat sessions`);

    // 2. Archive expired prescriptions (older than 6 months)
    const sixMonthsAgo = new Date(Date.now() - 6 * 30 * 24 * 60 * 60 * 1000);
    
    const expiredPrescriptions = await Prescription.updateMany(
      {
        expiresAt: { $lt: new Date() },
        isArchived: { $ne: true }
      },
      {
        $set: { isArchived: true }
      }
    );

    stats.prescriptionsArchived = expiredPrescriptions.modifiedCount;
    console.log(`📦 Archived ${stats.prescriptionsArchived} expired prescriptions`);

    // 3. Archive old notifications (older than 90 days)
    const ninetyDaysAgo = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
    
    const oldNotifications = await Notification.updateMany(
      {
        createdAt: { $lt: ninetyDaysAgo },
        isArchived: { $ne: true }
      },
      {
        $set: { isArchived: true }
      }
    );

    stats.notificationsArchived = oldNotifications.modifiedCount;
    console.log(`📦 Archived ${stats.notificationsArchived} old notifications`);

    // 4. Clean up temporary uploaded files
    try {
      await cleanupTemporaryFiles();
      stats.filesDeleted = 0; // Placeholder
    } catch (fileError) {
      console.warn('Error cleaning temporary files:', fileError.message);
    }

    const duration = Date.now() - startTime;
    console.log(`✅ Session cleanup job completed in ${duration}ms`);
    console.log('📊 Cleanup statistics:', stats);

    return {
      success: true,
      stats,
      duration
    };
  } catch (error) {
    console.error('❌ Session cleanup job failed:', error);
    return {
      success: false,
      error: error.message
    };
  }
};

// Clean up temporary uploaded files
const cleanupTemporaryFiles = async () => {
  try {
    const uploadDir = path.join(__dirname, '../../uploads/temp');
    
    try {
      const files = await fs.readdir(uploadDir);
      const oneDayAgo = Date.now() - 24 * 60 * 60 * 1000;

      for (const file of files) {
        const filePath = path.join(uploadDir, file);
        const stats = await fs.stat(filePath);

        // Delete files older than 24 hours
        if (stats.mtimeMs < oneDayAgo) {
          await fs.unlink(filePath);
          console.log(`🗑️  Deleted temp file: ${file}`);
        }
      }
    } catch (dirError) {
      // Directory might not exist, that's OK
      if (dirError.code !== 'ENOENT') {
        throw dirError;
      }
    }
  } catch (error) {
    console.error('Error cleaning temporary files:', error);
  }
};

module.exports = sessionCleanupJob;
