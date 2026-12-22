import React, { useEffect, useState } from 'react';
import { ArrowRight, LogOut, MapPin, Mail, Phone, Building2, ShieldCheck, X } from 'lucide-react';
import type { EduHostaBranding } from './types';

interface EduHostaShellProps {
  brand: EduHostaBranding;
  isClientView: boolean;
  isAuthenticated: boolean;
  navigate: (path: string) => void;
  onLogout: () => void;
  children: React.ReactNode;
}

export default function EduHostaShell({
  brand,
  isClientView,
  isAuthenticated,
  navigate,
  onLogout,
  children,
}: EduHostaShellProps) {
  const [legalModal, setLegalModal] = useState<'sla' | 'privacy' | null>(null);

  useEffect(() => {
    const link =
      (document.getElementById('app-favicon') as HTMLLinkElement | null) ||
      (document.querySelector("link[rel~='icon']") as HTMLLinkElement | null);
    if (link) {
      link.type = 'image/png';
      link.href = '/eduhosta-favicon.png';
    }
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex flex-col font-sans selection:bg-emerald-100 selection:text-emerald-900">
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/90 shadow-xs">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <button
            type="button"
            onClick={() => navigate('/')}
            className="flex items-center gap-3 text-left group"
          >
            <img
              src="/eduhosta-logo.png"
              alt={brand.brandName}
              className="h-9 w-auto object-contain"
            />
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
            {isAuthenticated && isClientView ? (
              <button
                type="button"
                onClick={onLogout}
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
                {isClientView ? 'Beranda' : isAuthenticated ? 'Dashboard Client' : 'Masuk Client Area'}
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-slate-200 bg-white pt-10 pb-8">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 text-xs text-slate-600">
            <div className="md:col-span-5 space-y-2.5">
              <img src="/eduhosta-logo.png" alt={brand.brandName} className="h-7 w-auto object-contain" />
              <p className="text-[11px] text-slate-500 leading-relaxed">
                Layanan Managed School Web Hosting &amp; pengelolaan domain <code className="font-mono text-emerald-700">.sch.id</code> yang dikelola secara resmi oleh{' '}
                <strong className="text-slate-800">PT Baraya Teknologi Indonesia</strong>.
              </p>
              {brand.paymentGatewayNote && (
                <div className="text-[11px] text-slate-500 flex items-start gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                  <span>{brand.paymentGatewayNote}</span>
                </div>
              )}
            </div>

            <div className="md:col-span-4 space-y-2">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-800">
                Identitas Pengelola &amp; Kontak
              </div>
              <div className="flex items-start gap-2 text-[11px] text-slate-600">
                <Building2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  PT Baraya Teknologi Indonesia
                  {brand.npwp ? ` • NPWP ${brand.npwp}` : ''}
                </span>
              </div>
              <div className="flex items-start gap-2 text-[11px] text-slate-600">
                <MapPin className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                <span>Jl. Cibogo Girang, Plered, Kab. Purwakarta, Jawa Barat 41162</span>
              </div>
              <div className="flex items-center gap-2 text-[11px] text-slate-600">
                <Mail className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <a href={`mailto:${brand.email}`} className="text-emerald-700 font-semibold hover:underline">
                  {brand.email}
                </a>
              </div>
              <div className="flex items-center gap-2 text-[11px] text-slate-600">
                <Phone className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <a
                  href="https://wa.me/6287779937341"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-emerald-700 font-semibold"
                >
                  0877-7993-7341 (Support &amp; Billing)
                </a>
              </div>
            </div>

            <div className="md:col-span-3 space-y-2">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-800">
                Legalitas &amp; Dokumen
              </div>
              <div className="flex flex-col items-start gap-1.5 text-[11px]">
                <button
                  type="button"
                  onClick={() => setLegalModal('sla')}
                  className="text-slate-600 hover:text-emerald-700 font-medium hover:underline"
                >
                  Ketentuan Layanan &amp; SLA (99,9%)
                </button>
                <button
                  type="button"
                  onClick={() => setLegalModal('privacy')}
                  className="text-slate-600 hover:text-emerald-700 font-medium hover:underline"
                >
                  Kebijakan Privasi &amp; Keamanan Data
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/portal')}
                  className="text-slate-600 hover:text-emerald-700 font-medium hover:underline"
                >
                  Client Area &amp; Arsip Invoice SPJ
                </button>
              </div>
            </div>
          </div>

          <div className="pt-5 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-slate-400">
            <span>&copy; {new Date().getFullYear()} {brand.brandName} — {brand.legalName}. Seluruh hak cipta dilindungi.</span>
            <span>Dokumen elektronik sah sesuai UU ITE No. 11/2008.</span>
          </div>
        </div>
      </footer>

      {/* Legal / SLA Modal */}
      {legalModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-lg max-h-[85vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-slate-900">
                {legalModal === 'sla' ? 'Ketentuan Layanan & Komitmen SLA' : 'Kebijakan Privasi & Keamanan Data'}
              </h3>
              <button
                type="button"
                onClick={() => setLegalModal(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-6 overflow-y-auto text-xs text-slate-600 space-y-3 leading-relaxed">
              {legalModal === 'sla' ? (
                <>
                  <p>
                    Layanan <strong>{brand.brandName}</strong> dikelola oleh <strong>PT Baraya Teknologi Indonesia</strong> untuk menyediakan infrastruktur Managed Cloud Web Hosting, pengelolaan domain resmi <code className="font-mono">.sch.id</code>, sertifikat SSL/HTTPS otomatis, dan pemeliharaan server bagi satuan pendidikan.
                  </p>
                  <p>
                    <strong>1. Komitmen Uptime (SLA 99,9%):</strong> Kami menjaga ketersediaan server 24/7 dengan pemantauan berkala dan backup harian otomatis.
                  </p>
                  <p>
                    <strong>2. Pembayaran &amp; Dokumen SPJ:</strong> Seluruh transaksi diproses melalui Payment Gateway resmi TriPay (PT Trijaya Digital Grup). Invoice PDF dilengkapi QR Verifikasi TTE SHA-256 untuk keperluan administrasi dan audit SPJ BOS/RKAS.
                  </p>
                  <p>
                    <strong>3. Masa Aktif &amp; Perpanjangan:</strong> Masa aktif layanan berlaku 365 hari sejak pembayaran terverifikasi lunas dan dapat diperpanjang melalui Client Area atau link pembayaran resmi.
                  </p>
                </>
              ) : (
                <>
                  <p>
                    <strong>PT Baraya Teknologi Indonesia</strong> berkomitmen melindungi data institusi sekolah, kontak operator, domain, serta riwayat tagihan pada platform <strong>{brand.brandName}</strong>.
                  </p>
                  <p>
                    <strong>1. Penggunaan Data:</strong> Data sekolah (Nama Sekolah, NPSN, Domain, Email, dan Nomor Telepon) hanya digunakan untuk aktivasi layanan hosting, pendaftaran/perpanjangan domain <code className="font-mono">.sch.id</code>, penerbitan invoice SPJ, dan dukungan teknis.
                  </p>
                  <p>
                    <strong>2. Keamanan Transaksi:</strong> EduHosta tidak menyimpan kredensial perbankan pelanggan. Seluruh pembayaran diproses terenkripsi oleh Payment Gateway TriPay yang berizin resmi.
                  </p>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
