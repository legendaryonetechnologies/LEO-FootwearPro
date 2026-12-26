import React, { useMemo, useState, useEffect } from 'react';
import { NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Grid3x3,
  ClipboardCheck,
  ShoppingBag,
  Layers,
  Factory,
  PackageCheck,
  BarChart3,
  Settings,
  Search,
  Bell,
  Sun,
  Moon,
  ChevronLeft,
  ChevronRight,
  Menu,
  X,
  UserCheck,
  CheckCheck,
} from 'lucide-react';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { ToastContainer } from '@/components/ui/ToastContainer';
import { useAppStore } from '@/store/useAppStore';
import { ROLE_DEFINITIONS, ROLE_LIST } from '@/lib/permissions';
import { formatDateTime } from '@/lib/format';

interface NavGroup {
  label: string;
  items: Array<{ label: string; to: string; icon: React.ReactNode }>;
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Overview',
    items: [
      { label: 'Dashboard', to: '/', icon: <LayoutDashboard className="h-4 w-4" /> },
    ],
  },
  {
    label: 'Design & Merchandising',
    items: [
      { label: 'Styles & Matrices', to: '/styles', icon: <Grid3x3 className="h-4 w-4" /> },
      { label: 'Sample Approvals', to: '/samples', icon: <ClipboardCheck className="h-4 w-4" /> },
      { label: 'Buyer Order Matrix', to: '/orders', icon: <ShoppingBag className="h-4 w-4" /> },
    ],
  },
  {
    label: 'Factory Floor',
    items: [
      { label: 'Materials & Lots', to: '/materials', icon: <Layers className="h-4 w-4" /> },
      { label: 'Production & QC', to: '/production', icon: <Factory className="h-4 w-4" /> },
      { label: 'Packing & Shipment', to: '/packing', icon: <PackageCheck className="h-4 w-4" /> },
    ],
  },
  {
    label: 'Management',
    items: [
      { label: 'Reports & Analytics', to: '/reports', icon: <BarChart3 className="h-4 w-4" /> },
      { label: 'Settings', to: '/settings', icon: <Settings className="h-4 w-4" /> },
    ],
  },
];

export const AppShell: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [roleOpen, setRoleOpen] = useState(false);

  const settings = useAppStore((s) => s.settings);
  const activeRole = useAppStore((s) => s.activeRole);
  const setActiveRole = useAppStore((s) => s.setActiveRole);
  const toggleTheme = useAppStore((s) => s.toggleTheme);
  const notifications = useAppStore((s) => s.notifications);
  const markNotificationRead = useAppStore((s) => s.markNotificationRead);
  const markAllNotificationsRead = useAppStore((s) => s.markAllNotificationsRead);
  const pushToast = useAppStore((s) => s.pushToast);

  const styles = useAppStore((s) => s.styles);
  const samples = useAppStore((s) => s.samples);
  const orders = useAppStore((s) => s.orders);
  const materials = useAppStore((s) => s.materials);
  const shipments = useAppStore((s) => s.shipments);

  const roleDef = ROLE_DEFINITIONS[activeRole];
  const unreadCount = notifications.filter((n) => !n.read).length;

  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [settings.theme]);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (q.length < 2) return [];
    const results: Array<{ label: string; meta: string; route: string; type: string }> = [];

    for (const st of styles) {
      if (st.styleCode.toLowerCase().includes(q) || st.styleName.toLowerCase().includes(q)) {
        results.push({ label: `${st.styleCode} — ${st.styleName}`, meta: `${st.revision} · ${st.status}`, route: `/styles?id=${st.id}`, type: 'Style' });
      }
    }
    for (const sp of samples) {
      if (sp.refId.toLowerCase().includes(q) || sp.notes.toLowerCase().includes(q)) {
        results.push({ label: `${sp.refId} (${sp.sampleType})`, meta: sp.stage, route: `/samples?id=${sp.id}`, type: 'Sample' });
      }
    }
    for (const o of orders) {
      if (o.orderNumber.toLowerCase().includes(q) || o.refId.toLowerCase().includes(q)) {
        results.push({ label: o.orderNumber, meta: o.status, route: `/orders?id=${o.id}`, type: 'Order' });
      }
    }
    for (const m of materials) {
      if (m.materialSku.toLowerCase().includes(q) || m.name.toLowerCase().includes(q) || m.lotNumber.toLowerCase().includes(q)) {
        results.push({ label: `${m.materialSku} — ${m.name}`, meta: `${m.availableQty} ${m.unit}`, route: `/materials?id=${m.id}`, type: 'Material' });
      }
    }
    for (const sh of shipments) {
      if (sh.packingListNo.toLowerCase().includes(q) || sh.invoiceNo.toLowerCase().includes(q)) {
        results.push({ label: `${sh.packingListNo} / ${sh.invoiceNo}`, meta: sh.status, route: `/packing?id=${sh.id}`, type: 'Packing' });
      }
    }
    return results.slice(0, 8);
  }, [searchQuery, styles, samples, orders, materials, shipments]);

  const SidebarContent = (
    <div className="flex h-full flex-col bg-ink-900 text-zinc-200 border-r border-ink-800">
      <div className={`flex h-16 items-center border-b border-ink-800 px-3.5 ${collapsed ? 'justify-center' : 'justify-between'}`}>
        <BrandLogo compact={collapsed} inverted />
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          className="hidden lg:flex h-7 w-7 items-center justify-center rounded-md text-zinc-400 hover:bg-ink-800 hover:text-white cursor-pointer"
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </button>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden rounded-md p-1 text-zinc-400 hover:text-white cursor-pointer"
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-2.5 py-4 space-y-5">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            {!collapsed && (
              <div className="px-2.5 mb-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                {group.label}
              </div>
            )}
            <div className="space-y-0.5">
              {group.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  title={collapsed ? item.label : undefined}
                  className={({ isActive }) =>
                    `flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors ${
                      collapsed ? 'justify-center' : ''
                    } ${
                      isActive
                        ? 'bg-coral-500 text-white shadow-xs'
                        : 'text-zinc-300 hover:bg-ink-800 hover:text-white'
                    }`
                  }
                >
                  <span className="shrink-0">{item.icon}</span>
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </NavLink>
              ))}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-ink-800 p-3">
        {!collapsed ? (
          <div className="rounded-lg bg-ink-850 border border-ink-800 p-2.5">
            <div className="flex items-center justify-between text-[11px] font-semibold text-zinc-300">
              <span>Demo Session</span>
              <span className="rounded bg-coral-500/20 px-1.5 py-0.5 text-[10px] text-coral-300">
                {roleDef.shortLabel}
              </span>
            </div>
            <p className="mt-1 truncate text-[11px] text-zinc-400">{roleDef.demoName}</p>
            <p className="mt-2 text-[10px] text-zinc-500">Powered by Legendary One</p>
          </div>
        ) : (
          <div className="flex justify-center text-[10px] font-bold text-coral-400" title="Powered by Legendary One">
            L1
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex h-screen w-full overflow-hidden bg-chalk-100 dark:bg-[#0d0d0f]">
      {/* Desktop Sidebar */}
      <aside className={`hidden lg:block shrink-0 transition-[width] duration-200 no-print ${collapsed ? 'w-[70px]' : 'w-[248px]'}`}>
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden no-print">
          <div className="w-[260px] max-w-[82vw] h-full">{SidebarContent}</div>
          <div className="flex-1 bg-black/50" onClick={() => setMobileOpen(false)} />
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        {/* Top Header */}
        <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-chalk-200 bg-white/95 backdrop-blur px-3.5 sm:px-6 dark:border-zinc-800 dark:bg-ink-900/95 no-print">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden rounded-lg p-2 text-chalk-700 hover:bg-chalk-100 dark:text-zinc-300 dark:hover:bg-zinc-800 cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Global Search */}
            <div className="relative w-full max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-chalk-400 dark:text-zinc-500" />
              <input
                type="text"
                value={searchQuery}
                onFocus={() => setSearchOpen(true)}
                onBlur={() => setTimeout(() => setSearchOpen(false), 180)}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search styles, POs, samples, lots, packing lists..."
                className="w-full rounded-lg border border-chalk-200 bg-chalk-100/70 py-2 pl-9 pr-3 text-xs sm:text-sm text-ink-900 placeholder:text-chalk-500 focus:border-coral-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-coral-500/20 dark:border-zinc-700 dark:bg-ink-850 dark:text-white dark:placeholder:text-zinc-500"
              />
              {searchOpen && searchQuery.trim().length >= 2 && (
                <div className="absolute left-0 right-0 top-full mt-1.5 rounded-xl border border-chalk-200 bg-white shadow-xl overflow-hidden z-40 dark:border-zinc-700 dark:bg-ink-850">
                  {searchResults.length === 0 ? (
                    <div className="px-4 py-3 text-xs text-chalk-500 dark:text-zinc-400">
                      No matching records for &ldquo;{searchQuery}&rdquo;.
                    </div>
                  ) : (
                    searchResults.map((res, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onMouseDown={() => {
                          navigate(res.route);
                          setSearchQuery('');
                          setSearchOpen(false);
                        }}
                        className="flex w-full items-center justify-between gap-3 border-b last:border-b-0 border-chalk-100 px-3.5 py-2.5 text-left hover:bg-coral-50/60 dark:border-zinc-800 dark:hover:bg-zinc-800 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="truncate text-xs font-semibold text-ink-900 dark:text-white">
                            {res.label}
                          </div>
                          <div className="text-[11px] text-chalk-500 dark:text-zinc-400">{res.meta}</div>
                        </div>
                        <span className="shrink-0 rounded bg-chalk-100 px-1.5 py-0.5 text-[10px] font-bold text-chalk-600 dark:bg-zinc-700 dark:text-zinc-200">
                          {res.type}
                        </span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Theme toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              className="rounded-lg border border-chalk-200 p-2 text-chalk-600 hover:bg-chalk-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800 cursor-pointer"
              title="Toggle light / dark theme"
              aria-label="Toggle theme"
            >
              {settings.theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((v) => !v);
                  setRoleOpen(false);
                }}
                className="relative rounded-lg border border-chalk-200 p-2 text-chalk-600 hover:bg-chalk-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800 cursor-pointer"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-coral-500 px-1 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 top-full mt-2 w-80 max-w-[90vw] rounded-xl border border-chalk-200 bg-white shadow-2xl z-40 dark:border-zinc-700 dark:bg-ink-850">
                  <div className="flex items-center justify-between border-b border-chalk-200 px-3.5 py-2.5 dark:border-zinc-800">
                    <span className="text-xs font-bold text-ink-900 dark:text-white">
                      Alerts &amp; Work Queue
                    </span>
                    <button
                      type="button"
                      onClick={() => markAllNotificationsRead()}
                      className="flex items-center gap-1 text-[11px] font-semibold text-coral-600 hover:text-coral-700 cursor-pointer"
                    >
                      <CheckCheck className="h-3.5 w-3.5" />
                      Mark all read
                    </button>
                  </div>
                  <div className="max-h-72 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <p className="p-4 text-center text-xs text-chalk-500">All clear — no notifications.</p>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            markNotificationRead(n.id);
                            setNotifOpen(false);
                            navigate(n.route);
                          }}
                          className={`block w-full border-b last:border-b-0 border-chalk-100 px-3.5 py-2.5 text-left hover:bg-chalk-50 dark:border-zinc-800 dark:hover:bg-zinc-800/70 cursor-pointer ${
                            !n.read ? 'bg-coral-50/40 dark:bg-coral-500/5' : ''
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-ink-900 dark:text-white">{n.title}</span>
                            {!n.read && <span className="h-1.5 w-1.5 rounded-full bg-coral-500 shrink-0" />}
                          </div>
                          <p className="mt-0.5 text-[11px] text-chalk-600 dark:text-zinc-400">{n.message}</p>
                          <p className="mt-1 text-[10px] text-chalk-400 dark:text-zinc-500">{formatDateTime(n.timestamp)}</p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Simulated Role Switcher */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setRoleOpen((v) => !v);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2 rounded-lg border border-chalk-200 bg-chalk-50 px-2.5 py-1.5 text-left hover:bg-chalk-100 dark:border-zinc-700 dark:bg-ink-850 dark:hover:bg-zinc-800 cursor-pointer"
              >
                <div className="flex h-6 w-6 items-center justify-center rounded-full bg-ink-900 text-[10px] font-bold text-white dark:bg-coral-500">
                  {roleDef.demoName
                    .split(' ')
                    .map((p) => p[0])
                    .join('')
                    .slice(0, 2)}
                </div>
                <div className="hidden sm:block leading-tight">
                  <div className="text-[11px] font-bold text-ink-900 dark:text-white">{roleDef.label}</div>
                  <div className="text-[10px] text-chalk-500 dark:text-zinc-400">{roleDef.demoName}</div>
                </div>
              </button>
              {roleOpen && (
                <div className="absolute right-0 top-full mt-2 w-72 rounded-xl border border-chalk-200 bg-white shadow-2xl z-40 overflow-hidden dark:border-zinc-700 dark:bg-ink-850">
                  <div className="border-b border-chalk-200 bg-chalk-50 px-3.5 py-2.5 dark:border-zinc-800 dark:bg-ink-900">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-ink-900 dark:text-white">
                      <UserCheck className="h-3.5 w-3.5 text-coral-500" />
                      Switch Demo Role
                    </div>
                    <p className="mt-0.5 text-[10px] text-chalk-500 dark:text-zinc-400">
                      Simulated frontend permission switcher (not real auth).
                    </p>
                  </div>
                  <div className="p-1.5">
                    {ROLE_LIST.map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => {
                          setActiveRole(r.id);
                          setRoleOpen(false);
                          pushToast({
                            type: 'info',
                            title: `Switched to ${r.label}`,
                            message: `Active demo user: ${r.demoName}`,
                          });
                        }}
                        className={`flex w-full items-start justify-between rounded-lg px-3 py-2 text-left transition-colors cursor-pointer ${
                          activeRole === r.id
                            ? 'bg-coral-50 text-coral-800 dark:bg-coral-500/15 dark:text-coral-200'
                            : 'hover:bg-chalk-100 text-ink-900 dark:text-zinc-200 dark:hover:bg-zinc-800'
                        }`}
                      >
                        <div>
                          <div className="text-xs font-bold">{r.label}</div>
                          <div className="text-[11px] text-chalk-500 dark:text-zinc-400">{r.demoName} · {r.department}</div>
                        </div>
                        {activeRole === r.id && (
                          <span className="mt-1 h-2 w-2 rounded-full bg-coral-500 shrink-0" />
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Scrollable Workspace Content */}
        <main className="flex-1 overflow-y-auto px-3.5 py-5 sm:px-6 lg:px-7">
          <div className="mx-auto max-w-[1440px]">
            <Outlet />
          </div>
        </main>
      </div>

      <ToastContainer />
    </div>
  );
};
