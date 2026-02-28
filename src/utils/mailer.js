const nodemailer = require('nodemailer');

/**
 * Reusable nodemailer helper.
 * Returns { success: true } on delivery, { success: false, error } on failure.
 */
const sendMail = async ({ to, subject, text, html }) => {
  const smtpUser = process.env.SMTP_USER || process.env.EMAIL_USER;
  const smtpPass = process.env.SMTP_PASS || process.env.EMAIL_PASS || process.env.EMAIL_PASSWORD;
  const smtpHost = process.env.SMTP_HOST || process.env.EMAIL_HOST || 'smtp.gmail.com';
  const smtpPort = parseInt(process.env.SMTP_PORT || process.env.EMAIL_PORT || '587', 10);
  const fromEmail = process.env.FROM_EMAIL || process.env.EMAIL_FROM || smtpUser;

  if (!smtpUser || !smtpPass) {
    console.warn('[mailer] SMTP credentials not configured — email not sent.');
    return { success: false, error: 'SMTP not configured' };
  }

  const transporter = nodemailer.createTransport({
    host: smtpHost,
    port: smtpPort,
    secure: smtpPort === 465,
    connectionTimeout: 5000,
    socketTimeout: 6000,
    greetingTimeout: 5000,
    auth: { user: smtpUser, pass: smtpPass },
  });

  try {
    await Promise.race([
      transporter.sendMail({ from: `"KlugMed" <${fromEmail}>`, to, subject, text, html }),
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error('SMTP timeout after 12s')), 12000)
      ),
    ]);
    return { success: true };
  } catch (err) {
    console.error('[mailer] SMTP error:', err.message);
    return { success: false, error: err.message };
  }
};

/**
 * Send a 6-digit OTP to the given email address.
 */
const sendOtpEmail = (email, otp) => {
  const subject = 'KlugMed — Your OTP verification code';
  const text = `Your KlugMed verification code is: ${otp}\n\nThis code expires in 10 minutes. Do not share it with anyone.`;
  const html = `
    <div style="font-family:Arial,sans-serif;padding:20px;background:#f9fafb;">
      <div style="max-width:480px;margin:0 auto;background:#fff;border-radius:12px;padding:32px;box-shadow:0 4px 6px rgba(0,0,0,.07);">
        <h1 style="color:#0c45b3;font-size:22px;margin:0 0 8px;">KlugMed</h1>
        <p style="color:#6b7280;font-size:14px;margin:0 0 24px;">Your trusted online pharmacy</p>
        <p style="color:#374151;font-size:16px;margin:0 0 16px;">Use the code below to verify your account:</p>
        <div style="text-align:center;font-size:36px;font-weight:700;letter-spacing:12px;color:#0c45b3;padding:16px 0 24px;">
          ${otp}
        </div>
        <p style="color:#6b7280;font-size:13px;">This code is valid for <strong>10 minutes</strong>. If you did not request this, please ignore this email.</p>
        <hr style="border:none;border-top:1px solid #e5e7eb;margin:24px 0;"/>
        <p style="color:#9ca3af;font-size:11px;text-align:center;">KlugMed · Do not reply to this email.</p>
      </div>
    </div>`;

  return sendMail({ to: email, subject, text, html });
};

module.exports = { sendMail, sendOtpEmail };
