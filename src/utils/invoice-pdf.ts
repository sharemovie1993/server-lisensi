import PDFDocument from 'pdfkit';
import QRCode from 'qrcode';
import fs from 'fs';
import path from 'path';
import type { InvoiceTemplateData } from './invoice-template';
import { DEFAULT_INVOICE_BRANDING, type ResolvedInvoiceBranding } from './invoice-branding';

function getBtiStampBuffer(): Buffer | null {
  const possiblePaths = [
    path.join(__dirname, '../../public/BTI-compact-logo.png'),
    path.join(process.cwd(), 'public/BTI-compact-logo.png'),
    path.join(__dirname, '../public/BTI-compact-logo.png'),
  ];
  for (const p of possiblePaths) {
    try {
      if (fs.existsSync(p)) {
        return fs.readFileSync(p);
      }
    } catch {}
  }
  return null;
}

function getBrandStampBuffer(brand: ResolvedInvoiceBranding): Buffer | null {
  if (brand.logoUrl) {
    // Support local uploaded logo under /uploads/products/...
    const match = brand.logoUrl.match(/\/uploads\/products\/([a-zA-Z0-9._-]+)$/);
    if (match) {
      const candidatePaths = [
        path.join(__dirname, '../../public/uploads/products', match[1]),
        path.join(process.cwd(), 'public/uploads/products', match[1]),
      ];
      for (const p of candidatePaths) {
        try {
          if (fs.existsSync(p)) return fs.readFileSync(p);
        } catch {}
      }
    }
    return null;
  }
  // Never leak BTI stamp onto custom brand invoices
  if (brand.isCustomBrand) return null;
  return getBtiStampBuffer();
}

export async function renderInvoicePdf(data: InvoiceTemplateData): Promise<Buffer> {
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
    qtyLabel = '1 Tenant',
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
    branding,
    isCustomManual = false,
  } = data;

  const activeBrand: ResolvedInvoiceBranding = branding || DEFAULT_INVOICE_BRANDING;
  const resolvedSignerName = signerName || activeBrand.signerName;
  const resolvedSignerRole = signerRole || activeBrand.signerRole;

  const cleanSchoolName =
    rawSchoolName && rawSchoolName.includes('|')
      ? rawSchoolName.split('|')[0].trim()
      : rawSchoolName || 'Instansi Lembaga';

  const qrTargetUrl =
    verifyUrl || `https://api.absenta.id/api/license/verify-invoice/${encodeURIComponent(invoiceNumber)}?sig=${verifyHash}`;
  const qrBuffer = await QRCode.toBuffer(qrTargetUrl, {
    width: 180,
    margin: 1,
    color: { dark: '#0f172a', light: '#ffffff' },
  });
  const stampBuffer = getBrandStampBuffer(activeBrand);

  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margin: 36,
      info: {
        Title: `Invoice ${invoiceNumber} - ${cleanSchoolName}`,
        Author: activeBrand.legalName,
        Subject: `Invoice Resmi ${activeBrand.brandName} ${invoiceNumber}`,
        Keywords: `${activeBrand.brandName},${activeBrand.legalName},${invoiceNumber},${verifyHash}`,
      },
    });

    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const pageW = doc.page.width;
    const margin = 36;
    const contentW = pageW - margin * 2;

    // ── Background Watermark ──
    doc.save();
    doc.translate(pageW / 2, 420);
    doc.rotate(-32);
    doc
      .font('Helvetica-Bold')
      .fontSize(72)
      .fillColor(isPaid ? '#059669' : '#d97706')
      .fillOpacity(0.05)
      .text(statusLabel, -220, -36, { width: 440, align: 'center' });
    doc.restore();
    doc.fillOpacity(1);

    // ── 1. Header Band ──
    const headerY = margin;
    const headerH = 66;
    doc.roundedRect(margin, headerY, contentW, headerH, 10).fill(activeBrand.primaryColor);

    doc
      .font('Helvetica-Bold')
      .fontSize(17)
      .fillColor('#ffffff')
      .text(activeBrand.brandName, margin + 20, headerY + 15);

    const pdfSubtitle = [activeBrand.tagline, activeBrand.email, activeBrand.website].filter(Boolean).join('  •  ');
    doc
      .font('Helvetica')
      .fontSize(8.5)
      .fillColor('#e2e8f0')
      .text(pdfSubtitle, margin + 20, headerY + 38, { width: contentW - 150 });

    doc
      .font('Helvetica-Bold')
      .fontSize(15)
      .fillColor('#ffffff')
      .text('INVOICE', margin, headerY + 15, { width: contentW - 20, align: 'right' });

    doc
      .font('Helvetica')
      .fontSize(9.5)
      .fillColor('#dbeafe')
      .text(invoiceNumber, margin, headerY + 36, { width: contentW - 20, align: 'right' });

    // ── 2. Info Grid ──
    const infoY = headerY + headerH + 16;
    const colGap = 14;
    const colW = (contentW - colGap) / 2;
    const infoH = 92;

    // Left Box
    doc.roundedRect(margin, infoY, colW, infoH, 8).fillAndStroke('#f8fafc', '#e2e8f0');
    doc.font('Helvetica-Bold').fontSize(8).fillColor('#64748b').text('DITERBITKAN UNTUK', margin + 14, infoY + 12);
    let ly = infoY + 26;
    const leftLines: Array<[string, string]> = isCustomManual
      ? [
          ['Klien / Pelanggan:', cleanSchoolName],
          ['No. Referensi:', licenseKey],
          ['Tanggal Terbit:', dateStr],
        ]
      : [
          ['Lembaga:', cleanSchoolName],
          ['Kunci Lisensi:', licenseKey],
          ['Tanggal Terbit:', dateStr],
        ];
    if (servicePeriod) leftLines.push(['Periode Layanan:', servicePeriod]);

    for (const [lbl, val] of leftLines) {
      doc.font('Helvetica-Bold').fontSize(8.5).fillColor('#334155').text(lbl, margin + 14, ly, { continued: true });
      doc.font('Helvetica').fillColor('#0f172a').text(` ${val}`);
      ly += 14;
    }

    // Right Box
    const rx = margin + colW + colGap;
    doc.roundedRect(rx, infoY, colW, infoH, 8).fillAndStroke('#f8fafc', '#e2e8f0');
    doc.font('Helvetica-Bold').fontSize(8).fillColor('#64748b').text('STATUS PEMBAYARAN', rx + 14, infoY + 12, {
      width: colW - 28,
      align: 'right',
    });

    const badgeBg = isPaid ? '#d1fae5' : isExpired ? '#f1f5f9' : '#fef3c7';
    const badgeFg = isPaid ? '#059669' : isExpired ? '#64748b' : '#d97706';
    const badgeW = 78;
    doc.roundedRect(rx + colW - 14 - badgeW, infoY + 25, badgeW, 17, 8).fill(badgeBg);
    doc.font('Helvetica-Bold').fontSize(8.5).fillColor(badgeFg).text(statusLabel, rx + colW - 14 - badgeW, infoY + 29, {
      width: badgeW,
      align: 'center',
    });

    let ry = infoY + 48;
    const rightLines: Array<[string, string]> = [['Metode:', payMethodLabel]];
    if (paidAtStr) rightLines.push(['Waktu Lunas:', paidAtStr]);
    if (gatewayRef) rightLines.push(['Ref. Gateway:', gatewayRef]);
    rightLines.push(['Verifikasi:', isPaid ? 'Otomatis Sistem' : 'Menunggu Konfirmasi']);

    for (const [lbl, val] of rightLines) {
      doc.font('Helvetica').fontSize(8).fillColor('#334155').text(`${lbl} `, rx + 14, ry, {
        width: colW - 28,
        align: 'right',
        continued: false,
      });
      // draw bold value inline cleanly by measuring right-aligned string
      doc.font('Helvetica-Bold').fontSize(8).fillColor('#0f172a');
      ry += 0; // overlap-free rewrite below:
      doc.rect(rx + 10, ry - 1, colW - 20, 11).fill('#f8fafc');
      doc.font('Helvetica').fontSize(8).fillColor('#475569').text(`${lbl} ${val}`, rx + 14, ry, {
        width: colW - 28,
        align: 'right',
      });
      ry += 11;
    }

    // ── 3. Table ──
    const tableY = infoY + infoH + 16;
    const colDescW = contentW * 0.48;
    const colDurW = contentW * 0.12;
    const colCapW = contentW * 0.14;
    const colQtyW = contentW * 0.12;
    const colTotW = contentW * 0.14;

    doc.roundedRect(margin, tableY, contentW, 24, 5).fill('#f1f5f9');
    doc.font('Helvetica-Bold').fontSize(7.8).fillColor('#64748b');
    doc.text(isCustomManual ? 'DESKRIPSI PRODUK / JASA' : 'DESKRIPSI LAYANAN', margin + 10, tableY + 8, { width: colDescW - 10 });
    doc.text('DURASI', margin + colDescW, tableY + 8, { width: colDurW });
    doc.text(isCustomManual ? 'SPESIFIKASI' : 'KAPASITAS', margin + colDescW + colDurW, tableY + 8, { width: colCapW });
    doc.text('JUMLAH', margin + colDescW + colDurW + colCapW, tableY + 8, { width: colQtyW });
    doc.text('TOTAL HARGA', margin + colDescW + colDurW + colCapW + colQtyW, tableY + 8, {
      width: colTotW - 10,
      align: 'right',
    });

    let curY = tableY + 32;
    const rows =
      items && items.length > 0
        ? items.map((it) => ({
            title: it.name,
            desc: it.desc,
            dur: it.duration,
            cap: it.capacity,
            qty: it.quantity,
            price: `Rp ${it.price.toLocaleString('id-ID')}`,
          }))
        : isCustomManual
          ? [
              {
                title: planTitle,
                desc: productDesc,
                dur: planDuration,
                cap: capacityStr,
                qty: qtyLabel,
                price: planPrice,
              },
            ]
          : [
              {
                title: `${productName} — ${planTitle}`,
                desc: `${productDesc.endsWith('.') ? productDesc : productDesc + '.'} Termasuk dukungan teknis, pembaruan berkala, dan akses dashboard admin.`,
                dur: planDuration,
                cap: capacityStr,
                qty: qtyLabel,
                price: planPrice,
              },
            ];

    for (const row of rows) {
      doc.font('Helvetica-Bold').fontSize(9.5).fillColor('#0f172a').text(row.title, margin + 10, curY, {
        width: colDescW - 18,
      });
      const titleBottom = doc.y;
      doc.font('Helvetica').fontSize(8).fillColor('#64748b').text(row.desc, margin + 10, titleBottom + 2, {
        width: colDescW - 18,
      });
      const descBottom = doc.y;

      doc.font('Helvetica').fontSize(8.5).fillColor('#334155');
      doc.text(row.dur, margin + colDescW, curY, { width: colDurW - 4 });
      doc.text(row.cap, margin + colDescW + colDurW, curY, { width: colCapW - 4 });
      doc.text(row.qty, margin + colDescW + colDurW + colCapW, curY, { width: colQtyW - 4 });
      doc
        .font('Helvetica-Bold')
        .fontSize(9.5)
        .fillColor('#0f172a')
        .text(row.price, margin + colDescW + colDurW + colCapW + colQtyW, curY, {
          width: colTotW - 10,
          align: 'right',
        });

      curY = Math.max(descBottom, curY + 26) + 10;
      doc.moveTo(margin, curY).lineTo(margin + contentW, curY).lineWidth(0.8).strokeColor('#e2e8f0').stroke();
      curY += 10;
    }

    // ── 4. Totals & Notes ──
    const totalsY = curY + 8;
    const notesW = contentW * 0.52;
    const boxW = contentW * 0.44;
    const boxX = margin + contentW - boxW;

    doc.font('Helvetica-Bold').fontSize(8.5).fillColor('#334155').text('Catatan Pembayaran', margin, totalsY);
    const gatewayLine = activeBrand.paymentGatewayNote ? `\n${activeBrand.paymentGatewayNote}` : '';
    const legalNoteBody = isCustomManual
      ? `Dokumen ini sah dan diterbitkan secara elektronik oleh ${activeBrand.legalName} sebagai bukti tagihan dan transaksi resmi. Tidak memerlukan tanda tangan basah.`
      : `Dokumen ini sah dan diterbitkan secara elektronik sebagai bukti transaksi pembayaran resmi untuk pelaporan SPJ Bantuan Operasional Lembaga. Tidak memerlukan tanda tangan basah.`;
    doc
      .font('Helvetica')
      .fontSize(8)
      .fillColor('#475569')
      .text(
        `Metode: ${payMethodLabel} ${isPaid ? '(Terverifikasi)' : '(Menunggu Konfirmasi)'}${gatewayLine}\n\n${legalNoteBody}`,
        margin,
        totalsY + 13,
        { width: notesW }
      );

    const totalRows: Array<{ label: string; value: string; grand?: boolean; green?: boolean }> = [
      { label: 'Subtotal', value: planPrice },
    ];
    if (adminFee && adminFee !== 'Rp 0') {
      totalRows.push({ label: 'Biaya Transaksi / Admin', value: adminFee });
    }
    if (isPkp) {
      totalRows.push({ label: ppnLabel, value: ppnAmount });
    }
    if (discountAmount && discountAmount !== 'Rp 0') {
      totalRows.push({ label: 'Diskon', value: `- ${discountAmount}`, green: true });
    }
    totalRows.push({ label: 'TOTAL', value: totalPrice, grand: true });

    const rowH = 22;
    const boxH = totalRows.length * rowH;
    doc.roundedRect(boxX, totalsY, boxW, boxH, 8).fillAndStroke('#ffffff', '#e2e8f0');

    totalRows.forEach((tr, idx) => {
      const y = totalsY + idx * rowH;
      if (idx === 0) {
        doc.roundedRect(boxX + 1, y + 1, boxW - 2, rowH - 1, 7).fill('#f8fafc');
      }
      if (tr.grand) {
        doc.moveTo(boxX, y).lineTo(boxX + boxW, y).lineWidth(1).strokeColor('#cbd5e1').stroke();
        doc.font('Helvetica-Bold').fontSize(10).fillColor(activeBrand.primaryColor);
        doc.text(tr.label, boxX + 12, y + 6);
        doc.text(tr.value, boxX + 12, y + 6, { width: boxW - 24, align: 'right' });
      } else {
        doc.font('Helvetica').fontSize(8.5).fillColor('#64748b').text(tr.label, boxX + 12, y + 6);
        doc
          .font('Helvetica-Bold')
          .fontSize(8.5)
          .fillColor(tr.green ? '#059669' : '#0f172a')
          .text(tr.value, boxX + 12, y + 6, { width: boxW - 24, align: 'right' });
      }
    });

    // ── 5. Signatures & Official QR TTE ──
    const sigY = Math.max(totalsY + boxH + 26, totalsY + 95);
    doc.moveTo(margin, sigY).lineTo(margin + contentW, sigY).lineWidth(0.8).strokeColor('#e2e8f0').stroke();

    const sigContentY = sigY + 16;
    doc.font('Helvetica-Bold').fontSize(8).fillColor('#64748b').text(isCustomManual ? 'PENERIMA / KLIEN' : 'PENERIMA LAYANAN (LEMBAGA)', margin, sigContentY);
    doc.font('Helvetica-Bold').fontSize(9.5).fillColor('#0f172a').text(cleanSchoolName, margin, sigContentY + 56);
    doc.font('Helvetica').fontSize(8).fillColor('#64748b').text(isCustomManual ? 'Perwakilan / Penanggung Jawab' : 'Pimpinan / Bendahara Lembaga', margin, sigContentY + 70);

    // Right: QR TTE Box
    const tteW = 248;
    const tteX = margin + contentW - tteW;
    doc.font('Helvetica-Bold').fontSize(8).fillColor('#64748b').text('DITANDATANGANI SECARA ELEKTRONIK (TTE)', tteX, sigContentY);

    const cardY = sigContentY + 13;
    const cardH = 70;
    doc.roundedRect(tteX, cardY, tteW, cardH, 8).fillAndStroke('#f8fafc', '#cbd5e1');

    if (stampBuffer) {
      doc.save();
      doc.fillOpacity(0.18);
      try {
        doc.image(stampBuffer, tteX + tteW - 52, cardY + 14, { width: 44 });
      } catch {}
      doc.restore();
      doc.fillOpacity(1);
    }

    doc.image(qrBuffer, tteX + 8, cardY + 8, { width: 54, height: 54 });

    const txtX = tteX + 70;
    const txtW = tteW - 78;
    doc.font('Helvetica-Bold').fontSize(7.5).fillColor('#059669').text('✓ TTE TERVERIFIKASI', txtX, cardY + 9, { width: txtW });
    doc.font('Helvetica-Bold').fontSize(9).fillColor('#0f172a').text(resolvedSignerName, txtX, cardY + 21, { width: txtW });
    doc.font('Helvetica').fontSize(7.5).fillColor('#64748b').text(resolvedSignerRole, txtX, cardY + 33, { width: txtW });
    doc
      .font('Courier')
      .fontSize(7)
      .fillColor('#475569')
      .text(`ID: ${verifyHash}${signedAtStr ? ` • ${signedAtStr}` : ''}`, txtX, cardY + 46, { width: txtW });

    // ── 6. Footer ──
    const footerY = doc.page.height - 64;
    doc.moveTo(margin, footerY - 8).lineTo(margin + contentW, footerY - 8).lineWidth(0.5).strokeColor('#e2e8f0').stroke();
    doc
      .font('Helvetica')
      .fontSize(7.5)
      .fillColor('#64748b')
      .text(
        `Invoice Elektronik — ${activeBrand.legalName} (UU ITE No. 11 Tahun 2008).\n${activeBrand.footerNote || (isCustomManual ? `Pindai QR TTE untuk memverifikasi keabsahan dokumen ini secara online (${activeBrand.website}).` : `Auditor/Bendahara dapat memindai QR TTE untuk memverifikasi keabsahan dokumen (${activeBrand.website}).`)}`,
        margin,
        footerY,
        { width: contentW * 0.68 }
      );
    doc
      .font('Helvetica')
      .fontSize(7.5)
      .fillColor('#64748b')
      .text('Kode Verifikasi SHA-256', margin, footerY, { width: contentW, align: 'right' });
    doc
      .font('Courier-Bold')
      .fontSize(9)
      .fillColor('#0f172a')
      .text(verifyHash, margin, footerY + 11, { width: contentW, align: 'right' });

    doc.end();
  });
}
