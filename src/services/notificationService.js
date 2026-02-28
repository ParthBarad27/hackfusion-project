const Notification = require('../models/Notification');

// Prompt 67: Notification Service

// Create notification in database
const createNotification = async (userId, type, title, message, data = {}) => {
  try {
    const notification = new Notification({
      userId,
      type,
      title,
      message,
      data,
      priority: data.priority || 'medium',
      actionUrl: data.actionUrl || null
    });

    await notification.save();
    return { success: true, notification };
  } catch (error) {
    console.error('Error creating notification:', error);
    return { success: false, error: error.message };
  }
};

// Send Email (SendGrid integration - placeholder)
const sendEmail = async (to, subject, body, attachments = []) => {
  try {
    // TODO: Integrate with SendGrid
    console.log('Sending email:', { to, subject, body });
    
    // Placeholder implementation
    if (!process.env.SENDGRID_API_KEY) {
      console.warn('SendGrid not configured. Email not sent.');
      return { success: false, message: 'SendGrid not configured' };
    }

    // In production, use SendGrid:
    // const sgMail = require('@sendgrid/mail');
    // sgMail.setApiKey(process.env.SENDGRID_API_KEY);
    // const msg = { to, from: process.env.FROM_EMAIL, subject, html: body, attachments };
    // await sgMail.send(msg);

    return { success: true, message: 'Email sent successfully (placeholder)' };
  } catch (error) {
    console.error('Error sending email:', error);
    return { success: false, error: error.message };
  }
};

// Send WhatsApp (Twilio/n8n integration - placeholder)
const sendWhatsApp = async (to, message, templateName = null) => {
  try {
    // TODO: Integrate with Twilio or n8n webhook
    console.log('Sending WhatsApp:', { to, message, templateName });

    if (!process.env.TWILIO_ACCOUNT_SID) {
      console.warn('Twilio not configured. WhatsApp not sent.');
      return { success: false, message: 'Twilio not configured' };
    }

    // In production, use Twilio:
    // const client = require('twilio')(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
    // await client.messages.create({
    //   from: `whatsapp:${process.env.TWILIO_WHATSAPP_NUMBER}`,
    //   to: `whatsapp:${to}`,
    //   body: message
    // });

    return { success: true, message: 'WhatsApp sent successfully (placeholder)' };
  } catch (error) {
    console.error('Error sending WhatsApp:', error);
    return { success: false, error: error.message };
  }
};

// Send SMS (Twilio integration - placeholder)
const sendSMS = async (to, message) => {
  try {
    // TODO: Integrate with Twilio
    console.log('Sending SMS:', { to, message });

    if (!process.env.TWILIO_ACCOUNT_SID) {
      console.warn('Twilio not configured. SMS not sent.');
      return { success: false, message: 'Twilio not configured' };
    }

    // In production, use Twilio:
    // const client = require('twilio')(process.env.TWILIO_ACCOUNT_SID, process.env.TWILIO_AUTH_TOKEN);
    // await client.messages.create({
    //   from: process.env.TWILIO_PHONE_NUMBER,
    //   to: to,
    //   body: message
    // });

    return { success: true, message: 'SMS sent successfully (placeholder)' };
  } catch (error) {
    console.error('Error sending SMS:', error);
    return { success: false, error: error.message };
  }
};

// Send in-app notification
const sendInAppNotification = async (userId, notification) => {
  return await createNotification(
    userId,
    notification.type,
    notification.title,
    notification.message,
    notification.data
  );
};

// Send multi-channel notification based on user preferences
const sendNotification = async (user, type, title, message, data = {}) => {
  try {
    const results = {
      inApp: false,
      email: false,
      whatsapp: false,
      sms: false
    };

    // Always send in-app notification
    const inApp = await sendInAppNotification(user._id, { type, title, message, data });
    results.inApp = inApp.success;

    // Get user notification preferences
    const preferences = user.notificationSettings || { email: true, whatsapp: false, sms: false };

    // Send email if enabled
    if (preferences.email && user.email) {
      const email = await sendEmail(user.email, title, message);
      results.email = email.success;
    }

    // Send WhatsApp if enabled
    if (preferences.whatsapp && user.phone) {
      const whatsapp = await sendWhatsApp(user.phone, message);
      results.whatsapp = whatsapp.success;
    }

    // Send SMS if enabled
    if (preferences.sms && user.phone) {
      const sms = await sendSMS(user.phone, message);
      results.sms = sms.success;
    }

    return { success: true, results };
  } catch (error) {
    console.error('Error sending multi-channel notification:', error);
    return { success: false, error: error.message };
  }
};

module.exports = {
  createNotification,
  sendEmail,
  sendWhatsApp,
  sendSMS,
  sendInAppNotification,
  sendNotification
};
