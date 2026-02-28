# MediSync - Complete Testing Guide

## 🌐 Application URLs

- **Frontend**: http://localhost:5176
- **Backend API**: http://localhost:5000/api/v1
- **Swagger Docs**: http://localhost:5000/api-docs
- **Uploads**: http://localhost:5000/uploads

## 📝 Test Accounts

| Role | Email | Password |
|------|-------|----------|
| Admin | admin@test.com | password123 |
| Pharmacist | pharmacist@test.com | password123 |
| User | user@test.com | password123 |

---

## 📋 API Endpoints Checklist

### 🔐 Authentication (`/api/v1/auth`)

| Method | Endpoint | Description | Frontend Service |
|--------|----------|-------------|------------------|
| POST | `/signup` | Register new user | ✅ authService.signup() |
| POST | `/signin` | User login | ✅ authService.signin() |
| POST | `/signout` | User logout | ✅ authService.signout() |
| POST | `/refresh-token` | Refresh access token | ✅ authService.refreshToken() |
| POST | `/forgot-password` | Request password reset | ✅ authService.forgotPassword() |
| POST | `/reset-password` | Reset password | ✅ authService.resetPassword() |
| POST | `/verify-otp` | Verify OTP | ✅ authService.verifyOtp() |

**Test Flow:**
1. Register: POST http://localhost:5000/api/v1/auth/signup
   ```json
   {
     "name": "Test User",
     "email": "test@example.com",
     "password": "password123",
     "phone": "+911234567890"
   }
   ```
2. Login: POST http://localhost:5000/api/v1/auth/signin
   ```json
   {
     "email": "test@example.com",
     "password": "password123"
   }
   ```
3. Check auth state on frontend at: http://localhost:5173/login

---

### 👤 User Management (`/api/v1/users`)

| Method | Endpoint | Description | Frontend Service |
|--------|----------|-------------|------------------|
| GET | `/me` | Get current user profile | ✅ userService.getMe() |
| PUT | `/me` | Update profile | ✅ userService.updateMe() |
| PUT | `/me/password` | Change password | ✅ userService.changePassword() |
| GET | `/me/preferences` | Get user preferences | ✅ userService.getPreferences() |
| PUT | `/me/preferences` | Update preferences | ✅ userService.updatePreferences() |
| GET | `/me/family-members` | Get family members | ✅ userService.getFamilyMembers() |
| POST | `/me/family-members` | Add family member | ✅ userService.addFamilyMember() |
| PUT | `/me/family-members/:id` | Update family member | ✅ userService.updateFamilyMember() |
| DELETE | `/me/family-members/:id` | Remove family member | ✅ userService.deleteFamilyMember() |

**Note:** All `/api/v1/users/*` routes require `Authorization: Bearer <ACCESS_TOKEN>`.

**Test URL:** http://localhost:5173/profile

---

### 💊 Medicines (`/api/v1/medicines`)

| Method | Endpoint | Description | Frontend Service |
|--------|----------|-------------|------------------|
| GET | `/` | Get all medicines (paginated) | ✅ medicineService.list() |
| GET | `/search?q=query` | Search medicines | ✅ medicineService.search() |
| GET | `/:id` | Get medicine by ID | ✅ medicineService.getById() |
| GET | `/:id/alternatives` | Get alternatives | ✅ medicineService.getAlternatives() |
| POST | `/check-interactions` | Check drug interactions | ✅ useCheckInteractions() |
| POST | `/extract` | Extract medicines from text | ✅ useExtractMedicines() |

**Test URLs:**
- Browse: http://localhost:5176/medicines
- Search: http://localhost:5176/medicines?search=paracetamol
- Details: http://localhost:5176/medicines/:id

---

### 🛒 Orders (`/api/v1/orders`)

| Method | Endpoint | Description | Frontend Service |
|--------|----------|-------------|------------------|
| GET | `/` | Get user orders | ✅ orderService.list() |
| POST | `/` | Create new order | ✅ useCreateOrder() |
| GET | `/:id` | Get order details | ✅ orderService.getById() |
| PUT | `/:id/cancel` | Cancel order | ✅ useCancelOrder() |
| POST | `/:id/reorder` | Reorder previous order | ✅ useReorder() |
| GET | `/:id/invoice` | Download invoice | ✅ orderService.getInvoice() |
| GET | `/:id/track` | Track order status | ✅ useOrderStatus() |

**Test URLs:**
- My Orders: http://localhost:5176/orders
- Order Details: http://localhost:5176/orders/:id
- Track Order: http://localhost:5176/track-order/:id

---

### 📄 Prescriptions (`/api/v1/prescriptions`)

| Method | Endpoint | Description | Frontend Service |
|--------|----------|-------------|------------------|
| GET | `/` | Get user prescriptions | ✅ prescriptionService.list() |
| POST | `/upload` | Upload prescription | ✅ useUploadPrescription() |
| GET | `/:id` | Get prescription details | ✅ prescriptionService.getById() |
| DELETE | `/:id` | Delete prescription | ✅ useDeletePrescription() |
| POST | `/:id/analyze` | AI analyze prescription | ✅ prescriptionService.analyze() |

**Test URL:** http://localhost:5176/prescriptions

---

### 💳 Payments (`/api/v1/payments`)

| Method | Endpoint | Description | Frontend Service |
|--------|----------|-------------|------------------|
| POST | `/create-order` | Create Razorpay order | ✅ paymentService.createOrder() |
| POST | `/verify` | Verify payment | ✅ verifyPayment() (utils/razorpay.js) |
| GET | `/:orderId/status` | Get payment status | ✅ paymentService.getStatus() |

**Test URL:** http://localhost:5176/checkout (with cart items)

---

### 🔔 Notifications (`/api/v1/notifications`)

| Method | Endpoint | Description | Frontend Service |
|--------|----------|-------------|------------------|
| GET | `/` | Get notifications | ✅ notificationService.list() |
| GET | `/unread-count` | Get unread count | ✅ useUnreadCount() |
| PATCH | `/:id/read` | Mark as read | ✅ useMarkAsRead() |
| PATCH | `/read-all` | Mark all as read | ✅ useMarkAllAsRead() |
| DELETE | `/:id` | Delete notification | ✅ useDeleteNotification() |

**Test URL:** http://localhost:5176/notifications

---

### 🔄 Refills (`/api/v1/refills`)

| Method | Endpoint | Description | Frontend Service |
|--------|----------|-------------|------------------|
| GET | `/predictions` | Get refill predictions | ✅ refillService.getPredictions() |
| GET | `/notifications` | Get refill reminders | ✅ refillService.getNotifications() |
| GET | `/history` | Get refill history | ✅ refillService.getHistory() |
| POST | `/:id/accept` | Accept refill | ✅ useAcceptRefill() |
| PUT | `/:id/snooze` | Snooze reminder | ✅ useSnoozeRefill() |
| DELETE | `/:id` | Dismiss refill | ✅ useDismissRefill() |

**Test URL:** http://localhost:5176/refills

---

### ⭐ Feedback (`/api/v1/feedback`)

| Method | Endpoint | Description | Frontend Service |
|--------|----------|-------------|------------------|
| GET | `/` | Get feedbacks | ✅ feedbackService.list() |
| POST | `/` | Submit feedback | ✅ useSubmitFeedback() |
| GET | `/:id` | Get feedback by ID | ✅ feedbackService.getById() |
| PUT | `/:id` | Update feedback | ✅ useUpdateFeedback() |
| DELETE | `/:id` | Delete feedback | ✅ useDeleteFeedback() |

**Test URL:** http://localhost:5176/feedback

---

### 💬 Chat (`/api/v1/chat`)

| Method | Endpoint | Description | Frontend Service |
|--------|----------|-------------|------------------|
| POST | `/session` | Create chat session | ✅ useCreateSession() |
| GET | `/session/:id` | Get session details | ✅ chatService.getSession() |
| POST | `/message` | Send text message | ✅ useSendMessage() |
| POST | `/voice` | Send voice message | ✅ useSendVoice() |
| GET | `/history/:sessionId` | Get chat history | ✅ chatService.getHistory() |

**Test URLs:**
- Chatbot Widget: Available on all pages (bottom right)
- Chat Page: http://localhost:5176/chat

---

## 🏥 Pharmacist Routes (`/api/v1/pharmacist`)

### Orders Management

| Method | Endpoint | Description | Frontend Service |
|--------|----------|-------------|------------------|
| GET | `/orders/pending` | Get pending orders | ✅ usePendingOrders() |
| POST | `/orders/:id/approve` | Approve order | ✅ useApproveOrder() |
| POST | `/orders/:id/reject` | Reject order | ✅ useRejectOrder() |
| GET | `/orders/history` | Approval history | ✅ pharmacistService.getHistory() |

### Prescription Review

| Method | Endpoint | Description | Frontend Service |
|--------|----------|-------------|------------------|
| GET | `/prescriptions/review` | Get prescriptions | ✅ pharmacistService.getPrescriptions() |
| POST | `/prescriptions/:id/verify` | Verify prescription | ✅ pharmacistService.verifyPrescription() |

### Inventory Management

| Method | Endpoint | Description | Frontend Service |
|--------|----------|-------------|------------------|
| GET | `/inventory` | View inventory | ✅ inventoryService.getInventory() |
| PUT | `/inventory/:id` | Update stock | ✅ inventoryService.adjustStock() |
| GET | `/inventory/low-stock` | Low stock alerts | ✅ inventoryService.getLowStock() |
| POST | `/inventory/restock` | Trigger restock | ✅ inventoryService.restock() |
| GET | `/inventory/:medicineId/history` | Stock history | ✅ inventoryService.getHistory() |

**Test URLs (Pharmacist Login Required):**
- Dashboard: http://localhost:5176/pharmacist
- Pending Orders: http://localhost:5176/pharmacist/orders
- Inventory: http://localhost:5176/pharmacist/inventory
- Low Stock: http://localhost:5176/pharmacist/low-stock

---

## 👨‍💼 Admin Routes (`/api/v1/admin`)

### User Management

| Method | Endpoint | Description | Frontend Service |
|--------|----------|-------------|------------------|
| GET | `/users` | Get all users | ✅ adminService.getUsers() |
| GET | `/users/:id` | Get user details | ✅ adminService.getUser() |
| PUT | `/users/:id/status` | Update user status | ✅ useUpdateUserStatus() |
| DELETE | `/users/:id` | Delete user | ✅ useDeleteUser() |

### Pharmacist Management

| Method | Endpoint | Description | Frontend Service |
|--------|----------|-------------|------------------|
| GET | `/pharmacists` | Get all pharmacists | ✅ adminService.getPharmacists() |
| POST | `/pharmacists` | Add pharmacist | ✅ useCreatePharmacist() |
| PUT | `/pharmacists/:id` | Update pharmacist | ✅ adminService.updatePharmacist() |
| DELETE | `/pharmacists/:id` | Remove pharmacist | ✅ adminService.deletePharmacist() |
| GET | `/pharmacists/:id/stats` | Get pharmacist stats | ✅ adminService.getPharmacistStats() |

### Medicine Management

| Method | Endpoint | Description | Frontend Service |
|--------|----------|-------------|------------------|
| POST | `/medicines` | Create medicine | ✅ adminService.createMedicine() |
| PUT | `/medicines/:id` | Update medicine | ✅ adminService.updateMedicine() |
| DELETE | `/medicines/:id` | Delete medicine | ✅ adminService.deleteMedicine() |
| POST | `/medicines/bulk-upload` | Bulk upload CSV | ✅ adminService.bulkUploadMedicines() |

### System Configuration

| Method | Endpoint | Description | Frontend Service |
|--------|----------|-------------|------------------|
| GET | `/config` | Get system config | ✅ useConfig() |
| PUT | `/config` | Update config | ✅ useUpdateConfig() |
| GET | `/config/features` | Get feature flags | ✅ adminService.getFeatures() |
| PUT | `/config/features` | Update features | ✅ adminService.updateFeature() |

### Analytics & Reports

| Method | Endpoint | Description | Frontend Service |
|--------|----------|-------------|------------------|
| GET | `/analytics` | System analytics | ✅ useAnalytics() |
| GET | `/analytics/orders` | Order analytics | ✅ adminService.getOrderAnalytics() |
| GET | `/reports/sales` | Sales report CSV | ✅ adminService.exportSales() |
| GET | `/reports/inventory` | Inventory report CSV | ✅ adminService.exportInventory() |

**Test URLs (Admin Login Required):**
- Dashboard: http://localhost:5176/admin
- Users: http://localhost:5176/admin/users
- Pharmacists: http://localhost:5176/admin/pharmacists (needs creation)
- Medicines: http://localhost:5176/admin/medicines
- Analytics: http://localhost:5176/admin/analytics
- Config: http://localhost:5176/admin/config
- Orders: http://localhost:5176/admin/orders
- Notifications: http://localhost:5176/admin/notifications

---

## 🔍 Observability (`/api/v1/observability`)

| Method | Endpoint | Description | Frontend Service |
|--------|----------|-------------|------------------|
| GET | `/traces` | Get AI traces | ✅ useTraces() |
| GET | `/traces/:id` | Get trace details | ✅ useTrace() |
| GET | `/agent-stats` | Get agent statistics | ✅ useAgentStats() |

**Test URL:** http://localhost:5176/admin/observability

---

## ❤️ Health Check (`/api/v1/health`)

| Method | Endpoint | Description | Frontend Service |
|--------|----------|-------------|------------------|
| GET | `/` | System health | ✅ healthService.getHealth() |
| GET | `/agents` | Agent health | ✅ healthService.getAgentHealth() |
| GET | `/integrations` | Integration status | ✅ healthService.getIntegrations() |

**Test URLs:**
- Health API: http://localhost:5000/api/v1/health
- Health Dashboard: http://localhost:5176/admin/health

---

## 🧪 Testing Checklist

### User Flow Tests

- [ ] **Registration & Login**
  1. Go to http://localhost:5176/register
  2. Create new account
  3. Login at http://localhost:5176/login
  4. Verify redirect to user dashboard

- [ ] **Browse & Search Medicines**
  1. Go to http://localhost:5176/medicines
  2. Test search functionality
  3. Test category filters
  4. Click on medicine for details

- [ ] **Place Order**
  1. Add medicines to cart
  2. Upload prescription (if required)
  3. Go to checkout
  4. Complete payment (test mode)
  5. Verify order confirmation

- [ ] **Track Order**
  1. Go to http://localhost:5176/orders
  2. Click on an order
  3. View order details and status
  4. Download invoice

- [ ] **Chatbot**
  1. Click chatbot icon (bottom right)
  2. Ask "I need medicine for fever"
  3. Upload prescription image
  4. Verify medicine extraction
  5. Complete order via chat

### Pharmacist Flow Tests

- [ ] **Login as Pharmacist**
  1. Login with pharmacist@test.com
  2. Verify redirect to pharmacist dashboard

- [ ] **Review Orders**
  1. Go to http://localhost:5176/pharmacist/orders
  2. View pending orders
  3. Approve/Reject orders
  4. Add notes

- [ ] **Manage Inventory**
  1. Go to http://localhost:5176/pharmacist/inventory
  2. Adjust stock levels
  3. View stock history
  4. Check low stock alerts at http://localhost:5176/pharmacist/low-stock

### Admin Flow Tests

- [ ] **Login as Admin**
  1. Login with admin@test.com
  2. Verify redirect to admin dashboard

- [ ] **User Management**
  1. Go to http://localhost:5176/admin/users
  2. View all users
  3. Edit user status
  4. Delete test user

- [ ] **Medicine Management**
  1. Go to http://localhost:5176/admin/medicines
  2. Add new medicine
  3. Edit medicine details
  4. Delete medicine

- [ ] **Analytics**
  1. Go to http://localhost:5176/admin/analytics
  2. View charts
  3. Change date range
  4. Export reports (CSV)

- [ ] **System Config**
  1. Go to http://localhost:5176/admin/config
  2. Update pharmacy details
  3. Toggle feature flags
  4. Save configuration

---

## 🐛 Known Issues & Fixes

### Issue: CORS errors
**Fix:** Backend already has CORS enabled in server.js

### Issue: 401 Unauthorized
**Fix:** Ensure token is stored in localStorage after login

### Issue: File upload fails
**Fix:** Check uploads folder permissions and multer configuration

### Issue: Payment gateway doesn't load
**Fix:** Verify VITE_RAZORPAY_KEY_ID in .env file

---

## 📊 Performance Checklist

- [ ] Backend responds within 200ms for GET requests
- [ ] Frontend initial load < 3 seconds
- [ ] Images are optimized and loading
- [ ] No console errors in browser
- [ ] All API calls have loading states
- [ ] Error messages are user-friendly

---

## 🔐 Security Checklist

- [ ] JWT tokens expire after 24 hours
- [ ] Passwords are hashed (bcrypt)
- [ ] File uploads are validated
- [ ] SQL injection protection (via Mongoose)
- [ ] XSS protection (React sanitizes)
- [ ] Rate limiting enabled

---

## 📱 Mobile Testing

Test all pages on mobile viewport (375x667):
- [ ] Responsive navbar with hamburger menu
- [ ] Mobile-optimized tables (card view)
- [ ] Touch-friendly buttons (48px min)
- [ ] Bottom navigation bar for user role
- [ ] Modals go full-screen on mobile

---

## 🚀 Quick Start Testing Commands

```bash
# Backend health check
curl http://localhost:5000/api/v1/health

# Test login
curl -X POST http://localhost:5000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"user@test.com","password":"password123"}'

# Test medicines endpoint (requires auth)
curl http://localhost:5000/api/v1/medicines \
  -H "Authorization: Bearer YOUR_TOKEN"
```

---

## 📞 Support

For issues or questions:
- Check browser console for errors
- Check backend terminal for API errors
- Review this testing guide
- Test with different user roles

---

**Last Updated:** February 25, 2026
**Version:** 1.0.0



# 🚀 Quick Testing URLs - MediSync

## 🌐 Server URLs
- **Frontend**: http://localhost:5173
- **Backend API**: http://localhost:5000/api/v1
- **API Docs**: http://localhost:5000/api-docs

---

## 👤 User Role Testing

### Login & Registration
- Register: http://localhost:5173/signup
- Login: http://localhost:5173/login
- Forgot Password: http://localhost:5173/forgot-password

### Medicine Browse & Search
- Browse Medicines: http://localhost:5173/medicines
- Search: http://localhost:5173/medicines?search=paracetamol
- Medicine Details: http://localhost:5173/medicines/:id

### Order Management
- My Orders: http://localhost:5173/orders
- Order Details: http://localhost:5173/orders/:id
- Track Order: http://localhost:5173/track-order/:id
- Place Order: http://localhost:5173/checkout

### Prescriptions
- My Prescriptions: http://localhost:5173/prescriptions
- Upload Prescription: http://localhost:5173/upload-prescription

### Refills
- Refill Predictions: http://localhost:5173/refills
- Refill History: http://localhost:5173/refills?tab=history

### Notifications
- All Notifications: http://localhost:5173/notifications

### Profile
- My Profile: http://localhost:5173/profile
- Edit Profile: http://localhost:5173/profile/edit
- Family Members: http://localhost:5173/profile/family

### Feedback
- Submit Feedback: http://localhost:5173/feedback

### Chat
- AI Chatbot: Click icon on bottom-right (available on all pages)
- Chat Page: http://localhost:5173/chat

---

## 💊 Pharmacist Role Testing

**Login first with:** pharmacist@test.com / password123

- Dashboard: http://localhost:5173/pharmacist
- Pending Orders: http://localhost:5173/pharmacist/orders
- Order Approval: http://localhost:5173/pharmacist/orders/:id
- Inventory: http://localhost:5173/pharmacist/inventory
- Low Stock Alerts: http://localhost:5173/pharmacist/low-stock
- Prescription Review: http://localhost:5173/pharmacist/prescriptions

---

## 👨‍💼 Admin Role Testing

**Login first with:** admin@test.com / password123

### User Management
- All Users: http://localhost:5173/admin/users
- User Details: http://localhost:5173/admin/users/:id

### Pharmacist Management
- All Pharmacists: http://localhost:5173/admin/pharmacists
- Add Pharmacist: http://localhost:5173/admin/pharmacists/new
- Pharmacist Stats: http://localhost:5173/admin/pharmacists/:id

### Medicine Management
- All Medicines: http://localhost:5173/admin/medicines
- Add Medicine: http://localhost:5173/admin/medicines/new
- Edit Medicine: http://localhost:5173/admin/medicines/:id/edit
- Bulk Upload: http://localhost:5173/admin/medicines/bulk-upload

### Order Management
- All Orders: http://localhost:5173/admin/orders
- Order Details: http://localhost:5173/admin/orders/:id

### Analytics
- Dashboard: http://localhost:5173/admin/analytics
- Sales Reports: http://localhost:5173/admin/analytics?tab=sales
- Inventory Reports: http://localhost:5173/admin/analytics?tab=inventory

### System Monitoring
- Health Dashboard: http://localhost:5173/admin/health
- AI Observability: http://localhost:5173/admin/observability
- Notifications: http://localhost:5173/admin/notifications

### Configuration
- System Config: http://localhost:5173/admin/config
- Feature Flags: http://localhost:5173/admin/config/features

---

## 🧪 API Endpoint Testing (Use Postman/cURL)

### Auth Endpoints
```bash
# Register
POST http://localhost:5000/api/v1/auth/signup
Content-Type: application/json
{
  "name": "Test User",
  "email": "test@example.com",
  "password": "password123",
  "phone": "+911234567890"
}

# Login
POST http://localhost:5000/api/v1/auth/signin
Content-Type: application/json
{
  "email": "test@example.com",
  "password": "password123"
}
```

### Medicine Endpoints (Requires Auth Token)
```bash
# Get all medicines
GET http://localhost:5000/api/v1/medicines
Authorization: Bearer YOUR_TOKEN

# Search medicines
GET http://localhost:5000/api/v1/medicines/search?q=paracetamol
Authorization: Bearer YOUR_TOKEN

# Get medicine by ID
GET http://localhost:5000/api/v1/medicines/:id
Authorization: Bearer YOUR_TOKEN
```

### Order Endpoints (Requires Auth Token)
```bash
# Create order
POST http://localhost:5000/api/v1/orders
Authorization: Bearer YOUR_TOKEN
Content-Type: application/json
{
  "items": [
    {
      "medicineId": "MEDICINE_ID",
      "quantity": 2,
      "price": 100
    }
  ],
  "deliveryAddress": "123 Street, City",
  "paymentMethod": "online"
}

# Get my orders
GET http://localhost:5000/api/v1/orders
Authorization: Bearer YOUR_TOKEN

# Cancel order
DELETE http://localhost:5000/api/v1/orders/:orderId
Authorization: Bearer YOUR_TOKEN
```

### Notification Endpoints (Requires Auth Token)
```bash
# Get notifications
GET http://localhost:5000/api/v1/notifications
Authorization: Bearer YOUR_TOKEN

# Get unread count
GET http://localhost:5000/api/v1/notifications/unread-count
Authorization: Bearer YOUR_TOKEN

# Mark as read
PATCH http://localhost:5000/api/v1/notifications/:id/read
Authorization: Bearer YOUR_TOKEN

# Mark all as read
PATCH http://localhost:5000/api/v1/notifications/mark-all-read
Authorization: Bearer YOUR_TOKEN
```

### Refill Endpoints (Requires Auth Token)
```bash
# Get predictions
GET http://localhost:5000/api/v1/refills/predictions
Authorization: Bearer YOUR_TOKEN

# Get history
GET http://localhost:5000/api/v1/refills/history
Authorization: Bearer YOUR_TOKEN

# Accept refill
POST http://localhost:5000/api/v1/refills/:id/accept
Authorization: Bearer YOUR_TOKEN
```

---

## ✅ Feature Testing Checklist

### User Features
- [ ] Register new account
- [ ] Login with credentials
- [ ] Browse medicines catalog
- [ ] Search for specific medicine
- [ ] Add items to cart
- [ ] Upload prescription
- [ ] Place order with Razorpay (test mode)
- [ ] View order history
- [ ] Track order status
- [ ] Download invoice PDF
- [ ] Cancel pending order
- [ ] Reorder previous order
- [ ] View refill predictions
- [ ] Accept refill suggestion
- [ ] View notifications
- [ ] Mark notifications as read
- [ ] Update profile
- [ ] Add family members
- [ ] Submit feedback
- [ ] Chat with AI bot
- [ ] Upload prescription to chatbot

### Pharmacist Features
- [ ] Login as pharmacist
- [ ] View pending orders
- [ ] Approve order
- [ ] Reject order with reason
- [ ] View inventory
- [ ] Update stock levels
- [ ] View low stock alerts
- [ ] Trigger restock
- [ ] Review prescriptions
- [ ] Verify prescription

### Admin Features
- [ ] Login as admin
- [ ] View all users
- [ ] Update user status (active/blocked)
- [ ] Delete user
- [ ] View pharmacists list
- [ ] Add new pharmacist
- [ ] Edit pharmacist details
- [ ] View pharmacist statistics
- [ ] Add new medicine
- [ ] Edit medicine
- [ ] Delete medicine
- [ ] Bulk upload medicines (CSV)
- [ ] View analytics dashboard
- [ ] Export sales report (CSV)
- [ ] Export inventory report (CSV)
- [ ] View system health
- [ ] View AI observability traces
- [ ] Update system config
- [ ] Toggle feature flags
- [ ] Send test email
- [ ] Send test WhatsApp

---

## 🐛 Known Issues Fixed

All 5 bugs have been fixed:
1. ✅ Order cancellation endpoint (changed to DELETE)
2. ✅ Added refill history endpoint
3. ✅ Fixed notification PATCH/PUT mismatch
4. ✅ Added unread count endpoint
5. ✅ Added missing order service methods

See [BUG_FIXES.md](BUG_FIXES.md) for details.

---

## 📱 Mobile Testing

Test on mobile viewport (375x667):
- [ ] Responsive navbar
- [ ] Mobile menu (hamburger)
- [ ] Touch-friendly buttons
- [ ] Scrollable tables
- [ ] Modal dialogs
- [ ] Bottom navigation
- [ ] Cart icon
- [ ] Chatbot widget

---

## 🔐 Security Testing

- [ ] JWT tokens expire properly
- [ ] Refresh token rotation works
- [ ] Unauthorized access blocked (401)
- [ ] Role-based access control (403)
- [ ] File upload validation
- [ ] SQL injection protection
- [ ] XSS protection
- [ ] Rate limiting enabled

---

## 📊 Performance Testing

- [ ] Initial page load < 3 seconds
- [ ] API response time < 200ms
- [ ] Images lazy-load
- [ ] No console errors
- [ ] No memory leaks
- [ ] Smooth animations
- [ ] Infinite scroll works

---

**Last Updated:** February 25, 2026  
**Version:** 1.0.0  
**Status:** ✅ Ready for Testing
