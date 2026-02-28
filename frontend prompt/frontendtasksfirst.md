# 🏥 MediSync Pharmacy — Complete Cursor AI Frontend Prompts
# Run prompts IN ORDER: 1 → 20. Each builds on the previous.
# Colors: #9cf06a (green), #76da65 (dark green), #0c45b3 (blue), #117cec (light blue), #fdfdfd (bg)

---

# PROMPT 1: PROJECT SETUP + DESIGN SYSTEM

Create a new Vite + React pharmacy frontend called "MediSync Pharmacy".

INSTALL PACKAGES:
npm create vite@latest medisync-frontend -- --template react
cd medisync-frontend
npm install react-router-dom axios @tanstack/react-query zustand react-hot-toast react-hook-form zod @hookform/resolvers lucide-react recharts
npm install -D tailwindcss postcss autoprefixer
npx tailwindcss init -p

CONFIGURE tailwind.config.js:
module.exports = {
  content: ["./index.html","./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          green: "#9cf06a",
          greenDark: "#76da65",
          blue: "#0c45b3",
          blueLight: "#117cec",
          white: "#fdfdfd",
        }
      },
      fontFamily: { sans: ['Inter', 'sans-serif'] }
    }
  }
}

ADD to index.css:
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&display=swap');
@tailwind base; @tailwind components; @tailwind utilities;

CREATE src/lib/constants.js:
export const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:5000/api/v1";
export const UPLOADS_BASE = import.meta.env.VITE_UPLOADS_URL || "http://localhost:5000/uploads";
export const RAZORPAY_KEY = import.meta.env.VITE_RAZORPAY_KEY_ID;

CREATE .env:
VITE_API_BASE_URL=http://localhost:5000/api/v1
VITE_UPLOADS_URL=http://localhost:5000/uploads
VITE_RAZORPAY_KEY_ID=rzp_test_YOUR_KEY_HERE

CREATE src/lib/axios.js:
- Import axios, create instance with baseURL = API_BASE
- Request interceptor: get token from localStorage('accessToken'), set Authorization: Bearer token
- Response interceptor:
  * On 401: attempt POST /auth/refresh-token with refreshToken from localStorage
  * If refresh success: update accessToken in localStorage, retry original request with new token
  * If refresh fails: clear localStorage, window.location = '/login'

CREATE src/stores/authStore.js (Zustand):
State: { user: null, accessToken: null, role: null, isLoggedIn: false }
Actions:
  setAuth: (user, accessToken, role) => sets all, saves to localStorage
  logout: () => clears all, removes from localStorage
  initialize: () => reads from localStorage on app start

CREATE src/stores/notificationStore.js (Zustand):
State: { unreadCount: 0 }
Actions: setUnreadCount, incrementCount, decrementCount

CREATE src/stores/chatStore.js (Zustand):
State: { sessionId: null, isOpen: false, messages: [] }
Actions: setSession, toggleChat, addMessage, clearMessages

CREATE src/lib/queryClient.js:
import { QueryClient } from '@tanstack/react-query';
export const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30000, retry: 1, refetchOnWindowFocus: false } }
});

CREATE src/main.jsx:
Wrap app with: QueryClientProvider (queryClient), BrowserRouter, Toaster (react-hot-toast, position top-right)
Call authStore.initialize() on mount

CREATE folder structure:
src/components/layout/ src/components/ui/ src/components/shared/
src/pages/auth/ src/pages/user/ src/pages/pharmacist/ src/pages/admin/
src/hooks/queries/ src/services/ src/stores/ src/utils/

---

# PROMPT 2: REUSABLE UI COMPONENT LIBRARY

Create all reusable UI components in src/components/ui/.

CREATE src/components/ui/Button.jsx:
Props: variant (primary|secondary|success|ghost|danger), size (sm|md|lg), loading (bool), icon (Lucide component), fullWidth (bool), type, onClick, children, disabled, className
- primary: bg-[#0c45b3] text-white hover:bg-[#0a3a9a] 
- secondary: border border-[#0c45b3] text-[#0c45b3] hover:bg-blue-50
- success: bg-[#9cf06a] text-[#1a1a2e] hover:bg-[#76da65]
- ghost: bg-transparent hover:bg-gray-100
- danger: bg-red-500 text-white hover:bg-red-600
- sizes: sm=px-3 py-1.5 text-sm, md=px-4 py-2, lg=px-6 py-3 text-lg
- loading: show Spinner + disable clicks
All variants: rounded-lg font-medium transition-all duration-200 active:scale-[0.98]

CREATE src/components/ui/Input.jsx:
Props: label, name, type (text|email|password|tel|number), placeholder, error, icon (Lucide), required, register, value, onChange, disabled, hint
- Border: border-gray-200 rounded-lg
- Focus: ring-2 ring-[#117cec] border-[#117cec]
- Error: border-red-400 ring-red-200
- Icon: absolute left-3 text-gray-400
- Show label above, error message below in red
- Password: toggle show/hide with eye icon

CREATE src/components/ui/Card.jsx:
Variants: default (bg-white rounded-xl shadow-sm border border-gray-100), hoverable (hover:shadow-md hover:-translate-y-1 transition-all), colored
Props: children, className, onClick, hoverable, padding (none|sm|md|lg)

CREATE src/components/ui/Badge.jsx:
Variants: success, blue, warning, danger, gray, purple
Status badge mappings (statusToBadge function):
  AUTO_APPROVE → success "Auto Approved"
  PENDING_PHARMACIST_APPROVAL → warning "Under Review" 
  REJECTED → danger "Rejected"
  REQUEST_PRESCRIPTION → warning "Rx Required"
  PARTIAL_APPROVE → blue "Partial"
  pending_payment → blue "Pending Payment"
  approved → success "Approved"
  preparing → blue "Preparing"
  dispatched → blue "Dispatched"
  delivered → success "Delivered"
  cancelled → danger "Cancelled"
  LOW → success "Low Risk"
  MEDIUM → warning "Medium Risk"
  HIGH → danger "High Risk"
  VALIDATED → success "Validated"
  MANUAL_REVIEW → warning "Review Needed"
All badges: rounded-full px-2.5 py-0.5 text-xs font-semibold inline-flex items-center gap-1

CREATE src/components/ui/Modal.jsx:
Props: isOpen, onClose, title, children, size (sm=max-w-md|md=max-w-lg|lg=max-w-2xl|xl=max-w-4xl), hideClose
- Backdrop: fixed inset-0 bg-black/50 backdrop-blur-sm z-50
- Modal: bg-white rounded-2xl shadow-2xl
- Animation: backdrop fade-in, modal scale 95%→100% + fade
- Header: title + X button (onClose)
- Escape key closes

CREATE src/components/ui/Table.jsx:
Props: columns (array of {key, label, render?}), data, loading, emptyMessage, onRowClick
- Loading: show 5 skeleton rows
- Empty: EmptyState component
- Responsive: overflow-x-auto wrapper
- Row hover: bg-gray-50
- Header: bg-gray-50 text-gray-600 text-xs uppercase

CREATE src/components/ui/Pagination.jsx:
Props: currentPage, totalPages, onPageChange, totalItems, limit
Show: prev button, page numbers (max 5 shown), next button
Active page: bg-[#0c45b3] text-white rounded
Disabled prev/next: opacity-50 cursor-not-allowed

CREATE src/components/ui/SearchInput.jsx:
Props: onSearch, placeholder, debounceMs (default 400), value, className
- Search icon left, clear X right (when has value)
- Debounced onChange
- Border: rounded-xl border-gray-200 focus:ring-[#117cec]

CREATE src/components/ui/FileUpload.jsx:
Props: onFileSelect, accept (default "image/*,application/pdf"), maxSizeMB (default 10), label, multiple
- Drag and drop zone with dashed border
- Click to browse
- Preview: image thumbnail or PDF icon (FileText icon)
- File name + size shown
- Remove button
- Error: file too large / wrong type
- Border: dashed 2px, color: [#9cf06a] on drag-over

CREATE src/components/ui/StatusTimeline.jsx:
Props: currentStatus, timestamps (object with status:date pairs)
Steps in order: pending_payment → approved → preparing → dispatched → delivered
Each step: icon, label, date
Completed: filled circle [#9cf06a] + green line connector
Current: [#0c45b3] with pulse
Pending: gray empty circle

CREATE src/components/ui/ConfirmDialog.jsx:
Props: isOpen, onConfirm, onCancel, title, message, confirmText, variant (danger|warning)
- Uses Modal component
- Footer: Cancel (ghost) + Confirm (danger or warning)

CREATE src/components/ui/Skeleton.jsx:
Variants: text (h-4 rounded), card (rounded-xl), avatar (rounded-full), table-row
Animated: bg-gradient shimmer left-to-right
Export named: SkeletonText, SkeletonCard, SkeletonAvatar, SkeletonTableRow

CREATE src/components/ui/EmptyState.jsx:
Props: icon (Lucide), title, message, action ({label, onClick})
Centered: icon (large gray), title (gray-600), message (gray-400), optional button

CREATE src/components/ui/Spinner.jsx:
Sizes: sm (16px), md (24px), lg (40px)
Colors: white, blue (#0c45b3), green (#9cf06a)
Border-based CSS spinner animation

CREATE src/components/ui/Tabs.jsx:
Props: tabs [{id, label, icon}], activeTab, onChange
Style: underline tabs, active tab: border-b-2 border-[#0c45b3] text-[#0c45b3]
Inactive: text-gray-500 hover:text-gray-700

CREATE src/index.js in ui folder:
Export all components for easy import

---

# PROMPT 3: LAYOUT COMPONENTS + ROUTING

Create all layout components and complete routing setup.

CREATE src/components/layout/Navbar.jsx:

Logo (left): Pill icon (Lucide, color #9cf06a) + "MediSync" text (#0c45b3 bold) + "Pharmacy" (#9cf06a)
Height: 64px, bg-white/90 backdrop-blur-sm, border-b border-gray-100, sticky top-0 z-50

Center (desktop, hidden mobile): SearchInput component, width 400px
On search: navigate('/medicines?search=' + query)

Right section:
IF not logged in:
  - Button ghost "Login" → /login
  - Button primary "Sign Up" → /signup

IF logged in:
  - NOTIFICATIONS BELL:
    * Bell icon with Badge (unreadCount from notificationStore)
    * Click: dropdown showing last 5 notifications
    * Dropdown: position absolute right-0, bg-white shadow-lg rounded-xl, z-50
    * Each item: icon + title + time ago + unread indicator
    * "View All Notifications" link at bottom
    
  - USER DROPDOWN:
    * User avatar (initials circle, bg-[#0c45b3], white text)
    * Click: dropdown menu
    * Header: user name + role badge
    * Menu items by role:
      USER: Dashboard(Home), Profile(User), Orders(ShoppingBag), Prescriptions(FileText), Refills(RefreshCw), Feedback(Star), Notifications(Bell), Logout(LogOut)
      PHARMACIST: Dashboard(LayoutDashboard), Pending Orders(Clock), Inventory(Package), Notifications(Bell), Logout
      ADMIN: Dashboard(LayoutDashboard), Users(Users), Analytics(BarChart3), Config(Settings), Notifications(Bell), Logout

Mobile hamburger: menu icon → full-screen overlay with all nav items, smooth slide-in
Mobile search: search icon in navbar → full-width search bar expands

CREATE src/components/layout/Footer.jsx:
Background: #0c45b3, text: white
4-column grid on desktop, 2 on tablet, 1 stack on mobile:
  Col1: Logo + "Your Health, Our Priority" + social icons (Github, Twitter, Instagram)
  Col2: Quick Links: Home, Medicines, About, Contact
  Col3: Services: Order Medicines, Prescriptions, Refill Reminders, 24/7 AI Support
  Col4: Contact: address, phone, email, WhatsApp button (green)
Bottom bar: © 2026 MediSync Pharmacy | Privacy Policy | Terms of Service

CREATE src/components/layout/Sidebar.jsx:
Used in pharmacist and admin dashboard layouts.
Width: 240px, bg-white, border-r border-gray-100
Collapsible: button to toggle to 60px (icon only)
Active item style: bg-[#9cf06a]/20 text-[#0c45b3] font-semibold rounded-lg
Hover style: bg-gray-50

PHARMACIST_MENU array:
[
  { label:"Dashboard", icon:LayoutDashboard, path:"/pharmacist" },
  { label:"Pending Orders", icon:Clock, path:"/pharmacist/orders/pending", badgeKey:"pendingOrders" },
  { label:"Order History", icon:History, path:"/pharmacist/orders/history" },
  { label:"Prescriptions", icon:FileText, path:"/pharmacist/prescriptions", badgeKey:"prescriptions" },
  { label:"Inventory", icon:Package, path:"/pharmacist/inventory" },
  { label:"Low Stock", icon:AlertTriangle, path:"/pharmacist/inventory/low-stock", badgeKey:"lowStock" },
  { label:"Notifications", icon:Bell, path:"/pharmacist/notifications", badgeKey:"notifications" },
]

ADMIN_MENU array:
[
  { label:"Dashboard", icon:LayoutDashboard, path:"/admin" },
  { label:"Users", icon:Users, path:"/admin/users" },
  { label:"Pharmacists", icon:UserCheck, path:"/admin/pharmacists" },
  { label:"Medicines", icon:Pill, path:"/admin/medicines" },
  { label:"Orders", icon:ShoppingCart, path:"/admin/orders" },
  { label:"Analytics", icon:BarChart3, path:"/admin/analytics" },
  { label:"Config & Flags", icon:Settings, path:"/admin/config" },
  { label:"Notifications", icon:Bell, path:"/admin/notifications" },
  { label:"Observability", icon:Eye, path:"/admin/observability" },
  { label:"Health Status", icon:Heart, path:"/admin/health" },
]

CREATE src/components/layout/ChatbotWidget.jsx:

CLOSED STATE: Fixed bottom-right (right:24px, bottom:24px)
Round button 56px: bg-gradient-to-br from-[#9cf06a] to-[#76da65]
MessageCircle icon (white 24px)
Pulse animation ring: after pseudo-element, scales 1→1.4, opacity 1→0, 2s loop
Tooltip on hover: "Chat with MediSync AI"

OPEN STATE: Chat window above button
Width: 380px, height: 520px, rounded-2xl shadow-2xl
HEADER: bg-[#0c45b3] text-white, "MediSync AI" + Bot icon, X close button
MESSAGES AREA: flex-1 overflow-y-auto, bg-[#fdfdfd], p-4, gap-3
  Bot message: flex items-start gap-2
    Avatar: 32px circle bg-[#9cf06a] with Pill icon
    Message bubble: bg-white border rounded-2xl px-4 py-3 text-sm max-w-[80%]
    TraceId: text-xs text-gray-300 mt-1 cursor-pointer (if user role is admin/pharmacist: links to /admin/observability/traces/:id)
    Timestamp: text-xs text-gray-400
  User message: flex justify-end
    Bubble: bg-[#0c45b3] text-white rounded-2xl px-4 py-3 text-sm max-w-[80%]
    Timestamp: text-xs text-gray-400

SPECIAL BOT MESSAGE TYPES (render based on message.type):
  type: 'medicine_extraction' → show extracted medicines card with [Proceed][Change][Cancel] buttons
  type: 'safety_result' → show safety checks card with decision badge
  type: 'order_summary' → show order card with pricing + [Proceed to Payment] button
  type: 'prescription_required' → show warning + FileUpload component inline
  type: 'text' → regular text bubble (default)

TYPING INDICATOR: Three dots bouncing animation (show when isLoading=true)

INPUT AREA: bg-white border-t
  Quick chips: "Order Medicine" | "Track Order" | "Refills"
  Input: flex-1 text input, placeholder "Type your message..."
  Mic button: onClick start recording (MediaRecorder API)
  Send button: bg-[#0c45b3] text-white rounded-full

FUNCTIONALITY:
On first open: POST /chat/start → store sessionId in chatStore
On message send: POST /chat/message → { message, sessionId } → parse response
  Response can have: { response, type, extractedMedicines, safetyReport, orderSummary, traceId }
On mic: record audio blob → POST /chat/voice (FormData) → play returned audio
Auto-scroll to bottom on new message
Persist session across widget open/close

CREATE src/components/layout/MainLayout.jsx:
<Navbar /> <main className="min-h-screen">{children}</main> <Footer /> <ChatbotWidget />

CREATE src/components/layout/DashboardLayout.jsx:
<Navbar minimal /> + <div className="flex"><Sidebar /><main className="flex-1 overflow-auto bg-gray-50">{children}</main></div> + <ChatbotWidget />
Minimal navbar: logo + user dropdown only (no search)

CREATE src/components/auth/ProtectedRoute.jsx:
- Check isLoggedIn from authStore
- If not: <Navigate to="/login" state={{ from: location }} replace />
- If role prop given: check user.role, if mismatch: redirect to correct dashboard

CREATE src/components/auth/RoleRedirect.jsx:
After login: redirect based on role
  user → /orders
  pharmacist → /pharmacist
  admin → /admin

CREATE src/App.jsx with React Router v6 routes:
All pages lazy-loaded with React.lazy + Suspense fallback (Spinner centered)

PUBLIC (MainLayout):
/ → HomePage
/medicines → MedicinesPage
/medicines/:id → MedicineDetailPage
/barcode-scanner → BarcodeScannerPage

AUTH (no layout):
/login → LoginPage
/signup → SignupPage
/forgot-password → ForgotPasswordPage
/reset-password → ResetPasswordPage
/verify-otp → OTPVerificationPage

USER (MainLayout + ProtectedRoute role=user):
/orders → OrdersPage
/orders/:id → OrderDetailPage
/profile → ProfilePage
/prescriptions → PrescriptionsPage
/payments/:orderId → PaymentPage
/refills → RefillsPage
/feedback → FeedbackPage
/notifications → NotificationsPage
/chat → ChatPage

PHARMACIST (DashboardLayout + ProtectedRoute role=pharmacist):
/pharmacist → PharmacistDashboard
/pharmacist/orders/pending → PendingOrdersPage
/pharmacist/orders/history → PharmacistOrderHistoryPage
/pharmacist/prescriptions → PrescriptionsReviewPage
/pharmacist/inventory → InventoryPage
/pharmacist/inventory/low-stock → LowStockPage
/pharmacist/notifications → PharmacistNotificationsPage

ADMIN (DashboardLayout + ProtectedRoute role=admin):
/admin → AdminDashboard
/admin/users → UsersPage
/admin/pharmacists → PharmacistsPage
/admin/medicines → AdminMedicinesPage
/admin/orders → AdminOrdersPage
/admin/analytics → AnalyticsPage
/admin/config → ConfigPage
/admin/notifications → AdminNotificationsPage
/admin/observability → ObservabilityPage
/admin/health → HealthPage

CATCH ALL: * → 404 page

---

# PROMPT 4: AUTH PAGES

Create all authentication pages.

CREATE src/pages/auth/LoginPage.jsx:

Layout: min-h-screen flex
LEFT HALF (hidden on mobile, lg:flex): 
  bg-gradient-to-br from-[#0c45b3] to-[#117cec]
  Content centered:
    Large Pill + Shield icons
    H2: "MediSync Pharmacy"
    P: "Your complete AI-powered medicine management system"
    3 feature bullets with check icons:
      ✓ AI-powered medicine ordering
      ✓ Smart prescription analysis  
      ✓ Proactive refill reminders

RIGHT HALF: bg-[#fdfdfd] flex items-center justify-center
  Card: bg-white rounded-2xl shadow-sm border p-8 w-full max-w-md
  Logo at top (small)
  H1: "Welcome back"
  P: "Sign in to your account"
  
  FORM (react-hook-form + zod):
    Email input (Mail icon, validate email)
    Password input (Lock icon, toggle show/hide)
    Row: "Remember me" checkbox + "Forgot password?" link → /forgot-password
    Submit button: "Sign In" (primary, fullWidth)
    Error alert: red box if API returns error
    
  Divider: "or"
  Link: "Don't have an account? Sign up" → /signup

ON SUBMIT: 
  POST /auth/signin → { email, password }
  Store in authStore.setAuth(user, accessToken, role)
  Store accessToken and refreshToken in localStorage
  Redirect: user→/orders, pharmacist→/pharmacist, admin→/admin

CREATE src/pages/auth/SignupPage.jsx:
Same split layout.
FORM:
  Full Name (User icon)
  Email (Mail icon) 
  Phone (+91 prefix, Phone icon, validate 10 digits)
  Password (Lock icon) with strength indicator bar:
    Weak: 1 bar red
    Fair: 2 bars orange
    Good: 3 bars yellow
    Strong: 4 bars green
  Confirm Password
  Role: radio cards
    "Patient" card: User icon, "Order medicines for yourself and family"
    "Pharmacist" card: Stethoscope icon, "Review and approve medicine orders"
  
  Submit: "Create Account" (primary fullWidth)
  Link: "Already have account? Sign in" → /login

ON SUBMIT:
  POST /auth/signup → { name, email, phone, password, role }
  Success: redirect to /verify-otp with state { email }

CREATE src/pages/auth/OTPVerificationPage.jsx:
Centered card on bg-[#fdfdfd]
Shield + Check icon
H2: "Verify your account"
P: "Enter the 6-digit code sent to [email]"
6-input OTP boxes (each: w-12 h-12 text-center border rounded-lg text-xl font-bold)
Auto-advance to next box on digit entry
Backspace: go to previous box
Paste: handle full OTP paste
Resend timer: 60s countdown, then "Resend OTP" button
Submit button

ON SUBMIT: POST /auth/verify-otp → { email, otp }
Success: redirect to /login with success toast

CREATE src/pages/auth/ForgotPasswordPage.jsx:
Simple centered card
Email input + submit
POST /auth/forgot-password
Show "Check your email for reset link" state after submit

CREATE src/pages/auth/ResetPasswordPage.jsx:
Read token from URL search params
New password + confirm password
Password strength meter
POST /auth/reset-password → { token, password }
Success: redirect to /login

---

# PROMPT 5: HOME PAGE

Create src/pages/HomePage.jsx — the marketing/landing page.

SECTION 1 - HERO:
bg-gradient-to-br from-[#0c45b3] via-[#117cec] to-[#0c45b3]
min-h-[600px] flex items-center
Container: max-w-7xl mx-auto px-4

LEFT (lg:w-1/2):
  Badge: inline-flex bg-[#9cf06a]/20 text-[#9cf06a] rounded-full px-4 py-1.5 text-sm items-center gap-2
         Sparkles icon + "AI-Powered Pharmacy Platform"
  H1: text-4xl lg:text-6xl font-bold text-white leading-tight
      "Your Medicine," 
      <span className="text-[#9cf06a]">Delivered with</span>
      " Intelligence"
  P: text-white/80 text-lg mt-4 max-w-lg
     "Order medicines by voice or chat, upload prescriptions, and get smart refill reminders."
  Button row:
    Button success large "Order Now" → /chat
    Button ghost (white border) large "Upload Prescription" → /prescriptions

  Stats row (mt-8): 4 stats separated by dividers
    "52+ Medicines" | "62+ Patients" | "228+ Orders" | "24/7 AI Support"
    Text: text-white/70 text-sm

RIGHT (lg:w-1/2): floating cards showcase
  3 cards slightly rotated, with drop shadows, white bg:
    Card 1: Order confirmed ✓ with green badge (rotate-2)
    Card 2: Prescription analyzed (rotate-[-1])  
    Card 3: Refill reminder bell (rotate-1)
  Cards have gentle float animation (CSS keyframes up-down)

SECTION 2 - SEARCH:
bg-white py-12
Big search bar: max-w-2xl mx-auto
  rounded-2xl border-2 border-gray-200 focus-within:border-[#117cec]
  height: 64px
  Search icon (left, gray)
  Input: "Search medicines by name or condition..."
  Mic button: right, on click navigate to /chat
  Search button: bg-[#0c45b3] text-white px-6 h-full rounded-r-2xl

Popular searches: "Paracetamol" | "Azithromycin" | "Amlodipine" | "Metformin" | "Aspirin"
Each: chip link → /medicines?search=name

SECTION 3 - CATEGORIES:
py-16 bg-[#fdfdfd]
H2: "Browse by Category" centered
Grid: 3 cols desktop, 2 tablet, 2 mobile, gap-6

Category cards (6):
  Pain Relief: Pill icon, bg-red-50, border-red-100
  Antibiotics: Shield icon, bg-blue-50, border-blue-100
  Cardiac Care: Heart icon, bg-pink-50, border-pink-100
  Diabetes Care: Activity icon, bg-purple-50, border-purple-100
  Vitamins: Leaf icon, bg-[#9cf06a]/10, border-[#9cf06a]/20
  Skin Care: Sparkles icon, bg-yellow-50, border-yellow-100

Each card:
  Icon: 48px circle with bg, centered
  Name: font-semibold
  "X medicines" in gray
  ArrowRight on hover
  hover: -translate-y-1 shadow-md
  onClick: navigate('/medicines?category=name')

SECTION 4 - FEATURED MEDICINES:
py-16 bg-white
Header row: "Popular Medicines" + "View All →" link (text-[#117cec])
Fetch: import medicines from service, show 8 featured
Grid: 4 cols desktop, 2 tablet, 1 mobile
Use MedicineCard component (create below)

CREATE src/components/shared/MedicineCard.jsx:
Props: medicine, size (sm|md|lg), showActions, onAddToCart

Medicine type icon mapping (top of card, colored circle):
  tablet: Pill icon, bg-[#9cf06a]/20 text-[#9cf06a]
  capsule: Circle icon, bg-blue-100 text-blue-500
  syrup: Droplet icon, bg-[#117cec]/20 text-[#117cec]
  injection: Activity icon, bg-[#0c45b3]/20 text-[#0c45b3]
  cream: Sparkle icon, bg-purple-100 text-purple-500
  drops: Eye icon, bg-teal-100 text-teal-500
  default: Package icon, bg-gray-100 text-gray-500

Card structure (white, rounded-xl, border, shadow-sm, hover:shadow-md hover:-translate-y-1):
  TOP: Icon circle centered (48px for md, 40px for sm, 64px for lg)
       If Rx required: red "Rx" badge absolutely positioned top-right
  BODY: 
    Medicine name: font-semibold text-sm (truncate)
    Generic name: text-xs text-gray-500
    Form badge: text-xs
  PRICE ROW: 
    ₹{price}: font-bold text-[#0c45b3]
    Stock badge: "In Stock" green / "Low Stock" orange / "Out of Stock" red
  FOOTER (show on hover for md+):
    "Add to Order" button → opens chat widget with pre-filled message
    Eye icon button → navigate to /medicines/:id

SECTION 5 - HOW IT WORKS:
py-16 bg-[#f8faff]
H2: "How MediSync Works" centered
4 steps horizontal (arrow connectors between):
  1. MessageCircle icon: "Chat or Search" - "Tell us what you need"
  2. FileText icon: "Upload Prescription" - "For prescription medicines"
  3. CreditCard icon: "Pay Securely" - "Via Razorpay"
  4. Truck icon: "Get Delivered" - "Track in real-time"
Each step: numbered circle (#0c45b3), icon, title, description

SECTION 6 - AI FEATURES:
py-16 bg-white
Two column layout:
  LEFT: Feature list with animated check icons
    ✅ AI Medicine Extraction from text/voice
    ✅ Drug Interaction Detection
    ✅ Smart Refill Predictions
    ✅ Prescription OCR Analysis
    ✅ Voice-Powered Ordering
    ✅ Real-time Safety Checks
    Each: AnimatedCheck on scroll enter
  RIGHT: Mock chat interface showing example conversation
    (Static mockup of chatbot with sample messages)

SECTION 7 - CTA BANNER:
py-16 bg-[#9cf06a]
H2: "Start Ordering Medicines Today" text-[#1a1a2e] font-bold text-3xl
P: "AI-powered, always available, trusted by thousands"
Button: "Get Started Free" bg-[#0c45b3] text-white large → /signup

Scroll animation: use IntersectionObserver, add 'animate-fade-in-up' class when section enters viewport
Define animation in CSS: @keyframes fadeInUp { from { opacity:0; transform:translateY(20px); } to { opacity:1; transform:translateY(0); } }

---

# PROMPT 6: MEDICINES CATALOG + DETAIL

CREATE src/pages/user/MedicinesPage.jsx:

Layout: max-w-7xl mx-auto px-4 py-8
Header: H1 "Medicines Catalog" + count badge

FILTERS SIDEBAR (240px, fixed on desktop, bottom sheet on mobile):
Sections with expand/collapse:
  1. Search: SearchInput (updates URL ?search=)
  2. Category: checkbox list (Pain Relief, Antibiotics, etc.)
  3. Form: checkbox (tablet, capsule, syrup, injection, cream, drops)
  4. Prescription: radio (All, OTC Only, Prescription Only)
  5. Risk Level: checkbox (Low, Medium, High)
  6. In Stock: toggle switch
  7. Price Range: dual handle slider ₹0-₹2000
  Clear All button (appears when any filter active)

All filters update URL params: ?category=&form=&search=&page=1
useSearchParams() to read filters

TOP BAR (above grid):
  Left: "Showing X-Y of Z medicines"
  Right: Sort dropdown + Grid/List toggle buttons

MEDICINE GRID:
3 cols desktop, 2 tablet, 1 mobile
Fetch: GET /medicines with all filter params + pagination
Use React Query: ['medicines', filters] key
Loading: 12 skeleton cards
Empty: EmptyState "No medicines found for your search"

Pagination at bottom

Mobile filters: "Filter" button (bottom of page or top-right)
Slide-up bottom sheet with all filters
"Apply" button closes sheet and updates URL

CREATE src/pages/user/MedicineDetailPage.jsx:

GET /medicines/:id

BREADCRUMB: Home → Medicines → [Category] → [Medicine Name]

TWO COLUMN LAYOUT:
LEFT (40%):
  Large medicine icon (80px circle, type-based colors)
  3 small variant icons below (act as gallery thumbnails for different strengths)
  Reviews summary (if feedback data: avg stars, count)
  Share button

RIGHT (60%):
  Medicine name (H1, 28px bold)
  Generic name (gray)
  Badge row: Drug class | Form | Category
  Price: "₹{price}" (36px bold, #0c45b3) + "per {form}"
  Stock: badge + "X units available"
  If prescriptionRequired: yellow warning banner "⚠️ Prescription Required"
  Risk level badge (LOW/MEDIUM/HIGH with appropriate color)
  
  STICKY ACTION BOX (card, md:sticky top-24):
    Quantity: minus button / number input / plus button
    "Start Order in Chat" button (success fullWidth) → opens ChatbotWidget with message
    "Check Drug Interactions" ghost button → opens interaction modal
    "Scan Barcode" ghost button → opens barcode modal

TABS (below main section):
Tab 1 - Overview: Treats conditions, symptoms, suitable for, pregnancy info
Tab 2 - Dosage: Standard dose table, max daily dose, timing instructions
Tab 3 - Safety: Contraindications (red cards), drug interactions list, food interactions, alcohol warning
Tab 4 - Side Effects: Common (yellow), Serious (orange), Emergency signs (red banner)
Tab 5 - Alternatives: GET /medicines/:id/alternatives → horizontal scroll cards

DRUG INTERACTION MODAL:
  POST /medicines/check-interactions
  Input: add medicines by search
  Show result with severity coloring

---

# PROMPT 7: CHAT PAGE + PAYMENT

CREATE src/pages/user/ChatPage.jsx:
Full-page expanded chat (same logic as widget but bigger).

3-COLUMN LAYOUT (desktop):
  LEFT (240px): Session history + "New Chat" button
    GET /chat/history
    Each session: date, truncated first message
    Active: bg-[#9cf06a]/10 border-l-2 border-[#9cf06a]
    Click: load that session → GET /chat/session/:id

  CENTER (flex-1): Chat messages (same as widget but taller)
  
  RIGHT (320px): Context panel
    "Current Session" card with session ID
    "Order Progress" tracker (if in ordering flow):
      Step 1: Medicine Extraction (done/pending)
      Step 2: Safety Check (done/pending)
      Step 3: Order Created (done/pending)
      Step 4: Payment (done/pending)
    "Extracted Medicines" list (as chips)
    "Estimated Total" if safety passed

Message rendering — handle all message types from chatbot:
  'text': plain bubble
  'medicine_extraction': 
    Card with medicine table: Name | Qty | Dosage | Form
    Confidence: progress bar (green)
    Alternatives: pill chips
    Buttons: [Proceed to Safety Check] [Modify] [Cancel]
    API: POST /chat/session/:id/extract or included in message response
  'safety_result':
    Card with checks:
      ✅ Stock Available, ✅ Prescription: Not Required, ⚠️ Risk: HIGH, etc.
    Overall badge: AUTO_APPROVE (green) / PENDING_PHARMACIST (orange) / REJECTED (red)
    If REJECTED + prescription needed: show FileUpload inline
    If PENDING_PHARMACIST: "Our pharmacist will review within 2-4 hours"
  'order_summary':
    Order card with:
      Items list + pricing breakdown (subtotal, GST 12%, delivery, total)
      Notification schedule: Morning/Afternoon/Evening pill icons
      [Proceed to Payment] → navigate to /payments/:orderId
  'prescription_required':
    FileUpload component inline in message
    On upload: POST /prescriptions/upload → then trigger analysis
  
All messages from API should also have optional traceId field:
  Show tiny "Trace: {traceId}" in gray below message
  If user role is admin or pharmacist: make it a link to /admin/observability/{traceId}

CREATE src/pages/user/PaymentPage.jsx:

Route: /payments/:orderId
GET /orders/:orderId (to show summary)
GET /payments/:orderId/status

TWO COLUMN:
LEFT - Order Summary Card:
  "Order Summary" header
  Items table: icon | medicine name | qty | price | total
  Divider
  Subtotal, GST (12%), Delivery charge
  TOTAL (bold, large, #0c45b3)
  Notification schedule box:
    "Your medication reminders:"
    🌅 Morning: 8:15 AM  🌞 Noon: 1:15 PM  🌙 Evening: 8:15 PM
  
RIGHT - Payment Card:
  "Secure Checkout" + Lock icon
  Order total (large)
  
  Razorpay integration:
  1. Button "Pay ₹{total}" → onClick handler:
     a. POST /payments/create-order → { razorpayOrderId, amount }
     b. Load Razorpay script if not loaded
     c. const rzp = new window.Razorpay({
          key: VITE_RAZORPAY_KEY_ID,
          amount: amount (in paise),
          currency: 'INR',
          name: 'MediSync Pharmacy',
          description: 'Medicine Order ' + orderId,
          order_id: razorpayOrderId,
          prefill: { name: user.name, email: user.email, contact: user.phone },
          theme: { color: '#0c45b3' },
          handler: async (response) => {
            // POST /payments/verify
            const result = await verifyPayment(response);
            if (result.success) navigate to success state
          },
          modal: { ondismiss: () => setPaymentCancelled(true) }
        })
     d. rzp.open()
  
  Trust badges row: SSL Secured | Razorpay Protected | 256-bit Encryption
  "Cancel Order" link (soft, only if pending_payment)

SUCCESS STATE (after payment verified):
  Full-screen overlay with:
  CheckCircle icon (animated, #9cf06a 80px)
  "Payment Successful!" H1
  Order ID, Amount paid
  3 action buttons:
    "Download Invoice" → GET /invoices/:orderId (blob download)
    "Track Order" → /orders/:orderId
    "Continue Shopping" → /medicines

---

# PROMPT 8: USER PROFILE + ORDERS + PRESCRIPTIONS

CREATE src/pages/user/ProfilePage.jsx:
Tabs: Profile | Family | Preferences | Security
All forms use react-hook-form + zod.

TAB 1: GET /users/me → editable form
  Avatar with edit overlay (camera icon)
  Fields: name, email(readonly), phone, age, gender(select), address, city, state, pincode, chronicCondition
  PUT /users/me on save

TAB 2: GET/POST/PUT/DELETE /users/me/family-members
  Cards grid: name, relation, age, chronic condition
  Add/Edit modal form
  Delete with ConfirmDialog

TAB 3: GET/PUT /users/me/preferences
  Toggle switches for email/whatsapp/sms notifications
  Language select: English/Hindi/Marathi
  Refill reminder days: radio (3/5/7)

TAB 4: Change password form

CREATE src/pages/user/OrdersPage.jsx:
GET /orders with filters + pagination
Filter tabs: All | Pending | Active | Delivered | Cancelled
Each using the status badge mapping.

Order cards:
  Order ID (#font-mono text-sm text-gray-500) + Date (right)
  Status badge (large) + Safety decision badge
  Items preview: first medicine icon + name, "+ N more" if multiple
  Total: bold
  Delivery type badge
  Action buttons (visible based on status)

CREATE src/pages/user/OrderDetailPage.jsx:
GET /orders/:id full detail view.
Top: breadcrumb + status badges row + action buttons

Grid (2 cols desktop):
  LEFT: Order Items card + Notification Reminders card + Safety Report card
  RIGHT: StatusTimeline + Tracking Info (if dispatched) + Customer Info

Safety Report Card:
  For each check: icon (✅/❌/⚠️) + check name + result
  Overall decision badge (large)
  Reason text
  TraceId: "AI Trace: {id}" → link to observability

CREATE src/pages/user/PrescriptionsPage.jsx:
GET /prescriptions list
Upload button → FileUpload modal → POST /prescriptions/upload
Each card: thumbnail + doctor + date + status badge + confidence bar
Actions: View (full modal) + Analyze + Delete

Analyze flow:
  POST /prescriptions/:id/analyze
  Loading state with progress animation
  Result: extracted fields table + confidence + validation status

---

# PROMPT 9: REFILLS + FEEDBACK + NOTIFICATIONS

CREATE src/pages/user/RefillsPage.jsx:
Tabs: Predictions | Reminders | History
GET /refills/predictions + GET /refills/notifications

Prediction cards — urgency visual system:
  Days remaining badge:
    ≤1: bg-red-100 text-red-700 "1 day left!"
    2-3: bg-orange-100 text-orange-700 "{n} days left"
    4-5: bg-yellow-100 text-yellow-700 "{n} days left"
    >5: bg-green-100 text-green-700 "{n} days left"
  
  Progress bar: (daysRemaining/totalDays) × 100 %
    Fill color matches urgency
  
  Medicine icon (type-based colored circle)
  Chronic badge: purple "Regular Medication" if isChronic
  Last order info
  
  Action buttons:
    "Reorder Same" (success) → POST /refills/:id/accept → optimistic update + toast
    "Snooze 2 Days" (ghost) → PUT /refills/:id/snooze → remove from urgent list
    "Dismiss" (ghost red) → DELETE /refills/:id → remove with animation

CREATE src/pages/user/FeedbackPage.jsx:
Tabs: Pending | Submit | History
GET /feedback/pending — cards for recently delivered medicines

Pending feedback card:
  Medicine name + order reference
  "How are you feeling?" with emoji selector:
    Better 😊 | Same 😐 | Worse 😞
    Selected: highlighted with border
  Side effects multi-select checkboxes:
    Nausea | Drowsiness | Headache | Rash | Stomach upset | None
  Optional notes textarea
  Submit: POST /feedback/medicine

If side effects selected (not None): show yellow warning
  "We'll notify our pharmacist about these side effects"
  POST /feedback/side-effects automatically on submit

CREATE src/pages/user/NotificationsPage.jsx:
GET /notifications
Filter tabs: All | Orders | Refills | Alerts | Feedback
Mark All Read button → PUT /notifications/mark-all-read

Each notification:
  Left: color-coded icon based on type (order=blue, refill=green, alert=red, feedback=yellow)
  Middle: title (bold if unread) + message (truncated) + time ago
  Unread: blue left border + slightly tinted background
  Hover: mark read on click → PUT /notifications/:id/read
  Delete X button on hover → DELETE /notifications/:id

Real-time count: poll every 30s, update navbar badge

---

# PROMPT 10: PHARMACIST PAGES

CREATE src/pages/pharmacist/PharmacistDashboard.jsx:
GET /admin/analytics (or dedicated pharmacist stats endpoint)

Stats row (4 cards, each with colored left border):
  Pending Orders: orange, count from GET /pharmacist/orders/pending
  Approved Today: green, count
  Prescriptions to Review: blue, count
  Low Stock Items: red, count from GET /pharmacist/inventory/low-stock

Two column layout:
  Left (60%): Pending orders queue
    "Needs Attention" section
    Last 5 from GET /pharmacist/orders/pending
    Compact cards: order ID + patient + risk badge + AI recommendation + time + [Review] button
    "View All" → /pharmacist/orders/pending

  Right (40%): Quick stats
    Today's activity timeline
    Recent activity feed (text list of recent actions)
    Top 3 low stock alerts

CREATE src/pages/pharmacist/PendingOrdersPage.jsx:
GET /pharmacist/orders/pending

Filter: Risk level tabs (All/High/Medium/Low), Sort by time
Search: by patient name or order ID

Order review component (expandable card):

COLLAPSED:
  Order ID + Patient name + Risk badge + AI recommendation badge + time + [Expand] button

EXPANDED (full review panel):
  Patient: name (age/gender) | Order: ID | Created: date
  Status: PENDING_PHARMACIST_APPROVAL badge
  
  MEDICINES TABLE: name | dosage | qty | price | risk | Rx required
  
  SAFETY CHECKS (from safetyReport):
    ✅ Stock: Available (X units)
    ✅ Prescription: Uploaded & Validated  
    ⚠️ Risk Level: HIGH (Antibiotic)
    ✅ Drug Interactions: None
    ✅ Dosage: Within safe limits
  
  AI RECOMMENDATION box (blue border):
    "APPROVE" badge + confidence %
    Reason text
    TraceId link
  
  PRESCRIPTION PREVIEW: thumbnail + "View Full" button → full size modal
  
  PATIENT HISTORY: compact table of last 3 orders
  
  NOTES textarea: pharmacist can add notes
  
  ACTION BUTTONS ROW:
    [✅ Approve] (success) → POST /pharmacist/orders/:id/approve {notes}
    [❌ Reject] (danger) → opens rejection modal
    [💬 Contact Patient] (secondary) → opens chat modal

REJECTION MODAL:
  reason select: Invalid Prescription / Safety Concern / Drug Interaction / Insufficient Info / Other
  notes required textarea
  POST /pharmacist/orders/:id/reject {reason, notes}

CREATE src/pages/pharmacist/PrescriptionsReviewPage.jsx:
GET /pharmacist/prescriptions/review
Cards with prescription preview, extracted data, confidence score
[Validate] / [Reject] → POST /pharmacist/prescriptions/:id/verify

CREATE src/pages/pharmacist/PharmacistOrderHistoryPage.jsx:
GET /pharmacist/orders/history
Table: Order ID | Patient | Decision | Date | Notes
Filters: date range + decision type

---

# PROMPT 11: PHARMACIST INVENTORY

CREATE src/pages/pharmacist/InventoryPage.jsx:
GET /pharmacist/inventory

Stats row: Total (52) | In Stock (X) | Low Stock (Y, red) | Out of Stock (Z, dark red)

Filters: Search + Category + Form + Status toggle tabs
Sort: Name | Price | Stock Level | Last Updated

TABLE columns:
Icon+Name | Generic Name | Category | Form | Stock | Min Level | Stock Bar | Status | Price | Actions

Stock bar:
  Ratio: currentStock/maxStock (estimate as currentStock+100 if no max)
  Color: green if >minLevel, orange if ≤minLevel, red if =0

Row actions:
  Pencil icon → Stock Adjustment Modal
  Clock icon → History Modal

STOCK ADJUSTMENT MODAL:
  Medicine name header
  Current: X units (large)
  Adjustment type: [+ Add] [- Remove] [= Set to]
  Quantity number input
  Reason: select (Received Delivery / Manual Count / Damaged / Returned / Other)
  Notes textarea
  PUT /pharmacist/inventory/:id {adjustment, reason, notes}
  After: invalidate inventory queries + low-stock queries

HISTORY MODAL:
  GET /pharmacist/inventory/:medicineId/history
  Timeline: date + action (ADDED/REMOVED/ADJUSTED) + quantity + reason + by

CREATE src/pages/pharmacist/LowStockPage.jsx:
GET /pharmacist/inventory/low-stock

Red alert banner: "⚠️ {count} items need restocking"
Sort by urgency (velocity × shortfall score)

Each medicine card:
  Medicine icon
  Name (large font-bold)
  Current stock (large RED number)
  Min threshold
  Daily velocity: {n}/day
  Days until stockout: {currentStock/velocity} days — colored red if <7 days
  Suggested reorder: {velocity × 30} units
  Priority badge: URGENT (red, if daysUntilStockout < 3) or WARNING (orange)
  
  Action buttons:
    [Restock Now] → POST /pharmacist/inventory/restock {medicineId}
    [Adjust Stock] → stock adjustment modal

Bulk select + "Restock All Selected" button

---

# PROMPT 12: ADMIN PAGES

CREATE src/pages/admin/AdminDashboard.jsx:
GET /admin/analytics

KPI row (6 responsive cards):
  Total Users (Users icon, bg-blue-50 border-blue-200)
  Total Orders (ShoppingCart, bg-green-50)
  Revenue Today (₹, bg-[#9cf06a]/10)
  Pending Reviews (AlertCircle, bg-orange-50)
  Low Stock (Package, bg-red-50)
  AI Traces (Activity, bg-purple-50)

Charts (2 cols using Recharts):
  Orders over 30 days: LineChart (stroke #0c45b3)
  Revenue by category: BarChart (fill #9cf06a)

Bottom row (3 cols):
  Recent Orders table (5 rows)
  System Health card (GET /health + /health/agents + /health/integrations)
    Green dot = up, Red = down, Yellow = degraded
  Top Medicines by orders

CREATE src/pages/admin/UsersPage.jsx:
GET /admin/users (paginated + search + role filter)

Table: Avatar+Name+Email | Phone | Role badge | Joined date | Orders count | Status badge | Actions
Actions: View eye → modal with full profile + order summary | Status toggle | Delete

ConfirmDialog for deactivate and delete.

CREATE src/pages/admin/PharmacistsPage.jsx:
GET /admin/pharmacists
Each pharmacist card or table row:
  Name, Email, Phone
  Stats: GET /admin/pharmacists/:id/stats → approved today, rejected today, avg response time
  Status
  Actions: Edit (modal PUT), Delete (confirm DELETE)
"Add Pharmacist" modal: POST /admin/pharmacists

CREATE src/pages/admin/AdminMedicinesPage.jsx:
GET /medicines (admin can see all)
Full CRUD table:
  Add medicine button → detailed modal form with ALL fields:
    Basic: name, genericName, brandName, drugClass, category, form, strength, manufacturer
    Usage: treatsCondition, symptoms, severityLevel, ageGroup
    Dosage: standardDosage, frequency, duration, maxDailyDose
    Safety: prescriptionRequired (toggle), riskLevel, contraindications, drugInteractions, habitForming
    Pricing & Stock: price, stockQuantity, minStockLevel
  POST /admin/medicines

Bulk upload: CSV file → POST /admin/medicines/bulk-upload
Show result: X added, X failed with reason per row

Edit: PUT /admin/medicines/:id (same form pre-filled)
Delete: DELETE /admin/medicines/:id with ConfirmDialog

---

# PROMPT 13: ADMIN ANALYTICS + OBSERVABILITY

CREATE src/pages/admin/AnalyticsPage.jsx:
Date range picker at top (preset: 7d / 30d / 90d / custom)
GET /admin/analytics + GET /admin/analytics/orders

SECTION 1: Order KPIs row (5 cards)
SECTION 2: Charts row
  Orders Trend (LineChart 30 days)
  Orders by Status (PieChart/Donut)
  Revenue by Category (BarChart)

SECTION 3: AI Agent Analytics
  Auto-approval rate vs pharmacist review rate (DonutChart)
  Avg confidence per agent (HorizontalBarChart)
  AI override count (number card)

SECTION 4: Top 10 medicines by revenue (table)

Export buttons:
  "Export Sales CSV" → GET /admin/reports/sales (blob download, filename sales-{date}.csv)
  "Export Inventory CSV" → GET /admin/reports/inventory

CREATE src/pages/admin/ConfigPage.jsx:
Tabs: System Config | Feature Flags

TAB 1: GET/PUT /admin/config form
  Pharmacy name, contact, address, operating hours
  Delivery charges: standard (₹), express (₹), emergency (₹)
  GST percentage
  SLA times for pharmacist review
  Save button (PUT /admin/config)

TAB 2: GET/PUT /admin/config/features
  Toggle switches (one per feature, nice iOS-style):
    AI Auto-Approval
    Voice Chat
    Barcode Scanning
    WhatsApp Notifications
    Email Notifications
    Proactive Refill Reminders
    Drug Interaction Check
    OCR Prescription Analysis
    Auto Restock
  Each toggle: onChange → PUT /admin/config/features {feature, enabled}
  Show last changed time below each

CREATE src/pages/admin/ObservabilityPage.jsx:
Header: "AI Agent Observability" + Langfuse attribution

Stats row:
  Total traces (today)
  Auto-approval rate %
  Avg pipeline duration
  Override count

TRACES TABLE:
GET /observability/traces with filters:
  Agent name, date range, decision outcome, search by trace/order/user ID

Columns: Trace ID | Session | Agents Count | Decision badge | Duration | Date | View button

TRACE DETAIL PANEL (slide-in right, 500px wide):
GET /observability/traces/:id

Shows:
  Trace ID, user, timestamp, total duration
  Agent pipeline steps:
    For each span:
      Agent name (colored badge)
      Duration (ms)
      Collapsible input/output JSON (syntax highlighted code block)
      Decision/result badge
  Overall decision with explanation
  "Why did AI make this decision?" expandable section (key for judges!)
  If pharmacistOverride=true: show override details + pharmacist notes

CREATE src/pages/admin/HealthPage.jsx:
GET /health + GET /health/agents + GET /health/integrations
Auto-refresh every 30s (show countdown)

Overall status banner: green "All Systems Operational" / yellow "Degraded" / red "Down"

Agents grid (3 cols):
  Each agent: name + green/red dot + "Last run X ago"

Integrations grid:
  MongoDB | Claude API | Razorpay | ElevenLabs | N8N | Google Vision | Langfuse
  Each: colored dot + status text + latency (if available)

---

# PROMPT 14: ADMIN NOTIFICATIONS + BARCODE + INTERACTION

CREATE src/pages/admin/AdminNotificationsPage.jsx:
Tabs: Inbox | Test Notifications | Settings

TAB 1: GET /notifications (admin view)
Same as user notifications but with user filter
Bulk select + delete

TAB 2: Test forms
  Email test: to + subject + message → POST /notifications/test/email
  WhatsApp test: phone + message → POST /notifications/test/whatsapp
  Show live delivery status after send

TAB 3: Global notification settings

CREATE src/pages/admin/AdminOrdersPage.jsx:
GET /admin/analytics/orders (all system orders)
Advanced table with:
  Columns: Order ID | Customer | Status | Safety Decision | Total | Pharmacist | Date | Actions
  Row click: opens full order detail modal
  Export CSV

CREATE src/components/shared/BarcodeScanner.jsx:
Tabs: Upload Image | Enter Code

Upload: FileUpload component → POST to chat/message with instruction to scan barcode
Enter Code: text input → same API
Result: full medicine card (type icon, name, price, stock, buttons)

CREATE src/components/shared/DrugInteractionChecker.jsx:
Medicine search autocomplete (GET /medicines/search)
Selected medicines chips list
"Check" button → POST /medicines/check-interactions
Result display by severity (green/yellow/red)

CREATE src/utils/formatters.js:
export const formatCurrency = (n) => `₹${Number(n).toLocaleString('en-IN', {minimumFractionDigits:2})}`;
export const formatDate = (d) => new Date(d).toLocaleDateString('en-IN', {day:'2-digit',month:'short',year:'numeric'});
export const formatRelativeTime = (d) => { /* use Intl.RelativeTimeFormat */ };
export const getMedicineIcon = (form) => { /* returns {Icon, bgColor, iconColor} */ };
export const getStatusBadge = (status) => { /* returns {label, variant} */ };

CREATE src/utils/validators.js:
Zod schemas for: loginSchema, signupSchema, profileSchema, medicineSchema, stockSchema, prescriptionSchema

CREATE src/services/ files:
auth.service.js, medicine.service.js, order.service.js, prescription.service.js,
payment.service.js, refill.service.js, feedback.service.js, notification.service.js,
pharmacist.service.js, admin.service.js, chat.service.js, observability.service.js
Each file: named functions using the axios instance, matching all API endpoints documented.

---

# PROMPT 15: REACT QUERY HOOKS + STATE MANAGEMENT

CREATE src/hooks/queries/useMedicines.js:
export const useMedicines = (filters) => useQuery(['medicines', filters], () => medicineService.getAll(filters));
export const useMedicine = (id) => useQuery(['medicine', id], () => medicineService.getById(id), { enabled: !!id });
export const useMedicineAlternatives = (id) => useQuery(['medicine-alternatives', id], ...);
export const useCheckInteractions = () => useMutation(medicineService.checkInteractions);
export const useExtractMedicines = () => useMutation(medicineService.extract);

CREATE src/hooks/queries/useOrders.js:
export const useOrders = (filters) => useQuery(['orders', filters], ...);
export const useOrder = (id) => useQuery(['order', id], ...);
export const useOrderStatus = (id) => useQuery(['order-status', id], ..., { refetchInterval: 10000 }); // poll when order is active
export const useCreateOrder = () => useMutation(orderService.create, { onSuccess: () => queryClient.invalidateQueries('orders') });
export const useReorder = () => useMutation(orderService.reorder, { onSuccess: ... });
export const useCancelOrder = () => useMutation(orderService.cancel, { onSuccess: ... });

CREATE src/hooks/queries/usePrescriptions.js, useRefills.js, useFeedback.js, useNotifications.js, usePharmacist.js, useAdmin.js, useChat.js, useObservability.js:
Follow same pattern for all entities.

CACHE INVALIDATION after mutations:
  After order created → invalidate ['orders', 'notifications']
  After prescription upload → invalidate ['prescriptions']
  After stock update → invalidate ['inventory', 'low-stock', 'medicines']
  After approve/reject → invalidate ['pending-orders', 'orders']
  After refill accepted → invalidate ['refills', 'orders']
  After notification read → invalidate ['notifications']

CREATE src/hooks/useNotificationPolling.js:
useEffect that runs every 30 seconds:
  GET /notifications?unread=true&limit=1
  Update notificationStore.setUnreadCount(response.unreadCount)
Call this hook once in App.jsx when user is logged in.

CREATE src/hooks/useDebounce.js, useLocalStorage.js, useIntersectionObserver.js

---

# PROMPT 16: MOBILE RESPONSIVENESS + ERROR/LOADING STATES

Fix all pages for mobile-first responsiveness.

NAVBAR mobile:
  Only show: logo + hamburger + notification bell + cart icon
  Hamburger → fixed full-screen overlay (z-60) with all nav items
  Search → tap search icon → full-width search bar appears (pushes other items)

TABLES on mobile:
  Replace Table with card-per-row layout at sm breakpoint
  Each card: key-value pairs, actions at bottom

MODALS on mobile:
  Full screen on mobile (rounded-t-2xl, slides up from bottom)

BOTTOM NAVIGATION for mobile (user role):
  Fixed bottom bar with 4 tabs: Home | Medicines | Orders | Chat
  Active tab: #9cf06a icon + label
  Only show on mobile (md:hidden)

SIDEBAR on mobile (pharmacist/admin):
  Hidden by default
  Hamburger in navbar → overlay drawer from left
  Backdrop: dark overlay, click to close

CREATE src/components/ui/ErrorState.jsx:
Props: type (404|500|network|unauthorized), message, onRetry
  404: Search icon, "Page not found"
  500: AlertTriangle icon, "Something went wrong"
  network: Wifi icon, "Check your internet connection"
  unauthorized: Lock icon, "Access denied"
Each: icon (large gray) + title + message + action button

CREATE src/pages/NotFoundPage.jsx: use ErrorState 404 + link to home

CREATE src/components/ui/ErrorBoundary.jsx:
React Error Boundary component wrapping the app

LOADING SKELETONS:
All query-loading states must show skeletons, never blank:
  MedicinesPage: 12 SkeletonCard
  OrdersPage: 5 SkeletonCard
  Any table: 5 SkeletonTableRow
  Profile: form skeleton
  Dashboard: skeleton for charts + stat cards

EMPTY STATES per page:
  Orders: ShoppingBag icon, "No orders yet", "Browse Medicines" button
  Prescriptions: FileText icon, "No prescriptions", "Upload" button
  Refills: CheckCircle icon (green), "All medicines are well-stocked"
  Notifications: Bell icon, "You're all caught up"
  Pending Orders (pharmacist): CheckCircle, "No pending orders. Great job!"
  Low Stock: Package icon (green), "All medicines are well stocked"

TOAST NOTIFICATIONS:
All API success/error use react-hot-toast:
  Success: green left icon, 3 seconds
  Error: red, 5 seconds, show error message from API
  Loading: spinner, auto-dismiss on complete

---

# PROMPT 17: ANIMATIONS + FINAL POLISH

ADD animations using pure CSS + Tailwind:

1. In tailwind.config.js extend animations:
  keyframes: {
    fadeInUp: { from: {opacity:0, transform:'translateY(20px)'}, to: {opacity:1, transform:'translateY(0)'} },
    fadeIn: { from: {opacity:0}, to: {opacity:1} },
    slideInRight: { from: {transform:'translateX(100%)'}, to: {transform:'translateX(0)'} },
    slideInLeft: { from: {transform:'translateX(-100%)'}, to: {transform:'translateX(0)'} },
    scaleIn: { from: {opacity:0, transform:'scale(0.95)'}, to: {opacity:1, transform:'scale(1)'} },
    float: { '0%,100%': {transform:'translateY(0)'}, '50%': {transform:'translateY(-10px)'} },
    pulse_ring: { '0%': {transform:'scale(1)', opacity:1}, '100%': {transform:'scale(1.4)', opacity:0} },
    shimmer: { from: {backgroundPosition:'-200% 0'}, to: {backgroundPosition:'200% 0'} },
    countUp: added via JS, not CSS
  },
  animation: {
    fadeInUp: 'fadeInUp 0.4s ease-out',
    fadeIn: 'fadeIn 0.3s ease-out',
    slideInRight: 'slideInRight 0.3s ease-out',
    scaleIn: 'scaleIn 0.2s ease-out',
    float: 'float 3s ease-in-out infinite',
    pulse_ring: 'pulse_ring 2s ease-out infinite',
    shimmer: 'shimmer 1.5s ease-in-out infinite',
  }

2. Apply animations:
   - Page enter: wrap page content in <div className="animate-fadeIn">
   - Hero cards: className="animate-float" with staggered delay via style={{animationDelay:'Xs'}}
   - Modal open: scaleIn + fadeIn on backdrop
   - Chat messages: slideInLeft (bot) / slideInRight (user) 
   - Skeleton: shimmer background
   - Chatbot button: pulse_ring pseudo-element (done via :after in CSS)
   - Section reveal: use useIntersectionObserver hook, add animate-fadeInUp class

3. Micro-interactions:
   - Buttons: active:scale-[0.98]
   - Cards: hover:-translate-y-1 hover:shadow-md
   - Notification bell: add 'animate-bounce' for 2s on new notification
   - Tabs: smooth underline slide using relative+absolute trick

4. Reduced motion support:
   Add to index.css:
   @media (prefers-reduced-motion: reduce) {
     *, *::before, *::after { animation-duration: 0.01ms !important; transition-duration: 0.01ms !important; }
   }

5. FINAL POLISH:
   - All form labels: float-up on focus (using CSS peer modifier)
   - Inputs: smooth focus ring transition
   - Status badges: subtle pulse if URGENT/HIGH status
   - Number counters in dashboard: animate count-up on mount (requestAnimationFrame loop)
   - Success states: checkmark scale-in animation
   - Error shake: translateX -10px → 10px → 0 (3 times)

---

# PROMPT 18: RAZORPAY + VOICE + REAL-TIME INTEGRATION

FINALIZE RAZORPAY:
In src/utils/razorpay.js:
  export const loadRazorpayScript = () => new Promise(resolve => {
    if (window.Razorpay) return resolve(true);
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.onload = () => resolve(true);
    s.onerror = () => resolve(false);
    document.body.appendChild(s);
  });

  export const openRazorpayCheckout = async ({ amount, currency='INR', orderId, user, onSuccess, onFailure }) => {
    const loaded = await loadRazorpayScript();
    if (!loaded) { toast.error('Payment gateway failed to load'); return; }
    const rzp = new window.Razorpay({
      key: import.meta.env.VITE_RAZORPAY_KEY_ID,
      amount, currency,
      name: 'MediSync Pharmacy',
      order_id: orderId,
      prefill: { name: user.name, email: user.email, contact: user.phone },
      theme: { color: '#0c45b3' },
      handler: onSuccess,
      modal: { ondismiss: onFailure },
    });
    rzp.open();
  };

Update PaymentPage.jsx to use this utility.

VOICE CHAT:
In ChatbotWidget.jsx and ChatPage.jsx, wire mic button:
  const startRecording = async () => {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    const recorder = new MediaRecorder(stream);
    const chunks = [];
    recorder.ondataavailable = e => chunks.push(e.data);
    recorder.onstop = async () => {
      const blob = new Blob(chunks, { type:'audio/webm' });
      const formData = new FormData();
      formData.append('audio', blob, 'voice.webm');
      formData.append('sessionId', sessionId);
      const response = await chatService.sendVoice(formData);
      // If response has audioUrl: play it
      if (response.audioUrl) {
        const audio = new Audio(response.audioUrl);
        audio.play();
      }
      // Also add text response to messages
      addMessage({ role:'assistant', content: response.response, type: response.type });
    };
    recorder.start();
    setIsRecording(true);
    // Auto-stop after 30 seconds
    setTimeout(() => { recorder.stop(); stream.getTracks().forEach(t=>t.stop()); setIsRecording(false); }, 30000);
    return recorder;
  };

Show recording indicator when isRecording=true:
  Mic icon turns red with pulse + "Recording..." text + "Stop" button

NOTIFICATIONS POLLING:
In src/hooks/useNotificationPolling.js:
  const { data } = useQuery(['notification-count'], notificationService.getUnreadCount, {
    refetchInterval: 30000,
    enabled: isLoggedIn,
  });
  useEffect(() => { if (data) setUnreadCount(data.count); }, [data]);

Call this in App.jsx.

ORDER STATUS POLLING:
In OrderDetailPage.jsx, when status is 'preparing' or 'dispatched':
  useOrderStatus(id) with refetchInterval: 10000 (every 10s)
  Stop polling when status becomes 'delivered' or 'cancelled'

---

# PROMPT 19: PWA + PERFORMANCE

SETUP PWA:
npm install vite-plugin-pwa

Update vite.config.js:
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'MediSync Pharmacy',
        short_name: 'MediSync',
        description: 'AI-powered pharmacy management',
        theme_color: '#0c45b3',
        background_color: '#fdfdfd',
        display: 'standalone',
        start_url: '/',
        icons: [
          { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,ico,png,svg}'],
        runtimeCaching: [
          { urlPattern: /^http:\/\/localhost:5000\/api\/v1\/medicines/, handler: 'StaleWhileRevalidate', options: { cacheName: 'medicines-cache' } },
          { urlPattern: /^http:\/\/localhost:5000\/api\/v1\//, handler: 'NetworkFirst', options: { cacheName: 'api-cache', networkTimeoutSeconds: 5 } },
        ]
      }
    })
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          vendor: ['react', 'react-dom', 'react-router-dom'],
          charts: ['recharts'],
          query: ['@tanstack/react-query'],
        }
      }
    }
  }
});

Create public/manifest.json (basic PWA manifest)
Create placeholder icons: public/icon-192.png and public/icon-512.png (use a simple pill icon as placeholder)

LAZY LOADING all pages (update App.jsx):
const HomePage = lazy(() => import('./pages/HomePage'));
const MedicinesPage = lazy(() => import('./pages/user/MedicinesPage'));
// ... all pages

Wrap <Routes> in <Suspense fallback={<FullPageSpinner />}>

CREATE src/components/ui/FullPageSpinner.jsx:
Centered on screen: logo + spinner beneath it
Used for initial page loads

CREATE src/pages/OfflinePage.jsx:
WifiOff icon (large gray)
"You're Offline"
"Check your internet connection and try again"
"Retry" button → window.location.reload()

ADD service worker offline detection:
  In App.jsx: window.addEventListener('offline', () => navigate('/offline'))

CREATE .env.example for documentation:
VITE_API_BASE_URL=http://localhost:5000/api/v1
VITE_UPLOADS_URL=http://localhost:5000/uploads
VITE_RAZORPAY_KEY_ID=rzp_test_xxx
VITE_APP_NAME=MediSync Pharmacy

---

# PROMPT 20: FINAL INTEGRATION + TESTING + DEPLOY

FINAL WIRING CHECKLIST — verify each item works:

1. API CONNECTIONS — test in browser console:
   For each service file, ensure:
   - Auth header is being sent ✓
   - Token refresh on 401 works ✓
   - Error messages display in toast ✓

2. AUTH FLOW:
   - Login → stores token → redirects by role ✓
   - Refresh token silent refresh ✓
   - Logout clears all storage ✓
   - Protected routes redirect to login ✓
   - Wrong role redirects to correct dashboard ✓

3. CHATBOT END-TO-END:
   - Opens on every page ✓
   - Creates session on first open ✓
   - Sends text → gets response ✓
   - Medicine extraction card shows ✓
   - Safety result shows ✓  
   - Prescription upload inline works ✓
   - Order summary → payment button works ✓
   - Voice record → send → play audio ✓
   - TraceId shows on messages ✓

4. PAYMENT FLOW:
   - Razorpay script loads ✓
   - Checkout opens with correct amount ✓
   - POST /payments/verify on success ✓
   - Success page shows with download invoice ✓
   - Invoice downloads as PDF ✓

5. MOBILE TESTS:
   - Navbar hamburger ✓
   - Mobile bottom nav ✓
   - Modals full-screen on mobile ✓
   - Filters bottom sheet ✓
   - Tables show card view ✓
   - Chat widget full screen option ✓

6. ROLES:
   Test all 3 roles by logging in with:
   - user@test.com (user role) → sees user pages only
   - pharmacist@test.com (pharmacist role) → sees pharmacist dashboard
   - admin@test.com (admin role) → sees admin dashboard

7. ACCESSIBILITY CHECK:
   - All inputs have labels ✓
   - Buttons have accessible text ✓
   - Modals trap focus ✓
   - Keyboard navigation works ✓

8. VERCEL DEPLOYMENT:
   Create vercel.json:
   { "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }] }
   
   npm run build → verify no errors
   Deploy dist/ to Vercel/Netlify

9. ENVIRONMENT UPDATE:
   Create .env.production:
   VITE_API_BASE_URL=https://your-backend-url.com/api/v1
   VITE_UPLOADS_URL=https://your-backend-url.com/uploads
   VITE_RAZORPAY_KEY_ID=rzp_live_xxx

10. ADD README.md to frontend:
    Include: setup steps, env vars, available scripts, role test accounts, API URL config

---

# COLOR QUICK REFERENCE
# #9cf06a = brand green (CTAs, success, highlights)
# #76da65 = dark green (hover, active states)
# #0c45b3 = brand blue (headers, primary buttons, nav)
# #117cec = light blue (links, focus, accents)
# #fdfdfd = off-white background

# BACKEND URLS
# API: http://localhost:5000/api/v1
# Uploads: http://localhost:5000/uploads

# RUN ORDER
# 1→20 in sequence. After prompt 1: npm install first.
# Start backend (port 5000) before testing any API calls.