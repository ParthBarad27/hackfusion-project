const Order = require('../models/Order');
const Medicine = require('../models/Medicine');
const User = require('../models/User');
const { successResponse, errorResponse, paginate, getPaginationMeta } = require('../utils/responseHandler');
const { createNotification } = require('../services/notificationService');
const { getConfig } = require('../config/env');

/**
 * @desc    Create a new order
 * @route   POST /api/v1/orders
 * @access  Private
 */
exports.createOrder = async (req, res) => {
  try {
    console.log('📦 [ORDER] Create order request received');
    console.log('📦 [ORDER] Request body:', JSON.stringify(req.body, null, 2));
    console.log('📦 [ORDER] User ID:', req.user?.id);
    
    const { items, familyMemberId, deliveryOption, prescriptionId, shippingAddress, contactPhone, paymentMethod } = req.body;

    // Validate items array
    if (!items || !Array.isArray(items) || items.length === 0) {
      console.warn('⚠️ [ORDER] Invalid items array');
      return errorResponse(res, 'Please provide at least one item in the order', 400);
    }

    // Validate each item
    for (const item of items) {
      const medicineId = item.medicineId || item.medicine;
      if (!medicineId || !item.quantity) {
        return errorResponse(res, 'Each item must have medicineId/medicine and quantity', 400);
      }
    }

    // Check medicine availability and build order items
    const orderItems = [];
    let subtotal = 0;
    let requiresPrescription = false;

    for (const item of items) {
      const medicineId = item.medicineId || item.medicine;
      console.log(`🔍 [ORDER] Looking up medicine with ID: ${medicineId}`);
      
      let medicine;
      try {
        // Query the collection directly without mongoose type casting
        const mongoClient = Medicine.collection.db;
        const medicineCollection = mongoClient.collection('medicines');
        medicine = await medicineCollection.findOne({ _id: medicineId });
        
        console.log(`📋 [ORDER] Raw query returned:`, medicine ? `Found ${medicine.name}` : 'null');
      } catch (collectionErr) {
        console.error(`❌ [ORDER] Collection query error:`, collectionErr.message);
        try {
          // Fallback: try with string conversion
          medicine = await Medicine.findOne({ _id: String(medicineId) });
        } catch {
          try {
            // Last resort: try exact needle in collection
            medicine = await Medicine.collection.findOne({ _id: medicineId });
          } catch {
            medicine = null;
          }
        }
      }

      if (!medicine) {
        console.warn(`⚠️ [ORDER] Medicine not found: ${medicineId}`);
        return errorResponse(res, `Medicine with ID ${medicineId} not found`, 404);
      }

      console.log(`✅ [ORDER] Found medicine: ${medicine.name || medicine._id}`);

      if (!medicine.isActive) {
        console.warn(`⚠️ [ORDER] Medicine not active: ${medicine.name}`);
        return errorResponse(res, `Medicine ${medicine.name} is not available`, 400);
      }

      // Check stock availability
      if (medicine.stockQuantity < item.quantity) {
        return errorResponse(res, `Insufficient stock for ${medicine.name}. Available: ${medicine.stockQuantity}`, 400);
      }

      // Check if prescription is required
      if (medicine.prescriptionRequired) {
        requiresPrescription = true;
      }

      const itemPrice = medicine.price * item.quantity;
      subtotal += itemPrice;

      orderItems.push({
        medicineId: medicine._id,
        quantity: item.quantity,
        dosage: item.dosage || medicine.dosage,
        frequency: item.frequency,
        price: medicine.price
      });
    }

    // Check if prescription is provided for prescription-required medicines
    if (requiresPrescription && !prescriptionId) {
      return errorResponse(res, 'Prescription is required for one or more medicines in this order', 400);
    }

    // Calculate GST (12%)
    const gst = subtotal * 0.12;

    // Calculate delivery charges based on delivery option
    let deliveryCharge = 0;
    switch (deliveryOption) {
      case 'express':
        deliveryCharge = 50;
        break;
      case 'urgent':
        deliveryCharge = 100;
        break;
      case 'emergency':
        deliveryCharge = 200;
        break;
      case 'standard':
      default:
        deliveryCharge = 0;
        break;
    }

    // Calculate total
    const total = subtotal + gst + deliveryCharge;

    // Create order
    const order = await Order.create({
      userId: req.user.id,
      items: orderItems,
      familyMemberId,
      subtotal,
      gst,
      deliveryCharge,
      total,
      shippingAddress: shippingAddress || {},
      contactPhone: contactPhone || req.user.phone,
      paymentMethod: paymentMethod || 'razorpay',
      deliveryOption: deliveryOption || 'standard',
      prescriptionId,
      status: paymentMethod === 'cod' ? 'approved' : 'pending_payment'
    });

    // Populate order details
    const populatedOrder = await Order.findById(order._id)
      .populate('items.medicineId', 'name genericName form dosage price')
      .populate('prescriptionId', 'fileUrl validationStatus');

    // Send notifications to all pharmacists and admins
    try {
      // Get all pharmacists and admins
      const pharmacists = await User.find({ role: 'pharmacist', isActive: true });
      const admins = await User.find({ role: 'admin', isActive: true });
      
      const notificationRecipients = [...pharmacists, ...admins];
      
      // Send notification to each recipient
      for (const recipient of notificationRecipients) {
        await createNotification(
          recipient._id,
          'order_update',
          'New Order Received',
          `A new order #${order._id.toString().slice(-8)} has been placed by ${req.user.name || 'Customer'}. Total: ₹${total.toFixed(2)}`,
          {
            orderId: order._id,
            orderTotal: total,
            priority: 'high',
            actionUrl: `/orders/${order._id}`
          }
        );
      }
    } catch (notificationError) {
      // Log error but don't fail the order creation
      console.error('Error sending order notifications:', notificationError);
    }

    // Send confirmation email + WhatsApp with invoice (async, non-blocking)
    try {
      const orderAutomationService = require('../services/orderAutomationService');
      orderAutomationService.sendOrderConfirmationEmail(req.user.id, order.orderId).catch(err => {
        console.error('📧 Failed to send order confirmation email:', err.message);
      });
      orderAutomationService.sendOrderInvoiceWhatsApp(req.user.id, order.orderId).catch(err => {
        console.error('📱 Failed to send WhatsApp invoice:', err.message);
      });
    } catch (emailError) {
      console.error('Error sending email/WhatsApp notifications:', emailError);
    }

    successResponse(res, populatedOrder, 'Order created successfully. Proceed to payment.', 201);
  } catch (error) {
    console.error('❌ [ORDER] Error creating order:', error);
    console.error('❌ [ORDER] Error name:', error.name);
    console.error('❌ [ORDER] Error message:', error.message);
    console.error('❌ [ORDER] Error stack:', error.stack);
    errorResponse(res, 'Error creating order', 500, error.message);
  }
};

/**
 * @desc    Get all orders for current user
 * @route   GET /api/v1/orders
 * @access  Private
 */
exports.getMyOrders = async (req, res) => {
  try {
    const { page = 1, limit = 10, status } = req.query;

    // Build query
    const query = { userId: req.user.id };

    if (status && status !== 'all') {
      // 'active' is a UI concept — map it to the real in-progress statuses
      if (status === 'active') {
        query.status = { $in: ['pending', 'pending_payment', 'confirmed', 'payment_successful', 'approved', 'preparing', 'dispatched'] };
      } else {
        query.status = status;
      }
    }

    // Pagination
    const { skip, limit: pageLimit } = paginate(page, limit);

    // Get orders
    const orders = await Order.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(pageLimit)
      .populate('items.medicineId', 'name genericName form dosage price')
      .populate('prescriptionId', 'fileUrl validationStatus')
      .select('-__v');

    // Get total count
    const total = await Order.countDocuments(query);

    // Get pagination metadata
    const pagination = getPaginationMeta(total, parseInt(page), parseInt(limit));

    successResponse(res, {
      orders,
      pagination
    }, 'Orders fetched successfully');
  } catch (error) {
    errorResponse(res, 'Error fetching orders', 500, error.message);
  }
};

/**
 * @desc    Get single order by ID
 * @route   GET /api/v1/orders/:id
 * @access  Private
 */
exports.getOrderById = async (req, res) => {
  try {
    const { id } = req.params;

    // Support both MongoDB _id and human-readable orderId (e.g. ORD_xxx)
    let order = null;
    if (id.match(/^[a-f\d]{24}$/i)) {
      // Looks like a MongoDB ObjectId
      order = await Order.findById(id)
        .populate('items.medicineId', 'name genericName form dosage price manufacturer')
        .populate('prescriptionId', 'fileUrl validationStatus validatedBy')
        .populate('approvedBy', 'name email role');
    }
    if (!order) {
      // Fall back to searching by orderId string (e.g. ORD_20260228_001_ABC)
      order = await Order.findOne({ orderId: id })
        .populate('items.medicineId', 'name genericName form dosage price manufacturer')
        .populate('prescriptionId', 'fileUrl validationStatus validatedBy')
        .populate('approvedBy', 'name email role');
    }

    if (!order) {
      return errorResponse(res, 'Order not found', 404);
    }

    // Check if order belongs to current user
    if (order.userId.toString() !== req.user.id) {
      return errorResponse(res, 'You are not authorized to view this order', 403);
    }

    successResponse(res, order, 'Order details fetched successfully');
  } catch (error) {
    if (error.kind === 'ObjectId') {
      return errorResponse(res, 'Invalid order ID', 400);
    }
    errorResponse(res, 'Error fetching order', 500, error.message);
  }
};

/**
 * @desc    Update order (only if status is pending_payment)
 * @route   PUT /api/v1/orders/:id
 * @access  Private
 */
exports.updateOrder = async (req, res) => {
  try {
    const { id } = req.params;
    const { items, deliveryOption, familyMemberId } = req.body;

    const order = await Order.findById(id);

    if (!order) {
      return errorResponse(res, 'Order not found', 404);
    }

    // Check if order belongs to current user
    if (order.userId.toString() !== req.user.id) {
      return errorResponse(res, 'You are not authorized to update this order', 403);
    }

    // Check if order can be updated
    if (order.status !== 'pending_payment') {
      return errorResponse(res, 'Order can only be updated when status is pending_payment', 400);
    }

    // Update items if provided
    if (items && Array.isArray(items) && items.length > 0) {
      // Validate and recalculate
      const orderItems = [];
      let subtotal = 0;

      for (const item of items) {
        const medicine = await Medicine.findById(item.medicineId);

        if (!medicine || !medicine.isActive) {
          return errorResponse(res, `Medicine ${item.medicineId} not available`, 400);
        }

        if (medicine.stockQuantity < item.quantity) {
          return errorResponse(res, `Insufficient stock for ${medicine.name}`, 400);
        }

        const itemPrice = medicine.price * item.quantity;
        subtotal += itemPrice;

        orderItems.push({
          medicineId: medicine._id,
          quantity: item.quantity,
          dosage: item.dosage || medicine.dosage,
          frequency: item.frequency,
          price: medicine.price
        });
      }

      // Recalculate totals
      order.items = orderItems;
      order.subtotal = subtotal;
      order.gst = subtotal * 0.12;
    }

    // Update delivery option if provided
    if (deliveryOption) {
      let deliveryCharge = 0;
      switch (deliveryOption) {
        case 'express':
          deliveryCharge = 100;
          break;
        case 'emergency':
          deliveryCharge = 200;
          break;
        case 'standard':
        default:
          deliveryCharge = 50;
          break;
      }
      order.deliveryOption = deliveryOption;
      order.deliveryCharge = deliveryCharge;
    }

    // Update family member if provided
    if (familyMemberId !== undefined) {
      order.familyMemberId = familyMemberId;
    }

    // Recalculate total
    order.total = order.subtotal + order.gst + order.deliveryCharge;

    await order.save();

    const updatedOrder = await Order.findById(order._id)
      .populate('items.medicineId', 'name genericName form dosage price');

    successResponse(res, updatedOrder, 'Order updated successfully');
  } catch (error) {
    errorResponse(res, 'Error updating order', 500, error.message);
  }
};

/**
 * @desc    Cancel order
 * @route   DELETE /api/v1/orders/:id
 * @access  Private
 */
exports.cancelOrder = async (req, res) => {
  try {
    const { id } = req.params;

    const order = await Order.findById(id);

    if (!order) {
      return errorResponse(res, 'Order not found', 404);
    }

    // Check if order belongs to current user
    if (order.userId.toString() !== req.user.id) {
      return errorResponse(res, 'You are not authorized to cancel this order', 403);
    }

    // Check if order can be cancelled
    if (['dispatched', 'delivered', 'cancelled'].includes(order.status)) {
      return errorResponse(res, `Order cannot be cancelled. Current status: ${order.status}`, 400);
    }

    order.status = 'cancelled';
    await order.save();

    successResponse(res, order, 'Order cancelled successfully');
  } catch (error) {
    errorResponse(res, 'Error cancelling order', 500, error.message);
  }
};

/**
 * @desc    Reorder (create new order from previous order)
 * @route   POST /api/v1/orders/:id/reorder
 * @access  Private
 */
exports.reorderOrder = async (req, res) => {
  try {
    const { id } = req.params;

    const previousOrder = await Order.findById(id).populate('items.medicineId');

    if (!previousOrder) {
      return errorResponse(res, 'Previous order not found', 404);
    }

    // Check if order belongs to current user
    if (previousOrder.userId.toString() !== req.user.id) {
      return errorResponse(res, 'You are not authorized to reorder this order', 403);
    }

    // Check medicine availability
    const orderItems = [];
    let subtotal = 0;
    const outOfStockItems = [];

    for (const item of previousOrder.items) {
      const medicine = await Medicine.findById(item.medicineId);

      if (!medicine || !medicine.isActive) {
        outOfStockItems.push({
          name: item.medicineId.name,
          reason: 'Not available'
        });
        continue;
      }

      if (medicine.stockQuantity < item.quantity) {
        outOfStockItems.push({
          name: medicine.name,
          reason: `Insufficient stock. Available: ${medicine.stockQuantity}`
        });
        continue;
      }

      const itemPrice = medicine.price * item.quantity;
      subtotal += itemPrice;

      orderItems.push({
        medicineId: medicine._id,
        quantity: item.quantity,
        dosage: item.dosage,
        frequency: item.frequency,
        price: medicine.price
      });
    }

    if (orderItems.length === 0) {
      return errorResponse(res, 'No items available for reorder', 400);
    }

    // Calculate totals
    const gst = subtotal * 0.12;
    let deliveryCharge = 50;
    if (previousOrder.deliveryOption === 'express') deliveryCharge = 100;
    if (previousOrder.deliveryOption === 'emergency') deliveryCharge = 200;
    const total = subtotal + gst + deliveryCharge;

    // Create new order
    const newOrder = await Order.create({
      userId: req.user.id,
      items: orderItems,
      familyMemberId: previousOrder.familyMemberId,
      subtotal,
      gst,
      deliveryCharge,
      total,
      deliveryOption: previousOrder.deliveryOption,
      status: 'pending_payment'
    });

    const populatedOrder = await Order.findById(newOrder._id)
      .populate('items.medicineId', 'name genericName form dosage price');

    successResponse(res, {
      order: populatedOrder,
      outOfStockItems: outOfStockItems.length > 0 ? outOfStockItems : undefined
    }, 'Order recreated successfully', 201);
  } catch (error) {
    errorResponse(res, 'Error reordering', 500, error.message);
  }
};

/**
 * @desc    Get order status
 * @route   GET /api/v1/orders/:id/status
 * @access  Private
 */
exports.getOrderStatus = async (req, res) => {
  try {
    const { id } = req.params;

    // Find order by ID or orderId string
    const order = await Order.findById(id)
      .select('_id orderId userId status statusHistory total items createdAt deliveredAt')
      .populate('items.medicineId', 'name dosage');

    if (!order) {
      return errorResponse(res, 'Order not found', 404);
    }

    // Check if order belongs to current user (optional - allow both authenticated and unauthenticated access)
    // For agent calls, we allow access without user check
    if (req.user && order.userId.toString() !== req.user.id) {
      return errorResponse(res, 'You are not authorized to view this order', 403);
    }

    successResponse(res, {
      orderId: order.orderId,
      currentStatus: order.status,
      items: order.items.map(item => ({
        medicine: item.medicineId?.name || 'Unknown',
        dosage: item.medicineId?.dosage || '',
        quantity: item.quantity
      })),
      total: order.total,
      createdAt: order.createdAt,
      deliveredAt: order.deliveredAt,
      statusHistory: (order.statusHistory || []).map(sh => ({
        status: sh.status,
        timestamp: sh.timestamp,
        note: sh.note
      }))
    }, 'Order status fetched successfully');
  } catch (error) {
    errorResponse(res, 'Error fetching order status', 500, error.message);
  }
};

/**
 * @desc    Get order tracking details
 * @route   GET /api/v1/orders/:id/tracking
 * @access  Private
 */
exports.getOrderTracking = async (req, res) => {
  try {
    const { id } = req.params;

    let order = null;
    if (id.match(/^[a-f\d]{24}$/i)) {
      order = await Order.findById(id).select('orderId trackingId status statusHistory createdAt deliveredAt deliveryOption userId');
    }
    if (!order) {
      order = await Order.findOne({ orderId: id }).select('orderId trackingId status statusHistory createdAt deliveredAt deliveryOption userId');
    }

    if (!order) {
      return errorResponse(res, 'Order not found', 404);
    }

    // Check if order belongs to current user
    if (order.userId.toString() !== req.user.id) {
      return errorResponse(res, 'You are not authorized to view this order', 403);
    }

    // Calculate estimated delivery
    let estimatedDelivery = null;
    if (order.status !== 'delivered' && order.status !== 'cancelled') {
      const daysToAdd = order.deliveryOption === 'emergency' ? 1 : 
                       order.deliveryOption === 'express' ? 2 : 5;
      estimatedDelivery = new Date(order.createdAt);
      estimatedDelivery.setDate(estimatedDelivery.getDate() + daysToAdd);
    }

    successResponse(res, {
      orderId: order.orderId,
      trackingId: order.trackingId || 'Tracking ID will be assigned after dispatch',
      currentStatus: order.status,
      deliveryOption: order.deliveryOption,
      estimatedDelivery,
      actualDelivery: order.deliveredAt,
      statusHistory: order.statusHistory
    }, 'Tracking details fetched successfully');
  } catch (error) {
    errorResponse(res, 'Error fetching tracking details', 500, error.message);
  }
};

/**
 * @desc    Send invoice to WhatsApp via n8n webhook
 * @route   POST /api/v1/orders/:id/send-invoice-whatsapp
 * @access  Private
 */
exports.sendInvoiceToWhatsApp = async (req, res) => {
  try {
    const { id: orderId } = req.params;

    // Get order with populated user data
    const order = await Order.findById(orderId).populate('userId');

    if (!order) {
      return errorResponse(res, 'Order not found', 404);
    }

    // Check if order belongs to current user
    if (order.userId._id.toString() !== req.user.id) {
      return errorResponse(res, 'You are not authorized to send invoice for this order', 403);
    }

    // Prepare invoice data
    const invoiceData = {
      orderId: order.orderId,
      orderDetails: {
        items: order.items || [],
        subtotal: order.subtotal || 0,
        gst: order.gst || 0,
        deliveryCharge: order.deliveryCharge || 0,
        total: order.total || order.totalAmount || 0,
      },
      customerInfo: {
        name: order.userId?.name || 'Customer',
        phone: order.userId?.phone || req.body.phone || '',
        email: order.userId?.email || '',
      },
      paymentInfo: {
        status: order.status || 'completed',
        amount: order.total || order.totalAmount || 0,
        orderId: order.orderId,
        timestamp: new Date().toISOString(),
      },
    };

    // Get n8n webhook URL from config
    const config = getConfig();
    const N8N_WEBHOOK_URL = config.n8nWebhookUrl;
    if (!N8N_WEBHOOK_URL) {
      console.error('❌ [WEBHOOK] N8N_WEBHOOK_URL not configured in environment');
      return errorResponse(res, 'WhatsApp service not configured', 500);
    }

    // Send to n8n webhook
    console.log(`📤 [WEBHOOK] Sending invoice to n8n webhook for order ${order.orderId}`);
    
    const response = await fetch(N8N_WEBHOOK_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(invoiceData),
    });

    if (!response.ok) {
      console.error(`❌ [WEBHOOK] n8n returned status ${response.status}`);
      const responseText = await response.text();
      console.error('❌ [WEBHOOK] Response:', responseText);
      return errorResponse(res, 'Failed to send invoice via WhatsApp', 500);
    }

    console.log(`✅ [WEBHOOK] Invoice sent successfully to WhatsApp`);
    successResponse(res, { 
      orderId: order.orderId,
      message: 'Invoice sent to WhatsApp successfully'
    }, 'Invoice sent successfully');

  } catch (error) {
    console.error('❌ [WEBHOOK] Error sending invoice:', error);
    errorResponse(res, 'Error sending invoice to WhatsApp', 500, error.message);
  }
};

