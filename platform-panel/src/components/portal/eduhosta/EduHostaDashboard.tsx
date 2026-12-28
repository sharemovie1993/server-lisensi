import React, { useEffect, useState } from 'react';
import {
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  FileText,
  Globe,
  Link2,
  Loader2,
  Lock,
  Plus,
  QrCode,
  Receipt,
  RefreshCw,
  Server,
  ShieldCheck,
  CreditCard,
  Share2,
  Copy,
  Check,
} from 'lucide-react';
import portalClient from '../../../api/portalClient';
import EduHostaPaymentModal from './EduHostaPaymentModal';
import {
  formatRupiah,
  type EduHostaBranding,
  type EduHostaPlan,
  type PortalUser,
  type WebHostInvoice,
  type WebHostService,
} from './types';

interface EduHostaDashboardProps {
  brand: EduHostaBranding;
  plans: EduHostaPlan[];
  user: PortalUser | null;
  services: WebHostService[];
  invoices: WebHostInvoice[];
  loading: boolean;
  initialOrderPlanId?: string | null;
  initialOrderDomain?: string | null;
  onConsumeInitialOrder?: () => void;
  onRefresh: () => void;
}

export default function EduHostaDashboard({
  brand,
  plans,
  user,
  services,
  invoices,
  loading,
  initialOrderPlanId = null,
  initialOrderDomain = null,
  onConsumeInitialOrder,
  onRefresh,
}: EduHostaDashboardProps) {
  const [activeTab, setActiveTab] = useState<'services' | 'invoices' | 'dns'>('services');
  const [claimCode, setClaimCode] = useState('');
  const [claimLoading, setClaimLoading] = useState(false);
  const [claimMsg, setClaimMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [showNewOrder, setShowNewOrder] = useState(false);
  const [orderPlanId, setOrderPlanId] = useState<string | null>(null);
  const [orderDomainInit, setOrderDomainInit] = useState<string>('');
  const [renewTarget, setRenewTarget] = useState<WebHostService | null>(null);
  const [payInvoiceNo, setPayInvoiceNo] = useState<string | null>(null);
  const [copiedInvLink, setCopiedInvLink] = useState<string | null>(null);

  const buildBendaharaWaMessage = (inv: WebHostInvoice) => {
    const baseUrl = window.location.origin;
    const payUrl = `${baseUrl}/pay/${encodeURIComponent(inv.invoiceNumber)}`;
    const pdfUrl = `${baseUrl}${inv.pdfUrl}`;
    return (
      `Yth. Bapak/Ibu Bendahara *${inv.schoolName || user?.schoolName || 'Sekolah'}*,\n\n` +
      `Mohon bantuan proses pembayaran tagihan layanan Web Hosting Sekolah (*${brand.brandName}*):\n` +
      `• No. Invoice: *${inv.invoiceNumber}*\n` +
      `• Layanan: ${inv.planTitle}\n` +
      `• Total Tagihan: *${formatRupiah(inv.amount)}*\n\n` +
      `💳 *Link Pembayaran Online (Virtual Account BRI/BNI/Mandiri/BCA & QRIS — Tanpa Login):*\n${payUrl}\n\n` +
      `📄 *Unduh PDF Invoice SPJ:*\n${pdfUrl}\n\n` +
      `_Jika nomor VA sebelumnya sudah kedaluwarsa, silakan klik link di atas untuk menerbitkan nomor VA baru._`
    );
  };

  const handleCopyPayLink = (inv: WebHostInvoice) => {
    const payUrl = `${window.location.origin}/pay/${encodeURIComponent(inv.invoiceNumber)}`;
    navigator.clipboard?.writeText(payUrl);
    setCopiedInvLink(inv.invoiceNumber);
    setTimeout(() => setCopiedInvLink(null), 2000);
  };

  const handleShareBendaharaWa = (inv: WebHostInvoice) => {
    const text = buildBendaharaWaMessage(inv);
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener,noreferrer');
  };

  useEffect(() => {
    if (initialOrderPlanId || initialOrderDomain) {
      if (initialOrderPlanId) setOrderPlanId(initialOrderPlanId);
      if (initialOrderDomain) setOrderDomainInit(initialOrderDomain);
      setShowNewOrder(true);
      onConsumeInitialOrder?.();
    }
  }, [initialOrderPlanId, initialOrderDomain, onConsumeInitialOrder]);

  const activeServicesCount = services.filter((s) => s.isActive).length;
  const paidInvoicesCount = invoices.filter((i) => i.status === 'paid').length;
  const unpaidInvoicesCount = invoices.filter((i) => i.status !== 'paid' && i.status !== 'cancelled').length;

  const handleClaimService = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!claimCode.trim()) return;
    setClaimLoading(true);
    setClaimMsg(null);
    try {
      const res = await portalClient.post('/api/portal/webhost-claim', { code: claimCode.trim() });
      if (res.data?.success) {
        setClaimMsg({ type: 'success', text: res.data.message || 'Layanan berhasil ditautkan!' });
        setClaimCode('');
        onRefresh();
      } else {
        setClaimMsg({ type: 'error', text: res.data?.message || 'Gagal menautkan layanan.' });
      }
    } catch (err: any) {
      setClaimMsg({ type: 'error', text: err.response?.data?.message || 'Layanan tidak ditemukan.' });
    } finally {
      setClaimLoading(false);
    }
  };

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      {/* Welcome Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700 shrink-0">
            <Building2 className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs font-bold text-emerald-700 uppercase tracking-wider">Client Area Terverifikasi</div>
            <h1 className="text-lg sm:text-xl font-black text-slate-900">
              {user?.schoolName || user?.school_name || user?.name || 'Instansi Sekolah'}
            </h1>
            <div className="text-xs text-slate-500">
              {user?.email}{user?.npsn ? ` • NPSN: ${user.npsn}` : ''}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-center">
          <button
            type="button"
            onClick={() => {
              setOrderPlanId(plans[0]?.id || null);
              setShowNewOrder(true);
            }}
            className="px-4 py-2 rounded-xl text-xs font-bold text-white flex items-center gap-1.5 shadow-sm transition hover:opacity-95"
            style={{ background: `linear-gradient(135deg, ${brand.primaryColor}, ${brand.accentColor})` }}
          >
            <Plus className="w-3.5 h-3.5" />
            Order Hosting Baru
          </button>
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5 transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Muat Ulang
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold text-slate-500">Layanan Hosting Aktif</div>
            <div className="text-2xl font-black text-slate-900 mt-1">{activeServicesCount}</div>
          </div>
          <div className="w-11 h-11 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600">
            <Server className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold text-slate-500">Tagihan Lunas (SPJ)</div>
            <div className="text-2xl font-black text-emerald-700 mt-1">{paidInvoicesCount}</div>
          </div>
          <div className="w-11 h-11 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs flex items-center justify-between">
          <div>
            <div className="text-xs font-semibold text-slate-500">Menunggu Pembayaran</div>
            <div className="text-2xl font-black text-amber-600 mt-1">{unpaidInvoicesCount}</div>
          </div>
          <div className="w-11 h-11 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-600">
            <Receipt className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setActiveTab('services')}
          className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition ${
            activeTab === 'services'
              ? 'bg-emerald-600 text-white shadow-xs'
              : 'bg-white text-slate-600 border border-slate-200 hover:border-emerald-300'
          }`}
        >
          <Server className="w-3.5 h-3.5" />
          Layanan Hosting ({services.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('invoices')}
          className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition ${
            activeTab === 'invoices'
              ? 'bg-emerald-600 text-white shadow-xs'
              : 'bg-white text-slate-600 border border-slate-200 hover:border-emerald-300'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          Tagihan &amp; Invoice SPJ ({invoices.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('dns')}
          className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition ${
            activeTab === 'dns'
              ? 'bg-emerald-600 text-white shadow-xs'
              : 'bg-white text-slate-600 border border-slate-200 hover:border-emerald-300'
          }`}
        >
          <Globe className="w-3.5 h-3.5" />
          Panduan Domain &amp; DNS
        </button>
      </div>

      {/* Services Tab */}
      {activeTab === 'services' && (
        <div className="space-y-5">
          {loading ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center text-xs text-slate-500 flex items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
              Memuat layanan web hosting...
            </div>
          ) : services.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-3">
              <div className="text-sm font-bold text-slate-900">Belum Ada Layanan Hosting Tertaut</div>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Pesan layanan Web Hosting sekolah baru sekarang, atau tautkan layanan yang sudah aktif menggunakan <strong>Kode Layanan / Nomor Invoice</strong> di bawah ini.
              </p>
              <button
                type="button"
                onClick={() => {
                  setOrderPlanId(plans[0]?.id || null);
                  setShowNewOrder(true);
                }}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl text-xs font-bold text-white shadow-sm transition hover:opacity-95"
                style={{ background: `linear-gradient(135deg, ${brand.primaryColor}, ${brand.accentColor})` }}
              >
                <Plus className="w-4 h-4" />
                Order Hosting Baru
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {services.map((svc) => (
                <div key={svc.id} className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
                    <div>
                      <div className="text-base font-extrabold text-slate-900">{svc.schoolName}</div>
                      <div className="text-xs text-slate-500 font-mono mt-0.5">
                        {svc.licenseKey} &bull; {svc.planName}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-3 py-1 rounded-full text-xs font-bold border flex items-center gap-1.5 ${
                          svc.isActive
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-amber-50 text-amber-700 border-amber-200'
                        }`}
                      >
                        {svc.isActive ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Clock className="w-3.5 h-3.5" />}
                        {svc.isActive ? 'AKTIF' : svc.status}
                      </span>
                      {svc.domain && (
                        <a
                          href={`https://${svc.domain}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 flex items-center gap-1 transition"
                        >
                          Buka Website
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => setRenewTarget(svc)}
                        className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1 shadow-2xs transition"
                      >
                        <CreditCard className="w-3 h-3" />
                        Perpanjang
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3.5">
                      <div className="text-slate-500 font-semibold mb-1 flex items-center gap-1.5">
                        <Globe className="w-3.5 h-3.5 text-emerald-600" /> Domain Website
                      </div>
                      <div className="font-bold text-slate-900 font-mono truncate">{svc.domain || 'Belum ditautkan'}</div>
                    </div>
                    <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3.5">
                      <div className="text-slate-500 font-semibold mb-1 flex items-center gap-1.5">
                        <Lock className="w-3.5 h-3.5 text-emerald-600" /> Sertifikat SSL
                      </div>
                      <div className="font-bold text-emerald-700">
                        {svc.sslActive ? 'Aktif (Auto-Renew TLS)' : 'Menunggu Aktivasi'}
                      </div>
                    </div>
                    <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3.5">
                      <div className="text-slate-500 font-semibold mb-1 flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-emerald-600" /> Masa Aktif Hingga
                      </div>
                      <div className="font-bold text-slate-900">{svc.expiresAt || '-'}</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Claim Service */}
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-700 flex items-center gap-1.5">
              <Link2 className="w-4 h-4" />
              Tautkan Layanan Web Hosting Eksisting
            </h3>
            <form onSubmit={handleClaimService} className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                value={claimCode}
                onChange={(e) => setClaimCode(e.target.value)}
                placeholder="Masukkan Kode Layanan (WEBS-...) atau Nomor Invoice (INV-...)"
                className="flex-1 h-10 px-3.5 bg-slate-50 border border-slate-300 rounded-xl text-slate-900 placeholder-slate-400 text-xs focus:border-emerald-600 focus:bg-white focus:outline-none font-mono"
              />
              <button
                type="submit"
                disabled={claimLoading}
                className="h-10 px-5 rounded-xl text-xs font-bold text-white flex items-center justify-center gap-1.5 transition hover:opacity-95 disabled:opacity-60 shrink-0"
                style={{ background: `linear-gradient(135deg, ${brand.primaryColor}, ${brand.accentColor})` }}
              >
                {claimLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Link2 className="w-4 h-4" />}
                Tautkan Layanan
              </button>
            </form>
            {claimMsg && (
              <div
                className={`px-3.5 py-2.5 rounded-xl text-xs font-medium border ${
                  claimMsg.type === 'success'
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-rose-50 text-rose-700 border-rose-200'
                }`}
              >
                {claimMsg.text}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Invoices Tab */}
      {activeTab === 'invoices' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
              <FileText className="w-4 h-4 text-emerald-600" />
              Riwayat Tagihan &amp; Dokumen SPJ ({invoices.length})
            </h3>
            {brand.suketUrl && (
              <a
                href={brand.suketUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold inline-flex items-center gap-1.5 self-start sm:self-center transition"
              >
                <Download className="w-3.5 h-3.5" />
                Unduh Suket PP 55/2022 (UMKM)
              </a>
            )}
          </div>

          {invoices.length === 0 ? (
            <div className="text-center py-8 text-xs text-slate-500">
              Belum ada tagihan tercatat pada akun ini.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-700">
                <thead className="bg-slate-50 text-slate-500 uppercase font-bold border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">No. Invoice</th>
                    <th className="py-3 px-4">Layanan</th>
                    <th className="py-3 px-4">Nominal</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Dokumen SPJ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {invoices.map((inv) => (
                    <tr key={inv.invoiceNumber} className="hover:bg-slate-50/80 transition">
                      <td className="py-3 px-4 font-mono font-bold text-slate-900">{inv.invoiceNumber}</td>
                      <td className="py-3 px-4">{inv.planTitle}</td>
                      <td className="py-3 px-4 font-bold text-slate-900">{formatRupiah(inv.amount)}</td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                            inv.status === 'paid'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-amber-50 text-amber-700 border-amber-200'
                          }`}
                        >
                          {inv.status === 'paid' ? 'LUNAS' : inv.status.toUpperCase()}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          {inv.status !== 'paid' && inv.status !== 'cancelled' && (
                            <>
                              <button
                                type="button"
                                onClick={() => setPayInvoiceNo(inv.invoiceNumber)}
                                className="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white font-bold flex items-center gap-1 shadow-2xs transition"
                              >
                                <CreditCard className="w-3.5 h-3.5" />
                                Bayar
                              </button>
                              <button
                                type="button"
                                onClick={() => handleShareBendaharaWa(inv)}
                                className="px-2.5 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-bold flex items-center gap-1 shadow-2xs transition"
                                title="Kirim link pembayaran & PDF ke WhatsApp Bendahara"
                              >
                                <Share2 className="w-3.5 h-3.5" />
                                Kirim ke Bendahara
                              </button>
                              <button
                                type="button"
                                onClick={() => handleCopyPayLink(inv)}
                                className="px-2 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 font-bold flex items-center gap-1 transition"
                                title="Salin link pembayaran publik"
                              >
                                {copiedInvLink === inv.invoiceNumber ? (
                                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </>
                          )}
                          <a
                            href={inv.pdfUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center gap-1 shadow-2xs transition"
                          >
                            <Download className="w-3.5 h-3.5" />
                            PDF
                          </a>
                          <a
                            href={inv.verifyUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 font-bold flex items-center gap-1 transition"
                          >
                            <QrCode className="w-3.5 h-3.5 text-emerald-600" />
                            TTE
                          </a>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* DNS Guide Tab */}
      {activeTab === 'dns' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-700 flex items-center gap-1.5">
              <Globe className="w-4 h-4" />
              Panduan Pointing Domain Sekolah (.sch.id)
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Untuk menghubungkan domain resmi sekolah Anda ke server hosting {brand.brandName}, arahkan CNAME/A record domain Anda sesuai instruksi aktivasi dari tim teknis kami, atau hubungi{' '}
              <a href={`mailto:${brand.email}`} className="text-emerald-700 font-semibold underline">
                {brand.email}
              </a>{' '}
              untuk bantuan konfigurasi DNS gratis.
            </p>
          </div>

          <div className="bg-emerald-50/70 border border-emerald-200/80 rounded-2xl p-6 space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-800 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4" />
              Informasi Pembayaran &amp; SPJ BOS/RKAS
            </h3>
            <p className="text-xs text-emerald-900/80 leading-relaxed">
              {brand.paymentGatewayNote || 'Pembayaran resmi diproses melalui Payment Gateway TriPay (PT Trijaya Digital Grup).'} Seluruh invoice dilengkapi QR TTE yang dapat diverifikasi langsung oleh bendahara &amp; auditor sekolah.
            </p>
          </div>
        </div>
      )}

      {(showNewOrder || renewTarget || payInvoiceNo) && (
        <EduHostaPaymentModal
          brand={brand}
          plans={plans}
          newOrderMode={showNewOrder}
          initialPlanId={orderPlanId}
          initialDomain={orderDomainInit}
          defaultSchoolName={user?.schoolName || user?.school_name || user?.name || ''}
          renewService={renewTarget}
          existingInvoiceNumber={payInvoiceNo}
          onClose={() => {
            setShowNewOrder(false);
            setOrderPlanId(null);
            setOrderDomainInit('');
            setRenewTarget(null);
            setPayInvoiceNo(null);
          }}
          onSuccessRefresh={onRefresh}
        />
      )}
    </section>
  );
}
