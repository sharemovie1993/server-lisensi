import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, KeyRound, Loader2, LogIn, UserPlus } from 'lucide-react';
import portalClient from '../../../api/portalClient';
import { TurnstileWidget } from '../TurnstileWidget';
import type { EduHostaBranding, PortalUser } from './types';

interface EduHostaAuthCardProps {
  brand: EduHostaBranding;
  googleClientId?: string | null;
  initialMode: 'login' | 'register';
  onAuthSuccess: (token: string, user: PortalUser) => void;
}

export default function EduHostaAuthCard({
  brand,
  googleClientId,
  initialMode,
  onAuthSuccess,
}: EduHostaAuthCardProps) {
  const googleBtnRef = useRef<HTMLDivElement | null>(null);
  const [authMode, setAuthMode] = useState<'login' | 'register'>(initialMode);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [regSchoolName, setRegSchoolName] = useState('');
  const [regNpsn, setRegNpsn] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setAuthMode(initialMode);
  }, [initialMode]);

  // Load Google Identity Services button when googleClientId is configured
  useEffect(() => {
    if (!googleClientId || !googleBtnRef.current) return;

    const handleCredentialResponse = async (response: { credential?: string }) => {
      if (!response?.credential) return;
      setLoading(true);
      setError(null);
      try {
        const res = await portalClient.post('/api/portal/auth/google', {
          credential: response.credential,
        });
        if (res.data?.success && res.data?.token) {
          onAuthSuccess(res.data.token, res.data.user);
        } else {
          setError(res.data?.message || 'Login dengan Google gagal.');
        }
      } catch (err: any) {
        setError(err.response?.data?.message || 'Gagal memverifikasi akun Google.');
      } finally {
        setLoading(false);
      }
    };

    const initGoogle = () => {
      const g = (window as any).google?.accounts?.id;
      if (!g || !googleBtnRef.current) return;
      googleBtnRef.current.innerHTML = '';
      g.initialize({
        client_id: googleClientId,
        callback: handleCredentialResponse,
      });
      g.renderButton(googleBtnRef.current, {
        theme: 'outline',
        size: 'large',
        width: 340,
        text: 'continue_with',
        shape: 'rectangular',
        locale: 'id',
      });
    };

    const existingScript = document.getElementById('google-gsi-client') as HTMLScriptElement | null;
    if (existingScript) {
      if ((window as any).google?.accounts?.id) {
        initGoogle();
      } else {
        existingScript.addEventListener('load', initGoogle, { once: true });
      }
      return;
    }

    const script = document.createElement('script');
    script.id = 'google-gsi-client';
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = initGoogle;
    document.head.appendChild(script);
  }, [googleClientId]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginEmail.trim() || !loginPassword.trim()) {
      setError('Email dan kata sandi wajib diisi.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await portalClient.post('/api/portal/auth/login', {
        email: loginEmail.trim(),
        password: loginPassword.trim(),
      });
      if (res.data?.success && res.data?.token) {
        onAuthSuccess(res.data.token, res.data.user);
      } else {
        setError(res.data?.message || 'Login gagal.');
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Email atau kata sandi tidak sesuai.');
    } finally {
      setLoading(false);
    }
  };

  const [turnstileSiteKey, setTurnstileSiteKey] = useState<string>('');
  const [turnstileToken, setTurnstileToken] = useState<string>('');
  const [turnstileResetKey, setTurnstileResetKey] = useState<number>(0);

  useEffect(() => {
    portalClient
      .get('/api/portal/auth/turnstile-config')
      .then((res) => {
        if (res.data?.enabled && res.data?.siteKey) {
          setTurnstileSiteKey(String(res.data.siteKey));
        }
      })
      .catch(() => {});
  }, []);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!regSchoolName.trim() || !regEmail.trim() || !regPassword.trim()) {
      setError('Nama sekolah, email, dan kata sandi wajib diisi.');
      return;
    }
    if (regPassword.trim().length < 6) {
      setError('Kata sandi minimal 6 karakter.');
      return;
    }
    if (turnstileSiteKey && !turnstileToken) {
      setError('Harap selesaikan verifikasi keamanan (Cloudflare Turnstile) terlebih dahulu.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await portalClient.post('/api/portal/auth/register', {
        has_npsn: Boolean(regNpsn.trim()),
        npsn: regNpsn.trim() || undefined,
        school_name: regSchoolName.trim(),
        phone: regPhone.trim() || undefined,
        email: regEmail.trim(),
        password: regPassword.trim(),
        turnstile_token: turnstileToken || undefined,
      });
      if (res.data?.success && res.data?.token) {
        onAuthSuccess(res.data.token, res.data.user);
      } else {
        setError(res.data?.message || 'Pendaftaran gagal.');
        setTurnstileToken('');
        setTurnstileResetKey((k) => k + 1);
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Gagal mendaftarkan akun sekolah.');
      setTurnstileToken('');
      setTurnstileResetKey((k) => k + 1);
    } finally {
      setLoading(false);
    }
  };

  return (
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

        {googleClientId && (
          <div className="space-y-4">
            <div className="flex justify-center">
              <div ref={googleBtnRef} />
            </div>
            <div className="relative flex items-center justify-center">
              <div className="border-t border-slate-200 w-full" />
              <span className="bg-white px-3 text-[11px] font-medium text-slate-400 whitespace-nowrap">
                atau gunakan email
              </span>
              <div className="border-t border-slate-200 w-full" />
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-xl border border-slate-200/80">
          <button
            type="button"
            onClick={() => { setAuthMode('login'); setError(null); }}
            className={`py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition ${
              authMode === 'login' ? 'bg-white text-emerald-700 shadow-xs' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <LogIn className="w-3.5 h-3.5" />
            Masuk
          </button>
          <button
            type="button"
            onClick={() => { setAuthMode('register'); setError(null); }}
            className={`py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition ${
              authMode === 'register' ? 'bg-white text-emerald-700 shadow-xs' : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <UserPlus className="w-3.5 h-3.5" />
            Daftar Baru
          </button>
        </div>

        {error && (
          <div className="bg-rose-50 border border-rose-200 text-rose-700 px-3.5 py-2.5 rounded-xl flex items-start gap-2 text-xs font-medium">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
            <span>{error}</span>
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
              disabled={loading}
              className="w-full h-11 rounded-xl text-xs font-bold text-white flex items-center justify-center gap-2 shadow-md shadow-emerald-600/20 transition hover:opacity-95 disabled:opacity-60"
              style={{ background: `linear-gradient(135deg, ${brand.primaryColor}, ${brand.accentColor})` }}
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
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
            {turnstileSiteKey && (
              <TurnstileWidget
                siteKey={turnstileSiteKey}
                theme="light"
                resetKey={turnstileResetKey}
                onVerify={setTurnstileToken}
                onExpire={() => setTurnstileToken('')}
              />
            )}
            <button
              type="submit"
              disabled={loading}
              className="w-full h-11 rounded-xl text-xs font-bold text-white flex items-center justify-center gap-2 shadow-md shadow-emerald-600/20 transition hover:opacity-95 disabled:opacity-60"
              style={{ background: `linear-gradient(135deg, ${brand.primaryColor}, ${brand.accentColor})` }}
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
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
  );
}
