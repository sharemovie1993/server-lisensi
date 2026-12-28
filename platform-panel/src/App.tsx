import React, { useState, useEffect } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import apiClient from './api/apiClient';
import { SocketContext } from './hooks/useSocket';
import { TOKEN_KEY, THEME_KEY } from './constants/storage';
import { APP_NAME, SIDEBAR_NAME } from './constants/app';

// Admin Components
import DashboardOverview from './components/DashboardOverview';
import TenantManager from './components/TenantManager';
import RiskIntelligence from './components/RiskIntelligence';
import RevenueAnalytics from './components/RevenueAnalytics';
import UpgradeIntelligence from './components/UpgradeIntelligence';
import SupportTicketsDesk from './components/SupportTicketsDesk';
import WhatsAppGateway from './components/WhatsAppGateway';
import SystemSettings from './components/SystemSettings';
import SubscriptionsList from './components/SubscriptionsList';
import InvoicesList from './components/InvoicesList';
import SchoolContractManager from './components/SchoolContractManager';
import ProductsManager from './components/ProductsManager';
import AuditLogs from './components/AuditLogs';
import CaddyGateway from './components/CaddyGateway';
import PrivateerTransactions from './components/PrivateerTransactions';
import CronJobMonitor from './components/CronJobMonitor';
import SstpVpnManager from './components/SstpVpnManager';
import WireguardManager from './components/WireguardManager';
import HotspotManager from './components/HotspotManager';
import PtnCatalogManager from './components/PtnCatalogManager';
import SarprasCatalogManager from './components/SarprasCatalogManager';
import ClientAccountsManager from './components/ClientAccountsManager';

// Member Portal Components
import MemberRegister from './components/portal/MemberRegister';
import MemberLogin from './components/portal/MemberLogin';
import MemberDashboard from './components/portal/MemberDashboard';
import EduHostaPortal from './components/portal/EduHostaPortal';
import EduHostaPublicPay from './components/portal/eduhosta/EduHostaPublicPay';
import BarayaTeknologiLanding from './components/portal/baraya/BarayaTeknologiLanding';
import AbsentaProductLanding from './components/portal/absenta/AbsentaProductLanding';

// Icons
import {
  LayoutDashboard,
  Users,
  AlertTriangle,
  TrendingUp,
  Sparkles,
  MessageSquare,
  Smartphone,
  Settings,
  LogOut,
  ShieldAlert,
  Loader,
  Layers,
  DollarSign,
  FileText,
  Server,
  Network,
  Sun,
  Moon,
  CreditCard,
  Clock,
  ShieldCheck,
  Shield,
  ExternalLink,
  Wifi,
  GraduationCap,
  Package,
  ChevronDown,
  ChevronRight,
  Menu,
  X
} from 'lucide-react';

const queryClient = new QueryClient();

const dummySocket = {
  socket: null,
  isConnected: false,
  subscribe: () => {},
  unsubscribe: () => {},
  emit: () => {},
};

// SIDEBAR GROUPS FOR ADMIN CONSOLE
interface SidebarItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

interface SidebarGroup {
  id: string;
  title: string;
  items: SidebarItem[];
}

const sidebarGroups: SidebarGroup[] = [
  {
    id: 'overview',
    title: 'Utama',
    items: [
      { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    ],
  },
  {
    id: 'clients-billing',
    title: 'Klien & Billing',
    items: [
      { id: 'subscriptions', label: 'Langganan Sekolah', icon: Users },
      { id: 'client-accounts', label: 'Akun Client Portal', icon: ShieldCheck },
      { id: 'invoices', label: 'Invoice & Tagihan', icon: DollarSign },
      { id: 'contracts', label: 'Kontrak Sekolah', icon: FileText },
      { id: 'privateer', label: 'Transaksi Privateer', icon: CreditCard },
    ],
  },
  {
    id: 'infrastructure',
    title: 'Infrastruktur & Jaringan',
    items: [
      { id: 'tenants', label: 'Daftar Server', icon: Server },
      { id: 'wireguard', label: 'WireGuard Server', icon: Shield },
      { id: 'sstp-vpn', label: 'SSTP VPN MikroTik', icon: ShieldCheck },
      { id: 'caddy', label: 'Caddy Gateway', icon: Network },
      { id: 'hotspot', label: 'Hotspot WiFi', icon: Wifi },
    ],
  },
  {
    id: 'catalog',
    title: 'Produk & Katalog',
    items: [
      { id: 'products', label: 'Produk & Plan', icon: Layers },
      { id: 'ptn-catalog', label: 'Katalog PTN/PTS', icon: GraduationCap },
      { id: 'sarpras-catalog', label: 'Katalog Sarpras', icon: Package },
    ],
  },
  {
    id: 'analytics-support',
    title: 'Analitik & Layanan',
    items: [
      { id: 'revenue', label: 'Proyeksi Pendapatan', icon: TrendingUp },
      { id: 'risk', label: 'Churn Risk', icon: AlertTriangle },
      { id: 'upgrade', label: 'Minat Upgrade', icon: Sparkles },
      { id: 'tickets', label: 'Tiket Bantuan CS', icon: MessageSquare },
      { id: 'whatsapp', label: 'WhatsApp Gateway', icon: Smartphone },
    ],
  },
  {
    id: 'security-system',
    title: 'Keamanan & Sistem',
    items: [
      { id: 'logs', label: 'Security Center & Audit', icon: ShieldAlert },
      { id: 'cron-logs', label: 'Monitoring Cron', icon: Clock },
      { id: 'settings', label: 'Konfigurasi Sistem', icon: Settings },
    ],
  },
];

export default function App() {
  const [theme, setTheme] = useState<'dark' | 'light'>(() => (localStorage.getItem(THEME_KEY) as 'dark' | 'light') || 'light');
  const [currentPath, setCurrentPath] = useState<string>(() => window.location.pathname || '/');

  // Admin auth state
  const [isAdminLoggedIn, setIsAdminLoggedIn] = useState<boolean>(false);
  const [adminSecretInput, setAdminSecretInput] = useState<string>('');
  const [adminTotpInput, setAdminTotpInput] = useState<string>('');
  const [admin2faRequired, setAdmin2faRequired] = useState<boolean>(false);
  const [adminStaticPinEnabled, setAdminStaticPinEnabled] = useState<boolean>(false);
  const [checkingAdminAuth, setCheckingAdminAuth] = useState<boolean>(true);
  const [adminLoggingIn, setAdminLoggingIn] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem('admin_sidebar_collapsed_groups');
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const toggleSidebarGroup = (groupId: string) => {
    setCollapsedGroups((prev) => {
      const next = { ...prev, [groupId]: !prev[groupId] };
      try {
        localStorage.setItem('admin_sidebar_collapsed_groups', JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const handleSelectAdminTab = (tabId: string) => {
    setActiveTab(tabId);
    setMobileSidebarOpen(false);
    const ownerGroup = sidebarGroups.find((g) => g.items.some((i) => i.id === tabId));
    if (ownerGroup && collapsedGroups[ownerGroup.id]) {
      setCollapsedGroups((prev) => {
        const next = { ...prev, [ownerGroup.id]: false };
        try {
          localStorage.setItem('admin_sidebar_collapsed_groups', JSON.stringify(next));
        } catch {}
        return next;
      });
    }
  };

  // Sync route on popstate
  useEffect(() => {
    const handlePopState = () => {
      setCurrentPath(window.location.pathname || '/');
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigate = (path: string) => {
    window.history.pushState({}, '', path);
    setCurrentPath(path);
  };

  // Check admin auth when accessing /admin
  const checkAdminAuth = async () => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) {
      setIsAdminLoggedIn(false);
      setCheckingAdminAuth(false);
      return;
    }
    
    try {
      const res = await apiClient.get('/api/admin/settings');
      if (res.status === 200) {
        setIsAdminLoggedIn(true);
      }
    } catch (e) {
      localStorage.removeItem(TOKEN_KEY);
      setIsAdminLoggedIn(false);
    } finally {
      setCheckingAdminAuth(false);
    }
  };

  const fetchAdminLoginConfig = () => {
    apiClient
      .get('/api/admin/login/config')
      .then((res) => {
        setAdmin2faRequired(Boolean(res.data?.twoFactorEnabled));
        setAdminStaticPinEnabled(Boolean(res.data?.staticPinEnabled));
      })
      .catch(() => {});
  };

  useEffect(() => {
    if (currentPath.startsWith('/admin')) {
      checkAdminAuth();
      fetchAdminLoginConfig();
    } else {
      setCheckingAdminAuth(false);
    }
  }, [currentPath]);

  useEffect(() => {
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminSecretInput.trim()) return;
    if (admin2faRequired && adminTotpInput.trim().length < 6) {
      setLoginError(
        adminStaticPinEnabled
          ? 'Masukkan 6 digit kode Google Authenticator atau PIN Statis cadangan.'
          : 'Masukkan 6 digit kode Google Authenticator.'
      );
      return;
    }

    setAdminLoggingIn(true);
    setLoginError(null);
    try {
      const res = await apiClient.post('/api/admin/login', {
        secret: adminSecretInput,
        totp_code: adminTotpInput.trim() || undefined,
      });
      if (res.data && res.data.success && res.data.token) {
        localStorage.setItem(TOKEN_KEY, res.data.token);
        setAdminSecretInput('');
        setAdminTotpInput('');
        setIsAdminLoggedIn(true);
      } else {
        if (res.data?.requires2fa) setAdmin2faRequired(true);
        setLoginError(res.data.message || 'PIN Admin tidak valid!');
        setIsAdminLoggedIn(false);
      }
    } catch (err: any) {
      if (err.response?.data?.requires2fa) setAdmin2faRequired(true);
      setLoginError(err.response?.data?.message || 'Gagal terhubung ke API login!');
      setIsAdminLoggedIn(false);
    } finally {
      setAdminLoggingIn(false);
    }
  };

  const handleAdminLogout = () => {
    localStorage.removeItem(TOKEN_KEY);
    setIsAdminLoggedIn(false);
    setAdminSecretInput('');
    setAdminTotpInput('');
    setLoginError(null);
    fetchAdminLoginConfig();
  };

  const handleMemberLogout = () => {
    localStorage.removeItem('portal_token');
    localStorage.removeItem('portal_user');
    navigate('/login');
  };

  // ==========================================
  // ROUTING DISPATCH: EDUHOSTA WHITE-LABEL VS MEMBER PORTAL VS ADMIN
  // ==========================================
  const currentHostname = typeof window !== 'undefined' ? window.location.hostname.toLowerCase() : '';
  const urlBrandParam = typeof window !== 'undefined'
    ? new URLSearchParams(window.location.search).get('brand')?.toLowerCase()
    : null;
  const isEduHostaDomain =
    currentHostname === 'eduhosta.id' ||
    currentHostname === 'www.eduhosta.id' ||
    currentHostname.endsWith('.eduhosta.id') ||
    urlBrandParam === 'eduhosta';
  const isBarayaDomain =
    currentHostname === 'barayateknologi.id' ||
    currentHostname === 'www.barayateknologi.id' ||
    currentHostname.endsWith('.barayateknologi.id') ||
    urlBrandParam === 'baraya';
  const isAbsentaLandingDomain =
    currentHostname === 'absenta.id' ||
    currentHostname === 'www.absenta.id' ||
    urlBrandParam === 'absenta';
  const isApiGatewayDomain = currentHostname === 'api.absenta.id';
  const isPortalMemberDomain =
    currentHostname === 'portal.absenta.id' ||
    currentHostname === 'www.portal.absenta.id';

  // 0. Public Instant Payment Page (/pay/:invoiceNumber) works on any domain
  const publicPayMatch = currentPath.match(/^\/pay\/([^/]+)$/);
  if (publicPayMatch) {
    return <EduHostaPublicPay invoiceNumber={decodeURIComponent(publicPayMatch[1])} navigate={navigate} />;
  }

  if (isBarayaDomain && !currentPath.startsWith('/admin')) {
    return <BarayaTeknologiLanding />;
  }

  if (isAbsentaLandingDomain && !currentPath.startsWith('/admin')) {
    return <AbsentaProductLanding />;
  }

  if (isEduHostaDomain && !currentPath.startsWith('/admin')) {
    return <EduHostaPortal currentPath={currentPath} navigate={navigate} />;
  }

  // Isolasi Admin Console: domain portal.absenta.id tidak membuka /admin
  if (isPortalMemberDomain && currentPath.startsWith('/admin')) {
    window.location.replace('/');
    return null;
  }

  // Isolasi API Gateway (api.absenta.id): hanya melayani API + /admin (+ /pay/* di atas)
  // Path login/register/dashboard member otomatis diarahkan ke portal.absenta.id
  if (isApiGatewayDomain && !currentPath.startsWith('/admin')) {
    if (
      currentPath === '/login' ||
      currentPath === '/register' ||
      currentPath.startsWith('/d/')
    ) {
      window.location.replace(`https://portal.absenta.id${currentPath}${window.location.search}`);
      return null;
    }

    return (
      <div className="min-h-screen bg-slate-950 text-slate-200 flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-7 shadow-2xl space-y-5 text-center">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 flex items-center justify-center mx-auto">
            <Server className="w-6 h-6" />
          </div>
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 text-[11px] font-bold">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              API GATEWAY OPERATIONAL
            </div>
            <h1 className="text-xl font-bold text-white pt-1">Baraya Licensing API</h1>
            <p className="text-xs text-slate-400 leading-relaxed">
              Endpoint ini khusus untuk layanan sinkronisasi API dan infrastruktur ekosistem Absenta.
              Untuk login akun sekolah / client area, silakan gunakan Portal Member resmi.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
            <a
              href="https://portal.absenta.id"
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition"
            >
              Buka Client Portal
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
            <a
              href="https://absenta.id"
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold transition"
            >
              Website Absenta
            </a>
          </div>
        </div>
      </div>
    );
  }

  // 1. If path is /register
  if (currentPath === '/register') {
    return (
      <MemberRegister
        onNavigateLogin={() => navigate('/login')}
        onRegisterSuccess={() => navigate('/d/home')}
        theme={theme}
        setTheme={setTheme}
      />
    );
  }

  // 2. If path is NOT /admin (e.g. /login, /d/home, /d/*, or /)
  if (!currentPath.startsWith('/admin')) {
    const hasPortalToken = !!localStorage.getItem('portal_token');

    // If on /login, or no token, show login screen (unless already logged in and at /d/home)
    if (!hasPortalToken || currentPath === '/login') {
      if (currentPath !== '/login' && !hasPortalToken) {
        // Automatically default to login if no token
        return (
          <MemberLogin
            onNavigateRegister={() => navigate('/register')}
            onNavigateAdmin={() => navigate('/admin')}
            onLoginSuccess={() => navigate('/d/home')}
            theme={theme}
            setTheme={setTheme}
          />
        );
      }

      if (currentPath === '/login') {
        if (hasPortalToken) {
          // Already logged in, can directly view dashboard
          return (
            <MemberDashboard
              onLogout={handleMemberLogout}
              theme={theme}
              setTheme={setTheme}
            />
          );
        }
        return (
          <MemberLogin
            onNavigateRegister={() => navigate('/register')}
            onNavigateAdmin={() => navigate('/admin')}
            onLoginSuccess={() => navigate('/d/home')}
            theme={theme}
            setTheme={setTheme}
          />
        );
      }
    }

    // Has portal token & on /d/home or root
    return (
      <MemberDashboard
        onLogout={handleMemberLogout}
        theme={theme}
        setTheme={setTheme}
      />
    );
  }

  // ==========================================
  // 3. ADMIN CONSOLE ROUTE (/admin/*)
  // ==========================================

  if (checkingAdminAuth) {
    return (
      <div className={`min-h-screen bg-slate-950 flex flex-col items-center justify-center text-slate-400 ${theme === 'light' ? 'theme-light' : ''}`}>
        <Loader className="w-8 h-8 text-indigo-500 animate-spin mb-2" />
        <span>Memverifikasi Sesi Admin...</span>
      </div>
    );
  }

  // ADMIN LOGIN SCREEN
  if (!isAdminLoggedIn) {
    return (
      <div className={`min-h-screen bg-slate-950 flex items-center justify-center p-4 ${theme === 'light' ? 'theme-light' : ''}`}>
        <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-8 shadow-2xl space-y-6 text-center">
          <div className="mx-auto w-16 h-16 rounded-2xl bg-indigo-600/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 shadow-lg shadow-indigo-600/10">
            <ShieldAlert className="w-8 h-8" />
          </div>
          <div>
            <h2 className="text-white text-2xl font-black tracking-tight">{APP_NAME}</h2>
            <p className="text-slate-400 text-sm mt-1.5">Akses terbatas untuk administrator sistem pusat.</p>
          </div>
          <form onSubmit={handleAdminLogin} className="space-y-4">
            <div className="space-y-3">
              <input
                type="password"
                required
                placeholder="Masukkan Admin Secret Token"
                value={adminSecretInput}
                onChange={(e) => {
                  setAdminSecretInput(e.target.value);
                  setLoginError(null);
                }}
                className="w-full px-4 py-3 bg-slate-950 border border-slate-800 rounded-2xl text-white placeholder-slate-650 text-sm text-center focus:border-indigo-500 focus:outline-none"
              />
              {admin2faRequired && (
                <div className="space-y-1.5">
                  <div className="text-[11px] font-bold text-emerald-400 uppercase tracking-wider flex items-center justify-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    {adminStaticPinEnabled
                      ? 'Google Authenticator atau PIN Statis'
                      : 'Google Authenticator (2FA Aktif)'}
                  </div>
                  <input
                    type={adminStaticPinEnabled && adminTotpInput.length > 6 ? 'password' : 'text'}
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={adminStaticPinEnabled ? 16 : 6}
                    required
                    placeholder={adminStaticPinEnabled ? 'Kode 6 Digit OTP / PIN Statis' : 'Kode 6 Digit Authenticator'}
                    value={adminTotpInput}
                    onChange={(e) => {
                      const limit = adminStaticPinEnabled ? 16 : 6;
                      setAdminTotpInput(e.target.value.replace(/\D/g, '').slice(0, limit));
                      setLoginError(null);
                    }}
                    className="w-full px-4 py-3 bg-slate-950 border border-emerald-500/40 rounded-2xl text-emerald-300 font-mono text-lg tracking-[0.25em] text-center focus:border-emerald-400 focus:outline-none"
                  />
                </div>
              )}
              {loginError && (
                <p className="text-rose-500 text-xs font-bold mt-2 tracking-wide uppercase">
                  ⚠️ {loginError}
                </p>
              )}
            </div>
            <button
              type="submit"
              disabled={adminLoggingIn}
              className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white rounded-2xl font-bold tracking-wide shadow-lg shadow-indigo-600/25 transition cursor-pointer"
            >
              {adminLoggingIn ? 'Memverifikasi...' : 'Masuk ke Console'}
            </button>
          </form>

          <div className="pt-2 border-t border-slate-800">
            <button
              onClick={() => navigate('/login')}
              type="button"
              className="text-xs text-slate-400 hover:text-white transition underline"
            >
              Beralih ke Portal Member / Institusi
            </button>
          </div>
        </div>
      </div>
    );
  }

  const activeTabLabel =
    sidebarGroups
      .flatMap((g) => g.items)
      .find((item) => item.id === activeTab)?.label || SIDEBAR_NAME;

  // ADMIN DASHBOARD SCREEN
  return (
    <QueryClientProvider client={queryClient}>
      <SocketContext.Provider value={dummySocket}>
        <div className={`min-h-screen bg-slate-950 flex flex-col lg:flex-row ${theme === 'light' ? 'theme-light' : ''}`}>
          {/* MOBILE TOP BAR (Auto-hide sidebar di HP agar layar kerja 100% penuh) */}
          <header className="lg:hidden sticky top-0 z-30 bg-slate-900/95 backdrop-blur-md border-b border-slate-800 px-3.5 py-2.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(true)}
                aria-label="Buka menu navigasi"
                className="p-2 rounded-xl bg-slate-800/80 hover:bg-slate-800 text-slate-200 border border-slate-700/70 transition cursor-pointer shrink-0"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-7 h-7 rounded-lg bg-indigo-600 flex items-center justify-center text-white font-extrabold text-xs shrink-0 shadow-sm">
                  A
                </div>
                <div className="min-w-0">
                  <div className="text-white font-bold text-sm leading-tight truncate">{activeTabLabel}</div>
                  <div className="text-[10px] text-slate-400 leading-tight truncate">{SIDEBAR_NAME}</div>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              aria-label="Ubah tema"
              className="p-2 rounded-xl bg-slate-800/80 hover:bg-slate-800 text-slate-300 border border-slate-700/70 transition cursor-pointer shrink-0"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-indigo-400" />}
            </button>
          </header>

          {/* MOBILE BACKDROP OVERLAY */}
          {mobileSidebarOpen && (
            <div
              onClick={() => setMobileSidebarOpen(false)}
              className="lg:hidden fixed inset-0 z-40 bg-slate-950/75 backdrop-blur-xs transition-opacity"
              aria-hidden="true"
            />
          )}

          {/* SIDEBAR (Slide-over Drawer di HP, Sticky Permanen di Desktop lg+) */}
          <aside
            className={`fixed inset-y-0 left-0 z-50 w-72 max-w-[82vw] lg:static lg:z-auto lg:w-64 lg:shrink-0 bg-slate-900 border-r border-slate-800 flex flex-col h-screen lg:sticky lg:top-0 transform transition-transform duration-200 ease-out ${
              mobileSidebarOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full lg:translate-x-0'
            }`}
          >
            <div className="p-5 lg:p-6 border-b border-slate-800 flex items-center justify-between gap-2">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-indigo-600 flex items-center justify-center text-white font-extrabold shadow-lg shadow-indigo-600/20 shrink-0">
                  A
                </div>
                <span className="text-white font-extrabold tracking-wide text-lg truncate">{SIDEBAR_NAME}</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(false)}
                aria-label="Tutup menu navigasi"
                className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <nav className="flex-1 px-3 py-3 space-y-3 overflow-y-auto">
              {sidebarGroups.map((group) => {
                const isCollapsed = Boolean(collapsedGroups[group.id]);
                const hasActiveChild = group.items.some((i) => i.id === activeTab);
                return (
                  <div key={group.id} className="space-y-1">
                    {group.id !== 'overview' && (
                      <button
                        type="button"
                        onClick={() => toggleSidebarGroup(group.id)}
                        className="w-full flex items-center justify-between px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500 hover:text-slate-300 transition cursor-pointer"
                      >
                        <span className="flex items-center gap-1.5">
                          {group.title}
                          {isCollapsed && hasActiveChild && (
                            <span className="w-1.5 h-1.5 rounded-full bg-indigo-400" />
                          )}
                        </span>
                        {isCollapsed ? (
                          <ChevronRight className="w-3.5 h-3.5 opacity-70" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5 opacity-70" />
                        )}
                      </button>
                    )}
                    {!isCollapsed && (
                      <div className="space-y-0.5">
                        {group.items.map((item) => {
                          const Icon = item.icon;
                          const isActive = activeTab === item.id;
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => handleSelectAdminTab(item.id)}
                              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13px] font-semibold transition cursor-pointer ${
                                isActive
                                  ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/20'
                                  : 'text-slate-400 hover:bg-slate-850 hover:text-slate-200'
                              }`}
                            >
                              <Icon className="w-4 h-4 shrink-0" />
                              <span className="truncate">{item.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </nav>

            <div className="p-4 border-t border-slate-800 space-y-2">
              <a
                href="https://portal.absenta.id"
                target="_blank"
                rel="noopener noreferrer"
                className="w-full flex items-center gap-3 px-4 py-2 rounded-xl text-xs font-semibold text-indigo-400 hover:bg-indigo-950/40 hover:text-indigo-300 transition"
              >
                <ExternalLink className="w-4 h-4" />
                <span>Lihat Portal Member</span>
              </a>

              <button
                onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-semibold text-slate-400 hover:bg-slate-850 hover:text-slate-200 transition"
              >
                {theme === 'dark' ? (
                  <>
                    <Sun className="w-5 h-5 text-amber-400" />
                    <span>Tema Terang</span>
                  </>
                ) : (
                  <>
                    <Moon className="w-5 h-5 text-indigo-400" />
                    <span>Tema Gelap</span>
                  </>
                )}
              </button>

              <button
                onClick={handleAdminLogout}
                className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-semibold text-rose-450 hover:bg-rose-500/10 text-rose-400 transition"
              >
                <LogOut className="w-5 h-5" />
                Keluar Sesi
              </button>
            </div>
          </aside>

          {/* MAIN CONTENT AREA (Full width di HP, padding adaptif) */}
          <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 overflow-y-auto lg:h-screen">
            {activeTab === 'dashboard' && (
              <DashboardOverview onSwitchTab={handleSelectAdminTab} />
            )}
            {activeTab === 'wireguard' && <WireguardManager />}
            {activeTab === 'tenants' && <TenantManager />}
            {activeTab === 'sstp-vpn' && <SstpVpnManager />}
            {activeTab === 'subscriptions' && <SubscriptionsList />}
            {activeTab === 'client-accounts' && <ClientAccountsManager />}

            {activeTab === 'privateer' && <PrivateerTransactions />}
            {activeTab === 'invoices' && <InvoicesList />}
            {activeTab === 'contracts' && <SchoolContractManager />}
            {activeTab === 'products' && <ProductsManager />}
            {activeTab === 'ptn-catalog' && <PtnCatalogManager />}
            {activeTab === 'sarpras-catalog' && <SarprasCatalogManager />}
            {activeTab === 'hotspot' && <HotspotManager />}
            {activeTab === 'risk' && <RiskIntelligence />}
            {activeTab === 'revenue' && <RevenueAnalytics />}
            {activeTab === 'upgrade' && <UpgradeIntelligence />}
            {activeTab === 'tickets' && <SupportTicketsDesk />}
            {activeTab === 'whatsapp' && <WhatsAppGateway />}
            {activeTab === 'logs' && <AuditLogs />}
            {activeTab === 'caddy' && <CaddyGateway />}
            {activeTab === 'cron-logs' && <CronJobMonitor />}
            {activeTab === 'settings' && <SystemSettings />}
          </main>
        </div>
      </SocketContext.Provider>
    </QueryClientProvider>
  );
}
