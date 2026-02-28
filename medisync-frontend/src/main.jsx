import { StrictMode, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'react-hot-toast';
import { I18nextProvider } from 'react-i18next';

import './index.css';
import i18n from './i18n'; // Initialize i18next — synchronous, all locales bundled
import App from './App.jsx';
import { queryClient } from './lib/queryClient';
import useAuthStore from './stores/authStore';
import { ErrorBoundary } from './components/ui';

function AppBootstrap() {
  const initializeAuth = useAuthStore((state) => state.initialize);
  const setAuth = useAuthStore((state) => state.setAuth);

  useEffect(() => {
    // Check for avatar auto-login token in URL (?at=<jwt>)
    // This allows the AI Avatar frontend (port 5174) to bridge auth into this app.
    const params = new URLSearchParams(window.location.search);
    const avatarToken = params.get('at');

    if (avatarToken) {
      try {
        // Decode the JWT payload (no verify needed — backend already validated on issue)
        const payloadB64 = avatarToken.split('.')[1];
        const payload = JSON.parse(atob(payloadB64));
        const userData = { _id: payload.id, role: payload.role };
        const refreshToken = params.get('rt') || null;
        setAuth(userData, avatarToken, payload.role, refreshToken);
      } catch {
        // Malformed token — fall through to normal init
        initializeAuth();
      }
      // Remove the token from URL so it doesn't leak in history/copy-paste
      const cleanUrl = window.location.pathname + (window.location.hash || '');
      window.history.replaceState(null, '', cleanUrl);
    } else {
      initializeAuth();
    }
  }, [initializeAuth, setAuth]);

  return (
    <BrowserRouter>
      <ErrorBoundary>
        <App />
        <Toaster 
          position="top-right"
          toastOptions={{
            duration: 4000,
            style: {
              background: '#363636',
              color: '#fff',
              padding: '16px',
              borderRadius: '8px',
            },
            success: {
              duration: 3000,
              iconTheme: {
                primary: '#10B981',
                secondary: '#fff',
              },
            },
            error: {
              duration: 4000,
              iconTheme: {
                primary: '#EF4444',
                secondary: '#fff',
              },
            },
            // Add close button to all toasts
            className: 'toast-with-close',
          }}
        />
      </ErrorBoundary>
    </BrowserRouter>
  );
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <I18nextProvider i18n={i18n}>
      <QueryClientProvider client={queryClient}>
        <AppBootstrap />
      </QueryClientProvider>
    </I18nextProvider>
  </StrictMode>,
);
