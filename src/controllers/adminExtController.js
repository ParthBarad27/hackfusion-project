const Medicine = require('../models/Medicine');
const Order = require('../models/Order');
const User = require('../models/User');
const Payment = require('../models/Payment');
const Prescription = require('../models/Prescription');
const { Config, defaultConfigs } = require('../models/Config');
const csv = require('csv-parser');
const fs = require('fs');
const { createObjectCsvWriter } = require('csv-writer');

// ====================
// MEDICINE MANAGEMENT (Prompt 59)
// ====================

const createMedicine = async (req, res) => {
  try {
    const medicine = new Medicine(req.body);
    await medicine.save();

    res.status(201).json({
      success: true,
      data: { message: 'Medicine created successfully', medicine }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: { message: 'Error creating medicine', details: error.message }
    });
  }
};

const updateMedicine = async (req, res) => {
  try {
    const medicine = await Medicine.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    );

    if (!medicine) {
      return res.status(404).json({
        success: false,
        error: { message: 'Medicine not found', code: 'NOT_FOUND' }
      });
    }

    res.status(200).json({
      success: true,
      data: { message: 'Medicine updated successfully', medicine }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: { message: 'Error updating medicine', details: error.message }
    });
  }
};

const deleteMedicine = async (req, res) => {
  try {
    const medicine = await Medicine.findById(req.params.id);
    
    if (!medicine) {
      return res.status(404).json({
        success: false,
        error: { message: 'Medicine not found', code: 'NOT_FOUND' }
      });
    }

    // Check if medicine is in any active orders
    const activeOrders = await Order.countDocuments({
      'items.medicineId': medicine._id,
      status: { $in: ['pending_payment', 'payment_successful', 'approved', 'preparing', 'dispatched'] }
    });

    if (activeOrders > 0) {
      return res.status(400).json({
        success: false,
        error: { 
          message: 'Cannot delete medicine with active orders',
          code: 'HAS_ACTIVE_ORDERS',
          activeOrders
        }
      });
    }

    // Soft delete
    medicine.isActive = false;
    await medicine.save();

    res.status(200).json({
      success: true,
      data: { message: 'Medicine deleted successfully' }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: { message: 'Error deleting medicine', details: error.message }
    });
  }
};

const bulkUploadMedicines = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: { message: 'No CSV file uploaded', code: 'NO_FILE' }
      });
    }

    const medicines = [];
    const errors = [];

    // Parse CSV file
    await new Promise((resolve, reject) => {
      fs.createReadStream(req.file.path)
        .pipe(csv())
        .on('data', (row) => {
          medicines.push(row);
        })
        .on('end', resolve)
        .on('error', reject);
    });

    const results = { success: [], failed: [] };

    // Process each medicine
    for (let i = 0; i < medicines.length; i++) {
      try {
        const medicineData = medicines[i];
        
        // Basic validation
        if (!medicineData.name || !medicineData.price) {
          results.failed.push({ row: i + 1, error: 'Missing required fields: name, price' });
          continue;
        }

        const medicine = new Medicine({
          name: medicineData.name,
          genericName: medicineData.genericName || '',
          dosage: medicineData.dosage || '',
          form: medicineData.form || 'tablet',
          stockQuantity: parseInt(medicineData.stockQuantity) || 0,
          unit: medicineData.unit || 'pieces',
          price: parseFloat(medicineData.price),
          prescriptionRequired: medicineData.prescriptionRequired === 'true',
          riskLevel: medicineData.riskLevel || 'low',
          category: medicineData.category || 'general',
          manufacturer: medicineData.manufacturer || '',
          description: medicineData.description || ''
        });

        await medicine.save();
        results.success.push({ row: i + 1, medicine: medicine.name });
      } catch (error) {
        results.failed.push({ row: i + 1, error: error.message });
      }
    }

    // Clean up uploaded file
    fs.unlinkSync(req.file.path);

    res.status(200).json({
      success: true,
      data: {
        message: 'Bulk upload completed',
        total: medicines.length,
        success: results.success.length,
        failed: results.failed.length,
        results
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: { message: 'Error uploading medicines', details: error.message }
    });
  }
};

// ====================
// SYSTEM CONFIGURATION (Prompt 60)
// ====================

const getSystemConfig = async (req, res) => {
  try {
    const configs = await Config.find().select('-__v');
    
    // If no configs exist, initialize with defaults
    if (configs.length === 0) {
      await Config.insertMany(defaultConfigs);
      const newConfigs = await Config.find().select('-__v');
      return res.status(200).json({
        success: true,
        data: { configs: newConfigs, message: 'Initialized with default configurations' }
      });
    }

    res.status(200).json({
      success: true,
      data: { configs }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: { message: 'Error fetching system config', details: error.message }
    });
  }
};

const updateSystemConfig = async (req, res) => {
  try {
    const { key, value } = req.body;

    if (!key) {
      return res.status(400).json({
        success: false,
        error: { message: 'Config key is required', code: 'MISSING_KEY' }
      });
    }

    const config = await Config.findOneAndUpdate(
      { key },
      { value, updatedBy: req.user.id },
      { new: true, upsert: true }
    );

    res.status(200).json({
      success: true,
      data: { message: 'Configuration updated successfully', config }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: { message: 'Error updating config', details: error.message }
    });
  }
};

const getFeatureFlags = async (req, res) => {
  try {
    const features = await Config.find({ category: 'features' });
    
    const featureFlags = {};
    features.forEach(feature => {
      featureFlags[feature.key] = feature.value;
    });

    res.status(200).json({
      success: true,
      data: { features: featureFlags }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: { message: 'Error fetching feature flags', details: error.message }
    });
  }
};

const updateFeatureFlags = async (req, res) => {
  try {
    const { feature, enabled } = req.body;

    if (!feature || typeof enabled !== 'boolean') {
      return res.status(400).json({
        success: false,
        error: { message: 'Feature name and enabled status required', code: 'INVALID_INPUT' }
      });
    }

    const config = await Config.findOneAndUpdate(
      { key: feature, category: 'features' },
      { value: enabled, updatedBy: req.user.id },
      { new: true }
    );

    if (!config) {
      return res.status(404).json({
        success: false,
        error: { message: 'Feature not found', code: 'NOT_FOUND' }
      });
    }

    res.status(200).json({
      success: true,
      data: { message: `Feature ${enabled ? 'enabled' : 'disabled'}`, config }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: { message: 'Error updating feature flag', details: error.message }
    });
  }
};

// ====================
// ANALYTICS (Prompt 61)
// ====================

const getSystemAnalytics = async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    
    const dateFilter = {};
    if (startDate) dateFilter.$gte = new Date(startDate);
    if (endDate) dateFilter.$lte = new Date(endDate);

    // Get today's date range for revenueToday
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    // Total users (all roles)
    const totalUsers = await User.countDocuments();
    const activeUsers = await User.countDocuments({ isActive: true });
    const totalPatients = await User.countDocuments({ role: 'user' });
    const totalPharmacists = await User.countDocuments({ role: 'pharmacist' });
    const totalAdmins = await User.countDocuments({ role: 'admin' });
    
    // Total orders
    const totalOrders = await Order.countDocuments(
      dateFilter.$gte || dateFilter.$lte ? { createdAt: dateFilter } : {}
    );
    
    // Orders by status
    const pendingOrders = await Order.countDocuments({ status: 'payment_successful' });
    const approvedOrders = await Order.countDocuments({ status: { $in: ['approved', 'preparing'] } });
    const deliveredOrders = await Order.countDocuments({ status: 'delivered' });
    
    // Revenue calculations
    const totalRevenue = await Payment.aggregate([
      { $match: { status: 'captured' } },
      { $group: { _id: null, total: { $sum: '$amount' } } }
    ]);

    // Revenue today
    const revenueToday = await Payment.aggregate([
      { 
        $match: { 
          status: 'captured',
          createdAt: { $gte: today, $lt: tomorrow }
        } 
      },
      { $group: { _id: null, total: { $sum: '$amount' } } }
    ]);

    // Prescriptions
    const totalPrescriptions = await Prescription.countDocuments();
    const pendingReviews = await Prescription.countDocuments({
      validationStatus: 'pending'
    });
    const validatedPrescriptions = await Prescription.countDocuments({
      validationStatus: 'validated'
    });

    // Medicines & Inventory
    const totalMedicines = await Medicine.countDocuments({ isActive: true });
    const lowStockCount = await Medicine.countDocuments({
      isActive: true,
      stockQuantity: { $lt: 10 }
    });
    const outOfStock = await Medicine.countDocuments({
      isActive: true,
      stockQuantity: 0
    });

    // AI traces (placeholder - can be replaced with actual AI service data)
    const aiTraces = 0;

    res.status(200).json({
      success: true,
      data: {
        // User statistics
        totalUsers,
        activeUsers,
        totalPatients,
        totalPharmacists,
        totalAdmins,
        
        // Order statistics
        totalOrders,
        pendingOrders,
        approvedOrders,
        deliveredOrders,
        
        // Revenue
        totalRevenue: totalRevenue[0]?.total || 0,
        revenueToday: revenueToday[0]?.total || 0,
        
        // Prescriptions
        totalPrescriptions,
        pendingReviews,
        validatedPrescriptions,
        
        // Inventory
        totalMedicines,
        lowStockCount,
        outOfStock,
        
        // System
        aiTraces
      }
    });
  } catch (error) {
    console.error('Error fetching analytics:', error);
    res.status(500).json({
      success: false,
      error: { message: 'Error fetching analytics', details: error.message }
    });
  }
};

const getOrderAnalytics = async (req, res) => {
  try {
    const ordersByStatus = await Order.aggregate([
      { $group: { _id: '$status', count: { $sum: 1 }, totalRevenue: { $sum: '$total' } } }
    ]);

    const revenueByDate = await Order.aggregate([
      { $match: { status: { $in: ['delivered', 'dispatched'] } } },
      { 
        $group: { 
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
          revenue: { $sum: '$total' },
          orders: { $sum: 1 }
        }
      },
      { $sort: { _id: -1 } },
      { $limit: 30 }
    ]);

    const topMedicines = await Order.aggregate([
      { $unwind: '$items' },
      { $group: { _id: '$items.medicineId', totalQuantity: { $sum: '$items.quantity' } } },
      { $sort: { totalQuantity: -1 } },
      { $limit: 10 },
      { $lookup: { from: 'medicines', localField: '_id', foreignField: '_id', as: 'medicine' } },
      { $unwind: '$medicine' }
    ]);

    res.status(200).json({
      success: true,
      data: { ordersByStatus, revenueByDate, topMedicines }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: { message: 'Error fetching order analytics', details: error.message }
    });
  }
};

// ====================
// REPORTS (Prompt 62)
// ====================

const generateSalesReport = async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    
    const query = { status: { $in: ['delivered', 'dispatched'] } };
    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) query.createdAt.$gte = new Date(startDate);
      if (endDate) query.createdAt.$lte = new Date(endDate);
    }

    const orders = await Order.find(query)
      .populate('userId', 'name email')
      .populate('items.medicineId', 'name');

    // Generate CSV
    const csvWriter = createObjectCsvWriter({
      path: `./uploads/reports/sales_${Date.now()}.csv`,
      header: [
        { id: 'orderId', title: 'Order ID' },
        { id: 'customerName', title: 'Customer' },
        { id: 'customerEmail', title: 'Email' },
        { id: 'total', title: 'Amount' },
        { id: 'status', title: 'Status' },
        { id: 'date', title: 'Date' }
      ]
    });

    const records = orders.map(order => ({
      orderId: order.orderId,
      customerName: order.userId?.name || 'N/A',
      customerEmail: order.userId?.email || 'N/A',
      total: order.total,
      status: order.status,
      date: order.createdAt.toISOString().split('T')[0]
    }));

    await csvWriter.writeRecords(records);

    res.status(200).json({
      success: true,
      data: { message: 'Sales report generated', records: records.length }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: { message: 'Error generating sales report', details: error.message }
    });
  }
};

const generateInventoryReport = async (req, res) => {
  try {
    const medicines = await Medicine.find({ isActive: true });

    const csvWriter = createObjectCsvWriter({
      path: `./uploads/reports/inventory_${Date.now()}.csv`,
      header: [
        { id: 'name', title: 'Medicine Name' },
        { id: 'genericName', title: 'Generic Name' },
        { id: 'stockQuantity', title: 'Stock' },
        { id: 'price', title: 'Price' },
        { id: 'category', title: 'Category' }
      ]
    });

    await csvWriter.writeRecords(medicines);

    res.status(200).json({
      success: true,
      data: { message: 'Inventory report generated', medicines: medicines.length }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: { message: 'Error generating inventory report', details: error.message }
    });
  }
};

module.exports = {
  createMedicine,
  updateMedicine,
  deleteMedicine,
  bulkUploadMedicines,
  getSystemConfig,
  updateSystemConfig,
  getFeatureFlags,
  updateFeatureFlags,
  getSystemAnalytics,
  getOrderAnalytics,
  generateSalesReport,
  generateInventoryReport
};
