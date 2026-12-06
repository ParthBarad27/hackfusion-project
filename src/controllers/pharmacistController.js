const Order = require('../models/Order');
const Prescription = require('../models/Prescription');
const Medicine = require('../models/Medicine');
const Cart = require('../models/Cart');
const User = require('../models/User');
const Payment = require('../models/Payment');
const { Config } = require('../models/Config');
const { createNotification } = require('../services/notificationService');
const { sendOrderStatusWhatsApp } = require('../services/whatsappService');

const AUTO_APPROVE_CONFIG_KEY = 'pharmacist_auto_approve_pending_orders';
const APPROVABLE_ORDER_STATUSES = ['pending_payment', 'payment_successful', 'pending', 'confirmed'];

async function getAutoApproveSettingValue() {
  const config = await Config.findOne({ key: AUTO_APPROVE_CONFIG_KEY }).lean();
  return Boolean(config?.value);
}

async function setAutoApproveSettingValue(enabled, updatedBy = null) {
  return Config.findOneAndUpdate(
    { key: AUTO_APPROVE_CONFIG_KEY },
    {
      $set: {
        value: Boolean(enabled),
        description: 'Automatically approve incoming pending orders from pharmacist queue',
        category: 'features',
        ...(updatedBy ? { updatedBy } : {}),
      },
    },
    {
      new: true,
      upsert: true,
      setDefaultsOnInsert: true,
    }
  );
}

async function sendOrderApprovedNotification(order, notes) {
  try {
    const orderWithItems = await Order.findById(order._id).populate('items.medicineId', 'name');
    const medicinesList = (orderWithItems?.items || []).map((item) => item.medicineId?.name).filter(Boolean).join(', ');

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
        medicines: medicinesList,
      }
    );

    const user = await User.findById(order.userId).select('phone');
    if (user?.phone) {
      await sendOrderStatusWhatsApp(
        user.phone,
        order.orderId,
        'approved',
        notes || `Your order has been approved! Medicines: ${medicinesList}. We'll start preparing your order now.`
      );
    }
  } catch (notifError) {
    console.error('❌ [NOTIFICATION] Error sending order approval notification:', notifError);
  }
}

async function approveOrderInternal(order, approvedBy, notes = 'Order approved by pharmacist') {
  // Verify stock availability before approval
  for (const item of order.items) {
    if (item.medicineId.stockQuantity < item.quantity) {
      return {
        success: false,
        code: 'INSUFFICIENT_STOCK',
        message: `Insufficient stock for ${item.medicineId.name}`,
        medicine: item.medicineId.name,
        available: item.medicineId.stockQuantity,
        required: item.quantity,
      };
    }
  }

  order.status = 'approved';
  order.approvedBy = approvedBy;

  if (!order.statusHistory) {
    order.statusHistory = [];
  }

  order.statusHistory.push({
    status: 'approved',
    timestamp: new Date(),
    notes,
    updatedBy: approvedBy,
  });

  await order.save();
  await sendOrderApprovedNotification(order, notes);

  return { success: true };
}

async function autoApproveIncomingOrders(approverId) {
  const candidates = await Order.find({ status: { $in: APPROVABLE_ORDER_STATUSES } })
    .populate('items.medicineId', 'name stockQuantity')
    .sort({ createdAt: 1 });

  let autoApprovedCount = 0;

  for (const order of candidates) {
    const result = await approveOrderInternal(order, approverId, 'Order auto-approved via pending orders toggle');
    if (result.success) {
      autoApprovedCount += 1;
    }
  }

  return autoApprovedCount;
}

async function addPrescriptionMedicinesToCart(userId, extractedData) {
  const medicines = Array.isArray(extractedData)
    ? extractedData
    : (extractedData?.medicines || []);

  if (!Array.isArray(medicines) || medicines.length === 0) {
    return { added: [], notFound: [] };
  }

  let cart = await Cart.findOne({ userId });
  if (!cart) {
    cart = new Cart({ userId, items: [] });
  }

  const added = [];
  const notFound = [];

  for (const med of medicines) {
    const rawName = (med?.name || med?.medicine || med?.brandName || '').trim();
    if (!rawName) continue;

    let dbMed = null;
    if (med?.medicineId) {
      dbMed = await Medicine.findOne({
        _id: med.medicineId,
        isActive: true,
        stockQuantity: { $gt: 0 },
      });
    }

    if (!dbMed) {
      dbMed = await Medicine.findOne({
        name: { $regex: new RegExp(rawName, 'i') },
        isActive: true,
        stockQuantity: { $gt: 0 },
      });
    }

    if (!dbMed) {
      notFound.push(rawName);
      continue;
    }

    const qty = Math.max(1, Number(med?.quantity || 1));
    const idx = cart.items.findIndex(
      (i) => i.medicineId.toString() === dbMed._id.toString()
    );

    if (idx >= 0) {
      cart.items[idx].quantity += qty;
    } else {
      cart.items.push({
        medicineId: dbMed._id,
        quantity: qty,
        price: Number(dbMed.price || 0),
        dosage: med?.dosage || med?.strength || '',
        frequency: med?.frequency || '',
      });
    }

    added.push({ name: dbMed.name, quantity: qty });
  }

  await cart.save();
  return { added, notFound };
}

// Prompt 51: Get Pending Orders
const getPendingOrders = async (req, res) => {
  try {
    const { page = 1, limit = 10, priority } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    const autoApproveEnabled = await getAutoApproveSettingValue();
    let autoApprovedCount = 0;

    if (autoApproveEnabled) {
      autoApprovedCount = await autoApproveIncomingOrders(req.user.id);
    }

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
        autoApproveEnabled,
        autoApprovedCount,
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

    const approvalResult = await approveOrderInternal(order, req.user.id, notes || 'Order approved by pharmacist');

    if (!approvalResult.success && approvalResult.code === 'INSUFFICIENT_STOCK') {
      return res.status(400).json({
        success: false,
        error: {
          message: approvalResult.message,
          code: approvalResult.code,
          medicine: approvalResult.medicine,
          available: approvalResult.available,
          required: approvalResult.required,
        },
      });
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

// Get pharmacist auto-approve toggle setting
const getAutoApprovePendingOrdersSetting = async (req, res) => {
  try {
    const enabled = await getAutoApproveSettingValue();
    return res.status(200).json({
      success: true,
      data: { enabled },
    });
  } catch (error) {
    console.error('Error getting auto-approve setting:', error);
    return res.status(500).json({
      success: false,
      error: {
        message: 'Error getting auto-approve setting',
        details: error.message,
      },
    });
  }
};

// Update pharmacist auto-approve toggle setting
const updateAutoApprovePendingOrdersSetting = async (req, res) => {
  try {
    const { enabled } = req.body;

    if (typeof enabled !== 'boolean') {
      return res.status(400).json({
        success: false,
        error: {
          message: 'enabled (boolean) is required',
          code: 'MISSING_ENABLED_FLAG',
        },
      });
    }

    await setAutoApproveSettingValue(enabled, req.user.id);

    let autoApprovedCount = 0;
    if (enabled) {
      autoApprovedCount = await autoApproveIncomingOrders(req.user.id);
    }

    return res.status(200).json({
      success: true,
      data: {
        enabled,
        autoApprovedCount,
        message: enabled
          ? 'Auto-approve is enabled. Incoming pending orders will be approved automatically.'
          : 'Auto-approve is disabled. Pending orders now require manual approval.',
      },
    });
  } catch (error) {
    console.error('Error updating auto-approve setting:', error);
    return res.status(500).json({
      success: false,
      error: {
        message: 'Error updating auto-approve setting',
        details: error.message,
      },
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

    const pendingStatuses = [
      null,
      'pending',
      'manual_review_required',
      'pending_pharmacist',
      'PENDING_PHARMACIST',
    ];

    const query = {
      isActive: true,
      $or: [
        { validationStatus: { $in: pendingStatuses } },
        {
          validated: false,
          validationStatus: { $nin: ['validated', 'rejected'] },
        },
      ],
    };

    const prescriptions = await Prescription.find(query)
      .populate('userId', 'name email phone')
      .sort({ createdAt: -1 }) // Newest first
      .skip(skip)
      .limit(parseInt(limit));

    const total = await Prescription.countDocuments(query);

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

    const wasAlreadyValidated = prescription.validationStatus === 'validated';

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

    let cartSync = { added: [], notFound: [] };
    if (validated && !wasAlreadyValidated) {
      cartSync = await addPrescriptionMedicinesToCart(
        prescription.userId,
        prescription.extractedData
      );
    }

    // Send notification to user
    try {
      await createNotification(
        prescription.userId,
        'prescription_status',
        `Prescription ${validated ? 'Validated' : 'Rejected'} ${validated ? '✅' : '❌'}`,
        validated
          ? `Your prescription has been validated by our pharmacist. Matching medicines were added to your cart automatically.`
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
        validationStatus: prescription.validationStatus,
        cartSync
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
  getAutoApprovePendingOrdersSetting,
  updateAutoApprovePendingOrdersSetting,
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
