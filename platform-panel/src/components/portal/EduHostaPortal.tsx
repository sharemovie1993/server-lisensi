import React, { useEffect, useState } from 'react';
import axios from 'axios';
import {
  Globe,
  ShieldCheck,
  Server,
  FileText,
  Search,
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
  Calendar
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

interface ClientLookupResult {
  service: {
    licenseKey: string;
    schoolName: string;
    domain: string | null;
    planName: string;
    status: string;
    isActive: boolean;
    expiresAt: string;
    sslActive: boolean;
    lastHeartbeatAt: string | null;
  };
  invoices: Array<{
    invoiceNumber: string;
    planTitle: string;
    amount: number;
    status: string;
    paymentMethod: string;
    createdAt: string;
    paidAt: string | null;
    pdfUrl: string;
    verifyUrl: string;
  }>;
}

export default function EduHostaPortal({ currentPath, navigate }: EduHostaPortalProps) {
  const isClientView = currentPath.startsWith('/portal') || currentPath.startsWith('/client') || currentPath.startsWith('/login');

  const [portalData, setPortalData] = useState<BrandPortalData | null>(null);
  const [loadingPortal, setLoadingPortal] = useState(true);

  // Client lookup state
  const [lookupInput, setLookupInput] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [clientData, setClientData] = useState<ClientLookupResult | null>(null);

  // Quick verify invoice input
  const [verifyInput, setVerifyInput] = useState('');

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

  const brand = portalData?.branding || {
    brandName: 'EDUHOSTA',
    legalName: 'EduHosta Cloud Services',
    tagline: 'Managed School Web Hosting & Cloud Portal',
    email: 'billing@eduhosta.id',
    website: 'https://eduhosta.id',
    primaryColor: '#0f766e',
    accentColor: '#14b8a6',
    paymentGatewayNote: 'Pembayaran resmi diproses melalui Payment Gateway TriPay (PT Trijaya Digital Grup).'
  };

  const handleClientLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lookupInput.trim()) return;
    setLookupLoading(true);
    setLookupError(null);
    setClientData(null);
    try {
      const res = await axios.post('/api/public/brand-client-lookup', {
        query: lookupInput.trim(),
        productId: portalData?.product?.id || 'web-sekolah'
      });
      if (res.data?.success && res.data?.data) {
        setClientData(res.data.data);
      } else {
        setLookupError(res.data?.message || 'Data layanan tidak ditemukan.');
      }
    } catch (err: any) {
      setLookupError(err.response?.data?.message || 'Data layanan tidak ditemukan.');
    } finally {
      setLookupLoading(false);
    }
  };

  const handleQuickVerify = (e: React.FormEvent) => {
    e.preventDefault();
    const invNo = verifyInput.trim();
    if (!invNo) return;
    window.open(`/api/license/print-invoice/${encodeURIComponent(invNo)}`, '_blank', 'noopener,noreferrer');
  };

  const formatRupiah = (n: number) => `Rp ${Number(n || 0).toLocaleString('id-ID')}`;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-teal-500/30">
      {/* ── NAVBAR ── */}
      <header className="sticky top-0 z-30 bg-slate-950/85 backdrop-blur-md border-b border-slate-800/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="flex items-center gap-3 text-left group"
          >
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center text-white font-black text-base shadow-lg"
              style={{ background: `linear-gradient(135deg, ${brand.primaryColor}, ${brand.accentColor})` }}
            >
              <Globe className="w-5 h-5" />
            </div>
            <div>
              <div className="text-sm sm:text-base font-black tracking-wide text-white leading-none">
                {brand.brandName}
              </div>
              <div className="text-[10px] text-teal-400 font-semibold tracking-wide mt-0.5">
                {brand.legalName}
              </div>
            </div>
          </button>

          <nav className="hidden md:flex items-center gap-6 text-xs font-semibold text-slate-300">
            <button
              type="button"
              onClick={() => navigate('/')}
              className={`hover:text-teal-400 transition ${!isClientView ? 'text-teal-400' : ''}`}
            >
              Beranda
            </button>
            <button
              type="button"
              onClick={() => {
                navigate('/');
                setTimeout(() => document.getElementById('eduhosta-plans')?.scrollIntoView({ behavior: 'smooth' }), 60);
              }}
              className="hover:text-teal-400 transition"
            >
              Paket Hosting
            </button>
            <button
              type="button"
              onClick={() => navigate('/portal')}
              className={`hover:text-teal-400 transition ${isClientView ? 'text-teal-400' : ''}`}
            >
              Client Area &amp; SPJ
            </button>
          </nav>

          <button
            type="button"
            onClick={() => navigate(isClientView ? '/' : '/portal')}
            className="px-4 py-2 rounded-xl text-xs font-bold text-white flex items-center gap-1.5 shadow-lg transition hover:opacity-95"
            style={{ background: `linear-gradient(135deg, ${brand.primaryColor}, ${brand.accentColor})` }}
          >
            {isClientView ? 'Beranda' : 'Client Area'}
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* ── MAIN CONTENT ── */}
      <main className="flex-1">
        {!isClientView ? (
          <>
            {/* HERO SECTION */}
            <section className="relative overflow-hidden border-b border-slate-800/80">
              <div
                className="absolute inset-0 opacity-15 pointer-events-none"
                style={{
                  background: `radial-gradient(circle at 20% 20%, ${brand.accentColor}, transparent 55%), radial-gradient(circle at 80% 70%, ${brand.primaryColor}, transparent 55%)`
                }}
              />
              <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-24 relative z-10 text-center">
                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-teal-500/10 border border-teal-500/30 text-teal-300 text-xs font-bold mb-6">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{brand.tagline}</span>
                </div>
                <h1 className="text-3xl sm:text-5xl font-black text-white tracking-tight max-w-3xl mx-auto leading-tight">
                  Cloud Web Hosting Terkelola untuk Website Resmi Sekolah
                </h1>
                <p className="text-slate-400 text-sm sm:text-base max-w-2xl mx-auto mt-5 leading-relaxed">
                  Infrastruktur web hosting berperforma tinggi dengan SSL otomatis, backup harian, proteksi keamanan, dan sinkronisasi portal akademik — lengkap dengan invoice elektronik terverifikasi TTE untuk kebutuhan SPJ BOS/RKAS.
                </p>

                <div className="flex flex-col sm:flex-row items-center justify-center gap-3 mt-8">
                  <button
                    type="button"
                    onClick={() => navigate('/portal')}
                    className="w-full sm:w-auto px-6 py-3.5 rounded-xl text-sm font-bold text-white flex items-center justify-center gap-2 shadow-xl transition hover:opacity-95"
                    style={{ background: `linear-gradient(135deg, ${brand.primaryColor}, ${brand.accentColor})` }}
                  >
                    <Server className="w-4 h-4" />
                    Buka Client Area &amp; Cek Tagihan
                  </button>
                  <a
                    href={`mailto:${brand.email}`}
                    className="w-full sm:w-auto px-6 py-3.5 rounded-xl text-sm font-bold text-slate-200 bg-slate-900 hover:bg-slate-800 border border-slate-700 flex items-center justify-center gap-2 transition"
                  >
                    <Mail className="w-4 h-4 text-teal-400" />
                    Hubungi {brand.email}
                  </a>
                </div>
              </div>
            </section>

            {/* FEATURES */}
            <section className="max-w-6xl mx-auto px-4 sm:px-6 py-14">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-6 space-y-3">
                  <div className="w-10 h-10 rounded-xl bg-teal-500/15 border border-teal-500/30 flex items-center justify-center text-teal-400">
                    <Lock className="w-5 h-5" />
                  </div>
                  <h3 className="text-base font-bold text-white">SSL Otomatis &amp; Cloud SSD</h3>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Dukungan penuh domain resmi <code className="text-teal-300">.sch.id</code> dengan sertifikat HTTPS otomatis, proteksi Cloudflare, dan kecepatan akses tinggi 24/7.
                  </p>
                </div>

                <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-6 space-y-3">
                  <div className="w-10 h-10 rounded-xl bg-teal-500/15 border border-teal-500/30 flex items-center justify-center text-teal-400">
                    <Globe className="w-5 h-5" />
                  </div>
                  <h3 className="text-base font-bold text-white">Portal Web Terintegrasi</h3>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Website profil sekolah, berita, galeri, PPDB, dan informasi publik terkelola dalam satu infrastruktur cloud yang selalu diperbarui tanpa repot maintenance teknis.
                  </p>
                </div>

                <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-6 space-y-3">
                  <div className="w-10 h-10 rounded-xl bg-teal-500/15 border border-teal-500/30 flex items-center justify-center text-teal-400">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <h3 className="text-base font-bold text-white">Invoice Resmi &amp; TTE Digital</h3>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Setiap tagihan dilengkapi dokumen PDF resmi ber-QR TTE SHA-256 yang dapat diverifikasi auditor dan bendahara untuk pelaporan SPJ lembaga pendidikan.
                  </p>
                </div>
              </div>
            </section>

            {/* PLANS SECTION */}
            <section id="eduhosta-plans" className="max-w-6xl mx-auto px-4 sm:px-6 pb-14">
              <div className="text-center mb-8">
                <h2 className="text-2xl font-black text-white">Paket Layanan Web Hosting</h2>
                <p className="text-xs text-slate-400 mt-1.5">
                  Skema berlangganan transparan khusus satuan pendidikan &amp; instansi sekolah.
                </p>
              </div>

              {loadingPortal ? (
                <div className="flex justify-center py-10 text-slate-400 text-xs items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-teal-400" />
                  Memuat katalog paket...
                </div>
              ) : portalData && portalData.plans.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  {portalData.plans.map((pl) => (
                    <div
                      key={pl.id}
                      className="bg-slate-900 border border-slate-800 hover:border-teal-500/40 rounded-2xl p-6 flex flex-col justify-between transition"
                    >
                      <div>
                        <div className="text-xs font-bold uppercase tracking-wider text-teal-400">{pl.id}</div>
                        <h3 className="text-lg font-extrabold text-white mt-1">{pl.name}</h3>
                        <div className="mt-4 pb-4 border-b border-slate-800">
                          {pl.priceYearly > 0 ? (
                            <div>
                              <span className="text-2xl font-black text-white">{formatRupiah(pl.priceYearly)}</span>
                              <span className="text-xs text-slate-400"> / tahun</span>
                            </div>
                          ) : (
                            <div>
                              <span className="text-2xl font-black text-white">{formatRupiah(pl.priceMonthly || pl.priceOnetime)}</span>
                              <span className="text-xs text-slate-400"> / {pl.billingPeriod || 'paket'}</span>
                            </div>
                          )}
                        </div>
                        <ul className="mt-4 space-y-2 text-xs text-slate-300">
                          {(pl.features.length > 0 ? pl.features : [
                            'Managed Cloud SSD Web Hosting',
                            'Sertifikat SSL/HTTPS Otomatis',
                            'Backup Berkala & Monitoring 24/7',
                            'Invoice Resmi TTE Siap SPJ'
                          ]).map((feat, idx) => (
                            <li key={idx} className="flex items-start gap-2">
                              <CheckCircle2 className="w-4 h-4 text-teal-400 shrink-0 mt-0.5" />
                              <span>{feat}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                      <button
                        type="button"
                        onClick={() => navigate('/portal')}
                        className="mt-6 w-full py-2.5 rounded-xl bg-slate-800 hover:bg-teal-600 text-white text-xs font-bold transition"
                      >
                        Akses Client Area
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="max-w-xl mx-auto bg-slate-900 border border-slate-800 rounded-2xl p-6 text-center space-y-3">
                  <div className="text-sm font-bold text-white">Paket Managed School Web Hosting (Tahunan)</div>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Termasuk hosting cloud terkelola, SSL otomatis, dukungan domain <code className="text-teal-300">.sch.id</code>, backup berkala, dan invoice resmi SPJ. Hubungi tim billing kami di <strong className="text-teal-300">{brand.email}</strong> untuk aktivasi sekolah baru.
                  </p>
                </div>
              )}
            </section>

            {/* QUICK INVOICE VERIFICATION */}
            <section className="max-w-3xl mx-auto px-4 sm:px-6 pb-16">
              <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-6 sm:p-8 text-center space-y-4">
                <div className="inline-flex items-center gap-1.5 text-teal-400 text-xs font-bold uppercase tracking-wider">
                  <QrCode className="w-4 h-4" />
                  Cek &amp; Unduh Dokumen Invoice
                </div>
                <h3 className="text-lg font-extrabold text-white">Verifikasi Nomor Invoice Resmi {brand.brandName}</h3>
                <form onSubmit={handleQuickVerify} className="flex flex-col sm:flex-row gap-2.5 max-w-lg mx-auto">
                  <input
                    type="text"
                    value={verifyInput}
                    onChange={(e) => setVerifyInput(e.target.value)}
                    placeholder="Masukkan Nomor Invoice (misal: INV-...)"
                    className="flex-1 h-11 px-4 bg-slate-950 border border-slate-800 rounded-xl text-white text-xs focus:border-teal-500 focus:outline-none font-mono"
                  />
                  <button
                    type="submit"
                    className="h-11 px-5 rounded-xl text-xs font-bold text-white flex items-center justify-center gap-1.5 transition hover:opacity-95 shrink-0"
                    style={{ background: `linear-gradient(135deg, ${brand.primaryColor}, ${brand.accentColor})` }}
                  >
                    <FileText className="w-4 h-4" />
                    Buka PDF Invoice
                  </button>
                </form>
              </div>
            </section>
          </>
        ) : (
          /* ── CLIENT AREA VIEW (/portal, /client) ── */
          <section className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-6">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 sm:p-8 space-y-5">
              <div>
                <div className="inline-flex items-center gap-1.5 text-teal-400 text-xs font-bold uppercase tracking-wider mb-1">
                  <Server className="w-4 h-4" />
                  {brand.brandName} Client Area
                </div>
                <h1 className="text-xl sm:text-2xl font-black text-white">
                  Portal Layanan Web Hosting &amp; Tagihan Sekolah
                </h1>
                <p className="text-xs text-slate-400 mt-1">
                  Masukkan <strong>Kode Layanan</strong>, <strong>Domain Sekolah</strong> (mis. <code className="text-teal-300">smkn1contoh.sch.id</code>), atau <strong>Nomor Invoice</strong> untuk melihat status hosting dan mengunduh invoice SPJ.
                </p>
              </div>

              <form onSubmit={handleClientLookup} className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={lookupInput}
                    onChange={(e) => setLookupInput(e.target.value)}
                    placeholder="Contoh: WEBS-XXXX-XXXX, smkn1contoh.sch.id, atau INV-..."
                    className="w-full h-11 pl-10 pr-4 bg-slate-950 border border-slate-800 rounded-xl text-white text-xs focus:border-teal-500 focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={lookupLoading}
                  className="h-11 px-6 rounded-xl text-xs font-bold text-white flex items-center justify-center gap-2 transition hover:opacity-95 disabled:opacity-60 shrink-0"
                  style={{ background: `linear-gradient(135deg, ${brand.primaryColor}, ${brand.accentColor})` }}
                >
                  {lookupLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                  Cek Layanan
                </button>
              </form>

              {lookupError && (
                <div className="bg-rose-500/10 border border-rose-500/25 text-rose-300 px-4 py-3 rounded-xl flex items-center gap-2.5 text-xs">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{lookupError}</span>
                </div>
              )}
            </div>

            {clientData && (
              <div className="space-y-6">
                {/* Service Status Card */}
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
                    <div className="flex items-start gap-3">
                      <div className="w-11 h-11 rounded-xl bg-teal-500/15 border border-teal-500/30 flex items-center justify-center text-teal-400 shrink-0">
                        <Building2 className="w-5 h-5" />
                      </div>
                      <div>
                        <h2 className="text-lg font-extrabold text-white">{clientData.service.schoolName}</h2>
                        <div className="text-xs text-slate-400 font-mono mt-0.5">
                          ID Layanan: {clientData.service.licenseKey} &bull; {clientData.service.planName}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span
                        className={`px-3 py-1 rounded-full text-xs font-bold border flex items-center gap-1.5 ${
                          clientData.service.isActive
                            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                            : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                        }`}
                      >
                        {clientData.service.isActive ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Clock className="w-3.5 h-3.5" />}
                        {clientData.service.isActive ? 'HOSTING AKTIF' : clientData.service.status}
                      </span>
                      {clientData.service.domain && (
                        <a
                          href={`https://${clientData.service.domain}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-1 rounded-full text-xs font-bold bg-slate-800 hover:bg-slate-700 text-teal-300 border border-slate-700 flex items-center gap-1 transition"
                        >
                          Buka Web
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                    <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-4">
                      <div className="text-slate-500 font-semibold mb-1 flex items-center gap-1.5">
                        <Globe className="w-3.5 h-3.5 text-teal-400" /> Domain Website
                      </div>
                      <div className="font-bold text-white font-mono truncate">
                        {clientData.service.domain || 'Belum ditautkan'}
                      </div>
                    </div>

                    <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-4">
                      <div className="text-slate-500 font-semibold mb-1 flex items-center gap-1.5">
                        <Lock className="w-3.5 h-3.5 text-teal-400" /> Sertifikat SSL / HTTPS
                      </div>
                      <div className="font-bold text-emerald-400">
                        {clientData.service.sslActive ? 'Aktif (Auto-Renew TLS)' : 'Menunggu Aktivasi Domain'}
                      </div>
                    </div>

                    <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-4">
                      <div className="text-slate-500 font-semibold mb-1 flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-teal-400" /> Masa Aktif Hingga
                      </div>
                      <div className="font-bold text-white">
                        {clientData.service.expiresAt || '-'}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Invoices Table */}
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                      <FileText className="w-4 h-4 text-teal-400" />
                      Riwayat Tagihan &amp; Dokumen SPJ ({clientData.invoices.length})
                    </h3>
                  </div>

                  {clientData.invoices.length === 0 ? (
                    <div className="text-center py-8 text-xs text-slate-500">
                      Belum ada tagihan tercatat untuk layanan ini.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs text-slate-300">
                        <thead className="bg-slate-950/80 text-slate-400 uppercase font-bold border-b border-slate-800">
                          <tr>
                            <th className="py-3 px-4">No. Invoice</th>
                            <th className="py-3 px-4">Layanan</th>
                            <th className="py-3 px-4">Nominal</th>
                            <th className="py-3 px-4">Status</th>
                            <th className="py-3 px-4 text-right">Dokumen SPJ</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/60">
                          {clientData.invoices.map((inv) => (
                            <tr key={inv.invoiceNumber} className="hover:bg-slate-800/30 transition">
                              <td className="py-3 px-4 font-mono font-bold text-white">{inv.invoiceNumber}</td>
                              <td className="py-3 px-4">{inv.planTitle}</td>
                              <td className="py-3 px-4 font-bold text-white">{formatRupiah(inv.amount)}</td>
                              <td className="py-3 px-4">
                                <span
                                  className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                                    inv.status === 'paid'
                                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                                      : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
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
                                    className="px-2.5 py-1.5 rounded-lg bg-teal-600/20 hover:bg-teal-600/30 text-teal-300 border border-teal-500/30 font-bold flex items-center gap-1 transition"
                                  >
                                    <Download className="w-3.5 h-3.5" />
                                    PDF
                                  </a>
                                  <a
                                    href={inv.verifyUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-bold flex items-center gap-1 transition"
                                  >
                                    <QrCode className="w-3.5 h-3.5" />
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
              </div>
            )}

            {/* DNS Guide for School Operators */}
            <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-6 space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-teal-400">
                Panduan Pointing Domain Sekolah (.sch.id)
              </h3>
              <p className="text-xs text-slate-400 leading-relaxed">
                Untuk menghubungkan domain resmi sekolah Anda ke server hosting {brand.brandName}, arahkan CNAME/A record domain Anda sesuai instruksi aktivasi dari tim teknis kami, atau hubungi{' '}
                <a href={`mailto:${brand.email}`} className="text-teal-300 underline">
                  {brand.email}
                </a>{' '}
                untuk bantuan konfigurasi DNS gratis.
              </p>
            </div>
          </section>
        )}
      </main>

      {/* ── FOOTER ── */}
      <footer className="border-t border-slate-800/80 bg-slate-950 py-8">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div>
            <strong className="text-slate-300">{brand.legalName}</strong> &bull; {brand.tagline}
            {brand.paymentGatewayNote && (
              <div className="text-[11px] text-slate-500 mt-1">{brand.paymentGatewayNote}</div>
            )}
          </div>
          <div className="flex items-center gap-4">
            <a href={`mailto:${brand.email}`} className="hover:text-teal-400 transition">{brand.email}</a>
            <span>&bull;</span>
            <span>&copy; {new Date().getFullYear()} {brand.brandName}</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
