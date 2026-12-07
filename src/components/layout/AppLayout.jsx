import { useEffect, useRef, useState, useCallback } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutGrid, Package, ShoppingCart, Receipt, Users, CreditCard, Settings, LogOut, Bell, Menu, X, ChevronsLeft, ChevronsRight,
  Boxes, Truck, ClipboardList, Wallet, BarChart3, UserCog, ScanLine, ChevronDown, Search, AlertTriangle, ShieldAlert, CheckCheck, UserRound,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useSettings } from '../../context/SettingsContext';
import { Avatar } from '../ui/Display';
import api from '../../api/client';
import useFetch from '../../hooks/useFetch';
import { cx, timeAgo } from '../../utils/format';

const NAV = [
  { to: '/', label: 'Overview', icon: LayoutGrid, perm: 'dashboard:read', end: true },
  { to: '/products', label: 'Products', icon: Package, perm: 'medicines:read' },
  { to: '/inventory', label: 'Inventory', icon: Boxes, perm: 'inventory:read' },
  { to: '/pos', label: 'POS', icon: ScanLine, perm: 'sales:create' },
  { to: '/sales', label: 'Sales', icon: Receipt, perm: 'sales:read' },
  { to: '/orders', label: 'Orders', icon: ShoppingCart, perm: 'orders:read' },
  { to: '/customers', label: 'Customers', icon: Users, perm: 'customers:read' },
  { to: '/suppliers', label: 'Suppliers', icon: Truck, perm: 'suppliers:read' },
  { to: '/purchases', label: 'Purchases', icon: ClipboardList, perm: 'purchases:read' },
  { to: '/payments', label: 'Payments', icon: CreditCard, perm: 'payments:read' },
  { to: '/expenses', label: 'Expenses', icon: Wallet, perm: 'expenses:read' },
  { to: '/reports', label: 'Reports', icon: BarChart3, perm: 'reports:read' },
  { to: '/users', label: 'Users & Roles', icon: UserCog, perm: 'users:read' },
];

const TITLES = {
  '/': ['Overview', "Let's check your pharmacy today"], '/products': ['Product List', "Let's check your pharmacy today"],
  '/inventory': ['Inventory', 'Batches, stock movements and alerts'], '/pos': ['Point of Sale', 'Ring up a sale'],
  '/sales': ['Sales', 'Every invoice, in one place'], '/orders': ['Orders', 'Track pending and completed orders'],
  '/customers': ['Customers', 'People you serve'], '/suppliers': ['Suppliers', 'Who you buy from'],
  '/purchases': ['Purchases', 'Purchase orders and receiving'], '/payments': ['Payments', 'Money in and out'],
  '/expenses': ['Expenses', 'Running costs'], '/reports': ['Reports', 'Analytics and exports'],
  '/users': ['Users & Roles', 'Staff, permissions and audit log'], '/notifications': ['Notifications', 'Alerts and activity'],
  '/settings': ['Settings', 'Pharmacy and account preferences'],
};

function Logo({ collapsed, name }) {
  return (
    <div className="flex items-center gap-3 overflow-hidden">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-lime">
        <svg viewBox="0 0 32 32" className="h-6 w-6" aria-hidden="true"><path d="M9 5h8a7 7 0 0 1 0 14h-3v8H9z" fill="#003F3B" /><circle cx="17" cy="12" r="2.6" fill="#D8F36A" /></svg>
      </span>
      {!collapsed && <span className="truncate text-xl font-semibold text-white">{name}</span>}
    </div>
  );
}

function SidebarBody({ collapsed, onNavigate, onToggle, showToggle }) {
  const { can, logout } = useAuth();
  const { settings } = useSettings();
  const { data: alerts } = useFetch('/inventory/alerts', null, { enabled: can('inventory:read') });
  const items = NAV.filter((n) => can(n.perm));
  const expiring = alerts ? alerts.expiring.length + alerts.expired.length : 0;
  const link = ({ isActive }) => cx(
    'group flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition',
    isActive ? 'bg-lime text-teal-900 shadow' : 'text-teal-100/80 hover:bg-white/10 hover:text-white', collapsed && 'justify-center px-0'
  );
  return (
    <div className="flex h-full flex-col">
      <div className={cx('flex items-center px-5 pb-4 pt-5', collapsed ? 'justify-center px-2' : 'justify-between')}>
        <Logo collapsed={collapsed} name={settings.pharmacyName.split(' ')[0]} />
        {showToggle && !collapsed && <button onClick={onToggle} className="rounded-lg p-1.5 text-teal-100/70 hover:bg-white/10 hover:text-white" aria-label="Collapse sidebar"><ChevronsLeft className="h-5 w-5" /></button>}
      </div>
      {showToggle && collapsed && <button onClick={onToggle} className="mx-auto mb-2 rounded-lg p-1.5 text-teal-100/70 hover:bg-white/10 hover:text-white" aria-label="Expand sidebar"><ChevronsRight className="h-5 w-5" /></button>}

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-2" aria-label="Main">
        {items.map(({ to, label, icon: Icon, end }) => (
          <NavLink key={to} to={to} end={end} className={link} onClick={onNavigate} title={collapsed ? label : undefined}>
            <Icon className="h-[18px] w-[18px] shrink-0" />
            {!collapsed && <span className="truncate">{label}</span>}
          </NavLink>
        ))}
      </nav>

      {!collapsed && expiring > 0 && can('inventory:read') && (
        <NavLink to="/inventory?tab=alerts" onClick={onNavigate} className="mx-3 mb-3 block rounded-2xl bg-white/10 p-4 text-white ring-1 ring-white/10 transition hover:bg-white/15">
          <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-lg bg-lime text-teal-900"><AlertTriangle className="h-5 w-5" /></div>
          <p className="font-medium text-lime">Expiry watch</p>
          <p className="mt-1 text-xs text-teal-100/80">{expiring} batch{expiring === 1 ? '' : 'es'} expired or expiring within {alerts.expiryAlertDays} days.</p>
          <span className="mt-3 block rounded-lg bg-lime-100 py-2 text-center text-xs font-medium text-teal-900">Review stock</span>
        </NavLink>
      )}

      <div className="space-y-1 border-t border-white/10 px-3 py-3">
        <NavLink to="/settings" className={link} onClick={onNavigate} title={collapsed ? 'Settings' : undefined}>
          <Settings className="h-[18px] w-[18px] shrink-0" />{!collapsed && 'Settings'}
        </NavLink>
        <button onClick={logout} className={cx('flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-teal-100/80 transition hover:bg-white/10 hover:text-white', collapsed && 'justify-center px-0')} title={collapsed ? 'Logout' : undefined}>
          <LogOut className="h-[18px] w-[18px] shrink-0" />{!collapsed && 'Logout'}
        </button>
      </div>
    </div>
  );
}

function NotificationBell() {
  const { can } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [count, setCount] = useState(0);
  const [items, setItems] = useState([]);
  const ref = useRef(null);
  const allowed = can('notifications:read');

  const poll = useCallback(async () => {
    if (!allowed) return;
    try { const { data } = await api.get('/notifications/unread-count'); setCount(data.data.unread); } catch { /* ignore transient errors */ }
  }, [allowed]);

  useEffect(() => { poll(); const t = setInterval(poll, 45000); window.addEventListener('pms:notifications', poll); return () => { clearInterval(t); window.removeEventListener('pms:notifications', poll); }; }, [poll]);
  useEffect(() => {
    const close = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const toggle = async () => {
    const next = !open;
    setOpen(next);
    if (next) {
      try { const { data } = await api.get('/notifications', { params: { limit: 6 } }); setItems(data.data); setCount(data.meta.unread); } catch { /* ignore */ }
    }
  };
  const read = async (n) => {
    if (!n.isRead) { try { await api.patch(`/notifications/${n._id}/read`); } catch { /* ignore */ } }
    setOpen(false); poll();
    if (n.link) navigate(n.link);
  };
  const readAll = async () => { await api.post('/notifications/read-all'); setItems((l) => l.map((n) => ({ ...n, isRead: true }))); setCount(0); };

  if (!allowed) return null;
  const sev = { danger: 'bg-bad-soft text-bad', warning: 'bg-warn-soft text-warn', success: 'bg-ok-soft text-ok', info: 'bg-teal-50 text-teal-800' };
  return (
    <div ref={ref} className="relative">
      <button onClick={toggle} className="relative flex h-11 w-11 items-center justify-center rounded-full border border-ink-200 bg-white transition hover:bg-teal-50" aria-label={`Notifications${count ? `, ${count} unread` : ''}`} aria-expanded={open}>
        <Bell className="h-[18px] w-[18px]" />
        {count > 0 && <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-bad px-1 text-[10px] font-semibold text-white">{count > 99 ? '99+' : count}</span>}
      </button>
      {open && (
        <div className="fixed inset-x-3 top-[76px] z-40 animate-pop overflow-hidden rounded-2xl bg-white shadow-lift ring-1 ring-ink-200 sm:absolute sm:inset-x-auto sm:right-0 sm:top-14 sm:w-[380px]">
          <div className="flex items-center justify-between border-b border-ink-100 px-4 py-3">
            <p className="font-semibold">Notifications</p>
            <button onClick={readAll} disabled={!count} className="flex items-center gap-1 text-xs font-medium text-teal-800 disabled:opacity-40"><CheckCheck className="h-4 w-4" />Mark all read</button>
          </div>
          <ul className="max-h-[60vh] divide-y divide-ink-100 overflow-y-auto">
            {items.length === 0 && <li className="px-4 py-10 text-center text-sm text-ink-500">You're all caught up.</li>}
            {items.map((n) => (
              <li key={n._id}>
                <button onClick={() => read(n)} className={cx('flex w-full gap-3 px-4 py-3 text-left transition hover:bg-teal-50/60', !n.isRead && 'bg-lime-100/40')}>
                  <span className={cx('mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full', sev[n.severity])}><ShieldAlert className="h-4 w-4" /></span>
                  <span className="min-w-0">
                    <span className="flex items-center gap-2 text-sm font-medium">{n.title}{!n.isRead && <span className="h-2 w-2 rounded-full bg-teal-700" />}</span>
                    <span className="line-clamp-2 text-xs text-ink-500">{n.message}</span>
                    <span className="text-[11px] text-ink-400">{timeAgo(n.createdAt)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <button onClick={() => { setOpen(false); navigate('/notifications'); }} className="w-full border-t border-ink-100 py-3 text-sm font-medium text-teal-800 hover:bg-teal-50">View all notifications</button>
        </div>
      )}
    </div>
  );
}

function UserMenu() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    const close = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);
  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen((o) => !o)} className="flex h-11 items-center gap-2.5 rounded-full border border-ink-200 bg-white py-1 pl-1 pr-3 transition hover:bg-teal-50" aria-expanded={open} aria-label="Account menu">
        <Avatar name={user.name} src={user.avatar} size={34} />
        <span className="hidden text-left leading-tight md:block">
          <span className="block max-w-[130px] truncate text-sm font-medium">{user.name}</span>
          <span className="block max-w-[130px] truncate text-[11px] text-ink-400">{user.role?.name}</span>
        </span>
        <ChevronDown className="h-4 w-4 text-ink-500" />
      </button>
      {open && (
        <div className="absolute right-0 top-14 z-40 w-60 animate-pop rounded-2xl bg-white p-2 shadow-lift ring-1 ring-ink-200">
          <div className="px-3 py-2"><p className="truncate font-medium">{user.name}</p><p className="truncate text-xs text-ink-500">{user.email}</p></div>
          <button onClick={() => { setOpen(false); navigate('/settings?tab=profile'); }} className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm hover:bg-teal-50"><UserRound className="h-4 w-4" />My profile</button>
          <button onClick={() => { setOpen(false); navigate('/settings'); }} className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm hover:bg-teal-50"><Settings className="h-4 w-4" />Settings</button>
          <button onClick={logout} className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm text-bad hover:bg-bad-soft"><LogOut className="h-4 w-4" />Log out</button>
        </div>
      )}
    </div>
  );
}

export default function AppLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const { can } = useAuth();
  const [collapsed, setCollapsed] = useState(() => { try { return localStorage.getItem('pms_sidebar') === '1'; } catch { return false; } });
  const [drawer, setDrawer] = useState(false);
  const [q, setQ] = useState('');

  useEffect(() => { setDrawer(false); window.scrollTo({ top: 0 }); }, [location.pathname]);
  useEffect(() => {
    document.body.style.overflow = drawer ? 'hidden' : '';
    return () => { document.body.style.overflow = ''; };
  }, [drawer]);

  const toggle = () => setCollapsed((c) => { try { localStorage.setItem('pms_sidebar', c ? '0' : '1'); } catch { /* ignore */ } return !c; });
  const base = '/' + location.pathname.split('/')[1];
  const [title, subtitle] = TITLES[base] || TITLES['/'];

  const search = (e) => {
    e.preventDefault();
    if (can('medicines:read')) navigate(`/products${q.trim() ? `?search=${encodeURIComponent(q.trim())}` : ''}`);
  };

  return (
    <div className="min-h-dvh">
      {/* desktop sidebar */}
      <aside className={cx('fixed inset-y-3 left-3 z-30 hidden rounded-3xl bg-gradient-to-b from-teal-900 to-teal-950 shadow-lift transition-[width] duration-300 lg:block', collapsed ? 'w-[84px]' : 'w-[248px]')}>
        <SidebarBody collapsed={collapsed} onToggle={toggle} showToggle />
      </aside>

      {/* mobile drawer */}
      {drawer && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 animate-pop bg-teal-950/50" onClick={() => setDrawer(false)} />
          <aside className="absolute inset-y-0 left-0 w-[280px] max-w-[85vw] animate-slide-in bg-gradient-to-b from-teal-900 to-teal-950 shadow-lift">
            <button onClick={() => setDrawer(false)} className="absolute right-3 top-4 rounded-lg p-2 text-teal-100 hover:bg-white/10" aria-label="Close menu"><X className="h-5 w-5" /></button>
            <SidebarBody collapsed={false} onNavigate={() => setDrawer(false)} />
          </aside>
        </div>
      )}

      <div className={cx('transition-[padding] duration-300', collapsed ? 'lg:pl-[108px]' : 'lg:pl-[272px]')}>
        <header className="sticky top-0 z-20 px-3 pt-3 sm:px-5 lg:px-5 lg:pr-5">
          <div className="flex items-center gap-3 rounded-3xl bg-white/90 px-3 py-2.5 shadow-soft backdrop-blur sm:px-5">
            <button onClick={() => setDrawer(true)} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full hover:bg-teal-50 lg:hidden" aria-label="Open menu"><Menu className="h-6 w-6" /></button>
            <div className="min-w-0 flex-1">
              <h1 className="truncate text-base font-semibold sm:text-lg">{title}</h1>
              <p className="hidden truncate text-xs text-ink-500 sm:block">{subtitle}</p>
            </div>
            {can('medicines:read') && (
              <form onSubmit={search} className="relative hidden w-72 md:block">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search medicines…" className="input rounded-full bg-canvas pl-10" aria-label="Search medicines" />
              </form>
            )}
            <NotificationBell />
            <UserMenu />
          </div>
        </header>

        <main className="px-3 pb-10 pt-5 sm:px-5">
          <div key={location.pathname} className="animate-fade-up"><Outlet /></div>
        </main>
      </div>
    </div>
  );
}
