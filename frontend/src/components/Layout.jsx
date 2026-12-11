import { useState, useRef, useEffect } from 'react';
import { NavLink, Link, Outlet } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  LayoutDashboard,
  Users,
  Wallet,
  ScanLine,
  Bell,
  LogOut,
  CheckCheck,
  ChevronDown,
  Menu,
  X,
} from 'lucide-react';
import { api, formatPaise } from '../api/client';
import { useAuth } from '../context/AuthContext';
import logoImg from '../assets/images/logo.png';

export default function Layout() {
  const { user, logout } = useAuth();
  const [bellOpen, setBellOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const bellRef = useRef(null);
  const accountRef = useRef(null);
  const queryClient = useQueryClient();

  useEffect(() => {
    const onClickOutside = (e) => {
      if (bellRef.current && !bellRef.current.contains(e.target)) setBellOpen(false);
      if (accountRef.current && !accountRef.current.contains(e.target)) setAccountOpen(false);
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, []);

  const { data: notifData } = useQuery({
    queryKey: ['notifications'],
    queryFn: async () => (await api.get('/notifications')).data,
    refetchInterval: 15000,
  });

  const { data: walletData } = useQuery({
    queryKey: ['wallet'],
    queryFn: async () => (await api.get('/wallet')).data,
  });

  const markAllRead = useMutation({
    mutationFn: () => api.patch('/notifications/read-all'),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['notifications'] }),
  });

  const navItems = [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard },
    { to: '/friends', label: 'Friends & Groups', icon: Users },
    { to: '/scan', label: 'Scan Bill', icon: ScanLine },
    { to: '/wallet', label: 'Wallet', icon: Wallet },
  ];

  const unread = notifData?.unreadCount || 0;
  const notifications = notifData?.notifications || [];
  const initial = (user?.name || 'M').slice(0, 1).toUpperCase();

  return (
    <div className="min-h-screen flex flex-col bg-[#f6f9fc] text-slate-800">
      {/* Crisp Sticky Top Navigation */}
      <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-md border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          {/* Brand */}
          <Link to="/" className="flex items-center gap-2.5 shrink-0">
            <img src={logoImg} alt="MonyMate Logo" className="w-9 h-9 rounded-xl object-contain" />
            <span className="custom-brand-font text-[24px] md:text-[28px] tracking-tight text-slate-900 mt-1">
              Mony<span className="text-teal-600">Mate</span>
            </span>
          </Link>

          {/* Desktop Pill Nav */}
          <nav className="hidden lg:flex items-center gap-1">
            {navItems.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                className={({ isActive }) =>
                  `flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold transition-all ${
                    isActive
                      ? 'bg-teal-50 text-teal-700 border border-teal-200/80 shadow-xs'
                      : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100/70'
                  }`
                }
              >
                <Icon className="w-4 h-4" />
                {label}
              </NavLink>
            ))}
          </nav>

          {/* Right Controls */}
          <div className="flex items-center gap-2.5">
            <NavLink
              to="/wallet"
              className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-emerald-50 border border-emerald-200/80 text-emerald-700 font-bold text-xs tabular-nums hover:bg-emerald-100 transition"
            >
              <Wallet className="w-3.5 h-3.5" />
              {formatPaise(walletData?.walletBalance ?? user?.walletBalance ?? 0)}
            </NavLink>

            {/* Notifications */}
            <div className="relative" ref={bellRef}>
              <button
                onClick={() => setBellOpen((o) => !o)}
                className="relative p-2 rounded-full hover:bg-slate-100 text-slate-600 transition cursor-pointer"
                aria-label="Notifications"
              >
                <Bell className="w-5 h-5" />
                {unread > 0 && (
                  <span className="absolute top-0.5 right-0.5 bg-rose-500 text-white text-[10px] font-bold w-4 h-4 rounded-full flex items-center justify-center ring-2 ring-white">
                    {unread > 9 ? '9+' : unread}
                  </span>
                )}
              </button>

              {bellOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white rounded-2xl shadow-[0_12px_40px_-8px_rgba(15,23,42,0.14)] border border-slate-200/80 p-3 z-50">
                  <div className="flex items-center justify-between pb-2.5 mb-2 border-b border-slate-100">
                    <span className="font-bold text-sm text-slate-900">Notifications</span>
                    {unread > 0 && (
                      <button
                        onClick={() => markAllRead.mutate()}
                        className="text-xs font-semibold text-teal-600 hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <CheckCheck className="w-3.5 h-3.5" />
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-72 overflow-y-auto space-y-2">
                    {notifications.length === 0 ? (
                      <p className="text-xs text-slate-400 text-center py-6">
                        You're all caught up!
                      </p>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n._id}
                          className={`p-3 rounded-xl text-xs ${
                            n.read
                              ? 'bg-slate-50 text-slate-600'
                              : 'bg-teal-50/70 text-slate-900 font-medium border border-teal-100'
                          }`}
                        >
                          <p>{n.message}</p>
                          <span className="text-[10px] text-slate-400 mt-1 block">
                            {new Date(n.createdAt).toLocaleString()}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Account Dropdown */}
            <div className="relative" ref={accountRef}>
              <button
                onClick={() => setAccountOpen((o) => !o)}
                className="flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-full hover:bg-slate-100 transition cursor-pointer"
              >
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-teal-500 to-emerald-600 text-white font-bold text-xs flex items-center justify-center shadow-xs">
                  {initial}
                </div>
                <span className="hidden md:block text-sm font-semibold text-slate-700 max-w-[120px] truncate">
                  {user?.name}
                </span>
                <ChevronDown className="hidden md:block w-4 h-4 text-slate-400" />
              </button>

              {accountOpen && (
                <div className="absolute right-0 mt-2 w-56 bg-white rounded-2xl shadow-[0_12px_40px_-8px_rgba(15,23,42,0.14)] border border-slate-200/80 py-2 z-50">
                  <div className="px-4 py-2 border-b border-slate-100">
                    <p className="text-sm font-bold text-slate-900 truncate">{user?.name}</p>
                    <p className="text-xs text-slate-400 truncate">{user?.email}</p>
                  </div>
                  <button
                    onClick={() => {
                      setAccountOpen(false);
                      logout();
                    }}
                    className="w-full flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-rose-600 hover:bg-rose-50/70 transition cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                    Log out
                  </button>
                </div>
              )}
            </div>

            {/* Mobile Hamburger */}
            <button
              onClick={() => setMobileOpen((o) => !o)}
              className="lg:hidden p-2 rounded-xl text-slate-600 hover:bg-slate-100 cursor-pointer"
              aria-label="Toggle menu"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileOpen && (
          <div className="lg:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-1">
            {navItems.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-semibold ${
                    isActive ? 'bg-teal-50 text-teal-700' : 'text-slate-600 hover:bg-slate-50'
                  }`
                }
              >
                <Icon className="w-4 h-4" />
                {label}
              </NavLink>
            ))}
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-7">
        <Outlet />
      </main>

      {/* Brand Footer with Giant Masked Watermark */}
      <footer className="relative mt-auto overflow-hidden bg-[#f6f9fc] px-4 pt-6 md:px-6 md:pt-8 text-center sm:text-left">
        <div className="relative z-10 mx-auto max-w-7xl rounded-[24px] sm:rounded-[32px] border border-slate-200/60 bg-white px-6 py-6 shadow-[0_12px_40px_-10px_rgba(15,23,42,0.06)] sm:px-8 sm:py-8 md:px-12 md:py-10">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <img src={logoImg} alt="MonyMate" className="h-9 w-9 rounded-xl object-contain" />
              <span className="custom-brand-font text-[26px] tracking-tight text-slate-950 mt-1">
                Mony<span className="text-teal-600">Mate</span>
              </span>
            </div>
            <p className="text-xs font-medium text-slate-500">
              Smart Expense Splitting • Stripe Wallet • AI Bill Scanner
            </p>
          </div>

          <div className="my-6 h-px w-full bg-slate-100" />

          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 text-[12px] font-semibold text-slate-400">
            <span>© {new Date().getFullYear()} MonyMate. All rights reserved.</span>
            <div className="flex items-center gap-3">
              <NavLink to="/" className="hover:text-teal-600 transition-colors">
                Dashboard
              </NavLink>
              <span className="text-slate-300">•</span>
              <NavLink to="/friends" className="hover:text-teal-600 transition-colors">
                Friends
              </NavLink>
              <span className="text-slate-300">•</span>
              <NavLink to="/scan" className="hover:text-teal-600 transition-colors">
                Scan Bill
              </NavLink>
              <span className="text-slate-300">•</span>
              <NavLink to="/wallet" className="hover:text-teal-600 transition-colors">
                Wallet
              </NavLink>
            </div>
          </div>
        </div>

        <div className="relative w-full h-[70px] sm:h-[120px] md:h-[160px] lg:h-[200px] overflow-hidden flex items-start justify-center">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-0 z-0 -translate-x-1/2 whitespace-nowrap select-none custom-brand-font text-[82px] sm:text-[140px] md:text-[210px] lg:text-[260px] leading-none tracking-tight text-[#e2e8f0] [mask-image:linear-gradient(to_bottom,black_10%,transparent_80%)] [-webkit-mask-image:linear-gradient(to_bottom,black_10%,transparent_80%)]"
          >
            MonyMate
          </span>
        </div>
      </footer>
    </div>
  );
}
