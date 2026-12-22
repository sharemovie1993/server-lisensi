import type { InvoiceTemplateData } from './invoice-template';
import { DEFAULT_INVOICE_BRANDING } from './invoice-branding';

function cleanItemTitle(productName: string, planTitle: string): string {
  const p = (productName || '').trim();
  let t = (planTitle || '').trim();
  t = t.replace(/\s*-\s*Tahunan\s*\(1 Tahun\)/i, '').replace(/\s*-\s*Bulanan\s*\(1 Bulan\)/i, '').trim();
  if (!t) return p;
  if (!p) return t;
  const pWord = p.split(/\s+/).slice(0, 2).join(' ').toLowerCase();
  if (pWord && t.toLowerCase().includes(pWord)) {
    return t;
  }
  return `${p} — ${t}`;
}

function cleanDurationLabel(dur: string): string {
  const d = (dur || '').trim();
  if (d === '365 Hari' || d === '366 Hari') return '1 Tahun';
  if (d === '30 Hari') return '1 Bulan';
  return d || '1 Tahun';
}

/**
 * Clean, minimal Cloud-Hosting HTML Invoice for EduHosta / Custom Brand Persona.
 */
export function renderEduHostaInvoiceHtml(data: InvoiceTemplateData): string {
  const {
    invoiceNumber,
    cleanSchoolName: rawSchoolName,
    dateStr,
    isPaid,
    isExpired = false,
    payMethodLabel,
    licenseKey,
    productName,
    planTitle,
    productDesc,
    planDuration,
    qtyLabel = '1 Portal',
    planPrice,
    adminFee,
    totalPrice,
    verifyHash,
    servicePeriod,
    paidAtStr,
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
    domain,
    branding,
  } = data;

  const b = branding || DEFAULT_INVOICE_BRANDING;
  const primary = b.primaryColor || '#059669';
  const darkEmerald = '#064e3b';
  const cleanSchoolName =
    rawSchoolName && rawSchoolName.includes('|')
      ? rawSchoolName.split('|')[0].trim()
      : rawSchoolName || 'Instansi Sekolah';

  const stampText = isPaid ? 'LUNAS' : isExpired ? 'KEDALUWARSA' : 'BELUM BAYAR';
  const stampColor = isPaid ? '#047857' : isExpired ? '#64748b' : '#b45309';
  const stampBg = isPaid ? '#ecfdf5' : isExpired ? '#f1f5f9' : '#fffbeb';

  const qrTarget =
    verifyUrl || `${b.website.replace(/\/+$/, '')}/api/license/verify-invoice/${encodeURIComponent(invoiceNumber)}?sig=${verifyHash}`;
  const resolvedSignerName = signerName || b.signerName;
  const resolvedSignerRole = signerRole || b.signerRole;
  const isSuketImage = !isPkp && Boolean(b.suketUrl && /\.(png|jpe?g|webp)$/i.test(b.suketUrl));

  const taxShort =
    b.taxStatusNote ||
    (isPkp
      ? `PKP — Termasuk ${ppnLabel}${b.npwp ? ` &bull; NPWP ${b.npwp}` : ''}`
      : `Non-PKP (Tanpa PPN)${b.npwp ? ` &bull; NPWP ${b.npwp}` : ''}${isSuketImage ? ' &bull; Suket UMKM Hal. 2' : ''}`);

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <title>Invoice ${invoiceNumber} - ${b.brandName}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">
  <style>
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      color: #1e293b;
      background: #ffffff;
      padding: 32px 40px;
      line-height: 1.5;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .sheet { max-width: 760px; margin: 0 auto; }
    .top-bar {
      display: flex; justify-content: space-between; align-items: flex-start;
      padding-bottom: 18px; border-bottom: 1px solid #e2e8f0; margin-bottom: 22px;
    }
    .brand-left { display: flex; align-items: center; gap: 12px; }
    .brand-mark {
      width: 40px; height: 40px; border-radius: 9px; background: ${primary}; color: #fff;
      font-size: 16px; font-weight: 800; display: flex; align-items: center; justify-content: center; flex-shrink: 0;
    }
    .brand-title { font-size: 20px; font-weight: 800; color: #0f172a; line-height: 1.1; }
    .brand-contact { font-size: 10.5px; color: #64748b; margin-top: 3px; }
    .doc-right { text-align: right; }
    .doc-tag { font-size: 10px; font-weight: 700; letter-spacing: 1px; color: #64748b; }
    .doc-num { font-size: 15px; font-weight: 800; color: #0f172a; font-family: ui-monospace, monospace; margin-top: 2px; }
    .pill {
      display: inline-block; margin-top: 6px; padding: 3px 12px; border-radius: 999px;
      background: ${stampBg}; color: ${stampColor}; font-size: 10px; font-weight: 800; letter-spacing: 0.8px;
    }
    .meta-grid {
      display: flex; justify-content: space-between; gap: 24px; margin-bottom: 26px;
    }
    .meta-col h4 { font-size: 9.5px; font-weight: 700; letter-spacing: 0.8px; color: #94a3b8; margin-bottom: 5px; }
    .meta-col .school { font-size: 14px; font-weight: 800; color: #0f172a; }
    .meta-col p { font-size: 11px; color: #475569; margin-top: 2px; }
    .meta-right { text-align: right; }
    table.items { width: 100%; border-collapse: collapse; margin-bottom: 24px; }
    table.items thead th {
      background: ${darkEmerald}; color: #fff; font-size: 9.5px; font-weight: 700;
      letter-spacing: 0.7px; padding: 9px 12px; text-align: left;
    }
    table.items thead th:first-child { border-radius: 6px 0 0 6px; }
    table.items thead th:last-child { border-radius: 0 6px 6px 0; text-align: right; }
    table.items tbody td { padding: 14px 12px; border-bottom: 1px solid #e2e8f0; font-size: 11.5px; vertical-align: top; }
    .svc-title { font-weight: 700; color: #0f172a; font-size: 12.5px; margin-bottom: 4px; }
    .svc-desc { font-size: 10.5px; color: #64748b; line-height: 1.45; }
    .col-price { text-align: right; font-weight: 700; color: #0f172a; white-space: nowrap; }
    .summary { display: grid; grid-template-columns: 1.25fr 0.75fr; gap: 28px; margin-bottom: 28px; }
    .pay-note h5 { font-size: 10px; font-weight: 800; letter-spacing: 0.6px; color: #0f172a; margin-bottom: 6px; }
    .va-code { font-family: ui-monospace, monospace; font-size: 15px; font-weight: 800; color: ${darkEmerald}; letter-spacing: 0.5px; }
    .pay-link { font-size: 10.5px; font-weight: 700; color: ${primary}; text-decoration: none; word-break: break-all; }
    .muted-note { font-size: 10px; color: #64748b; margin-top: 8px; line-height: 1.45; }
    .totals { display: flex; flex-direction: column; gap: 6px; }
    .t-row { display: flex; justify-content: space-between; font-size: 11.5px; color: #475569; }
    .t-row strong { color: #0f172a; }
    .t-grand {
      margin-top: 6px; padding-top: 10px; border-top: 1.5px solid #cbd5e1;
      display: flex; justify-content: space-between; font-size: 14px; font-weight: 800; color: ${darkEmerald};
    }
    .verify-footer {
      border-top: 1px solid #e2e8f0; padding-top: 16px;
      display: flex; align-items: center; justify-content: space-between; gap: 16px;
    }
    .v-left { display: flex; align-items: center; gap: 12px; }
    .v-qr { width: 52px; height: 52px; border-radius: 6px; }
    .v-tag { font-size: 9.5px; font-weight: 800; color: ${primary}; letter-spacing: 0.5px; }
    .v-name { font-size: 12px; font-weight: 700; color: #0f172a; margin-top: 2px; }
    .v-role { font-size: 10.5px; color: #64748b; }
    .v-right { text-align: right; font-size: 10px; color: #64748b; }
    .v-hash { font-family: ui-monospace, monospace; font-size: 11.5px; font-weight: 700; color: #0f172a; margin-top: 2px; }
    @media print { body { padding: 14px 20px; } }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="top-bar">
      <div class="brand-left">
        ${b.logoUrl
          ? `<img src="${b.logoUrl}" alt="${b.brandName}" style="width:40px;height:40px;object-fit:contain;border-radius:8px;" /><div><div class="brand-title">${b.brandName}</div><div class="brand-contact">${b.legalName} &bull; ${b.email} &bull; ${b.website}</div></div>`
          : b.brandName.toUpperCase().includes('EDUHOSTA')
          ? `<div><img src="https://eduhosta.id/eduhosta-logo.png" alt="${b.brandName}" style="height:36px;width:auto;object-fit:contain;display:block;" /><div class="brand-contact" style="margin-top:6px;">${b.legalName} &bull; ${b.email} &bull; ${b.website}</div></div>`
          : `<div class="brand-mark">${b.brandName.slice(0, 2).toUpperCase()}</div><div><div class="brand-title">${b.brandName}</div><div class="brand-contact">${b.legalName} &bull; ${b.email} &bull; ${b.website}</div></div>`}
      </div>
      <div class="doc-right">
        <div class="doc-tag">INVOICE</div>
        <div class="doc-num">${invoiceNumber}</div>
        <div class="pill">${stampText}</div>
      </div>
    </div>

    <div class="meta-grid">
      <div class="meta-col">
        <h4>DITAGIHKAN KEPADA</h4>
        <div class="school">${cleanSchoolName}</div>
        ${domain ? `<p style="color:${primary};font-weight:700;">Domain: ${domain}</p>` : ''}
        <p>ID Layanan: <code>${licenseKey}</code></p>
      </div>
      <div class="meta-col meta-right">
        <h4>DETAIL TAGIHAN</h4>
        <p>Tanggal Terbit: <strong>${dateStr}</strong></p>
        ${servicePeriod ? `<p>Periode Layanan: <strong>${servicePeriod}</strong></p>` : ''}
        ${isPaid ? `<p>Metode: <strong>${paymentName || payMethodLabel}</strong></p>` : ''}
        ${paidAtStr ? `<p>Tanggal Lunas: <strong>${paidAtStr}</strong></p>` : ''}
      </div>
    </div>

    <table class="items">
      <thead>
        <tr>
          <th style="width: 58%;">DESKRIPSI LAYANAN</th>
          <th style="width: 14%;">PERIODE</th>
          <th style="width: 12%;">QTY</th>
          <th style="width: 16%;">JUMLAH</th>
        </tr>
      </thead>
      <tbody>
        ${items && items.length > 0 ? items.map(it => `
        <tr>
          <td>
            <div class="svc-title">${it.name}</div>
            <div class="svc-desc">${it.desc}</div>
          </td>
          <td>${it.duration}</td>
          <td>${it.quantity}</td>
          <td class="col-price">Rp ${it.price.toLocaleString('id-ID')}</td>
        </tr>
        `).join('') : `
        <tr>
          <td>
            <div class="svc-title">${cleanItemTitle(productName, planTitle)}</div>
            <div class="svc-desc">${productDesc}</div>
          </td>
          <td>${cleanDurationLabel(planDuration)}</td>
          <td>${qtyLabel}</td>
          <td class="col-price">${planPrice}</td>
        </tr>
        `}
      </tbody>
    </table>

    <div class="summary">
      <div class="pay-note">
        ${!isPaid && (payCode || paymentUrl) ? `
          <h5>PEMBAYARAN ONLINE (PAYMENT GATEWAY)</h5>
          ${payCode ? `<div style="font-size:11px;color:#475569;">${paymentName || payMethodLabel}</div><div class="va-code">${payCode}</div>${expiredAtStr ? `<div style="font-size:10px;color:#64748b;margin-bottom:6px;">Berlaku hingga ${expiredAtStr}</div>` : ''}` : ''}
          ${paymentUrl ? `<div style="font-size:10px;color:#475569;">Bayar / ganti bank VA kapan saja:</div><a class="pay-link" href="${paymentUrl}" target="_blank">${paymentUrl}</a>` : ''}
        ` : ''}
        <div class="muted-note">
          ${taxShort}<br>
          Pembayaran via TriPay (PT Trijaya Digital Grup). Sah untuk SPJ tanpa tanda tangan basah (UU ITE).
        </div>
      </div>

      <div class="totals">
        <div class="t-row"><span>${isPkp ? 'Subtotal (DPP)' : 'Subtotal'}</span><strong>${planPrice}</strong></div>
        ${adminFee && adminFee !== 'Rp 0' ? `<div class="t-row"><span>Biaya Gateway</span><strong>${adminFee}</strong></div>` : ''}
        ${isPkp ? `<div class="t-row"><span>${ppnLabel}</span><strong>${ppnAmount}</strong></div>` : ''}
        ${discountAmount && discountAmount !== 'Rp 0' ? `<div class="t-row"><span>Diskon</span><strong style="color:#059669;">- ${discountAmount}</strong></div>` : ''}
        <div class="t-grand">
          <span>TOTAL</span>
          <span>${totalPrice}</span>
        </div>
      </div>
    </div>

    <div class="verify-footer">
      <div class="v-left">
        <img src="https://api.qrserver.com/v1/create-qr-code/?size=96x96&data=${encodeURIComponent(qrTarget)}" alt="QR Verifikasi" class="v-qr" />
        <div>
          <div class="v-tag">INVOICE ELEKTRONIK TERVERIFIKASI</div>
          <div class="v-name">${resolvedSignerName}</div>
          <div class="v-role">${resolvedSignerRole}${signedAtStr ? ` &bull; ${signedAtStr}` : ''}</div>
        </div>
      </div>
      <div class="v-right">
        <div>KODE VERIFIKASI SHA-256</div>
        <div class="v-hash">${verifyHash}</div>
        <div>Pindai QR untuk validasi &bull; ${b.website}</div>
      </div>
    </div>

    ${isSuketImage && b.suketUrl ? `
    <div style="page-break-before: always; margin-top: 28px; padding-top: 16px; border-top: 1px dashed #cbd5e1;">
      <div style="font-size: 12px; font-weight: 800; color: #0f172a;">LAMPIRAN INVOICE — SURAT KETERANGAN PP 55/2022 (UMKM)</div>
      <div style="font-size: 10px; color: #64748b; margin-bottom: 12px;">Invoice ${invoiceNumber} &bull; ${b.legalName}${b.npwp ? ` &bull; NPWP: ${b.npwp}` : ''}</div>
      <div style="text-align: center;">
        <img src="${b.suketUrl}" alt="Lampiran Suket PP 55/2022" style="max-width: 100%; max-height: 920px; object-fit: contain;" />
      </div>
    </div>
    ` : ''}
  </div>
</body>
</html>`;
}
