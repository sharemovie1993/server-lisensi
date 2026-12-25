import React, { useEffect } from 'react';
import { ArrowRight, LogOut, MapPin, Mail, Phone, Building2, ShieldCheck } from 'lucide-react';
import type { EduHostaBranding } from './types';

interface EduHostaShellProps {
  brand: EduHostaBranding;
  isClientView: boolean;
  isAuthenticated: boolean;
  navigate: (path: string) => void;
  onLogout: () => void;
  hideFooter?: boolean;
  children: React.ReactNode;
}

export default function EduHostaShell({
  brand,
  isClientView,
  isAuthenticated,
  navigate,
  onLogout,
  hideFooter = false,
  children,
}: EduHostaShellProps) {
  const isBarayaBrand = !String(brand?.brandName || '').toUpperCase().includes('EDUHOSTA');

  useEffect(() => {
    const link =
      (document.getElementById('app-favicon') as HTMLLinkElement | null) ||
      (document.querySelector("link[rel~='icon']") as HTMLLinkElement | null);
    if (link) {
      link.type = 'image/png';
      link.href = isBarayaBrand ? '/baraya-logo.png' : '/eduhosta-favicon.png';
    }
    if (isBarayaBrand && hideFooter) {
      document.title = `Pembayaran Online Resmi — ${brand.legalName || 'PT Baraya Teknologi Indonesia'}`;
    }
  }, [isBarayaBrand, hideFooter, brand.legalName]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex flex-col font-sans selection:bg-blue-100 selection:text-blue-900">
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-slate-200/90 shadow-xs">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          {isBarayaBrand ? (
            <a
              href="https://barayateknologi.id"
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-3 text-left group"
            >
              <img
                src="/baraya-logo.png"
                alt={brand.brandName || 'PT Baraya Teknologi Indonesia'}
                className="h-9 w-auto object-contain"
              />
              <div className="leading-tight">
                <div className="text-sm font-black tracking-tight text-slate-900">
                  {brand.brandName || 'BARAYA TEKNOLOGI'}
                </div>
                <div className="text-[11px] font-medium text-slate-500">
                  {brand.legalName || 'PT Baraya Teknologi Indonesia'}
                </div>
              </div>
            </a>
          ) : (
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
          )}

          {!isBarayaBrand && (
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
          )}

          <div className="flex items-center gap-2">
            {isBarayaBrand ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                <ShieldCheck className="w-3.5 h-3.5 text-orange-500" />
                Portal Pembayaran Resmi
              </span>
            ) : isAuthenticated && isClientView ? (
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

      {!hideFooter && (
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
                <a
                  href="/terms"
                  className="text-slate-600 hover:text-emerald-700 font-medium hover:underline"
                >
                  Ketentuan Layanan &amp; SLA (99,9%)
                </a>
                <a
                  href="/privacy"
                  className="text-slate-600 hover:text-emerald-700 font-medium hover:underline"
                >
                  Kebijakan Privasi &amp; Keamanan Data
                </a>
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
      )}
    </div>
  );
}
