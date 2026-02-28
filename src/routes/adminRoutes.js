const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const adminExtController = require('../controllers/adminExtController');
const { authenticate, requireRole } = require('../middleware/auth');
const multer = require('multer');

// Configure multer for CSV uploads
const upload = multer({ dest: 'uploads/temp/' });

// All routes require authentication and admin role
router.use(authenticate);
router.use(requireRole('admin'));

// ====================
// USER MANAGEMENT (Prompts 57, 63)
// ====================

// GET /api/v1/admin/users - Get all users
router.get('/users', adminController.getAllUsers);

// GET /api/v1/admin/users/:id - Get user details
router.get('/users/:id', adminController.getUserDetails);

// PUT /api/v1/admin/users/:id/status - Update user status
router.put('/users/:id/status', adminController.updateUserStatus);

// DELETE /api/v1/admin/users/:id - Delete user
router.delete('/users/:id', adminController.deleteUser);

// ====================
// PHARMACIST MANAGEMENT (Prompts 58, 63)
// ====================

// GET /api/v1/admin/pharmacists - Get all pharmacists
router.get('/pharmacists', adminController.getAllPharmacists);

// POST /api/v1/admin/pharmacists - Add pharmacist
router.post('/pharmacists', adminController.addPharmacist);

// PUT /api/v1/admin/pharmacists/:id - Update pharmacist
router.put('/pharmacists/:id', adminController.updatePharmacist);

// DELETE /api/v1/admin/pharmacists/:id - Remove pharmacist
router.delete('/pharmacists/:id', adminController.removePharmacist);

// GET /api/v1/admin/pharmacists/:id/stats - Get pharmacist stats
router.get('/pharmacists/:id/stats', adminController.getPharmacistStats);

// ====================
// ORDER MANAGEMENT (Admin view)
// ====================

// GET /api/v1/admin/orders - Get all orders
router.get('/orders', adminController.getAllOrders);

// ====================
// MEDICINE MANAGEMENT (Prompt 64)
// ====================

// POST /api/v1/admin/medicines - Create medicine
router.post('/medicines', adminExtController.createMedicine);

// PUT /api/v1/admin/medicines/:id - Update medicine
router.put('/medicines/:id', adminExtController.updateMedicine);

// DELETE /api/v1/admin/medicines/:id - Delete medicine
router.delete('/medicines/:id', adminExtController.deleteMedicine);

// POST /api/v1/admin/medicines/bulk-upload - Bulk upload medicines
router.post('/medicines/bulk-upload', upload.single('file'), adminExtController.bulkUploadMedicines);

// ====================
// SYSTEM CONFIGURATION (Prompt 64)
// ====================

// GET /api/v1/admin/config - Get system config
router.get('/config', adminExtController.getSystemConfig);

// PUT /api/v1/admin/config - Update system config
router.put('/config', adminExtController.updateSystemConfig);

// GET /api/v1/admin/config/features - Get feature flags
router.get('/config/features', adminExtController.getFeatureFlags);

// PUT /api/v1/admin/config/features - Update feature flags
router.put('/config/features', adminExtController.updateFeatureFlags);

// ====================
// ANALYTICS (Prompt 65)
// ====================

// GET /api/v1/admin/analytics - Get system analytics
router.get('/analytics', adminExtController.getSystemAnalytics);

// GET /api/v1/admin/analytics/orders - Get order analytics
router.get('/analytics/orders', adminExtController.getOrderAnalytics);

// ====================
// REPORTS (Prompt 65)
// ====================

// GET /api/v1/admin/reports/sales - Generate sales report
router.get('/reports/sales', adminExtController.generateSalesReport);

// GET /api/v1/admin/reports/inventory - Generate inventory report
router.get('/reports/inventory', adminExtController.generateInventoryReport);

module.exports = router;
