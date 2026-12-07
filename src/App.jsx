import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import AppLayout from './components/layout/AppLayout';
import { RequireAuth, GuestOnly, RequirePermission, FullScreenLoader } from './components/layout/RouteGuards';
import { LoginPage, RegisterPage, ForgotPasswordPage, ResetPasswordPage } from './pages/auth/AuthPages';
import NotFound from './pages/NotFound';

const Dashboard = lazy(() => import('./pages/Dashboard'));
const Products = lazy(() => import('./pages/Products'));
const Inventory = lazy(() => import('./pages/Inventory'));
const POS = lazy(() => import('./pages/POS'));
const Sales = lazy(() => import('./pages/Sales'));
const Orders = lazy(() => import('./pages/Orders'));
const Customers = lazy(() => import('./pages/Customers'));
const Suppliers = lazy(() => import('./pages/Suppliers'));
const Purchases = lazy(() => import('./pages/Purchases'));
const Payments = lazy(() => import('./pages/Payments'));
const Expenses = lazy(() => import('./pages/Expenses'));
const Reports = lazy(() => import('./pages/Reports'));
const Users = lazy(() => import('./pages/Users'));
const Notifications = lazy(() => import('./pages/Notifications'));
const Settings = lazy(() => import('./pages/Settings'));

const guard = (perm, el) => <RequirePermission perm={perm}>{el}</RequirePermission>;

export default function App() {
  return (
    <Suspense fallback={<FullScreenLoader />}>
      <Routes>
        <Route path="/login" element={<GuestOnly><LoginPage /></GuestOnly>} />
        <Route path="/register" element={<GuestOnly><RegisterPage /></GuestOnly>} />
        <Route path="/forgot-password" element={<GuestOnly><ForgotPasswordPage /></GuestOnly>} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route element={<RequireAuth><AppLayout /></RequireAuth>}>
          <Route index element={guard('dashboard:read', <Dashboard />)} />
          <Route path="products" element={guard('medicines:read', <Products />)} />
          <Route path="inventory" element={guard('inventory:read', <Inventory />)} />
          <Route path="pos" element={guard('sales:create', <POS />)} />
          <Route path="sales" element={guard('sales:read', <Sales />)} />
          <Route path="orders" element={guard('orders:read', <Orders />)} />
          <Route path="customers" element={guard('customers:read', <Customers />)} />
          <Route path="suppliers" element={guard('suppliers:read', <Suppliers />)} />
          <Route path="purchases" element={guard('purchases:read', <Purchases />)} />
          <Route path="payments" element={guard('payments:read', <Payments />)} />
          <Route path="expenses" element={guard('expenses:read', <Expenses />)} />
          <Route path="reports" element={guard('reports:read', <Reports />)} />
          <Route path="users" element={guard('users:read', <Users />)} />
          <Route path="notifications" element={<Notifications />} />
          <Route path="settings" element={<Settings />} />
          <Route path="home" element={<Navigate to="/" replace />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
