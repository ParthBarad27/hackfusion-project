const express = require('express');
const router = express.Router();
const { protect, avatarServiceAuth } = require('../middleware/auth');
const {
  searchMedicines,
  getAllMedicines,
  getFeaturedMedicines,
  checkStock,
  createAutomatedOrder,
  initRazorpayPayment,
  confirmPayment,
  acceptOrder,
} = require('../controllers/orderAutomationController');

// Public-ish endpoints (still protected - need login)
router.get('/medicines/search', protect, searchMedicines);
router.get('/medicines/all', protect, getAllMedicines);
router.get('/medicines/featured', protect, getFeaturedMedicines);

// Order flow
router.post('/stock/check', protect, checkStock);
// avatarServiceAuth: accepts either x-avatar-key service header (for AI Avatar) OR normal Bearer JWT
router.post('/order/create', avatarServiceAuth, createAutomatedOrder);
router.post('/order/razorpay-init', avatarServiceAuth, initRazorpayPayment);
router.post('/order/confirm-payment', avatarServiceAuth, confirmPayment);

// Pharmacist accept
router.put('/order/:orderId/accept', protect, acceptOrder);

module.exports = router;
