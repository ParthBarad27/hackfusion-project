const express = require('express');
const router = express.Router();
const notificationController = require('../controllers/notificationController');
const { authenticate, requireRole } = require('../middleware/auth');

// Prompt 70: Notification Routes

// GET /api/v1/notifications - Get my notifications (requires auth)
router.get('/', authenticate, notificationController.getMyNotifications);

// GET /api/v1/notifications/unread-count - Get unread count (requires auth)
router.get('/unread-count', authenticate, notificationController.getUnreadCount);

// PATCH /api/v1/notifications/:id/read - Mark as read (requires auth)
router.patch('/:id/read', authenticate, notificationController.markAsRead);

// PATCH /api/v1/notifications/mark-all-read - Mark all as read (requires auth)
router.patch('/mark-all-read', authenticate, notificationController.markAllAsRead);

// DELETE /api/v1/notifications/:id - Delete notification (requires auth)
router.delete('/:id', authenticate, notificationController.deleteNotification);

// PUT /api/v1/notifications/preferences - Update notification preferences (requires auth)
router.put('/preferences', authenticate, notificationController.updateNotificationPreferences);

// POST /api/v1/notifications/test/email - Test email (requires auth, admin)
router.post('/test/email', authenticate, requireRole('admin'), notificationController.testEmail);

// POST /api/v1/notifications/test/whatsapp - Test WhatsApp (requires auth, admin)
router.post('/test/whatsapp', authenticate, requireRole('admin'), notificationController.testWhatsApp);

module.exports = router;
