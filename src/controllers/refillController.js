const RefillNotification = require('../models/RefillNotification');
const Order = require('../models/Order');
const Medicine = require('../models/Medicine');

// Prompt 47: Get Refill Predictions
const getRefillPredictions = async (req, res) => {
  try {
    const userId = req.user.id;

    // Get user's past orders with delivered status
    const deliveredOrders = await Order.find({
      userId,
      status: 'delivered'
    })
      .populate('items.medicineId', 'name')
      .sort({ deliveredAt: -1 });

    if (deliveredOrders.length === 0) {
      return res.status(200).json({
        success: true,
        data: {
          predictions: [],
          message: 'No order history found'
        }
      });
    }

    const predictions = [];
    const currentDate = new Date();

    // Analyze each medicine from recent orders
    const medicineHistory = {};

    deliveredOrders.forEach(order => {
      order.items.forEach(item => {
        const medicineId = item.medicineId._id.toString();
        
        if (!medicineHistory[medicineId]) {
          medicineHistory[medicineId] = {
            medicineName: item.medicineId.name,
            lastOrderDate: order.deliveredAt || order.createdAt,
            quantity: item.quantity,
            frequency: item.frequency,
            duration: item.duration,
            orderId: order._id
          };
        }
      });
    });

    // Calculate refill predictions
    for (const [medicineId, history] of Object.entries(medicineHistory)) {
      // Estimate days supply based on frequency
      // Default assumption: 30 days if not specified
      const daysSupply = 30; // Can be calculated from frequency and duration
      
      const lastOrderDate = new Date(history.lastOrderDate);
      const nextRefillDate = new Date(lastOrderDate);
      nextRefillDate.setDate(nextRefillDate.getDate() + daysSupply);

      const daysRemaining = Math.ceil((nextRefillDate - currentDate) / (1000 * 60 * 60 * 24));

      // Include if refill is due within next 7 days
      if (daysRemaining <= 7 && daysRemaining >= -3) {
        predictions.push({
          medicineId,
          medicineName: history.medicineName,
          lastOrderDate: history.lastOrderDate,
          nextRefillDate,
          daysRemaining,
          quantitySuggested: history.quantity,
          orderId: history.orderId
        });
      }
    }

    res.status(200).json({
      success: true,
      data: {
        predictions,
        count: predictions.length
      }
    });
  } catch (error) {
    console.error('Error getting refill predictions:', error);
    res.status(500).json({
      success: false,
      error: {
        message: 'Error getting refill predictions',
        details: error.message
      }
    });
  }
};

// Prompt 47: Get Refill Notifications
const getRefillNotifications = async (req, res) => {
  try {
    const { status } = req.query;
    const query = { userId: req.user.id };

    if (status) {
      query.status = status;
    } else {
      // Default: show pending and snoozed notifications
      query.status = { $in: ['pending', 'snoozed'] };
    }

    const notifications = await RefillNotification.find(query)
      .populate('medicineId', 'name dosage form')
      .populate('orderId', 'orderId')
      .sort({ nextRefillDate: 1 });

    res.status(200).json({
      success: true,
      data: {
        notifications,
        count: notifications.length
      }
    });
  } catch (error) {
    console.error('Error getting refill notifications:', error);
    res.status(500).json({
      success: false,
      error: {
        message: 'Error getting refill notifications',
        details: error.message
      }
    });
  }
};

// Prompt 47: Snooze Refill
const snoozeRefill = async (req, res) => {
  try {
    const { id } = req.params;
    const { days = 3 } = req.body; // Default snooze for 3 days

    const notification = await RefillNotification.findById(id);

    if (!notification) {
      return res.status(404).json({
        success: false,
        error: {
          message: 'Notification not found',
          code: 'NOT_FOUND'
        }
      });
    }

    // Check if notification belongs to user
    if (notification.userId.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        error: {
          message: 'Access denied',
          code: 'FORBIDDEN'
        }
      });
    }

    // Update notification
    notification.status = 'snoozed';
    notification.responseReceivedAt = new Date();
    
    const snoozeUntil = new Date();
    snoozeUntil.setDate(snoozeUntil.getDate() + parseInt(days));
    notification.snoozeUntil = snoozeUntil;
    notification.nextRefillDate = snoozeUntil;

    await notification.save();

    res.status(200).json({
      success: true,
      data: {
        message: `Refill reminder snoozed for ${days} days`,
        notification,
        snoozeUntil
      }
    });
  } catch (error) {
    console.error('Error snoozing refill:', error);
    res.status(500).json({
      success: false,
      error: {
        message: 'Error snoozing refill',
        details: error.message
      }
    });
  }
};

// Prompt 47: Accept Refill
const acceptRefill = async (req, res) => {
  try {
    const { id } = req.params;

    const notification = await RefillNotification.findById(id)
      .populate('medicineId')
      .populate('orderId');

    if (!notification) {
      return res.status(404).json({
        success: false,
        error: {
          message: 'Notification not found',
          code: 'NOT_FOUND'
        }
      });
    }

    // Check if notification belongs to user
    if (notification.userId.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        error: {
          message: 'Access denied',
          code: 'FORBIDDEN'
        }
      });
    }

    // Check medicine availability
    const medicine = await Medicine.findById(notification.medicineId);

    if (!medicine) {
      return res.status(404).json({
        success: false,
        error: {
          message: 'Medicine not found',
          code: 'MEDICINE_NOT_FOUND'
        }
      });
    }

    if (medicine.stockQuantity < notification.quantitySuggested) {
      return res.status(400).json({
        success: false,
        error: {
          message: 'Insufficient stock for this medicine',
          code: 'OUT_OF_STOCK',
          availableStock: medicine.stockQuantity
        }
      });
    }

    // Update notification status
    notification.status = 'accepted';
    notification.responseReceivedAt = new Date();
    await notification.save();

    // Return medicine details for order creation
    res.status(200).json({
      success: true,
      data: {
        message: 'Refill accepted. Proceed to create order.',
        medicine: {
          id: medicine._id,
          name: medicine.name,
          dosage: medicine.dosage,
          price: medicine.price,
          quantity: notification.quantitySuggested
        },
        redirectTo: '/api/v1/orders', // Frontend should redirect to order creation
        notificationId: notification._id
      }
    });
  } catch (error) {
    console.error('Error accepting refill:', error);
    res.status(500).json({
      success: false,
      error: {
        message: 'Error accepting refill',
        details: error.message
      }
    });
  }
};

// Dismiss refill notification
const dismissRefill = async (req, res) => {
  try {
    const { id } = req.params;

    const notification = await RefillNotification.findById(id);

    if (!notification) {
      return res.status(404).json({
        success: false,
        error: {
          message: 'Notification not found',
          code: 'NOT_FOUND'
        }
      });
    }

    // Check if notification belongs to user
    if (notification.userId.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        error: {
          message: 'Access denied',
          code: 'FORBIDDEN'
        }
      });
    }

    notification.status = 'dismissed';
    notification.responseReceivedAt = new Date();
    await notification.save();

    res.status(200).json({
      success: true,
      data: {
        message: 'Refill notification dismissed',
        notificationId: notification._id
      }
    });
  } catch (error) {
    console.error('Error dismissing refill:', error);
    res.status(500).json({
      success: false,
      error: {
        message: 'Error dismissing refill',
        details: error.message
      }
    });
  }
};

// Get refill history (all past refill notifications)
const getRefillHistory = async (req, res) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const skip = (page - 1) * limit;

    const history = await RefillNotification.find({
      userId: req.user.id,
      status: { $in: ['accepted', 'dismissed'] }
    })
      .populate('medicineId', 'name dosage price')
      .populate('orderId', 'orderNumber status totalAmount')
      .sort({ responseReceivedAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await RefillNotification.countDocuments({
      userId: req.user.id,
      status: { $in: ['accepted', 'dismissed'] }
    });

    res.status(200).json({
      success: true,
      data: {
        history,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / limit)
        }
      }
    });
  } catch (error) {
    console.error('Error getting refill history:', error);
    res.status(500).json({
      success: false,
      error: {
        message: 'Error getting refill history',
        details: error.message
      }
    });
  }
};

module.exports = {
  getRefillPredictions,
  getRefillNotifications,
  snoozeRefill,
  acceptRefill,
  dismissRefill,
  getRefillHistory
};
