const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const {
  searchMedicines,
  getAllMedicines,
  getFeaturedMedicines,
  checkStock,
  createAutomatedOrder,
  confirmPayment,
  acceptOrder,
} = require('../controllers/orderAutomationController');

// Public-ish endpoints (still protected - need login)
router.get('/medicines/search', protect, searchMedicines);
router.get('/medicines/all', protect, getAllMedicines);
router.get('/medicines/featured', protect, getFeaturedMedicines);

// Order flow
router.post('/stock/check', protect, checkStock);
router.post('/order/create', protect, createAutomatedOrder);
router.post('/order/confirm-payment', protect, confirmPayment);

// Pharmacist accept
router.put('/order/:orderId/accept', protect, acceptOrder);

module.exports = router;
