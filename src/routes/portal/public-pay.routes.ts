import { FastifyInstance, FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify';
import crypto from 'crypto';
import { prisma, getSystemSetting } from '../license/helpers';
import {
  resolveInvoiceBranding,
  computeInvoiceTteSignature,
  formatEduHostaItemTitle,
  resolveEffectiveTaxConfig,
  computeExclusiveTaxBreakdown,
} from '../../utils/invoice-branding';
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
      const globalIsPkpStr = await getSystemSetting('is_pkp', '0');
      const globalPpnRateStr = await getSystemSetting('ppn_rate', '11');
      const globalIsPkp = globalIsPkpStr === '1' || globalIsPkpStr === 'true';

      const rawBranding = resolveInvoiceBranding((product as any)?.brandingJson, {
        signerName: sysSignerName,
        signerRole: sysSignerRole
      });
      const effectiveTax = resolveEffectiveTaxConfig(rawBranding, globalIsPkp, Number(globalPpnRateStr) || 11);
      const branding = {
        ...rawBranding,
        isPkp: effectiveTax.isPkp,
        ppnRate: effectiveTax.ppnRate,
      };

      const instructions = parseInstructions(inv.paymentInstructions);
      const nowUnix = Math.floor(Date.now() / 1000);
      const expUnix = Number(inv.expiredTime || 0);
      const isExpired = inv.status !== 'paid' && inv.status !== 'cancelled' && expUnix > 0 && nowUnix > expUnix;
      const sig = computeInvoiceTteSignature(inv, inv.license.licenseKey);
      const schoolName = (inv.schoolName || inv.license.schoolName || 'Instansi Sekolah').split('|')[0].trim();
      const invDomain = inv.license.customDomain || (inv.license.requestedSlug ? `${inv.license.requestedSlug}.absenta.id` : null);

      // SSOT Base Price: utamakan subtotalAmount / itemsJson custom agar biaya admin gateway tidak pernah terlipat ganda saat ganti metode
      let customItemsSubtotal = 0;
      let customItems: Array<{ name: string; description?: string; duration?: string; capacity?: string; qty: number; unit: string; unitPrice: number; totalPrice: number }> | undefined;
      try {
        const rawItems: any = typeof inv.itemsJson === 'string' ? JSON.parse(inv.itemsJson) : inv.itemsJson;
        if (rawItems?.customMode && Array.isArray(rawItems.items) && rawItems.items.length > 0) {
          customItems = rawItems.items;
          customItemsSubtotal = rawItems.items.reduce(
            (sum: number, it: any) => sum + Math.max(1, Number(it.qty || 1)) * Math.max(0, Number(it.unitPrice || it.totalPrice || 0)),
            0
          );
        }
      } catch {}

      const baseSubtotal = Math.round(
        customItemsSubtotal || Number(inv.subtotalAmount) || Number(instructions?.base_price) || Number(inv.amount)
      );
      const invIsPkp = typeof instructions?.is_pkp === 'boolean' ? instructions.is_pkp : effectiveTax.isPkp;
      const invPpnRate = typeof instructions?.ppn_rate === 'number' ? instructions.ppn_rate : effectiveTax.ppnRate;
      const invPpnAmount = typeof instructions?.ppn_amount === 'number'
        ? instructions.ppn_amount
        : (invIsPkp ? Math.round((baseSubtotal * invPpnRate) / 100) : 0);
      const invAdminFee = typeof instructions?.admin_fee === 'number'
        ? instructions.admin_fee
        : Math.max(0, Number(inv.amount) - (baseSubtotal + invPpnAmount));

      return reply.send({
        success: true,
        data: {
          invoiceNumber: inv.invoiceNumber,
          productId: brandProductId,
          schoolName,
          domain: invDomain,
          licenseKey: inv.license.licenseKey,
          planTitle: isWebSekolah ? formatEduHostaItemTitle(product?.name, inv.planTitle, invDomain) : inv.planTitle,
          customItems,
          amount: inv.amount,
          subtotalAmount: baseSubtotal,
          isPkp: invIsPkp,
          ppnRate: invPpnRate,
          ppnAmount: invPpnAmount,
          adminFee: invAdminFee,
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
      let customItemsSum = 0;
      try {
        const rawItemsForBase: any = typeof inv.itemsJson === 'string' ? JSON.parse(inv.itemsJson) : inv.itemsJson;
        if (rawItemsForBase?.customMode && Array.isArray(rawItemsForBase.items) && rawItemsForBase.items.length > 0) {
          customItemsSum = rawItemsForBase.items.reduce(
            (sum: number, it: any) => sum + Math.max(1, Number(it.qty || 1)) * Math.max(0, Number(it.unitPrice || it.totalPrice || 0)),
            0
          );
        }
      } catch {}
      const rawBasePrice = Math.round(
        customItemsSum || Number(inv.subtotalAmount) || Number(prevInstructions?.base_price) || Number(inv.amount)
      );
      const targetProduct = await prisma.product.findUnique({ where: { id: targetProdId } });
      const rawBranding = resolveInvoiceBranding((targetProduct as any)?.brandingJson);
      const globalIsPkpStr = await getSystemSetting('is_pkp', '0');
      const globalPpnRateStr = await getSystemSetting('ppn_rate', '11');
      const globalIsPkp = globalIsPkpStr === '1' || globalIsPkpStr === 'true';
      const { isPkp, ppnRate } = resolveEffectiveTaxConfig(rawBranding, globalIsPkp, Number(globalPpnRateStr) || 11);
      const { subtotal: basePrice, ppnAmount, amountBeforeGateway } = computeExclusiveTaxBreakdown(rawBasePrice, isPkp, ppnRate);

      const nextRetry = Number(prevInstructions?.retry_count || 0) + 1;
      const merchantRef = `${inv.invoiceNumber}-R${nextRetry}`;
      const expiredUnix = Math.floor(Date.now() / 1000) + 24 * 3600;
      const schoolName = (inv.schoolName || inv.license.schoolName || 'Instansi Sekolah').split('|')[0].trim();
      const invDomain = inv.license.customDomain || (inv.license.requestedSlug ? `${inv.license.requestedSlug}.absenta.id` : null);
      const itemLabel = isWebSekolah
        ? formatEduHostaItemTitle(targetProduct?.name, inv.planTitle, invDomain)
        : (inv.planTitle || 'Layanan Web Hosting Sekolah');

      const signature = crypto
        .createHmac('sha256', tripayConfig.privateKey)
        .update(tripayConfig.merchantCode + merchantRef + amountBeforeGateway)
        .digest('hex');

      let orderItems: Array<{ sku: string; name: string; price: number; quantity: number }> = [];
      try {
        const rawItems: any = typeof inv.itemsJson === 'string' ? JSON.parse(inv.itemsJson) : inv.itemsJson;
        if (rawItems?.customMode && Array.isArray(rawItems.items) && rawItems.items.length > 0) {
          const mapped = rawItems.items
            .map((it: any, idx: number) => ({
              sku: `CUSTOM-${idx + 1}`,
              name: String(it.name || itemLabel).slice(0, 120),
              price: Math.max(1, Math.round(Number(it.unitPrice || it.totalPrice || 0))),
              quantity: Math.max(1, Math.round(Number(it.qty || 1))),
            }))
            .filter((it: any) => it.price > 0);
          const sumMapped = mapped.reduce((s: number, it: any) => s + it.price * it.quantity, 0);
          if (mapped.length > 0 && sumMapped === basePrice) {
            orderItems = mapped;
          }
        }
      } catch {}
      if (orderItems.length === 0) {
        orderItems = [
          {
            sku: inv.planId || targetProdId,
            name: itemLabel,
            price: basePrice,
            quantity: 1
          }
        ];
      }
      if (isPkp && ppnAmount > 0) {
        orderItems.push({
          sku: 'TAX-PPN',
          name: `PPN (${ppnRate}%)`,
          price: ppnAmount,
          quantity: 1
        });
      }

      const tripayPayload = {
        method,
        merchant_ref: merchantRef,
        amount: amountBeforeGateway,
        customer_name: schoolName,
        customer_email: isWebSekolah ? 'billing@eduhosta.id' : 'info@barayateknologi.id',
        customer_phone: inv.license.operatorPhone || '081234567890',
        order_items: orderItems,
        return_url: isWebSekolah
          ? `https://eduhosta.id/pay/${encodeURIComponent(inv.invoiceNumber)}`
          : (targetProdId === 'custom' || inv.invoiceNumber.startsWith('INV-MAN-'))
            ? `https://barayateknologi.id/pay/${encodeURIComponent(inv.invoiceNumber)}`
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
      const finalAmount = Number(td.amount || amountBeforeGateway);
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
        is_pkp: isPkp,
        ppn_rate: ppnRate,
        ppn_amount: ppnAmount,
        admin_fee: Math.max(0, finalAmount - amountBeforeGateway),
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
