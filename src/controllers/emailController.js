const nodemailer = require('nodemailer');
const { sendEmail: notificationSendEmail } = require('../services/notificationService');

// Hard timeout wrapper — prevents indefinitely hanging SMTP connections
const withTimeout = (promise, ms, label) =>
  Promise.race([
    promise,
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms)
    ),
  ]);

/**
 * POST /api/v1/email-send
 * Simple email sender — reads "message" and "to" from request body
 * and sends the email to the user.
 */
const sendEmailHandler = async (req, res) => {
  try {
    const { to, message, subject = 'Message from KlugMed' } = req.body;
    const attachmentFile = req.file || null; // populated by multer memoryStorage

    if (!to) {
      return res.status(400).json({ success: false, message: 'Recipient email (to) is required' });
    }
    if (!message) {
      return res.status(400).json({ success: false, message: 'Message body is required' });
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(to)) {
      return res.status(400).json({ success: false, message: 'Invalid recipient email address' });
    }

    // Build nodemailer attachments array
    const attachments = attachmentFile
      ? [{ filename: attachmentFile.originalname, content: attachmentFile.buffer, contentType: attachmentFile.mimetype }]
      : [];

    let result;

    // Try nodemailer first if SMTP env vars are set
    const smtpUser = process.env.SMTP_USER || process.env.EMAIL_USER;
    const smtpPass = process.env.SMTP_PASS || process.env.EMAIL_PASS || process.env.EMAIL_PASSWORD;
    const smtpHost = process.env.SMTP_HOST || process.env.EMAIL_HOST || 'smtp.gmail.com';
    const smtpPort = parseInt(process.env.SMTP_PORT || process.env.EMAIL_PORT || '587', 10);
    const fromEmail = process.env.FROM_EMAIL || process.env.EMAIL_FROM || smtpUser;

    if (smtpUser && smtpPass) {
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpPort === 465,
        connectionTimeout: 5000,  // 5 s to establish TCP connection
        socketTimeout: 6000,      // 6 s for socket inactivity
        greetingTimeout: 5000,    // 5 s for SMTP greeting
        auth: {
          user: smtpUser,
          pass: smtpPass,
        },
      });

      try {
        await withTimeout(
          transporter.sendMail({
            from: `"KlugMed" <${fromEmail}>`,
            to,
            subject,
            text: message,
            attachments,
            html: `<div style="font-family: Arial, sans-serif; padding: 20px; background: #f9fafb;">
              <div style="max-width: 600px; margin: 0 auto; background: white; border-radius: 12px; padding: 32px; box-shadow: 0 4px 6px rgba(0,0,0,0.07);">
                <div style="text-align: center; margin-bottom: 24px;">
                  <h1 style="color: #0c45b3; font-size: 24px; margin: 0;">KlugMed</h1>
                  <p style="color: #6b7280; font-size: 14px; margin-top: 4px;">Your trusted online pharmacy</p>
                </div>
                <div style="color: #374151; font-size: 16px; line-height: 1.6; white-space: pre-line;">${message}</div>
                <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 24px 0;" />
                <p style="color: #9ca3af; font-size: 12px; text-align: center;">
                  This email was sent by KlugMed. Please do not reply to this message.
                </p>
              </div>
            </div>`,
          }),
          12000,  // 12 s hard cap on the whole sendMail call
          'SMTP sendMail'
        );
        result = { success: true, message: 'Email sent successfully via SMTP', provider: 'smtp' };
      } catch (smtpError) {
        // SMTP failed — fall through to notification service
        console.warn('SMTP failed, falling back to notification service:', smtpError.message);
        const emailResult = await notificationSendEmail(to, subject, message);
        result = {
          success: emailResult.success,
          message: emailResult.message || 'Email queued via notification service',
          provider: 'notification-service',
          smtpError: process.env.NODE_ENV === 'development' ? smtpError.message : undefined,
        };
      }
    } else {
      // Fallback to notification service (placeholder/SendGrid)
      const emailResult = await notificationSendEmail(to, subject, message);
      result = {
        success: emailResult.success,
        message: emailResult.message || 'Email processed',
        provider: 'notification-service',
      };
    }

    return res.status(200).json(result);
  } catch (error) {
    console.error('Email send error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to send email',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
};

module.exports = { sendEmailHandler };
