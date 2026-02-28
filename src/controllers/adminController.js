const User = require('../models/User');
const Order = require('../models/Order');
const Prescription = require('../models/Prescription');
const Medicine = require('../models/Medicine');
const Payment = require('../models/Payment');
const { Config } = require('../models/Config');
const bcrypt = require('bcryptjs');
const csv = require('csv-parser');
const fs = require('fs');

// ====================
// USER MANAGEMENT (Prompt 57)
// ====================

const getAllUsers = async (req, res) => {
  try {
    const { page = 1, limit = 20, role, isActive, isVerified, search } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    const query = {};
    
    if (role) query.role = role;
    if (isActive !== undefined) query.isActive = isActive === 'true';
    if (isVerified !== undefined) query.isVerified = isVerified === 'true';
    
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { phone: { $regex: search, $options: 'i' } }
      ];
    }

    const users = await User.find(query)
      .select('-password')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await User.countDocuments(query);

    res.status(200).json({
      success: true,
      data: {
        users,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / parseInt(limit))
        }
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: { message: 'Error fetching users', details: error.message }
    });
  }
};

const getUserDetails = async (req, res) => {
  try {
    const user = await User.findById(req.params.id).select('-password');
    
    if (!user) {
      return res.status(404).json({
        success: false,
        error: { message: 'User not found', code: 'NOT_FOUND' }
      });
    }

    // Get user statistics
    const orders = await Order.find({ userId: user._id })
      .populate('items.medicineId', 'name')
      .limit(10)
      .sort({ createdAt: -1 });
    
    const prescriptions = await Prescription.find({ userId: user._id })
      .limit(5)
      .sort({ createdAt: -1 });

    const stats = {
      totalOrders: await Order.countDocuments({ userId: user._id }),
      totalSpent: await Order.aggregate([
        { $match: { userId: user._id, status: { $in: ['delivered', 'dispatched'] } } },
        { $group: { _id: null, total: { $sum: '$total' } } }
      ]).then(result => result[0]?.total || 0),
      activePrescriptions: await Prescription.countDocuments({ 
        userId: user._id, 
        validationStatus: 'validated',
        isActive: true
      })
    };

    res.status(200).json({
      success: true,
      data: { user, orders, prescriptions, stats }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: { message: 'Error fetching user details', details: error.message }
    });
  }
};

const updateUserStatus = async (req, res) => {
  try {
    const { isActive } = req.body;
    
    if (typeof isActive !== 'boolean') {
      return res.status(400).json({
        success: false,
        error: { message: 'isActive must be a boolean', code: 'INVALID_INPUT' }
      });
    }

    const user = await User.findById(req.params.id);
    
    if (!user) {
      return res.status(404).json({
        success: false,
        error: { message: 'User not found', code: 'NOT_FOUND' }
      });
    }

    user.isActive = isActive;
    await user.save();

    res.status(200).json({
      success: true,
      data: { message: `User ${isActive ? 'activated' : 'deactivated'} successfully`, user }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: { message: 'Error updating user status', details: error.message }
    });
  }
};

const deleteUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    
    if (!user) {
      return res.status(404).json({
        success: false,
        error: { message: 'User not found', code: 'NOT_FOUND' }
      });
    }

    // Check for active orders
    const activeOrders = await Order.countDocuments({
      userId: user._id,
      status: { $in: ['pending_payment', 'payment_successful', 'approved', 'preparing', 'dispatched'] }
    });

    if (activeOrders > 0) {
      return res.status(400).json({
        success: false,
        error: { 
          message: 'Cannot delete user with active orders',
          code: 'HAS_ACTIVE_ORDERS',
          activeOrders
        }
      });
    }

    // Soft delete: anonymize data
    user.isDeleted = true;
    user.isActive = false;
    user.email = `deleted_${user._id}@deleted.com`;
    user.phone = null;
    user.name = 'Deleted User';
    user.address = null;
    await user.save();

    res.status(200).json({
      success: true,
      data: { message: 'User deleted successfully' }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: { message: 'Error deleting user', details: error.message }
    });
  }
};

// ====================
// PHARMACIST MANAGEMENT (Prompt 58)
// ====================

const getAllPharmacists = async (req, res) => {
  try {
    const pharmacists = await User.find({ role: 'pharmacist' }).select('-password');
    
    // Get performance stats for each pharmacist
    const pharmacistsWithStats = await Promise.all(
      pharmacists.map(async (pharmacist) => {
        const approved = await Order.countDocuments({ 
          approvedBy: pharmacist._id,
          status: { $in: ['approved', 'preparing', 'dispatched', 'delivered'] }
        });
        
        const rejected = await Order.countDocuments({ 
          status: 'rejected',
          approvedBy: pharmacist._id
        });

        return {
          ...pharmacist.toObject(),
          stats: { approved, rejected, total: approved + rejected }
        };
      })
    );

    res.status(200).json({
      success: true,
      data: { pharmacists: pharmacistsWithStats }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: { message: 'Error fetching pharmacists', details: error.message }
    });
  }
};

const addPharmacist = async (req, res) => {
  try {
    const { name, email, phone } = req.body;

    // Validate required fields
    if (!name || !email || !phone) {
      return res.status(400).json({
        success: false,
        error: { message: 'Name, email, and phone are required', code: 'MISSING_FIELDS' }
      });
    }

    // Check if email already exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        error: { message: 'Email already exists', code: 'DUPLICATE_EMAIL' }
      });
    }

    // Generate temporary password
    const tempPassword = Math.random().toString(36).slice(-8) + 'Ph@1';
    const hashedPassword = await bcrypt.hash(tempPassword, 10);

    const pharmacist = new User({
      name,
      email,
      phone,
      password: hashedPassword,
      role: 'pharmacist',
      isActive: true,
      isVerified: true
    });

    await pharmacist.save();

    // TODO: Send email with temporary password
    console.log(`Pharmacist created. Temp password: ${tempPassword}`);

    res.status(201).json({
      success: true,
      data: {
        message: 'Pharmacist created successfully',
        pharmacist: { ...pharmacist.toObject(), password: undefined },
        tempPassword // Remove this in production; send via email only
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: { message: 'Error creating pharmacist', details: error.message }
    });
  }
};

const updatePharmacist = async (req, res) => {
  try {
    const { name, email, phone, isActive } = req.body;
    
    const pharmacist = await User.findOne({ _id: req.params.id, role: 'pharmacist' });
    
    if (!pharmacist) {
      return res.status(404).json({
        success: false,
        error: { message: 'Pharmacist not found', code: 'NOT_FOUND' }
      });
    }

    if (name) pharmacist.name = name;
    if (email) pharmacist.email = email;
    if (phone) pharmacist.phone = phone;
    if (typeof isActive === 'boolean') pharmacist.isActive = isActive;

    await pharmacist.save();

    res.status(200).json({
      success: true,
      data: { message: 'Pharmacist updated successfully', pharmacist }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: { message: 'Error updating pharmacist', details: error.message }
    });
  }
};

const removePharmacist = async (req, res) => {
  try {
    const pharmacist = await User.findOne({ _id: req.params.id, role: 'pharmacist' });
    
    if (!pharmacist) {
      return res.status(404).json({
        success: false,
        error: { message: 'Pharmacist not found', code: 'NOT_FOUND' }
      });
    }

    // Check for pending orders
    const pendingOrders = await Order.countDocuments({
      approvedBy: pharmacist._id,
      status: { $in: ['payment_successful', 'approved', 'preparing'] }
    });

    if (pendingOrders > 0) {
      return res.status(400).json({
        success: false,
        error: { 
          message: 'Cannot deactivate pharmacist with pending orders',
          code: 'HAS_PENDING_ORDERS',
          pendingOrders
        }
      });
    }

    pharmacist.isActive = false;
    await pharmacist.save();

    res.status(200).json({
      success: true,
      data: { message: 'Pharmacist deactivated successfully' }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: { message: 'Error removing pharmacist', details: error.message }
    });
  }
};

const getPharmacistStats = async (req, res) => {
  try {
    const pharmacist = await User.findOne({ 
      _id: req.params.id, 
      role: 'pharmacist' 
    }).select('-password');
    
    if (!pharmacist) {
      return res.status(404).json({
        success: false,
        error: { message: 'Pharmacist not found', code: 'NOT_FOUND' }
      });
    }

    const stats = {
      approved: await Order.countDocuments({ approvedBy: pharmacist._id, status: { $in: ['approved', 'preparing', 'dispatched', 'delivered'] } }),
      rejected: await Order.countDocuments({ approvedBy: pharmacist._id, status: 'rejected' }),
      prescriptionsValidated: await Prescription.countDocuments({ validatedBy: pharmacist._id, validationStatus: 'validated' }),
      prescriptionsRejected: await Prescription.countDocuments({ validatedBy: pharmacist._id, validationStatus: 'rejected' })
    };

    res.status(200).json({
      success: true,
      data: { pharmacist, stats }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: { message: 'Error fetching pharmacist stats', details: error.message }
    });
  }
};

// ====================
// ORDER MANAGEMENT (Admin view)
// ====================

const getAllOrders = async (req, res) => {
  try {
    const { page = 1, limit = 20, status, sort = '-createdAt', search } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    const query = {};
    
    if (status) query.status = status;
    
    if (search) {
      query.$or = [
        { orderId: { $regex: search, $options: 'i' } }
      ];
    }

    const orders = await Order.find(query)
      .populate('userId', 'name email phone')
      .populate('items.medicineId', 'name price')
      .populate('approvedBy', 'name')
      .sort(sort)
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
    res.status(500).json({
      success: false,
      error: { message: 'Error fetching orders', details: error.message }
    });
  }
};

module.exports = {
  getAllUsers,
  getUserDetails,
  updateUserStatus,
  deleteUser,
  getAllPharmacists,
  addPharmacist,
  updatePharmacist,
  removePharmacist,
  getPharmacistStats,
  getAllOrders
};
