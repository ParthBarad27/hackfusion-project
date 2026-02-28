const Medicine = require('../models/Medicine');
const InventoryLog = require('../models/InventoryLog');

// Prompt 53: View Inventory
const viewInventory = async (req, res) => {
  try {
    const { page = 1, limit = 20, category, lowStock, status, search, sortBy = 'name' } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    const query = { isActive: true };

    // Filter by category
    if (category) {
      query.category = category;
    }

    // Filter by low stock (legacy param)
    if (lowStock === 'true') {
      query.stockQuantity = { $lt: 20 };
    }

    // Filter by stock status (frontend status filter)
    if (status === 'in-stock') {
      // stockQuantity > minStockLevel — use a post-filter approach via aggregation
      // For simplicity, we filter after fetch
    } else if (status === 'low-stock') {
      query.stockQuantity = { $gt: 0, $lte: 20 }; // Using default threshold
    } else if (status === 'out-of-stock') {
      query.stockQuantity = 0;
    }

    // Search by name
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { genericName: { $regex: search, $options: 'i' } }
      ];
    }

    // Determine sort order
    let sort = {};
    switch (sortBy) {
      case 'stock':
        sort = { stockQuantity: 1 }; // Ascending (lowest first)
        break;
      case 'price':
        sort = { price: 1 };
        break;
      case 'name':
      default:
        sort = { name: 1 };
        break;
    }

    let medicines = await Medicine.find(query)
      .sort(sort)
      .skip(skip)
      .limit(parseInt(limit));

    // Post-filter for in-stock (needs per-document minStockLevel comparison)
    if (status === 'in-stock') {
      medicines = medicines.filter(m => m.stockQuantity > (m.minStockLevel || 10));
    }

    const total = await Medicine.countDocuments(query);

    // Calculate inventory statistics
    const stats = {
      totalMedicines: total,
      lowStockCount: await Medicine.countDocuments({ 
        isActive: true, 
        stockQuantity: { $lt: 20 } 
      }),
      outOfStockCount: await Medicine.countDocuments({ 
        isActive: true, 
        stockQuantity: 0 
      }),
      totalValue: medicines.reduce((sum, med) => sum + (med.price * med.stockQuantity), 0)
    };

    res.status(200).json({
      success: true,
      data: {
        medicines,
        stats,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / parseInt(limit))
        }
      }
    });
  } catch (error) {
    console.error('Error viewing inventory:', error);
    res.status(500).json({
      success: false,
      error: {
        message: 'Error viewing inventory',
        details: error.message
      }
    });
  }
};

// Get single medicine
const getMedicine = async (req, res) => {
  try {
    const medicine = await Medicine.findById(req.params.id);

    if (!medicine) {
      return res.status(404).json({
        success: false,
        error: { message: 'Medicine not found', code: 'NOT_FOUND' }
      });
    }

    res.status(200).json({ success: true, data: medicine });
  } catch (error) {
    console.error('Error fetching medicine:', error);
    res.status(500).json({
      success: false,
      error: { message: 'Error fetching medicine', details: error.message }
    });
  }
};

// Create new medicine
const createMedicine = async (req, res) => {
  try {
    const {
      name,
      genericName,
      dosage,
      form,
      price,
      category,
      manufacturer,
      stockQuantity,
      minStockLevel,
      prescriptionRequired,
      riskLevel,
      description
    } = req.body;

    if (!name || !form || !price || !category || !manufacturer) {
      return res.status(400).json({
        success: false,
        error: { message: 'Name, form, price, category, and manufacturer are required', code: 'MISSING_FIELDS' }
      });
    }

    const medicine = await Medicine.create({
      name,
      genericName,
      dosage,
      form,
      price,
      category,
      manufacturer,
      stockQuantity: stockQuantity ?? 0,
      minStockLevel: minStockLevel ?? 10,
      prescriptionRequired: prescriptionRequired ?? false,
      riskLevel: riskLevel || 'low',
      description,
      createdBy: req.user.id
    });

    res.status(201).json({
      success: true,
      data: medicine
    });
  } catch (error) {
    console.error('Error creating medicine:', error);
    res.status(500).json({
      success: false,
      error: { message: 'Error creating medicine', details: error.message }
    });
  }
};

// Update medicine details
const updateMedicineDetails = async (req, res) => {
  try {
    const updateFields = [
      'name',
      'genericName',
      'dosage',
      'form',
      'price',
      'category',
      'manufacturer',
      'minStockLevel',
      'prescriptionRequired',
      'riskLevel',
      'description',
      'isActive'
    ];

    const updates = {};
    updateFields.forEach((field) => {
      if (req.body[field] !== undefined) updates[field] = req.body[field];
    });

    const medicine = await Medicine.findByIdAndUpdate(req.params.id, updates, { new: true });

    if (!medicine) {
      return res.status(404).json({
        success: false,
        error: { message: 'Medicine not found', code: 'NOT_FOUND' }
      });
    }

    res.status(200).json({ success: true, data: medicine });
  } catch (error) {
    console.error('Error updating medicine:', error);
    res.status(500).json({
      success: false,
      error: { message: 'Error updating medicine', details: error.message }
    });
  }
};

// Delete medicine (soft delete)
const deleteMedicine = async (req, res) => {
  try {
    const medicine = await Medicine.findByIdAndUpdate(
      req.params.id,
      { isActive: false },
      { new: true }
    );

    if (!medicine) {
      return res.status(404).json({
        success: false,
        error: { message: 'Medicine not found', code: 'NOT_FOUND' }
      });
    }

    res.status(200).json({
      success: true,
      data: { message: 'Medicine archived successfully', medicine }
    });
  } catch (error) {
    console.error('Error deleting medicine:', error);
    res.status(500).json({
      success: false,
      error: { message: 'Error deleting medicine', details: error.message }
    });
  }
};

// Prompt 53: Update Stock
const updateStock = async (req, res) => {
  try {
    const { id } = req.params;
    const { quantity, action = 'adjust', reason } = req.body;

    const parsedQuantity = typeof quantity === 'string' ? Number(quantity) : quantity;
    if (!Number.isFinite(parsedQuantity)) {
      return res.status(400).json({
        success: false,
        error: {
          message: 'Quantity must be a number',
          code: 'INVALID_QUANTITY'
        }
      });
    }

    const medicine = await Medicine.findById(id);

    if (!medicine) {
      return res.status(404).json({
        success: false,
        error: {
          message: 'Medicine not found',
          code: 'NOT_FOUND'
        }
      });
    }

    const previousQuantity = medicine.stockQuantity;
    let newQuantity;

    // Calculate new quantity based on action
    switch (action) {
      case 'add':
        newQuantity = previousQuantity + parsedQuantity;
        break;
      case 'remove':
        newQuantity = Math.max(0, previousQuantity - parsedQuantity);
        break;
      case 'adjust':
      default:
        newQuantity = parsedQuantity;
        break;
    }

    // Update medicine stock
    medicine.stockQuantity = newQuantity;
    await medicine.save();

    // Log the stock change
    const log = new InventoryLog({
      medicineId: medicine._id,
      action,
      previousQuantity,
      newQuantity,
      quantityChanged: newQuantity - previousQuantity,
      reason: reason || `Stock ${action} by pharmacist`,
      updatedBy: req.user.id
    });
    await log.save();

    res.status(200).json({
      success: true,
      data: {
        message: 'Stock updated successfully',
        medicine: {
          id: medicine._id,
          name: medicine.name,
          previousStock: previousQuantity,
          newStock: newQuantity,
          changed: newQuantity - previousQuantity
        },
        log
      }
    });
  } catch (error) {
    console.error('Error updating stock:', error);
    res.status(500).json({
      success: false,
      error: {
        message: 'Error updating stock',
        details: error.message
      }
    });
  }
};

// Bulk restock request
const bulkRestock = async (req, res) => {
  try {
    const { items } = req.body;

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        error: {
          message: 'Items array is required',
          code: 'MISSING_ITEMS'
        }
      });
    }

    const results = [];

    for (const item of items) {
      const medicineId = item?.medicineId;
      const qty = item?.quantity;
      const parsedQty = typeof qty === 'string' ? Number(qty) : qty;

      if (!medicineId || !Number.isFinite(parsedQty) || parsedQty <= 0) {
        results.push({
          medicineId,
          status: 'failed',
          message: 'Invalid medicineId or quantity'
        });
        continue;
      }

      const medicine = await Medicine.findById(medicineId);
      if (!medicine) {
        results.push({
          medicineId,
          status: 'failed',
          message: 'Medicine not found'
        });
        continue;
      }

      const previousQuantity = medicine.stockQuantity;
      const newQuantity = previousQuantity + parsedQty;

      medicine.stockQuantity = newQuantity;
      await medicine.save();

      const log = new InventoryLog({
        medicineId: medicine._id,
        action: 'add',
        previousQuantity,
        newQuantity,
        quantityChanged: newQuantity - previousQuantity,
        reason: item?.notes || `Restock for ${medicine.name}`,
        updatedBy: req.user.id
      });
      await log.save();

      const restockOrder = {
        medicineId: medicine._id,
        medicineName: medicine.name,
        quantity: parsedQty,
        supplierId: item?.supplierId || 'default_supplier',
        status: 'pending',
        requestedBy: req.user.id,
        requestedAt: new Date(),
        notes: item?.notes || `Restock request for ${medicine.name}`
      };

      results.push({
        medicineId,
        status: 'success',
        restockOrder,
        medicine: {
          id: medicine._id,
          name: medicine.name,
          previousStock: previousQuantity,
          newStock: newQuantity,
          changed: newQuantity - previousQuantity
        },
        log
      });
    }

    res.status(201).json({
      success: true,
      data: {
        message: 'Bulk restock requests created',
        results
      }
    });
  } catch (error) {
    console.error('Error triggering bulk restock:', error);
    res.status(500).json({
      success: false,
      error: {
        message: 'Error triggering bulk restock',
        details: error.message
      }
    });
  }
};

// Prompt 53: Get Low Stock Alerts
const getLowStockAlerts = async (req, res) => {
  try {
    const threshold = parseInt(req.query.threshold) || 20;

    const lowStockMedicines = await Medicine.find({
      isActive: true,
      stockQuantity: { $lt: threshold, $gt: 0 }
    }).sort({ stockQuantity: 1 });

    const outOfStockMedicines = await Medicine.find({
      isActive: true,
      stockQuantity: 0
    }).sort({ name: 1 });

    res.status(200).json({
      success: true,
      data: {
        lowStock: lowStockMedicines,
        outOfStock: outOfStockMedicines,
        counts: {
          lowStock: lowStockMedicines.length,
          outOfStock: outOfStockMedicines.length,
          total: lowStockMedicines.length + outOfStockMedicines.length
        },
        threshold
      }
    });
  } catch (error) {
    console.error('Error getting low stock alerts:', error);
    res.status(500).json({
      success: false,
      error: {
        message: 'Error getting low stock alerts',
        details: error.message
      }
    });
  }
};

// Prompt 53: Trigger Restock
const triggerRestock = async (req, res) => {
  try {
    const { medicineId, quantity, supplierId, notes } = req.body;
    const parsedQuantity = typeof quantity === 'string' ? Number(quantity) : quantity;

    if (!medicineId || !Number.isFinite(parsedQuantity) || parsedQuantity <= 0) {
      return res.status(400).json({
        success: false,
        error: {
          message: 'Medicine ID and quantity are required',
          code: 'MISSING_FIELDS'
        }
      });
    }

    const medicine = await Medicine.findById(medicineId);

    if (!medicine) {
      return res.status(404).json({
        success: false,
        error: {
          message: 'Medicine not found',
          code: 'NOT_FOUND'
        }
      });
    }

    const previousQuantity = medicine.stockQuantity;
    const newQuantity = previousQuantity + parsedQuantity;

    medicine.stockQuantity = newQuantity;
    await medicine.save();

    const log = new InventoryLog({
      medicineId: medicine._id,
      action: 'add',
      previousQuantity,
      newQuantity,
      quantityChanged: newQuantity - previousQuantity,
      reason: notes || `Restock for ${medicine.name}`,
      updatedBy: req.user.id
    });
    await log.save();

    const restockOrder = {
      medicineId: medicine._id,
      medicineName: medicine.name,
      quantity: parsedQuantity,
      supplierId: supplierId || 'default_supplier',
      status: 'pending',
      requestedBy: req.user.id,
      requestedAt: new Date(),
      notes: notes || `Restock request for ${medicine.name}`
    };

    console.log('Restock order created:', restockOrder);

    res.status(201).json({
      success: true,
      data: {
        message: 'Restock order created successfully',
        restockOrder,
        medicine: {
          id: medicine._id,
          name: medicine.name,
          previousStock: previousQuantity,
          newStock: newQuantity,
          changed: newQuantity - previousQuantity
        },
        log
      }
    });
  } catch (error) {
    console.error('Error triggering restock:', error);
    res.status(500).json({
      success: false,
      error: {
        message: 'Error triggering restock',
        details: error.message
      }
    });
  }
};

// Get stock change history
const getStockHistory = async (req, res) => {
  try {
    const { medicineId } = req.params;
    const { page = 1, limit = 20 } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    const logs = await InventoryLog.find({ medicineId })
      .populate('updatedBy', 'name email')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await InventoryLog.countDocuments({ medicineId });

    res.status(200).json({
      success: true,
      data: {
        logs,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / parseInt(limit))
        }
      }
    });
  } catch (error) {
    console.error('Error getting stock history:', error);
    res.status(500).json({
      success: false,
      error: {
        message: 'Error getting stock history',
        details: error.message
      }
    });
  }
};

module.exports = {
  viewInventory,
  getMedicine,
  createMedicine,
  updateMedicineDetails,
  deleteMedicine,
  updateStock,
  getLowStockAlerts,
  triggerRestock,
  bulkRestock,
  getStockHistory,
  InventoryLog
};
