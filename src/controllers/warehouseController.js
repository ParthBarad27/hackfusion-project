const Order = require('../models/Order');
const Medicine = require('../models/Medicine');
const { successResponse, errorResponse } = require('../utils/responseHandler');

// Prompt 54: Trigger Fulfillment
const triggerFulfillment = async (req, res) => {
  try {
    const { orderId, paymentId, triggerFulfillment: shouldTrigger } = req.body;

    if (!orderId) {
      return errorResponse(res, 'Order ID is required', 400);
    }

    const order = await Order.findById(orderId)
      .populate('userId', 'name phone address')
      .populate('items.medicineId', 'name stockQuantity price');

    if (!order) {
      return errorResponse(res, 'Order not found', 404);
    }

    // Check if order is in approved or payment_successful status
    if (!['approved', 'payment_successful'].includes(order.status)) {
      return errorResponse(res, `Cannot fulfill order with status: ${order.status}`, 400);
    }

    // Verify payment if paymentId provided
    if (paymentId && order.paymentId !== paymentId) {
      return errorResponse(res, 'Payment ID mismatch', 400);
    }

    // Deduct inventory for each medicine
    let inventoryDeducted = true;
    const inventoryDeductionResults = [];

    for (const item of order.items) {
      try {
        const medicine = await Medicine.findById(item.medicineId._id);
        
        if (!medicine) {
          inventoryDeducted = false;
          inventoryDeductionResults.push({
            medicineId: item.medicineId._id,
            medicineName: item.medicineId.name,
            quantity: item.quantity,
            success: false,
            reason: 'Medicine not found'
          });
          continue;
        }

        if (medicine.stockQuantity < item.quantity) {
          inventoryDeducted = false;
          inventoryDeductionResults.push({
            medicineId: item.medicineId._id,
            medicineName: item.medicineId.name,
            quantity: item.quantity,
            availableStock: medicine.stockQuantity,
            success: false,
            reason: 'Insufficient stock'
          });
          continue;
        }

        // Deduct inventory
        medicine.stockQuantity -= item.quantity;
        await medicine.save();

        inventoryDeductionResults.push({
          medicineId: item.medicineId._id,
          medicineName: item.medicineId.name,
          quantity: item.quantity,
          remainingStock: medicine.stockQuantity,
          success: true
        });
      } catch (error) {
        inventoryDeducted = false;
        inventoryDeductionResults.push({
          medicineId: item.medicineId._id,
          medicineName: item.medicineId.name,
          quantity: item.quantity,
          success: false,
          reason: error.message
        });
      }
    }

    // If inventory deduction failed, return error
    if (!inventoryDeducted) {
      return errorResponse(res, 'Inventory deduction failed for some items', 400, {
        inventoryResults: inventoryDeductionResults
      });
    }

    // Prepare fulfillment payload
    const fulfillmentPayload = {
      orderId: order._id,
      orderIdString: order.orderId,
      customer: {
        name: order.userId.name,
        phone: order.userId.phone,
        address: order.userId.address
      },
      items: order.items.map(item => ({
        medicineId: item.medicineId._id,
        medicineName: item.medicineId.name,
        quantity: item.quantity,
        dosage: item.dosage,
        binLocation: 'A-' + Math.floor(Math.random() * 100), // Mock bin location
        price: item.price,
        totalPrice: item.price * item.quantity
      })),
      deliveryOption: order.deliveryOption,
      priority: order.deliveryOption === 'emergency' ? 'high' : 
                order.deliveryOption === 'express' ? 'medium' : 'low',
      totalAmount: order.total
    };

    // Update order status
    order.status = 'preparing';
    if (!order.statusHistory) {
      order.statusHistory = [];
    }
    order.statusHistory.push({
      status: 'preparing',
      timestamp: new Date(),
      note: 'Order sent to warehouse for fulfillment. Inventory deducted.',
      updatedBy: req.user?.id || 'system'
    });

    await order.save();

    successResponse(res, {
      message: 'Fulfillment triggered successfully',
      warehousingData: {
        orderId: order.orderId,
        status: 'PACKING',
        inventoryUpdated: true,
        inventoryDeductionResults: inventoryDeductionResults,
        estimatedDispatchTime: new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString() // 2 hours from now
      },
      fulfillmentPayload: fulfillmentPayload
    }, 'Warehouse fulfillment triggered');
  } catch (error) {
    console.error('Error triggering fulfillment:', error);
    errorResponse(res, 'Error triggering fulfillment', 500, error.message);
  }
};

// Prompt 54: Get Warehouse Order Status
const getWarehouseOrderStatus = async (req, res) => {
  try {
    const { id } = req.params;

    const order = await Order.findById(id)
      .populate('items.medicineId', 'name packaging');

    if (!order) {
      return errorResponse(res, 'Order not found', 404);
    }

    // Get warehouse status based on order status
    const warehouseStatus = {
      orderId: order.orderId,
      warehouseStatus: order.status,
      items: order.items.map(item => ({
        medicine: item.medicineId.name,
        quantity: item.quantity,
        picked: !['pending_payment', 'payment_successful', 'approved'].includes(order.status),
        packed: ['dispatched', 'delivered'].includes(order.status)
      })),
      estimatedDispatch: ['preparing'].includes(order.status) 
        ? new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString() // 2 hours from now
        : null,
      statusHistory: order.statusHistory || []
    };

    successResponse(res, warehouseStatus, 'Warehouse order status retrieved');
  } catch (error) {
    console.error('Error getting warehouse order status:', error);
    errorResponse(res, 'Error getting warehouse order status', 500, error.message);
  }
};

// Prompt 54: Mark As Dispatched
const markAsDispatched = async (req, res) => {
  try {
    const { id } = req.params;
    const { trackingId, courierName, estimatedDelivery } = req.body;

    const order = await Order.findById(id)
      .populate('userId', 'name email phone');

    if (!order) {
      return errorResponse(res, 'Order not found', 404);
    }

    // Check if order is in preparing status
    if (order.status !== 'preparing') {
      return errorResponse(res, `Cannot dispatch order with status: ${order.status}`, 400);
    }

    // Update order
    order.status = 'dispatched';
    order.trackingId = trackingId || `TRK${Date.now()}`;
    order.courierName = courierName;
    order.estimatedDelivery = estimatedDelivery ? new Date(estimatedDelivery) : null;

    if (!order.statusHistory) {
      order.statusHistory = [];
    }
    order.statusHistory.push({
      status: 'dispatched',
      timestamp: new Date(),
      note: `Order dispatched via ${courierName || 'courier'}. Tracking: ${order.trackingId}`,
      updatedBy: req.user?.id || 'system'
    });

    await order.save();

    successResponse(res, {
      orderId: order.orderId,
      status: order.status,
      trackingId: order.trackingId,
      courierName: order.courierName,
      estimatedDelivery: order.estimatedDelivery
    }, 'Order marked as dispatched');
  } catch (error) {
    console.error('Error marking as dispatched:', error);
    errorResponse(res, 'Error marking as dispatched', 500, error.message);
  }
};

// Prompt 54: Warehouse Webhook (external system callback)
const warehouseWebhook = async (req, res) => {
  try {
    const { orderId, status, notes } = req.body;

    if (!orderId || !status) {
      return errorResponse(res, 'Missing orderId or status', 400);
    }

    // Find order by orderId string
    const order = await Order.findOne({ orderId });

    if (!order) {
      return errorResponse(res, 'Order not found', 404);
    }

    // Update order based on warehouse status
    if (status === 'picked' || status === 'packed') {
      if (!order.statusHistory) {
        order.statusHistory = [];
      }
      order.statusHistory.push({
        status: status,
        timestamp: new Date(),
        note: notes || `Items ${status} in warehouse`
      });
      await order.save();
    }

    console.log(`Warehouse webhook for order ${orderId}: ${status}`);

    successResponse(res, { orderId, status }, 'Webhook received');
  } catch (error) {
    console.error('Error processing warehouse webhook:', error);
    errorResponse(res, 'Error processing warehouse webhook', 500, error.message);
  }
};

module.exports = {
  triggerFulfillment,
  getWarehouseOrderStatus,
  markAsDispatched,
  warehouseWebhook
};
