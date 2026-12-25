import React, { useState, useEffect } from 'react';
import apiClient from '../api/apiClient';
import { ShieldAlert, ShieldCheck, RefreshCw, FileText, CheckCircle2, Users, Search, Lock, Unlock, Server, Cloud, KeyRound, ChevronRight, ChevronDown, Ban } from 'lucide-react';

interface CloudflareSecurityOverview {
  configured: boolean;
  tokenSource: 'database' | 'env' | 'none';
  fetchedAt: string | null;
  zones: Array<{ id: string; name: string; blockedCount: number }>;
  totalEvents24h: number;
  events: Array<{
    rayName: string;
    datetime: string;
    action: string;
    host: string;
    method: string;
    path: string;
    query?: string;
    protocol?: string;
    refererHost?: string;
    country: string;
    ip: string;
    asn?: string;
    asnDescription: string;
    source: string;
    description: string;
    ruleId?: string;
    rulesetId?: string;
    userAgent: string;
    zoneName: string;
  }>;
  error: string | null;
}

interface IpGeoInfo {
  ip: string;
  countryCode: string;
  country: string;
  region: string;
  city: string;
  isp: string;
  org: string;
  hosting: boolean;
  proxy: boolean;
}

const countryCodeToFlag = (code?: string) => {
  if (!code) return '🌐';
  if (code === 'LAN') return '🏠';
  const upper = code.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(upper)) return '🌐';
  return String.fromCodePoint(...[...upper].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
};

interface SecurityOverview {
  fail2ban: {
    supported: boolean;
    active: boolean;
    currentlyFailed: number;
    totalFailed: number;
    currentlyBanned: number;
    totalBanned: number;
    bannedIps: string[];
    error: string | null;
  };
  ufw?: {
    supported: boolean;
    active: boolean;
    blockedIps: Array<{ ip: string; comment: string }>;
    error: string | null;
  };
  activeLockouts: Array<{
    bucketKey: string;
    scope: 'ADMIN_CONSOLE' | 'PORTAL_MEMBER';
    ipAddress: string;
    target: string;
    attempts: number;
    remainingMinutes: number;
    retryAfterSec: number;
  }>;
  securityEvents: AuditLog[];
  ipGeoMap?: Record<string, IpGeoInfo>;
  summary: {
    totalEvents: number;
    totalLockoutEvents: number;
    totalFailedEvents: number;
    uniqueAttackerIps: number;
  };
}

interface AuditLog {
  id: string;
  action: string;
  productId: string;
  licenseKey: string;
  ipAddress: string | null;
  createdAt: string;
  license?: {
    schoolName: string;
    requestedSlug: string | null;
    activeOs: string | null;
    activeHostname: string | null;
  } | null;
}

const WindowsIcon = (props: React.SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor" {...props}>
    <path d="M0 3.449L9.75 2.1v9.45H0V3.449zM0 12.45h9.75v9.45L0 20.551v-8.1zM10.8 1.95L24 0v11.55H10.8V1.95zM10.8 12.45H24v11.55l-13.2-1.95v-9.6z"/>
  </svg>
);

const LinuxIcon = (props: React.SVGProps<SVGSVGElement>) => (
  <svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor" {...props}>
    <path d="M12 2a5 5 0 0 0-5 5v3c0 .5.2.9.5 1.2A5.9 5.9 0 0 0 4 16v1a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-1a5.9 5.9 0 0 0-3.5-4.8c.3-.3.5-.7.5-1.2V7a5 5 0 0 0-5-5zm-2.5 5a1 1 0 1 1 0 2 1 1 0 0 1 0-2zm5 0a1 1 0 1 1 0 2 1 1 0 0 1 0-2zM12 11c1 0 1.5.5 1.5 1S13 13 12 13s-1.5-.5-1.5-1 1-1 1.5-1z"/>
  </svg>
);

const getHumanReadableAction = (action: string) => {
  switch (action) {
    case 'ACTIVATE_SUCCESS':
      return {
        label: 'Aktivasi Berhasil',
        desc: 'Perangkat/server sekolah baru berhasil didaftarkan dan diaktifkan.',
        color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/15'
      };
    case 'ACTIVATE_RESTORED':
      return {
        label: 'Aktivasi Dipulihkan',
        desc: 'Perangkat terdaftar meminta token ulang (lisensi dipulihkan kembali).',
        color: 'text-sky-400 bg-sky-500/10 border-sky-500/15'
      };
    case 'ACTIVATE_FAILED_LIMIT_REACHED':
      return {
        label: 'Aktivasi Gagal (Kuota Habis)',
        desc: 'Batas kuota perangkat untuk lisensi ini sudah penuh.',
        color: 'text-amber-450 bg-amber-500/10 border-amber-500/15'
      };
    case 'ACTIVATE_FAILED_EXPIRED':
      return {
        label: 'Aktivasi Gagal (Kedaluwarsa)',
        desc: 'Kunci lisensi sudah habis masa berlakunya.',
        color: 'text-rose-400 bg-rose-500/10 border-rose-500/15'
      };
    case 'ACTIVATE_FAILED_NOT_FOUND':
      return {
        label: 'Aktivasi Gagal (Tidak Terdaftar)',
        desc: 'Kunci lisensi tidak valid atau tidak terdaftar di database.',
        color: 'text-rose-400 bg-rose-500/10 border-rose-500/15'
      };
    case 'ACTIVATE_FAILED_PRODUCT_MISMATCH':
      return {
        label: 'Aktivasi Gagal (Produk Beda)',
        desc: 'Kunci lisensi ini tidak diperuntukkan bagi produk ini.',
        color: 'text-amber-450 bg-amber-500/10 border-amber-500/15'
      };
    case 'ACTIVATE_MISSING_PRODUCT_ID':
      return {
        label: 'Aktivasi Ditolak (Parameter Salah)',
        desc: 'Request ditolak karena Product ID tidak disertakan.',
        color: 'text-slate-400 bg-slate-500/10 border-slate-500/15'
      };
    case 'VERIFY_ONLINE_SUCCESS':
      return {
        label: 'Verifikasi Online Berhasil',
        desc: 'Klien berhasil memverifikasi status keaktifan lisensi secara berkala.',
        color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/15'
      };
    case 'VERIFY_FAILED_DEVICE_UNAUTHORIZED':
      return {
        label: 'Verifikasi Gagal (Beda Perangkat)',
        desc: 'Verifikasi ditolak karena sidik jari perangkat (HWID) tidak cocok.',
        color: 'text-rose-400 bg-rose-500/10 border-rose-500/15'
      };
    case 'VERIFY_FAILED_EXPIRED':
      return {
        label: 'Verifikasi Gagal (Kedaluwarsa)',
        desc: 'Verifikasi ditolak karena lisensi telah kedaluwarsa.',
        color: 'text-rose-400 bg-rose-500/10 border-rose-500/15'
      };
    case 'VERIFY_FAILED_REVOKED':
      return {
        label: 'Verifikasi Gagal (Lisensi Dicabut)',
        desc: 'Verifikasi ditolak karena lisensi telah dinonaktifkan admin.',
        color: 'text-rose-400 bg-rose-500/10 border-rose-500/15'
      };
    case 'RECEIPT_UPLOAD_SUCCESS':
      return {
        label: 'Unggah Bukti Bayar Berhasil',
        desc: 'Operator sekolah mengunggah berkas bukti pembayaran invoice.',
        color: 'text-indigo-400 bg-indigo-500/10 border-indigo-500/15'
      };
    case 'CRON_EXPIRED':
      return {
        label: 'Lisensi Dicabut Otomatis (Cron)',
        desc: 'Lisensi dihentikan otomatis oleh cron job harian karena kedaluwarsa.',
        color: 'text-rose-400 bg-rose-500/10 border-rose-500/15'
      };
    case 'WA_RESEND_LICENSE_SUCCESS':
      return {
        label: 'Kirim Ulang Lisensi (WA)',
        desc: 'Admin mengirim ulang detail lisensi ke WhatsApp operator sekolah.',
        color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/15'
      };
    case 'WA_LOCAL_FREE_ACTIVATION_SENT':
      return {
        label: 'Kirim Lisensi Gratis (WA)',
        desc: 'Lisensi uji coba gratis dikirim otomatis oleh WA Bot.',
        color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/15'
      };
    case 'REQUEST_UNKNOWN_PRODUCT_ID':
      return {
        label: 'Request Ditolak (Produk Asing)',
        desc: 'Request masuk menggunakan kode produk yang tidak terdaftar.',
        color: 'text-amber-450 bg-amber-500/10 border-amber-500/15'
      };
    case 'REQUEST_PLAN_PRODUCT_MISMATCH':
      return {
        label: 'Request Ditolak (Paket Beda)',
        desc: 'Paket langganan yang dipilih tidak cocok dengan produk.',
        color: 'text-amber-450 bg-amber-500/10 border-amber-500/15'
      };
    case 'ADMIN_LOGIN_FAILED_PIN':
      return {
        label: 'Login Admin Gagal (PIN Salah)',
        desc: 'Percobaan masuk Admin Console ditolak karena PIN tidak valid.',
        color: 'text-amber-400 bg-amber-500/10 border-amber-500/20'
      };
    case 'ADMIN_LOGIN_FAILED_2FA':
      return {
        label: 'Login Admin Gagal (2FA Salah)',
        desc: 'Percobaan masuk Admin Console ditolak karena kode OTP/2FA tidak valid.',
        color: 'text-amber-400 bg-amber-500/10 border-amber-500/20'
      };
    case 'ADMIN_LOGIN_LOCKED':
      return {
        label: 'Brute-Force Admin Diblokir (15m)',
        desc: 'IP dibekukan otomatis selama 15 menit setelah 5x percobaan login Admin gagal.',
        color: 'text-rose-400 bg-rose-500/15 border-rose-500/30'
      };
    case 'ADMIN_LOGIN_SUCCESS':
      return {
        label: 'Login Admin (IP Baru)',
        desc: 'Login Admin Console berhasil dari alamat IP baru.',
        color: 'text-sky-400 bg-sky-500/10 border-sky-500/25'
      };
    case 'PORTAL_LOGIN_FAILED':
      return {
        label: 'Login Portal Klien Gagal',
        desc: 'Percobaan masuk Portal Klien ditolak karena email atau kata sandi salah.',
        color: 'text-amber-400 bg-amber-500/10 border-amber-500/20'
      };
    case 'PORTAL_LOGIN_LOCKED':
      return {
        label: 'Brute-Force Portal Diblokir (15m)',
        desc: 'Kombinasi IP & email dibekukan selama 15 menit setelah 5x login gagal.',
        color: 'text-rose-400 bg-rose-500/15 border-rose-500/30'
      };
    case 'PORTAL_ABUSE_RATE_LIMITED':
      return {
        label: 'Spam / Abuse Portal Diblokir',
        desc: 'Percobaan spam registrasi, OTP, atau checkout dari IP ditolak oleh rate-limiter.',
        color: 'text-rose-400 bg-rose-500/15 border-rose-500/30'
      };
    case 'TENANT_LOGIN_LOCKED':
      return {
        label: 'Brute-Force Login Sekolah (15m)',
        desc: 'Percobaan login gagal berulang (6x) di server Absenta sekolah diblokir otomatis 15 menit.',
        color: 'text-rose-400 bg-rose-500/15 border-rose-500/30'
      };
    case 'TENANT_PASSWORD_SPRAY_BLOCKED':
      return {
        label: 'Auto-Block Spraying Sekolah (24j)',
        desc: 'Bot password spraying dari IP asing diblokir otomatis selama 24 jam di server sekolah.',
        color: 'text-red-400 bg-red-500/15 border-red-500/30'
      };
    case 'UFW_IP_BLOCKED':
      return {
        label: 'IP Diblokir Firewall UFW',
        desc: 'IP penyerang diblokir permanen pada firewall VPS Gateway (UFW).',
        color: 'text-red-400 bg-red-500/15 border-red-500/30'
      };
    case 'UFW_IP_UNBLOCKED':
      return {
        label: 'Blokir UFW Dicabut',
        desc: 'Aturan blokir IP pada firewall VPS (UFW) telah dicabut oleh Admin.',
        color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/25'
      };
    default:
      return {
        label: action,
        desc: 'Aktivitas sistem yang terekam.',
        color: 'text-slate-300 bg-slate-800 border-slate-700/60'
      };
  }
};

export default function AuditLogs() {
  const [activeTab, setActiveTab] = useState<'all' | 'security'>('all');
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [securityData, setSecurityData] = useState<SecurityOverview | null>(null);
  const [cfSecurity, setCfSecurity] = useState<CloudflareSecurityOverview | null>(null);
  const [selectedCfZone, setSelectedCfZone] = useState<string>('all');
  const [expandedCfRay, setExpandedCfRay] = useState<string | null>(null);
  const [showCfConfig, setShowCfConfig] = useState(false);
  const [cfTokenInput, setCfTokenInput] = useState('');
  const [savingCfToken, setSavingCfToken] = useState(false);
  const [selectedProductId, setSelectedProductId] = useState<string>('all');
  const [loading, setLoading] = useState(false);
  const [unbanningTarget, setUnbanningTarget] = useState<string | null>(null);
  const [ufwBusyIp, setUfwBusyIp] = useState<string | null>(null);
  const [manualUfwIp, setManualUfwIp] = useState('');
  const [actionNotice, setActionNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  
  // New states for search and advanced filtering
  const [searchQuery, setSearchQuery] = useState('');
  const [eventFilter, setEventFilter] = useState('all');

  const loadData = async (forceRefreshCf = false) => {
    setLoading(true);
    try {
      const [logsRes, productsRes, secRes, cfRes] = await Promise.all([
        apiClient.get('/api/admin/logs'),
        apiClient.get('/api/admin/products'),
        apiClient.get('/api/admin/security/overview').catch(() => ({ data: { data: null } })),
        apiClient.get(`/api/admin/security/cloudflare${forceRefreshCf ? '?refresh=1' : ''}`).catch(() => ({ data: { data: null } })),
      ]);
      setLogs(logsRes.data?.data || logsRes.data || []);
      setProducts(productsRes.data?.data || []);
      setSecurityData(secRes.data?.data || null);
      setCfSecurity(cfRes.data?.data || null);
    } catch (e) {
      console.error('Failed to load audit logs', e);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveCfToken = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCfToken(true);
    setActionNotice(null);
    try {
      const res = await apiClient.post('/api/admin/security/cloudflare/config', {
        apiToken: cfTokenInput.trim(),
      });
      setActionNotice({ type: 'success', text: res.data?.message || 'Token Cloudflare berhasil disimpan.' });
      setCfTokenInput('');
      setShowCfConfig(false);
      await loadData(true);
    } catch (err: any) {
      setActionNotice({
        type: 'error',
        text: err?.response?.data?.message || 'Gagal menyimpan token Cloudflare.',
      });
    } finally {
      setSavingCfToken(false);
    }
  };

  const handleUnban = async (type: 'fail2ban' | 'login_guard', target: string) => {
    setUnbanningTarget(`${type}:${target}`);
    setActionNotice(null);
    try {
      const res = await apiClient.post('/api/admin/security/unban', { type, target });
      setActionNotice({ type: 'success', text: res.data?.message || 'Berhasil dibuka.' });
      await loadData();
    } catch (err: any) {
      setActionNotice({
        type: 'error',
        text: err?.response?.data?.message || 'Gagal membuka blokir IP/akun.',
      });
    } finally {
      setUnbanningTarget(null);
    }
  };

  const handleUfwBlock = async (ip: string, reason?: string) => {
    const cleanIp = ip.trim();
    if (!cleanIp) return;
    if (!window.confirm(`Blokir permanen IP ${cleanIp} di Firewall UFW VPS?`)) return;
    setUfwBusyIp(cleanIp);
    setActionNotice(null);
    try {
      const res = await apiClient.post('/api/admin/security/ufw-block', { ip: cleanIp, reason });
      setActionNotice({ type: 'success', text: res.data?.message || `IP ${cleanIp} berhasil diblokir di UFW.` });
      setManualUfwIp('');
      await loadData();
    } catch (err: any) {
      setActionNotice({
        type: 'error',
        text: err?.response?.data?.message || 'Gagal memblokir IP di UFW.',
      });
    } finally {
      setUfwBusyIp(null);
    }
  };

  const handleUfwUnblock = async (ip: string) => {
    const cleanIp = ip.trim();
    if (!cleanIp) return;
    setUfwBusyIp(cleanIp);
    setActionNotice(null);
    try {
      const res = await apiClient.post('/api/admin/security/ufw-unblock', { ip: cleanIp });
      setActionNotice({ type: 'success', text: res.data?.message || `Blokir UFW untuk ${cleanIp} dicabut.` });
      await loadData();
    } catch (err: any) {
      setActionNotice({
        type: 'error',
        text: err?.response?.data?.message || 'Gagal mencabut blokir IP di UFW.',
      });
    } finally {
      setUfwBusyIp(null);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const isSecurityAction = (action: string) =>
    action.startsWith('ADMIN_LOGIN_') ||
    action.startsWith('PORTAL_LOGIN_') ||
    action.startsWith('PORTAL_ABUSE_') ||
    action.startsWith('TENANT_') ||
    action.startsWith('UFW_IP_') ||
    action === 'VERIFY_FAILED_DEVICE_UNAUTHORIZED' ||
    action === 'ACTIVATE_FAILED_NOT_FOUND' ||
    action === 'REQUEST_UNKNOWN_PRODUCT_ID';

  const ufwBlockedSet = new Set((securityData?.ufw?.blockedIps || []).map((b) => b.ip));
  const ipGeoMap = securityData?.ipGeoMap || {};
  const renderIpGeoMeta = (ip?: string | null) => {
    const clean = (ip || '').replace(/^::ffff:/i, '').trim();
    const geo = clean ? ipGeoMap[clean] : undefined;
    if (!geo) return null;
    const locParts = [geo.city, geo.countryCode && geo.countryCode !== 'LAN' ? geo.countryCode : geo.country].filter(Boolean);
    return (
      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
        <span>
          {countryCodeToFlag(geo.countryCode)} {locParts.join(', ') || geo.country || '-'}
        </span>
        {geo.isp && (
          <span className="text-slate-500 truncate max-w-[190px]" title={geo.isp}>
            • {geo.isp}
          </span>
        )}
        {geo.hosting && (
          <span className="px-1.5 py-0.2 rounded bg-rose-500/15 border border-rose-500/30 text-rose-300 text-[9px] font-bold uppercase tracking-wider">
            Cloud/Bot
          </span>
        )}
        {geo.proxy && (
          <span className="px-1.5 py-0.2 rounded bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[9px] font-bold uppercase tracking-wider">
            VPN/Proxy
          </span>
        )}
      </div>
    );
  };
  const securityLogsList = logs.filter((log) => isSecurityAction(log.action));
  const activeBlockBadge =
    (securityData?.fail2ban?.currentlyBanned || 0) +
    (securityData?.activeLockouts?.length || 0) +
    (securityData?.ufw?.blockedIps?.length || 0);

  const filteredLogs = logs.filter(log => {
    // 1. Filter by Product
    const normalId = (log.productId === 'platform-absenta' || log.productId === 'absenta')
      ? 'cakola' : log.productId;
    const matchProduct = selectedProductId === 'all' || normalId === selectedProductId;

    // 2. Filter by Event Type
    let matchEvent = true;
    if (eventFilter === 'success') {
      matchEvent = 
        log.action === 'ACTIVATE_SUCCESS' || 
        log.action === 'ACTIVATE_RESTORED' || 
        log.action === 'VERIFY_ONLINE_SUCCESS' || 
        log.action === 'RECEIPT_UPLOAD_SUCCESS' ||
        log.action === 'WA_RESEND_LICENSE_SUCCESS' ||
        log.action === 'WA_LOCAL_FREE_ACTIVATION_SENT';
    } else if (eventFilter === 'security') {
      matchEvent = isSecurityAction(log.action);
    } else if (eventFilter === 'failed') {
      matchEvent = 
        log.action.includes('FAILED') || 
        log.action.includes('LOCKED') ||
        log.action.includes('MISSING') ||
        log.action.includes('UNKNOWN') ||
        log.action.includes('MISMATCH');
    } else if (eventFilter !== 'all') {
      matchEvent = log.action === eventFilter;
    }

    // 3. Filter by Search Query
    const searchLower = searchQuery.toLowerCase();
    const matchSearch = 
      !searchQuery ||
      log.licenseKey.toLowerCase().includes(searchLower) ||
      (log.ipAddress && log.ipAddress.toLowerCase().includes(searchLower)) ||
      (log.license && log.license.schoolName.toLowerCase().includes(searchLower)) ||
      (log.license && log.license.requestedSlug && log.license.requestedSlug.toLowerCase().includes(searchLower)) ||
      log.action.toLowerCase().includes(searchLower);

    return matchProduct && matchEvent && matchSearch;
  });

  // Calculate dynamic analytics from currently filtered logs
  const totalLogs = filteredLogs.length;

  const successCount = filteredLogs.filter(log => 
    log.action === 'ACTIVATE_SUCCESS' || 
    log.action === 'ACTIVATE_RESTORED' || 
    log.action === 'VERIFY_ONLINE_SUCCESS' || 
    log.action === 'RECEIPT_UPLOAD_SUCCESS' ||
    log.action === 'WA_RESEND_LICENSE_SUCCESS' ||
    log.action === 'WA_LOCAL_FREE_ACTIVATION_SENT'
  ).length;

  const failedCount = filteredLogs.filter(log => 
    log.action.includes('FAILED') || 
    log.action.includes('LOCKED') ||
    log.action.includes('MISSING') ||
    log.action.includes('UNKNOWN') ||
    log.action.includes('MISMATCH')
  ).length;

  const uniqueIps = new Set(filteredLogs.map(log => log.ipAddress).filter(Boolean)).size;

  return (
    <div className="space-y-6 text-left">
      <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4">
        <div>
          <h2 className="text-white text-2xl font-bold">Log Audit Trail & Security Center</h2>
          <p className="text-slate-400 text-sm">Rekaman aktivitas lisensi, proteksi brute-force login, dan pemantauan blokir Fail2Ban SSH VPS.</p>
        </div>
        <div className="flex items-center gap-2.5">
          <div className="inline-flex bg-slate-900 border border-slate-800 rounded-xl p-1">
            <button
              type="button"
              onClick={() => setActiveTab('all')}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 ${
                activeTab === 'all'
                  ? 'bg-indigo-600 text-white shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              Semua Log
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('security')}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 ${
                activeTab === 'security'
                  ? 'bg-rose-600 text-white shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              Security Center
              {activeBlockBadge > 0 && (
                <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                  activeTab === 'security' ? 'bg-white/20 text-white' : 'bg-rose-500/20 text-rose-400'
                }`}>
                  {activeBlockBadge}
                </span>
              )}
            </button>
          </div>
          <button
            onClick={() => loadData(true)}
            className="p-2.5 bg-slate-800 border border-slate-700 hover:bg-slate-755 text-slate-300 rounded-xl transition"
            title="Muat ulang data"
          >
            <RefreshCw className={`w-5 h-5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {actionNotice && (
        <div className={`px-4 py-3 rounded-xl border text-sm font-medium flex items-center justify-between ${
          actionNotice.type === 'success'
            ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300'
            : 'bg-rose-500/10 border-rose-500/25 text-rose-300'
        }`}>
          <span>{actionNotice.text}</span>
          <button onClick={() => setActionNotice(null)} className="text-xs opacity-70 hover:opacity-100">Tutup</button>
        </div>
      )}

      {activeTab === 'security' ? (
        <div className="space-y-6">
          {/* SECURITY KPI CARDS */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex items-center justify-between">
              <div className="space-y-1">
                <span className="text-xs text-slate-500 font-bold uppercase tracking-wider">Fail2Ban SSH Aktif</span>
                <div className="text-2xl font-black text-rose-400">
                  {securityData?.fail2ban?.currentlyBanned ?? 0} IP
                </div>
                <p className="text-[11px] text-slate-500">
                  Total diblokir: {securityData?.fail2ban?.totalBanned ?? 0} IP
                </p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-rose-500/10 flex items-center justify-center text-rose-400">
                <Server className="w-6 h-6" />
              </div>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex items-center justify-between">
              <div className="space-y-1">
                <span className="text-xs text-slate-500 font-bold uppercase tracking-wider">Lockout Login Aktif</span>
                <div className="text-2xl font-black text-amber-400">
                  {securityData?.activeLockouts?.length ?? 0}
                </div>
                <p className="text-[11px] text-slate-500">Beku sementara 15 menit</p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-amber-500/10 flex items-center justify-center text-amber-400">
                <Lock className="w-6 h-6" />
              </div>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex items-center justify-between">
              <div className="space-y-1">
                <span className="text-xs text-slate-500 font-bold uppercase tracking-wider">Insiden Keamanan</span>
                <div className="text-2xl font-black text-white">
                  {securityLogsList.length}
                </div>
                <p className="text-[11px] text-slate-500">
                  Brute-force & akses ditolak
                </p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-indigo-500/10 flex items-center justify-center text-indigo-400">
                <ShieldAlert className="w-6 h-6" />
              </div>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex items-center justify-between">
              <div className="space-y-1">
                <span className="text-xs text-slate-500 font-bold uppercase tracking-wider">IP Penyerang Unik</span>
                <div className="text-2xl font-black text-sky-400">
                  {securityData?.summary?.uniqueAttackerIps ?? 0} IP
                </div>
                <p className="text-[11px] text-slate-500">Gabungan SSH & Aplikasi</p>
              </div>
              <div className="w-12 h-12 rounded-xl bg-sky-500/10 flex items-center justify-center text-sky-400">
                <Users className="w-6 h-6" />
              </div>
            </div>
          </div>

          {/* LIVE PROTECTION PANELS */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* FAIL2BAN SSH PANEL */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-white font-bold text-base flex items-center gap-2">
                    <Server className="w-4 h-4 text-rose-400" />
                    Live Fail2Ban SSH (VPS Gateway)
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    IP publik yang otomatis diblokir setelah 3x gagal login SSH.
                  </p>
                </div>
                <span className={`px-2.5 py-1 rounded-full text-xs font-bold border ${
                  securityData?.fail2ban?.active
                    ? 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20'
                    : 'text-slate-400 bg-slate-800 border-slate-700'
                }`}>
                  {securityData?.fail2ban?.active ? 'Aktif' : 'Tidak Aktif'}
                </span>
              </div>

              {!securityData?.fail2ban?.supported ? (
                <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-400">
                  Pemantauan Fail2Ban hanya berjalan di lingkungan server Linux produksi.
                </div>
              ) : securityData.fail2ban.bannedIps.length === 0 ? (
                <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-xs text-emerald-400 flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4" />
                  Tidak ada IP SSH yang sedang diblokir saat ini.
                </div>
              ) : (
                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {securityData.fail2ban.bannedIps.map((ip) => (
                    <div
                      key={ip}
                      className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800/80"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2.5">
                          <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
                          <span className="font-mono text-sm text-rose-300 font-semibold">{ip}</span>
                          <span className="text-[11px] text-slate-500">jail: sshd</span>
                        </div>
                        {renderIpGeoMeta(ip)}
                      </div>
                      <button
                        type="button"
                        disabled={unbanningTarget === `fail2ban:${ip}`}
                        onClick={() => handleUnban('fail2ban', ip)}
                        className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1 transition disabled:opacity-50"
                      >
                        <Unlock className="w-3 h-3" />
                        {unbanningTarget === `fail2ban:${ip}` ? 'Membuka...' : 'Unban'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* ACTIVE APP LOCKOUTS PANEL */}
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-white font-bold text-base flex items-center gap-2">
                    <Lock className="w-4 h-4 text-amber-400" />
                    Lockout Brute-Force Login Aktif
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    IP / akun yang sedang dibekukan 15 menit di Admin Console & Portal Klien.
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-full text-xs font-bold text-amber-400 bg-amber-500/10 border border-amber-500/20">
                  {securityData?.activeLockouts?.length ?? 0} Aktif
                </span>
              </div>

              {!securityData?.activeLockouts || securityData.activeLockouts.length === 0 ? (
                <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 text-xs text-emerald-400 flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4" />
                  Tidak ada akun atau IP yang sedang terkunci saat ini.
                </div>
              ) : (
                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                  {securityData.activeLockouts.map((item) => (
                    <div
                      key={item.bucketKey}
                      className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800/80 gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs text-amber-300 font-semibold">{item.ipAddress}</span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 font-bold">
                            {item.scope === 'ADMIN_CONSOLE' ? 'ADMIN' : 'PORTAL'}
                          </span>
                        </div>
                        {renderIpGeoMeta(item.ipAddress)}
                        <p className="text-[11px] text-slate-400 truncate mt-0.5">
                          Target: {item.target} • {item.attempts}x gagal • sisa ~{item.remainingMinutes} menit
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={unbanningTarget === `login_guard:${item.bucketKey}`}
                        onClick={() => handleUnban('login_guard', item.bucketKey)}
                        className="shrink-0 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1 transition disabled:opacity-50"
                      >
                        <Unlock className="w-3 h-3" />
                        Buka Kunci
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* UFW FIREWALL IP BLOCKLIST PANEL */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h3 className="text-white font-bold text-base flex items-center gap-2">
                  <Ban className="w-4 h-4 text-red-400" />
                  Firewall UFW VPS (Blokir IP Permanen)
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Memblokir IP langsung di kernel firewall VPS (efektif untuk serangan langsung ke <span className="font-mono text-slate-300">api.absenta.id</span> / SSH). IP lokal &amp; WireGuard otomatis dilindungi.
                </p>
              </div>
              <span className={`px-2.5 py-1 rounded-full text-xs font-bold border shrink-0 w-fit ${
                securityData?.ufw?.active
                  ? 'text-red-300 bg-red-500/10 border-red-500/25'
                  : 'text-slate-400 bg-slate-800 border-slate-700'
              }`}>
                {securityData?.ufw?.blockedIps?.length ?? 0} IP Diblokir
              </span>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (manualUfwIp.trim()) handleUfwBlock(manualUfwIp.trim(), 'manual-admin');
              }}
              className="flex flex-col sm:flex-row gap-2.5"
            >
              <input
                type="text"
                value={manualUfwIp}
                onChange={(e) => setManualUfwIp(e.target.value)}
                placeholder="Masukkan IPv4 / IPv6 penyerang (mis. 16.59.1.66)..."
                className="flex-1 px-3.5 py-2 bg-slate-950 border border-slate-800 focus:border-red-500 focus:outline-none rounded-xl text-xs text-white font-mono"
              />
              <button
                type="submit"
                disabled={!manualUfwIp.trim() || ufwBusyIp !== null}
                className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer shrink-0"
              >
                <Ban className="w-3.5 h-3.5" />
                Blokir IP di UFW
              </button>
            </form>

            {!securityData?.ufw?.supported ? (
              <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-400">
                Manajemen Firewall UFW hanya tersedia di server Linux produksi.
              </div>
            ) : (securityData.ufw.blockedIps || []).length === 0 ? (
              <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-emerald-400 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4" />
                Belum ada IP yang diblokir secara manual di Firewall UFW.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-52 overflow-y-auto pr-1">
                {securityData.ufw.blockedIps.map((entry) => (
                  <div
                    key={entry.ip}
                    className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-slate-950 border border-red-500/20 gap-2"
                  >
                    <div className="min-w-0">
                      <div className="font-mono text-xs text-red-300 font-semibold truncate">{entry.ip}</div>
                      {renderIpGeoMeta(entry.ip)}
                      {entry.comment && (
                        <div className="text-[10px] text-slate-500 truncate mt-0.5">{entry.comment}</div>
                      )}
                    </div>
                    <button
                      type="button"
                      disabled={ufwBusyIp === entry.ip}
                      onClick={() => handleUfwUnblock(entry.ip)}
                      className="shrink-0 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1 transition disabled:opacity-50 cursor-pointer"
                    >
                      <Unlock className="w-3 h-3" />
                      {ufwBusyIp === entry.ip ? 'Mencabut...' : 'Unblock'}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* CLOUDFLARE WAF SECURITY EVENTS PANEL */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-2xl">
            <div className="px-6 py-4 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h3 className="text-white font-bold text-base flex items-center gap-2">
                  <Cloud className="w-4 h-4 text-orange-400" />
                  Cloudflare WAF Security Events (24 Jam Terakhir)
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Pemantauan otomatis bot scanner, exploit, & blokir WAF di seluruh domain Cloudflare Anda.
                </p>
              </div>
              <div className="flex items-center gap-2">
                {cfSecurity?.configured && !cfSecurity.error ? (
                  <span className="px-2.5 py-1 rounded-full text-xs font-bold text-orange-300 bg-orange-500/10 border border-orange-500/20">
                    Terhubung • {cfSecurity.zones.length} Domain ({cfSecurity.totalEvents24h} Blokir)
                  </span>
                ) : (
                  <span className="px-2.5 py-1 rounded-full text-xs font-bold text-slate-400 bg-slate-800 border border-slate-700">
                    {cfSecurity?.configured ? 'Perlu Izin Token' : 'Belum Dikonfigurasi'}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setShowCfConfig((prev) => !prev)}
                  className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition"
                >
                  <KeyRound className="w-3.5 h-3.5 text-orange-400" />
                  {showCfConfig ? 'Tutup' : 'Token API'}
                </button>
              </div>
            </div>

            {showCfConfig && (
              <form onSubmit={handleSaveCfToken} className="px-6 py-4 bg-slate-950/80 border-b border-slate-800 space-y-3">
                <div className="text-xs text-slate-300 space-y-1">
                  <p className="font-semibold text-orange-300">Cara membuat Cloudflare API Token (Read-Only, Aman):</p>
                  <p className="text-slate-400">
                    Buka Cloudflare Dashboard → <span className="text-slate-200">My Profile → API Tokens → Create Custom Token</span>, lalu beri 2 izin saja:
                    <span className="text-emerald-300 font-mono"> Zone : Zone : Read</span> dan
                    <span className="text-emerald-300 font-mono"> Zone : Analytics : Read</span> untuk <span className="text-slate-200">All zones</span>.
                  </p>
                </div>
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    type="password"
                    value={cfTokenInput}
                    onChange={(e) => setCfTokenInput(e.target.value)}
                    placeholder="Tempel Cloudflare API Token di sini (kosongkan lalu simpan untuk menghapus)..."
                    className="flex-1 px-3.5 py-2 bg-slate-900 border border-slate-700 focus:border-orange-500 focus:outline-none rounded-xl text-xs text-white font-mono"
                  />
                  <button
                    type="submit"
                    disabled={savingCfToken}
                    className="px-4 py-2 rounded-xl bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold transition disabled:opacity-50"
                  >
                    {savingCfToken ? 'Memverifikasi...' : 'Verifikasi & Simpan'}
                  </button>
                </div>
              </form>
            )}

            {cfSecurity?.error && (
              <div className="px-6 py-3 bg-amber-500/10 border-b border-amber-500/20 text-xs text-amber-300">
                {cfSecurity.error}
              </div>
            )}

            {!cfSecurity?.configured ? (
              <div className="px-6 py-8 text-center space-y-2">
                <p className="text-sm text-slate-300 font-medium">Integrasi Cloudflare WAF belum dihubungkan.</p>
                <p className="text-xs text-slate-500 max-w-lg mx-auto">
                  Klik tombol <span className="text-orange-300 font-semibold">Token API</span> di kanan atas untuk memasukkan Cloudflare API Token (read-only) agar seluruh serangan pada <span className="font-mono text-slate-400">smkn1plered.sch.id</span>, <span className="font-mono text-slate-400">absenta.id</span>, <span className="font-mono text-slate-400">eduhosta.id</span>, dan <span className="font-mono text-slate-400">barayateknologi.id</span> tampil otomatis di sini.
                </p>
              </div>
            ) : (
              <>
                {cfSecurity.zones.length > 0 && (
                  <div className="px-6 py-3 bg-slate-950/60 border-b border-slate-800 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedCfZone('all')}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${
                        selectedCfZone === 'all'
                          ? 'bg-orange-600 text-white'
                          : 'bg-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      Semua Domain ({cfSecurity.totalEvents24h})
                    </button>
                    {cfSecurity.zones.map((z) => (
                      <button
                        key={z.id}
                        type="button"
                        onClick={() => setSelectedCfZone(z.name)}
                        className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${
                          selectedCfZone === z.name
                            ? 'bg-orange-600 text-white'
                            : 'bg-slate-800 text-slate-400 hover:text-white'
                        }`}
                      >
                        {z.name} ({z.blockedCount})
                      </button>
                    ))}
                  </div>
                )}

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-800 bg-slate-950 text-slate-400 text-xs font-semibold uppercase tracking-wider">
                        <th className="pl-4 pr-2 py-3 w-8"></th>
                        <th className="px-4 py-3">Waktu</th>
                        <th className="px-4 py-3">Host & Path</th>
                        <th className="px-4 py-3">Rule / Bentuk Serangan</th>
                        <th className="px-4 py-3">Aksi</th>
                        <th className="px-4 py-3">IP & Negara / ASN</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800 text-slate-300 text-sm">
                      {(() => {
                        const visibleCfEvents = cfSecurity.events.filter(
                          (ev) => selectedCfZone === 'all' || ev.zoneName === selectedCfZone
                        );
                        if (visibleCfEvents.length === 0) {
                          return (
                            <tr>
                              <td colSpan={6} className="px-6 py-8 text-center text-xs text-slate-500">
                                Tidak ada serangan yang tercatat di Cloudflare dalam 24 jam terakhir untuk filter ini.
                              </td>
                            </tr>
                          );
                        }
                        return visibleCfEvents.map((ev) => {
                          const rowKey = `${ev.rayName}-${ev.datetime}`;
                          const isExpanded = expandedCfRay === rowKey;
                          return (
                            <React.Fragment key={rowKey}>
                              <tr
                                onClick={() => setExpandedCfRay(isExpanded ? null : rowKey)}
                                className="hover:bg-slate-800/40 transition cursor-pointer"
                              >
                                <td className="pl-4 pr-2 py-3 text-slate-500">
                                  {isExpanded ? <ChevronDown className="w-4 h-4 text-orange-400" /> : <ChevronRight className="w-4 h-4" />}
                                </td>
                                <td className="px-4 py-3 text-xs text-slate-400 whitespace-nowrap">
                                  {new Date(ev.datetime).toLocaleString('id-ID')}
                                </td>
                                <td className="px-4 py-3 max-w-xs">
                                  <div className="text-xs font-bold text-white truncate">{ev.host}</div>
                                  <div className="text-[11px] font-mono text-slate-400 truncate" title={ev.path}>
                                    <span className="text-orange-300 mr-1">{ev.method}</span>
                                    {ev.path}
                                  </div>
                                </td>
                                <td className="px-4 py-3 max-w-xs">
                                  <div className="text-xs font-semibold text-amber-300 truncate" title={ev.description || ev.source}>
                                    {ev.description || (ev.source === 'bic' ? 'Browser Integrity Check (Header Palsu)' : ev.source || 'WAF Managed Rule')}
                                  </div>
                                  <div className="text-[10px] text-slate-500 font-mono truncate">{ev.source}</div>
                                </td>
                                <td className="px-4 py-3">
                                  <span className={`inline-flex px-2 py-0.5 rounded-md text-[11px] font-bold uppercase border ${
                                    ev.action.toLowerCase().includes('block')
                                      ? 'text-rose-400 bg-rose-500/10 border-rose-500/25'
                                      : 'text-amber-400 bg-amber-500/10 border-amber-500/25'
                                  }`}>
                                    {ev.action}
                                  </span>
                                </td>
                                <td className="px-4 py-3">
                                  <div className="font-mono text-xs text-rose-300">{ev.ip}</div>
                                  <div className="text-[11px] text-slate-400 truncate max-w-[200px]">
                                    {ev.country}{ev.asnDescription ? ` • ${ev.asnDescription}` : ''}
                                  </div>
                                </td>
                              </tr>
                              {isExpanded && (
                                <tr className="bg-slate-950/90">
                                  <td colSpan={6} className="px-6 py-4">
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                                      <div className="space-y-2">
                                        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Request Details</div>
                                        <div className="grid grid-cols-[110px_1fr] gap-y-1.5 gap-x-2">
                                          <span className="text-slate-500">Ray ID</span>
                                          <span className="font-mono text-slate-200">{ev.rayName || '-'}</span>
                                          <span className="text-slate-500">IP Address</span>
                                          <span className="font-mono text-rose-300">{ev.ip}</span>
                                          <span className="text-slate-500">ASN</span>
                                          <span className="text-slate-200">{ev.asn ? `AS${ev.asn} ` : ''}{ev.asnDescription || '-'}</span>
                                          <span className="text-slate-500">Country</span>
                                          <span className="text-slate-200">{ev.country}</span>
                                          <span className="text-slate-500">HTTP Version</span>
                                          <span className="font-mono text-slate-200">{ev.protocol || 'HTTP/1.1'}</span>
                                          <span className="text-slate-500">User-Agent</span>
                                          <span className="font-mono text-slate-300 break-all">{ev.userAgent || '-'}</span>
                                        </div>
                                      </div>
                                      <div className="space-y-2">
                                        <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Target & Matched Rule</div>
                                        <div className="grid grid-cols-[110px_1fr] gap-y-1.5 gap-x-2">
                                          <span className="text-slate-500">Host</span>
                                          <span className="font-mono text-white">{ev.host}</span>
                                          <span className="text-slate-500">Method</span>
                                          <span className="font-mono text-orange-300">{ev.method}</span>
                                          <span className="text-slate-500">Referer</span>
                                          <span className="text-slate-300">{ev.refererHost || 'None (direct)'}</span>
                                          <span className="text-slate-500">Path</span>
                                          <span className="font-mono text-amber-200 break-all">{ev.path}</span>
                                          <span className="text-slate-500">Query String</span>
                                          <span className="font-mono text-slate-400 break-all">{ev.query || '(kosong)'}</span>
                                          <span className="text-slate-500">Rule / Source</span>
                                          <span className="text-amber-300 break-all">
                                            {ev.description || ev.source || '-'}
                                            {ev.ruleId ? <span className="block text-[10px] font-mono text-slate-500">Rule ID: {ev.ruleId}</span> : null}
                                          </span>
                                        </div>
                                      </div>
                                    </div>
                                  </td>
                                </tr>
                              )}
                            </React.Fragment>
                          );
                        });
                      })()}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>

          {/* FILTERED SECURITY EVENTS TABLE */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-2xl">
            <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="text-white font-bold text-sm">Riwayat Insiden Keamanan & Percobaan Serangan</h3>
                <p className="text-xs text-slate-400">Hanya menampilkan percobaan brute-force login, pemblokiran, dan akses lisensi tidak sah.</p>
              </div>
              <span className="text-xs font-bold text-rose-400 bg-rose-500/10 border border-rose-500/20 px-2.5 py-1 rounded-lg">
                {securityLogsList.length} Insiden
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 bg-slate-950 text-slate-400 text-xs font-semibold uppercase tracking-wider">
                    <th className="px-6 py-3.5">Waktu</th>
                    <th className="px-6 py-3.5">Cakupan</th>
                    <th className="px-6 py-3.5">Target / Detail</th>
                    <th className="px-6 py-3.5">Jenis Insiden</th>
                    <th className="px-6 py-3.5">IP Asli Penyerang</th>
                    <th className="px-6 py-3.5 text-right">Aksi Cepat</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 text-slate-300 text-sm">
                  {securityLogsList.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-6 py-10 text-center text-slate-500">
                        Belum ada insiden serangan aplikasi yang tercatat.
                      </td>
                    </tr>
                  ) : (
                    securityLogsList.map((log) => {
                      const info = getHumanReadableAction(log.action);
                      const cleanIp = (log.ipAddress || '').trim();
                      const canBlockIp = Boolean(cleanIp && cleanIp !== '-' && cleanIp !== 'unknown');
                      const isAlreadyUfwBlocked = canBlockIp && ufwBlockedSet.has(cleanIp);
                      return (
                        <tr key={log.id} className="hover:bg-slate-800/40 transition">
                          <td className="px-6 py-3.5 text-xs text-slate-400 whitespace-nowrap">
                            {new Date(log.createdAt).toLocaleString('id-ID')}
                          </td>
                          <td className="px-6 py-3.5 text-xs font-bold text-slate-200">
                            {log.productId}
                          </td>
                          <td className="px-6 py-3.5">
                            <div className="text-xs font-semibold text-white">
                              {log.license?.schoolName || log.licenseKey}
                            </div>
                            {log.license?.requestedSlug && (
                              <div className="text-[11px] text-slate-400">{log.license.requestedSlug}</div>
                            )}
                          </td>
                          <td className="px-6 py-3.5">
                            <span className={`inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-semibold border ${info.color}`}>
                              {info.label}
                            </span>
                          </td>
                          <td className="px-6 py-3.5">
                            <div className="font-mono text-xs text-rose-300">{log.ipAddress || '-'}</div>
                            {renderIpGeoMeta(log.ipAddress)}
                          </td>
                          <td className="px-6 py-3.5 text-right whitespace-nowrap">
                            {canBlockIp ? (
                              isAlreadyUfwBlocked ? (
                                <button
                                  type="button"
                                  disabled={ufwBusyIp === cleanIp}
                                  onClick={() => handleUfwUnblock(cleanIp)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 text-[11px] font-semibold transition cursor-pointer disabled:opacity-50"
                                >
                                  <Unlock className="w-3 h-3" />
                                  Unblock UFW
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  disabled={ufwBusyIp === cleanIp}
                                  onClick={() => handleUfwBlock(cleanIp, log.action.toLowerCase())}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-500/10 hover:bg-red-500/25 border border-red-500/30 text-red-300 text-[11px] font-semibold transition cursor-pointer disabled:opacity-50"
                                >
                                  <Ban className="w-3 h-3" />
                                  {ufwBusyIp === cleanIp ? 'Memblokir...' : 'Blokir IP (UFW)'}
                                </button>
                              )
                            ) : (
                              <span className="text-xs text-slate-600">-</span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
      <>
      {/* ANALYTICS CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Activity */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex items-center justify-between shadow-sm">
          <div className="space-y-1">
            <span className="text-xs text-slate-500 font-bold uppercase tracking-wider">Total Aktivitas</span>
            <div className="text-2xl font-black text-white">{totalLogs}</div>
          </div>
          <div className="w-12 h-12 rounded-xl bg-indigo-500/10 flex items-center justify-center text-indigo-400">
            <FileText className="w-6 h-6" />
          </div>
        </div>

        {/* Success Activities */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex items-center justify-between shadow-sm">
          <div className="space-y-1">
            <span className="text-xs text-slate-500 font-bold uppercase tracking-wider">Sukses</span>
            <div className="text-2xl font-black text-emerald-400">{successCount}</div>
          </div>
          <div className="w-12 h-12 rounded-xl bg-emerald-500/10 flex items-center justify-center text-emerald-400">
            <CheckCircle2 className="w-6 h-6" />
          </div>
        </div>

        {/* Failed Activities */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex items-center justify-between shadow-sm">
          <div className="space-y-1">
            <span className="text-xs text-slate-500 font-bold uppercase tracking-wider">Gagal / Ditolak</span>
            <div className="text-2xl font-black text-rose-400">{failedCount}</div>
          </div>
          <div className="w-12 h-12 rounded-xl bg-rose-500/10 flex items-center justify-center text-rose-450">
            <ShieldAlert className="w-6 h-6" />
          </div>
        </div>

        {/* Unique IP Addresses */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex items-center justify-between shadow-sm">
          <div className="space-y-1">
            <span className="text-xs text-slate-500 font-bold uppercase tracking-wider">IP Unik Klien</span>
            <div className="text-2xl font-black text-sky-400">{uniqueIps} IP</div>
          </div>
          <div className="w-12 h-12 rounded-xl bg-sky-500/10 flex items-center justify-center text-sky-400">
            <Users className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* FILTER & SEARCH BAR */}
      <div className="p-4 bg-slate-900 border border-slate-800 rounded-2xl shadow-xl space-y-3">
        <div className="flex flex-col md:flex-row gap-3">
          {/* Search Box */}
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-3 w-4 h-4 text-slate-500" />
            <input
              type="text"
              placeholder="Cari Sekolah, License Key, atau IP..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-slate-950 border border-slate-850 hover:border-slate-800 focus:border-indigo-500 focus:outline-none rounded-xl text-sm text-slate-200 placeholder-slate-500 transition"
            />
          </div>

          <div className="flex flex-wrap sm:flex-nowrap gap-3">
            {/* Event Filter */}
            <div className="w-full sm:w-56">
              <select
                value={eventFilter}
                onChange={(e) => setEventFilter(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-950 border border-slate-850 hover:border-slate-800 focus:border-indigo-500 focus:outline-none rounded-xl text-sm text-slate-300 font-medium cursor-pointer transition"
              >
                <option value="all">⚡ Semua Aktivitas</option>
                <option value="security">🛡️ Hanya Insiden Keamanan</option>
                <option value="success">🟢 Hanya Berhasil/Sukses</option>
                <option value="failed">🔴 Hanya Gagal/Ditolak</option>
                <option value="ACTIVATE_RESTORED">🔄 Pemulihan Sesi (Restored)</option>
                <option value="ACTIVATE_SUCCESS">🆕 Aktivasi Perangkat Baru</option>
                <option value="VERIFY_ONLINE_SUCCESS">📡 Verifikasi Online</option>
                <option value="CRON_EXPIRED">🕒 Dicabut otomatis (Cron)</option>
              </select>
            </div>

            {/* Product Filter */}
            <div className="w-full sm:w-56">
              <select
                value={selectedProductId}
                onChange={(e) => setSelectedProductId(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-950 border border-slate-850 hover:border-slate-800 focus:border-indigo-500 focus:outline-none rounded-xl text-sm text-indigo-400 font-bold cursor-pointer transition"
              >
                <option value="all">🌐 Semua Produk</option>
                {products.map((pkg) => (
                  <option key={pkg.id} value={pkg.id}>
                    📦 {pkg.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-2xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-950 text-slate-400 text-xs font-semibold uppercase tracking-wider">
                <th className="px-6 py-4">Waktu</th>
                <th className="px-6 py-4">Produk</th>
                <th className="px-6 py-4">Sekolah / Instansi</th>
                <th className="px-6 py-4">License Key</th>
                <th className="px-6 py-4">Aktivitas / Event</th>
                <th className="px-6 py-4">IP Address</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 text-slate-300 text-sm">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-10 text-center text-slate-500 font-sans">
                    {loading ? 'Memuat data...' : 'Tidak ada log aktivitas terdaftar.'}
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log) => {
                  const actionData = getHumanReadableAction(log.action);
                  return (
                    <tr key={log.id} className="hover:bg-slate-850/50 transition">
                      <td className="px-6 py-4 text-xs text-slate-500 whitespace-nowrap font-mono">
                        {new Date(log.createdAt).toLocaleString('id-ID')}
                      </td>
                      <td className="px-6 py-4 text-xs text-indigo-400 uppercase font-bold whitespace-nowrap font-mono">
                        {log.productId}
                      </td>
                      <td className="px-6 py-4 text-xs font-sans whitespace-nowrap">
                        {log.license ? (
                          <div className="flex flex-col gap-1">
                            <div className="flex items-center gap-1.5">
                              <span className="text-white font-bold">{log.license.schoolName}</span>
                              {log.license.activeOs && (
                                <div className="inline-flex items-center gap-1 text-[10px] text-slate-500 font-normal px-1.5 py-0.5 rounded bg-slate-950/80 border border-slate-800">
                                  {String(log.license.activeOs).toLowerCase().includes('windows') || String(log.license.activeOs).toLowerCase().includes('win32') ? (
                                    <span className="text-sky-400 flex items-center gap-1" title={log.license.activeOs}>
                                      <WindowsIcon className="w-3 h-3" /> Win
                                    </span>
                                  ) : (
                                    <span className="text-amber-500 flex items-center gap-1" title={log.license.activeOs}>
                                      <LinuxIcon className="w-3 h-3" /> Linux
                                    </span>
                                  )}
                                  {log.license.activeHostname && (
                                    <>
                                      <span className="text-slate-800">|</span>
                                      <span className="text-slate-400 font-mono text-[9px] truncate max-w-[80px]" title={log.license.activeHostname}>
                                        {log.license.activeHostname}
                                      </span>
                                    </>
                                  )}
                                </div>
                              )}
                            </div>
                            {log.license.requestedSlug && (
                              <span className="text-[10px] text-indigo-400 font-mono">@{log.license.requestedSlug}</span>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-500 italic">Sistem / Terhapus</span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-xs text-slate-400 font-mono">
                        {log.licenseKey}
                      </td>
                      <td className="px-6 py-4 font-sans">
                        <div className="flex flex-col gap-1 py-1">
                          <span className={`inline-flex items-center w-fit px-2.5 py-0.5 rounded-md text-[10px] font-bold border ${actionData.color}`}>
                            {actionData.label}
                          </span>
                          <span className="text-[9px] text-slate-600 font-mono mt-0.5">{log.action}</span>
                          <p className="text-slate-400 text-xs mt-0.5 font-normal max-w-xs sm:max-w-sm md:max-w-md lg:max-w-lg xl:max-w-xl break-words">
                            {actionData.desc}
                          </p>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-xs text-slate-400 font-mono">
                        {log.ipAddress || '-'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
      </>
      )}
    </div>
  );
}
