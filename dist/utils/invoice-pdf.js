"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.renderInvoicePdf = renderInvoicePdf;
const pdfkit_1 = __importDefault(require("pdfkit"));
const qrcode_1 = __importDefault(require("qrcode"));
const fs_1 = __importDefault(require("fs"));
const path_1 = __importDefault(require("path"));
function getBtiStampBuffer() {
    const possiblePaths = [
        path_1.default.join(__dirname, '../../public/BTI-compact-logo.png'),
        path_1.default.join(process.cwd(), 'public/BTI-compact-logo.png'),
        path_1.default.join(__dirname, '../public/BTI-compact-logo.png'),
    ];
    for (const p of possiblePaths) {
        try {
            if (fs_1.default.existsSync(p)) {
                return fs_1.default.readFileSync(p);
            }
        }
        catch { }
    }
    return null;
}
async function renderInvoicePdf(data) {
    const { invoiceNumber, cleanSchoolName: rawSchoolName, dateStr, statusLabel, isPaid, isExpired = false, payMethodLabel, licenseKey, productName, planTitle, productDesc, planDuration, capacityStr, qtyLabel = '1 Tenant', planPrice, adminFee, totalPrice, verifyHash, servicePeriod, paidAtStr, gatewayRef, isPkp = false, ppnLabel = 'PPN (11%)', ppnAmount = 'Rp 0', discountAmount = null, verifyUrl, signerName = 'Finance Department', signerRole = 'PT Baraya Teknologi Indonesia', signedAtStr, items, } = data;
    const cleanSchoolName = rawSchoolName && rawSchoolName.includes('|')
        ? rawSchoolName.split('|')[0].trim()
        : rawSchoolName || 'Instansi Lembaga';
    const qrTargetUrl = verifyUrl || `https://api.absenta.id/api/license/verify-invoice/${encodeURIComponent(invoiceNumber)}?sig=${verifyHash}`;
    const qrBuffer = await qrcode_1.default.toBuffer(qrTargetUrl, {
        width: 180,
        margin: 1,
        color: { dark: '#0f172a', light: '#ffffff' },
    });
    const stampBuffer = getBtiStampBuffer();
    return new Promise((resolve, reject) => {
        const doc = new pdfkit_1.default({
            size: 'A4',
            margin: 36,
            info: {
                Title: `Invoice ${invoiceNumber} - ${cleanSchoolName}`,
                Author: 'PT Baraya Teknologi Indonesia',
                Subject: `Invoice Resmi SaaS ${invoiceNumber}`,
                Keywords: `Absenta,Cakola,Baraya Teknologi,${invoiceNumber},${verifyHash}`,
            },
        });
        const chunks = [];
        doc.on('data', (c) => chunks.push(c));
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
        doc.roundedRect(margin, headerY, contentW, headerH, 10).fill('#1e40af');
        doc
            .font('Helvetica-Bold')
            .fontSize(17)
            .fillColor('#ffffff')
            .text('BARAYA TEKNOLOGI', margin + 20, headerY + 15);
        doc
            .font('Helvetica')
            .fontSize(8.5)
            .fillColor('#dbeafe')
            .text('PT Baraya Teknologi Indonesia  •  barayatekindo@gmail.com  •  https://absenta.id', margin + 20, headerY + 38);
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
        const leftLines = [
            ['Lembaga:', cleanSchoolName],
            ['Kunci Lisensi:', licenseKey],
            ['Tanggal Terbit:', dateStr],
        ];
        if (servicePeriod)
            leftLines.push(['Periode Layanan:', servicePeriod]);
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
        const rightLines = [['Metode:', payMethodLabel]];
        if (paidAtStr)
            rightLines.push(['Waktu Lunas:', paidAtStr]);
        if (gatewayRef)
            rightLines.push(['Ref. Gateway:', gatewayRef]);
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
        doc.text('DESKRIPSI LAYANAN', margin + 10, tableY + 8, { width: colDescW - 10 });
        doc.text('DURASI', margin + colDescW, tableY + 8, { width: colDurW });
        doc.text('KAPASITAS', margin + colDescW + colDurW, tableY + 8, { width: colCapW });
        doc.text('JUMLAH', margin + colDescW + colDurW + colCapW, tableY + 8, { width: colQtyW });
        doc.text('TOTAL HARGA', margin + colDescW + colDurW + colCapW + colQtyW, tableY + 8, {
            width: colTotW - 10,
            align: 'right',
        });
        let curY = tableY + 32;
        const rows = items && items.length > 0
            ? items.map((it) => ({
                title: it.name,
                desc: it.desc,
                dur: it.duration,
                cap: it.capacity,
                qty: it.quantity,
                price: `Rp ${it.price.toLocaleString('id-ID')}`,
            }))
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
        doc
            .font('Helvetica')
            .fontSize(8)
            .fillColor('#475569')
            .text(`Metode: ${payMethodLabel} ${isPaid ? '(Terverifikasi)' : '(Menunggu Konfirmasi)'}\n\nDokumen ini sah dan diterbitkan secara elektronik sebagai bukti transaksi pembayaran resmi untuk pelaporan SPJ Bantuan Operasional Lembaga. Tidak memerlukan tanda tangan basah.`, margin, totalsY + 13, { width: notesW });
        const totalRows = [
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
                doc.font('Helvetica-Bold').fontSize(10).fillColor('#1e40af');
                doc.text(tr.label, boxX + 12, y + 6);
                doc.text(tr.value, boxX + 12, y + 6, { width: boxW - 24, align: 'right' });
            }
            else {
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
        doc.font('Helvetica-Bold').fontSize(8).fillColor('#64748b').text('PENERIMA LAYANAN (LEMBAGA)', margin, sigContentY);
        doc.font('Helvetica-Bold').fontSize(9.5).fillColor('#0f172a').text(cleanSchoolName, margin, sigContentY + 56);
        doc.font('Helvetica').fontSize(8).fillColor('#64748b').text('Pimpinan / Bendahara Lembaga', margin, sigContentY + 70);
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
            }
            catch { }
            doc.restore();
            doc.fillOpacity(1);
        }
        doc.image(qrBuffer, tteX + 8, cardY + 8, { width: 54, height: 54 });
        const txtX = tteX + 70;
        const txtW = tteW - 78;
        doc.font('Helvetica-Bold').fontSize(7.5).fillColor('#059669').text('✓ TTE TERVERIFIKASI', txtX, cardY + 9, { width: txtW });
        doc.font('Helvetica-Bold').fontSize(9).fillColor('#0f172a').text(signerName, txtX, cardY + 21, { width: txtW });
        doc.font('Helvetica').fontSize(7.5).fillColor('#64748b').text(signerRole, txtX, cardY + 33, { width: txtW });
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
            .text('Invoice Elektronik — PT Baraya Teknologi Indonesia (UU ITE No. 11 Tahun 2008).\nAuditor/Bendahara wajib memindai QR TTE untuk memverifikasi keabsahan nominal di api.absenta.id.', margin, footerY, { width: contentW * 0.68 });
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
