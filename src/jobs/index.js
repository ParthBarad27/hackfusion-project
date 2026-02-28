// Prompt 82: Scheduled Jobs Setup
const cron = require('node-cron');
const refillPredictionJob = require('./refillPredictionJob');
const lowStockJob = require('./lowStockJob');
const feedbackReminderJob = require('./feedbackReminderJob');
const sessionCleanupJob = require('./sessionCleanupJob');

// Job execution tracking
const jobStats = {
  refillPrediction: { lastRun: null, lastStatus: null, runCount: 0 },
  lowStock: { lastRun: null, lastStatus: null, runCount: 0 },
  feedbackReminder: { lastRun: null, lastStatus: null, runCount: 0 },
  sessionCleanup: { lastRun: null, lastStatus: null, runCount: 0 }
};

// Initialize all scheduled jobs
const initializeJobs = () => {
  console.log('⏰ Initializing scheduled jobs...');

  // Daily refill check - runs at 9:00 AM
  cron.schedule('0 9 * * *', async () => {
    console.log('\n📅 Scheduled: Daily refill prediction job');
    jobStats.refillPrediction.lastRun = new Date();
    jobStats.refillPrediction.runCount++;
    
    try {
      const result = await refillPredictionJob();
      jobStats.refillPrediction.lastStatus = result.success ? 'success' : 'failed';
    } catch (error) {
      jobStats.refillPrediction.lastStatus = 'failed';
      console.error('Refill prediction job error:', error);
    }
  }, {
    timezone: 'Asia/Kolkata' // Adjust to your timezone
  });

  // Daily low stock check - runs at 8:00 AM
  cron.schedule('0 8 * * *', async () => {
    console.log('\n📅 Scheduled: Daily low stock check job');
    jobStats.lowStock.lastRun = new Date();
    jobStats.lowStock.runCount++;
    
    try {
      const result = await lowStockJob();
      jobStats.lowStock.lastStatus = result.success ? 'success' : 'failed';
    } catch (error) {
      jobStats.lowStock.lastStatus = 'failed';
      console.error('Low stock job error:', error);
    }
  }, {
    timezone: 'Asia/Kolkata'
  });

  // Pending feedback reminder - runs at 10:00 AM
  cron.schedule('0 10 * * *', async () => {
    console.log('\n📅 Scheduled: Daily feedback reminder job');
    jobStats.feedbackReminder.lastRun = new Date();
    jobStats.feedbackReminder.runCount++;
    
    try {
      const result = await feedbackReminderJob();
      jobStats.feedbackReminder.lastStatus = result.success ? 'success' : 'failed';
    } catch (error) {
      jobStats.feedbackReminder.lastStatus = 'failed';
      console.error('Feedback reminder job error:', error);
    }
  }, {
    timezone: 'Asia/Kolkata'
  });

  // Clean up expired sessions - runs at midnight
  cron.schedule('0 0 * * *', async () => {
    console.log('\n📅 Scheduled: Daily session cleanup job');
    jobStats.sessionCleanup.lastRun = new Date();
    jobStats.sessionCleanup.runCount++;
    
    try {
      const result = await sessionCleanupJob();
      jobStats.sessionCleanup.lastStatus = result.success ? 'success' : 'failed';
    } catch (error) {
      jobStats.sessionCleanup.lastStatus = 'failed';
      console.error('Session cleanup job error:', error);
    }
  }, {
    timezone: 'Asia/Kolkata'
  });

  console.log('✅ Scheduled jobs initialized:');
  console.log('   - Refill prediction: Daily at 9:00 AM');
  console.log('   - Low stock check: Daily at 8:00 AM');
  console.log('   - Feedback reminder: Daily at 10:00 AM');
  console.log('   - Session cleanup: Daily at 12:00 AM (midnight)');
};

// Get job statistics (for admin dashboard)
const getJobStats = () => {
  return jobStats;
};

// Manually trigger a specific job (for testing or admin action)
const triggerJob = async (jobName) => {
  console.log(`🔧 Manually triggering job: ${jobName}`);
  
  try {
    let result;
    
    switch (jobName) {
      case 'refillPrediction':
        result = await refillPredictionJob();
        jobStats.refillPrediction.lastRun = new Date();
        jobStats.refillPrediction.lastStatus = result.success ? 'success' : 'failed';
        break;
        
      case 'lowStock':
        result = await lowStockJob();
        jobStats.lowStock.lastRun = new Date();
        jobStats.lowStock.lastStatus = result.success ? 'success' : 'failed';
        break;
        
      case 'feedbackReminder':
        result = await feedbackReminderJob();
        jobStats.feedbackReminder.lastRun = new Date();
        jobStats.feedbackReminder.lastStatus = result.success ? 'success' : 'failed';
        break;
        
      case 'sessionCleanup':
        result = await sessionCleanupJob();
        jobStats.sessionCleanup.lastRun = new Date();
        jobStats.sessionCleanup.lastStatus = result.success ? 'success' : 'failed';
        break;
        
      default:
        throw new Error(`Unknown job: ${jobName}`);
    }
    
    return result;
  } catch (error) {
    console.error(`Error triggering job ${jobName}:`, error);
    throw error;
  }
};

module.exports = {
  initializeJobs,
  getJobStats,
  triggerJob
};
