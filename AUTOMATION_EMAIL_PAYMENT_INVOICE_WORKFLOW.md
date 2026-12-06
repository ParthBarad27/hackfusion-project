# KlugMed Automation Guide

## Purpose
This document explains how these automations work in the current project:
1. Email sending automation (including Python-based flow)
2. Razorpay testing payment gateway setup
3. Invoice generation automation
4. Login/signup authentication with email OTP verification

---

## 1) Email Sending Automation

## 1.1 Tech Stack Used
- Python: smtplib, email.mime (MIMEText, MIMEMultipart, MIMEApplication), requests
- Node.js: nodemailer, express, multer (for attachment upload)
- SMTP provider: Gmail SMTP (or any SMTP compatible host)

## 1.2 Where It Is Implemented
- Python direct SMTP script: automation/email/send_email.py
- Python API-based email script: automation/email/email_via_api.py
- Python automation agent email sender: Agents/agents/email_agent.py
- Backend API endpoint: src/routes/emailRoutes.js and src/controllers/emailController.js
- Node reusable mail helper: src/utils/mailer.js

## 1.3 Configuration (Environment Variables)
Main backend (.env.example):
- EMAIL_USER
- EMAIL_PASSWORD
- EMAIL_HOST
- EMAIL_PORT
- EMAIL_FROM

Python automation (automation/.env.example):
- SMTP_HOST
- SMTP_PORT
- SMTP_USER
- SMTP_PASS
- FROM_EMAIL
- API_BASE (for email_via_api.py)
- API_TOKEN (optional bearer token)

Python agent config (Agents/core/config.py):
- SMTP_HOST
- SMTP_PORT
- SMTP_USER
- SMTP_PASS
- SMTP_FROM_NAME

## 1.4 Workflow A: Python Direct SMTP
1. Script loads env from automation/.env.
2. It builds MIME email body (plain or HTML).
3. It connects to SMTP server with STARTTLS.
4. It logs in using SMTP_USER and SMTP_PASS.
5. It sends email directly from Python.

File reference: automation/email/send_email.py

## 1.5 Workflow B: Python Calls Backend Email API
1. Python script builds request payload: to, message, subject.
2. Sends POST request to /api/v1/email-send.
3. Backend email controller validates input and attachments.
4. Backend tries nodemailer SMTP delivery first.
5. If SMTP fails, it falls back to notification service email method.

File references:
- automation/email/email_via_api.py
- src/controllers/emailController.js
- src/routes/emailRoutes.js

## 1.6 Workflow C: Agent-Based Python Email Automation
1. Chat/automation determines email intent.
2. Agents/agents/email_agent.py selects type:
   - order_confirmation
   - invoice
   - low_stock
   - custom
3. Agent builds branded HTML email.
4. It optionally attaches files (invoice PDF).
5. Sends through SMTP using smtplib.

File references:
- Agents/agents/email_agent.py
- Agents/core/config.py

---

## 2) Razorpay Testing Payment Gateway Setup

## 2.1 Tech Stack Used
- Backend: Node.js, Express, Razorpay Node SDK, crypto (HMAC signature verification), MongoDB models
- Frontend: React (Vite), Razorpay checkout.js, React Query

## 2.2 Where It Is Implemented
Backend:
- Razorpay utility: src/utils/razorpay.js
- Payment controller: src/controllers/paymentController.js
- Payment routes: src/routes/paymentRoutes.js

Frontend:
- Payment page flow: medisync-frontend/src/pages/user/PaymentPage.jsx
- Razorpay utility helper: medisync-frontend/src/utils/razorpay.js
- Payment API service: medisync-frontend/src/services/payment.service.js
- Frontend env key constant: medisync-frontend/src/lib/constants.js

## 2.3 Test Mode Environment Setup
Backend .env.example uses:
- RAZORPAY_KEY_ID=rzp_test_...
- RAZORPAY_KEY_SECRET=...
- RAZORPAY_WEBHOOK_SECRET=...

Frontend medisync-frontend/.env.example uses:
- VITE_RAZORPAY_KEY_ID=rzp_test_...

This means current setup is designed to run in Razorpay test mode when test keys are configured.

## 2.4 End-to-End Payment Workflow
1. Order is created with payment method razorpay (order status becomes pending_payment).
2. Frontend calls POST /api/v1/payments/create-order with internal orderId.
3. Backend creates Razorpay order using Razorpay SDK (amount converted to paise).
4. Frontend opens Razorpay checkout modal using returned razorpayOrderId.
5. Razorpay returns:
   - razorpay_payment_id
   - razorpay_order_id
   - razorpay_signature
6. Frontend sends these values to POST /api/v1/payments/verify.
7. Backend verifies signature using HMAC SHA256:
   generated_signature = HMAC(secret, razorpay_order_id|razorpay_payment_id)
8. If valid:
   - Payment status set to captured
   - Order status set to payment_successful
   - Invoice generation is triggered

## 2.5 Optional Webhook Path
- Route exists: POST /api/v1/payments/webhook
- Raw body parser is used.
- Signature is validated before processing.

File references:
- src/utils/razorpay.js
- src/controllers/paymentController.js
- src/routes/paymentRoutes.js

---

## 3) Invoice Generation Automation

## 3.1 Tech Stack Used
- Backend invoice generator: pdfkit + qrcode + file system storage
- Alternate invoice utility flow: custom invoice utils + optional Cloudinary upload
- Python agent invoice generator: reportlab

## 3.2 Where It Is Implemented
Primary backend invoice generation:
- src/services/invoiceService.js
- Triggered from src/controllers/paymentController.js after payment verification

Invoice API controller flow:
- src/controllers/invoiceController.js
- src/routes/invoiceRoutes.js
- src/utils/invoice.js

Python invoice automation:
- Agents/agents/invoice_agent.py

## 3.3 Main Backend Invoice Workflow (Auto After Payment)
1. Payment verify succeeds in paymentController.
2. generateInvoice(order, user, invoiceUrl) is called.
3. Service creates PDF in uploads/invoices.
4. QR code is embedded (points to frontend invoice access URL).
5. Order.invoiceUrl is updated with generated path.
6. Notification and WhatsApp invoice flow is triggered.

Files:
- src/controllers/paymentController.js
- src/services/invoiceService.js

## 3.4 On-Demand Invoice Workflow (Invoice API)
1. Client calls invoice route (get or generate).
2. Backend checks if invoice already exists.
3. If missing, it formats order data and generates invoice PDF.
4. It can upload invoice to Cloudinary and send WhatsApp invoice image/link.
5. Order is updated with invoiceUrl (and optionally invoiceImageUrl).

Files:
- src/controllers/invoiceController.js
- src/utils/invoice.js

## 3.5 Python Invoice Agent Workflow
1. Agent receives order_id.
2. Pulls order and user data from API client.
3. Builds PDF invoice using reportlab.
4. Saves to disk (invoice_orderId.pdf).
5. Can call EmailAgent to send invoice as attachment.

File:
- Agents/agents/invoice_agent.py

---

## 4) Login Authentication and Email OTP Flow

## 4.1 Tech Stack Used
- Backend: Node.js, Express, MongoDB (User model), JWT, express-session
- Email OTP delivery: src/utils/mailer.js using nodemailer SMTP

## 4.2 Where It Is Implemented
- Auth routes: src/routes/authRoutes.js
- Auth logic: src/controllers/authController.js
- OTP email helper: src/utils/mailer.js
- User OTP fields: src/models/User.js (otp, otpExpiry, isVerified)

## 4.3 Account Creation (Signup) Workflow
1. Frontend calls POST /api/v1/auth/signup with name, email, password (phone optional).
2. Backend validates email format, password length, and duplicate email/phone.
3. User record is created with role (user/pharmacist), then access+refresh tokens are generated.
4. Backend generates a 6-digit OTP and stores:
   - otp
   - otpExpiry (10 minutes)
5. Backend sends OTP email automatically using sendOtpEmail(user.email, otp).
6. OTP email sending is non-blocking in signup flow (signup does not fail if SMTP has an issue).
7. Signup response includes user data and message indicating OTP was sent.

Files:
- src/controllers/authController.js (signup)
- src/utils/mailer.js (sendOtpEmail)

## 4.4 OTP Verification Workflow
1. Frontend submits POST /api/v1/auth/verify-otp with email + otp.
2. Backend loads user with otp and otpExpiry fields.
3. Backend validates:
   - OTP was issued
   - OTP not expired
   - OTP matches
4. On success:
   - isVerified = true
   - otp and otpExpiry are cleared
   - fresh accessToken and refreshToken are generated
5. API returns verified user + tokens so the user is logged in immediately.

File:
- src/controllers/authController.js (verifyOTP)

## 4.5 Important Current Behavior in Your Code
- A predefined bypass OTP exists via PREDEFINED_OTP (default "000000") for fallback/testing.
- Signin endpoint currently does not block unverified users because the isVerified check is commented out.
  This means OTP verification is implemented, but strict enforcement at login is currently disabled.

Files:
- src/controllers/authController.js
- src/routes/authRoutes.js

## 4.6 OTP Email Template and Expiry
- OTP email subject: KlugMed — Your OTP verification code
- OTP email includes a branded HTML template + plain text fallback
- OTP validity in signup flow: 10 minutes

File:
- src/utils/mailer.js

---

## 5) Combined Business Workflow (Payment -> Invoice -> Notifications)
1. User places order.
2. User pays through Razorpay test checkout.
3. Backend verifies Razorpay signature.
4. Payment record and order status are updated.
5. Invoice PDF is generated automatically.
6. Invoice path is saved on order.
7. Notification/WhatsApp and related communication flows run.
8. Python automation can also send custom invoice/order emails when triggered by agent logic.

---

## 6) Practical Notes
- For testing payments safely, keep rzp_test keys in backend and frontend env files.
- For Python email direct sending, Gmail app password is required when using Gmail SMTP.
- Invoice generation is resilient: payment success is not rolled back if invoice generation fails.
- There are multiple email paths (Python direct, Python via API, Node API directly), so pick one primary path for production consistency.

---

## 7) Quick Verification Checklist
Authentication + OTP flow:
- Call POST /api/v1/auth/signup with a new email.
- Confirm OTP is generated and email send is triggered.
- Call POST /api/v1/auth/verify-otp with email + received OTP.
- Confirm user is marked verified and tokens are returned.
- Optional: verify behavior with PREDEFINED_OTP fallback if SMTP is unavailable.

Email automation:
- Configure SMTP env variables.
- Run python automation/email/send_email.py with test recipient.
- Test POST /api/v1/email-send.

Razorpay test flow:
- Set backend RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET to test keys.
- Set frontend VITE_RAZORPAY_KEY_ID to same test key id.
- Create order and complete payment in checkout popup.
- Confirm payment verify endpoint updates order status.

Invoice automation:
- Complete successful payment.
- Confirm PDF appears in uploads/invoices.
- Confirm order.invoiceUrl is populated.
- Confirm invoice endpoint returns invoice URL.

