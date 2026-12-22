import PDFDocument from 'pdfkit';
import QRCode from 'qrcode';
import fs from 'fs';
import path from 'path';
import type { InvoiceTemplateData } from './invoice-template';
import { DEFAULT_INVOICE_BRANDING, type ResolvedInvoiceBranding } from './invoice-branding';

function loadUploadedFileBuffer(urlStr: string | null): { buffer: Buffer; ext: string } | null {
  if (!urlStr) return null;
  const match = urlStr.match(/\/uploads\/products\/([a-zA-Z0-9._-]+)$/);
  if (!match) return null;
  const filename = match[1];
  const ext = path.extname(filename).toLowerCase();
  const candidates = [
    path.join(__dirname, '../../public/uploads/products', filename),
    path.join(process.cwd(), 'public/uploads/products', filename),
  ];
  for (const p of candidates) {
    try {
      if (fs.existsSync(p)) return { buffer: fs.readFileSync(p), ext };
    } catch {}
  }
  return null;
}

function loadBrandLogoBuffer(brand: ResolvedInvoiceBranding): { buffer: Buffer; isWideWordmark: boolean } | null {
  const loaded = loadUploadedFileBuffer(brand.logoUrl);
  if (loaded && loaded.ext !== '.pdf') {
    return { buffer: loaded.buffer, isWideWordmark: false };
  }
  if (brand.brandName.toUpperCase().includes('EDUHOSTA')) {
    const candidates = [
      path.join(__dirname, '../../public/eduhosta-logo.png'),
      path.join(process.cwd(), 'public/eduhosta-logo.png'),
      path.join(__dirname, '../public/eduhosta-logo.png'),
    ];
    for (const p of candidates) {
      try {
        if (fs.existsSync(p)) return { buffer: fs.readFileSync(p), isWideWordmark: true };
      } catch {}
    }
  }
  return null;
}

function loadSuketImageBuffer(brand: ResolvedInvoiceBranding): Buffer | null {
  const loaded = loadUploadedFileBuffer(brand.suketUrl);
  if (!loaded || loaded.ext === '.pdf') return null;
  return loaded.buffer;
}

function cleanItemTitle(productName: string, planTitle: string): string {
  const p = (productName || '').trim();
  let t = (planTitle || '').trim();
  // Remove redundant "- Tahunan (1 Tahun)" or "- Bulanan (1 Bulan)"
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
 * Executive, clean A4 PDF Invoice for EduHosta / Custom Brand Persona.
 * Consistent Indonesian language, zero duplicate text, balanced A4 proportions, and bottom-anchored verification footer.
 */
export async function renderEduHostaInvoicePdf(data: InvoiceTemplateData): Promise<Buffer> {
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

  const b: ResolvedInvoiceBranding = branding || DEFAULT_INVOICE_BRANDING;
  const primary = b.primaryColor || '#059669';
  const darkEmerald = '#064e3b';
  const resolvedSignerName = signerName || b.signerName;
  const resolvedSignerRole = signerRole || b.signerRole;

  const cleanSchoolName =
    rawSchoolName && rawSchoolName.includes('|')
      ? rawSchoolName.split('|')[0].trim()
      : rawSchoolName || 'Instansi Sekolah';

  const qrTargetUrl =
    verifyUrl || `${b.website.replace(/\/+$/, '')}/api/license/verify-invoice/${encodeURIComponent(invoiceNumber)}?sig=${verifyHash}`;
  const qrBuffer = await QRCode.toBuffer(qrTargetUrl, {
    width: 180,
    margin: 1,
    color: { dark: '#0f172a', light: '#ffffff' },
  });
  const logoBuffer = loadBrandLogoBuffer(b);
  const suketImageBuffer = loadSuketImageBuffer(b);
  const attachSuket = !isPkp && Boolean(suketImageBuffer);

  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margin: 48,
      info: {
        Title: `Invoice ${invoiceNumber} - ${b.brandName}`,
        Author: b.legalName,
        Subject: `Invoice Resmi ${invoiceNumber}`,
        Keywords: `${b.brandName},${invoiceNumber},${verifyHash}`,
      },
    });

    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const pageW = doc.page.width;
    const pageH = doc.page.height;
    const margin = 48;
    const contentW = pageW - margin * 2;

    // ── 1. Header ──
    const topY = margin;
    if (logoBuffer && logoBuffer.isWideWordmark) {
      try {
        doc.image(logoBuffer.buffer, margin, topY - 2, { height: 34 });
      } catch {}
      doc.font('Helvetica').fontSize(8.2).fillColor('#64748b').text(`${b.legalName}  •  ${b.email}  •  ${b.website}`, margin, topY + 37);
    } else if (logoBuffer) {
      try {
        doc.image(logoBuffer.buffer, margin, topY, { width: 38, height: 38 });
      } catch {
        doc.roundedRect(margin, topY, 38, 38, 8).fill(primary);
        doc.font('Helvetica-Bold').fontSize(14).fillColor('#ffffff').text(b.brandName.slice(0, 2).toUpperCase(), margin, topY + 12, { width: 38, align: 'center' });
      }
      const brandX = margin + 48;
      doc.font('Helvetica-Bold').fontSize(16).fillColor('#0f172a').text(b.brandName, brandX, topY + 2);
      doc.font('Helvetica').fontSize(8.2).fillColor('#64748b').text(`${b.legalName}  •  ${b.email}  •  ${b.website}`, brandX, topY + 22);
    } else {
      doc.roundedRect(margin, topY, 38, 38, 8).fill(primary);
      doc.font('Helvetica-Bold').fontSize(14).fillColor('#ffffff').text(b.brandName.slice(0, 2).toUpperCase(), margin, topY + 12, { width: 38, align: 'center' });
      const brandX = margin + 48;
      doc.font('Helvetica-Bold').fontSize(16).fillColor('#0f172a').text(b.brandName, brandX, topY + 2);
      doc.font('Helvetica').fontSize(8.2).fillColor('#64748b').text(`${b.legalName}  •  ${b.email}  •  ${b.website}`, brandX, topY + 22);
    }

    // Top-right Invoice Number & Consistent Indonesian Status Pill
    doc.font('Helvetica-Bold').fontSize(8).fillColor('#64748b').text('INVOICE', margin, topY + 1, { width: contentW, align: 'right' });
    doc.font('Courier-Bold').fontSize(11.5).fillColor('#0f172a').text(invoiceNumber, margin, topY + 13, { width: contentW, align: 'right' });

    const stampText = isPaid ? 'LUNAS' : isExpired ? 'KEDALUWARSA' : 'BELUM BAYAR';
    const stampColor = isPaid ? '#047857' : isExpired ? '#64748b' : '#b45309';
    const stampBg = isPaid ? '#ecfdf5' : isExpired ? '#f1f5f9' : '#fffbeb';
    const stampW = isPaid ? 64 : 88;
    const stampX = margin + contentW - stampW;
    doc.roundedRect(stampX, topY + 29, stampW, 16, 8).fill(stampBg);
    doc.font('Helvetica-Bold').fontSize(7.5).fillColor(stampColor).text(stampText, stampX, topY + 33, { width: stampW, align: 'center' });

    const headerBottomY = topY + 58;
    doc.moveTo(margin, headerBottomY).lineTo(margin + contentW, headerBottomY).lineWidth(1).strokeColor('#e2e8f0').stroke();

    // ── 2. Clean 2-Column Metadata ──
    const metaY = headerBottomY + 20;
    const halfW = contentW / 2;

    doc.font('Helvetica-Bold').fontSize(7.5).fillColor('#94a3b8').text('DITAGIHKAN KEPADA', margin, metaY);
    doc.font('Helvetica-Bold').fontSize(11.5).fillColor('#0f172a').text(cleanSchoolName, margin, metaY + 13, { width: halfW - 12 });
    if (domain) {
      doc.font('Helvetica-Bold').fontSize(8.5).fillColor(primary).text(`Domain: ${domain}`, margin, doc.y + 3);
    }
    doc.font('Helvetica').fontSize(8.2).fillColor('#64748b').text(`ID Layanan: ${licenseKey}`, margin, doc.y + 3);

    const rightMetaX = margin + halfW;
    doc.font('Helvetica-Bold').fontSize(7.5).fillColor('#94a3b8').text('DETAIL TAGIHAN', rightMetaX, metaY, { width: halfW, align: 'right' });
    let rmy = metaY + 13;
    const metaRightLines = [
      `Tanggal Terbit: ${dateStr}`,
      servicePeriod ? `Periode Layanan: ${servicePeriod}` : null,
      isPaid ? `Metode: ${paymentName || payMethodLabel}` : null,
      paidAtStr ? `Tanggal Lunas: ${paidAtStr}` : null,
    ].filter(Boolean) as string[];

    doc.font('Helvetica').fontSize(8.5).fillColor('#475569');
    for (const line of metaRightLines) {
      doc.text(line, rightMetaX, rmy, { width: halfW, align: 'right' });
      rmy += 14;
    }

    // ── 3. Clean 4-Column Table ──
    const tableY = Math.max(doc.y, rmy) + 24;
    const wDesc = contentW * 0.56;
    const wPer = contentW * 0.14;
    const wQty = contentW * 0.12;
    const wAmt = contentW * 0.18;

    doc.roundedRect(margin, tableY, contentW, 25, 5).fill(darkEmerald);
    doc.font('Helvetica-Bold').fontSize(7.8).fillColor('#ffffff');
    doc.text('DESKRIPSI LAYANAN', margin + 12, tableY + 8, { width: wDesc - 14 });
    doc.text('DURASI', margin + wDesc, tableY + 8, { width: wPer });
    doc.text('JUMLAH', margin + wDesc + wPer, tableY + 8, { width: wQty });
    doc.text('HARGA', margin + wDesc + wPer + wQty, tableY + 8, { width: wAmt - 12, align: 'right' });

    let curY = tableY + 36;
    const rows =
      items && items.length > 0
        ? items.map((it) => ({
            title: it.name,
            desc: it.desc,
            dur: cleanDurationLabel(it.duration),
            qty: it.quantity,
            price: `Rp ${it.price.toLocaleString('id-ID')}`,
          }))
        : [
            {
              title: cleanItemTitle(productName, planTitle),
              desc: productDesc,
              dur: cleanDurationLabel(planDuration),
              qty: qtyLabel,
              price: planPrice,
            },
          ];

    for (const row of rows) {
      doc.font('Helvetica-Bold').fontSize(10).fillColor('#0f172a').text(row.title, margin + 12, curY, { width: wDesc - 20 });
      doc.font('Helvetica').fontSize(8.2).fillColor('#64748b').text(row.desc, margin + 12, doc.y + 4, { width: wDesc - 20, lineGap: 2 });
      const rowBottom = doc.y;

      doc.font('Helvetica').fontSize(8.5).fillColor('#334155').text(row.dur, margin + wDesc, curY, { width: wPer - 4 });
      doc.text(row.qty, margin + wDesc + wPer, curY, { width: wQty - 4 });
      doc.font('Helvetica-Bold').fontSize(9.5).fillColor('#0f172a').text(row.price, margin + wDesc + wPer + wQty, curY, {
        width: wAmt - 12,
        align: 'right',
      });

      curY = Math.max(rowBottom, curY + 30) + 16;
      doc.moveTo(margin, curY).lineTo(margin + contentW, curY).lineWidth(0.7).strokeColor('#e2e8f0').stroke();
      curY += 14;
    }

    // ── 4. Summary (Right) + Structured Payment Accent Block (Left) ──
    const sumY = curY + 8;
    const leftW = contentW * 0.54;
    const rightW = contentW * 0.38;
    const rightX = margin + contentW - rightW;

    let ly = sumY;
    if (!isPaid && (payCode || paymentUrl)) {
      const accentStartY = ly;
      const textX = margin + 12;
      const textW = leftW - 14;

      doc.font('Helvetica-Bold').fontSize(8).fillColor('#0f172a').text('CARA PEMBAYARAN', textX, ly);
      ly += 14;

      if (payCode) {
        doc.font('Helvetica').fontSize(8).fillColor('#64748b').text(paymentName || payMethodLabel, textX, ly);
        ly += 11;
        doc.font('Courier-Bold').fontSize(12).fillColor(darkEmerald).text(payCode, textX, ly);
        ly += 16;
        if (expiredAtStr) {
          doc.font('Helvetica').fontSize(7.5).fillColor('#94a3b8').text(`Batas waktu VA: ${expiredAtStr}`, textX, ly);
          ly += 13;
        }
      }

      if (paymentUrl) {
        doc.font('Helvetica').fontSize(7.8).fillColor('#475569').text('Link bayar online (pilih / perbarui VA kapan saja):', textX, ly);
        ly += 11;
        doc.font('Helvetica-Bold').fontSize(8).fillColor(primary).text(paymentUrl, textX, ly, { width: textW });
        ly = doc.y + 4;
      }

      // Clean thin left accent line
      doc.rect(margin, accentStartY, 2.5, ly - accentStartY).fill(primary);
      ly += 14;
    }

    // Compact Tax & SPJ Note
    const taxShort =
      b.taxStatusNote ||
      (isPkp
        ? `Status Pajak: PKP — Termasuk ${ppnLabel}${b.npwp ? ` • NPWP: ${b.npwp}` : ''}`
        : `Status Pajak: Non-PKP (Tanpa PPN)${b.npwp ? ` • NPWP: ${b.npwp}` : ''}${attachSuket ? ' • Lampiran Suket UMKM Hal. 2' : ''}`);
    doc.font('Helvetica').fontSize(7.8).fillColor('#64748b').text(taxShort, margin, ly, { width: leftW });
    doc.text(
      `Diproses melalui Payment Gateway TriPay (PT Trijaya Digital Grup). Dokumen elektronik ini sah untuk SPJ tanpa tanda tangan basah (UU ITE No. 11/2008).`,
      margin,
      doc.y + 4,
      { width: leftW, lineGap: 1.5 }
    );

    // Right Totals
    let ry = sumY;
    const addRow = (lbl: string, val: string, green = false) => {
      doc.font('Helvetica').fontSize(8.8).fillColor('#64748b').text(lbl, rightX, ry);
      doc.font('Helvetica-Bold').fontSize(8.8).fillColor(green ? '#059669' : '#0f172a').text(val, rightX, ry, {
        width: rightW,
        align: 'right',
      });
      ry += 18;
    };

    addRow(isPkp ? 'Subtotal (DPP)' : 'Subtotal', planPrice);
    if (adminFee && adminFee !== 'Rp 0') addRow('Biaya Transaksi', adminFee);
    if (isPkp) addRow(ppnLabel, ppnAmount);
    if (discountAmount && discountAmount !== 'Rp 0') addRow('Diskon', `- ${discountAmount}`, true);

    ry += 6;
    doc.moveTo(rightX, ry).lineTo(rightX + rightW, ry).lineWidth(1.2).strokeColor('#0f172a').stroke();
    ry += 11;
    doc.font('Helvetica-Bold').fontSize(10.5).fillColor('#0f172a').text('TOTAL TAGIHAN', rightX, ry);
    doc.font('Helvetica-Bold').fontSize(12.5).fillColor(darkEmerald).text(totalPrice, rightX, ry - 1.5, {
      width: rightW,
      align: 'right',
    });

    // ── 5. Bottom-Anchored Verification Footer (Balanced A4 Page) ──
    const footerLineY = pageH - 112;
    doc.moveTo(margin, footerLineY).lineTo(margin + contentW, footerLineY).lineWidth(0.7).strokeColor('#e2e8f0').stroke();

    const qrY = footerLineY + 14;
    doc.image(qrBuffer, margin, qrY, { width: 48, height: 48 });

    const vTextX = margin + 58;
    doc.font('Helvetica-Bold').fontSize(7.5).fillColor(primary).text('INVOICE ELEKTRONIK TERVERIFIKASI', vTextX, qrY + 4);
    doc.font('Helvetica-Bold').fontSize(9).fillColor('#0f172a').text(resolvedSignerName, vTextX, qrY + 16);
    doc.font('Helvetica').fontSize(8).fillColor('#64748b').text(
      `${resolvedSignerRole}${signedAtStr ? `  •  ${signedAtStr}` : ''}`,
      vTextX,
      qrY + 29
    );

    doc.font('Helvetica').fontSize(7.5).fillColor('#94a3b8').text('KODE VERIFIKASI SHA-256', margin, qrY + 8, { width: contentW, align: 'right' });
    doc.font('Courier-Bold').fontSize(9.5).fillColor('#0f172a').text(verifyHash, margin, qrY + 20, { width: contentW, align: 'right' });
    doc.font('Helvetica').fontSize(7.5).fillColor('#64748b').text(`Pindai QR untuk validasi • ${b.website}`, margin, qrY + 34, { width: contentW, align: 'right' });

    // ── 6. Optional Page 2: Attached Suket PP 55/2022 (UMKM) Image (Non-PKP mode) ──
    if (attachSuket && suketImageBuffer) {
      doc.addPage({ size: 'A4', margin: 48 });
      doc.font('Helvetica-Bold').fontSize(11).fillColor('#0f172a').text('LAMPIRAN INVOICE — SURAT KETERANGAN PP 55/2022 (UMKM)', margin, margin);
      doc.font('Helvetica').fontSize(8.2).fillColor('#64748b').text(
        `Invoice ${invoiceNumber} • ${b.legalName}${b.npwp ? ` • NPWP: ${b.npwp}` : ''}`,
        margin,
        margin + 16
      );
      doc.moveTo(margin, margin + 32).lineTo(margin + contentW, margin + 32).lineWidth(0.8).strokeColor('#cbd5e1').stroke();

      try {
        const availW = contentW;
        const availH = pageH - margin * 2 - 64;
        doc.image(suketImageBuffer, margin, margin + 44, {
          fit: [availW, availH],
          align: 'center',
        });
      } catch {}
    }

    doc.end();
  });
}
