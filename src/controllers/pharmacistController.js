const Order = require('../models/Order');
const Prescription = require('../models/Prescription');
const Medicine = require('../models/Medicine');
const User = require('../models/User');
const Payment = require('../models/Payment');
const { createNotification } = require('../services/notificationService');
const { sendOrderStatusWhatsApp } = require('../services/whatsappService');

// Prompt 51: Get Pending Orders
const getPendingOrders = async (req, res) => {
  try {
    const { page = 1, limit = 10, priority } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    // Find orders that require approval (include all pre-approval statuses)
    const query = {
      status: { $in: ['pending', 'pending_payment', 'confirmed', 'payment_successful'] }
    };

    // Get orders — sorted newest first at DB level
    let orders = await Order.find(query)
      .populate('userId', 'name email phone')
      .populate('items.medicineId', 'name prescriptionRequired riskLevel')
      .populate('prescriptionId')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    // Optionally filter orders that require approval (prescription required or high risk)
    if (req.query.requireApproval === 'true') {
      orders = orders.filter(order => {
        const requiresApproval = order.items.some(item =>
          item.medicineId.prescriptionRequired || item.medicineId.riskLevel === 'high'
        );
        return requiresApproval;
      });
    }

    // Sort newest first, then by priority
    orders.sort((a, b) => {
      // Primary: newest order first (createdAt descending)
      const timeDiff = new Date(b.createdAt) - new Date(a.createdAt);
      if (timeDiff !== 0) return timeDiff;
      // Secondary: priority
      const priorityOrder = { emergency: 1, express: 2, standard: 3 };
      return (priorityOrder[a.deliveryOption] || 3) - (priorityOrder[b.deliveryOption] || 3);
    });

    // Apply priority filter if specified
    if (priority) {
      orders = orders.filter(order => order.deliveryOption === priority);
    }

    const total = orders.length;

    res.status(200).json({
      success: true,
      data: {
        orders,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / parseInt(limit))
        }
      }
    });
  } catch (error) {
    console.error('Error getting pending orders:', error);
    res.status(500).json({
      success: false,
      error: {
        message: 'Error getting pending orders',
        details: error.message
      }
    });
  }
};

// Prompt 51: Approve Order
const approveOrder = async (req, res) => {
  try {
    const { id } = req.params;
    const { notes } = req.body;

    const order = await Order.findById(id)
      .populate('items.medicineId', 'name stockQuantity');

    if (!order) {
      return res.status(404).json({
        success: false,
        error: {
          message: 'Order not found',
          code: 'ORDER_NOT_FOUND'
        }
      });
    }

    // Check if order can be approved (allow pending_payment, payment_successful, pending, confirmed)
    const approvableStatuses = ['pending_payment', 'payment_successful', 'pending', 'confirmed'];
    if (!approvableStatuses.includes(order.status)) {
      return res.status(400).json({
        success: false,
        error: {
          message: `Cannot approve order with status: ${order.status}`,
          code: 'INVALID_STATUS'
        }
      });
    }

    // Verify stock availability
    for (const item of order.items) {
      if (item.medicineId.stockQuantity < item.quantity) {
        return res.status(400).json({
          success: false,
          error: {
            message: `Insufficient stock for ${item.medicineId.name}`,
            code: 'INSUFFICIENT_STOCK',
            medicine: item.medicineId.name,
            available: item.medicineId.stockQuantity,
            required: item.quantity
          }
        });
      }
    }

    // Update order status
    order.status = 'approved';
    order.approvedBy = req.user.id;
    
    // Add approval notes to status history
    if (!order.statusHistory) {
      order.statusHistory = [];
    }
    order.statusHistory.push({
      status: 'approved',
      timestamp: new Date(),
      notes: notes || 'Order approved by pharmacist',
      updatedBy: req.user.id
    });

    await order.save();

    // Send notification to user
    try {
      const medicinesList = order.items.map(item => item.medicineId.name).join(', ');
      
      await createNotification(
        order.userId,
        'order_update',
        'Order Approved ✅',
        `Your order ${order.orderId} has been approved by our pharmacist and will be prepared shortly. Medicines: ${medicinesList}`,
        {
          orderId: order._id,
          orderNumber: order.orderId,
          status: 'approved',
          actionUrl: `/orders/${order._id}`,
          priority: 'high',
          medicines: medicinesList
        }
      );
      
      // Send WhatsApp notification
      const user = await User.findById(order.userId);
      if (user && user.phone) {
        await sendOrderStatusWhatsApp(
          user.phone,
          order.orderId,
          'approved',
          `Your order has been approved! Medicines: ${medicinesList}. We'll start preparing your order now.`
        );
      }
    } catch (notifError) {
      console.error('❌ [NOTIFICATION] Error sending order approval notification:', notifError);
    }

    res.status(200).json({
      success: true,
      data: {
        message: 'Order approved successfully',
        orderId: order.orderId,
        status: order.status
      }
    });
  } catch (error) {
    console.error('Error approving order:', error);
    res.status(500).json({
      success: false,
      error: {
        message: 'Error approving order',
        details: error.message
      }
    });
  }
};

// Prompt 51: Reject Order
const rejectOrder = async (req, res) => {
  try {
    const { id } = req.params;
    const { reason } = req.body;

    if (!reason) {
      return res.status(400).json({
        success: false,
        error: {
          message: 'Rejection reason is required',
          code: 'MISSING_REASON'
        }
      });
    }

    const order = await Order.findById(id);

    if (!order) {
      return res.status(404).json({
        success: false,
        error: {
          message: 'Order not found',
          code: 'ORDER_NOT_FOUND'
        }
      });
    }

    // Check if order can be rejected
    const rejectableStatuses = ['pending_payment', 'payment_successful', 'pending', 'confirmed'];
    if (!rejectableStatuses.includes(order.status)) {
      return res.status(400).json({
        success: false,
        error: {
          message: `Cannot reject order with status: ${order.status}`,
          code: 'INVALID_STATUS'
        }
      });
    }

    // Update order status
    order.status = 'rejected';
    order.rejectionReason = reason;
    
    // Add rejection to status history
    if (!order.statusHistory) {
      order.statusHistory = [];
    }
    order.statusHistory.push({
      status: 'rejected',
      timestamp: new Date(),
      notes: reason,
      updatedBy: req.user.id
    });

    await order.save();

    // Send notification to user
    try {
      await createNotification(
        order.userId,
        'order_update',
        'Order Rejected ❌',
        `Your order ${order.orderId} has been rejected. Reason: ${reason}. A refund will be processed shortly.`,
        {
          orderId: order._id,
          orderNumber: order.orderId,
          status: 'rejected',
          reason: reason,
          actionUrl: `/orders/${order._id}`,
          priority: 'high'
        }
      );
      
      // Send WhatsApp notification
      const user = await User.findById(order.userId);
      if (user && user.phone) {
        await sendOrderStatusWhatsApp(
          user.phone,
          order.orderId,
          'rejected',
          `Unfortunately, your order has been rejected. Reason: ${reason}. We'll process your refund within 5-7 business days.`
        );
      }
    } catch (notifError) {
      console.error('❌ [NOTIFICATION] Error sending order rejection notification:', notifError);
    }

    res.status(200).json({
      success: true,
      data: {
        message: 'Order rejected',
        orderId: order.orderId,
        status: order.status,
        reason: order.rejectionReason
      }
    });
  } catch (error) {
    console.error('Error rejecting order:', error);
    res.status(500).json({
      success: false,
      error: {
        message: 'Error rejecting order',
        details: error.message
      }
    });
  }
};

// Prompt 51: Get Approval History
const getApprovalHistory = async (req, res) => {
  try {
    const { page = 1, limit = 10, status } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    // Don't filter by approvedBy - show ALL orders for complete history
    const query = {};

    if (status) {
      query.status = status;
    }
    // If no status specified, show all orders (pending, approved, rejected, etc.)

    const orders = await Order.find(query)
      .populate('userId', 'name email phone')
      .populate('items.medicineId', 'name')
      .sort({ updatedAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await Order.countDocuments(query);

    res.status(200).json({
      success: true,
      data: {
        orders,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / parseInt(limit))
        }
      }
    });
  } catch (error) {
    console.error('Error getting approval history:', error);
    res.status(500).json({
      success: false,
      error: {
        message: 'Error getting approval history',
        details: error.message
      }
    });
  }
};

// Prompt 52: Get Prescriptions For Review
const getPrescriptionsForReview = async (req, res) => {
  try {
    const { page = 1, limit = 10 } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    const pendingStatuses = [null, 'pending', 'manual_review_required'];

    const prescriptions = await Prescription.find({
      validationStatus: { $in: pendingStatuses }
    })
      .populate('userId', 'name email phone')
      .sort({ createdAt: -1 }) // Newest first
      .skip(skip)
      .limit(parseInt(limit));

    const total = await Prescription.countDocuments({
      validationStatus: { $in: pendingStatuses }
    });

    res.status(200).json({
      success: true,
      data: {
        prescriptions,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / parseInt(limit))
        }
      }
    });
  } catch (error) {
    console.error('Error getting prescriptions for review:', error);
    res.status(500).json({
      success: false,
      error: {
        message: 'Error getting prescriptions for review',
        details: error.message
      }
    });
  }
};

// Prompt 52: Verify Prescription
const verifyPrescription = async (req, res) => {
  try {
    const { id } = req.params;
    const { validated, notes, extractedData } = req.body;

    if (typeof validated !== 'boolean') {
      return res.status(400).json({
        success: false,
        error: {
          message: 'Validation status (validated: true/false) is required',
          code: 'MISSING_VALIDATION'
        }
      });
    }

    const prescription = await Prescription.findById(id);

    if (!prescription) {
      return res.status(404).json({
        success: false,
        error: {
          message: 'Prescription not found',
          code: 'NOT_FOUND'
        }
      });
    }

    // Update prescription
    prescription.validated = validated;
    prescription.validationStatus = validated ? 'validated' : 'rejected';
    prescription.validatedBy = req.user.id;
    
    if (!validated) {
      prescription.rejectionReason = notes || 'Prescription validation failed';
    }

    // Update extracted data if provided
    if (extractedData) {
      prescription.extractedData = {
        ...prescription.extractedData,
        ...extractedData
      };
    }

    await prescription.save();

    // Send notification to user
    try {
      await createNotification(
        prescription.userId,
        'prescription_status',
        `Prescription ${validated ? 'Validated' : 'Rejected'} ${validated ? '✅' : '❌'}`,
        validated
          ? `Your prescription has been validated by our pharmacist. You can now proceed with your order.`
          : `Your prescription was rejected. Reason: ${notes || 'Unable to verify prescription details'}. Please upload a clearer image or contact support.`,
        {
          prescriptionId: prescription._id,
          status: prescription.validationStatus,
          actionUrl: `/prescriptions/${prescription._id}`,
          priority: 'high'
        }
      );
    } catch (notifError) {
      console.error('❌ [NOTIFICATION] Error sending prescription validation notification:', notifError);
    }

    // If validated, check for associated orders and trigger approval
    if (validated) {
      const associatedOrders = await Order.find({
        prescriptionId: prescription._id,
        status: 'payment_successful'
      });

      // TODO: Trigger order approval flow for associated orders
      console.log(`Found ${associatedOrders.length} orders associated with validated prescription`);
    }

    res.status(200).json({
      success: true,
      data: {
        message: `Prescription ${validated ? 'validated' : 'rejected'} successfully`,
        prescription,
        validationStatus: prescription.validationStatus
      }
    });
  } catch (error) {
    console.error('Error verifying prescription:', error);
    res.status(500).json({
      success: false,
      error: {
        message: 'Error verifying prescription',
        details: error.message
      }
    });
  }
};

// Reject prescription
const rejectPrescription = async (req, res) => {
  try {
    const { id: prescriptionId } = req.params;
    const { reason } = req.body;

    const prescription = await Prescription.findById(prescriptionId);

    if (!prescription) {
      return res.status(404).json({
        success: false,
        error: { message: 'Prescription not found' }
      });
    }

    prescription.validationStatus = 'rejected';
    prescription.validatedBy = req.user.id;
    prescription.rejectionReason = reason || 'Rejected by pharmacist';

    await prescription.save();

    // Send rejection notification to user
    try {
      await createNotification(
        prescription.userId,
        'prescription_status',
        'Prescription Rejected ❌',
        `Your prescription was rejected. Reason: ${reason}. Please upload a clear image or contact our support team for assistance.`,
        {
          prescriptionId: prescription._id,
          status: 'rejected',
          reason: reason,
          actionUrl: `/prescriptions`,
          priority: 'high'
        }
      );
    } catch (notifError) {
      console.error('❌ [NOTIFICATION] Error sending prescription rejection notification:', notifError);
    }

    res.status(200).json({
      success: true,
      data: {
        message: 'Prescription rejected successfully',
        prescription
      }
    });
  } catch (error) {
    console.error('Error rejecting prescription:', error);
    res.status(500).json({
      success: false,
      error: {
        message: 'Error rejecting prescription',
        details: error.message
      }
    });
  }
};

// Review order (for pending orders page)
const reviewOrder = async (req, res) => {
  try {
    const { id: orderId } = req.params;
    const { status, notes } = req.body;

    const order = await Order.findById(orderId)
      .populate('userId', 'name email phone address')
      .populate('items.medicineId', 'name price prescriptionRequired')
      .populate('prescriptionId');

    if (!order) {
      return res.status(404).json({
        success: false,
        error: { message: 'Order not found' }
      });
    }

    if (status === 'approve') {
      return approveOrder({ params: { id: orderId }, body: { notes }, user: req.user }, res);
    } else if (status === 'reject') {
      return rejectOrder({ params: { id: orderId }, body: { reason: notes }, user: req.user }, res);
    }

    res.status(200).json({
      success: true,
      data: { order }
    });
  } catch (error) {
    console.error('Error reviewing order:', error);
    res.status(500).json({
      success: false,
      error: {
        message: 'Error reviewing order',
        details: error.message
      }
    });
  }
};

// Get dashboard statistics
const getDashboardStats = async (req, res) => {
  try {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const [
      pendingOrders,
      approvedToday,
      pendingPrescriptions,
      lowStockCount,
      totalOrders,
      totalUsers,
      totalMedicines,
      totalPayments,
      inventoryTotals
    ] = await Promise.all([
      // Pending orders
      Order.countDocuments({ status: { $in: ['pending_payment', 'payment_successful'] } }),
      
      // Orders approved today
      Order.countDocuments({
        status: 'approved',
        updatedAt: { $gte: today }
      }),
      
      // Pending prescriptions for review
      Prescription.countDocuments({
        validationStatus: { $in: [null, 'pending', 'manual_review_required'] }
      }),
      
      // Low stock medicines
      Medicine.countDocuments({
        isActive: true,
        $expr: { $lte: ['$stockQuantity', '$minStockLevel'] }
      }),
      
      // Total orders
      Order.countDocuments(),

      // Total users
      User.countDocuments({ role: 'user', isActive: true }),

      // Total medicines
      Medicine.countDocuments({ isActive: true }),

      // Total payments
      Payment.countDocuments(),

      // Inventory totals (sum of stock quantity and value)
      Medicine.aggregate([
        { $match: { isActive: true } },
        {
          $group: {
            _id: null,
            totalStockUnits: { $sum: '$stockQuantity' },
            totalInventoryValue: { $sum: { $multiply: ['$stockQuantity', '$price'] } }
          }
        }
      ])
    ]);

    const inventorySummary = inventoryTotals?.[0] || { totalStockUnits: 0, totalInventoryValue: 0 };

    res.status(200).json({
      success: true,
      data: {
        pendingOrders,
        approvedToday,
        pendingPrescriptions,
        lowStockCount,
        totalOrders,
        totalUsers,
        totalMedicines,
        totalPayments,
        totalStockUnits: inventorySummary.totalStockUnits,
        totalInventoryValue: inventorySummary.totalInventoryValue,
        timestamp: new Date()
      }
    });
  } catch (error) {
    console.error('Error getting dashboard stats:', error);
    res.status(500).json({
      success: false,
      error: {
        message: 'Error fetching dashboard statistics',
        details: error.message
      }
    });
  }
};

// Get activity timeline
const getActivityTimeline = async (req, res) => {
  try {
    // Get recent orders and prescriptions
    const orders = await Order.find()
      .select('_id status createdAt updatedAt userId')
      .sort({ updatedAt: -1 })
      .limit(10)
      .lean();

    const prescriptions = await Prescription.find()
      .select('_id validationStatus createdAt validatedBy')
      .sort({ validatedAt: -1 })
      .limit(10)
      .lean();

    // Combine and sort by timestamp
    const activities = [
      ...orders.map(o => ({
        _id: o._id,
        action: `Order ${o.status}`,
        timestamp: o.updatedAt || o.createdAt,
        type: 'order',
        refId: o._id
      })),
      ...prescriptions.map(p => ({
        _id: p._id,
        action: `Prescription ${p.validationStatus || 'pending'}`,
        timestamp: p.validatedAt || p.createdAt,
        type: 'prescription',
        refId: p._id
      }))
    ].sort((a, b) => b.timestamp - a.timestamp).slice(0, 15);

    res.status(200).json({
      success: true,
      data: activities
    });
  } catch (error) {
    console.error('Error getting activity timeline:', error);
    res.status(500).json({
      success: false,
      error: {
        message: 'Error fetching activity timeline',
        details: error.message
      }
    });
  }
};

module.exports = {
  getPendingOrders,
  approveOrder,
  rejectOrder,
  getApprovalHistory,
  getPrescriptionsForReview,
  verifyPrescription,
  rejectPrescription,
  reviewOrder,
  getDashboardStats,
  getActivityTimeline
};
