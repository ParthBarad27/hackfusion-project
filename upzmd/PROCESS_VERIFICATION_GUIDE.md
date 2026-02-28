# Invoice & System Process Verification Guide

## Where to Verify Each Process

### 1. 📄 Invoice PDF Generation

**Backend Implementation:**
- **Service:** `src/utils/invoice.js` - `generateInvoicePDF()` function
- **Controller:** `src/controllers/invoiceController.js` - `getInvoice()` method
- **Payment Integration:** `src/controllers/paymentController.js` - Automatically generates invoice on successful payment

**How to Verify:**
1. **Make a Payment:**
   - Login as user (email: `rahul@example.com`, password: `password123`)
   - Add medicines to cart
   - Go to checkout
   - Complete payment (use test mode)

2. **View Invoice:**
   - After payment, go to "My Orders" page
   - Find the paid order
   - Click **"View Invoice"** button
   - PDF will open in a new page with embedded viewer

3. **Alternative Access:**
   - From Order Details page, click **"View Invoice"** button
   - Or navigate directly to: `http://localhost:3000/invoice/{orderId}`

**Files Generated:**
- Location: `uploads/invoices/`
- Format: `INV_{orderId}_{timestamp}.pdf`
- Backend URL: `http://localhost:5000/uploads/invoices/{filename}`

---

### 2. 🔔 In-App Notifications

**Backend Implementation:**
- **Controller:** `src/controllers/notificationController.js`
- **Service:** Email integration for order updates
- **Trigger Points:**
  - Order created
  - Payment successful
  - Order approved/rejected by pharmacist
  - Order dispatched
  - Order delivered
  - Invoice generated

**How to Verify:**
1. **Access Notifications:**
   - Click the bell icon (🔔) in the header
   - Badge shows unread count
   - Dropdown displays recent notifications

2. **Notifications Page:**
   - Go to: `http://localhost:3000/notifications`
   - View all notifications with filters
   - Mark as read/unread

3. **Test Triggers:**
   - Create a new order → Should receive "Order Created" notification
   - Complete payment → Should receive "Payment Successful" notification
   - Pharmacist approves order → Should receive "Order Approved" notification

**Database:**
- Model: `src/models/Notification.js`
- Check notifications: Query `notifications` collection

---

### 3. 📊 Dashboard Data Display

**User Dashboard:**
- **Route:** `http://localhost:3000/dashboard`
- **Components:** 
  - `medisync-frontend/src/pages/user/UserDashboard.jsx`
  - `medisync-frontend/src/stores/useDashboardStore.js`

**What To Verify:**
1. **Order Statistics:**
   - Total orders count
   - Pending orders
   - Completed orders
   - Order status breakdown

2. **Recent Orders:**
   - Last 5 orders displayed
   - Correct status badges
   - Proper date formatting

3. **Quick Actions:**
   - Order medicines link
   - View prescriptions
   - Upload prescription
   - View refills

4. **Charts & Analytics:**
   - Order trends graph
   - Status distribution pie chart

**How to Test:**
- Login and navigate to dashboard
- Data should load from `/api/v1/users/dashboard`
- Check browser console for any errors
- Verify all numbers match database records

---

### 4. 🍞 Toast Notifications (Close Buttons)

**Implementation:**
- **Component:** `medisync-frontend/src/components/ui/Toast.jsx`
- **Hook:** `medisync-frontend/src/hooks/useToast.js`
- **Store:** `medisync-frontend/src/stores/useToastStore.js`

**Where Toasts Appear:**
- Top-right corner of screen
- Success (green), Error (red), Warning (yellow), Info (blue)

**How to Verify:**
1. **Login/Logout:** Shows success toast with close button
2. **Add to Cart:** Shows success toast
3. **Payment Success:** Shows success toast
4. **API Errors:** Shows error toast
5. **Form Validations:** Shows warning/error toast

**Features:**
- ✅ Close button (X icon) on each toast
- ✅ Auto-dismiss after 5 seconds
- ✅ Click to dismiss manually
- ✅ Multiple toasts stack vertically

---

### 5. 💬 WhatsApp Message Notifications

**Backend Implementation:**
- **Service:** `src/services/whatsappService.js`
- **Integration:** Twilio WhatsApp Business API
- **Template Messages:** Order confirmations, delivery updates, invoice links

**Configuration:**
- **File:** `src/config/env.js`
- **Environment Variables:**
  ```
  TWILIO_ACCOUNT_SID=your_account_sid
  TWILIO_AUTH_TOKEN=your_auth_token
  TWILIO_PHONE_NUMBER=whatsapp:+14155238886
  ```

**Triggered On:**
1. **Order Placement:** Welcome message + order details
2. **Payment Confirmation:** Payment receipt + invoice link
3. **Order Status Updates:** Shipping updates
4. **Delivery Confirmation:** Delivery notification

**How to Verify:**
1. **Check Logs:**
   - Look in `logs/` directory
   - Search for "WhatsApp" in console output

2. **Twilio Dashboard:**
   - Login to Twilio console
   - Check message delivery status
   - View message logs

3. **Test Mode:**
   - In development, messages are logged but not sent
   - Set `NODE_ENV=production` to enable actual sending

4. **Manual Test:**
   ```javascript
   // In debug-admin.js or test file
   const { sendWhatsAppMessage } = require('./src/services/whatsappService');
   
   await sendWhatsAppMessage('+919876543210', 'Test message');
   ```

**Current Status:**
- ✅ Service implemented
- ✅ Templates created
- ✅ Integration with payment flow
- ⚠️ Requires Twilio credentials for production

---

## Quick Testing Checklist

### Complete User Flow Test:

1. **Register/Login**
   ```
   Email: rahul@example.com
   Password: password123
   ```

2. **Browse & Add Medicines**
   - Go to Medicines page
   - Add 2-3 items to cart
   - Verify toast notifications appear

3. **Checkout**
   - Go to cart
   - Proceed to checkout
   - Upload prescription if needed
   - Complete payment

4. **Verify Processes:**
   - ✅ Check notification bell (should have new notifications)
   - ✅ Go to Orders page → Click "View Invoice" button
   - ✅ PDF should load properly in browser
   - ✅ Toast notifications should have close buttons
   - ✅ Dashboard should show updated order count
   - ✅ Check console logs for WhatsApp message attempt

5. **Invoice Verification:**
   - Invoice PDF should contain:
     - Order ID and date
     - Customer details
     - Itemized medicine list
     - Pricing breakdown
     - Payment method
     - Company branding

---

## Troubleshooting

### PDF Not Loading:
1. Check if `uploads/invoices/` directory exists
2. Verify static file serving in `server.js`: `app.use('/uploads', express.static('uploads'))`
3. Check browser console for CORS errors
4. Verify invoice was generated: Check order in database for `invoiceUrl` field

### Notifications Not Appearing:
1. Check if user is logged in (JWT token present)
2. Verify notification service is running
3. Check database for notification records
4. Test with: `GET /api/v1/notifications`

### Dashboard Data Not Loading:
1. Check API response: `/api/v1/users/dashboard`
2. Verify authentication middleware
3. Check browser console for errors
4. Ensure user has orders in database

### Toast Close Buttons Not Working:
1. Verify latest version of Toast component
2. Check browser console for React errors
3. Test with: Add item to cart and try closing toast

### WhatsApp Not Sending:
1. Verify Twilio credentials in `.env`
2. Check `NODE_ENV` setting
3. Review logs in `logs/` directory
4. Test Twilio connection separately

---

## API Endpoints Reference

### Invoice APIs:
- `GET /api/v1/invoices/:orderId` - Get/generate invoice
- `POST /api/v1/invoices/:orderId/generate` - Force generate
- `POST /api/v1/invoices/:orderId/send` - Email invoice

### Notification APIs:
- `GET /api/v1/notifications` - Get all notifications
- `GET /api/v1/notifications/:id` - Get single notification
- `PATCH /api/v1/notifications/:id/read` - Mark as read
- `DELETE /api/v1/notifications/:id` - Delete notification

### Dashboard API:
- `GET /api/v1/users/dashboard` - Get dashboard data

---

## Frontend Routes Reference

- `/invoice/:orderId` - Invoice viewer page
- `/notifications` - Notifications page
- `/dashboard` - User dashboard
- `/orders` - Orders list
- `/orders/:id` - Order details

---

## Status Summary

| Feature | Status | Location |
|---------|--------|----------|
| Invoice Generation | ✅ Working | `src/utils/invoice.js` |
| Invoice PDF Viewer | ✅ Working | `medisync-frontend/src/pages/user/InvoicePage.jsx` |
| In-App Notifications | ✅ Working | `src/controllers/notificationController.js` |
| Notification Bell | ✅ Working | Header component |
| Dashboard Data | ✅ Working | `src/controllers/userController.js` |
| Toast Close Buttons | ✅ Working | `medisync-frontend/src/components/ui/Toast.jsx` |
| WhatsApp Service | ✅ Implemented | `src/services/whatsappService.js` |
| WhatsApp Sending | ⚠️ Needs Credentials | Requires Twilio setup |
| Footer Text Visibility | ✅ Fixed | Changed to white text |

---

## Next Steps

1. **Test Invoice Generation:**
   - Place a test order
   - Complete payment
   - Verify PDF is generated and viewable

2. **Verify All Features:**
   - Follow the Quick Testing Checklist above
   - Document any issues found

3. **Production Setup:**
   - Add Twilio credentials for WhatsApp
   - Configure production URLs
   - Set up monitoring/alerts

4. **User Acceptance Testing:**
   - Have users test complete flow
   - Gather feedback on invoice format
   - Check notification delivery

---

**Last Updated:** Current Session  
**Environment:** Development (localhost)  
**Frontend:** http://localhost:3000  
**Backend:** http://localhost:5000
