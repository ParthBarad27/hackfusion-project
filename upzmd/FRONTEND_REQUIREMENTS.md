
| **Name**               | **Link / Endpoint / API**                                                                |
| ---------------------- | ---------------------------------------------------------------------------------------- |
| Frontend               | [http://localhost:5176](http://localhost:5176)                                           |
| Backend API (Base URL) | [http://localhost:5000/api/v1](http://localhost:5000/api/v1)                             |
| Swagger Documentation  | [http://localhost:5000/api-docs](http://localhost:5000/api-docs)                         |
| Uploads Folder         | [http://localhost:5000/uploads](http://localhost:5000/uploads)                           |
| Authentication API     | [http://localhost:5000/api/v1/auth](http://localhost:5000/api/v1/auth)                   |
| User Management API    | [http://localhost:5000/api/v1/users](http://localhost:5000/api/v1/users)                 |
| Medicines API          | [http://localhost:5000/api/v1/medicines](http://localhost:5000/api/v1/medicines)         |
| Orders API             | [http://localhost:5000/api/v1/orders](http://localhost:5000/api/v1/orders)               |
| Prescriptions API      | [http://localhost:5000/api/v1/prescriptions](http://localhost:5000/api/v1/prescriptions) |
| Payments API           | [http://localhost:5000/api/v1/payments](http://localhost:5000/api/v1/payments)           |
| Notifications API      | [http://localhost:5000/api/v1/notifications](http://localhost:5000/api/v1/notifications) |
| Refills API            | [http://localhost:5000/api/v1/refills](http://localhost:5000/api/v1/refills)             |
| Feedback API           | [http://localhost:5000/api/v1/feedback](http://localhost:5000/api/v1/feedback)           |
| Chat API               | [http://localhost:5000/api/v1/chat](http://localhost:5000/api/v1/chat)                   |
| Pharmacist API         | [http://localhost:5000/api/v1/pharmacist](http://localhost:5000/api/v1/pharmacist)       |
| Admin API              | [http://localhost:5000/api/v1/admin](http://localhost:5000/api/v1/admin)                 |
| Observability API      | [http://localhost:5000/api/v1/observability](http://localhost:5000/api/v1/observability) |
| Health Check API       | [http://localhost:5000/api/v1/health](http://localhost:5000/api/v1/health)               |



# Frontend Requirements - API + Agent Coverage

Base URL: http://localhost:5000/api/v1
Auth: Bearer JWT in Authorization header for protected routes.
Uploads: Static files served at /uploads.

## Global UI Requirements
- Auth state: store access token, refresh on 401 using /auth/refresh-token.
- Role-based routing: user, pharmacist, admin.
- Pagination: page/limit query support where listed.
- Error handling: show toast + inline errors, keep last known data where safe.
- File uploads: validate size/type client-side before submit.
- Observability links: show trace IDs when returned.
- Order status UX: surface safety decision states (AUTO_APPROVE, REJECTED, PENDING_PHARMACIST_APPROVAL).
- Reminder UX: show medication schedule times on order summary and order detail.

## Assets and Images
- App logo, favicon, loading spinner, empty-state illustrations.
- Medicine image placeholders (tablet, capsule, syrup, injection).
- Prescription upload preview (PDF + image thumbnails).
- Invoice PDF icon and download button.
- Chat avatars (assistant, user), microphone icon for voice input.
- Status badges/icons for order states and inventory levels.

## Post-CRUD Behavior (All Modules)
- Invalidate cached lists and detail views; refetch updated resource.
- Optimistic updates only when server returns success; rollback on error.
- Update counters and badges (orders, notifications, low stock) on success.
- Write audit notes in UI (who, when, what changed) if returned by API.
- Show confirmation and next action: view, edit, retry, or undo where allowed.

## Auth
- POST /auth/signup - Create - Signup form, success redirect to login.
- POST /auth/signin - Create - Login form, store tokens, route by role.
- POST /auth/signout - Create - Logout action, clear tokens.
- POST /auth/refresh-token - Create - Silent refresh on 401.
- POST /auth/forgot-password - Create - Request reset form.
- POST /auth/reset-password - Update - Reset password form.
- POST /auth/verify-otp - Create - OTP verification form.

## Users
- GET /users/me - Read - Profile page, editable fields.
- PUT /users/me - Update - Profile edit form.
- GET /users/me/family-members - Read - Family list.
- POST /users/me/family-members - Create - Add family form.
- PUT /users/me/family-members/:id - Update - Edit family form.
- DELETE /users/me/family-members/:id - Delete - Remove action with confirm.
- PUT /users/me/preferences - Update - Preferences form.

## Medicines
- GET /medicines - Read - Catalog list with filters and search.
- GET /medicines/search - Read - Search results page.
- GET /medicines/:id - Read - Medicine detail view.
- GET /medicines/:id/alternatives - Read - Alternatives list.
- POST /medicines/check-interactions - Read - Interaction check modal.
- POST /medicines/extract - Create - Text-to-medicine extraction tool.
- Order confirmation: show extracted fields (medicine, frequency, duration, quantity) and alternatives with actions (proceed, change, cancel).

## Orders (User)
- POST /orders - Create - Checkout flow (cart -> address -> payment).
- GET /orders - Read - Order history list.
- GET /orders/:id - Read - Order detail view.
- PUT /orders/:id - Update - Edit order if pending_payment.
- DELETE /orders/:id - Delete - Cancel order action.
- POST /orders/:id/reorder - Create - One-click reorder.
- GET /orders/:id/status - Read - Status timeline.
- GET /orders/:id/tracking - Read - Shipment tracking.
- Order summary: show line items, GST, delivery fee, total, and reminder schedule.
- Payment step: open Razorpay checkout on payment intent success, handle success/failure states.

## Prescriptions
- POST /prescriptions/upload - Create - Upload form with preview.
- GET /prescriptions - Read - User prescriptions list.
- GET /prescriptions/:id - Read - Prescription detail.
- POST /prescriptions/:id/analyze - Create - Analyze action (OCR + AI).
- GET /prescriptions/:id/validation - Read - Validation status badge.
- DELETE /prescriptions/:id - Delete - Soft delete action.
- Prescription-required flow: show blocking banner and CTA to upload when safety decision is REJECTED.

## Payments
- POST /payments/create-order - Create - Payment intent request.
- POST /payments/verify - Create - Verify payment flow.
- POST /payments/webhook - Create - Server only; no UI.
- GET /payments/:orderId/status - Read - Payment status panel.

## Invoices
- GET /invoices/:orderId - Read - Invoice download viewer.
- POST /invoices/:orderId/generate - Create - Internal trigger.
- POST /invoices/:orderId/send - Create - Email send action.

## Refills
- GET /refills/predictions - Read - Refill suggestions list.
- GET /refills/notifications - Read - Refill alerts.
- PUT /refills/:id/snooze - Update - Snooze reminder.
- POST /refills/:id/accept - Create - Accept refill.
- DELETE /refills/:id - Delete - Dismiss refill.

## Feedback
- POST /feedback/medicine - Create - Medicine feedback form.
- GET /feedback/pending - Read - Pending feedback list.
- POST /feedback/side-effects - Create - Side-effect report form.
- GET /feedback/history - Read - Feedback history.

## Pharmacist
- GET /pharmacist/orders/pending - Read - Pending orders queue.
- POST /pharmacist/orders/:id/approve - Update - Approve order.
- POST /pharmacist/orders/:id/reject - Update - Reject order.
- GET /pharmacist/orders/history - Read - Approval history.
- GET /pharmacist/prescriptions/review - Read - Prescriptions to review.
- POST /pharmacist/prescriptions/:id/verify - Update - Validate or reject.
- GET /pharmacist/inventory - Read - Inventory list.
- PUT /pharmacist/inventory/:id - Update - Stock adjustment.
- GET /pharmacist/inventory/low-stock - Read - Low stock alerts.
- POST /pharmacist/inventory/restock - Create - Trigger restock.
- GET /pharmacist/inventory/:medicineId/history - Read - Stock history.
- Pharmacist order review: show prescription details, patient history, AI recommendation, and notes field.

## Warehouse
- POST /warehouse/fulfillment - Create - Trigger fulfillment.
- GET /warehouse/orders/:id - Read - Warehouse status.
- POST /warehouse/orders/:id/dispatch - Update - Mark dispatched.
- POST /warehouse/webhook/status - Create - Server only; no UI.

## Admin
- GET /admin/users - Read - User management list.
- GET /admin/users/:id - Read - User detail.
- PUT /admin/users/:id/status - Update - Activate/deactivate.
- DELETE /admin/users/:id - Delete - Remove user.
- GET /admin/pharmacists - Read - Pharmacist list.
- POST /admin/pharmacists - Create - Add pharmacist.
- PUT /admin/pharmacists/:id - Update - Edit pharmacist.
- DELETE /admin/pharmacists/:id - Delete - Remove pharmacist.
- GET /admin/pharmacists/:id/stats - Read - Pharmacist stats.
- POST /admin/medicines - Create - Admin medicine create.
- PUT /admin/medicines/:id - Update - Admin medicine edit.
- DELETE /admin/medicines/:id - Delete - Admin medicine delete.
- POST /admin/medicines/bulk-upload - Create - CSV upload.
- GET /admin/config - Read - System config.
- PUT /admin/config - Update - Edit config.
- GET /admin/config/features - Read - Feature flags.
- PUT /admin/config/features - Update - Toggle flags.
- GET /admin/analytics - Read - KPI dashboard.
- GET /admin/analytics/orders - Read - Order analytics.
- GET /admin/reports/sales - Read - Sales report export.
- GET /admin/reports/inventory - Read - Inventory report export.

## Notifications
- GET /notifications - Read - Inbox list.
- PUT /notifications/:id/read - Update - Mark read.
- PUT /notifications/mark-all-read - Update - Bulk mark read.
- DELETE /notifications/:id - Delete - Remove notification.
- PUT /notifications/preferences - Update - Notification settings.
- POST /notifications/test/email - Create - Admin test send.
- POST /notifications/test/whatsapp - Create - Admin test send.
- Order confirmations: show latest email/WhatsApp delivery status if provided by backend.

## Webhooks (No UI)
- POST /webhooks/n8n/order-confirmed
- POST /webhooks/n8n/refill-reminder
- POST /webhooks/n8n/low-stock

## Observability
- GET /observability/traces - Read - Trace list (admin/pharmacist).
- GET /observability/traces/:id - Read - Trace detail.
- GET /observability/sessions/:sessionId - Read - Session trace view.

## Health
- GET /health - Read - Public health status.
- GET /health/agents - Read - Admin agent status.
- GET /health/integrations - Read - Admin integration status.

## Chat and AI (Agent Coverage)
- POST /chat/start - Create - Start session UI button.
- POST /chat/message - Create - Chat composer send.
- POST /chat/voice - Create - Voice message upload.
- GET /chat/session/:sessionId - Read - Resume session.
- GET /chat/history - Read - Past sessions list.
- POST /chat/session/:sessionId/extract - Create - Extract medicines action.
- POST /chat/session/:sessionId/safety - Create - Safety check action.
- POST /chat/session/:sessionId/order - Create - Convert chat to order.
- POST /chat/session/:sessionId/end - Update - End chat.
- POST /chat/session/:sessionId/escalate - Create - Escalate to human.

## Agent-Driven UI Requirements (from final_agents.json)
- Order confirmation notifications: email + WhatsApp status messages.
- Warehouse fulfillment: show bin location, priority, and dispatch state.
- Prescription OCR flow: show extracted fields and confidence.
- Safety policy checks: display risk level, concerns, pharmacist review status.
- Refill automation: one-click accept and snooze actions.
- Barcode scan: prompt for barcode image or code, show matched medicine.
- Proactive refill: show "reorder same" action and snooze in alerts list.

## MongoDB and Data Refresh Guidance
- After create/update/delete, refetch list endpoints and detail endpoints.
- If a write affects inventory, also refresh /pharmacist/inventory and low-stock.
- If a write affects orders, refresh /orders, /orders/:id/status, and notifications.
- For prescription updates, refresh /prescriptions and validation status.
- For feedback or refills, refresh pending lists and notification counts.
