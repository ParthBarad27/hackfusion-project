import { Navigate } from 'react-router-dom';
import useAuthStore from '../../stores/authStore';

export function RoleRedirect() {
  const { role } = useAuthStore();

  if (role === 'pharmacist') {
    return <Navigate to="/pharmacist" replace />;
  }

  if (role === 'admin') {
    return <Navigate to="/admin" replace />;
  }

  return <Navigate to="/orders" replace />;
}

