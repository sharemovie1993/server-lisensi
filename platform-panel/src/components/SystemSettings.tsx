import React, { useState, useEffect } from 'react';
import apiClient from '../api/apiClient';
import { Settings, Save, Power, RefreshCw, Mail, Send, CheckCircle2, ShieldCheck, ShieldAlert, KeyRound, Copy, Globe } from 'lucide-react';

export default function SystemSettings() {
  const [settings, setSettings] = useState<any>({});
  const [loading, setLoading] = useState(false);

  // General Settings inputs
  const [mainDomain, setMainDomain] = useState('');
  const [supportEmail, setSupportEmail] = useState('');
  const [waSessionName, setWaSessionName] = useState('');
  const [ownerWaNumber, setOwnerWaNumber] = useState('');
  const [securityWaAlertEnabled, setSecurityWaAlertEnabled] = useState(true);
  const [contactPhone, setContactPhone] = useState('');
  const [billingEmail, setBillingEmail] = useState('');
  const [bankAccountInfo, setBankAccountInfo] = useState('');
  const [isPkp, setIsPkp] = useState(false);
  const [ppnRate, setPpnRate] = useState('11');
  const [invoiceSignerName, setInvoiceSignerName] = useState('Finance Department');
  const [invoiceSignerRole, setInvoiceSignerRole] = useState('PT Baraya Teknologi Indonesia');
  const [resendApiKey, setResendApiKey] = useState('');
  const [resendApiKeyMasked, setResendApiKeyMasked] = useState('');
  const [resendFromEmail, setResendFromEmail] = useState('EduHosta Billing <billing@eduhosta.id>');
  const [testEmailTo, setTestEmailTo] = useState('');
  const [sendingTestEmail, setSendingTestEmail] = useState(false);

  // Admin 2FA (Google Authenticator + Static Backup PIN) states
  const [twoFaEnabled, setTwoFaEnabled] = useState(false);
  const [staticPinConfigured, setStaticPinConfigured] = useState(false);
  const [staticPinInput, setStaticPinInput] = useState('');
  const [staticPinConfirm, setStaticPinConfirm] = useState('');
  const [staticPinLoading, setStaticPinLoading] = useState(false);
  const [twoFaLoading, setTwoFaLoading] = useState(false);
  const [twoFaSetupData, setTwoFaSetupData] = useState<{ secret: string; qrDataUrl: string } | null>(null);
  const [twoFaCodeInput, setTwoFaCodeInput] = useState('');
  const [twoFaDisableCode, setTwoFaDisableCode] = useState('');
  const [showDisable2fa, setShowDisable2fa] = useState(false);
  const [twoFaNotice, setTwoFaNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const load2faStatus = async () => {
    try {
      const res = await apiClient.get('/api/admin/2fa/status');
      setTwoFaEnabled(Boolean(res.data?.data?.enabled));
      setStaticPinConfigured(Boolean(res.data?.data?.staticPinConfigured));
    } catch {}
  };

  const handleSaveStaticPin = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = staticPinInput.replace(/\D/g, '');
    if (clean.length < 6 || clean.length > 16) {
      setTwoFaNotice({ type: 'error', text: 'PIN Statis harus berupa angka 6 sampai 16 digit.' });
      return;
    }
    if (clean !== staticPinConfirm.replace(/\D/g, '')) {
      setTwoFaNotice({ type: 'error', text: 'Konfirmasi PIN Statis tidak cocok.' });
      return;
    }
    setStaticPinLoading(true);
    setTwoFaNotice(null);
    try {
      const res = await apiClient.post('/api/admin/2fa/static-pin', { pin: clean });
      setTwoFaNotice({ type: 'success', text: res.data?.message || 'PIN Statis cadangan 2FA berhasil disimpan!' });
      setStaticPinConfigured(true);
      setStaticPinInput('');
      setStaticPinConfirm('');
    } catch (err: any) {
      setTwoFaNotice({ type: 'error', text: err?.response?.data?.message || 'Gagal menyimpan PIN Statis.' });
    } finally {
      setStaticPinLoading(false);
    }
  };

  const handleDeleteStaticPin = async () => {
    if (!confirm('Hapus PIN Statis cadangan 2FA? Anda hanya akan bisa login menggunakan Google Authenticator.')) return;
    setStaticPinLoading(true);
    setTwoFaNotice(null);
    try {
      const res = await apiClient.delete('/api/admin/2fa/static-pin');
      setTwoFaNotice({ type: 'success', text: res.data?.message || 'PIN Statis cadangan berhasil dihapus.' });
      setStaticPinConfigured(false);
    } catch (err: any) {
      setTwoFaNotice({ type: 'error', text: err?.response?.data?.message || 'Gagal menghapus PIN Statis.' });
    } finally {
      setStaticPinLoading(false);
    }
  };

  const handleStart2faSetup = async () => {
    setTwoFaLoading(true);
    setTwoFaNotice(null);
    try {
      const res = await apiClient.post('/api/admin/2fa/setup');
      if (res.data?.success && res.data?.data) {
        setTwoFaSetupData(res.data.data);
        setTwoFaCodeInput('');
      }
    } catch (e: any) {
      setTwoFaNotice({ type: 'error', text: e?.response?.data?.message || 'Gagal memulai setup 2FA.' });
    } finally {
      setTwoFaLoading(false);
    }
  };

  const handleEnable2fa = async (e: React.FormEvent) => {
    e.preventDefault();
    setTwoFaLoading(true);
    setTwoFaNotice(null);
    try {
      const res = await apiClient.post('/api/admin/2fa/enable', { code: twoFaCodeInput.trim() });
      setTwoFaNotice({ type: 'success', text: res.data?.message || 'Google Authenticator (2FA) berhasil diaktifkan!' });
      setTwoFaEnabled(true);
      setTwoFaSetupData(null);
      setTwoFaCodeInput('');
    } catch (e: any) {
      setTwoFaNotice({ type: 'error', text: e?.response?.data?.message || 'Kode 6 digit tidak valid.' });
    } finally {
      setTwoFaLoading(false);
    }
  };

  const handleDisable2fa = async (e: React.FormEvent) => {
    e.preventDefault();
    setTwoFaLoading(true);
    setTwoFaNotice(null);
    try {
      const res = await apiClient.post('/api/admin/2fa/disable', { code: twoFaDisableCode.trim() });
      setTwoFaNotice({ type: 'success', text: res.data?.message || '2FA berhasil dinonaktifkan.' });
      setTwoFaEnabled(false);
      setShowDisable2fa(false);
      setTwoFaDisableCode('');
    } catch (e: any) {
      setTwoFaNotice({ type: 'error', text: e?.response?.data?.message || 'Gagal menonaktifkan 2FA.' });
    } finally {
      setTwoFaLoading(false);
    }
  };
  const [googleOAuthClientId, setGoogleOAuthClientId] = useState('');
  const [turnstileSiteKey, setTurnstileSiteKey] = useState('');
  const [turnstileSecretKey, setTurnstileSecretKey] = useState('');
  const [turnstileSecretMasked, setTurnstileSecretMasked] = useState('');

  // Domain Registrar Integration states (Mode Hemat RDAP -> Ready to upgrade to Digital Registra SRS-X / ResellerCamp Liqu.id)
  const [registrarProvider, setRegistrarProvider] = useState<'MANUAL_RDAP' | 'DIGITAL_REGISTRA_SRSX' | 'RESELLERCAMP_LIQUID'>('MANUAL_RDAP');
  const [registrarMode, setRegistrarMode] = useState<'SANDBOX' | 'PRODUCTION'>('SANDBOX');
  const [registrarApiUrl, setRegistrarApiUrl] = useState('');
  const [registrarUsername, setRegistrarUsername] = useState('');
  const [registrarApiKey, setRegistrarApiKey] = useState('');
  const [registrarApiKeyMasked, setRegistrarApiKeyMasked] = useState('');
  const [registrarNameservers, setRegistrarNameservers] = useState('grannbo.ns.cloudflare.com, julian.ns.cloudflare.com');
  const [registrarAutoProvision, setRegistrarAutoProvision] = useState(false);
  const [testingRegistrar, setTestingRegistrar] = useState(false);
  const [demoUpstream, setDemoUpstream] = useState('10.0.2.2:80');
  const [brandDomains, setBrandDomains] = useState('eduhosta.id, barayateknologi.id');

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await apiClient.get('/api/admin/settings');
      setSettings(res.data?.data || {});
      setMainDomain(res.data?.data?.mainDomain || '');
      setSupportEmail(res.data?.data?.supportEmail || '');
      setWaSessionName(res.data?.data?.waSessionName || '');
      setOwnerWaNumber(res.data?.data?.OWNER_WA_NUMBER || '');
      const waAlertRaw = res.data?.data?.security_wa_alert_enabled;
      setSecurityWaAlertEnabled(waAlertRaw !== 'false' && waAlertRaw !== '0');
      setContactPhone(res.data?.data?.contact_phone || '');
      setBillingEmail(res.data?.data?.billing_email || '');
      setBankAccountInfo(res.data?.data?.bank_account_info || '');
      setIsPkp(res.data?.data?.is_pkp === '1' || res.data?.data?.is_pkp === 'true');
      setPpnRate(res.data?.data?.ppn_rate || '11');
      setInvoiceSignerName(res.data?.data?.invoice_signer_name || 'Finance Department');
      setInvoiceSignerRole(res.data?.data?.invoice_signer_role || 'PT Baraya Teknologi Indonesia');
      setResendApiKeyMasked(res.data?.data?.resend_api_key_masked || '');
      setResendFromEmail(res.data?.data?.resend_from_email || 'EduHosta Billing <billing@eduhosta.id>');
      setResendApiKey('');
      setGoogleOAuthClientId(res.data?.data?.google_oauth_client_id || '');
      setTurnstileSiteKey(res.data?.data?.turnstile_site_key || '');
      setTurnstileSecretMasked(res.data?.data?.turnstile_secret_key_masked || '');
      setTurnstileSecretKey('');
      const prov = res.data?.data?.registrar_provider;
      setRegistrarProvider(
        prov === 'DIGITAL_REGISTRA_SRSX' || prov === 'RESELLERCAMP_LIQUID' ? prov : 'MANUAL_RDAP'
      );
      setRegistrarMode(res.data?.data?.registrar_mode === 'PRODUCTION' ? 'PRODUCTION' : 'SANDBOX');
      setRegistrarApiUrl(res.data?.data?.registrar_api_url || '');
      setRegistrarUsername(res.data?.data?.registrar_username || '');
      setRegistrarApiKeyMasked(res.data?.data?.registrar_api_key_masked || '');
      setRegistrarApiKey('');
      setRegistrarNameservers(
        res.data?.data?.registrar_nameservers || 'grannbo.ns.cloudflare.com, julian.ns.cloudflare.com'
      );
      setRegistrarAutoProvision(
        res.data?.data?.registrar_auto_provision === '1' || res.data?.data?.registrar_auto_provision === 'true'
      );
      setDemoUpstream(res.data?.data?.demo_upstream || '10.0.2.2:80');
      setBrandDomains(res.data?.data?.brand_domains || 'eduhosta.id, barayateknologi.id');
    } catch (e) {
      console.error('Failed to load settings data', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    load2faStatus();
  }, []);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiClient.post('/api/admin/settings', {
        mainDomain,
        supportEmail,
        waSessionName,
        OWNER_WA_NUMBER: ownerWaNumber,
        security_wa_alert_enabled: securityWaAlertEnabled ? 'true' : 'false',
        contact_phone: contactPhone,
        billing_email: billingEmail,
        bank_account_info: bankAccountInfo,
        is_pkp: isPkp ? '1' : '0',
        ppn_rate: ppnRate || '11',
        invoice_signer_name: invoiceSignerName || 'Finance Department',
        invoice_signer_role: invoiceSignerRole || 'PT Baraya Teknologi Indonesia',
        resend_from_email: resendFromEmail || 'EduHosta Billing <billing@eduhosta.id>',
        google_oauth_client_id: googleOAuthClientId.trim(),
        turnstile_site_key: turnstileSiteKey.trim(),
        registrar_provider: registrarProvider,
        registrar_mode: registrarMode,
        registrar_api_url: registrarApiUrl.trim(),
        registrar_username: registrarUsername.trim(),
        registrar_nameservers: registrarNameservers.trim(),
        registrar_auto_provision: registrarAutoProvision ? '1' : '0',
        demo_upstream: demoUpstream.trim() || '10.0.2.2:80',
        brand_domains: brandDomains.trim() || 'eduhosta.id, barayateknologi.id',
        ...(resendApiKey.trim() ? { resend_api_key: resendApiKey.trim() } : {}),
        ...(turnstileSecretKey.trim() ? { turnstile_secret_key: turnstileSecretKey.trim() } : {}),
        ...(registrarApiKey.trim() ? { registrar_api_key: registrarApiKey.trim() } : {}),
      });
      alert('Pengaturan umum berhasil disimpan.');
      loadData();
    } catch (e) {
      alert('Gagal menyimpan pengaturan umum.');
    }
  };

  const handleSendTestEmail = async () => {
    if (!testEmailTo.trim()) {
      alert('Masukkan alamat email tujuan tes terlebih dahulu.');
      return;
    }
    setSendingTestEmail(true);
    try {
      const res = await apiClient.post('/api/admin/settings/test-email', { to: testEmailTo.trim() });
      alert(res.data?.message || 'Email tes berhasil dikirim!');
    } catch (e: any) {
      alert(e.response?.data?.message || 'Gagal mengirim email tes.');
    } finally {
      setSendingTestEmail(false);
    }
  };

  const handleTestRegistrar = async () => {
    setTestingRegistrar(true);
    try {
      const res = await apiClient.post('/api/admin/settings/test-registrar');
      alert(res.data?.message || 'Koneksi registrar berhasil!');
    } catch (e: any) {
      alert(e.response?.data?.message || 'Gagal menguji koneksi registrar.');
    } finally {
      setTestingRegistrar(false);
    }
  };

  const handleForceRestart = async () => {
    if (!confirm('Peringatan: Lakukan force restart pada Server Lisensi sekarang?')) return;
    try {
      await apiClient.post('/api/admin/settings/force-restart');
      alert('Perintah restart telah dikirim.');
    } catch (e) {
      alert('Gagal mengirimkan perintah restart.');
    }
  };

  return (
    <div className="max-w-2xl mx-auto text-left space-y-6">
      {/* Admin 2FA — Google Authenticator */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl space-y-5">
        <div className="flex flex-wrap justify-between items-center gap-3 pb-4 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center border ${
              twoFaEnabled
                ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-400'
                : 'bg-amber-500/10 border-amber-500/25 text-amber-400'
            }`}>
              {twoFaEnabled ? <ShieldCheck className="w-5 h-5" /> : <ShieldAlert className="w-5 h-5" />}
            </div>
            <div>
              <h3 className="text-white text-lg font-bold">Keamanan 2FA — Google Authenticator</h3>
              <p className="text-slate-400 text-xs">Wajibkan kode OTP 6 digit dari aplikasi Google Authenticator setiap kali login ke Admin Console.</p>
            </div>
          </div>
          <span className={`px-3 py-1 rounded-full text-xs font-bold border ${
            twoFaEnabled
              ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/25'
              : 'bg-amber-500/10 text-amber-400 border-amber-500/25'
          }`}>
            {twoFaEnabled ? 'AKTIF' : 'NONAKTIF'}
          </span>
        </div>

        {twoFaNotice && (
          <div className={`p-3 rounded-xl border text-xs font-semibold ${
            twoFaNotice.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/25 text-rose-300'
          }`}>
            {twoFaNotice.text}
          </div>
        )}

        {!twoFaEnabled ? (
          !twoFaSetupData ? (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl bg-slate-950 border border-slate-800">
              <div className="text-xs text-slate-300 space-y-1">
                <p className="font-semibold text-white">Pasang Google Authenticator sekarang</p>
                <p className="text-slate-400">
                  Walau PIN Admin bocor atau ditebak, penyerang tetap tidak bisa masuk tanpa kode 6 digit di HP Anda.
                </p>
              </div>
              <button
                type="button"
                disabled={twoFaLoading}
                onClick={handleStart2faSetup}
                className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-2 transition shrink-0 cursor-pointer disabled:opacity-50"
              >
                <KeyRound className="w-4 h-4" />
                {twoFaLoading ? 'Menyiapkan QR...' : 'Aktifkan Google Authenticator'}
              </button>
            </div>
          ) : (
            <form onSubmit={handleEnable2fa} className="space-y-4 p-4 rounded-xl bg-slate-950 border border-emerald-500/30">
              <div className="grid grid-cols-1 sm:grid-cols-[200px_1fr] gap-5 items-center">
                <div className="bg-white p-2.5 rounded-2xl mx-auto shadow-lg">
                  <img src={twoFaSetupData.qrDataUrl} alt="QR Google Authenticator" className="w-44 h-44" />
                </div>
                <div className="space-y-3 text-xs">
                  <div>
                    <span className="text-emerald-400 font-bold uppercase tracking-wider text-[11px]">Langkah 1 — Pindai QR Code</span>
                    <p className="text-slate-300 mt-1">
                      Buka aplikasi <strong>Google Authenticator</strong> di HP Anda → tekan <strong>+</strong> → pilih <strong>Pindai kode QR</strong>.
                    </p>
                  </div>
                  <div>
                    <span className="text-slate-400 text-[11px] block mb-1">Atau masukkan kunci manual (Base32):</span>
                    <div className="flex items-center gap-2">
                      <code className="flex-1 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-emerald-300 font-mono text-xs break-all select-all">
                        {twoFaSetupData.secret}
                      </code>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(twoFaSetupData.secret);
                          setTwoFaNotice({ type: 'success', text: 'Secret Key Base32 disalin ke clipboard.' });
                        }}
                        className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
                        title="Salin Secret Key"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <div>
                    <span className="text-emerald-400 font-bold uppercase tracking-wider text-[11px] block mb-1">
                      Langkah 2 — Verifikasi Kode 6 Digit
                    </span>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        required
                        placeholder="000000"
                        value={twoFaCodeInput}
                        onChange={(e) => setTwoFaCodeInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        className="w-36 px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 focus:border-emerald-500 text-white font-mono text-base tracking-[0.25em] text-center outline-none"
                      />
                      <button
                        type="submit"
                        disabled={twoFaLoading || twoFaCodeInput.length !== 6}
                        className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold transition cursor-pointer"
                      >
                        {twoFaLoading ? 'Memverifikasi...' : 'Verifikasi & Aktifkan'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setTwoFaSetupData(null)}
                        className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold transition"
                      >
                        Batal
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </form>
          )
        ) : (
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-emerald-500/5 border border-emerald-500/20">
              <div className="text-xs text-emerald-300 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
                <span>Login Admin Console kini dilindungi <strong>PIN + 6 Digit Google Authenticator</strong>.</span>
              </div>
              <button
                type="button"
                onClick={() => setShowDisable2fa((prev) => !prev)}
                className="px-3.5 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-rose-300 text-xs font-bold transition shrink-0"
              >
                {showDisable2fa ? 'Batal' : 'Nonaktifkan 2FA'}
              </button>
            </div>

            {showDisable2fa && (
              <form onSubmit={handleDisable2fa} className="p-4 rounded-xl bg-slate-950 border border-rose-500/30 flex flex-col sm:flex-row items-center gap-3 text-xs">
                <span className="text-slate-300">Masukkan kode 6 digit Google Authenticator saat ini untuk konfirmasi:</span>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  placeholder="000000"
                  value={twoFaDisableCode}
                  onChange={(e) => setTwoFaDisableCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  className="w-32 px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-white font-mono text-center tracking-[0.25em] outline-none"
                />
                <button
                  type="submit"
                  disabled={twoFaLoading || twoFaDisableCode.length !== 6}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white font-bold transition"
                >
                  Konfirmasi Nonaktifkan
                </button>
              </form>
            )}
          </div>
        )}

        {/* Static Backup PIN (Cadangan Abadi 2FA saat HP tidak tersedia) */}
        <div className="pt-4 border-t border-slate-800 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-white text-sm font-bold flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-indigo-400" />
                PIN Statis Cadangan 2FA (Tanpa HP)
              </h4>
              <p className="text-slate-400 text-xs mt-0.5">
                Kode cadangan abadi (6–16 digit, terenkripsi scrypt) yang bisa langsung dimasukkan di kolom 2FA saat HP Google Authenticator tidak sedang dibawa.
              </p>
            </div>
            <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
              staticPinConfigured
                ? 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30'
                : 'bg-slate-800 text-slate-400 border-slate-700'
            }`}>
              {staticPinConfigured ? 'TERPASANG' : 'BELUM DIATUR'}
            </span>
          </div>

          <form onSubmit={handleSaveStaticPin} className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-400 text-[11px] font-semibold uppercase mb-1">
                  {staticPinConfigured ? 'Ganti PIN Statis Baru (6–16 Digit)' : 'Buat PIN Statis (6–16 Digit)'}
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={16}
                  required
                  placeholder="Contoh: 8 digit angka"
                  value={staticPinInput}
                  onChange={(e) => setStaticPinInput(e.target.value.replace(/\D/g, '').slice(0, 16))}
                  className="w-full px-3.5 py-2 bg-slate-900 border border-slate-700 rounded-lg text-white font-mono text-sm tracking-widest focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-slate-400 text-[11px] font-semibold uppercase mb-1">
                  Konfirmasi PIN Statis
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={16}
                  required
                  placeholder="Ulangi PIN Statis"
                  value={staticPinConfirm}
                  onChange={(e) => setStaticPinConfirm(e.target.value.replace(/\D/g, '').slice(0, 16))}
                  className="w-full px-3.5 py-2 bg-slate-900 border border-slate-700 rounded-lg text-white font-mono text-sm tracking-widest focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              {staticPinConfigured ? (
                <button
                  type="button"
                  disabled={staticPinLoading}
                  onClick={handleDeleteStaticPin}
                  className="px-3 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-rose-300 text-xs font-semibold transition disabled:opacity-50"
                >
                  Hapus PIN Statis
                </button>
              ) : (
                <span className="text-[11px] text-slate-500">Tersimpan dalam bentuk hash aman di database.</span>
              )}
              <button
                type="submit"
                disabled={staticPinLoading || staticPinInput.length < 6}
                className="px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-xs font-bold transition"
              >
                {staticPinLoading ? 'Menyimpan...' : staticPinConfigured ? 'Perbarui PIN Statis' : 'Simpan PIN Statis'}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* General Settings */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-2xl space-y-6">
        <div className="flex justify-between items-center pb-4 border-b border-slate-800">
          <div>
            <h3 className="text-white text-lg font-bold">Pengaturan Umum Server</h3>
            <p className="text-slate-500 text-xs">Atur domain platform dan WhatsApp Session</p>
          </div>
          <button
            onClick={loadData}
            className="p-2 bg-slate-800 border border-slate-700 hover:bg-slate-750 text-slate-300 rounded-xl transition"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>

        <form onSubmit={handleSaveSettings} className="space-y-4">
          <div>
            <label className="block text-slate-400 text-xs font-semibold uppercase mb-1">Domain Utama Platform</label>
            <input
              type="text"
              required
              placeholder="Contoh: cakola.id"
              value={mainDomain}
              onChange={(e) => setMainDomain(e.target.value)}
              className="w-full px-4 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white placeholder-slate-650 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-slate-400 text-xs font-semibold uppercase mb-1">Email Dukungan Bantuan</label>
            <input
              type="email"
              required
              placeholder="Contoh: support@cakola.id"
              value={supportEmail}
              onChange={(e) => setSupportEmail(e.target.value)}
              className="w-full px-4 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white placeholder-slate-650 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-slate-400 text-xs font-semibold uppercase mb-1">Nama Sesi WhatsApp Gateway</label>
            <input
              type="text"
              required
              placeholder="Contoh: cakola-whatsapp-session"
              value={waSessionName}
              onChange={(e) => setWaSessionName(e.target.value)}
              className="w-full px-4 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white placeholder-slate-650 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-slate-400 text-xs font-semibold uppercase mb-1">Nomor WhatsApp Owner (Notifikasi Order/Lunas &amp; Alert Keamanan)</label>
            <input
              type="text"
              required
              placeholder="Contoh: 6287779937341"
              value={ownerWaNumber}
              onChange={(e) => setOwnerWaNumber(e.target.value)}
              className="w-full px-4 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white placeholder-slate-650 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div className="p-4 bg-slate-950 border border-slate-800 rounded-xl flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-semibold text-white">Notifikasi WA Alert Keamanan Instan (Owner)</div>
              <div className="text-xs text-slate-400 mt-0.5">
                {securityWaAlertEnabled
                  ? 'Aktif — Kirim WA otomatis ke Owner saat brute-force, login Admin dari IP baru, spam portal, atau auto-block password spraying sekolah (cooldown 10 menit).'
                  : 'Nonaktif — Insiden keamanan hanya dicatat di Security Center tanpa pesan WhatsApp.'}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setSecurityWaAlertEnabled(!securityWaAlertEnabled)}
              className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                securityWaAlertEnabled ? 'bg-emerald-500' : 'bg-slate-700'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                  securityWaAlertEnabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>
          <div>
            <label className="block text-slate-400 text-xs font-semibold uppercase mb-1">Nomor WhatsApp Admin (Notifikasi ke Client)</label>
            <input
              type="text"
              required
              placeholder="Contoh: 087779937341"
              value={contactPhone}
              onChange={(e) => setContactPhone(e.target.value)}
              className="w-full px-4 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white placeholder-slate-650 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-slate-400 text-xs font-semibold uppercase mb-1">Email Billing Invoice</label>
            <input
              type="email"
              required
              placeholder="Contoh: billing@absenta.id"
              value={billingEmail}
              onChange={(e) => setBillingEmail(e.target.value)}
              className="w-full px-4 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white placeholder-slate-650 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-slate-400 text-xs font-semibold uppercase mb-1">Informasi Rekening Bank Transfer Manual</label>
            <input
              type="text"
              required
              placeholder="Contoh: BNI: 1234567890 a/n Baraya Teknologi"
              value={bankAccountInfo}
              onChange={(e) => setBankAccountInfo(e.target.value)}
              className="w-full px-4 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white placeholder-slate-650 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          {/* Toggle PKP / PPN Invoice */}
          <div className="p-4 bg-slate-950 border border-slate-800 rounded-xl space-y-3">
            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="text-sm font-semibold text-white">Status Perusahaan PKP (PPN Invoice)</div>
                <div className="text-xs text-slate-400 mt-0.5">
                  {isPkp
                    ? `Aktif (PKP) — Invoice menampilkan rincian PPN (${ppnRate || 11}%)`
                    : 'Nonaktif (Non-PKP) — Baris PPN disembunyikan dari seluruh invoice'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsPkp(!isPkp)}
                className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                  isPkp ? 'bg-emerald-500' : 'bg-slate-700'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    isPkp ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
            {isPkp && (
              <div>
                <label className="block text-slate-400 text-xs font-semibold uppercase mb-1">Tarif PPN (%)</label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.5"
                  value={ppnRate}
                  onChange={(e) => setPpnRate(e.target.value)}
                  className="w-32 px-3 py-2 bg-slate-900 border border-slate-700 rounded-lg text-white text-sm focus:border-indigo-500 focus:outline-none"
                />
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-slate-400 text-xs font-semibold uppercase mb-1">Nama Penandatangan TTE Invoice</label>
              <input
                type="text"
                placeholder="Contoh: Asep Suryadi"
                value={invoiceSignerName}
                onChange={(e) => setInvoiceSignerName(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white placeholder-slate-650 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-slate-400 text-xs font-semibold uppercase mb-1">Jabatan Penandatangan TTE</label>
              <input
                type="text"
                placeholder="Contoh: Direktur / PT Baraya Teknologi Indonesia"
                value={invoiceSignerRole}
                onChange={(e) => setInvoiceSignerRole(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white placeholder-slate-650 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>
          {/* Email Otomatis (Resend API) */}
          <div className="p-4 bg-slate-950 border border-slate-800 rounded-xl space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-emerald-400" />
                <div className="text-sm font-semibold text-white">Email Otomatis (Resend API)</div>
              </div>
              {resendApiKeyMasked && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                  <CheckCircle2 className="w-3 h-3" />
                  Terpasang ({resendApiKeyMasked})
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400">
              Kirim otomatis email Tagihan Baru (link bayar Bendahara + PDF) dan Konfirmasi Lunas dari <code className="text-emerald-400">billing@eduhosta.id</code>.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-400 text-xs font-semibold uppercase mb-1">
                  Resend API Key {resendApiKeyMasked ? '(Kosongkan jika tidak diganti)' : ''}
                </label>
                <input
                  type="password"
                  placeholder="re_xxxxxxxxxxxxxxxxx"
                  value={resendApiKey}
                  onChange={(e) => setResendApiKey(e.target.value)}
                  className="w-full px-3.5 py-2 bg-slate-900 border border-slate-700 rounded-lg text-white text-xs font-mono focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-slate-400 text-xs font-semibold uppercase mb-1">Pengirim (From Email)</label>
                <input
                  type="text"
                  placeholder="EduHosta Billing <billing@eduhosta.id>"
                  value={resendFromEmail}
                  onChange={(e) => setResendFromEmail(e.target.value)}
                  className="w-full px-3.5 py-2 bg-slate-900 border border-slate-700 rounded-lg text-white text-xs focus:border-indigo-500 focus:outline-none"
                />
              </div>
            </div>
            <div className="flex flex-col sm:flex-row gap-2 pt-1">
              <input
                type="email"
                placeholder="Email tujuan tes (mis. barayatekindo@gmail.com)"
                value={testEmailTo}
                onChange={(e) => setTestEmailTo(e.target.value)}
                className="flex-1 px-3.5 py-2 bg-slate-900 border border-slate-700 rounded-lg text-white text-xs focus:border-emerald-500 focus:outline-none"
              />
              <button
                type="button"
                disabled={sendingTestEmail}
                onClick={handleSendTestEmail}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition shrink-0"
              >
                <Send className="w-3.5 h-3.5" />
                {sendingTestEmail ? 'Mengirim...' : 'Tes Kirim Email'}
              </button>
            </div>
          </div>

          {/* Cloudflare Turnstile Anti-Bot (Registrasi & OTP) */}
          <div className="p-4 bg-slate-950 border border-slate-800 rounded-xl space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-orange-400" />
                <div className="text-sm font-semibold text-white">Cloudflare Turnstile (Anti-Bot Registrasi &amp; OTP)</div>
              </div>
              {turnstileSiteKey && turnstileSecretMasked && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                  <CheckCircle2 className="w-3 h-3" />
                  Aktif ({turnstileSecretMasked})
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400">
              Melindungi form pendaftaran akun baru &amp; kirim OTP di <code className="text-orange-300">eduhosta.id</code> dan <code className="text-orange-300">portal.absenta.id</code> dari bot spam tanpa mengganggu login harian.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-400 text-xs font-semibold uppercase mb-1">Turnstile Site Key</label>
                <input
                  type="text"
                  placeholder="0x4AAAAAAA..."
                  value={turnstileSiteKey}
                  onChange={(e) => setTurnstileSiteKey(e.target.value)}
                  className="w-full px-3.5 py-2 bg-slate-900 border border-slate-700 rounded-lg text-white text-xs font-mono focus:border-orange-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-slate-400 text-xs font-semibold uppercase mb-1">
                  Turnstile Secret Key {turnstileSecretMasked ? '(Kosongkan jika tidak diganti)' : ''}
                </label>
                <input
                  type="password"
                  placeholder="0x4AAAAAAA..."
                  value={turnstileSecretKey}
                  onChange={(e) => setTurnstileSecretKey(e.target.value)}
                  className="w-full px-3.5 py-2 bg-slate-900 border border-slate-700 rounded-lg text-white text-xs font-mono focus:border-orange-500 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Domain Registrar Integration (EduHosta — Mode Hemat RDAP -> Siap Upgrade ke SRS-X / Liqu.id) */}
          <div className="p-4 bg-slate-950 border border-slate-800 rounded-xl space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Globe className="w-4 h-4 text-emerald-400" />
                <div className="text-sm font-semibold text-white">Integrasi Registrar Domain (EduHosta .sch.id)</div>
              </div>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                <CheckCircle2 className="w-3 h-3" />
                {registrarProvider === 'MANUAL_RDAP'
                  ? 'Mode Hemat (PANDI RDAP Gratis)'
                  : registrarProvider === 'DIGITAL_REGISTRA_SRSX'
                    ? `Digital Registra SRS-X (${registrarMode})`
                    : `ResellerCamp Liqu.id (${registrarMode})`}
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Saat ini berjalan di <strong>Mode Hemat (Rp 0 deposit)</strong> menggunakan PANDI RDAP resmi. Begitu Anda bergabung ke program reseller <strong>Digital Registra (Rumahweb)</strong> atau <strong>ResellerCamp</strong>, cukup pilih provider di bawah dan masukkan kredensial API tanpa perlu ubah kode.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-400 text-xs font-semibold uppercase mb-1">Provider Registrar</label>
                <select
                  value={registrarProvider}
                  onChange={(e) => setRegistrarProvider(e.target.value as any)}
                  className="w-full px-3.5 py-2 bg-slate-900 border border-slate-700 rounded-lg text-white text-xs focus:border-emerald-500 focus:outline-none"
                >
                  <option value="MANUAL_RDAP">Mode Hemat — PANDI RDAP Gratis + Order Manual</option>
                  <option value="DIGITAL_REGISTRA_SRSX">Digital Registra (Grup Rumahweb — SRS-X API)</option>
                  <option value="RESELLERCAMP_LIQUID">ResellerCamp Indonesia (Liqu.id REST API)</option>
                </select>
              </div>
              {registrarProvider !== 'MANUAL_RDAP' && (
                <div>
                  <label className="block text-slate-400 text-xs font-semibold uppercase mb-1">Environment API</label>
                  <select
                    value={registrarMode}
                    onChange={(e) => setRegistrarMode(e.target.value as any)}
                    className="w-full px-3.5 py-2 bg-slate-900 border border-slate-700 rounded-lg text-white text-xs focus:border-emerald-500 focus:outline-none"
                  >
                    <option value="SANDBOX">SANDBOX (Uji Coba / OTE)</option>
                    <option value="PRODUCTION">PRODUCTION (Live)</option>
                  </select>
                </div>
              )}
            </div>

            {registrarProvider !== 'MANUAL_RDAP' && (
              <div className="space-y-3 pt-1">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-400 text-xs font-semibold uppercase mb-1">Reseller ID / API Username</label>
                    <input
                      type="text"
                      placeholder={registrarProvider === 'DIGITAL_REGISTRA_SRSX' ? 'Username SRS-X' : 'Reseller ID Liqu.id'}
                      value={registrarUsername}
                      onChange={(e) => setRegistrarUsername(e.target.value)}
                      className="w-full px-3.5 py-2 bg-slate-900 border border-slate-700 rounded-lg text-white text-xs font-mono focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 text-xs font-semibold uppercase mb-1">
                      API Key / Password {registrarApiKeyMasked ? `(${registrarApiKeyMasked})` : ''}
                    </label>
                    <input
                      type="password"
                      placeholder={registrarApiKeyMasked ? 'Kosongkan jika tidak diganti' : 'Masukkan API Key / Password'}
                      value={registrarApiKey}
                      onChange={(e) => setRegistrarApiKey(e.target.value)}
                      className="w-full px-3.5 py-2 bg-slate-900 border border-slate-700 rounded-lg text-white text-xs font-mono focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-400 text-xs font-semibold uppercase mb-1">API Base URL (Opsional)</label>
                    <input
                      type="text"
                      placeholder={
                        registrarProvider === 'DIGITAL_REGISTRA_SRSX'
                          ? 'https://api.srs-x.com'
                          : 'https://api.liqu.id/v1'
                      }
                      value={registrarApiUrl}
                      onChange={(e) => setRegistrarApiUrl(e.target.value)}
                      className="w-full px-3.5 py-2 bg-slate-900 border border-slate-700 rounded-lg text-white text-xs font-mono focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 text-xs font-semibold uppercase mb-1">Default Nameservers</label>
                    <input
                      type="text"
                      placeholder="ns1.example.com, ns2.example.com"
                      value={registrarNameservers}
                      onChange={(e) => setRegistrarNameservers(e.target.value)}
                      className="w-full px-3.5 py-2 bg-slate-900 border border-slate-700 rounded-lg text-white text-xs font-mono focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                </div>
                <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={registrarAutoProvision}
                    onChange={(e) => setRegistrarAutoProvision(e.target.checked)}
                    className="rounded border-slate-600"
                  />
                  <span>Aktifkan Auto-Register &amp; Auto-Renew domain otomatis saat invoice Tripay lunas</span>
                </label>
                <div className="text-[11px] text-amber-300/90 bg-amber-500/10 border border-amber-500/20 rounded-lg px-3 py-2">
                  Catatan IP Whitelist: Daftarkan IP VPS Server Lisensi <code className="font-mono font-bold">38.47.191.153</code> pada menu API Whitelist di panel reseller Anda.
                </div>
              </div>
            )}

            <div className="pt-1 flex justify-end">
              <button
                type="button"
                disabled={testingRegistrar}
                onClick={handleTestRegistrar}
                className="px-3.5 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/30 text-emerald-300 text-xs font-semibold inline-flex items-center gap-1.5 transition disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${testingRegistrar ? 'animate-spin' : ''}`} />
                <span>{testingRegistrar ? 'Menguji Koneksi...' : 'Tes Koneksi Registrar'}</span>
              </button>
            </div>
          </div>

          {/* Konfigurasi Gateway Permanen (demo.absenta.id & Brand Domains) */}
          <div className="p-4 bg-slate-950 border border-slate-800 rounded-xl space-y-3">
            <div className="text-sm font-semibold text-white">Rute Gateway Permanen (Caddy)</div>
            <p className="text-xs text-slate-400">
              Atur target server permanen untuk <code className="text-emerald-400">demo.absenta.id</code> (tanpa langganan Easy Tunnel) dan daftar domain portal brand white-label. Menyimpan perubahan otomatis memuat ulang Caddy.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-400 text-xs font-semibold uppercase mb-1">Upstream demo.absenta.id</label>
                <input
                  type="text"
                  placeholder="10.0.2.2:80"
                  value={demoUpstream}
                  onChange={(e) => setDemoUpstream(e.target.value)}
                  className="w-full px-3.5 py-2 bg-slate-900 border border-slate-700 rounded-lg text-white text-xs font-mono focus:border-emerald-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-slate-400 text-xs font-semibold uppercase mb-1">Brand Domains (Pisahkan Koma)</label>
                <input
                  type="text"
                  placeholder="eduhosta.id, barayateknologi.id"
                  value={brandDomains}
                  onChange={(e) => setBrandDomains(e.target.value)}
                  className="w-full px-3.5 py-2 bg-slate-900 border border-slate-700 rounded-lg text-white text-xs font-mono focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Google Sign-In OAuth Client ID */}
          <div className="p-4 bg-slate-950 border border-slate-800 rounded-xl space-y-2.5">
            <div className="text-sm font-semibold text-white">Login dengan Google (EduHosta Client Area)</div>
            <p className="text-xs text-slate-400">
              Masukkan <strong>OAuth 2.0 Client ID</strong> dari Google Cloud Console (Authorized JS Origin: <code className="text-emerald-400">https://eduhosta.id</code>). Tombol "Masuk dengan Google" akan muncul otomatis di portal.
            </p>
            <input
              type="text"
              placeholder="Contoh: 1234567890-abcdefg.apps.googleusercontent.com"
              value={googleOAuthClientId}
              onChange={(e) => setGoogleOAuthClientId(e.target.value)}
              className="w-full px-3.5 py-2 bg-slate-900 border border-slate-700 rounded-lg text-white text-xs font-mono focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-semibold flex items-center justify-center gap-1.5 shadow-lg shadow-indigo-600/20 transition w-full"
          >
            <Save className="w-4 h-4" />
            Simpan Pengaturan
          </button>
        </form>

        <div className="pt-6 border-t border-slate-800 space-y-4">
          <h4 className="text-white text-sm font-bold">Tindakan Sistem Darurat</h4>
          <button
            onClick={handleForceRestart}
            className="px-4 py-2.5 bg-rose-600/10 border border-rose-500/20 hover:bg-rose-600 text-rose-400 hover:text-white rounded-xl text-sm font-semibold flex items-center justify-center gap-1.5 transition w-full"
          >
            <Power className="w-4 h-4" />
            Restart Paksa Server Lisensi
          </button>
        </div>
      </div>
    </div>
  );
}
