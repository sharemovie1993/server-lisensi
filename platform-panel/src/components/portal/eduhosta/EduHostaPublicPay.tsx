import React, { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import {
  AlertCircle,
  BookOpen,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  Globe,
  Loader2,
  QrCode,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import EduHostaShell from './EduHostaShell';
import { DEFAULT_EDUHOSTA_BRANDING, formatRupiah, type EduHostaBranding } from './types';
import { calculateChannelFee, calculateCheckoutBreakdown, type PaymentChannel } from './checkoutFee';

interface PublicInvoiceData {
  invoiceNumber: string;
  productId: string;
  schoolName: string;
  domain: string | null;
  licenseKey: string;
  planTitle: string;
  amount: number;
  subtotalAmount: number;
  isPkp?: boolean;
  ppnRate?: number;
  ppnAmount?: number;
  adminFee?: number;
  status: string;
  isExpired: boolean;
  paymentMethod: string;
  expiredTime?: string;
  paidAt?: string | null;
  paymentInstructions?: any;
  branding?: EduHostaBranding;
  pdfUrl: string;
  verifyUrl: string;
}

interface EduHostaPublicPayProps {
  invoiceNumber: string;
  navigate: (path: string) => void;
}

export default function EduHostaPublicPay({ invoiceNumber, navigate }: EduHostaPublicPayProps) {
  const [data, setData] = useState<PublicInvoiceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [channels, setChannels] = useState<PaymentChannel[]>([]);
  const [selectedMethod, setSelectedMethod] = useState('BRIVA');
  const [refreshingVa, setRefreshingVa] = useState(false);
  const [refreshMsg, setRefreshMsg] = useState<string | null>(null);
  const [showMethodPicker, setShowMethodPicker] = useState(false);
  const [openGuideIdx, setOpenGuideIdx] = useState<number | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const parseExpiryMs = (raw?: string | number | null): number | null => {
    if (raw === null || raw === undefined || raw === '') return null;
    const num = Number(raw);
    if (Number.isFinite(num) && num > 0) {
      return num > 1e12 ? num : num * 1000;
    }
    const parsed = Date.parse(String(raw));
    return Number.isNaN(parsed) ? null : parsed;
  };

  const expiryMs = parseExpiryMs(data?.expiredTime || data?.paymentInstructions?.expired_time);
  const remainingSec = expiryMs ? Math.max(0, Math.floor((expiryMs - nowMs) / 1000)) : null;
  const effectiveExpired = Boolean(
    data &&
      data.status !== 'paid' &&
      data.status !== 'cancelled' &&
      (data.isExpired || (expiryMs !== null && nowMs >= expiryMs))
  );

  const formattedExpiryWib = expiryMs
    ? new Intl.DateTimeFormat('id-ID', {
        weekday: 'short',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'Asia/Jakarta',
      }).format(new Date(expiryMs)) + ' WIB'
    : null;

  const formatCountdown = (totalSec: number): string => {
    const hrs = Math.floor(totalSec / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${pad(hrs)}j ${pad(mins)}m ${pad(secs)}d`;
  };

  const loadInvoice = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true);
      setError(null);
    }
    try {
      const res = await axios.get(`/api/public/invoice-pay/${encodeURIComponent(invoiceNumber)}`);
      if (res.data?.success && res.data?.data) {
        const inv: PublicInvoiceData = res.data.data;
        setData(inv);
        const b = inv.branding || DEFAULT_EDUHOSTA_BRANDING;
        document.title = `Pembayaran ${inv.invoiceNumber} — ${b.brandName}`;
        const hasGatewayPay = Boolean(inv.paymentInstructions?.pay_code || inv.paymentInstructions?.qr_url);
        if (!silent && inv.status !== 'paid' && (inv.isExpired || !hasGatewayPay)) {
          setShowMethodPicker(true);
        }
      } else if (!silent) {
        setError(res.data?.message || 'Invoice tidak ditemukan.');
      }
    } catch (err: any) {
      if (!silent) {
        setError(err.response?.data?.message || 'Invoice tidak ditemukan.');
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, [invoiceNumber]);

  useEffect(() => {
    loadInvoice();
  }, [loadInvoice]);

  // Live 1-second countdown ticker while awaiting payment
  useEffect(() => {
    if (!data || data.status === 'paid' || data.status === 'cancelled' || effectiveExpired || !expiryMs) return;
    const tick = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(tick);
  }, [data?.status, effectiveExpired, expiryMs]);

  // Automatically open payment method picker as soon as VA/QRIS expires
  useEffect(() => {
    if (effectiveExpired && !showMethodPicker) {
      setShowMethodPicker(true);
    }
  }, [effectiveExpired, showMethodPicker]);

  // Silent auto-polling every 5s while awaiting payment (stops automatically once paid or expired)
  useEffect(() => {
    if (!data || data.status === 'paid' || data.status === 'cancelled' || effectiveExpired) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) {
        loadInvoice(true);
      }
    }, 5000);
    return () => window.clearInterval(timer);
  }, [data?.status, effectiveExpired, loadInvoice]);

  useEffect(() => {
    if (!data || data.status === 'paid') return;
    axios
      .get('/api/license/payment-channels', { params: { product_id: data.productId || 'web-sekolah' } })
      .then((res) => {
        const list: PaymentChannel[] = (res.data?.data || []).filter(
          (c: PaymentChannel) => c.code.toLowerCase() !== 'manual'
        );
        setChannels(list);
        if (list.length > 0) {
          const preferred = list.find((c) => c.code === 'BRIVA') || list.find((c) => c.code === 'QRIS') || list[0];
          setSelectedMethod(preferred.code);
        }
      })
      .catch(() => {});
  }, [data?.productId, data?.status]);

  const handleRefreshPayment = async () => {
    if (!data) return;
    setRefreshingVa(true);
    setRefreshMsg(null);
    setError(null);
    try {
      const res = await axios.post(`/api/public/invoice-pay/${encodeURIComponent(data.invoiceNumber)}/refresh`, {
        paymentMethod: selectedMethod,
      });
      if (res.data?.success) {
        setRefreshMsg(res.data.message || 'Nomor pembayaran berhasil diperbarui.');
        setShowMethodPicker(false);
        await loadInvoice();
      } else {
        setError(res.data?.message || 'Gagal menerbitkan nomor pembayaran baru.');
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Gagal menerbitkan nomor pembayaran baru.');
    } finally {
      setRefreshingVa(false);
    }
  };

  const copyCode = (text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const brand = data?.branding || DEFAULT_EDUHOSTA_BRANDING;
  const payInfo = data?.paymentInstructions || {};
  const isPaid = data?.status === 'paid';
  const currentSubtotal = Number(data?.subtotalAmount || payInfo.base_price || data?.amount || 0);
  const currentIsPkp = typeof data?.isPkp === 'boolean' ? data.isPkp : brand.isPkp === true;
  const currentPpnRate = Number(data?.ppnRate ?? brand.ppnRate ?? 11);
  const currentPpnAmount = Number(data?.ppnAmount ?? payInfo.ppn_amount ?? 0);
  const currentAdminFee = Number(data?.adminFee ?? payInfo.admin_fee ?? 0);
  const selectedSwitchChannel = channels.find((c) => c.code === selectedMethod) || null;
  const switchPreview = calculateCheckoutBreakdown(currentSubtotal, brand, selectedSwitchChannel);

  return (
    <EduHostaShell
      brand={brand}
      isClientView={true}
      isAuthenticated={false}
      navigate={navigate}
      onLogout={() => navigate('/')}
      hideFooter={true}
    >
      <section className="max-w-2xl mx-auto px-4 py-8 sm:py-12 space-y-5">
        {loading && !data ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
            <Loader2 className="w-5 h-5 animate-spin text-emerald-600" />
            Memuat informasi pembayaran invoice...
          </div>
        ) : error && !data ? (
          <div className="bg-white border border-rose-200 rounded-2xl p-8 text-center space-y-3">
            <AlertCircle className="w-8 h-8 text-rose-500 mx-auto" />
            <h1 className="text-base font-extrabold text-slate-900">Tagihan Tidak Ditemukan</h1>
            <p className="text-xs text-slate-600">{error}</p>
          </div>
        ) : data ? (
          <>
            {/* Top Summary Card */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                    Pembayaran Online Resmi • {brand.brandName}
                  </div>
                  <h1 className="text-lg font-black font-mono text-slate-900 mt-0.5">{data.invoiceNumber}</h1>
                  <div className="text-xs text-slate-500 flex items-center gap-1.5 mt-1">
                    <Building2 className="w-3.5 h-3.5 text-emerald-600" />
                    <strong className="text-slate-800">{data.schoolName}</strong>
                    {data.domain && (
                      <>
                        <span>&bull;</span>
                        <Globe className="w-3 h-3 text-emerald-600" />
                        <span className="font-mono">{data.domain}</span>
                      </>
                    )}
                  </div>
                </div>
                <span
                  className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold border self-start flex items-center gap-1.5 ${
                    isPaid
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : data.isExpired
                      ? 'bg-rose-50 text-rose-700 border-rose-200'
                      : 'bg-amber-50 text-amber-700 border-amber-200'
                  }`}
                >
                  {isPaid ? <CheckCircle2 className="w-4 h-4" /> : <Clock className="w-4 h-4" />}
                  {isPaid ? 'LUNAS / PAID' : data.isExpired ? 'VA KEDALUWARSA' : 'MENUNGGU PEMBAYARAN'}
                </span>
              </div>

              <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-4 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-slate-800">{data.planTitle}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      ID Layanan: <code className="font-mono">{data.licenseKey}</code>
                    </div>
                  </div>
                  <div className="sm:text-right">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">Total Pembayaran</div>
                    <div className="text-2xl font-black text-emerald-900">{formatRupiah(data.amount)}</div>
                  </div>
                </div>
                <div className="pt-2.5 border-t border-emerald-200/70 grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
                  <div className="flex sm:flex-col justify-between">
                    <span className="text-slate-500">{currentIsPkp ? 'Harga Layanan (DPP)' : 'Harga Layanan'}</span>
                    <span className="font-bold text-slate-800">{formatRupiah(currentSubtotal)}</span>
                  </div>
                  <div className="flex sm:flex-col justify-between">
                    <span className="text-slate-500">{currentIsPkp ? `PPN (${currentPpnRate}%)` : 'Pajak (Non-PKP)'}</span>
                    <span className="font-bold text-slate-800">{currentIsPkp ? formatRupiah(currentPpnAmount) : 'Rp 0'}</span>
                  </div>
                  <div className="flex sm:flex-col justify-between">
                    <span className="text-slate-500">Biaya Admin Gateway</span>
                    <span className={currentAdminFee === 0 ? 'font-bold text-emerald-700' : 'font-bold text-slate-800'}>
                      {currentAdminFee === 0 ? 'Rp 0 (Ditanggung EduHosta)' : `+ ${formatRupiah(currentAdminFee)}`}
                    </span>
                  </div>
                </div>
              </div>

              {error && (
                <div className="bg-rose-50 border border-rose-200 text-rose-700 px-3.5 py-2.5 rounded-xl text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {refreshMsg && (
                <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-3.5 py-2.5 rounded-xl text-xs flex items-center gap-2 font-medium">
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                  <span>{refreshMsg}</span>
                </div>
              )}

              {isPaid ? (
                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-5 text-center space-y-2.5">
                  <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
                  <div className="text-base font-extrabold text-emerald-900">Pembayaran Sudah Terverifikasi Lunas!</div>
                  <p className="text-xs text-emerald-800 max-w-md mx-auto">
                    Terima kasih. Silakan unduh dokumen PDF Invoice Resmi (termasuk Lampiran Suket UMKM jika tersedia) untuk arsip SPJ BOS/RKAS sekolah Anda.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Expired Banner when VA/QRIS has passed deadline */}
                  {effectiveExpired && (
                    <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 flex items-start gap-2.5 text-xs text-amber-900">
                      <Clock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <div>
                        <div className="font-bold">Waktu Pembayaran VA / QRIS Sudah Kedaluwarsa</div>
                        <p className="text-[11px] text-amber-800 mt-0.5">
                          {formattedExpiryWib ? `Batas waktu berakhir pada ${formattedExpiryWib}. ` : ''}
                          Silakan pilih ulang metode pembayaran di bawah untuk menerbitkan nomor VA / QRIS baru secara instan.
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Active VA / QRIS Box */}
                  {!effectiveExpired && (payInfo.pay_code || payInfo.qr_url) && (
                    <div className="space-y-3">
                      {formattedExpiryWib && remainingSec !== null && (
                        <div
                          className={`rounded-xl px-4 py-2.5 border flex flex-wrap items-center justify-between gap-2 text-xs ${
                            remainingSec <= 3600
                              ? 'bg-rose-50 border-rose-200 text-rose-800'
                              : 'bg-amber-50/80 border-amber-200 text-amber-900'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <Clock className={`w-4 h-4 shrink-0 ${remainingSec <= 3600 ? 'text-rose-600' : 'text-amber-600'}`} />
                            <span>
                              Batas pembayaran: <strong>{formattedExpiryWib}</strong>
                            </span>
                          </div>
                          <span
                            className={`px-2.5 py-0.5 rounded-full font-mono text-[11px] font-extrabold ${
                              remainingSec <= 3600
                                ? 'bg-rose-100 text-rose-700 border border-rose-200'
                                : 'bg-amber-100 text-amber-800 border border-amber-200'
                            }`}
                          >
                            Sisa {formatCountdown(remainingSec)}
                          </span>
                        </div>
                      )}
                      {payInfo.qr_url && (
                        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-center space-y-2">
                          <div className="text-xs font-bold text-slate-700">Scan QRIS ({payInfo.payment_name || 'QRIS'})</div>
                          <img
                            src={payInfo.qr_url}
                            alt="QRIS"
                            className="w-52 h-52 mx-auto rounded-xl border border-slate-200 p-2 bg-white"
                          />
                        </div>
                      )}

                      {payInfo.pay_code && (
                        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div>
                            <div className="text-[11px] font-semibold text-slate-500">
                              Nomor Virtual Account ({payInfo.payment_name || data.paymentMethod})
                            </div>
                            <div className="text-xl font-black font-mono text-slate-900 tracking-wider mt-0.5 select-all">
                              {payInfo.pay_code}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => copyCode(payInfo.pay_code)}
                            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition shrink-0"
                          >
                            {copiedCode ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                            {copiedCode ? 'Tersalin' : 'Salin Nomor VA'}
                          </button>
                        </div>
                      )}

                      {Array.isArray(payInfo.instructions) && payInfo.instructions.length > 0 && (
                        <div className="border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-200 bg-white">
                          <div className="px-3.5 py-2.5 bg-slate-50/80 flex items-center gap-2 text-[11px] font-bold text-slate-600">
                            <BookOpen className="w-3.5 h-3.5 text-emerald-600" />
                            Panduan Pembayaran ({payInfo.instructions.length} kanal)
                          </div>
                          {payInfo.instructions.map((grp: any, i: number) => {
                            const isOpen = openGuideIdx === i;
                            return (
                              <div key={i}>
                                <button
                                  type="button"
                                  onClick={() => setOpenGuideIdx(isOpen ? null : i)}
                                  className="w-full px-3.5 py-2.5 flex items-center justify-between text-left text-xs font-semibold text-slate-800 hover:bg-slate-50 transition"
                                >
                                  <span>{grp.title}</span>
                                  <ChevronDown
                                    className={`w-4 h-4 text-slate-400 transition-transform ${isOpen ? 'rotate-180 text-emerald-600' : ''}`}
                                  />
                                </button>
                                {isOpen && (
                                  <div className="px-4 pb-3.5 pt-1 bg-slate-50/40">
                                    <ol className="list-decimal list-inside space-y-1 text-[11px] text-slate-600 leading-relaxed">
                                      {(grp.steps || []).map((st: string, idx: number) => (
                                        <li key={idx} dangerouslySetInnerHTML={{ __html: st }} />
                                      ))}
                                    </ol>
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Switch Bank / Refresh Expired VA Section */}
                  <div className="border-t border-slate-100 pt-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-700">
                        {effectiveExpired || (!payInfo.pay_code && !payInfo.qr_url)
                          ? 'Pilih Bank Virtual Account / QRIS untuk Membayar:'
                          : 'Ingin ganti Bank VA atau nomor VA sudah kedaluwarsa?'}
                      </span>
                      {!showMethodPicker && (
                        <button
                          type="button"
                          onClick={() => setShowMethodPicker(true)}
                          className="text-xs font-bold text-emerald-700 hover:underline"
                        >
                          Ganti Metode / Perbarui VA
                        </button>
                      )}
                    </div>

                    {showMethodPicker && (
                      <div className="space-y-3 bg-slate-50 border border-slate-200 rounded-xl p-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {channels.map((ch) => {
                            const fee = calculateChannelFee(switchPreview.amountBeforeGateway, ch);
                            const max = Number(ch.maximum_amount || 0);
                            const min = Number(ch.minimum_amount || 0);
                            const eligible =
                              (min <= 0 || switchPreview.amountBeforeGateway >= min) &&
                              (max <= 0 || switchPreview.amountBeforeGateway <= max);
                            return (
                              <button
                                key={ch.code}
                                type="button"
                                disabled={!eligible}
                                onClick={() => setSelectedMethod(ch.code)}
                                className={`p-2.5 rounded-xl border text-left flex items-center gap-2 transition ${
                                  !eligible
                                    ? 'bg-slate-50 border-slate-200 opacity-45 cursor-not-allowed'
                                    : selectedMethod === ch.code
                                    ? 'bg-emerald-50 border-emerald-500 text-emerald-900'
                                    : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                                }`}
                              >
                                {ch.icon_url && <img src={ch.icon_url} alt={ch.code} className="w-7 h-5 object-contain shrink-0" />}
                                <div className="min-w-0">
                                  <div className="text-[11px] font-bold truncate">{ch.name}</div>
                                  <div className={`text-[10px] font-semibold ${!eligible ? 'text-rose-500' : fee.isFreeForCustomer ? 'text-emerald-600' : 'text-slate-500'}`}>
                                    {!eligible ? `Maks ${formatRupiah(max)}` : fee.badgeText}
                                  </div>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                        <div className="bg-white border border-slate-200 rounded-xl p-3 space-y-1 text-[11px] text-slate-600">
                          <div className="flex justify-between">
                            <span>{switchPreview.isPkp ? 'Harga Layanan (DPP)' : 'Harga Layanan'}</span>
                            <span className="font-semibold text-slate-900">{formatRupiah(switchPreview.subtotal)}</span>
                          </div>
                          <div className="flex justify-between">
                            <span>{switchPreview.isPkp ? `PPN (${switchPreview.ppnRate}%)` : 'Pajak (Non-PKP)'}</span>
                            <span className="font-semibold text-slate-900">
                              {switchPreview.isPkp ? formatRupiah(switchPreview.ppnAmount) : 'Rp 0'}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span>Biaya Admin Gateway ({selectedMethod})</span>
                            <span className={switchPreview.isFreeForCustomer ? 'font-bold text-emerald-700' : 'font-semibold text-slate-900'}>
                              {switchPreview.isFreeForCustomer ? 'Rp 0 (Ditanggung EduHosta)' : `+ ${formatRupiah(switchPreview.customerFee)}`}
                            </span>
                          </div>
                          <div className="flex justify-between pt-1.5 border-t border-slate-200 text-xs font-extrabold text-emerald-800">
                            <span>Total Baru yang Dibayar</span>
                            <span>{formatRupiah(switchPreview.grandTotal)}</span>
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={refreshingVa || channels.length === 0}
                          onClick={handleRefreshPayment}
                          className="w-full h-11 rounded-xl text-xs font-bold text-white flex items-center justify-center gap-2 shadow-sm transition hover:opacity-95 disabled:opacity-60"
                          style={{ background: `linear-gradient(135deg, ${brand.primaryColor}, ${brand.accentColor})` }}
                        >
                          {refreshingVa ? <Loader2 className="w-4 h-4 animate-spin" /> : <CreditCard className="w-4 h-4" />}
                          Terbitkan Nomor Pembayaran ({selectedMethod})
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Bottom Actions */}
              <div className="flex flex-wrap items-center justify-between gap-2.5 pt-4 border-t border-slate-100">
                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={data.pdfUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-xs transition"
                  >
                    <Download className="w-4 h-4" />
                    Unduh PDF Invoice SPJ
                  </a>
                  <a
                    href={data.verifyUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3.5 py-2.5 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 text-xs font-bold flex items-center gap-1.5 transition"
                  >
                    <QrCode className="w-4 h-4 text-emerald-600" />
                    Verifikasi TTE
                  </a>
                  {payInfo.checkout_url && !isPaid && !data.isExpired && (
                    <a
                      href={payInfo.checkout_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3.5 py-2.5 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 text-xs font-bold flex items-center gap-1.5 transition"
                    >
                      Halaman TriPay
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>

                {!isPaid && (
                  <button
                    type="button"
                    onClick={() => loadInvoice(false)}
                    disabled={loading}
                    className="px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5 transition"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                    Cek Status
                  </button>
                )}
              </div>
            </div>

            {/* Security Notice */}
            <div className="bg-white border border-slate-200 rounded-2xl p-4 flex items-start gap-3 text-xs text-slate-600">
              <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <strong className="text-slate-900">Pembayaran Aman via Payment Gateway Resmi.</strong>{' '}
                {brand.paymentGatewayNote || 'Pembayaran diproses otomatis melalui TriPay (PT Trijaya Digital Grup).'} Status invoice akan berubah menjadi <strong>LUNAS</strong> secara otomatis setelah transfer terverifikasi.
              </div>
            </div>
          </>
        ) : null}
      </section>
    </EduHostaShell>
  );
}
