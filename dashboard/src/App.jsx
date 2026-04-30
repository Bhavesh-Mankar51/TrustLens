import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext.jsx';

import Login          from './pages/Login.jsx';
import Signup         from './pages/Signup.jsx';
import UserDashboard  from './pages/UserDashboard.jsx';
import AnalystDashboard from './pages/AnalystDashboard.jsx';
import AdminDashboard from './pages/AdminDashboard.jsx';

function PublicRoute({ children }) {
  const { user } = useAuth();
  if (!user) return children;
  return <Navigate to={roleHome(user.role)} replace />;
}

function PrivateRoute({ roles, children }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to={roleHome(user.role)} replace />;
  return children;
}

function roleHome(role) {
  if (role === 'admin')   return '/admin';
  if (role === 'analyst') return '/analyst';
  return '/';
}

export default function App() {
  const { user } = useAuth();

  return (
    <Routes>
      <Route path="/login"  element={<PublicRoute><Login /></PublicRoute>} />
      <Route path="/signup" element={<PublicRoute><Signup /></PublicRoute>} />

      <Route
        path="/"
        element={
          <PrivateRoute roles={['user']}>
            <UserDashboard />
          </PrivateRoute>
        }
      />

      <Route
        path="/analyst"
        element={
          <PrivateRoute roles={['analyst', 'admin']}>
            <AnalystDashboard />
          </PrivateRoute>
        }
      />

      <Route
        path="/admin"
        element={
          <PrivateRoute roles={['admin']}>
            <AdminDashboard />
          </PrivateRoute>
        }
      />

      <Route
        path="*"
        element={<Navigate to={user ? roleHome(user.role) : '/login'} replace />}
      />
    </Routes>
  );
}
