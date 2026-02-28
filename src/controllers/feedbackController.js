const Feedback = require('../models/Feedback');
const Order = require('../models/Order');

// Prompt 49: Submit Medicine Feedback
const submitMedicineFeedback = async (req, res) => {
  try {
    const { orderId, medicineId, feedbackType, effectiveness, sideEffects, severity, rating, notes } = req.body;

    // Validate required fields
    if (!orderId || !feedbackType) {
      return res.status(400).json({
        success: false,
        error: {
          message: 'Order ID and feedback type are required',
          code: 'MISSING_FIELDS'
        }
      });
    }

    // Find order
    const order = await Order.findById(orderId);

    if (!order) {
      return res.status(404).json({
        success: false,
        error: {
          message: 'Order not found',
          code: 'ORDER_NOT_FOUND'
        }
      });
    }

    // Check if order belongs to user
    if (order.userId.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        error: {
          message: 'Access denied',
          code: 'FORBIDDEN'
        }
      });
    }

    // Check if order is delivered
    if (order.status !== 'delivered') {
      return res.status(400).json({
        success: false,
        error: {
          message: 'Feedback can only be submitted for delivered orders',
          code: 'ORDER_NOT_DELIVERED'
        }
      });
    }

    // Check if feedback already exists
    const existingFeedback = await Feedback.findOne({
      userId: req.user.id,
      orderId,
      medicineId,
      feedbackType
    });

    if (existingFeedback) {
      return res.status(400).json({
        success: false,
        error: {
          message: 'Feedback already submitted for this order and medicine',
          code: 'DUPLICATE_FEEDBACK'
        }
      });
    }

    // Create feedback
    const feedback = new Feedback({
      userId: req.user.id,
      orderId,
      medicineId,
      feedbackType,
      effectiveness,
      sideEffects: sideEffects || [],
      severity,
      rating,
      notes
    });

    await feedback.save();

    res.status(201).json({
      success: true,
      data: {
        feedback,
        message: 'Feedback submitted successfully'
      }
    });
  } catch (error) {
    console.error('Error submitting feedback:', error);
    res.status(500).json({
      success: false,
      error: {
        message: 'Error submitting feedback',
        details: error.message
      }
    });
  }
};

// Prompt 49: Get Pending Feedback Requests
const getPendingFeedbackRequests = async (req, res) => {
  try {
    const userId = req.user.id;

    // Get orders delivered 4-5 days ago
    const fourDaysAgo = new Date();
    fourDaysAgo.setDate(fourDaysAgo.getDate() - 4);

    const fiveDaysAgo = new Date();
    fiveDaysAgo.setDate(fiveDaysAgo.getDate() - 5);

    const deliveredOrders = await Order.find({
      userId,
      status: 'delivered',
      deliveredAt: {
        $gte: fiveDaysAgo,
        $lte: fourDaysAgo
      }
    })
      .populate('items.medicineId', 'name dosage form');

    // Filter orders without feedback
    const pendingFeedback = [];

    for (const order of deliveredOrders) {
      for (const item of order.items) {
        // Check if feedback exists for this medicine in this order
        const existingFeedback = await Feedback.findOne({
          userId,
          orderId: order._id,
          medicineId: item.medicineId._id
        });

        if (!existingFeedback) {
          pendingFeedback.push({
            orderId: order._id,
            orderIdString: order.orderId,
            medicineId: item.medicineId._id,
            medicineName: item.medicineId.name,
            dosage: item.dosage,
            deliveredAt: order.deliveredAt,
            daysAgo: Math.ceil((new Date() - order.deliveredAt) / (1000 * 60 * 60 * 24))
          });
        }
      }
    }

    res.status(200).json({
      success: true,
      data: {
        pendingFeedback,
        count: pendingFeedback.length
      }
    });
  } catch (error) {
    console.error('Error getting pending feedback requests:', error);
    res.status(500).json({
      success: false,
      error: {
        message: 'Error getting pending feedback requests',
        details: error.message
      }
    });
  }
};

// Prompt 49: Report Side Effects
const reportSideEffects = async (req, res) => {
  try {
    const { orderId, medicineId, sideEffects, severity, notes } = req.body;

    // Validate required fields
    if (!orderId || !sideEffects || !severity) {
      return res.status(400).json({
        success: false,
        error: {
          message: 'Order ID, side effects, and severity are required',
          code: 'MISSING_FIELDS'
        }
      });
    }

    // Find order
    const order = await Order.findById(orderId);

    if (!order) {
      return res.status(404).json({
        success: false,
        error: {
          message: 'Order not found',
          code: 'ORDER_NOT_FOUND'
        }
      });
    }

    // Check if order belongs to user
    if (order.userId.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        error: {
          message: 'Access denied',
          code: 'FORBIDDEN'
        }
      });
    }

    // Create feedback
    const feedback = new Feedback({
      userId: req.user.id,
      orderId,
      medicineId,
      feedbackType: 'side_effects',
      sideEffects: Array.isArray(sideEffects) ? sideEffects : [sideEffects],
      severity,
      notes
    });

    // Automatically flag for pharmacist review if severe
    if (severity === 'severe') {
      feedback.requiresPharmacistReview = true;
    }

    await feedback.save();

    res.status(201).json({
      success: true,
      data: {
        feedback,
        message: severity === 'severe' 
          ? 'Side effects reported. A pharmacist will review your case shortly.' 
          : 'Side effects reported successfully'
      }
    });
  } catch (error) {
    console.error('Error reporting side effects:', error);
    res.status(500).json({
      success: false,
      error: {
        message: 'Error reporting side effects',
        details: error.message
      }
    });
  }
};

// Prompt 49: Get Feedback History
const getFeedbackHistory = async (req, res) => {
  try {
    const { page = 1, limit = 10, feedbackType } = req.query;
    
    const query = { userId: req.user.id };
    
    if (feedbackType) {
      query.feedbackType = feedbackType;
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const feedbacks = await Feedback.find(query)
      .populate('orderId', 'orderId createdAt')
      .populate('medicineId', 'name dosage form')
      .populate('reviewedBy', 'name email')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await Feedback.countDocuments(query);

    res.status(200).json({
      success: true,
      data: {
        feedbacks,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / parseInt(limit))
        }
      }
    });
  } catch (error) {
    console.error('Error getting feedback history:', error);
    res.status(500).json({
      success: false,
      error: {
        message: 'Error getting feedback history',
        details: error.message
      }
    });
  }
};

module.exports = {
  submitMedicineFeedback,
  getPendingFeedbackRequests,
  reportSideEffects,
  getFeedbackHistory
};
