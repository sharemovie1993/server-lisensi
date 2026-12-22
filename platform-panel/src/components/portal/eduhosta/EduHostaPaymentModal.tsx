import React, { useEffect, useState } from 'react';
import axios from 'axios';
import {
  X,
  CreditCard,
  Copy,
  Check,
  Loader2,
  AlertCircle,
  Download,
  RefreshCw,
  CheckCircle2,
  ExternalLink,
  ShieldCheck,
  Share2,
} from 'lucide-react';
import portalClient from '../../../api/portalClient';
import { formatRupiah, type EduHostaBranding, type EduHostaPlan, type WebHostService } from './types';

interface PaymentChannel {
  code: string;
  name: string;
  group: string;
  icon_url?: string;
  fee_flat?: number;
}

interface InvoicePaymentDetail {
  invoiceNumber: string;
  planTitle: string;
  amount: number;
  status: string;
  paymentMethod: string;
  expiredTime?: string;
  paidAt?: string | null;
  paymentInstructions?: any;
  pdfUrl: string;
  verifyUrl: string;
}

interface EduHostaPaymentModalProps {
  brand: EduHostaBranding;
  plans: EduHostaPlan[];
  newOrderMode?: boolean;
  initialPlanId?: string | null;
  defaultSchoolName?: string;
  renewService?: WebHostService | null;
  existingInvoiceNumber?: string | null;
  onClose: () => void;
  onSuccessRefresh: () => void;
}

export default function EduHostaPaymentModal({
  brand,
  plans,
  newOrderMode = false,
  initialPlanId = null,
  defaultSchoolName = '',
  renewService,
  existingInvoiceNumber,
  onClose,
  onSuccessRefresh,
}: EduHostaPaymentModalProps) {
  const [channels, setChannels] = useState<PaymentChannel[]>([]);
  const [loadingChannels, setLoadingChannels] = useState(false);

  // Checkout / Order selection state
  const [selectedPlanId, setSelectedPlanId] = useState<string>(initialPlanId || plans[0]?.id || '');
  const [selectedPeriod, setSelectedPeriod] = useState<'yearly' | 'monthly'>('yearly');
  const [selectedMethod, setSelectedMethod] = useState<string>('QRIS');
  const [orderSchoolName, setOrderSchoolName] = useState<string>(defaultSchoolName);
  const [orderDomain, setOrderDomain] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Active invoice payment detail
  const [invoiceDetail, setInvoiceDetail] = useState<InvoicePaymentDetail | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  useEffect(() => {
    if (initialPlanId) {
      setSelectedPlanId(initialPlanId);
    } else if (plans.length > 0 && !selectedPlanId) {
      setSelectedPlanId(plans[0].id);
    }
  }, [plans, selectedPlanId, initialPlanId]);

  // Load existing invoice detail when opened from unpaid invoice row
  const fetchInvoiceDetail = async (invNo: string) => {
    setLoadingDetail(true);
    setError(null);
    try {
      const res = await portalClient.get(`/api/portal/webhost-invoice/${encodeURIComponent(invNo)}`);
      if (res.data?.success && res.data?.data) {
        setInvoiceDetail(res.data.data);
        if (res.data.data.status === 'paid') {
          onSuccessRefresh();
        }
      } else {
        setError(res.data?.message || 'Gagal memuat detail tagihan.');
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Gagal memuat detail tagihan.');
    } finally {
      setLoadingDetail(false);
    }
  };

  useEffect(() => {
    if (existingInvoiceNumber) {
      fetchInvoiceDetail(existingInvoiceNumber);
      return;
    }
    const loadChannels = async () => {
      setLoadingChannels(true);
      try {
        const res = await axios.get('/api/license/payment-channels', {
          params: { product_id: 'web-sekolah' },
        });
        const rawList: PaymentChannel[] = res.data?.data || [];
        // EduHosta uses 100% Payment Gateway (TriPay VA / QRIS) — hide direct company bank transfer
        const list = rawList.filter((c) => c.code.toUpperCase() !== 'MANUAL');
        setChannels(list);
        if (list.length > 0) {
          const preferred = list.find((c) => c.code === 'BRIVA') || list.find((c) => c.code === 'MANDIRIVA') || list.find((c) => c.code === 'QRIS') || list[0];
          setSelectedMethod(preferred.code);
        }
      } catch {
        setChannels([]);
      } finally {
        setLoadingChannels(false);
      }
    };
    loadChannels();
  }, [existingInvoiceNumber]);

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPlanId) return;
    if (!newOrderMode && !renewService) return;
    if (newOrderMode && (!orderDomain.trim() || !orderDomain.includes('.'))) {
      setError('Masukkan domain sekolah yang valid (contoh: smkn1contoh.sch.id).');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const endpoint = newOrderMode ? '/api/portal/webhost-order' : '/api/portal/webhost-checkout';
      const payload = newOrderMode
        ? {
            planId: selectedPlanId,
            period: selectedPeriod,
            domain: orderDomain.trim(),
            schoolName: orderSchoolName.trim() || defaultSchoolName,
            paymentMethod: selectedMethod,
          }
        : {
            licenseId: renewService!.id,
            planId: selectedPlanId,
            period: selectedPeriod,
            paymentMethod: selectedMethod,
          };

      const res = await portalClient.post(endpoint, payload);
      if (res.data?.success && res.data?.data) {
        setInvoiceDetail(res.data.data);
        onSuccessRefresh();
      } else {
        setError(res.data?.message || 'Gagal membuat tagihan.');
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Gagal memproses pembayaran.');
    } finally {
      setSubmitting(false);
    }
  };

  const copyPayCode = (text: string) => {
    navigator.clipboard?.writeText(text);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const selectedPlan = plans.find((p) => p.id === selectedPlanId);
  const hasYearly = (selectedPlan?.priceYearly || 0) > 0;
  const hasMonthly = (selectedPlan?.priceMonthly || 0) > 0;

  useEffect(() => {
    if (!selectedPlan) return;
    if (!hasMonthly && selectedPeriod === 'monthly') {
      setSelectedPeriod('yearly');
    } else if (!hasYearly && hasMonthly && selectedPeriod === 'yearly') {
      setSelectedPeriod('monthly');
    }
  }, [selectedPlan, hasMonthly, hasYearly, selectedPeriod]);

  const estimatedPrice = selectedPlan
    ? selectedPeriod === 'monthly' && hasMonthly
      ? selectedPlan.priceMonthly
      : selectedPlan.priceYearly || selectedPlan.priceMonthly * 12 || selectedPlan.priceOnetime
    : 0;

  const payInfo = invoiceDetail?.paymentInstructions || {};

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto shadow-2xl">
        {/* Header */}
        <div className="sticky top-0 bg-white border-b border-slate-100 px-6 py-4 flex items-center justify-between z-10">
          <div className="flex items-center gap-2.5">
            <div
              className="w-8 h-8 rounded-xl flex items-center justify-center text-white"
              style={{ background: `linear-gradient(135deg, ${brand.primaryColor}, ${brand.accentColor})` }}
            >
              <CreditCard className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">
                {invoiceDetail
                  ? `Pembayaran ${invoiceDetail.invoiceNumber}`
                  : newOrderMode
                  ? 'Order Layanan Web Hosting Baru'
                  : 'Perpanjang Layanan Web Hosting'}
              </h3>
              <p className="text-[11px] text-slate-500">
                {invoiceDetail
                  ? invoiceDetail.planTitle
                  : newOrderMode
                  ? `${brand.brandName} — Managed School Web Hosting`
                  : renewService?.schoolName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {error && (
            <div className="bg-rose-50 border border-rose-200 text-rose-700 px-3.5 py-2.5 rounded-xl flex items-start gap-2 text-xs font-medium">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          {loadingDetail ? (
            <div className="py-10 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
              Memuat instruksi pembayaran...
            </div>
          ) : invoiceDetail ? (
            /* ── PAYMENT INSTRUCTIONS VIEW ── */
            <div className="space-y-4">
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex items-center justify-between">
                <div>
                  <div className="text-[11px] text-slate-500 font-semibold">Total Pembayaran</div>
                  <div className="text-xl font-black text-slate-900">{formatRupiah(invoiceDetail.amount)}</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Metode: <strong>{payInfo.payment_name || invoiceDetail.paymentMethod}</strong>
                  </div>
                </div>
                <span
                  className={`px-3 py-1 rounded-full text-xs font-bold border ${
                    invoiceDetail.status === 'paid'
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-amber-50 text-amber-700 border-amber-200'
                  }`}
                >
                  {invoiceDetail.status === 'paid' ? 'LUNAS' : 'MENUNGGU BAYAR'}
                </span>
              </div>

              {invoiceDetail.status === 'paid' ? (
                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 text-center space-y-2">
                  <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
                  <div className="text-sm font-bold text-emerald-900">Pembayaran Terverifikasi Lunas!</div>
                  <p className="text-xs text-emerald-800">
                    Masa aktif hosting Anda telah diperpanjang otomatis. Silakan unduh dokumen PDF resmi untuk arsip SPJ.
                  </p>
                </div>
              ) : (
                <>
                  {payInfo.qr_url && (
                    <div className="bg-white border border-slate-200 rounded-xl p-4 text-center space-y-2">
                      <div className="text-xs font-bold text-slate-700">Scan QRIS untuk Membayar</div>
                      <img
                        src={payInfo.qr_url}
                        alt="QRIS Payment"
                        className="w-48 h-48 mx-auto rounded-lg border border-slate-200 p-2 bg-white"
                      />
                    </div>
                  )}

                  {payInfo.pay_code && (
                    <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-4 flex items-center justify-between gap-3">
                      <div>
                        <div className="text-[11px] font-semibold text-emerald-800">Nomor Virtual Account / Kode Bayar</div>
                        <div className="text-base font-black font-mono text-slate-900 tracking-wider mt-0.5">
                          {payInfo.pay_code}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => copyPayCode(payInfo.pay_code)}
                        className="px-3 py-1.5 rounded-lg bg-white border border-emerald-300 text-emerald-800 text-xs font-bold flex items-center gap-1 hover:bg-emerald-50 transition"
                      >
                        {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        {copiedCode ? 'Tersalin' : 'Salin'}
                      </button>
                    </div>
                  )}

                  {payInfo.type === 'manual' && payInfo.account_info && (
                    <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-4 text-xs text-slate-700 space-y-1">
                      <div className="font-bold text-emerald-900">Rekening Transfer Manual ({payInfo.bank_name})</div>
                      <div className="font-mono font-bold text-slate-900">{payInfo.account_info}</div>
                    </div>
                  )}

                  {Array.isArray(payInfo.instructions) && payInfo.instructions.length > 0 && (
                    <div className="space-y-2">
                      {payInfo.instructions.slice(0, 2).map((grp: any, i: number) => (
                        <div key={i} className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-xs">
                          <div className="font-bold text-slate-800 mb-1.5">{grp.title}</div>
                          <ol className="list-decimal list-inside space-y-1 text-slate-600">
                            {(grp.steps || []).map((st: string, idx: number) => (
                              <li key={idx} dangerouslySetInnerHTML={{ __html: st }} />
                            ))}
                          </ol>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={invoiceDetail.pdfUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 transition"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Unduh PDF
                  </a>
                  {invoiceDetail.status !== 'paid' && (
                    <button
                      type="button"
                      onClick={() => {
                        const baseUrl = window.location.origin;
                        const payUrl = `${baseUrl}/pay/${encodeURIComponent(invoiceDetail.invoiceNumber)}`;
                        const pdfUrl = `${baseUrl}${invoiceDetail.pdfUrl}`;
                        const msg =
                          `Yth. Bapak/Ibu Bendahara,\n\n` +
                          `Berikut link pembayaran tagihan Web Hosting (*${brand.brandName}*):\n` +
                          `• No. Invoice: *${invoiceDetail.invoiceNumber}*\n` +
                          `• Layanan: ${invoiceDetail.planTitle}\n` +
                          `• Total: *${formatRupiah(invoiceDetail.amount)}*\n\n` +
                          `💳 *Link Bayar (VA BRI/BNI/Mandiri/BCA & QRIS — Tanpa Login):*\n${payUrl}\n\n` +
                          `📄 *PDF Invoice SPJ:*\n${pdfUrl}`;
                        window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
                      }}
                      className="px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold flex items-center gap-1.5 transition"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      Kirim ke Bendahara (WA)
                    </button>
                  )}
                  {payInfo.checkout_url && invoiceDetail.status !== 'paid' && (
                    <a
                      href={payInfo.checkout_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3.5 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 text-xs font-bold flex items-center gap-1.5 transition"
                    >
                      Halaman TriPay
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
                {invoiceDetail.status !== 'paid' && (
                  <button
                    type="button"
                    onClick={() => fetchInvoiceDetail(invoiceDetail.invoiceNumber)}
                    className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5 transition"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Cek Status
                  </button>
                )}
              </div>
            </div>
          ) : (
            /* ── RENEWAL CHECKOUT FORM ── */
            <form onSubmit={handleCheckout} className="space-y-4">
              {plans.length === 0 ? (
                <div className="bg-amber-50 border border-amber-200 text-amber-800 rounded-xl p-4 text-xs">
                  Paket harga Web Hosting belum ditambahkan oleh admin. Silakan hubungi <strong>{brand.email}</strong>.
                </div>
              ) : (
                <>
                  {newOrderMode && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1.5">Nama Sekolah / Instansi</label>
                        <input
                          type="text"
                          required
                          value={orderSchoolName}
                          onChange={(e) => setOrderSchoolName(e.target.value)}
                          placeholder="Contoh: SMKN 1 Plered"
                          className="w-full h-11 px-3.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 text-xs focus:border-emerald-600 focus:bg-white focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1.5">Domain Sekolah</label>
                        <input
                          type="text"
                          required
                          value={orderDomain}
                          onChange={(e) => setOrderDomain(e.target.value)}
                          placeholder="smkn1plered.sch.id"
                          className="w-full h-11 px-3.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 font-mono text-xs focus:border-emerald-600 focus:bg-white focus:outline-none"
                        />
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">Pilih Paket Hosting</label>
                    <select
                      value={selectedPlanId}
                      onChange={(e) => setSelectedPlanId(e.target.value)}
                      className="w-full h-11 px-3.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 text-xs font-semibold focus:border-emerald-600 focus:bg-white focus:outline-none"
                    >
                      {plans.map((pl) => (
                        <option key={pl.id} value={pl.id}>
                          {pl.name} — {formatRupiah(pl.priceYearly || pl.priceMonthly)}/thn
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      {newOrderMode ? 'Periode Layanan' : 'Periode Perpanjangan'}
                    </label>
                    <div className={`grid gap-2.5 ${hasYearly && hasMonthly ? 'grid-cols-2' : 'grid-cols-1'}`}>
                      {hasYearly && (
                        <button
                          type="button"
                          onClick={() => setSelectedPeriod('yearly')}
                          className={`p-3 rounded-xl border text-left transition ${
                            selectedPeriod === 'yearly'
                              ? 'bg-emerald-50 border-emerald-500 text-emerald-900'
                              : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                          }`}
                        >
                          <div className="text-xs font-bold">1 Tahun (Rekomendasi SPJ)</div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {formatRupiah(selectedPlan?.priceYearly || 0)}
                          </div>
                        </button>
                      )}
                      {hasMonthly && (
                        <button
                          type="button"
                          onClick={() => setSelectedPeriod('monthly')}
                          className={`p-3 rounded-xl border text-left transition ${
                            selectedPeriod === 'monthly'
                              ? 'bg-emerald-50 border-emerald-500 text-emerald-900'
                              : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                          }`}
                        >
                          <div className="text-xs font-bold">1 Bulan</div>
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {formatRupiah(selectedPlan?.priceMonthly || 0)}
                          </div>
                        </button>
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">Metode Pembayaran (Payment Gateway TriPay)</label>
                    {loadingChannels ? (
                      <div className="text-xs text-slate-500 flex items-center gap-2 py-2">
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-600" />
                        Memuat metode pembayaran...
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-2 max-h-44 overflow-y-auto pr-1">
                        {channels.map((ch) => (
                          <button
                            key={ch.code}
                            type="button"
                            onClick={() => setSelectedMethod(ch.code)}
                            className={`p-2.5 rounded-xl border text-left flex items-center gap-2 transition ${
                              selectedMethod === ch.code
                                ? 'bg-emerald-50 border-emerald-500 text-emerald-900'
                                : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                            }`}
                          >
                            {ch.icon_url && (
                              <img src={ch.icon_url} alt={ch.code} className="w-7 h-5 object-contain shrink-0" />
                            )}
                            <span className="text-[11px] font-bold truncate">{ch.name}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 flex items-center justify-between text-xs">
                    <span className="text-slate-600 font-semibold">Estimasi Subtotal</span>
                    <span className="text-base font-black text-slate-900">{formatRupiah(estimatedPrice)}</span>
                  </div>

                  <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>{brand.paymentGatewayNote || 'Pembayaran resmi diproses melalui Payment Gateway TriPay.'}</span>
                  </div>

                  <button
                    type="submit"
                    disabled={submitting || !selectedPlanId}
                    className="w-full h-11 rounded-xl text-xs font-bold text-white flex items-center justify-center gap-2 shadow-md transition hover:opacity-95 disabled:opacity-60"
                    style={{ background: `linear-gradient(135deg, ${brand.primaryColor}, ${brand.accentColor})` }}
                  >
                    {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <CreditCard className="w-4 h-4" />}
                    Buat Tagihan &amp; Bayar Sekarang
                  </button>
                </>
              )}
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
