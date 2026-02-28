const express = require('express');
const router = express.Router();
const multer = require('multer');
const { sendEmailHandler } = require('../controllers/emailController');

// Memory storage — keeps file in RAM as a Buffer; no disk temp files needed
const attachmentUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10 MB per attachment
});

/**
 * POST /api/v1/email-send
 * Body (multipart/form-data OR application/json):
 *   to, message, subject (optional), attachment (optional file field)
 */
router.post('/', attachmentUpload.single('attachment'), sendEmailHandler);

module.exports = router;
