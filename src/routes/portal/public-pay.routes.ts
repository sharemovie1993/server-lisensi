import { FastifyInstance, FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify';
import crypto from 'crypto';
import { prisma, getSystemSetting } from '../license/helpers';
import { resolveInvoiceBranding, computeInvoiceTteSignature, formatEduHostaItemTitle } from '../../utils/invoice-branding';
import { getTripayConfigByProductId } from '../../services/tripay-resolver';

function parseInstructions(raw: any): any {
  if (!raw) return null;
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }
  return raw;
}

export const registerPublicPayRoutes: FastifyPluginAsync = async (fastify: FastifyInstance) => {
  // GET /api/public/invoice-pay/:invoiceNumber — Public invoice payment page data (no login required)
  fastify.get('/api/public/invoice-pay/:invoiceNumber', async (request: FastifyRequest, reply: FastifyReply) => {
    const { invoiceNumber } = request.params as { invoiceNumber: string };
    const cleanInvNo = (invoiceNumber || '').trim();
    if (!cleanInvNo) {
      return reply.status(400).send({ success: false, message: 'Nomor invoice wajib diisi.' });
    }

    try {
      const inv = await prisma.invoice.findUnique({
        where: { invoiceNumber: cleanInvNo },
        include: { license: true, plan: true }
      });

      if (!inv) {
        return reply.status(404).send({ success: false, message: 'Invoice tidak ditemukan.' });
      }

      const isWebSekolah =
        inv.plan?.moduleId === 'WEB_SEKOLAH' ||
        inv.plan?.serviceCode === 'WEB_SEKOLAH' ||
        inv.planId === 'WEBS-CUSTOM-SCH-TAHUNAN' ||
        inv.productId === 'web-sekolah';
      const brandProductId = isWebSekolah ? 'web-sekolah' : inv.productId;
      const product = await prisma.product.findUnique({ where: { id: brandProductId } });

      const sysSignerName = await getSystemSetting('invoice_signer_name', 'Finance Department');
      const sysSignerRole = await getSystemSetting('invoice_signer_role', 'PT Baraya Teknologi Indonesia');
      const branding = resolveInvoiceBranding((product as any)?.brandingJson, {
        signerName: sysSignerName,
        signerRole: sysSignerRole
      });

      const instructions = parseInstructions(inv.paymentInstructions);
      const nowUnix = Math.floor(Date.now() / 1000);
      const expUnix = Number(inv.expiredTime || 0);
      const isExpired = inv.status !== 'paid' && inv.status !== 'cancelled' && expUnix > 0 && nowUnix > expUnix;
      const sig = computeInvoiceTteSignature(inv, inv.license.licenseKey);
      const schoolName = (inv.schoolName || inv.license.schoolName || 'Instansi Sekolah').split('|')[0].trim();
      const invDomain = inv.license.customDomain || (inv.license.requestedSlug ? `${inv.license.requestedSlug}.absenta.id` : null);

      return reply.send({
        success: true,
        data: {
          invoiceNumber: inv.invoiceNumber,
          productId: brandProductId,
          schoolName,
          domain: invDomain,
          licenseKey: inv.license.licenseKey,
          planTitle: isWebSekolah ? formatEduHostaItemTitle(product?.name, inv.planTitle, invDomain) : inv.planTitle,
          amount: inv.amount,
          subtotalAmount: inv.subtotalAmount || inv.amount,
          status: inv.status,
          isExpired,
          paymentMethod: inv.paymentMethod,
          expiredTime: inv.expiredTime,
          paidAt: inv.paidAt,
          createdAt: inv.createdAt,
          paymentInstructions: instructions,
          branding,
          pdfUrl: `/api/license/print-invoice/${encodeURIComponent(inv.invoiceNumber)}`,
          verifyUrl: `/api/license/verify-invoice/${encodeURIComponent(inv.invoiceNumber)}?sig=${sig}`
        }
      });
    } catch (err: any) {
      return reply.status(500).send({ success: false, message: 'Gagal memuat data tagihan: ' + err.message });
    }
  });

  // POST /api/public/invoice-pay/:invoiceNumber/refresh — Generate fresh TriPay VA / QRIS for an unpaid/expired invoice
  fastify.post('/api/public/invoice-pay/:invoiceNumber/refresh', async (request: FastifyRequest, reply: FastifyReply) => {
    const { invoiceNumber } = request.params as { invoiceNumber: string };
    const { paymentMethod } = (request.body || {}) as { paymentMethod?: string };
    const cleanInvNo = (invoiceNumber || '').trim();
    const method = (paymentMethod || 'BRIVA').trim().toUpperCase();

    if (!cleanInvNo) {
      return reply.status(400).send({ success: false, message: 'Nomor invoice wajib diisi.' });
    }
    if (method === 'MANUAL') {
      return reply.status(400).send({
        success: false,
        message: 'Pilih metode Payment Gateway otomatis (Virtual Account atau QRIS).'
      });
    }

    try {
      const inv = await prisma.invoice.findUnique({
        where: { invoiceNumber: cleanInvNo },
        include: { license: true, plan: true }
      });

      if (!inv) {
        return reply.status(404).send({ success: false, message: 'Invoice tidak ditemukan.' });
      }
      if (inv.status === 'paid') {
        return reply.status(400).send({ success: false, message: 'Invoice ini sudah berstatus LUNAS.' });
      }
      if (inv.status === 'cancelled') {
        return reply.status(400).send({ success: false, message: 'Invoice ini telah dibatalkan.' });
      }

      const isWebSekolah =
        inv.plan?.moduleId === 'WEB_SEKOLAH' ||
        inv.plan?.serviceCode === 'WEB_SEKOLAH' ||
        inv.planId === 'WEBS-CUSTOM-SCH-TAHUNAN' ||
        inv.productId === 'web-sekolah';
      const targetProdId = isWebSekolah ? 'web-sekolah' : inv.productId;
      const tripayConfig = await getTripayConfigByProductId(targetProdId);

      if (!tripayConfig.apiKey || !tripayConfig.privateKey || !tripayConfig.merchantCode) {
        return reply.status(500).send({
          success: false,
          message: 'Payment Gateway TriPay belum dikonfigurasi pada server.'
        });
      }

      const prevInstructions = parseInstructions(inv.paymentInstructions);
      const basePrice = Math.round(
        Number(prevInstructions?.base_price) || Number(inv.subtotalAmount) || Number(inv.amount)
      );
      const nextRetry = Number(prevInstructions?.retry_count || 0) + 1;
      const merchantRef = `${inv.invoiceNumber}-R${nextRetry}`;
      const expiredUnix = Math.floor(Date.now() / 1000) + 24 * 3600;
      const schoolName = (inv.schoolName || inv.license.schoolName || 'Instansi Sekolah').split('|')[0].trim();

      const signature = crypto
        .createHmac('sha256', tripayConfig.privateKey)
        .update(tripayConfig.merchantCode + merchantRef + basePrice)
        .digest('hex');

      const tripayPayload = {
        method,
        merchant_ref: merchantRef,
        amount: basePrice,
        customer_name: schoolName,
        customer_email: 'billing@eduhosta.id',
        customer_phone: inv.license.operatorPhone || '081234567890',
        order_items: [
          {
            sku: inv.planId || targetProdId,
            name: inv.planTitle || 'Layanan Web Hosting Sekolah',
            price: basePrice,
            quantity: 1
          }
        ],
        return_url: isWebSekolah
          ? `https://eduhosta.id/pay/${encodeURIComponent(inv.invoiceNumber)}`
          : `https://api.absenta.id/pay/${encodeURIComponent(inv.invoiceNumber)}`,
        expired_time: expiredUnix,
        signature
      };

      const fetchNode = require('node-fetch');
      const tripayRes = await fetchNode(`${tripayConfig.apiUrl}/transaction/create`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${tripayConfig.apiKey}`
        },
        body: JSON.stringify(tripayPayload),
        timeout: 8000
      });
      const tripayJson = await tripayRes.json();

      if (!tripayJson?.success || !tripayJson?.data) {
        return reply.status(502).send({
          success: false,
          message: tripayJson?.message || 'Gagal menerbitkan nomor VA / QRIS baru di TriPay.'
        });
      }

      const td = tripayJson.data;
      const finalAmount = Number(td.amount || basePrice);
      const newInstructions = {
        type: 'tripay',
        reference: td.reference,
        merchant_ref: merchantRef,
        retry_count: nextRetry,
        payment_name: td.payment_name,
        pay_code: td.pay_code || null,
        qr_url: td.qr_url || null,
        checkout_url: td.checkout_url || null,
        base_price: basePrice,
        admin_fee: Math.max(0, finalAmount - basePrice),
        instructions: td.instructions || []
      };

      await prisma.invoice.update({
        where: { id: inv.id },
        data: {
          status: 'unpaid',
          paymentMethod: method,
          amount: finalAmount,
          totalAmount: finalAmount,
          expiredTime: String(expiredUnix),
          paymentInstructions: newInstructions
        }
      });

      return reply.send({
        success: true,
        message: `Nomor pembayaran ${td.payment_name || method} berhasil diterbitkan!`,
        data: {
          invoiceNumber: inv.invoiceNumber,
          paymentMethod: method,
          amount: finalAmount,
          expiredTime: String(expiredUnix),
          isExpired: false,
          paymentInstructions: newInstructions
        }
      });
    } catch (err: any) {
      return reply.status(500).send({
        success: false,
        message: 'Gagal memperbarui nomor pembayaran: ' + err.message
      });
    }
  });
};
