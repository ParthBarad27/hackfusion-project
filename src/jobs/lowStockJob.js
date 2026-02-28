// Prompt 84: Low Stock Alert Job
const Medicine = require('../models/Medicine');
const InventoryLog = require('../models/InventoryLog');
const notificationService = require('../services/notificationService');
const { triggerLowStockAlert } = require('../utils/n8n');
const User = require('../models/User');

const lowStockJob = async () => {
  console.log('📦 Running low stock alert job...');
  
  try {
    const startTime = Date.now();
    let alertsCreated = 0;

    // Get default low stock threshold from config
    const lowStockThreshold = 20;

    // Find medicines with low stock
    const lowStockMedicines = await Medicine.find({
      isActive: true,
      stock: { $lt: lowStockThreshold }
    }).sort({ stock: 1 }); // Sort by lowest stock first

    console.log(`Found ${lowStockMedicines.length} medicines with low stock`);

    for (const medicine of lowStockMedicines) {
      try {
        // Calculate demand velocity (units sold in last 30 days)
        const demandVelocity = await calculateDemandVelocity(medicine._id);

        // Calculate priority based on stock level and demand
        const daysUntilStockout = medicine.stock / (demandVelocity || 1);
        const priority = daysUntilStockout < 7 ? 'high' : daysUntilStockout < 14 ? 'medium' : 'low';

        // Log the low stock alert
        await InventoryLog.create({
          medicineId: medicine._id,
          action: 'alert',
          quantityBefore: medicine.stock,
          quantityAfter: medicine.stock,
          quantityChanged: 0,
          reason: `Low stock alert - ${medicine.stock} units remaining`,
          metadata: {
            threshold: lowStockThreshold,
            demandVelocity,
            daysUntilStockout,
            priority
          }
        });

        // Get all pharmacists for notification
        const pharmacists = await User.find({ role: 'pharmacist', isActive: true });

        // Send notification to all pharmacists
        for (const pharmacist of pharmacists) {
          await notificationService.sendNotification(pharmacist._id, {
            type: 'low_stock_alert',
            title: `Low Stock: ${medicine.name}`,
            message: `Only ${medicine.stock} units remaining. Priority: ${priority.toUpperCase()}`,
            data: {
              medicineId: medicine._id,
              medicineName: medicine.name,
              currentStock: medicine.stock,
              threshold: lowStockThreshold,
              demandVelocity,
              daysUntilStockout: Math.round(daysUntilStockout),
              priority
            }
          });
        }

        // Trigger n8n webhook for low stock
        try {
          await triggerLowStockAlert({
            medicineId: medicine._id,
            medicineName: medicine.name,
            currentStock: medicine.stock,
            threshold: lowStockThreshold,
            demandVelocity,
            daysUntilStockout: Math.round(daysUntilStockout),
            priority
          });
        } catch (webhookError) {
          console.warn('n8n webhook failed for low stock alert:', webhookError.message);
        }

        alertsCreated++;
        console.log(`⚠️  Low stock alert: ${medicine.name} - ${medicine.stock} units (Priority: ${priority})`);

        // Auto-create restock order for critical items
        // TODO: Implement supplier integration
        if (daysUntilStockout < 3 && priority === 'high') {
          console.log(`🚨 Critical: ${medicine.name} will stock out in ${Math.round(daysUntilStockout)} days`);
          // await createRestockOrder(medicine._id, demandVelocity * 30); // Order 30 days worth
        }
      } catch (error) {
        console.error(`Error processing low stock for ${medicine.name}:`, error);
      }
    }

    const duration = Date.now() - startTime;
    console.log(`✅ Low stock job completed in ${duration}ms`);
    console.log(`📊 Alerts created: ${alertsCreated}`);

    return {
      success: true,
      alertsCreated,
      lowStockCount: lowStockMedicines.length,
      duration
    };
  } catch (error) {
    console.error('❌ Low stock job failed:', error);
    return {
      success: false,
      error: error.message
    };
  }
};

// Calculate demand velocity (units sold in last 30 days)
const calculateDemandVelocity = async (medicineId) => {
  try {
    const Order = require('../models/Order');
    
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

    const orders = await Order.find({
      'medicines.medicine': medicineId,
      status: { $in: ['delivered', 'processing', 'dispatched'] },
      createdAt: { $gte: thirtyDaysAgo }
    });

    let totalQuantity = 0;
    orders.forEach(order => {
      order.medicines.forEach(item => {
        if (item.medicine.toString() === medicineId.toString()) {
          totalQuantity += item.quantity;
        }
      });
    });

    // Return average units per day
    return totalQuantity / 30;
  } catch (error) {
    console.error('Error calculating demand velocity:', error);
    return 0;
  }
};

module.exports = lowStockJob;
