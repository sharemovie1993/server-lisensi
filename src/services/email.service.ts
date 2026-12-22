import { getSystemSetting } from '../routes/license/helpers';

export interface ResendEmailPayload {
  to: string | string[];
  subject: string;
  html: string;
  replyTo?: string;
  from?: string;
}

export interface EduHostaInvoiceEmailParams {
  to: string;
  schoolName: string;
  domain?: string | null;
  invoiceNumber: string;
  planTitle: string;
  amount: number;
  status: 'unpaid' | 'paid';
  payUrl: string;
  pdfUrl: string;
  payCode?: string | null;
  paymentName?: string | null;
  expiresAtStr?: string | null;
}

async function resolveResendConfig(): Promise<{ apiKey: string; fromEmail: string }> {
  const dbKey = await getSystemSetting('resend_api_key', '');
  const apiKey = (dbKey || process.env.RESEND_API_KEY || '').trim();
  const dbFrom = await getSystemSetting('resend_from_email', '');
  const fromEmail = (dbFrom || process.env.RESEND_FROM_EMAIL || 'EduHosta Billing <billing@eduhosta.id>').trim();
  return { apiKey, fromEmail };
}

export async function sendResendEmail(payload: ResendEmailPayload): Promise<{ success: boolean; id?: string; error?: string }> {
  const { apiKey, fromEmail } = await resolveResendConfig();
  if (!apiKey) {
    return { success: false, error: 'Resend API Key belum dikonfigurasi di Pengaturan Sistem.' };
  }

  const fetchNode = require('node-fetch');
  try {
    const res = await fetchNode('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        from: payload.from || fromEmail,
        to: Array.isArray(payload.to) ? payload.to : [payload.to],
        subject: payload.subject,
        html: payload.html,
        reply_to: payload.replyTo || 'billing@eduhosta.id',
      }),
      timeout: 10000,
    });

    const json = await res.json();
    if (!res.ok) {
      return { success: false, error: json?.message || `Resend HTTP ${res.status}` };
    }
    return { success: true, id: json?.id };
  } catch (err: any) {
    return { success: false, error: err?.message || 'Gagal menghubungi Resend API.' };
  }
}

export async function sendEduHostaInvoiceEmail(params: EduHostaInvoiceEmailParams): Promise<{ success: boolean; id?: string; error?: string }> {
  const recipient = (params.to || '').trim();
  if (!recipient || !recipient.includes('@')) {
    return { success: false, error: 'Alamat email penerima tidak valid.' };
  }

  const isPaid = params.status === 'paid';
  const amountStr = `Rp ${Math.round(params.amount || 0).toLocaleString('id-ID')}`;
  const subject = isPaid
    ? `[LUNAS] Invoice ${params.invoiceNumber} — ${params.planTitle}`
    : `Tagihan Web Hosting ${params.invoiceNumber} — ${params.planTitle}`;

  const statusBadge = isPaid
    ? `<span style="display:inline-block;padding:4px 12px;border-radius:999px;background:#ecfdf5;color:#047857;font-size:11px;font-weight:700;border:1px solid #a7f3d0;">LUNAS / TERVERIFIKASI</span>`
    : `<span style="display:inline-block;padding:4px 12px;border-radius:999px;background:#fffbeb;color:#b45309;font-size:11px;font-weight:700;border:1px solid #fde68a;">MENUNGGU PEMBAYARAN</span>`;

  const vaBlock =
    !isPaid && params.payCode
      ? `<div style="margin:18px 0;padding:14px 16px;background:#ecfdf5;border:1px solid #a7f3d0;border-radius:10px;">
           <div style="font-size:11px;color:#065f46;font-weight:700;">Nomor Virtual Account (${params.paymentName || 'TriPay'})</div>
           <div style="font-size:20px;font-weight:800;font-family:monospace;color:#0f172a;letter-spacing:1px;margin-top:4px;">${params.payCode}</div>
         </div>`
      : '';

  const html = `<!DOCTYPE html>
<html lang="id">
<head><meta charset="UTF-8" /></head>
<body style="margin:0;padding:24px;background:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#1e293b;">
  <div style="max-width:580px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;">
    <div style="padding:22px 28px;border-bottom:1px solid #e2e8f0;display:flex;align-items:center;justify-content:space-between;">
      <img src="https://eduhosta.id/eduhosta-logo.png" alt="EduHosta" style="height:30px;width:auto;display:block;" />
    </div>
    <div style="padding:26px 28px;">
      <div style="margin-bottom:12px;">${statusBadge}</div>
      <h2 style="margin:0 0 8px;font-size:18px;color:#0f172a;">
        ${isPaid ? 'Pembayaran Web Hosting Telah Lunas' : 'Tagihan Layanan Web Hosting Sekolah'}
      </h2>
      <p style="margin:0 0 18px;font-size:13px;line-height:1.6;color:#475569;">
        Yth. <strong>${params.schoolName}</strong>,<br/>
        ${isPaid
          ? `Terima kasih. Pembayaran untuk layanan <strong>${params.planTitle}</strong> telah terverifikasi lunas${params.expiresAtStr ? ` dan aktif hingga <strong>${params.expiresAtStr}</strong>` : ''}. Silakan unduh PDF Invoice Lunas di bawah untuk arsip SPJ BOS/RKAS.`
          : `Berikut rincian tagihan layanan <strong>${params.planTitle}</strong>. Anda dapat langsung membayar atau meneruskan link pembayaran di bawah ini kepada Bendahara sekolah (tanpa perlu login).`}
      </p>

      <table style="width:100%;border-collapse:collapse;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;font-size:13px;">
        <tr>
          <td style="padding:10px 14px;color:#64748b;border-bottom:1px solid #e2e8f0;">No. Invoice</td>
          <td style="padding:10px 14px;text-align:right;font-weight:700;font-family:monospace;color:#0f172a;border-bottom:1px solid #e2e8f0;">${params.invoiceNumber}</td>
        </tr>
        ${params.domain ? `<tr>
          <td style="padding:10px 14px;color:#64748b;border-bottom:1px solid #e2e8f0;">Domain Sekolah</td>
          <td style="padding:10px 14px;text-align:right;font-weight:700;color:#059669;border-bottom:1px solid #e2e8f0;">${params.domain}</td>
        </tr>` : ''}
        <tr>
          <td style="padding:10px 14px;color:#64748b;border-bottom:1px solid #e2e8f0;">Layanan</td>
          <td style="padding:10px 14px;text-align:right;font-weight:600;color:#0f172a;border-bottom:1px solid #e2e8f0;">${params.planTitle}</td>
        </tr>
        <tr>
          <td style="padding:12px 14px;color:#0f172a;font-weight:700;">Total Tagihan</td>
          <td style="padding:12px 14px;text-align:right;font-weight:800;font-size:15px;color:#065f46;">${amountStr}</td>
        </tr>
      </table>

      ${vaBlock}

      <div style="margin-top:22px;">
        ${!isPaid ? `<a href="${params.payUrl}" style="display:inline-block;padding:11px 20px;background:#059669;color:#ffffff;text-decoration:none;border-radius:10px;font-size:13px;font-weight:700;margin-right:8px;">Bayar Online / Ganti Bank VA</a>` : ''}
        <a href="${params.pdfUrl}" style="display:inline-block;padding:11px 20px;background:${isPaid ? '#059669' : '#f1f5f9'};color:${isPaid ? '#ffffff' : '#0f172a'};text-decoration:none;border-radius:10px;font-size:13px;font-weight:700;border:1px solid ${isPaid ? '#059669' : '#cbd5e1'};">Unduh PDF Invoice SPJ</a>
      </div>
    </div>
    <div style="padding:16px 28px;background:#f8fafc;border-top:1px solid #e2e8f0;font-size:11px;color:#64748b;line-height:1.5;">
      <strong>EduHosta Cloud Services</strong> — Dikelola oleh PT Baraya Teknologi Indonesia<br/>
      Pembayaran resmi diproses melalui Payment Gateway TriPay (PT Trijaya Digital Grup).<br/>
      Butuh bantuan? Balas email ini atau hubungi <a href="mailto:billing@eduhosta.id" style="color:#059669;">billing@eduhosta.id</a>.
    </div>
  </div>
</body>
</html>`;

  return sendResendEmail({
    to: recipient,
    subject,
    html,
    replyTo: 'billing@eduhosta.id',
  });
}
