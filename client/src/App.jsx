import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import RegisterPage from './pages/RegisterPage.jsx';
import PassViewPage from './pages/PassViewPage.jsx';
import OfficerLogin from './pages/OfficerLogin.jsx';
import OfficerDashboard from './pages/OfficerDashboard.jsx';

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<RegisterPage />} />
        <Route path="/pass" element={<PassViewPage />} />
        <Route path="/officer/login" element={<OfficerLogin />} />
        <Route
          path="/officer"
          element={
            <ProtectedRoute>
              <OfficerDashboard />
            </ProtectedRoute>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
