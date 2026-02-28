import { Navigate, useLocation } from 'react-router-dom';
import useAuthStore from '../../stores/authStore';
import { Spinner } from '../ui';

export function ProtectedRoute({ children, role }) {
  const location = useLocation();
  const { isLoggedIn, role: userRole, isInitialized } = useAuthStore();
  
  // If auth is still initializing, show spinner
  if (!isInitialized) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#fdfdfd]">
        <Spinner size="lg" color="blue" />
      </div>
    );
  }
  
  // If user is not authenticated, redirect to login
  if (!isLoggedIn) {
    return (
      <Navigate
        to="/login"
        state={{ from: location }}
        replace
      />
    );
  }

  // If route requires a specific role, check if user has it
  if (role && userRole) {
    // Support both string and array of roles
    const allowedRoles = Array.isArray(role) ? role : [role];
    const hasAccess = allowedRoles.includes(userRole);
    
    // If user doesn't have required role, redirect to appropriate dashboard
    if (!hasAccess) {
      if (userRole === 'admin') {
        return <Navigate to="/admin" replace />;
      }
      if (userRole === 'pharmacist') {
        return <Navigate to="/pharmacist" replace />;
      }
      return <Navigate to="/" replace />;
    }
  }

  return children;
}

