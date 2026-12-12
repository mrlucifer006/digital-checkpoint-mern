import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';

// Redirects to the login page when there is no token.
// The server still verifies the token on every request; this is only for UX.
export default function ProtectedRoute({ children }) {
  const { isAuthenticated } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/officer/login" replace state={{ from: location.pathname }} />;
  }
  return children;
}
