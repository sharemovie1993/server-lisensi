import React from 'react';
import { Globe, ArrowRight, LogOut } from 'lucide-react';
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
  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex flex-col font-sans selection:bg-emerald-100 selection:text-emerald-900">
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
