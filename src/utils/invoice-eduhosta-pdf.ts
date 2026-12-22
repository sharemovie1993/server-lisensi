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

function loadBrandLogoBuffer(brand: ResolvedInvoiceBranding): Buffer | null {
  const loaded = loadUploadedFileBuffer(brand.logoUrl);
  if (!loaded || loaded.ext === '.pdf') return null;
  return loaded.buffer;
}

function loadSuketImageBuffer(brand: ResolvedInvoiceBranding): Buffer | null {
  const loaded = loadUploadedFileBuffer(brand.suketUrl);
  if (!loaded || loaded.ext === '.pdf') return null;
  return loaded.buffer;
}

function cleanItemTitle(productName: string, planTitle: string): string {
  const p = (productName || '').trim();
  const t = (planTitle || '').trim();
  if (!t) return p;
  if (!p) return t;
  const pWord = p.split(/\s+/).slice(0, 2).join(' ').toLowerCase();
  if (pWord && t.toLowerCase().includes(pWord)) {
    return t;
  }
  return `${p} — ${t}`;
}

/**
 * Clean, minimal Cloud-Hosting PDF Invoice for EduHosta / Custom Brand Persona.
 * Airy whitespace, single total summary, clean 2-column metadata, and crisp verification footer.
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
      margin: 44,
      info: {
        Title: `Invoice ${invoiceNumber} - ${b.brandName}`,
        Author: b.legalName,
        Subject: `Electronic Invoice ${invoiceNumber}`,
        Keywords: `${b.brandName},${invoiceNumber},${verifyHash}`,
      },
    });

    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const pageW = doc.page.width;
    const margin = 44;
    const contentW = pageW - margin * 2;

    // ── 1. Clean Minimal Header ──
    const topY = margin;
    if (logoBuffer) {
      try {
        doc.image(logoBuffer, margin, topY, { width: 38, height: 38 });
      } catch {
        doc.roundedRect(margin, topY, 38, 38, 8).fill(primary);
        doc.font('Helvetica-Bold').fontSize(14).fillColor('#ffffff').text(b.brandName.slice(0, 2).toUpperCase(), margin, topY + 12, { width: 38, align: 'center' });
      }
    } else {
      doc.roundedRect(margin, topY, 38, 38, 8).fill(primary);
      doc.font('Helvetica-Bold').fontSize(14).fillColor('#ffffff').text(b.brandName.slice(0, 2).toUpperCase(), margin, topY + 12, { width: 38, align: 'center' });
    }

    const brandX = margin + 48;
    doc.font('Helvetica-Bold').fontSize(16).fillColor('#0f172a').text(b.brandName, brandX, topY + 2);
    doc.font('Helvetica').fontSize(8.2).fillColor('#64748b').text(`${b.legalName}  •  ${b.email}  •  ${b.website}`, brandX, topY + 22);

    // Top-right Invoice Number & Clean Status Pill
    doc.font('Helvetica-Bold').fontSize(8).fillColor('#64748b').text('INVOICE', margin, topY + 1, { width: contentW, align: 'right' });
    doc.font('Courier-Bold').fontSize(12).fillColor('#0f172a').text(invoiceNumber, margin, topY + 13, { width: contentW, align: 'right' });

    const stampText = isPaid ? 'LUNAS' : isExpired ? 'EXPIRED' : 'UNPAID';
    const stampColor = isPaid ? '#047857' : isExpired ? '#64748b' : '#b45309';
    const stampBg = isPaid ? '#ecfdf5' : isExpired ? '#f1f5f9' : '#fffbeb';
    const stampW = 68;
    const stampX = margin + contentW - stampW;
    doc.roundedRect(stampX, topY + 29, stampW, 16, 8).fill(stampBg);
    doc.font('Helvetica-Bold').fontSize(7.5).fillColor(stampColor).text(stampText, stampX, topY + 33, { width: stampW, align: 'center' });

    const headerBottomY = topY + 56;
    doc.moveTo(margin, headerBottomY).lineTo(margin + contentW, headerBottomY).lineWidth(1).strokeColor('#e2e8f0').stroke();

    // ── 2. Clean 2-Column Metadata (No Duplicate Total Box) ──
    const metaY = headerBottomY + 18;
    const halfW = contentW / 2;

    doc.font('Helvetica-Bold').fontSize(7.5).fillColor('#94a3b8').text('DITAGIHKAN KEPADA', margin, metaY);
    doc.font('Helvetica-Bold').fontSize(11).fillColor('#0f172a').text(cleanSchoolName, margin, metaY + 13, { width: halfW - 12 });
    doc.font('Helvetica').fontSize(8.5).fillColor('#64748b').text(`ID Layanan: ${licenseKey}`, margin, doc.y + 3);

    const rightMetaX = margin + halfW;
    doc.font('Helvetica-Bold').fontSize(7.5).fillColor('#94a3b8').text('DETAIL TAGIHAN', rightMetaX, metaY, { width: halfW, align: 'right' });
    let rmy = metaY + 13;
    const metaRightLines = [
      `Tanggal Terbit: ${dateStr}`,
      servicePeriod ? `Periode: ${servicePeriod}` : null,
      `Metode: ${paymentName || payMethodLabel}`,
      paidAtStr ? `Lunas: ${paidAtStr}` : null,
    ].filter(Boolean) as string[];

    doc.font('Helvetica').fontSize(8.5).fillColor('#475569');
    for (const line of metaRightLines) {
      doc.text(line, rightMetaX, rmy, { width: halfW, align: 'right' });
      rmy += 13;
    }

    // ── 3. Clean 4-Column Items Table ──
    const tableY = Math.max(doc.y, rmy) + 22;
    const wDesc = contentW * 0.58;
    const wPer = contentW * 0.14;
    const wQty = contentW * 0.12;
    const wAmt = contentW * 0.16;

    doc.roundedRect(margin, tableY, contentW, 24, 5).fill(darkEmerald);
    doc.font('Helvetica-Bold').fontSize(7.8).fillColor('#ffffff');
    doc.text('DESKRIPSI LAYANAN', margin + 10, tableY + 8, { width: wDesc - 12 });
    doc.text('PERIODE', margin + wDesc, tableY + 8, { width: wPer });
    doc.text('QTY', margin + wDesc + wPer, tableY + 8, { width: wQty });
    doc.text('JUMLAH', margin + wDesc + wPer + wQty, tableY + 8, { width: wAmt - 10, align: 'right' });

    let curY = tableY + 34;
    const rows =
      items && items.length > 0
        ? items.map((it) => ({
            title: it.name,
            desc: it.desc,
            dur: it.duration,
            qty: it.quantity,
            price: `Rp ${it.price.toLocaleString('id-ID')}`,
          }))
        : [
            {
              title: cleanItemTitle(productName, planTitle),
              desc: productDesc,
              dur: planDuration,
              qty: qtyLabel,
              price: planPrice,
            },
          ];

    for (const row of rows) {
      doc.font('Helvetica-Bold').fontSize(9.8).fillColor('#0f172a').text(row.title, margin + 10, curY, { width: wDesc - 18 });
      doc.font('Helvetica').fontSize(8.2).fillColor('#64748b').text(row.desc, margin + 10, doc.y + 4, { width: wDesc - 18, lineGap: 1.5 });
      const rowBottom = doc.y;

      doc.font('Helvetica').fontSize(8.5).fillColor('#334155').text(row.dur, margin + wDesc, curY, { width: wPer - 4 });
      doc.text(row.qty, margin + wDesc + wPer, curY, { width: wQty - 4 });
      doc.font('Helvetica-Bold').fontSize(9.5).fillColor('#0f172a').text(row.price, margin + wDesc + wPer + wQty, curY, {
        width: wAmt - 10,
        align: 'right',
      });

      curY = Math.max(rowBottom, curY + 28) + 14;
      doc.moveTo(margin, curY).lineTo(margin + contentW, curY).lineWidth(0.7).strokeColor('#e2e8f0').stroke();
      curY += 12;
    }

    // ── 4. Concise Payment Note (Left) + Single Clean Totals (Right) ──
    const sumY = curY + 6;
    const leftW = contentW * 0.54;
    const rightW = contentW * 0.40;
    const rightX = margin + contentW - rightW;

    let ly = sumY;
    if (!isPaid && (payCode || paymentUrl)) {
      doc.font('Helvetica-Bold').fontSize(8).fillColor('#0f172a').text('PEMBAYARAN ONLINE (PAYMENT GATEWAY)', margin, ly);
      ly += 13;
      if (payCode) {
        doc.font('Helvetica').fontSize(8.2).fillColor('#475569').text(`${paymentName || payMethodLabel}:`, margin, ly);
        ly += 11;
        doc.font('Courier-Bold').fontSize(11.5).fillColor(darkEmerald).text(payCode, margin, ly);
        ly += 15;
        if (expiredAtStr) {
          doc.font('Helvetica').fontSize(7.5).fillColor('#64748b').text(`Berlaku hingga ${expiredAtStr}`, margin, ly);
          ly += 12;
        }
      }
      if (paymentUrl) {
        doc.font('Helvetica').fontSize(7.8).fillColor('#475569').text('Bayar / ganti bank VA kapan saja:', margin, ly);
        ly += 10;
        doc.font('Helvetica-Bold').fontSize(8).fillColor(primary).text(paymentUrl, margin, ly, { width: leftW });
        ly = doc.y + 10;
      }
    }

    // Concise 2-line Tax & SPJ Notice
    const taxShort =
      b.taxStatusNote ||
      (isPkp
        ? `PKP — Termasuk ${ppnLabel}${b.npwp ? ` • NPWP ${b.npwp}` : ''}`
        : `Non-PKP (Tanpa PPN)${b.npwp ? ` • NPWP ${b.npwp}` : ''}${attachSuket ? ' • Suket UMKM Hal. 2' : ''}`);
    doc.font('Helvetica').fontSize(7.6).fillColor('#64748b').text(taxShort, margin, ly, { width: leftW });
    doc.text(
      `Pembayaran via TriPay (PT Trijaya Digital Grup). Sah untuk SPJ tanpa tanda tangan basah (UU ITE).`,
      margin,
      doc.y + 3,
      { width: leftW }
    );
    const leftBottomY = doc.y;

    // Right Totals
    let ry = sumY;
    const addRow = (lbl: string, val: string, green = false) => {
      doc.font('Helvetica').fontSize(8.5).fillColor('#64748b').text(lbl, rightX, ry);
      doc.font('Helvetica-Bold').fontSize(8.5).fillColor(green ? '#059669' : '#0f172a').text(val, rightX, ry, {
        width: rightW,
        align: 'right',
      });
      ry += 17;
    };

    addRow(isPkp ? 'Subtotal (DPP)' : 'Subtotal', planPrice);
    if (adminFee && adminFee !== 'Rp 0') addRow('Biaya Gateway', adminFee);
    if (isPkp) addRow(ppnLabel, ppnAmount);
    if (discountAmount && discountAmount !== 'Rp 0') addRow('Diskon', `- ${discountAmount}`, true);

    ry += 4;
    doc.moveTo(rightX, ry).lineTo(rightX + rightW, ry).lineWidth(1).strokeColor('#cbd5e1').stroke();
    ry += 10;
    doc.font('Helvetica-Bold').fontSize(11).fillColor('#0f172a').text('TOTAL', rightX, ry);
    doc.font('Helvetica-Bold').fontSize(12).fillColor(darkEmerald).text(totalPrice, rightX, ry - 1, {
      width: rightW,
      align: 'right',
    });

    // ── 5. Sleek Borderless Electronic Verification Footer ──
    const verY = Math.max(leftBottomY, ry + 26) + 28;
    doc.moveTo(margin, verY).lineTo(margin + contentW, verY).lineWidth(0.7).strokeColor('#e2e8f0').stroke();

    const qrY = verY + 14;
    doc.image(qrBuffer, margin, qrY, { width: 48, height: 48 });

    const vTextX = margin + 58;
    doc.font('Helvetica-Bold').fontSize(7.5).fillColor(primary).text('VERIFIED ELECTRONIC INVOICE', vTextX, qrY + 4);
    doc.font('Helvetica-Bold').fontSize(9).fillColor('#0f172a').text(resolvedSignerName, vTextX, qrY + 16);
    doc.font('Helvetica').fontSize(8).fillColor('#64748b').text(
      `${resolvedSignerRole}${signedAtStr ? `  •  ${signedAtStr}` : ''}`,
      vTextX,
      qrY + 29
    );

    doc.font('Helvetica').fontSize(7.5).fillColor('#94a3b8').text('SHA-256 VERIFICATION', margin, qrY + 8, { width: contentW, align: 'right' });
    doc.font('Courier-Bold').fontSize(9.5).fillColor('#0f172a').text(verifyHash, margin, qrY + 20, { width: contentW, align: 'right' });
    doc.font('Helvetica').fontSize(7.5).fillColor('#64748b').text(`Scan QR • ${b.website}`, margin, qrY + 34, { width: contentW, align: 'right' });

    // ── 6. Optional Page 2: Attached Suket PP 55/2022 (UMKM) Image (Non-PKP mode) ──
    if (attachSuket && suketImageBuffer) {
      doc.addPage({ size: 'A4', margin: 44 });
      doc.font('Helvetica-Bold').fontSize(11).fillColor('#0f172a').text('LAMPIRAN INVOICE — SURAT KETERANGAN PP 55/2022 (UMKM)', margin, margin);
      doc.font('Helvetica').fontSize(8.2).fillColor('#64748b').text(
        `Invoice ${invoiceNumber} • ${b.legalName}${b.npwp ? ` • NPWP: ${b.npwp}` : ''}`,
        margin,
        margin + 16
      );
      doc.moveTo(margin, margin + 32).lineTo(margin + contentW, margin + 32).lineWidth(0.8).strokeColor('#cbd5e1').stroke();

      try {
        const availW = contentW;
        const availH = doc.page.height - margin * 2 - 64;
        doc.image(suketImageBuffer, margin, margin + 44, {
          fit: [availW, availH],
          align: 'center',
        });
      } catch {}
    }

    doc.end();
  });
}
