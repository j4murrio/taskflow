import type { ReactNode } from 'react';
import { useEffect } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import axios from 'axios';
import { AuthLayout, Layout } from './components/layout/Layout';
import { Roles } from './constants';
import { useAuth } from './hooks/useAuth';
import { useSocket } from './hooks/useSocket';
import { useAuthStore } from './store/authStore';
import { useModulesStore } from './store/modulesStore';
import { adminApi } from './api';

import AdminPage from './pages/AdminPage';
import AuditReportPage from './pages/AuditReportPage';
import BoardDetailPage from './pages/BoardDetailPage';
import BoardsPage from './pages/BoardsPage';
import CompaniesPage from './pages/CompaniesPage';
import CompanyDetailPage from './pages/CompanyDetailPage';
import DashboardPage from './pages/DashboardPage';
import LoginPage from './pages/LoginPage';
import MachineDetailPage from './pages/MachineDetailPage';
import MachinesPage from './pages/MachinesPage';
import ApplicationDetailPage from './pages/ApplicationDetailPage';
import ApplicationsPage from './pages/ApplicationsPage';
import DocumentsPage from './pages/DocumentsPage';
import MyTasksPage from './pages/MyTasksPage';
import NotificationsPage from './pages/NotificationsPage';
import ProfilePage from './pages/ProfilePage';
import RegisterPage from './pages/RegisterPage';
import TimeTrackingPage from './pages/TimeTrackingPage';

function ProtectedRoute({ children, roles }: { children: ReactNode; roles?: string[] }) {
  const { user, isAuthenticated } = useAuth();
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user?.role ?? '')) return <Navigate to="/boards" replace />;
  return <>{children}</>;
}

function ModuleRoute({ children, module }: { children: ReactNode; module: string }) {
  const { user } = useAuth();
  const isModuleEnabled = useModulesStore((s) => s.isModuleEnabled);
  // Admins always have access
  if (user?.role === Roles.ADMIN) return <>{children}</>;
  if (!isModuleEnabled(module)) return <Navigate to="/boards" replace />;
  return <>{children}</>;
}

export default function App() {
  const { isAuthenticated, accessToken, initialized } = useAuthStore();
  const setAuth = useAuthStore((s) => s.setAuth);
  const logout = useAuthStore((s) => s.logout);
  const setInitialized = useAuthStore((s) => s.setInitialized);
  const setModules = useModulesStore((s) => s.setModules);

  // On mount: if we think we're authenticated but have no token, try to refresh
  useEffect(() => {
    if (initialized) return;

    if (isAuthenticated && !accessToken) {
      axios
        .post(`${import.meta.env.VITE_API_URL || '/api'}/auth/refresh`, {}, { withCredentials: true })
        .then(({ data }) => {
          setAuth(data.user || useAuthStore.getState().user, data.accessToken);
        })
        .catch(() => {
          logout();
        });
    } else {
      setInitialized();
    }
  }, []);

  // Load modules config when authenticated
  useEffect(() => {
    if (isAuthenticated && accessToken) {
      adminApi.getModules().then(({ data }) => setModules(data)).catch(() => {});
    }
  }, [isAuthenticated, accessToken]);

  // Initialize socket connection
  useSocket();

  return (
    <Routes>
      {/* Auth routes */}
      <Route element={<AuthLayout />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
      </Route>

      {/* Protected routes */}
      <Route element={<Layout />}>
        <Route
          path="/"
          element={
            <ProtectedRoute roles={[Roles.ADMIN]}>
              <ModuleRoute module="dashboard"><DashboardPage /></ModuleRoute>
            </ProtectedRoute>
          }
        />
        <Route path="/boards" element={<ModuleRoute module="boards"><BoardsPage /></ModuleRoute>} />
        <Route path="/boards/:id" element={<ModuleRoute module="boards"><BoardDetailPage /></ModuleRoute>} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/notifications" element={<ModuleRoute module="notifications"><NotificationsPage /></ModuleRoute>} />
        <Route path="/my-tasks" element={<ModuleRoute module="my_tasks"><MyTasksPage /></ModuleRoute>} />
        <Route
          path="/applications"
          element={
            <ProtectedRoute roles={[Roles.ADMIN, Roles.MODULE_RESPONSIBLE]}>
              <ModuleRoute module="applications"><ApplicationsPage /></ModuleRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="/applications/:id"
          element={
            <ProtectedRoute roles={[Roles.ADMIN, Roles.MODULE_RESPONSIBLE]}>
              <ModuleRoute module="applications"><ApplicationDetailPage /></ModuleRoute>
            </ProtectedRoute>
          }
        />
        <Route path="/machines" element={<ModuleRoute module="machines"><MachinesPage /></ModuleRoute>} />
        <Route path="/machines/:id" element={<ModuleRoute module="machines"><MachineDetailPage /></ModuleRoute>} />
        <Route path="/documents" element={<ModuleRoute module="documents"><DocumentsPage /></ModuleRoute>} />
        <Route
          path="/companies"
          element={
            <ProtectedRoute roles={[Roles.ADMIN]}>
              <ModuleRoute module="companies"><CompaniesPage /></ModuleRoute>
            </ProtectedRoute>
          }
        />
        <Route
          path="/companies/:id"
          element={
            <ProtectedRoute roles={[Roles.ADMIN]}>
              <ModuleRoute module="companies"><CompanyDetailPage /></ModuleRoute>
            </ProtectedRoute>
          }
        />
        <Route path="/audits" element={<ModuleRoute module="audits"><AuditReportPage /></ModuleRoute>} />
        <Route path="/time-tracking" element={<ModuleRoute module="time_tracking"><TimeTrackingPage /></ModuleRoute>} />
        <Route
          path="/admin"
          element={
            <ProtectedRoute roles={[Roles.ADMIN]}>
              <AdminPage />
            </ProtectedRoute>
          }
        />
      </Route>

      {/* Catch-all */}
      <Route path="*" element={<Navigate to="/boards" replace />} />
    </Routes>
  );
}
