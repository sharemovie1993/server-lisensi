import React, { useState } from 'react';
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
} from 'lucide-react';
import { formatRupiah, type EduHostaBranding, type EduHostaPlan } from './types';

interface EduHostaLandingProps {
  brand: EduHostaBranding;
  plans: EduHostaPlan[];
  loadingPlans: boolean;
  onOpenPortal: () => void;
  onOrderPlan: (planId: string) => void;
}

export default function EduHostaLanding({
  brand,
  plans,
  loadingPlans,
  onOpenPortal,
  onOrderPlan,
}: EduHostaLandingProps) {
  const [verifyInput, setVerifyInput] = useState('');

  const handleQuickVerify = (e: React.FormEvent) => {
    e.preventDefault();
    const invNo = verifyInput.trim();
    if (!invNo) return;
    window.open(`/api/license/print-invoice/${encodeURIComponent(invNo)}`, '_blank', 'noopener,noreferrer');
  };

  return (
    <>
      {/* Hero */}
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
        </div>
      </section>

      {/* Feature Cards */}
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

      {/* Plans */}
      <section id="eduhosta-plans" className="max-w-6xl mx-auto px-4 sm:px-6 pb-14">
        <div className="text-center mb-8">
          <h2 className="text-2xl font-black text-slate-900">Paket Layanan Web Hosting</h2>
          <p className="text-xs text-slate-500 mt-1.5">
            Skema berlangganan transparan khusus satuan pendidikan &amp; instansi sekolah.
          </p>
        </div>

        {loadingPlans ? (
          <div className="flex justify-center py-10 text-slate-500 text-xs items-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
            Memuat katalog paket...
          </div>
        ) : plans.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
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
                    {(pl.features.length > 0 ? pl.features : [
                      'Managed Cloud SSD Web Hosting',
                      'Sertifikat SSL/HTTPS Otomatis',
                      'Backup Berkala & Monitoring 24/7',
                      'Invoice Resmi TTE Siap SPJ',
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

      {/* Quick Verify */}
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
  );
}
