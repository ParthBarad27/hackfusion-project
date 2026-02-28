// Prompt 85: Feedback Reminder Job
const Order = require('../models/Order');
const Feedback = require('../models/Feedback');
const notificationService = require('../services/notificationService');

const feedbackReminderJob = async () => {
  console.log('💬 Running feedback reminder job...');
  
  try {
    const startTime = Date.now();
    let remindersCreated = 0;

    // Find orders delivered 4-5 days ago
    const fourDaysAgo = new Date(Date.now() - 4 * 24 * 60 * 60 * 1000);
    const fiveDaysAgo = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000);

    const deliveredOrders = await Order.find({
      status: 'delivered',
      deliveredAt: {
        $gte: fiveDaysAgo,
        $lte: fourDaysAgo
      }
    }).populate('user medicines.medicine');

    console.log(`Found ${deliveredOrders.length} orders needing feedback`);

    for (const order of deliveredOrders) {
      try {
        // Check if feedback already submitted for this order
        const existingFeedback = await Feedback.findOne({
          orderId: order._id
        });

        if (existingFeedback) {
          console.log(`Feedback already submitted for order ${order._id}`);
          continue;
        }

        // Check if reminder already sent
        // TODO: Track feedback reminders to avoid duplicates
        
        // Get medicine names
        const medicineNames = order.medicines
          .filter(item => item.medicine)
          .map(item => item.medicine.name)
          .join(', ');

        // Send reminder via email/WhatsApp
        await notificationService.sendNotification(order.user._id, {
          type: 'feedback_request',
          title: 'How are you feeling?',
          message: `We'd love to hear how ${medicineNames} worked for you. Please share your feedback.`,
          data: {
            orderId: order._id,
            medicineNames,
            deliveredAt: order.deliveredAt
          }
        });

        // Create in-app notification
        await notificationService.sendInAppNotification(order.user._id, {
          type: 'feedback_request',
          title: 'Feedback Request',
          message: `How are you feeling after taking ${medicineNames}?`,
          actionUrl: `/feedback/order/${order._id}`,
          data: {
            orderId: order._id
          }
        });

        remindersCreated++;
        console.log(`📬 Feedback reminder sent for order ${order._id} to user ${order.user.name}`);

      } catch (error) {
        console.error(`Error sending feedback reminder for order ${order._id}:`, error);
      }
    }

    const duration = Date.now() - startTime;
    console.log(`✅ Feedback reminder job completed in ${duration}ms`);
    console.log(`📊 Reminders sent: ${remindersCreated}`);

    return {
      success: true,
      remindersCreated,
      ordersChecked: deliveredOrders.length,
      duration
    };
  } catch (error) {
    console.error('❌ Feedback reminder job failed:', error);
    return {
      success: false,
      error: error.message
    };
  }
};

module.exports = feedbackReminderJob;
