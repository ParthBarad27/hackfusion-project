const Notification = require('../models/Notification');
const User = require('../models/User');
const { sendEmail, sendWhatsApp } = require('../services/notificationService');

// Prompt 68: Get My Notifications
const getMyNotifications = async (req, res) => {
  try {
    const { page = 1, limit = 20, isRead } = req.query;
    const skip = (parseInt(page) - 1) * parseInt(limit);

    const query = { userId: req.user.id };
    
    if (isRead !== undefined) {
      query.isRead = isRead === 'true';
    }

    const notifications = await Notification.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await Notification.countDocuments(query);
    const unreadCount = await Notification.countDocuments({ 
      userId: req.user.id, 
      isRead: false 
    });

    res.status(200).json({
      success: true,
      data: {
        notifications,
        unreadCount,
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
      error: { message: 'Error fetching notifications', details: error.message }
    });
  }
};

// Prompt 68: Mark As Read
const markAsRead = async (req, res) => {
  try {
    const notification = await Notification.findById(req.params.id);

    if (!notification) {
      return res.status(404).json({
        success: false,
        error: { message: 'Notification not found', code: 'NOT_FOUND' }
      });
    }

    // Check if notification belongs to user
    if (notification.userId.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        error: { message: 'Access denied', code: 'FORBIDDEN' }
      });
    }

    notification.isRead = true;
    notification.readAt = new Date();
    await notification.save();

    res.status(200).json({
      success: true,
      data: { message: 'Notification marked as read', notification }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: { message: 'Error updating notification', details: error.message }
    });
  }
};

// Mark all as read
const markAllAsRead = async (req, res) => {
  try {
    await Notification.updateMany(
      { userId: req.user.id, isRead: false },
      { $set: { isRead: true, readAt: new Date() } }
    );

    res.status(200).json({
      success: true,
      data: { message: 'All notifications marked as read' }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: { message: 'Error updating notifications', details: error.message }
    });
  }
};

// Prompt 68: Delete Notification
const deleteNotification = async (req, res) => {
  try {
    const notification = await Notification.findById(req.params.id);

    if (!notification) {
      return res.status(404).json({
        success: false,
        error: { message: 'Notification not found', code: 'NOT_FOUND' }
      });
    }

    // Check if notification belongs to user
    if (notification.userId.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        error: { message: 'Access denied', code: 'FORBIDDEN' }
      });
    }

    await Notification.findByIdAndDelete(req.params.id);

    res.status(200).json({
      success: true,
      data: { message: 'Notification deleted successfully' }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: { message: 'Error deleting notification', details: error.message }
    });
  }
};

// Prompt 68: Update Notification Preferences
const updateNotificationPreferences = async (req, res) => {
  try {
    const { email, whatsapp, sms } = req.body;

    const user = await User.findById(req.user.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        error: { message: 'User not found', code: 'NOT_FOUND' }
      });
    }

    // Update notification settings
    if (!user.notificationSettings) {
      user.notificationSettings = {};
    }

    if (typeof email === 'boolean') user.notificationSettings.email = email;
    if (typeof whatsapp === 'boolean') user.notificationSettings.whatsapp = whatsapp;
    if (typeof sms === 'boolean') user.notificationSettings.sms = sms;

    await user.save();

    res.status(200).json({
      success: true,
      data: {
        message: 'Notification preferences updated',
        preferences: user.notificationSettings
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: { message: 'Error updating preferences', details: error.message }
    });
  }
};

// Prompt 68: Test Email (Admin only)
const testEmail = async (req, res) => {
  try {
    const { to, subject, body } = req.body;

    if (!to || !subject || !body) {
      return res.status(400).json({
        success: false,
        error: { message: 'to, subject, and body are required', code: 'MISSING_FIELDS' }
      });
    }

    const result = await sendEmail(to, subject, body);

    res.status(200).json({
      success: result.success,
      data: { message: result.success ? 'Test email sent' : 'Email failed', result }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: { message: 'Error sending test email', details: error.message }
    });
  }
};

// Prompt 68: Test WhatsApp (Admin only)
const testWhatsApp = async (req, res) => {
  try {
    const { to, message } = req.body;

    if (!to || !message) {
      return res.status(400).json({
        success: false,
        error: { message: 'to and message are required', code: 'MISSING_FIELDS' }
      });
    }

    const result = await sendWhatsApp(to, message);

    res.status(200).json({
      success: result.success,
      data: { message: result.success ? 'Test WhatsApp sent' : 'WhatsApp failed', result }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: { message: 'Error sending test WhatsApp', details: error.message }
    });
  }
};

// Get unread notification count
const getUnreadCount = async (req, res) => {
  try {
    const count = await Notification.countDocuments({
      userId: req.user.id,
      isRead: false
    });

    res.status(200).json({
      success: true,
      data: { count }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: { message: 'Error fetching unread count', details: error.message }
    });
  }
};

module.exports = {
  getMyNotifications,
  markAsRead,
  markAllAsRead,
  deleteNotification,
  updateNotificationPreferences,
  getUnreadCount,
  testEmail,
  testWhatsApp
};
