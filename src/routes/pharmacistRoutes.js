const express = require('express');
const router = express.Router();
const pharmacistController = require('../controllers/pharmacistController');
const inventoryController = require('../controllers/inventoryController');
const { authenticate, requireRole } = require('../middleware/auth');

// All routes require authentication and pharmacist role
router.use(authenticate);
router.use(requireRole('pharmacist'));

// **DASHBOARD STATS & ACTIVITY** (Priority endpoints)

// GET /api/v1/pharmacist/stats - Get dashboard statistics
router.get('/stats', pharmacistController.getDashboardStats);

// GET /api/v1/pharmacist/activity - Get activity timeline
router.get('/activity', pharmacistController.getActivityTimeline);

// Prompt 55: Order Management Routes

// GET /api/v1/pharmacist/orders/pending - Get pending orders
router.get('/orders/pending', pharmacistController.getPendingOrders);

// GET /api/v1/pharmacist/orders/auto-approve - Get auto-approve toggle status
router.get('/orders/auto-approve', pharmacistController.getAutoApprovePendingOrdersSetting);

// PATCH /api/v1/pharmacist/orders/auto-approve - Update auto-approve toggle status
router.patch('/orders/auto-approve', pharmacistController.updateAutoApprovePendingOrdersSetting);

// POST /api/v1/pharmacist/orders/:id/approve - Approve order
router.post('/orders/:id/approve', pharmacistController.approveOrder);

// POST /api/v1/pharmacist/orders/:id/reject - Reject order
router.post('/orders/:id/reject', pharmacistController.rejectOrder);

// POST /api/v1/pharmacist/orders/:id/review - Review order
router.post('/orders/:id/review', pharmacistController.reviewOrder);

// GET /api/v1/pharmacist/orders/history - Get approval history
router.get('/orders/history', pharmacistController.getApprovalHistory);

// Prompt 55: Prescription Review Routes

// GET /api/v1/pharmacist/prescriptions/review - Get prescriptions for review
router.get('/prescriptions/review', pharmacistController.getPrescriptionsForReview);

// GET /api/v1/pharmacist/prescriptions/pending - Get pending prescriptions
router.get('/prescriptions/pending', pharmacistController.getPrescriptionsForReview);

// POST /api/v1/pharmacist/prescriptions/:id/verify - Verify prescription
router.post('/prescriptions/:id/verify', pharmacistController.verifyPrescription);

// POST /api/v1/pharmacist/prescriptions/:id/validate - Validate prescription
router.post('/prescriptions/:id/validate', pharmacistController.verifyPrescription);

// POST /api/v1/pharmacist/prescriptions/:id/reject - Reject prescription
router.post('/prescriptions/:id/reject', pharmacistController.rejectPrescription);

// Prompt 56: Inventory Management Routes

// GET /api/v1/pharmacist/inventory - View inventory
router.get('/inventory', inventoryController.viewInventory);

// GET /api/v1/pharmacist/inventory/low-stock - Get low stock alerts (MUST be before /:id)
router.get('/inventory/low-stock', inventoryController.getLowStockAlerts);

// POST /api/v1/pharmacist/inventory/restock - Trigger restock (MUST be before /:id)
router.post('/inventory/restock', inventoryController.triggerRestock);

// POST /api/v1/pharmacist/inventory/bulk-restock - Trigger bulk restock (MUST be before /:id)
router.post('/inventory/bulk-restock', inventoryController.bulkRestock);

// GET /api/v1/pharmacist/inventory/:id - Get medicine
router.get('/inventory/:id', inventoryController.getMedicine);

// POST /api/v1/pharmacist/inventory - Create medicine
router.post('/inventory', inventoryController.createMedicine);

// PATCH /api/v1/pharmacist/inventory/:id - Update medicine details
router.patch('/inventory/:id', inventoryController.updateMedicineDetails);

// DELETE /api/v1/pharmacist/inventory/:id - Archive medicine
router.delete('/inventory/:id', inventoryController.deleteMedicine);

// PUT /api/v1/pharmacist/inventory/:id - Update stock
router.put('/inventory/:id', inventoryController.updateStock);

// GET /api/v1/pharmacist/inventory/:medicineId/history - Get stock history
router.get('/inventory/:medicineId/history', inventoryController.getStockHistory);

module.exports = router;
