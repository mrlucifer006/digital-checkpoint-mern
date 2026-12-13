import { createContext, useContext } from 'react';

// Kept apart from AuthProvider so AuthContext.jsx exports only a component (Fast Refresh).
export const AuthContext = createContext(null);

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
