import { Suspense, lazy, useEffect } from 'react';
import { Route, Routes } from 'react-router-dom';
import { MainLayout } from './components/layout/MainLayout';
import { DashboardLayout } from './components/layout/DashboardLayout';
import { AnimatedBackground } from './components/layout/AnimatedBackground';
import { ChatbotWidget } from './components/layout/ChatbotWidget';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { Spinner } from './components/ui';

// Redirect component for backend-only routes (port 5000)
function BackendRedirect({ to, label, note }) {
  useEffect(() => { window.location.href = to; }, [to]);
  return (
    <div style={{ fontFamily: 'system-ui', padding: '40px', maxWidth: '600px', margin: '60px auto', textAlign: 'center' }}>
      <div style={{ fontSize: '48px', marginBottom: '16px' }}>🔗</div>
      <h2 style={{ color: '#0c45b3', marginBottom: '8px' }}>{label}</h2>
      <p style={{ color: '#64748b', marginBottom: '16px' }}>Redirecting to backend server…</p>
      {note && <code style={{ background: '#f1f5f9', padding: '12px 16px', borderRadius: '8px', display: 'block', fontSize: '13px', textAlign: 'left', color: '#374151' }}>{note}</code>}
      <p style={{ marginTop: '16px' }}><a href={to} style={{ color: '#0c45b3' }}>Click here if not redirected</a></p>
    </div>
  );
}

const HomePage = lazy(() => import('./pages/HomePage'));
const MedicinesPage = lazy(() => import('./pages/user/MedicinesPage'));
const MedicineDetailPage = lazy(
  () => import('./pages/user/MedicineDetailPage'),
);
const BarcodeScannerPage = lazy(
  () => import('./pages/BarcodeScannerPage'),
);

const LoginPage = lazy(() => import('./pages/auth/LoginPage'));
const SignupPage = lazy(() => import('./pages/auth/SignupPage'));
const ForgotPasswordPage = lazy(
  () => import('./pages/auth/ForgotPasswordPage'),
);
const ResetPasswordPage = lazy(
  () => import('./pages/auth/ResetPasswordPage'),
);
const OTPVerificationPage = lazy(
  () => import('./pages/auth/OTPVerificationPage'),
);

const OrdersPage = lazy(() => import('./pages/user/OrdersPage'));
const CartPage = lazy(() => import('./pages/user/CartPage'));
const CheckoutPage = lazy(() => import('./pages/user/CheckoutPage'));
const OrderDetailPage = lazy(
  () => import('./pages/user/OrderDetailPage'),
);
const ProfilePage = lazy(() => import('./pages/user/ProfilePage'));
const PrescriptionsPage = lazy(
  () => import('./pages/user/PrescriptionsPage'),
);
const PaymentPage = lazy(() => import('./pages/user/PaymentPage'));
const RefillsPage = lazy(() => import('./pages/user/RefillsPage'));
const FeedbackPage = lazy(() => import('./pages/user/FeedbackPage'));
const NotificationsPage = lazy(
  () => import('./pages/user/NotificationsPage'),
);
const ChatPage = lazy(() => import('./pages/user/ChatPage'));
const InvoicePage = lazy(() => import('./pages/user/InvoicePage'));

const PharmacistDashboard = lazy(
  () => import('./pages/pharmacist/PharmacistDashboard'),
);
const PendingOrdersPage = lazy(
  () => import('./pages/pharmacist/PendingOrdersPage'),
);
const PharmacistOrderHistoryPage = lazy(
  () => import('./pages/pharmacist/PharmacistOrderHistoryPage'),
);
const PrescriptionsReviewPage = lazy(
  () => import('./pages/pharmacist/PrescriptionsReviewPage'),
);
const InventoryPage = lazy(
  () => import('./pages/pharmacist/InventoryPage'),
);
const LowStockPage = lazy(
  () => import('./pages/pharmacist/LowStockPage'),
);
const PharmacistNotificationsPage = lazy(
  () => import('./pages/pharmacist/PharmacistNotificationsPage'),
);
const PharmacistChatPage = lazy(
  () => import('./pages/pharmacist/PharmacistChatPage'),
);

const AdminDashboard = lazy(
  () => import('./pages/admin/AdminDashboard'),
);
const UsersPage = lazy(() => import('./pages/admin/UsersPage'));
const PharmacistsPage = lazy(
  () => import('./pages/admin/PharmacistsPage'),
);
const AdminMedicinesPage = lazy(
  () => import('./pages/admin/AdminMedicinesPage'),
);
const AdminOrdersPage = lazy(
  () => import('./pages/admin/AdminOrdersPage'),
);
const AnalyticsPage = lazy(
  () => import('./pages/admin/AnalyticsPage'),
);
const ConfigPage = lazy(() => import('./pages/admin/ConfigPage'));
const AdminNotificationsPage = lazy(
  () => import('./pages/admin/AdminNotificationsPage'),
);
const ObservabilityPage = lazy(
  () => import('./pages/admin/ObservabilityPage'),
);
const HealthPage = lazy(() => import('./pages/admin/HealthPage'));
const DataDashboard = lazy(
  () => import('./pages/admin/DataDashboard'),
);
const LangfuseLangchainPage = lazy(
  () => import('./pages/admin/LangfuseLangchainPage'),
);

const TestingPage = lazy(() => import('./pages/TestingPage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));
const EndpointsPage = lazy(() => import('./pages/EndpointsPage'));
const EndpointsRunbookPage = lazy(() => import('./pages/EndpointsRunbookPage'));
const EndpointsWorkflowsPage = lazy(() => import('./pages/EndpointsWorkflowsPage'));
const EndpointsAgentsPage = lazy(() => import('./pages/EndpointsAgentsPage'));
const EndpointsTerminalHealthPage = lazy(() => import('./pages/EndpointsTerminalHealthPage'));
const EmailSenderPage = lazy(() => import('./pages/EmailSenderPage'));

function App() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#fdfdfd]">
          <Spinner size="lg" color="blue" />
        </div>
      }
    >
      <AnimatedBackground />
      <Routes>
        {/* Home page - redirect to login if not logged in */}
        <Route
          path="/"
          element={(
            <ProtectedRoute>
              <MainLayout>
                <HomePage />
              </MainLayout>
            </ProtectedRoute>
          )}
        />
        <Route
          path="/medicines"
          element={(
            <ProtectedRoute>
              <MainLayout>
                <MedicinesPage />
              </MainLayout>
            </ProtectedRoute>
          )}
        />
        <Route
          path="/medicines/:id"
          element={(
            <ProtectedRoute>
              <MainLayout>
                <MedicineDetailPage />
              </MainLayout>
            </ProtectedRoute>
          )}
        />
        <Route
          path="/barcode-scanner"
          element={(
            <ProtectedRoute>
              <MainLayout>
                <BarcodeScannerPage />
              </MainLayout>
            </ProtectedRoute>
          )}
        />

        {/* Auth */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/verify-otp" element={<OTPVerificationPage />} />

        {/* User routes */}
        <Route
          path="/cart"
          element={(
            <ProtectedRoute role="user">
              <MainLayout>
                <CartPage />
              </MainLayout>
            </ProtectedRoute>
          )}
        />
        <Route
          path="/checkout"
          element={(
            <ProtectedRoute role="user">
              <MainLayout>
                <CheckoutPage />
              </MainLayout>
            </ProtectedRoute>
          )}
        />
        <Route
          path="/orders"
          element={(
            <ProtectedRoute role="user">
              <MainLayout>
                <OrdersPage />
              </MainLayout>
            </ProtectedRoute>
          )}
        />
        <Route
          path="/orders/:id"
          element={(
            <ProtectedRoute role="user">
              <MainLayout>
                <OrderDetailPage />
              </MainLayout>
            </ProtectedRoute>
          )}
        />
        <Route
          path="/profile"
          element={(
            <ProtectedRoute role="user">
              <MainLayout>
                <ProfilePage />
              </MainLayout>
            </ProtectedRoute>
          )}
        />
        <Route
          path="/prescriptions"
          element={(
            <ProtectedRoute role="user">
              <MainLayout>
                <PrescriptionsPage />
              </MainLayout>
            </ProtectedRoute>
          )}
        />
        <Route
          path="/payments/:orderId"
          element={(
            <ProtectedRoute role="user">
              <MainLayout>
                <PaymentPage />
              </MainLayout>
            </ProtectedRoute>
          )}
        />
        <Route
          path="/refills"
          element={(
            <ProtectedRoute role="user">
              <MainLayout>
                <RefillsPage />
              </MainLayout>
            </ProtectedRoute>
          )}
        />
        <Route
          path="/feedback"
          element={(
            <ProtectedRoute role="user">
              <MainLayout>
                <FeedbackPage />
              </MainLayout>
            </ProtectedRoute>
          )}
        />
        <Route
          path="/notifications"
          element={(
            <ProtectedRoute role="user">
              <MainLayout>
                <NotificationsPage />
              </MainLayout>
            </ProtectedRoute>
          )}
        />
        <Route
          path="/chat"
          element={(
            <ProtectedRoute role="user">
              <MainLayout>
                <ChatPage />
              </MainLayout>
            </ProtectedRoute>
          )}
        />
        <Route
          path="/invoice/:orderId"
          element={(
            <ProtectedRoute role="user">
              <InvoicePage />
            </ProtectedRoute>
          )}
        />

        {/* Pharmacist dashboard */}
        <Route
          path="/pharmacist"
          element={(
            <ProtectedRoute role="pharmacist">
              <DashboardLayout>
                <PharmacistDashboard />
              </DashboardLayout>
            </ProtectedRoute>
          )}
        />
        <Route
          path="/pharmacist/orders/pending"
          element={(
            <ProtectedRoute role="pharmacist">
              <DashboardLayout>
                <PendingOrdersPage />
              </DashboardLayout>
            </ProtectedRoute>
          )}
        />
        <Route
          path="/pharmacist/orders/history"
          element={(
            <ProtectedRoute role="pharmacist">
              <DashboardLayout>
                <PharmacistOrderHistoryPage />
              </DashboardLayout>
            </ProtectedRoute>
          )}
        />
        <Route
          path="/pharmacist/prescriptions"
          element={(
            <ProtectedRoute role="pharmacist">
              <DashboardLayout>
                <PrescriptionsReviewPage />
              </DashboardLayout>
            </ProtectedRoute>
          )}
        />
        <Route
          path="/pharmacist/inventory"
          element={(
            <ProtectedRoute role="pharmacist">
              <DashboardLayout>
                <InventoryPage />
              </DashboardLayout>
            </ProtectedRoute>
          )}
        />
        <Route
          path="/pharmacist/inventory/low-stock"
          element={(
            <ProtectedRoute role="pharmacist">
              <DashboardLayout>
                <LowStockPage />
              </DashboardLayout>
            </ProtectedRoute>
          )}
        />
        <Route
          path="/pharmacist/notifications"
          element={(
            <ProtectedRoute role="pharmacist">
              <DashboardLayout>
                <PharmacistNotificationsPage />
              </DashboardLayout>
            </ProtectedRoute>
          )}
        />
        <Route
          path="/pharmacist/chat"
          element={(
            <ProtectedRoute role="pharmacist">
              <DashboardLayout>
                <PharmacistChatPage />
              </DashboardLayout>
            </ProtectedRoute>
          )}
        />

        {/* Admin dashboard */}
        <Route
          path="/admin"
          element={(
            <ProtectedRoute role="admin">
              <DashboardLayout>
                <AdminDashboard />
              </DashboardLayout>
            </ProtectedRoute>
          )}
        />
        <Route
          path="/admin/users"
          element={(
            <ProtectedRoute role="admin">
              <DashboardLayout>
                <UsersPage />
              </DashboardLayout>
            </ProtectedRoute>
          )}
        />
        <Route
          path="/admin/pharmacists"
          element={(
            <ProtectedRoute role="admin">
              <DashboardLayout>
                <PharmacistsPage />
              </DashboardLayout>
            </ProtectedRoute>
          )}
        />
        <Route
          path="/admin/medicines"
          element={(
            <ProtectedRoute role="admin">
              <DashboardLayout>
                <AdminMedicinesPage />
              </DashboardLayout>
            </ProtectedRoute>
          )}
        />
        <Route
          path="/admin/orders"
          element={(
            <ProtectedRoute role="admin">
              <DashboardLayout>
                <AdminOrdersPage />
              </DashboardLayout>
            </ProtectedRoute>
          )}
        />
        <Route
          path="/admin/analytics"
          element={(
            <ProtectedRoute role="admin">
              <DashboardLayout>
                <AnalyticsPage />
              </DashboardLayout>
            </ProtectedRoute>
          )}
        />
        <Route
          path="/admin/config"
          element={(
            <ProtectedRoute role="admin">
              <DashboardLayout>
                <ConfigPage />
              </DashboardLayout>
            </ProtectedRoute>
          )}
        />
        <Route
          path="/admin/notifications"
          element={(
            <ProtectedRoute role="admin">
              <DashboardLayout>
                <AdminNotificationsPage />
              </DashboardLayout>
            </ProtectedRoute>
          )}
        />
        <Route
          path="/admin/observability"
          element={(
            <ProtectedRoute role="admin">
              <DashboardLayout>
                <ObservabilityPage />
              </DashboardLayout>
            </ProtectedRoute>
          )}
        />
        <Route
          path="/admin/health"
          element={(
            <ProtectedRoute role="admin">
              <DashboardLayout>
                <HealthPage />
              </DashboardLayout>
            </ProtectedRoute>
          )}
        />
        <Route
          path="/admin/data"
          element={(
            <ProtectedRoute role="admin">
              <DashboardLayout>
                <DataDashboard />
              </DashboardLayout>
            </ProtectedRoute>
          )}
        />
        <Route path="/langfuse-langchain" element={<LangfuseLangchainPage />} />

        {/* Testing page - n8n webhook testing */}
        <Route
          path="/testing"
          element={(
            <ProtectedRoute role="user">
              <MainLayout>
                <TestingPage />
              </MainLayout>
            </ProtectedRoute>
          )}
        />

        {/* Full Endpoint Reference — runs on 5173 */}
        <Route path="/endpoints" element={<EndpointsPage />} />
        <Route path="/endpoints/runbook" element={<EndpointsRunbookPage />} />
        <Route path="/endpoints/workflows" element={<EndpointsWorkflowsPage />} />
        <Route path="/endpoints/agents" element={<EndpointsAgentsPage />} />
        <Route path="/endpoints/terminal-health" element={<EndpointsTerminalHealthPage />} />

        {/* Email Sender UI */}
        <Route path="/email-send" element={<EmailSenderPage />} />

        {/* 404 */}
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
      <ChatbotWidget />
    </Suspense>
  );
}

export default App;
