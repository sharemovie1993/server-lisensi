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

/**
 * Dedicated Cloud-Hosting Style PDF Invoice Generator for EduHosta / Custom Brand Persona.
 * Distinct structure from Baraya Teknologi PDF:
 * - Minimalist white header with left vertical emerald accent stripe + brand mark
 * - Rubber-stamp status box on top-right
 * - 3-column metadata strip with highlighted Total Pill
 * - Dark-emerald table header with 4 columns & soft green spec pill
 * - Single bottom electronic verification strip (QR + signer + hash)
 */
export async function renderEduHostaInvoicePdf(data: InvoiceTemplateData): Promise<Buffer> {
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

  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margin: 40,
      info: {
        Title: `Billing Statement ${invoiceNumber} - ${b.brandName}`,
        Author: b.legalName,
        Subject: `Electronic Billing Statement ${invoiceNumber}`,
        Keywords: `${b.brandName},${b.legalName},${invoiceNumber},${verifyHash}`,
      },
    });

    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const pageW = doc.page.width;
    const margin = 40;
    const contentW = pageW - margin * 2;

    // ── 1. Minimalist White Header with Left Accent Stripe ──
    const topY = margin;
    doc.rect(margin, topY, 4, 48).fill(primary);

    const markX = margin + 14;
    if (logoBuffer) {
      try {
        doc.image(logoBuffer, markX, topY + 2, { width: 40, height: 40 });
      } catch {
        doc.roundedRect(markX, topY + 2, 40, 40, 8).fill(primary);
        doc.font('Helvetica-Bold').fontSize(15).fillColor('#ffffff').text(b.brandName.slice(0, 2).toUpperCase(), markX, topY + 15, { width: 40, align: 'center' });
      }
    } else {
      doc.roundedRect(markX, topY + 2, 40, 40, 8).fill(primary);
      doc.font('Helvetica-Bold').fontSize(15).fillColor('#ffffff').text(b.brandName.slice(0, 2).toUpperCase(), markX, topY + 15, { width: 40, align: 'center' });
    }

    const brandTextX = markX + 50;
    doc.font('Helvetica-Bold').fontSize(17).fillColor('#0f172a').text(b.brandName, brandTextX, topY + 1);
    doc.font('Helvetica').fontSize(8.5).fillColor('#475569').text(b.tagline, brandTextX, topY + 21);
    doc.font('Helvetica').fontSize(7.8).fillColor('#64748b').text(`${b.legalName}  •  ${b.email}  •  ${b.website}`, brandTextX, topY + 34);

    // Top-right Doc Number & Rubber Stamp
    doc.font('Helvetica-Bold').fontSize(7.5).fillColor(primary).text('BILLING STATEMENT / INVOICE', margin, topY + 1, { width: contentW, align: 'right' });
    doc.font('Courier-Bold').fontSize(12.5).fillColor('#0f172a').text(invoiceNumber, margin, topY + 13, { width: contentW, align: 'right' });

    const stampText = isPaid ? 'LUNAS / PAID' : isExpired ? 'EXPIRED' : 'UNPAID';
    const stampColor = isPaid ? '#059669' : isExpired ? '#64748b' : '#d97706';
    const stampBg = isPaid ? '#ecfdf5' : isExpired ? '#f1f5f9' : '#fffbeb';
    const stampW = 92;
    const stampX = margin + contentW - stampW;
    doc.roundedRect(stampX, topY + 30, stampW, 18, 4).lineWidth(1.3).fillAndStroke(stampBg, stampColor);
    doc.font('Helvetica-Bold').fontSize(8).fillColor(stampColor).text(stampText, stampX, topY + 35, { width: stampW, align: 'center' });

    // Heavy Slate Divider under Header
    const headerBottomY = topY + 60;
    doc.moveTo(margin, headerBottomY).lineTo(margin + contentW, headerBottomY).lineWidth(1.6).strokeColor('#0f172a').stroke();

    // ── 2. 3-Column Metadata Strip ──
    const metaY = headerBottomY + 16;
    const col1W = contentW * 0.37;
    const col2W = contentW * 0.35;
    const col3W = contentW * 0.28;
    const col2X = margin + col1W + 8;
    const col3X = margin + col1W + col2W + 12;

    // Col 1: Bill To
    doc.font('Helvetica-Bold').fontSize(7.5).fillColor('#64748b').text('TAGIHAN KEPADA (BILL TO)', margin, metaY);
    doc.font('Helvetica-Bold').fontSize(10.5).fillColor('#0f172a').text(cleanSchoolName, margin, metaY + 13, { width: col1W - 8 });
    doc.font('Helvetica').fontSize(8.2).fillColor('#475569').text(`ID Layanan: ${licenseKey}`, margin, doc.y + 3, { width: col1W - 8 });
    doc.text(`Tanggal Terbit: ${dateStr}`, margin, doc.y + 2);

    // Col 2: Service & Payment Info
    doc.font('Helvetica-Bold').fontSize(7.5).fillColor('#64748b').text('DETAIL LAYANAN & BAYAR', col2X, metaY);
    let c2Y = metaY + 13;
    doc.font('Helvetica').fontSize(8.2).fillColor('#475569');
    if (servicePeriod) {
      doc.text(`Periode: ${servicePeriod}`, col2X, c2Y, { width: col2W - 8 });
      c2Y = doc.y + 2;
    }
    doc.text(`Kanal Bayar: ${payMethodLabel}`, col2X, c2Y, { width: col2W - 8 });
    c2Y = doc.y + 2;
    if (paidAtStr) {
      doc.text(`Lunas: ${paidAtStr}`, col2X, c2Y, { width: col2W - 8 });
      c2Y = doc.y + 2;
    }
    if (gatewayRef) {
      doc.text(`Ref: ${gatewayRef}`, col2X, c2Y, { width: col2W - 8 });
    }

    // Col 3: Highlighted Total Pill
    const pillW = col3W - 12;
    doc.roundedRect(col3X, metaY, pillW, 50, 8).lineWidth(1).fillAndStroke('#f0fdf4', '#bbf7d0');
    doc.font('Helvetica-Bold').fontSize(7.5).fillColor(primary).text(isPaid ? 'TOTAL DIBAYAR' : 'TOTAL TAGIHAN', col3X + 8, metaY + 10, { width: pillW - 16, align: 'right' });
    doc.font('Helvetica-Bold').fontSize(13.5).fillColor(darkEmerald).text(totalPrice, col3X + 8, metaY + 24, { width: pillW - 16, align: 'right' });

    const metaBottomY = metaY + 66;
    doc.moveTo(margin, metaBottomY).lineTo(margin + contentW, metaBottomY).lineWidth(0.7).strokeColor('#e2e8f0').stroke();

    // ── 3. Cloud Hosting 4-Column Table (Dark Emerald Header) ──
    const tableY = metaBottomY + 16;
    const wDesc = contentW * 0.56;
    const wPer = contentW * 0.16;
    const wQty = contentW * 0.12;
    const wAmt = contentW * 0.16;

    doc.roundedRect(margin, tableY, contentW, 25, 5).fill(darkEmerald);
    doc.font('Helvetica-Bold').fontSize(8).fillColor('#ffffff');
    doc.text('LAYANAN & SPESIFIKASI', margin + 10, tableY + 8, { width: wDesc - 12 });
    doc.text('PERIODE', margin + wDesc, tableY + 8, { width: wPer });
    doc.text('QTY', margin + wDesc + wPer, tableY + 8, { width: wQty });
    doc.text('JUMLAH', margin + wDesc + wPer + wQty, tableY + 8, { width: wAmt - 10, align: 'right' });

    let curY = tableY + 34;
    const rows =
      items && items.length > 0
        ? items.map((it) => ({
            title: it.name,
            desc: it.desc,
            spec: it.capacity,
            dur: it.duration,
            qty: it.quantity,
            price: `Rp ${it.price.toLocaleString('id-ID')}`,
          }))
        : [
            {
              title: `${productName} — ${planTitle}`,
              desc: productDesc,
              spec: capacityStr,
              dur: planDuration,
              qty: qtyLabel,
              price: planPrice,
            },
          ];

    for (const row of rows) {
      doc.font('Helvetica-Bold').fontSize(10).fillColor('#0f172a').text(row.title, margin + 10, curY, { width: wDesc - 18 });
      doc.font('Helvetica').fontSize(8.2).fillColor('#64748b').text(row.desc, margin + 10, doc.y + 3, { width: wDesc - 18 });
      const specY = doc.y + 4;
      doc.font('Helvetica-Bold').fontSize(7.8).fillColor(primary).text(`[ ${row.spec} ]`, margin + 10, specY, { width: wDesc - 18 });
      const rowBottom = doc.y;

      doc.font('Helvetica').fontSize(8.5).fillColor('#334155').text(row.dur, margin + wDesc, curY, { width: wPer - 4 });
      doc.text(row.qty, margin + wDesc + wPer, curY, { width: wQty - 4 });
      doc.font('Helvetica-Bold').fontSize(9.5).fillColor('#0f172a').text(row.price, margin + wDesc + wPer + wQty, curY, {
        width: wAmt - 10,
        align: 'right',
      });

      curY = Math.max(rowBottom, curY + 30) + 12;
      doc.moveTo(margin, curY).lineTo(margin + contentW, curY).lineWidth(0.7).strokeColor('#e2e8f0').stroke();
      curY += 10;
    }

    // ── 4. Bottom Payment Info Box + Summary ──
    const sumY = curY + 6;
    const leftBoxW = contentW * 0.54;
    const rightBoxW = contentW * 0.42;
    const rightBoxX = margin + contentW - rightBoxW;

    const taxLine =
      b.taxStatusNote ||
      (isPkp
        ? `Status Pajak: Pengusaha Kena Pajak (PKP) — Termasuk ${ppnLabel} (Faktur Pajak tersedia).`
        : 'Status Pajak: Penyedia Non-PKP (tidak memungut PPN sesuai ketentuan UU PPN).');
    const npwpLine = b.npwp ? `NPWP Penyedia: ${b.npwp}` : '';
    const attachSuket = !isPkp && Boolean(suketImageBuffer);
    const suketLine = attachSuket
      ? 'Lampiran: Surat Keterangan PP 55/2022 (UMKM) terlampir pada Halaman 2.'
      : !isPkp && b.suketUrl
      ? `Lampiran Suket PP 55/2022: ${b.suketUrl}`
      : '';
    const gwLine = b.paymentGatewayNote ? `\n${b.paymentGatewayNote}` : '';
    const unpaidVaLine = !isPaid && payCode
      ? `Virtual Account (${paymentName || payMethodLabel}): ${payCode}${expiredAtStr ? ` (berlaku s/d ${expiredAtStr})` : ''}`
      : '';
    const unpaidLinkLine = !isPaid && paymentUrl
      ? `Bayar / Perbarui VA Online: ${paymentUrl}`
      : '';
    const infoBoxH = !isPaid && (unpaidVaLine || unpaidLinkLine) ? 132 : (suketLine || npwpLine ? 112 : 94);

    doc.roundedRect(margin, sumY, leftBoxW, infoBoxH, 8).lineWidth(0.8).fillAndStroke(!isPaid ? '#f0fdf4' : '#f8fafc', !isPaid ? '#86efac' : '#e2e8f0');
    doc.font('Helvetica-Bold').fontSize(7.8).fillColor('#0f172a').text(
      !isPaid ? 'INSTRUKSI PEMBAYARAN GATEWAY & PAJAK SPJ' : 'INFORMASI PEMBAYARAN & PAJAK SPJ',
      margin + 12,
      sumY + 10
    );
    const infoLines = [
      unpaidVaLine,
      unpaidLinkLine,
      `Status: ${statusLabel} via ${paymentName || payMethodLabel}.${gwLine}`,
      [taxLine, npwpLine].filter(Boolean).join('  •  '),
      suketLine,
      `Dokumen tagihan elektronik sah untuk SPJ lembaga tanpa tanda tangan basah (UU ITE No. 11/2008).`,
    ]
      .filter(Boolean)
      .join('\n');
    doc
      .font('Helvetica')
      .fontSize(7.5)
      .fillColor('#334155')
      .text(infoLines, margin + 12, sumY + 23, { width: leftBoxW - 24, lineGap: 2 });

    let ry = sumY + 4;
    const addSummaryRow = (lbl: string, val: string, isGreen = false) => {
      doc.font('Helvetica').fontSize(8.5).fillColor('#64748b').text(lbl, rightBoxX + 8, ry);
      doc.font('Helvetica-Bold').fontSize(8.5).fillColor(isGreen ? '#059669' : '#0f172a').text(val, rightBoxX + 8, ry, {
        width: rightBoxW - 16,
        align: 'right',
      });
      ry += 18;
    };

    addSummaryRow(isPkp ? 'Subtotal (DPP)' : 'Subtotal Layanan', planPrice);
    if (adminFee && adminFee !== 'Rp 0') addSummaryRow('Biaya Gateway / Admin', adminFee);
    if (isPkp) addSummaryRow(ppnLabel, ppnAmount);
    if (discountAmount && discountAmount !== 'Rp 0') addSummaryRow('Diskon', `- ${discountAmount}`, true);

    ry += 4;
    doc.roundedRect(rightBoxX, ry, rightBoxW, 28, 7).lineWidth(1).fillAndStroke('#ecfdf5', '#6ee7b7');
    doc.font('Helvetica-Bold').fontSize(10.5).fillColor(darkEmerald).text('TOTAL', rightBoxX + 10, ry + 8);
    doc.text(totalPrice, rightBoxX + 10, ry + 8, { width: rightBoxW - 20, align: 'right' });

    // ── 5. Electronic Verification Strip (Single Clean Full-Width Bar) ──
    const verY = Math.max(sumY + infoBoxH + 16, ry + 44);
    doc.roundedRect(margin, verY, contentW, 66, 8).lineWidth(0.8).fillAndStroke('#ffffff', '#cbd5e1');
    doc.image(qrBuffer, margin + 10, verY + 8, { width: 50, height: 50 });

    const vTextX = margin + 70;
    doc.font('Helvetica-Bold').fontSize(7.5).fillColor(primary).text('✓ VERIFIED ELECTRONIC BILLING STATEMENT', vTextX, verY + 12);
    doc.font('Helvetica-Bold').fontSize(9.5).fillColor('#0f172a').text(resolvedSignerName, vTextX, verY + 25);
    doc.font('Helvetica').fontSize(8).fillColor('#64748b').text(
      `${resolvedSignerRole}${signedAtStr ? `  •  ${signedAtStr}` : ''}`,
      vTextX,
      verY + 39
    );

    doc.font('Helvetica').fontSize(7.5).fillColor('#64748b').text('Signature Hash (HMAC-SHA256)', margin, verY + 14, { width: contentW - 14, align: 'right' });
    doc.font('Courier-Bold').fontSize(9.5).fillColor('#0f172a').text(verifyHash, margin, verY + 26, { width: contentW - 14, align: 'right' });
    doc.font('Helvetica').fontSize(7.2).fillColor('#64748b').text(`Verifikasi: ${b.website}`, margin, verY + 41, { width: contentW - 14, align: 'right' });

    // ── 6. Minimalist 1-Line Cloud Footer ──
    const footY = doc.page.height - 54;
    doc.moveTo(margin, footY - 8).lineTo(margin + contentW, footY - 8).lineWidth(0.5).strokeColor('#e2e8f0').stroke();
    doc.font('Helvetica-Bold').fontSize(7.5).fillColor('#475569').text(`${b.legalName} — ${b.tagline}`, margin, footY);
    doc.font('Helvetica').fontSize(7.5).fillColor('#64748b').text(`${b.email}  •  ${b.website}`, margin, footY, { width: contentW, align: 'right' });

    // ── 7. Optional Page 2: Attached Suket PP 55/2022 (UMKM) Image (Non-PKP mode) ──
    if (attachSuket && suketImageBuffer) {
      doc.addPage({ size: 'A4', margin: 40 });
      doc.rect(margin, margin, 4, 34).fill(primary);
      doc.font('Helvetica-Bold').fontSize(12).fillColor('#0f172a').text('LAMPIRAN INVOICE — SURAT KETERANGAN PP 55/2022 (UMKM)', margin + 14, margin + 2);
      doc.font('Helvetica').fontSize(8.5).fillColor('#64748b').text(
        `Lampiran resmi untuk Invoice ${invoiceNumber} • ${b.legalName}${b.npwp ? ` • NPWP: ${b.npwp}` : ''}`,
        margin + 14,
        margin + 19
      );
      doc.moveTo(margin, margin + 42).lineTo(margin + contentW, margin + 42).lineWidth(1).strokeColor('#cbd5e1').stroke();

      try {
        const availW = contentW;
        const availH = doc.page.height - margin * 2 - 70;
        doc.image(suketImageBuffer, margin, margin + 54, {
          fit: [availW, availH],
          align: 'center',
        });
      } catch {}

      const p2FootY = doc.page.height - 44;
      doc.font('Helvetica').fontSize(7.5).fillColor('#64748b').text(
        `Halaman 2/2 — Lampiran Pajak SPJ (${invoiceNumber}) • ${b.legalName}`,
        margin,
        p2FootY,
        { width: contentW, align: 'center' }
      );
    }

    doc.end();
  });
}
