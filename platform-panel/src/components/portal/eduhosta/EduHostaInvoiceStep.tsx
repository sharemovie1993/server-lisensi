import {
  Copy,
  Check,
  Download,
  RefreshCw,
  CheckCircle2,
  ExternalLink,
  Share2,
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
  const payInfo = invoiceDetail.paymentInstructions || {};
  const basePrice = Number(payInfo.base_price || 0);
  const isPkp = typeof payInfo.is_pkp === 'boolean' ? payInfo.is_pkp : brand.isPkp === true;
  const ppnRate = Number(payInfo.ppn_rate ?? brand.ppnRate ?? 11);
  const ppnAmount = Number(payInfo.ppn_amount || 0);
  const adminFee = Number(payInfo.admin_fee || 0);
  const hasBreakdown = basePrice > 0;

  return (
    <div className="space-y-4">
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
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

        {hasBreakdown && (
          <div className="pt-2.5 border-t border-slate-200/80 space-y-1 text-[11px] text-slate-600">
            <div className="flex justify-between">
              <span>{isPkp ? 'Harga Layanan (DPP)' : 'Harga Layanan'}</span>
              <span className="font-semibold text-slate-800">{formatRupiah(basePrice)}</span>
            </div>
            <div className="flex justify-between">
              <span>{isPkp ? `PPN (${ppnRate}%)` : 'Pajak (Non-PKP)'}</span>
              <span className="font-semibold text-slate-800">{isPkp ? formatRupiah(ppnAmount) : 'Rp 0'}</span>
            </div>
            <div className="flex justify-between">
              <span>Biaya Admin Gateway</span>
              <span className={adminFee === 0 ? 'font-semibold text-emerald-700' : 'font-semibold text-slate-800'}>
                {adminFee === 0 ? 'Rp 0 (Ditanggung EduHosta)' : `+ ${formatRupiah(adminFee)}`}
              </span>
            </div>
          </div>
        )}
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
                onClick={() => onCopyCode(payInfo.pay_code)}
                className="px-3 py-1.5 rounded-lg bg-white border border-emerald-300 text-emerald-800 text-xs font-bold flex items-center gap-1 hover:bg-emerald-50 transition"
              >
                {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedCode ? 'Tersalin' : 'Salin'}
              </button>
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
            onClick={onRefreshStatus}
            className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5 transition"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Cek Status
          </button>
        )}
      </div>
    </div>
  );
}
