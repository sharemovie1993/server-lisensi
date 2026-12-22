import { useState } from 'react';
import {
  Copy,
  Check,
  Download,
  RefreshCw,
  CheckCircle2,
  ExternalLink,
  Share2,
  ChevronDown,
  BookOpen,
} from 'lucide-react';
import { formatRupiah, type EduHostaBranding } from './types';

export interface InvoicePaymentDetail {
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

interface EduHostaInvoiceStepProps {
  brand: EduHostaBranding;
  invoiceDetail: InvoicePaymentDetail;
  copiedCode: boolean;
  onCopyCode: (text: string) => void;
  onRefreshStatus: () => void;
}

export default function EduHostaInvoiceStep({
  brand,
  invoiceDetail,
  copiedCode,
  onCopyCode,
  onRefreshStatus,
}: EduHostaInvoiceStepProps) {
  const [openGuideIdx, setOpenGuideIdx] = useState<number | null>(null);

  const payInfo = invoiceDetail.paymentInstructions || {};
  const basePrice = Number(payInfo.base_price || 0);
  const isPkp = typeof payInfo.is_pkp === 'boolean' ? payInfo.is_pkp : brand.isPkp === true;
  const ppnRate = Number(payInfo.ppn_rate ?? brand.ppnRate ?? 11);
  const ppnAmount = Number(payInfo.ppn_amount || 0);
  const adminFee = Number(payInfo.admin_fee || 0);
  const hasBreakdown = basePrice > 0;
  const instructionGroups: any[] = Array.isArray(payInfo.instructions) ? payInfo.instructions : [];

  return (
    <div className="space-y-4">
      {/* Total & Breakdown Card */}
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-[11px] text-slate-500 font-semibold">Total Pembayaran</div>
            <div className="text-2xl font-black text-slate-900 tracking-tight mt-0.5">
              {formatRupiah(invoiceDetail.amount)}
            </div>
            <div className="text-[11px] text-slate-500 mt-0.5">
              Metode: <strong className="text-slate-700">{payInfo.payment_name || invoiceDetail.paymentMethod}</strong>
            </div>
          </div>
          <span
            className={`px-3 py-1 rounded-full text-[11px] font-bold border shrink-0 ${
              invoiceDetail.status === 'paid'
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-amber-50 text-amber-700 border-amber-200'
            }`}
          >
            {invoiceDetail.status === 'paid' ? 'LUNAS' : 'MENUNGGU BAYAR'}
          </span>
        </div>

        {hasBreakdown && (
          <div className="pt-2.5 border-t border-slate-200/80 grid grid-cols-3 gap-2 text-[11px]">
            <div>
              <div className="text-slate-400">{isPkp ? 'DPP Layanan' : 'Harga Layanan'}</div>
              <div className="font-bold text-slate-800 mt-0.5">{formatRupiah(basePrice)}</div>
            </div>
            <div>
              <div className="text-slate-400">{isPkp ? `PPN (${ppnRate}%)` : 'Pajak (Non-PKP)'}</div>
              <div className="font-bold text-slate-800 mt-0.5">{isPkp ? formatRupiah(ppnAmount) : 'Rp 0'}</div>
            </div>
            <div>
              <div className="text-slate-400">Admin Gateway</div>
              <div className={`font-bold mt-0.5 ${adminFee === 0 ? 'text-emerald-700' : 'text-slate-800'}`}>
                {adminFee === 0 ? 'Rp 0 (Gratis)' : `+ ${formatRupiah(adminFee)}`}
              </div>
            </div>
          </div>
        )}
      </div>

      {invoiceDetail.status === 'paid' ? (
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-5 text-center space-y-2">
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
                className="w-44 h-44 mx-auto rounded-lg border border-slate-200 p-2 bg-white"
              />
            </div>
          )}

          {payInfo.pay_code && (
            <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl px-4 py-3.5 flex items-center justify-between gap-3">
              <div>
                <div className="text-[11px] font-semibold text-emerald-800">Nomor Virtual Account / Kode Bayar</div>
                <div className="text-lg font-black font-mono text-slate-900 tracking-wider mt-0.5 select-all">
                  {payInfo.pay_code}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onCopyCode(payInfo.pay_code)}
                className="px-3.5 py-2 rounded-xl bg-white border border-emerald-300 text-emerald-800 text-xs font-bold flex items-center gap-1.5 hover:bg-emerald-50 transition shrink-0"
              >
                {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedCode ? 'Tersalin' : 'Salin VA'}
              </button>
            </div>
          )}

          {/* Collapsible Payment Instructions Accordion (keeps modal clean & airy) */}
          {instructionGroups.length > 0 && (
            <div className="border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-200 bg-white">
              <div className="px-3.5 py-2.5 bg-slate-50/80 flex items-center gap-2 text-[11px] font-bold text-slate-600">
                <BookOpen className="w-3.5 h-3.5 text-emerald-600" />
                Panduan Pembayaran ({instructionGroups.length} kanal)
              </div>
              {instructionGroups.map((grp: any, i: number) => {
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
        </>
      )}

      {/* Action Buttons — Always visible without deep scrolling */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
        <div className="flex flex-wrap items-center gap-2">
          <a
            href={invoiceDetail.pdfUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 transition shadow-xs"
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
              className="px-3.5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold flex items-center gap-1.5 transition shadow-xs"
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
              className="px-3 py-2 rounded-xl bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 text-xs font-bold flex items-center gap-1 transition"
            >
              TriPay
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>
        {invoiceDetail.status !== 'paid' && (
          <button
            type="button"
            onClick={onRefreshStatus}
            className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5 transition"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Cek Status
          </button>
        )}
      </div>
    </div>
  );
}
