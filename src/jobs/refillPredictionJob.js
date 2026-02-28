// Prompt 83: Refill Prediction Job
const RefillNotification = require('../models/RefillNotification');
const Order = require('../models/Order');
const User = require('../models/User');
const notificationService = require('../services/notificationService');
const { triggerRefillReminder } = require('../utils/n8n');

const refillPredictionJob = async () => {
  console.log('🔄 Running refill prediction job...');
  
  try {
    const startTime = Date.now();
    let notificationsCreated = 0;
    let notificationsSent = 0;

    // Get all active users with order history
    const users = await User.find({ isActive: true });

    for (const user of users) {
      try {
        await analyzeUserOrders(user._id);
        notificationsCreated++;
      } catch (error) {
        console.error(`Error analyzing orders for user ${user._id}:`, error);
      }
    }

    const duration = Date.now() - startTime;
    console.log(`✅ Refill prediction job completed in ${duration}ms`);
    console.log(`📊 Notifications created: ${notificationsCreated}, Sent: ${notificationsSent}`);

    return {
      success: true,
      notificationsCreated,
      notificationsSent,
      duration
    };
  } catch (error) {
    console.error('❌ Refill prediction job failed:', error);
    return {
      success: false,
      error: error.message
    };
  }
};

// Analyze user orders for refill predictions
const analyzeUserOrders = async (userId) => {
  try {
    // Get all delivered orders from last 90 days
    const orders = await Order.find({
      user: userId,
      status: 'delivered',
      deliveredAt: {
        $gte: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000)
      }
    }).populate('medicines.medicine').sort({ deliveredAt: -1 });

    if (orders.length === 0) {
      return;
    }

    const medicineFrequency = {};
    const latestOrders = {};

    // Analyze medicine order frequency
    orders.forEach(order => {
      order.medicines.forEach(item => {
        if (!item.medicine) return;

        const medicineId = item.medicine._id.toString();
        const medicineName = item.medicine.name;

        if (!medicineFrequency[medicineId]) {
          medicineFrequency[medicineId] = {
            medicine: item.medicine,
            orderCount: 0,
            totalQuantity: 0,
            lastOrderDate: null,
            lastQuantity: 0
          };
        }

        medicineFrequency[medicineId].orderCount++;
        medicineFrequency[medicineId].totalQuantity += item.quantity;

        // Track latest order for this medicine
        if (!latestOrders[medicineId] || order.deliveredAt > latestOrders[medicineId]) {
          latestOrders[medicineId] = order.deliveredAt;
          medicineFrequency[medicineId].lastOrderDate = order.deliveredAt;
          medicineFrequency[medicineId].lastQuantity = item.quantity;
        }
      });
    });

    // Create refill predictions for chronic medications (ordered 2+ times)
    for (const [medicineId, data] of Object.entries(medicineFrequency)) {
      if (data.orderCount >= 2) {
        // Calculate average days between orders
        const avgDaysBetweenOrders = 30; // Default assumption
        
        // Calculate days since last order
        const daysSinceLastOrder = Math.floor(
          (Date.now() - new Date(data.lastOrderDate).getTime()) / (1000 * 60 * 60 * 24)
        );

        // Predict refill date (assume 30-day supply)
        const daysRemaining = avgDaysBetweenOrders - daysSinceLastOrder;
        const nextRefillDate = new Date(
          new Date(data.lastOrderDate).getTime() + avgDaysBetweenOrders * 24 * 60 * 60 * 1000
        );

        // Only create notification if refill is due soon (within 3 days)
        if (daysRemaining <= 3 && daysRemaining >= 0) {
          // Check if notification already exists
          const existingNotification = await RefillNotification.findOne({
            userId,
            medicineId,
            status: { $in: ['pending', 'snoozed'] }
          });

          if (!existingNotification) {
            // Create refill notification
            const notification = await RefillNotification.create({
              userId,
              medicineId,
              medicineName: data.medicine.name,
              quantitySuggested: data.lastQuantity,
              daysRemaining,
              lastOrderDate: data.lastOrderDate,
              nextRefillDate,
              status: 'pending',
              notificationSentAt: new Date()
            });

            // Send notification via WhatsApp/Email
            await notificationService.sendNotification(userId, {
              type: 'refill_reminder',
              title: 'Refill Reminder',
              message: `Time to refill ${data.medicine.name}. You have ${daysRemaining} day(s) remaining.`,
              data: {
                medicineId,
                medicineName: data.medicine.name,
                quantitySuggested: data.lastQuantity,
                daysRemaining
              }
            });

            // Trigger n8n webhook
            try {
              await triggerRefillReminder({
                userId,
                medicineName: data.medicine.name,
                quantity: data.lastQuantity,
                daysRemaining,
                nextRefillDate
              });
            } catch (webhookError) {
              console.warn('n8n webhook failed for refill reminder:', webhookError.message);
            }

            console.log(`📬 Refill notification created for user ${userId}: ${data.medicine.name}`);
          }
        }
      }
    }
  } catch (error) {
    console.error(`Error in analyzeUserOrders for user ${userId}:`, error);
    throw error;
  }
};

module.exports = refillPredictionJob;
