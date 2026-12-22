import React, { useEffect, useState, useCallback } from 'react';
import axios from 'axios';
import portalClient from '../../api/portalClient';
import {
  Globe,
  ShieldCheck,
  Server,
  FileText,
  ExternalLink,
  CheckCircle2,
  Clock,
  Lock,
  Download,
  QrCode,
  ArrowRight,
  Mail,
  Loader2,
  AlertCircle,
  Sparkles,
  Building2,
  Calendar,
  LogOut,
  LogIn,
  UserPlus,
  Link2,
  KeyRound,
  RefreshCw,
  Receipt
} from 'lucide-react';

interface EduHostaPortalProps {
  currentPath: string;
  navigate: (path: string) => void;
}

interface BrandPortalData {
  product: {
    id: string;
    name: string;
    prefix: string;
  };
  branding: {
    brandName: string;
    legalName: string;
    tagline: string;
    email: string;
    website: string;
    primaryColor: string;
    accentColor: string;
    paymentGatewayNote?: string | null;
  };
  plans: Array<{
    id: string;
    name: string;
    priceMonthly: number;
    priceYearly: number;
    priceOnetime: number;
    billingPeriod: string;
    deviceLimit: number;
    features: string[];
  }>;
}

interface WebHostService {
  id: string;
  licenseKey: string;
  schoolName: string;
  domain: string | null;
  planName: string;
  status: string;
  isActive: boolean;
  expiresAt: string;
  sslActive: boolean;
  lastHeartbeatAt: string | null;
}

interface WebHostInvoice {
  invoiceNumber: string;
  licenseKey: string;
  schoolName: string;
  planTitle: string;
  amount: number;
  status: string;
  paymentMethod: string;
  createdAt: string;
  paidAt: string | null;
  pdfUrl: string;
  verifyUrl: string;
}

interface PortalUser {
  id: string;
  email: string;
  name: string;
  schoolName?: string;
  school_name?: string;
  npsn?: string | null;
  phone?: string | null;
}

export default function EduHostaPortal({ currentPath, navigate }: EduHostaPortalProps) {
  const isClientView =
    currentPath.startsWith('/portal') ||
    currentPath.startsWith('/client') ||
    currentPath.startsWith('/login') ||
    currentPath.startsWith('/register');

  const [portalData, setPortalData] = useState<BrandPortalData | null>(null);
  const [loadingPortal, setLoadingPortal] = useState(true);

  // Auth state (shared with portal_token)
  const [authToken, setAuthToken] = useState<string | null>(() => localStorage.getItem('portal_token'));
  const [authUser, setAuthUser] = useState<PortalUser | null>(() => {
    try {
      const raw = localStorage.getItem('portal_user');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [authMode, setAuthMode] = useState<'login' | 'register'>(() =>
    currentPath.startsWith('/register') ? 'register' : 'login'
  );

  // Login form
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Register form
  const [regSchoolName, setRegSchoolName] = useState('');
  const [regNpsn, setRegNpsn] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');

  // Authenticated Dashboard state
  const [activeTab, setActiveTab] = useState<'services' | 'invoices' | 'dns'>('services');
  const [services, setServices] = useState<WebHostService[]>([]);
  const [invoices, setInvoices] = useState<WebHostInvoice[]>([]);
  const [loadingOverview, setLoadingOverview] = useState(false);

  // Link/Claim service form
  const [claimCode, setClaimCode] = useState('');
  const [claimLoading, setClaimLoading] = useState(false);
  const [claimMsg, setClaimMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Quick verify invoice on Landing Page
  const [verifyInput, setVerifyInput] = useState('');

  useEffect(() => {
    if (currentPath.startsWith('/register')) setAuthMode('register');
    else if (currentPath.startsWith('/login')) setAuthMode('login');
  }, [currentPath]);

  useEffect(() => {
    const loadBrand = async () => {
      setLoadingPortal(true);
      try {
        const res = await axios.get('/api/public/brand-portal', {
          params: { productId: 'web-sekolah' }
        });
        if (res.data?.success && res.data?.data) {
          setPortalData(res.data.data);
          const b = res.data.data.branding;
          document.title = `${b.brandName || 'EDUHOSTA'} — ${b.tagline || 'Managed School Web Hosting'}`;
        } else {
          document.title = 'EDUHOSTA — Managed School Web Hosting & Cloud Portal';
        }
      } catch {
        document.title = 'EDUHOSTA — Managed School Web Hosting & Cloud Portal';
      } finally {
        setLoadingPortal(false);
      }
    };
    loadBrand();
  }, []);

  const loadWebhostOverview = useCallback(async () => {
    if (!localStorage.getItem('portal_token')) return;
    setLoadingOverview(true);
    try {
      const res = await portalClient.get('/api/portal/webhost-overview');
      if (res.data?.success && res.data?.data) {
        setServices(res.data.data.services || []);
        setInvoices(res.data.data.invoices || []);
        if (res.data.data.user) {
          setAuthUser(res.data.data.user);
          localStorage.setItem('portal_user', JSON.stringify(res.data.data.user));
        }
      }
    } catch (err: any) {
      if (err.response?.status === 401) {
        localStorage.removeItem('portal_token');
        localStorage.removeItem('portal_user');
        setAuthToken(null);
        setAuthUser(null);
      }
    } finally {
      setLoadingOverview(false);
    }
  }, []);

  useEffect(() => {
    if (isClientView && authToken) {
      loadWebhostOverview();
    }
  }, [isClientView, authToken, loadWebhostOverview]);

  const brand = portalData?.branding || {
    brandName: 'EDUHOSTA',
    legalName: 'EduHosta Cloud Services',
    tagline: 'Managed School Web Hosting & Cloud Portal',
    email: 'billing@eduhosta.id',
    website: 'https://eduhosta.id',
    primaryColor: '#059669',
    accentColor: '#10b981',
    paymentGatewayNote: 'Pembayaran resmi diproses melalui Payment Gateway TriPay (PT Trijaya Digital Grup).'
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginEmail.trim() || !loginPassword.trim()) {
      setAuthError('Email dan kata sandi wajib diisi.');
      return;
    }
    setAuthLoading(true);
    setAuthError(null);
    try {
      const res = await portalClient.post('/api/portal/auth/login', {
        email: loginEmail.trim(),
        password: loginPassword.trim()
      });
      if (res.data?.success && res.data?.token) {
        localStorage.setItem('portal_token', res.data.token);
        localStorage.setItem('portal_user', JSON.stringify(res.data.user));
        setAuthToken(res.data.token);
        setAuthUser(res.data.user);
        navigate('/portal');
      } else {
        setAuthError(res.data?.message || 'Login gagal.');
      }
    } catch (err: any) {
      setAuthError(err.response?.data?.message || 'Email atau kata sandi tidak sesuai.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!regSchoolName.trim() || !regEmail.trim() || !regPassword.trim()) {
      setAuthError('Nama sekolah, email, dan kata sandi wajib diisi.');
      return;
    }
    if (regPassword.trim().length < 6) {
      setAuthError('Kata sandi minimal 6 karakter.');
      return;
    }
    setAuthLoading(true);
    setAuthError(null);
    try {
      const res = await portalClient.post('/api/portal/auth/register', {
        has_npsn: Boolean(regNpsn.trim()),
        npsn: regNpsn.trim() || undefined,
        school_name: regSchoolName.trim(),
        phone: regPhone.trim() || undefined,
        email: regEmail.trim(),
        password: regPassword.trim()
      });
      if (res.data?.success && res.data?.token) {
        localStorage.setItem('portal_token', res.data.token);
        localStorage.setItem('portal_user', JSON.stringify(res.data.user));
        setAuthToken(res.data.token);
        setAuthUser(res.data.user);
        navigate('/portal');
      } else {
        setAuthError(res.data?.message || 'Pendaftaran gagal.');
      }
    } catch (err: any) {
      setAuthError(err.response?.data?.message || 'Gagal mendaftarkan akun sekolah.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('portal_token');
    localStorage.removeItem('portal_user');
    setAuthToken(null);
    setAuthUser(null);
    setServices([]);
    setInvoices([]);
    navigate('/portal');
  };

  const handleClaimService = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!claimCode.trim()) return;
    setClaimLoading(true);
    setClaimMsg(null);
    try {
      const res = await portalClient.post('/api/portal/webhost-claim', {
        code: claimCode.trim()
      });
      if (res.data?.success) {
        setClaimMsg({ type: 'success', text: res.data.message || 'Layanan berhasil ditautkan!' });
        setClaimCode('');
        loadWebhostOverview();
      } else {
        setClaimMsg({ type: 'error', text: res.data?.message || 'Gagal menautkan layanan.' });
      }
    } catch (err: any) {
      setClaimMsg({ type: 'error', text: err.response?.data?.message || 'Layanan tidak ditemukan.' });
    } finally {
      setClaimLoading(false);
    }
  };

  const handleQuickVerify = (e: React.FormEvent) => {
    e.preventDefault();
    const invNo = verifyInput.trim();
    if (!invNo) return;
    window.open(`/api/license/print-invoice/${encodeURIComponent(invNo)}`, '_blank', 'noopener,noreferrer');
  };

  const formatRupiah = (n: number) => `Rp ${Number(n || 0).toLocaleString('id-ID')}`;
  const activeServicesCount = services.filter(s => s.isActive).length;
  const unpaidInvoicesCount = invoices.filter(i => i.status !== 'paid' && i.status !== 'cancelled').length;
  const paidInvoicesCount = invoices.filter(i => i.status === 'paid').length;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex flex-col font-sans selection:bg-emerald-100 selection:text-emerald-900">
      {/* ── NAVBAR (LIGHT THEME) ── */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/90 shadow-xs">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="flex items-center gap-3 text-left group"
          >
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center text-white font-black text-base shadow-sm"
              style={{ background: `linear-gradient(135deg, ${brand.primaryColor}, ${brand.accentColor})` }}
            >
              <Globe className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm sm:text-base font-black tracking-wide text-slate-900 leading-none">
                {brand.brandName}
              </div>
              <div className="text-[11px] text-emerald-700 font-semibold tracking-wide mt-0.5">
                {brand.legalName}
              </div>
            </div>
          </button>

          <nav className="hidden md:flex items-center gap-7 text-xs font-semibold text-slate-600">
            <button
              type="button"
              onClick={() => navigate('/')}
              className={`hover:text-emerald-700 transition ${!isClientView ? 'text-emerald-700 font-bold' : ''}`}
            >
              Beranda
            </button>
            <button
              type="button"
              onClick={() => {
                navigate('/');
                setTimeout(() => document.getElementById('eduhosta-plans')?.scrollIntoView({ behavior: 'smooth' }), 60);
              }}
              className="hover:text-emerald-700 transition"
            >
              Paket Hosting
            </button>
            <button
              type="button"
              onClick={() => navigate('/portal')}
              className={`hover:text-emerald-700 transition ${isClientView ? 'text-emerald-700 font-bold' : ''}`}
            >
              Client Area
            </button>
          </nav>

          <div className="flex items-center gap-2">
            {authToken && isClientView ? (
              <button
                type="button"
                onClick={handleLogout}
                className="px-3.5 py-2 rounded-xl text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 flex items-center gap-1.5 transition"
              >
                <LogOut className="w-3.5 h-3.5" />
                Keluar
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigate(isClientView ? '/' : '/portal')}
                className="px-4 py-2 rounded-xl text-xs font-bold text-white flex items-center gap-1.5 shadow-sm transition hover:opacity-95"
                style={{ background: `linear-gradient(135deg, ${brand.primaryColor}, ${brand.accentColor})` }}
              >
                {isClientView ? 'Beranda' : authToken ? 'Dashboard Client' : 'Masuk Client Area'}
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* ── MAIN CONTENT ── */}
      <main className="flex-1">
        {!isClientView ? (
          /* ── LANDING PAGE (/) ── */
          <>
            <section className="relative overflow-hidden bg-gradient-to-b from-emerald-50/80 via-white to-slate-50 border-b border-slate-200/80">
              <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-22 relative z-10 text-center">
                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold mb-6 shadow-2xs">
                  <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                  <span>{brand.tagline}</span>
                </div>
                <h1 className="text-3xl sm:text-5xl font-black text-slate-900 tracking-tight max-w-3xl mx-auto leading-tight">
                  Cloud Web Hosting Terkelola untuk Website Resmi Sekolah
                </h1>
                <p className="text-slate-600 text-sm sm:text-base max-w-2xl mx-auto mt-5 leading-relaxed">
                  Infrastruktur web hosting berperforma tinggi dengan SSL otomatis, backup harian, proteksi keamanan, dan sinkronisasi portal akademik — lengkap dengan invoice elektronik terverifikasi TTE untuk kebutuhan SPJ BOS/RKAS.
                </p>

                <div className="flex flex-col sm:flex-row items-center justify-center gap-3 mt-8">
                  <button
                    type="button"
                    onClick={() => navigate('/portal')}
                    className="w-full sm:w-auto px-6 py-3.5 rounded-xl text-sm font-bold text-white flex items-center justify-center gap-2 shadow-md shadow-emerald-600/20 transition hover:opacity-95"
                    style={{ background: `linear-gradient(135deg, ${brand.primaryColor}, ${brand.accentColor})` }}
                  >
                    <LogIn className="w-4 h-4" />
                    Masuk Client Area
                  </button>
                  <a
                    href={`mailto:${brand.email}`}
                    className="w-full sm:w-auto px-6 py-3.5 rounded-xl text-sm font-bold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 shadow-xs flex items-center justify-center gap-2 transition"
                  >
                    <Mail className="w-4 h-4 text-emerald-600" />
                    Hubungi {brand.email}
                  </a>
                </div>
              </div>
            </section>

            {/* FEATURES */}
            <section className="max-w-6xl mx-auto px-4 sm:px-6 py-14">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <div className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-xs space-y-3 hover:border-emerald-300 transition">
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700">
                    <Lock className="w-5 h-5" />
                  </div>
                  <h3 className="text-base font-bold text-slate-900">SSL Otomatis &amp; Cloud SSD</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Dukungan penuh domain resmi <code className="text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded font-semibold">.sch.id</code> dengan sertifikat HTTPS otomatis, proteksi keamanan, dan kecepatan akses tinggi 24/7.
                  </p>
                </div>

                <div className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-xs space-y-3 hover:border-emerald-300 transition">
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700">
                    <Globe className="w-5 h-5" />
                  </div>
                  <h3 className="text-base font-bold text-slate-900">Portal Web Terintegrasi</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Website profil sekolah, berita, galeri, PPDB, dan informasi publik terkelola dalam satu infrastruktur cloud yang selalu diperbarui tanpa repot maintenance teknis.
                  </p>
                </div>

                <div className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-xs space-y-3 hover:border-emerald-300 transition">
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <h3 className="text-base font-bold text-slate-900">Invoice Resmi &amp; TTE Digital</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Setiap tagihan dilengkapi dokumen PDF resmi ber-QR TTE SHA-256 yang dapat diverifikasi auditor dan bendahara untuk pelaporan SPJ lembaga pendidikan.
                  </p>
                </div>
              </div>
            </section>

            {/* PLANS SECTION */}
            <section id="eduhosta-plans" className="max-w-6xl mx-auto px-4 sm:px-6 pb-14">
              <div className="text-center mb-8">
                <h2 className="text-2xl font-black text-slate-900">Paket Layanan Web Hosting</h2>
                <p className="text-xs text-slate-500 mt-1.5">
                  Skema berlangganan transparan khusus satuan pendidikan &amp; instansi sekolah.
                </p>
              </div>

              {loadingPortal ? (
                <div className="flex justify-center py-10 text-slate-500 text-xs items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
                  Memuat katalog paket...
                </div>
              ) : portalData && portalData.plans.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  {portalData.plans.map((pl) => (
                    <div
                      key={pl.id}
                      className="bg-white border border-slate-200 hover:border-emerald-400 rounded-2xl p-6 shadow-xs flex flex-col justify-between transition"
                    >
                      <div>
                        <div className="text-xs font-bold uppercase tracking-wider text-emerald-700">{pl.id}</div>
                        <h3 className="text-lg font-extrabold text-slate-900 mt-1">{pl.name}</h3>
                        <div className="mt-4 pb-4 border-b border-slate-100">
                          {pl.priceYearly > 0 ? (
                            <div>
                              <span className="text-2xl font-black text-slate-900">{formatRupiah(pl.priceYearly)}</span>
                              <span className="text-xs text-slate-500"> / tahun</span>
                            </div>
                          ) : (
                            <div>
                              <span className="text-2xl font-black text-slate-900">{formatRupiah(pl.priceMonthly || pl.priceOnetime)}</span>
                              <span className="text-xs text-slate-500"> / {pl.billingPeriod || 'paket'}</span>
                            </div>
                          )}
                        </div>
                        <ul className="mt-4 space-y-2.5 text-xs text-slate-600">
                          {(pl.features.length > 0 ? pl.features : [
                            'Managed Cloud SSD Web Hosting',
                            'Sertifikat SSL/HTTPS Otomatis',
                            'Backup Berkala & Monitoring 24/7',
                            'Invoice Resmi TTE Siap SPJ'
                          ]).map((feat, idx) => (
                            <li key={idx} className="flex items-start gap-2">
                              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                              <span>{feat}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                      <button
                        type="button"
                        onClick={() => navigate('/portal')}
                        className="mt-6 w-full py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-600 text-emerald-800 hover:text-white border border-emerald-200 hover:border-emerald-600 text-xs font-bold transition"
                      >
                        Masuk Client Area
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="max-w-xl mx-auto bg-white border border-slate-200 rounded-2xl p-6 shadow-xs text-center space-y-3">
                  <div className="text-sm font-bold text-slate-900">Paket Managed School Web Hosting (Tahunan)</div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Termasuk hosting cloud terkelola, SSL otomatis, dukungan domain <code className="text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded font-semibold">.sch.id</code>, backup berkala, dan invoice resmi SPJ. Hubungi tim billing kami di <strong className="text-emerald-700">{brand.email}</strong> untuk aktivasi sekolah baru.
                  </p>
                </div>
              )}
            </section>

            {/* QUICK INVOICE VERIFICATION */}
            <section className="max-w-3xl mx-auto px-4 sm:px-6 pb-16">
              <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-xs text-center space-y-4">
                <div className="inline-flex items-center gap-1.5 text-emerald-700 text-xs font-bold uppercase tracking-wider">
                  <QrCode className="w-4 h-4" />
                  Cek &amp; Unduh Dokumen Invoice
                </div>
                <h3 className="text-lg font-extrabold text-slate-900">Verifikasi Nomor Invoice Resmi {brand.brandName}</h3>
                <form onSubmit={handleQuickVerify} className="flex flex-col sm:flex-row gap-2.5 max-w-lg mx-auto">
                  <input
                    type="text"
                    value={verifyInput}
                    onChange={(e) => setVerifyInput(e.target.value)}
                    placeholder="Masukkan Nomor Invoice (misal: INV-...)"
                    className="flex-1 h-11 px-4 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 placeholder-slate-400 text-xs focus:border-emerald-600 focus:bg-white focus:outline-none font-mono"
                  />
                  <button
                    type="submit"
                    className="h-11 px-5 rounded-xl text-xs font-bold text-white flex items-center justify-center gap-1.5 shadow-sm transition hover:opacity-95 shrink-0"
                    style={{ background: `linear-gradient(135deg, ${brand.primaryColor}, ${brand.accentColor})` }}
                  >
                    <FileText className="w-4 h-4" />
                    Buka PDF Invoice
                  </button>
                </form>
              </div>
            </section>
          </>
        ) : !authToken ? (
          /* ── CLIENT AREA LOGIN / REGISTER SCREEN ── */
          <section className="max-w-md mx-auto px-4 py-12 sm:py-16">
            <div className="bg-white border border-slate-200 rounded-3xl p-7 sm:p-8 shadow-lg shadow-slate-200/60 space-y-6">
              <div className="text-center space-y-2">
                <div
                  className="mx-auto w-13 h-13 rounded-2xl flex items-center justify-center text-white shadow-md"
                  style={{ background: `linear-gradient(135deg, ${brand.primaryColor}, ${brand.accentColor})` }}
                >
                  <KeyRound className="w-6 h-6" />
                </div>
                <div className="inline-block px-3 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold uppercase tracking-wider">
                  Client Area {brand.brandName}
                </div>
                <h1 className="text-xl font-black text-slate-900">
                  {authMode === 'login' ? 'Masuk ke Akun Sekolah' : 'Daftar Akun Client Sekolah'}
                </h1>
                <p className="text-xs text-slate-500">
                  {authMode === 'login'
                    ? 'Kelola layanan web hosting, status SSL domain, dan unduh invoice SPJ sekolah Anda.'
                    : 'Buat akun untuk mengelola web hosting sekolah dan menautkan tagihan resmi.'}
                </p>
              </div>

              {/* Mode Switcher Tabs */}
              <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-xl border border-slate-200/80">
                <button
                  type="button"
                  onClick={() => { setAuthMode('login'); setAuthError(null); }}
                  className={`py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                    authMode === 'login'
                      ? 'bg-white text-emerald-700 shadow-xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <LogIn className="w-3.5 h-3.5" />
                  Masuk
                </button>
                <button
                  type="button"
                  onClick={() => { setAuthMode('register'); setAuthError(null); }}
                  className={`py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition ${
                    authMode === 'register'
                      ? 'bg-white text-emerald-700 shadow-xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  Daftar Baru
                </button>
              </div>

              {authError && (
                <div className="bg-rose-50 border border-rose-200 text-rose-700 px-3.5 py-2.5 rounded-xl flex items-start gap-2 text-xs font-medium">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
                  <span>{authError}</span>
                </div>
              )}

              {authMode === 'login' ? (
                <form onSubmit={handleLogin} className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">Email Instansi / Akun</label>
                    <input
                      type="email"
                      required
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="operator@sekolah.sch.id"
                      className="w-full h-11 px-3.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 placeholder-slate-400 text-xs focus:border-emerald-600 focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">Kata Sandi</label>
                    <input
                      type="password"
                      required
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full h-11 px-3.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 placeholder-slate-400 text-xs focus:border-emerald-600 focus:bg-white focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={authLoading}
                    className="w-full h-11 rounded-xl text-xs font-bold text-white flex items-center justify-center gap-2 shadow-md shadow-emerald-600/20 transition hover:opacity-95 disabled:opacity-60"
                    style={{ background: `linear-gradient(135deg, ${brand.primaryColor}, ${brand.accentColor})` }}
                  >
                    {authLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
                    Masuk ke Client Area
                  </button>
                </form>
              ) : (
                <form onSubmit={handleRegister} className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Nama Sekolah / Instansi</label>
                    <input
                      type="text"
                      required
                      value={regSchoolName}
                      onChange={(e) => setRegSchoolName(e.target.value)}
                      placeholder="Contoh: SMKN 1 Plered"
                      className="w-full h-10 px-3.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 placeholder-slate-400 text-xs focus:border-emerald-600 focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">NPSN (Opsional)</label>
                      <input
                        type="text"
                        value={regNpsn}
                        onChange={(e) => setRegNpsn(e.target.value)}
                        placeholder="202xxxxx"
                        className="w-full h-10 px-3 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 placeholder-slate-400 text-xs focus:border-emerald-600 focus:bg-white focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">No. WhatsApp</label>
                      <input
                        type="text"
                        value={regPhone}
                        onChange={(e) => setRegPhone(e.target.value)}
                        placeholder="08xxxxxxxxxx"
                        className="w-full h-10 px-3 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 placeholder-slate-400 text-xs focus:border-emerald-600 focus:bg-white focus:outline-none"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Email Resmi</label>
                    <input
                      type="email"
                      required
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      placeholder="operator@sekolah.sch.id"
                      className="w-full h-10 px-3.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 placeholder-slate-400 text-xs focus:border-emerald-600 focus:bg-white focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Kata Sandi (min. 6 karakter)</label>
                    <input
                      type="password"
                      required
                      minLength={6}
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full h-10 px-3.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 placeholder-slate-400 text-xs focus:border-emerald-600 focus:bg-white focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={authLoading}
                    className="w-full h-11 rounded-xl text-xs font-bold text-white flex items-center justify-center gap-2 shadow-md shadow-emerald-600/20 transition hover:opacity-95 disabled:opacity-60"
                    style={{ background: `linear-gradient(135deg, ${brand.primaryColor}, ${brand.accentColor})` }}
                  >
                    {authLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
                    Buat Akun &amp; Masuk
                  </button>
                </form>
              )}

              <div className="pt-4 border-t border-slate-100 text-center text-[11px] text-slate-500">
                Butuh bantuan akses akun? Hubungi{' '}
                <a href={`mailto:${brand.email}`} className="text-emerald-700 font-semibold hover:underline">
                  {brand.email}
                </a>
              </div>
            </div>
          </section>
        ) : (
          /* ── AUTHENTICATED CLIENT AREA DASHBOARD ── */
          <section className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
            {/* Welcome Header */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700 shrink-0">
                  <Building2 className="w-6 h-6" />
                </div>
                <div>
                  <div className="text-xs font-bold text-emerald-700 uppercase tracking-wider">Client Area Terverifikasi</div>
                  <h1 className="text-lg sm:text-xl font-black text-slate-900">
                    {authUser?.schoolName || authUser?.school_name || authUser?.name || 'Instansi Sekolah'}
                  </h1>
                  <div className="text-xs text-slate-500">
                    {authUser?.email}{authUser?.npsn ? ` • NPSN: ${authUser.npsn}` : ''}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={loadWebhostOverview}
                disabled={loadingOverview}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5 self-start sm:self-center transition"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingOverview ? 'animate-spin' : ''}`} />
                Muat Ulang
              </button>
            </div>

            {/* Summary KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs flex items-center justify-between">
                <div>
                  <div className="text-xs font-semibold text-slate-500">Layanan Hosting Aktif</div>
                  <div className="text-2xl font-black text-slate-900 mt-1">{activeServicesCount}</div>
                </div>
                <div className="w-11 h-11 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600">
                  <Server className="w-5 h-5" />
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs flex items-center justify-between">
                <div>
                  <div className="text-xs font-semibold text-slate-500">Tagihan Lunas (SPJ)</div>
                  <div className="text-2xl font-black text-emerald-700 mt-1">{paidInvoicesCount}</div>
                </div>
                <div className="w-11 h-11 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs flex items-center justify-between">
                <div>
                  <div className="text-xs font-semibold text-slate-500">Menunggu Pembayaran</div>
                  <div className="text-2xl font-black text-amber-600 mt-1">{unpaidInvoicesCount}</div>
                </div>
                <div className="w-11 h-11 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600">
                  <Receipt className="w-5 h-5" />
                </div>
              </div>
            </div>

            {/* Dashboard Navigation Tabs */}
            <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
              <button
                type="button"
                onClick={() => setActiveTab('services')}
                className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition ${
                  activeTab === 'services'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'bg-white text-slate-600 border border-slate-200 hover:border-emerald-300'
                }`}
              >
                <Server className="w-3.5 h-3.5" />
                Layanan Hosting ({services.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('invoices')}
                className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition ${
                  activeTab === 'invoices'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'bg-white text-slate-600 border border-slate-200 hover:border-emerald-300'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                Tagihan &amp; Invoice SPJ ({invoices.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('dns')}
                className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition ${
                  activeTab === 'dns'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'bg-white text-slate-600 border border-slate-200 hover:border-emerald-300'
                }`}
              >
                <Globe className="w-3.5 h-3.5" />
                Panduan Domain &amp; DNS
              </button>
            </div>

            {activeTab === 'services' && (
              <div className="space-y-5">
                {loadingOverview ? (
                  <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
                    Memuat layanan web hosting...
                  </div>
                ) : services.length === 0 ? (
                  <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-2">
                    <div className="text-sm font-bold text-slate-900">Belum Ada Layanan Hosting Tertaut</div>
                    <p className="text-xs text-slate-500 max-w-md mx-auto">
                      Jika sekolah Anda sudah memiliki layanan aktif di {brand.brandName}, tautkan menggunakan <strong>Kode Layanan</strong> atau <strong>Nomor Invoice</strong> di bawah ini.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {services.map((svc) => (
                      <div key={svc.id} className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
                          <div>
                            <div className="text-base font-extrabold text-slate-900">{svc.schoolName}</div>
                            <div className="text-xs text-slate-500 font-mono mt-0.5">
                              {svc.licenseKey} &bull; {svc.planName}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            <span
                              className={`px-3 py-1 rounded-full text-xs font-bold border flex items-center gap-1.5 ${
                                svc.isActive
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  : 'bg-amber-50 text-amber-700 border-amber-200'
                              }`}
                            >
                              {svc.isActive ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Clock className="w-3.5 h-3.5" />}
                              {svc.isActive ? 'AKTIF' : svc.status}
                            </span>
                            {svc.domain && (
                              <a
                                href={`https://${svc.domain}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 flex items-center gap-1 transition"
                              >
                                Buka Website
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                          <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3.5">
                            <div className="text-slate-500 font-semibold mb-1 flex items-center gap-1.5">
                              <Globe className="w-3.5 h-3.5 text-emerald-600" /> Domain Website
                            </div>
                            <div className="font-bold text-slate-900 font-mono truncate">{svc.domain || 'Belum ditautkan'}</div>
                          </div>
                          <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3.5">
                            <div className="text-slate-500 font-semibold mb-1 flex items-center gap-1.5">
                              <Lock className="w-3.5 h-3.5 text-emerald-600" /> Sertifikat SSL
                            </div>
                            <div className="font-bold text-emerald-700">
                              {svc.sslActive ? 'Aktif (Auto-Renew TLS)' : 'Menunggu Aktivasi'}
                            </div>
                          </div>
                          <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3.5">
                            <div className="text-slate-500 font-semibold mb-1 flex items-center gap-1.5">
                              <Calendar className="w-3.5 h-3.5 text-emerald-600" /> Masa Aktif Hingga
                            </div>
                            <div className="font-bold text-slate-900">{svc.expiresAt || '-'}</div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Link Existing Service Card */}
                <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-700 flex items-center gap-1.5">
                    <Link2 className="w-4 h-4" />
                    Tautkan Layanan Web Hosting Eksisting
                  </h3>
                  <form onSubmit={handleClaimService} className="flex flex-col sm:flex-row gap-2.5">
                    <input
                      type="text"
                      value={claimCode}
                      onChange={(e) => setClaimCode(e.target.value)}
                      placeholder="Masukkan Kode Layanan (WEBS-...) atau Nomor Invoice (INV-...)"
                      className="flex-1 h-10 px-3.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 placeholder-slate-400 text-xs focus:border-emerald-600 focus:bg-white focus:outline-none font-mono"
                    />
                    <button
                      type="submit"
                      disabled={claimLoading}
                      className="h-10 px-5 rounded-xl text-xs font-bold text-white flex items-center justify-center gap-1.5 transition hover:opacity-95 disabled:opacity-60 shrink-0"
                      style={{ background: `linear-gradient(135deg, ${brand.primaryColor}, ${brand.accentColor})` }}
                    >
                      {claimLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Link2 className="w-4 h-4" />}
                      Tautkan Layanan
                    </button>
                  </form>
                  {claimMsg && (
                    <div
                      className={`px-3.5 py-2.5 rounded-xl text-xs font-medium border ${
                        claimMsg.type === 'success'
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : 'bg-rose-50 text-rose-700 border-rose-200'
                      }`}
                    >
                      {claimMsg.text}
                    </div>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'invoices' && (
              <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
                <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                  <FileText className="w-4 h-4 text-emerald-600" />
                  Riwayat Tagihan &amp; Dokumen SPJ ({invoices.length})
                </h3>

                {invoices.length === 0 ? (
                  <div className="text-center py-8 text-xs text-slate-500">
                    Belum ada tagihan tercatat pada akun ini.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs text-slate-700">
                      <thead className="bg-slate-50 text-slate-500 uppercase font-bold border-b border-slate-200">
                        <tr>
                          <th className="py-3 px-4">No. Invoice</th>
                          <th className="py-3 px-4">Layanan</th>
                          <th className="py-3 px-4">Nominal</th>
                          <th className="py-3 px-4">Status</th>
                          <th className="py-3 px-4 text-right">Dokumen SPJ</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {invoices.map((inv) => (
                          <tr key={inv.invoiceNumber} className="hover:bg-slate-50/80 transition">
                            <td className="py-3 px-4 font-mono font-bold text-slate-900">{inv.invoiceNumber}</td>
                            <td className="py-3 px-4">{inv.planTitle}</td>
                            <td className="py-3 px-4 font-bold text-slate-900">{formatRupiah(inv.amount)}</td>
                            <td className="py-3 px-4">
                              <span
                                className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                                  inv.status === 'paid'
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                    : 'bg-amber-50 text-amber-700 border-amber-200'
                                }`}
                              >
                                {inv.status === 'paid' ? 'LUNAS' : inv.status.toUpperCase()}
                              </span>
                            </td>
                            <td className="py-3 px-4 text-right">
                              <div className="inline-flex items-center gap-2">
                                <a
                                  href={inv.pdfUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center gap-1 shadow-2xs transition"
                                >
                                  <Download className="w-3.5 h-3.5" />
                                  PDF
                                </a>
                                <a
                                  href={inv.verifyUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 font-bold flex items-center gap-1 transition"
                                >
                                  <QrCode className="w-3.5 h-3.5 text-emerald-600" />
                                  TTE
                                </a>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'dns' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-700 flex items-center gap-1.5">
                    <Globe className="w-4 h-4" />
                    Panduan Pointing Domain Sekolah (.sch.id)
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Untuk menghubungkan domain resmi sekolah Anda ke server hosting {brand.brandName}, arahkan CNAME/A record domain Anda sesuai instruksi aktivasi dari tim teknis kami, atau hubungi{' '}
                    <a href={`mailto:${brand.email}`} className="text-emerald-700 font-semibold underline">
                      {brand.email}
                    </a>{' '}
                    untuk bantuan konfigurasi DNS gratis.
                  </p>
                </div>

                <div className="bg-emerald-50/70 border border-emerald-200/80 rounded-2xl p-6 space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-800 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4" />
                    Informasi Pembayaran &amp; SPJ BOS/RKAS
                  </h3>
                  <p className="text-xs text-emerald-900/80 leading-relaxed">
                    {brand.paymentGatewayNote || 'Pembayaran resmi diproses melalui Payment Gateway TriPay (PT Trijaya Digital Grup).'} Seluruh invoice dilengkapi QR TTE yang dapat diverifikasi langsung oleh bendahara &amp; auditor sekolah.
                  </p>
                </div>
              </div>
            )}
          </section>
        )}
      </main>

      {/* ── FOOTER (LIGHT THEME) ── */}
      <footer className="border-t border-slate-200 bg-white py-8">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div>
            <strong className="text-slate-800">{brand.legalName}</strong> &bull; {brand.tagline}
            {brand.paymentGatewayNote && (
              <div className="text-[11px] text-slate-500 mt-1">{brand.paymentGatewayNote}</div>
            )}
          </div>
          <div className="flex items-center gap-4">
            <a href={`mailto:${brand.email}`} className="text-emerald-700 font-semibold hover:underline">
              {brand.email}
            </a>
            <span>&bull;</span>
            <span>&copy; {new Date().getFullYear()} {brand.brandName}</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
