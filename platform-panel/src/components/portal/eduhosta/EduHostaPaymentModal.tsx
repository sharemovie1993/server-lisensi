import React, { useEffect, useState } from 'react';
import axios from 'axios';
import {
  X,
  CreditCard,
  Loader2,
  AlertCircle,
  ShieldCheck,
  ArrowRight,
  ArrowLeft,
  Check,
  Globe,
} from 'lucide-react';
import portalClient from '../../../api/portalClient';
import { formatRupiah, type EduHostaBranding, type EduHostaPlan, type WebHostService } from './types';
import {
  calculateChannelFee,
  calculateCheckoutBreakdown,
  type PaymentChannel,
} from './checkoutFee';
import EduHostaInvoiceStep, { type InvoicePaymentDetail } from './EduHostaInvoiceStep';

interface EduHostaPaymentModalProps {
  brand: EduHostaBranding;
  plans: EduHostaPlan[];
  newOrderMode?: boolean;
  initialPlanId?: string | null;
  initialDomain?: string;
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
  initialDomain = '',
  defaultSchoolName = '',
  renewService,
  existingInvoiceNumber,
  onClose,
  onSuccessRefresh,
}: EduHostaPaymentModalProps) {
  const [step, setStep] = useState<1 | 2 | 3>(existingInvoiceNumber ? 3 : 1);
  const [channels, setChannels] = useState<PaymentChannel[]>([]);
  const [loadingChannels, setLoadingChannels] = useState(false);

  // Step 1: Service & Plan state
  const [selectedPlanId, setSelectedPlanId] = useState<string>(initialPlanId || plans[0]?.id || '');
  const [selectedPeriod, setSelectedPeriod] = useState<'yearly' | 'monthly'>('yearly');
  const [orderSchoolName, setOrderSchoolName] = useState<string>(defaultSchoolName);
  const [orderDomain, setOrderDomain] = useState<string>(initialDomain);
  const [checkingModalDomain, setCheckingModalDomain] = useState(false);
  const [modalDomainStatus, setModalDomainStatus] = useState<{ available: boolean; message: string } | null>(null);

  const handleCheckModalDomain = async () => {
    const cleaned = orderDomain.trim();
    if (!cleaned) return;
    setCheckingModalDomain(true);
    setModalDomainStatus(null);
    try {
      const res = await axios.get('/api/public/domain-check', { params: { domain: cleaned, tld: 'sch.id' } });
      if (res.data?.success && res.data?.data) {
        setOrderDomain(res.data.data.domain);
        setModalDomainStatus({ available: res.data.data.available, message: res.data.data.message });
      }
    } catch (err: any) {
      setModalDomainStatus({ available: false, message: err.response?.data?.message || 'Format domain tidak valid.' });
    } finally {
      setCheckingModalDomain(false);
    }
  };

  // Step 2: Payment Method state
  const [selectedMethod, setSelectedMethod] = useState<string>('BRIVA');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Step 3: Active invoice detail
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

  const fetchInvoiceDetail = async (invNo: string, silent = false) => {
    if (!silent) {
      setLoadingDetail(true);
      setError(null);
    }
    try {
      const res = await portalClient.get(`/api/portal/webhost-invoice/${encodeURIComponent(invNo)}`);
      if (res.data?.success && res.data?.data) {
        setInvoiceDetail(res.data.data);
        setStep(3);
        if (res.data.data.status === 'paid') {
          onSuccessRefresh();
        }
      } else if (!silent) {
        setError(res.data?.message || 'Gagal memuat detail tagihan.');
      }
    } catch (err: any) {
      if (!silent) {
        setError(err.response?.data?.message || 'Gagal memuat detail tagihan.');
      }
    } finally {
      if (!silent) setLoadingDetail(false);
    }
  };

  // Silent auto-polling every 5s in Step 3 while awaiting payment
  useEffect(() => {
    if (step !== 3 || !invoiceDetail || invoiceDetail.status === 'paid' || invoiceDetail.status === 'cancelled') {
      return;
    }
    const timer = window.setInterval(() => {
      if (!document.hidden) {
        fetchInvoiceDetail(invoiceDetail.invoiceNumber, true);
      }
    }, 5000);
    return () => window.clearInterval(timer);
  }, [step, invoiceDetail?.invoiceNumber, invoiceDetail?.status]);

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
        // 100% Payment Gateway (TriPay) — exclude manual company bank transfer & inactive channels
        const list = rawList.filter((c) => c.code.toUpperCase() !== 'MANUAL' && c.active !== false);
        setChannels(list);
        if (list.length > 0) {
          const preferred =
            list.find((c) => c.code === 'PERMATAVA') ||
            list.find((c) => c.code === 'BRIVA') ||
            list.find((c) => c.code === 'MANDIRIVA') ||
            list[0];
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

  const basePrice = selectedPlan
    ? selectedPeriod === 'monthly' && hasMonthly
      ? selectedPlan.priceMonthly
      : selectedPlan.priceYearly || selectedPlan.priceMonthly * 12 || selectedPlan.priceOnetime
    : 0;

  const selectedChannel = channels.find((c) => c.code === selectedMethod) || null;
  const breakdown = calculateCheckoutBreakdown(basePrice, brand, selectedChannel);

  // Filter channels that support the current amount (or mark out-of-range)
  const isChannelEligible = (ch: PaymentChannel) => {
    const min = Number(ch.minimum_amount || 0);
    const max = Number(ch.maximum_amount || 0);
    if (min > 0 && breakdown.amountBeforeGateway < min) return false;
    if (max > 0 && breakdown.amountBeforeGateway > max) return false;
    return true;
  };

  useEffect(() => {
    if (channels.length === 0) return;
    if (selectedChannel && isChannelEligible(selectedChannel)) return;
    const firstEligible = channels.find(isChannelEligible);
    if (firstEligible) setSelectedMethod(firstEligible.code);
  }, [channels, breakdown.amountBeforeGateway]);

  const handleNextToPayment = () => {
    setError(null);
    if (!selectedPlanId) {
      setError('Pilih paket hosting terlebih dahulu.');
      return;
    }
    if (newOrderMode) {
      if (!orderSchoolName.trim()) {
        setError('Masukkan nama sekolah / instansi.');
        return;
      }
      if (!orderDomain.trim() || !orderDomain.includes('.')) {
        setError('Masukkan domain sekolah yang valid (contoh: smkn1plered.sch.id).');
        return;
      }
    }
    setStep(2);
  };

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPlanId) return;
    if (!newOrderMode && !renewService) return;
    if (!selectedMethod) {
      setError('Pilih metode pembayaran terlebih dahulu.');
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
        setStep(3);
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

  const stepsMeta = [
    { num: 1, label: 'Layanan' },
    { num: 2, label: 'Pembayaran' },
    { num: 3, label: 'Tagihan' },
  ] as const;

  const targetDomainDisplay = newOrderMode ? orderDomain.trim().toLowerCase() : renewService?.domain || '';

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="bg-white border-b border-slate-100 px-6 py-4 shrink-0 space-y-3">
          <div className="flex items-center justify-between">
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

          {/* Wizard Step Indicator */}
          {!existingInvoiceNumber && (
            <div className="flex items-center justify-between pt-1">
              {stepsMeta.map((s, idx) => {
                const isDone = step > s.num;
                const isCurrent = step === s.num;
                return (
                  <React.Fragment key={s.num}>
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`w-5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center transition ${
                          isDone
                            ? 'bg-emerald-600 text-white'
                            : isCurrent
                            ? 'bg-emerald-100 text-emerald-800 ring-2 ring-emerald-500/40'
                            : 'bg-slate-100 text-slate-400'
                        }`}
                      >
                        {isDone ? <Check className="w-3 h-3" /> : s.num}
                      </span>
                      <span
                        className={`text-[11px] font-bold ${
                          isCurrent ? 'text-slate-900' : isDone ? 'text-emerald-700' : 'text-slate-400'
                        }`}
                      >
                        {s.label}
                      </span>
                    </div>
                    {idx < stepsMeta.length - 1 && (
                      <div className={`flex-1 h-0.5 mx-2.5 rounded-full ${step > s.num ? 'bg-emerald-500' : 'bg-slate-200'}`} />
                    )}
                  </React.Fragment>
                );
              })}
            </div>
          )}
        </div>

        <div className="p-6 space-y-5 overflow-y-auto">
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
          ) : step === 3 && invoiceDetail ? (
            <EduHostaInvoiceStep
              brand={brand}
              invoiceDetail={invoiceDetail}
              copiedCode={copiedCode}
              onCopyCode={copyPayCode}
              onRefreshStatus={() => fetchInvoiceDetail(invoiceDetail.invoiceNumber)}
            />
          ) : plans.length === 0 ? (
            <div className="bg-amber-50 border border-amber-200 text-amber-800 rounded-xl p-4 text-xs">
              Paket harga Web Hosting belum ditambahkan oleh admin. Silakan hubungi <strong>{brand.email}</strong>.
            </div>
          ) : step === 1 ? (
            /* ── STEP 1: LAYANAN & DOMAIN ── */
            <div className="space-y-4">
              {newOrderMode ? (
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
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        required
                        value={orderDomain}
                        onChange={(e) => {
                          setOrderDomain(e.target.value);
                          setModalDomainStatus(null);
                        }}
                        placeholder="smkn1plered.sch.id"
                        className="flex-1 h-11 px-3.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 font-mono text-xs focus:border-emerald-600 focus:bg-white focus:outline-none min-w-0"
                      />
                      <button
                        type="button"
                        disabled={checkingModalDomain || !orderDomain.trim()}
                        onClick={handleCheckModalDomain}
                        className="h-11 px-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-xs font-bold transition disabled:opacity-50 shrink-0"
                        title="Cek ketersediaan domain via PANDI RDAP"
                      >
                        {checkingModalDomain ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Cek'}
                      </button>
                    </div>
                    {modalDomainStatus && (
                      <p className={`mt-1 text-[11px] font-medium ${modalDomainStatus.available ? 'text-emerald-700' : 'text-amber-700'}`}>
                        {modalDomainStatus.message}
                      </p>
                    )}
                  </div>
                </div>
              ) : (
                renewService && (
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 flex items-center gap-3">
                    <div className="w-9 h-9 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                      <Globe className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 truncate">{renewService.schoolName}</div>
                      <div className="text-[11px] font-mono text-emerald-700 truncate">
                        {renewService.domain || renewService.licenseKey}
                      </div>
                    </div>
                  </div>
                )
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

              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-1.5 text-xs">
                <div className="flex items-center justify-between text-slate-600">
                  <span>Harga Layanan</span>
                  <span className="font-bold text-slate-900">{formatRupiah(breakdown.subtotal)}</span>
                </div>
                <div className="flex items-center justify-between text-slate-500 text-[11px]">
                  <span>{breakdown.isPkp ? `PPN (${breakdown.ppnRate}%)` : 'Pajak (Non-PKP)'}</span>
                  <span>{breakdown.isPkp ? formatRupiah(breakdown.ppnAmount) : 'Rp 0 (Tanpa PPN)'}</span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleNextToPayment}
                className="w-full h-11 rounded-xl text-xs font-bold text-white flex items-center justify-center gap-2 shadow-md transition hover:opacity-95"
                style={{ background: `linear-gradient(135deg, ${brand.primaryColor}, ${brand.accentColor})` }}
              >
                Lanjut Pilih Pembayaran
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          ) : (
            /* ── STEP 2: METODE PEMBAYARAN & RINCIAN BIAYA ── */
            <form onSubmit={handleCheckout} className="space-y-4">
              {/* Compact summary of Step 1 */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <div className="font-bold text-slate-800 truncate">
                    {selectedPlan?.name}
                    {targetDomainDisplay ? ` — ${targetDomainDisplay}` : ''}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {newOrderMode ? orderSchoolName : renewService?.schoolName} •{' '}
                    {selectedPeriod === 'monthly' ? '1 Bulan' : '1 Tahun'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setStep(1);
                  }}
                  className="text-[11px] font-bold text-emerald-700 hover:underline shrink-0"
                >
                  Ubah
                </button>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-bold text-slate-700">Pilih Metode Pembayaran (TriPay)</label>
                  <span className="text-[10px] text-slate-400">Biaya admin otomatis dari TriPay</span>
                </div>
                {loadingChannels ? (
                  <div className="text-xs text-slate-500 flex items-center gap-2 py-4 justify-center">
                    <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
                    Memuat kanal pembayaran &amp; tarif TriPay...
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-52 overflow-y-auto pr-1">
                    {channels.map((ch) => {
                      const eligible = isChannelEligible(ch);
                      const fee = calculateChannelFee(breakdown.amountBeforeGateway, ch);
                      const isSelected = selectedMethod === ch.code;
                      return (
                        <button
                          key={ch.code}
                          type="button"
                          disabled={!eligible}
                          onClick={() => setSelectedMethod(ch.code)}
                          className={`p-2.5 rounded-xl border text-left flex items-center justify-between gap-2 transition ${
                            !eligible
                              ? 'bg-slate-50 border-slate-200 opacity-45 cursor-not-allowed'
                              : isSelected
                              ? 'bg-emerald-50 border-emerald-500 text-emerald-900 ring-1 ring-emerald-500/30'
                              : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            {ch.icon_url && (
                              <img src={ch.icon_url} alt={ch.code} className="w-7 h-5 object-contain shrink-0" />
                            )}
                            <div className="min-w-0">
                              <div className="text-[11px] font-bold truncate">{ch.name}</div>
                              <div
                                className={`text-[10px] font-semibold ${
                                  !eligible
                                    ? 'text-rose-500'
                                    : fee.isFreeForCustomer
                                    ? 'text-emerald-600'
                                    : 'text-slate-500'
                                }`}
                              >
                                {!eligible
                                  ? `Maks ${formatRupiah(Number(ch.maximum_amount || 0))}`
                                  : fee.badgeText}
                              </div>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Transparent Live Cost Breakdown */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2 text-xs">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 pb-1 border-b border-slate-200/80">
                  Rincian Tagihan
                </div>
                <div className="flex items-center justify-between text-slate-600">
                  <span>{breakdown.isPkp ? 'Harga Layanan (DPP)' : 'Harga Layanan'}</span>
                  <span className="font-semibold text-slate-900">{formatRupiah(breakdown.subtotal)}</span>
                </div>
                <div className="flex items-center justify-between text-slate-600">
                  <span>{breakdown.isPkp ? `PPN (${breakdown.ppnRate}%)` : 'Pajak (Non-PKP)'}</span>
                  <span className="font-semibold text-slate-900">
                    {breakdown.isPkp ? formatRupiah(breakdown.ppnAmount) : 'Rp 0'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-slate-600">
                  <span>
                    Biaya Admin Gateway
                    {selectedChannel ? ` (${selectedChannel.code})` : ''}
                  </span>
                  {breakdown.isFreeForCustomer ? (
                    <span className="font-bold text-emerald-700">Rp 0 (Ditanggung EduHosta)</span>
                  ) : (
                    <span className="font-semibold text-slate-900">+ {formatRupiah(breakdown.customerFee)}</span>
                  )}
                </div>
                <div className="pt-2 border-t border-slate-200 flex items-center justify-between">
                  <span className="font-bold text-slate-900">Total yang Dibayar</span>
                  <span className="text-base font-black text-emerald-700">{formatRupiah(breakdown.grandTotal)}</span>
                </div>
              </div>

              <div className="text-[11px] text-slate-500 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>{brand.paymentGatewayNote || 'Pembayaran resmi diproses melalui Payment Gateway TriPay.'}</span>
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setError(null);
                    setStep(1);
                  }}
                  className="h-11 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5 transition"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Kembali
                </button>
                <button
                  type="submit"
                  disabled={submitting || !selectedPlanId || !selectedMethod}
                  className="flex-1 h-11 rounded-xl text-xs font-bold text-white flex items-center justify-center gap-2 shadow-md transition hover:opacity-95 disabled:opacity-60"
                  style={{ background: `linear-gradient(135deg, ${brand.primaryColor}, ${brand.accentColor})` }}
                >
                  {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <CreditCard className="w-4 h-4" />}
                  Buat Tagihan &amp; Bayar Sekarang
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
