import React, { useState } from 'react';
import axios from 'axios';
import {
  Globe,
  ShieldCheck,
  FileText,
  CheckCircle2,
  Lock,
  QrCode,
  Mail,
  Loader2,
  Sparkles,
  LogIn,
  Server,
  CreditCard,
  Clock,
  Search,
  AlertCircle,
  ArrowRight,
} from 'lucide-react';
import { formatRupiah, type EduHostaBranding, type EduHostaPlan } from './types';

interface DomainCheckResult {
  domain: string;
  tld: string;
  available: boolean;
  status: 'AVAILABLE' | 'REGISTERED' | 'UNKNOWN';
  message: string;
  source: string;
  requiresPandiDocs: boolean;
  pandiDocs: string[];
}

interface EduHostaLandingProps {
  brand: EduHostaBranding;
  plans: EduHostaPlan[];
  loadingPlans: boolean;
  onOpenPortal: () => void;
  onOrderPlan: (planId: string, domain?: string) => void;
}

export default function EduHostaLanding({
  brand,
  plans,
  loadingPlans,
  onOpenPortal,
  onOrderPlan,
}: EduHostaLandingProps) {
  const [verifyInput, setVerifyInput] = useState('');
  const [domainQuery, setDomainQuery] = useState('');
  const [domainTld, setDomainTld] = useState<'sch.id' | 'id' | 'my.id' | 'com'>('sch.id');
  const [checkingDomain, setCheckingDomain] = useState(false);
  const [domainResult, setDomainResult] = useState<DomainCheckResult | null>(null);
  const [domainError, setDomainError] = useState<string | null>(null);

  const handleDomainCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = domainQuery.trim();
    if (!cleaned) return;
    setCheckingDomain(true);
    setDomainError(null);
    setDomainResult(null);
    try {
      const res = await axios.get('/api/public/domain-check', {
        params: { domain: cleaned, tld: domainTld },
      });
      if (res.data?.success && res.data?.data) {
        setDomainResult(res.data.data);
      } else {
        setDomainError(res.data?.message || 'Gagal memeriksa ketersediaan domain.');
      }
    } catch (err: any) {
      setDomainError(err.response?.data?.message || 'Gagal memeriksa domain. Periksa format nama domain Anda.');
    } finally {
      setCheckingDomain(false);
    }
  };

  const handleQuickVerify = (e: React.FormEvent) => {
    e.preventDefault();
    const invNo = verifyInput.trim();
    if (!invNo) return;
    window.open(`/api/license/print-invoice/${encodeURIComponent(invNo)}`, '_blank', 'noopener,noreferrer');
  };

  const defaultFeatures = [
    'Managed Cloud SSD Web Hosting',
    'Sertifikat SSL/HTTPS Otomatis',
    'Backup Berkala & Monitoring 24/7',
    'Invoice Resmi TTE Siap SPJ',
  ];

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-b from-emerald-50/80 via-white to-slate-50 border-b border-slate-200/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-20 relative z-10 text-center">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold mb-6 shadow-2xs">
            <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
            <span>{brand.tagline}</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-black text-slate-900 tracking-tight max-w-3xl mx-auto leading-tight">
            Cloud Web Hosting Terkelola untuk Website Resmi Sekolah
          </h1>
          <p className="text-slate-600 text-sm sm:text-base max-w-2xl mx-auto mt-5 leading-relaxed">
            Infrastruktur web hosting berperforma tinggi dengan domain <code className="text-emerald-700 font-semibold">.sch.id</code>, SSL otomatis, backup harian, dan pemeliharaan server terkelola — lengkap dengan invoice elektronik terverifikasi TTE untuk kebutuhan SPJ BOS/RKAS.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 mt-8">
            <button
              type="button"
              onClick={onOpenPortal}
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

          {/* Real-Time Free Domain Availability Checker (PANDI RDAP) */}
          <div className="max-w-2xl mx-auto mt-10 bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-lg shadow-emerald-900/5 text-left">
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <span className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
                <Globe className="w-4 h-4 text-emerald-600" />
                Cek Ketersediaan Domain Sekolah (.sch.id)
              </span>
              <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                Real-Time PANDI
              </span>
            </div>
            <form onSubmit={handleDomainCheck} className="flex flex-col sm:flex-row gap-2">
              <div className="flex-1 flex items-center bg-slate-50 border border-slate-300 rounded-xl overflow-hidden focus-within:border-emerald-600 focus-within:bg-white transition">
                <input
                  type="text"
                  value={domainQuery}
                  onChange={(e) => setDomainQuery(e.target.value)}
                  placeholder="Contoh: smkn1contoh atau smkn1contoh.sch.id"
                  className="flex-1 h-11 px-3.5 bg-transparent text-slate-900 font-mono text-xs sm:text-sm focus:outline-none min-w-0"
                />
                {!domainQuery.includes('.') && (
                  <select
                    value={domainTld}
                    onChange={(e) => setDomainTld(e.target.value as any)}
                    className="h-11 px-2.5 bg-slate-100 border-l border-slate-200 text-emerald-800 font-mono font-bold text-xs focus:outline-none"
                  >
                    <option value="sch.id">.sch.id</option>
                    <option value="id">.id</option>
                    <option value="my.id">.my.id</option>
                    <option value="com">.com</option>
                  </select>
                )}
              </div>
              <button
                type="submit"
                disabled={checkingDomain || !domainQuery.trim()}
                className="h-11 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 transition shrink-0"
              >
                {checkingDomain ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                <span>Cek Domain</span>
              </button>
            </form>

            {domainError && (
              <div className="mt-3 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{domainError}</span>
              </div>
            )}

            {domainResult && (
              <div
                className={`mt-3 p-3.5 rounded-xl border space-y-2.5 ${
                  domainResult.available
                    ? 'bg-emerald-50/80 border-emerald-200'
                    : 'bg-amber-50/80 border-amber-200'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono font-extrabold text-sm text-slate-900">{domainResult.domain}</span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                          domainResult.available
                            ? 'bg-emerald-600 text-white'
                            : 'bg-amber-600 text-white'
                        }`}
                      >
                        {domainResult.available ? 'Tersedia' : 'Sudah Terdaftar'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600">{domainResult.message}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOrderPlan(plans[0]?.id || '', domainResult.domain)}
                    className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition shrink-0"
                  >
                    <span>{domainResult.available ? 'Pesan Hosting + Domain' : 'Gunakan Domain Ini'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {domainResult.available && domainResult.requiresPandiDocs && domainResult.pandiDocs.length > 0 && (
                  <div className="pt-2 border-t border-emerald-200/80 text-[11px] text-emerald-900">
                    <span className="font-bold">Syarat Pendaftaran Resmi PANDI (.sch.id):</span>{' '}
                    {domainResult.pandiDocs.join(' • ')}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Feature Cards */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 py-14">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-xs space-y-3 hover:border-emerald-300 transition">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700">
              <Lock className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-slate-900">SSL Otomatis &amp; Cloud NVMe</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Dukungan penuh domain resmi <code className="text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded font-semibold">.sch.id</code> dengan sertifikat HTTPS otomatis, proteksi keamanan, dan target uptime 99,9% terkelola 24/7.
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
              Setiap tagihan dilengkapi dokumen PDF resmi ber-QR TTE SHA-256 yang dapat diverifikasi auditor dan bendahara untuk pelaporan SPJ BOS/RKAS.
            </p>
          </div>
        </div>
      </section>

      {/* Plans */}
      <section id="eduhosta-plans" className="max-w-6xl mx-auto px-4 sm:px-6 pb-14">
        <div className="text-center mb-8">
          <h2 className="text-2xl font-black text-slate-900">Paket Layanan Web Hosting</h2>
          <p className="text-xs text-slate-500 mt-1.5">
            Harga katalog resmi &amp; transparan khusus satuan pendidikan dan instansi sekolah.
          </p>
        </div>

        {loadingPlans ? (
          <div className="flex justify-center py-10 text-slate-500 text-xs items-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
            Memuat katalog paket...
          </div>
        ) : plans.length === 1 ? (
          /* Centered Executive 2-Column Featured Plan Card */
          (() => {
            const pl = plans[0];
            const feats = pl.features.length > 0 ? pl.features : defaultFeatures;
            return (
              <div className="max-w-4xl mx-auto bg-white border border-emerald-200 rounded-2xl shadow-sm overflow-hidden">
                <div className="grid grid-cols-1 md:grid-cols-12">
                  <div className="md:col-span-5 bg-gradient-to-br from-emerald-50/90 via-teal-50/50 to-white p-7 sm:p-8 flex flex-col justify-between border-b md:border-b-0 md:border-r border-emerald-100">
                    <div>
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-extrabold uppercase tracking-wider">
                        <ShieldCheck className="w-3 h-3" />
                        Paket Resmi Sekolah
                      </span>
                      <h3 className="text-xl font-black text-slate-900 mt-3 leading-snug">{pl.name}</h3>
                      <div className="mt-5 pb-4 border-b border-emerald-200/70">
                        <div className="text-3xl font-black text-slate-900 tracking-tight">
                          {formatRupiah(pl.priceYearly || pl.priceMonthly || pl.priceOnetime)}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          per tahun &bull; {brand.isPkp ? `Belum termasuk PPN ${brand.ppnRate ?? 11}%` : 'Non-PKP (Tanpa PPN)'}
                        </div>
                      </div>
                      <div className="mt-4 flex items-center gap-2 text-[11px] text-emerald-800 font-semibold">
                        <Clock className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span>Komitmen Uptime SLA 99,9% &amp; Support Prioritas</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onOrderPlan(pl.id)}
                      className="mt-6 w-full py-3 rounded-xl text-xs font-bold text-white shadow-md shadow-emerald-600/20 transition hover:opacity-95"
                      style={{ background: `linear-gradient(135deg, ${brand.primaryColor}, ${brand.accentColor})` }}
                    >
                      Pesan Sekarang
                    </button>
                  </div>

                  <div className="md:col-span-7 p-7 sm:p-8 flex flex-col justify-center">
                    <div className="text-xs font-extrabold uppercase tracking-wider text-slate-400 mb-4">
                      Fasilitas yang Termasuk dalam Paket
                    </div>
                    <ul className="space-y-3 text-xs text-slate-700">
                      {feats.map((feat, idx) => (
                        <li key={idx} className="flex items-start gap-2.5">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                          <span className="leading-relaxed">{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            );
          })()
        ) : plans.length > 0 ? (
          <div className={`grid grid-cols-1 ${plans.length === 2 ? 'md:grid-cols-2 max-w-4xl mx-auto' : 'md:grid-cols-3'} gap-5`}>
            {plans.map((pl) => (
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
                    {(pl.features.length > 0 ? pl.features : defaultFeatures).map((feat, idx) => (
                      <li key={idx} className="flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <button
                  type="button"
                  onClick={() => onOrderPlan(pl.id)}
                  className="mt-6 w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition"
                >
                  Pesan Sekarang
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

      {/* Alur Layanan & SLA Strip */}
      <section className="max-w-5xl mx-auto px-4 sm:px-6 pb-14">
        <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-xs">
          <div className="text-center mb-6">
            <h3 className="text-lg font-extrabold text-slate-900">Alur Layanan &amp; Standar Operasional (SLA)</h3>
            <p className="text-xs text-slate-500 mt-1">
              Transparan dari pemesanan hingga dokumentasi SPJ sekolah.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
                <Globe className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs font-bold text-slate-900">1. Order &amp; Registrasi Domain</div>
                <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                  Sekolah memilih paket dan mendaftarkan domain resmi <code className="font-mono">.sch.id</code> melalui Client Area.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
                <CreditCard className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs font-bold text-slate-900">2. Pembayaran Resmi Gateway</div>
                <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                  Bendahara membayar via Virtual Account Bank / QRIS (TriPay) menggunakan link bayar resmi tanpa perlu login.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
                <Server className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs font-bold text-slate-900">3. Aktivasi &amp; Maintenance 1 Tahun</div>
                <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                  Hosting, SSL, backup harian, dan PDF Invoice Lunas ber-QR TTE aktif otomatis selama 365 hari penuh.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Quick Verify */}
      <section className="max-w-3xl mx-auto px-4 sm:px-6 pb-16">
        <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-xs text-center space-y-4">
          <div className="inline-flex items-center gap-1.5 text-emerald-700 text-xs font-bold uppercase tracking-wider">
            <QrCode className="w-4 h-4" />
            Verifikasi Dokumen SPJ &amp; Auditor
          </div>
          <h3 className="text-lg font-extrabold text-slate-900">Cek &amp; Unduh Invoice Resmi {brand.brandName}</h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Masukkan nomor invoice untuk mengecek status pembayaran dan mengunduh salinan resmi PDF bertanda tangan elektronik.
          </p>
          <form onSubmit={handleQuickVerify} className="flex flex-col sm:flex-row gap-2.5 max-w-lg mx-auto">
            <input
              type="text"
              value={verifyInput}
              onChange={(e) => setVerifyInput(e.target.value)}
              placeholder="Masukkan Nomor Invoice (misal: INV-EDH-...)"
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
  );
}
