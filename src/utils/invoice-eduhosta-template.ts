import type { InvoiceTemplateData } from './invoice-template';
import { DEFAULT_INVOICE_BRANDING } from './invoice-branding';

/**
 * Dedicated Cloud-Hosting Style HTML Invoice Template for EduHosta / Custom Brand Persona.
 * Intentionally distinct from Baraya Teknologi's layout (minimalist white header with emerald accent bar,
 * 3-column metadata strip, dark-emerald table header, rubber-stamp status badge, and electronic receipt footer).
 */
export function renderEduHostaInvoiceHtml(data: InvoiceTemplateData): string {
  const {
    invoiceNumber,
    cleanSchoolName: rawSchoolName,
    dateStr,
    statusLabel,
    isPaid,
    isExpired = false,
    payMethodLabel,
    licenseKey,
    productName,
    planTitle,
    productDesc,
    planDuration,
    capacityStr,
    qtyLabel = '1 Portal Web',
    planPrice,
    adminFee,
    totalPrice,
    verifyHash,
    servicePeriod,
    paidAtStr,
    gatewayRef,
    isPkp = false,
    ppnLabel = 'PPN (11%)',
    ppnAmount = 'Rp 0',
    discountAmount = null,
    verifyUrl,
    signerName,
    signerRole,
    signedAtStr,
    items,
    paymentUrl,
    payCode,
    paymentName,
    expiredAtStr,
    branding,
  } = data;

  const b = branding || DEFAULT_INVOICE_BRANDING;
  const primary = b.primaryColor || '#059669';
  const darkEmerald = '#064e3b';
  const cleanSchoolName =
    rawSchoolName && rawSchoolName.includes('|')
      ? rawSchoolName.split('|')[0].trim()
      : rawSchoolName || 'Instansi Sekolah';

  const stampText = isPaid ? 'LUNAS / PAID' : isExpired ? 'EXPIRED' : 'UNPAID';
  const stampColor = isPaid ? '#059669' : isExpired ? '#64748b' : '#d97706';
  const stampBg = isPaid ? '#ecfdf5' : isExpired ? '#f1f5f9' : '#fffbeb';

  const qrTarget =
    verifyUrl || `${b.website.replace(/\/+$/, '')}/api/license/verify-invoice/${encodeURIComponent(invoiceNumber)}?sig=${verifyHash}`;

  const resolvedSignerName = signerName || b.signerName;
  const resolvedSignerRole = signerRole || b.signerRole;
  const taxStatusLine =
    b.taxStatusNote ||
    (isPkp
      ? `Status Pajak: Pengusaha Kena Pajak (PKP) — Termasuk ${ppnLabel} (Faktur Pajak tersedia).`
      : 'Status Pajak: Penyedia Non-PKP (tidak memungut PPN sesuai ketentuan UU PPN).');
  const isSuketImage = !isPkp && Boolean(b.suketUrl && /\.(png|jpe?g|webp)$/i.test(b.suketUrl));

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <title>Billing Statement ${invoiceNumber} - ${b.brandName}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">
  <style>
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      color: #1e293b;
      background: #ffffff;
      padding: 28px 34px;
      line-height: 1.5;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .sheet {
      max-width: 780px;
      margin: 0 auto;
    }

    /* Top Minimalist Accent Header */
    .top-bar {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      padding-bottom: 20px;
      border-bottom: 2px solid #0f172a;
      margin-bottom: 22px;
    }
    .brand-left {
      display: flex;
      align-items: center;
      gap: 14px;
      border-left: 4px solid ${primary};
      padding-left: 14px;
    }
    .brand-mark {
      width: 44px;
      height: 44px;
      border-radius: 10px;
      background: ${primary};
      color: #ffffff;
      font-size: 18px;
      font-weight: 800;
      display: flex;
      align-items: center;
      justify-content: center;
      letter-spacing: -0.5px;
      flex-shrink: 0;
    }
    .brand-title {
      font-size: 22px;
      font-weight: 800;
      color: #0f172a;
      letter-spacing: 0.4px;
      line-height: 1.1;
    }
    .brand-sub {
      font-size: 11px;
      color: #475569;
      font-weight: 500;
      margin-top: 3px;
    }
    .brand-contact {
      font-size: 10.5px;
      color: #64748b;
      margin-top: 2px;
    }
    .doc-right {
      text-align: right;
    }
    .doc-tag {
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 1.4px;
      color: ${primary};
    }
    .doc-num {
      font-size: 17px;
      font-weight: 800;
      color: #0f172a;
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      margin-top: 2px;
    }
    .rubber-stamp {
      display: inline-block;
      margin-top: 8px;
      padding: 4px 12px;
      border: 2px solid ${stampColor};
      background: ${stampBg};
      color: ${stampColor};
      border-radius: 6px;
      font-size: 10.5px;
      font-weight: 800;
      letter-spacing: 1.2px;
      text-transform: uppercase;
      transform: rotate(-2deg);
    }

    /* 3-Column Metadata Strip */
    .meta-strip {
      display: grid;
      grid-template-columns: 1.25fr 1.15fr 1fr;
      gap: 18px;
      padding-bottom: 20px;
      margin-bottom: 22px;
      border-bottom: 1px solid #e2e8f0;
    }
    .meta-col h4 {
      font-size: 9.5px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.9px;
      color: #64748b;
      margin-bottom: 6px;
    }
    .meta-col .main-val {
      font-size: 13.5px;
      font-weight: 800;
      color: #0f172a;
      margin-bottom: 4px;
    }
    .meta-col p {
      font-size: 11px;
      color: #475569;
      margin-bottom: 2px;
    }
    .meta-col code {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 10.5px;
      background: #f1f5f9;
      padding: 1px 5px;
      border-radius: 4px;
      color: #0f172a;
    }
    .amount-pill {
      background: #f0fdf4;
      border: 1px solid #bbf7d0;
      border-radius: 10px;
      padding: 10px 12px;
      text-align: right;
    }
    .amount-pill .lbl {
      font-size: 9.5px;
      font-weight: 700;
      text-transform: uppercase;
      color: ${primary};
      letter-spacing: 0.7px;
    }
    .amount-pill .val {
      font-size: 18px;
      font-weight: 800;
      color: #064e3b;
      margin-top: 2px;
    }

    /* Cloud Hosting Line-Item Table */
    table.items-tbl {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 22px;
    }
    table.items-tbl thead th {
      background: ${darkEmerald};
      color: #ffffff;
      font-size: 10px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.7px;
      padding: 10px 12px;
      text-align: left;
    }
    table.items-tbl thead th:first-child { border-radius: 8px 0 0 0; }
    table.items-tbl thead th:last-child { border-radius: 0 8px 0 0; text-align: right; }
    table.items-tbl tbody td {
      padding: 14px 12px;
      border-bottom: 1px solid #e2e8f0;
      font-size: 11.5px;
      vertical-align: top;
    }
    table.items-tbl tbody tr:nth-child(even) td {
      background: #f8fafc;
    }
    .svc-title {
      font-weight: 700;
      color: #0f172a;
      font-size: 12.5px;
      margin-bottom: 4px;
    }
    .svc-desc {
      font-size: 10.5px;
      color: #64748b;
      line-height: 1.45;
    }
    .svc-spec {
      display: inline-block;
      margin-top: 6px;
      font-size: 10px;
      font-weight: 600;
      color: ${primary};
      background: #ecfdf5;
      padding: 2px 7px;
      border-radius: 4px;
    }
    .col-price {
      text-align: right;
      font-weight: 700;
      color: #0f172a;
      white-space: nowrap;
    }

    /* Bottom Summary & Payment Box */
    .summary-grid {
      display: grid;
      grid-template-columns: 1.2fr 0.85fr;
      gap: 24px;
      margin-bottom: 24px;
    }
    .pay-info-box {
      border: 1px solid #e2e8f0;
      border-radius: 10px;
      padding: 14px 16px;
      background: #f8fafc;
      font-size: 11px;
      color: #475569;
    }
    .pay-info-box .box-h {
      font-size: 10px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.7px;
      color: #0f172a;
      margin-bottom: 6px;
    }
    .totals-list {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .t-row {
      display: flex;
      justify-content: space-between;
      font-size: 11.5px;
      color: #475569;
      padding: 4px 10px;
    }
    .t-row strong { color: #0f172a; }
    .t-row.grand {
      margin-top: 4px;
      padding: 11px 12px;
      background: #ecfdf5;
      border: 1px solid #6ee7b7;
      border-radius: 8px;
      font-size: 13.5px;
      font-weight: 800;
      color: #064e3b;
    }

    /* Electronic Verification Strip */
    .verify-strip {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      border: 1px solid #cbd5e1;
      border-radius: 10px;
      padding: 12px 16px;
      background: #ffffff;
      margin-bottom: 18px;
    }
    .verify-left {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .verify-qr {
      width: 58px;
      height: 58px;
      border: 1px solid #e2e8f0;
      border-radius: 6px;
      padding: 2px;
      background: #fff;
    }
    .verify-badge {
      font-size: 9.5px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.6px;
      color: ${primary};
    }
    .verify-signer {
      font-size: 12px;
      font-weight: 700;
      color: #0f172a;
      margin-top: 2px;
    }
    .verify-role {
      font-size: 10.5px;
      color: #64748b;
    }
    .verify-right {
      text-align: right;
      font-size: 10px;
      color: #64748b;
    }
    .verify-hash {
      font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
      font-size: 11.5px;
      font-weight: 700;
      color: #0f172a;
      margin-top: 2px;
    }

    /* Minimalist Cloud Footer */
    .cloud-footer {
      border-top: 1px solid #e2e8f0;
      padding-top: 12px;
      display: flex;
      justify-content: space-between;
      font-size: 10px;
      color: #64748b;
    }
    @media print {
      body { padding: 12px 18px; }
    }
  </style>
</head>
<body>
  <div class="sheet">
    <!-- Top Header -->
    <div class="top-bar">
      <div class="brand-left">
        ${b.logoUrl
          ? `<img src="${b.logoUrl}" alt="${b.brandName}" style="width:44px;height:44px;object-fit:contain;border-radius:8px;" />`
          : `<div class="brand-mark">${b.brandName.slice(0, 2).toUpperCase()}</div>`}
        <div>
          <div class="brand-title">${b.brandName}</div>
          <div class="brand-sub">${b.tagline}</div>
          <div class="brand-contact">${b.legalName} &bull; ${b.email} &bull; ${b.website}</div>
        </div>
      </div>
      <div class="doc-right">
        <div class="doc-tag">Billing Statement / Invoice</div>
        <div class="doc-num">${invoiceNumber}</div>
        <div class="rubber-stamp">${stampText}</div>
      </div>
    </div>

    <!-- 3-Column Metadata Strip -->
    <div class="meta-strip">
      <div class="meta-col">
        <h4>Tagihan Kepada (Bill To)</h4>
        <div class="main-val">${cleanSchoolName}</div>
        <p>ID Layanan: <code>${licenseKey}</code></p>
        <p>Tanggal Terbit: <strong>${dateStr}</strong></p>
      </div>
      <div class="meta-col">
        <h4>Detail Layanan &amp; Pembayaran</h4>
        ${servicePeriod ? `<p>Periode: <strong>${servicePeriod}</strong></p>` : ''}
        <p>Kanal Bayar: <strong>${payMethodLabel}</strong></p>
        ${paidAtStr ? `<p>Lunas Pada: <strong>${paidAtStr}</strong></p>` : ''}
        ${gatewayRef ? `<p>Ref. Transaksi: <code>${gatewayRef}</code></p>` : ''}
      </div>
      <div class="meta-col">
        <div class="amount-pill">
          <div class="lbl">${isPaid ? 'Total Dibayar' : 'Total Tagihan'}</div>
          <div class="val">${totalPrice}</div>
        </div>
      </div>
    </div>

    <!-- Line Items Table -->
    <table class="items-tbl">
      <thead>
        <tr>
          <th style="width: 56%;">Layanan &amp; Spesifikasi</th>
          <th style="width: 16%;">Periode</th>
          <th style="width: 12%;">Qty</th>
          <th style="width: 16%;">Jumlah</th>
        </tr>
      </thead>
      <tbody>
        ${items && items.length > 0 ? items.map(it => `
        <tr>
          <td>
            <div class="svc-title">${it.name}</div>
            <div class="svc-desc">${it.desc}</div>
            <span class="svc-spec">${it.capacity}</span>
          </td>
          <td>${it.duration}</td>
          <td>${it.quantity}</td>
          <td class="col-price">Rp ${it.price.toLocaleString('id-ID')}</td>
        </tr>
        `).join('') : `
        <tr>
          <td>
            <div class="svc-title">${productName} &mdash; ${planTitle}</div>
            <div class="svc-desc">${productDesc}</div>
            <span class="svc-spec">${capacityStr}</span>
          </td>
          <td>${planDuration}</td>
          <td>${qtyLabel}</td>
          <td class="col-price">${planPrice}</td>
        </tr>
        `}
      </tbody>
    </table>

    <!-- Summary & Payment Notice -->
    <div class="summary-grid">
      <div class="pay-info-box" style="${!isPaid ? 'background:#f0fdf4;border-color:#86efac;' : ''}">
        <div class="box-h">${!isPaid ? 'Instruksi Pembayaran Gateway &amp; Pajak SPJ' : 'Informasi Pembayaran &amp; Pajak SPJ'}</div>
        ${!isPaid && payCode ? `<p style="margin-bottom:4px;"><strong>${paymentName || payMethodLabel}:</strong> <code style="font-size:12px;font-weight:800;color:#064e3b;background:#dcfce7;padding:2px 6px;border-radius:4px;">${payCode}</code>${expiredAtStr ? ` <span style="font-size:10px;color:#64748b;">(s/d ${expiredAtStr})</span>` : ''}</p>` : ''}
        ${!isPaid && paymentUrl ? `<p style="margin-bottom:6px;font-size:10.5px;">Bayar / Ganti Bank VA / QRIS Online: <a href="${paymentUrl}" target="_blank" style="color:${primary};font-weight:700;">${paymentUrl}</a></p>` : ''}
        <p>Status: <strong>${statusLabel}</strong> via <strong>${paymentName || payMethodLabel}</strong>.</p>
        ${b.paymentGatewayNote ? `<p style="margin-top:4px;">${b.paymentGatewayNote}</p>` : ''}
        <p style="margin-top:6px;color:#065f46;font-weight:600;">${taxStatusLine}${b.npwp ? ` &bull; NPWP: ${b.npwp}` : ''}</p>
        ${!isPkp && b.suketUrl ? `<p style="margin-top:4px;font-size:10.5px;">Lampiran Suket PP 55/2022: ${isSuketImage ? '<strong>Terlampir pada Halaman 2</strong>' : `<a href="${b.suketUrl}" target="_blank" style="color:${primary};font-weight:700;">Unduh Suket UMKM</a>`}</p>` : ''}
        <p style="margin-top:8px;font-size:10px;color:#64748b;">
          Dokumen tagihan elektronik ini diterbitkan otomatis oleh sistem billing ${b.legalName} dan sah digunakan sebagai bukti administrasi/SPJ lembaga tanpa tanda tangan basah (UU ITE No. 11/2008).
        </p>
      </div>
      <div class="totals-list">
        <div class="t-row"><span>${isPkp ? 'Subtotal (DPP)' : 'Subtotal Layanan'}</span><strong>${planPrice}</strong></div>
        ${adminFee && adminFee !== 'Rp 0' ? `<div class="t-row"><span>Biaya Gateway / Admin</span><strong>${adminFee}</strong></div>` : ''}
        ${isPkp ? `<div class="t-row"><span>${ppnLabel}</span><strong>${ppnAmount}</strong></div>` : ''}
        ${discountAmount && discountAmount !== 'Rp 0' ? `<div class="t-row"><span>Diskon</span><strong style="color:#059669;">- ${discountAmount}</strong></div>` : ''}
        <div class="t-row grand">
          <span>TOTAL</span>
          <span>${totalPrice}</span>
        </div>
      </div>
    </div>

    <!-- Electronic Verification Strip -->
    <div class="verify-strip">
      <div class="verify-left">
        <img
          src="https://api.qrserver.com/v1/create-qr-code/?size=96x96&data=${encodeURIComponent(qrTarget)}"
          alt="QR Verifikasi ${b.brandName}"
          class="verify-qr"
        />
        <div>
          <div class="verify-badge">&#10003; Verified Electronic Billing Statement</div>
          <div class="verify-signer">${resolvedSignerName}</div>
          <div class="verify-role">${resolvedSignerRole}${signedAtStr ? ` &bull; ${signedAtStr}` : ''}</div>
        </div>
      </div>
      <div class="verify-right">
        <div>Signature Hash (HMAC-SHA256)</div>
        <div class="verify-hash">${verifyHash}</div>
        <div style="margin-top:2px;">Scan QR untuk verifikasi online</div>
      </div>
    </div>

    <!-- Footer -->
    <div class="cloud-footer">
      <div><strong>${b.legalName}</strong> &bull; ${b.tagline}</div>
      <div>${b.email} &bull; ${b.website}</div>
    </div>

    ${isSuketImage && b.suketUrl ? `
    <div style="page-break-before: always; margin-top: 28px; padding-top: 18px; border-top: 2px dashed #cbd5e1;">
      <div style="border-left: 4px solid ${primary}; padding-left: 12px; margin-bottom: 14px;">
        <div style="font-size: 13px; font-weight: 800; color: #0f172a;">LAMPIRAN INVOICE — SURAT KETERANGAN PP 55/2022 (UMKM)</div>
        <div style="font-size: 10.5px; color: #64748b;">Lampiran resmi untuk Invoice ${invoiceNumber} &bull; ${b.legalName}${b.npwp ? ` &bull; NPWP: ${b.npwp}` : ''}</div>
      </div>
      <div style="text-align: center; border: 1px solid #e2e8f0; border-radius: 10px; padding: 10px; background: #fff;">
        <img src="${b.suketUrl}" alt="Lampiran Suket PP 55/2022" style="max-width: 100%; max-height: 920px; object-fit: contain;" />
      </div>
    </div>
    ` : ''}
  </div>
</body>
</html>`;
}
