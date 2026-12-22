import { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import crypto from 'crypto';
import { prisma, getSystemSetting } from '../license/helpers';
import { computeInvoiceTteSignature } from '../../utils/invoice-branding';
import { getTripayConfigByProductId } from '../../services/tripay-resolver';

type AuthenticateMemberFn = (request: FastifyRequest, reply: FastifyReply) => Promise<any | null>;

export function registerWebhostPortalRoutes(
  fastify: FastifyInstance,
  authenticateMember: AuthenticateMemberFn
) {
  // GET /api/portal/webhost-overview (Services + Invoices for logged-in member)
  fastify.get('/api/portal/webhost-overview', async (request: FastifyRequest, reply: FastifyReply) => {
    const member = await authenticateMember(request, reply);
    if (!member) return;

    try {
      const todayStr = new Date().toISOString().slice(0, 10);
      const orConditions: any[] = [{ memberId: member.id }];
      if (member.phone) orConditions.push({ operatorPhone: member.phone });
      if (member.npsn) orConditions.push({ npsn: member.npsn });

      const licenses = await prisma.license.findMany({
        where: {
          productId: 'web-sekolah',
          OR: orConditions
        },
        include: {
          plan: true,
          invoices: {
            orderBy: { createdAt: 'desc' },
            take: 50
          }
        },
        orderBy: { createdAt: 'desc' }
      });

      const services = licenses.map(lic => {
        const isExpired = lic.status === 'expired' || (lic.expiresAt && lic.expiresAt < todayStr);
        const domain = lic.customDomain || (lic.requestedSlug ? `${lic.requestedSlug}.absenta.id` : null);
        return {
          id: lic.id,
          licenseKey: lic.licenseKey,
          schoolName: (lic.schoolName || member.schoolName || 'Instansi Sekolah').split('|')[0].trim(),
          domain,
          planName: lic.plan?.name || 'Managed School Web Hosting',
          status: isExpired ? 'EXPIRED' : (lic.isActive === 1 ? 'ACTIVE' : (lic.status || 'PENDING').toUpperCase()),
          isActive: lic.isActive === 1 && !isExpired,
          expiresAt: lic.expiresAt,
          sslActive: Boolean(domain && lic.isActive === 1 && !isExpired),
          lastHeartbeatAt: lic.lastHeartbeatAt
        };
      });

      const invoices = licenses
        .flatMap(lic =>
          lic.invoices.map(inv => {
            const sig = computeInvoiceTteSignature(inv, lic.licenseKey);
            return {
              invoiceNumber: inv.invoiceNumber,
              licenseKey: lic.licenseKey,
              schoolName: (inv.schoolName || lic.schoolName || '').split('|')[0].trim(),
              planTitle: inv.planTitle,
              amount: inv.amount,
              status: inv.status,
              paymentMethod: inv.paymentMethod,
              createdAt: inv.createdAt,
              paidAt: inv.paidAt,
              pdfUrl: `/api/license/print-invoice/${encodeURIComponent(inv.invoiceNumber)}`,
              verifyUrl: `/api/license/verify-invoice/${encodeURIComponent(inv.invoiceNumber)}?sig=${sig}`
            };
          })
        )
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

      return reply.send({
        success: true,
        data: {
          user: {
            id: member.id,
            email: member.email,
            name: member.name,
            schoolName: member.schoolName,
            npsn: member.npsn,
            phone: member.phone
          },
          services,
          invoices
        }
      });
    } catch (err: any) {
      return reply.status(500).send({ success: false, message: 'Gagal memuat data layanan: ' + err.message });
    }
  });

  // POST /api/portal/webhost-claim (Link existing Web Hosting service by License Key or Invoice Number)
  fastify.post('/api/portal/webhost-claim', async (request: FastifyRequest, reply: FastifyReply) => {
    const member = await authenticateMember(request, reply);
    if (!member) return;

    const { code } = (request.body as { code?: string }) || {};
    const keyword = (code || '').trim();
    if (!keyword || keyword.length < 4) {
      return reply.status(400).send({ success: false, message: 'Masukkan Kode Layanan atau Nomor Invoice yang valid.' });
    }

    try {
      let targetLicense = await prisma.license.findFirst({
        where: {
          productId: 'web-sekolah',
          licenseKey: { equals: keyword, mode: 'insensitive' }
        }
      });

      if (!targetLicense) {
        const inv = await prisma.invoice.findFirst({
          where: {
            productId: 'web-sekolah',
            invoiceNumber: { equals: keyword, mode: 'insensitive' }
          },
          include: { license: true }
        });
        if (inv?.license) targetLicense = inv.license;
      }

      if (!targetLicense) {
        return reply.status(404).send({
          success: false,
          message: 'Layanan Web Hosting tidak ditemukan untuk kode/nomor invoice tersebut.'
        });
      }

      if (targetLicense.memberId && targetLicense.memberId !== member.id) {
        return reply.status(403).send({
          success: false,
          message: 'Layanan ini sudah tertaut ke akun lain. Hubungi billing@eduhosta.id untuk pemindahan akun.'
        });
      }

      await prisma.license.update({
        where: { id: targetLicense.id },
        data: { memberId: member.id }
      });

      return reply.send({
        success: true,
        message: `Layanan ${targetLicense.licenseKey} berhasil ditautkan ke akun Anda!`
      });
    } catch (err: any) {
      return reply.status(500).send({ success: false, message: 'Gagal menautkan layanan: ' + err.message });
    }
  });

  // GET /api/portal/webhost-invoice/:invoiceNumber — get payment instructions & live status for member's own invoice
  fastify.get('/api/portal/webhost-invoice/:invoiceNumber', async (request: FastifyRequest, reply: FastifyReply) => {
    const member = await authenticateMember(request, reply);
    if (!member) return;

    const { invoiceNumber } = request.params as { invoiceNumber: string };
    try {
      const inv = await prisma.invoice.findUnique({
        where: { invoiceNumber: invoiceNumber.trim() },
        include: { license: true }
      });

      if (!inv || inv.productId !== 'web-sekolah') {
        return reply.status(404).send({ success: false, message: 'Invoice tidak ditemukan.' });
      }

      const isOwner =
        inv.license.memberId === member.id ||
        (member.phone && inv.license.operatorPhone === member.phone) ||
        (member.npsn && inv.license.npsn === member.npsn);

      if (!isOwner) {
        return reply.status(403).send({ success: false, message: 'Anda tidak memiliki akses ke invoice ini.' });
      }

      let instructions: any = inv.paymentInstructions;
      if (typeof instructions === 'string') {
        try {
          instructions = JSON.parse(instructions);
        } catch {}
      }

      const sig = computeInvoiceTteSignature(inv, inv.license.licenseKey);
      return reply.send({
        success: true,
        data: {
          invoiceNumber: inv.invoiceNumber,
          planTitle: inv.planTitle,
          amount: inv.amount,
          status: inv.status,
          paymentMethod: inv.paymentMethod,
          expiredTime: inv.expiredTime,
          paidAt: inv.paidAt,
          paymentInstructions: instructions || null,
          pdfUrl: `/api/license/print-invoice/${encodeURIComponent(inv.invoiceNumber)}`,
          verifyUrl: `/api/license/verify-invoice/${encodeURIComponent(inv.invoiceNumber)}?sig=${sig}`
        }
      });
    } catch (err: any) {
      return reply.status(500).send({ success: false, message: 'Gagal memuat detail invoice: ' + err.message });
    }
  });

  // POST /api/portal/webhost-checkout — create renewal invoice & TriPay VA/QRIS or Manual Transfer
  fastify.post('/api/portal/webhost-checkout', async (request: FastifyRequest, reply: FastifyReply) => {
    const member = await authenticateMember(request, reply);
    if (!member) return;

    const body = (request.body || {}) as {
      licenseId?: string;
      planId?: string;
      period?: 'yearly' | 'monthly';
      paymentMethod?: string;
    };

    const licenseId = (body.licenseId || '').trim();
    const planId = (body.planId || '').trim();
    const period = body.period === 'monthly' ? 'monthly' : 'yearly';
    const paymentMethod = (body.paymentMethod || 'QRIS').trim();

    if (!licenseId || !planId) {
      return reply.status(400).send({ success: false, message: 'Layanan dan paket perpanjangan wajib dipilih.' });
    }

    try {
      const license = await prisma.license.findUnique({ where: { id: licenseId } });
      if (!license || license.productId !== 'web-sekolah') {
        return reply.status(404).send({ success: false, message: 'Layanan Web Hosting tidak ditemukan.' });
      }

      const isOwner =
        license.memberId === member.id ||
        (member.phone && license.operatorPhone === member.phone) ||
        (member.npsn && license.npsn === member.npsn);

      if (!isOwner) {
        return reply.status(403).send({ success: false, message: 'Layanan ini bukan milik akun Anda.' });
      }

      const plan = await prisma.plan.findUnique({ where: { id: planId } });
      if (!plan || plan.productId !== 'web-sekolah' || !plan.isActive) {
        return reply.status(404).send({ success: false, message: 'Paket Web Hosting tidak ditemukan atau nonaktif.' });
      }

      const basePrice = period === 'monthly'
        ? (plan.priceMonthly || plan.priceYearly || plan.priceOnetime)
        : (plan.priceYearly || plan.priceMonthly * 12 || plan.priceOnetime);

      if (!basePrice || basePrice <= 0) {
        return reply.status(400).send({ success: false, message: 'Harga paket belum dikonfigurasi.' });
      }

      const invoiceNumber = `INV-EDH-${Date.now().toString().slice(-8)}-${Math.floor(100 + Math.random() * 900)}`;
      const periodLabel = period === 'monthly' ? '1 Bulan' : '1 Tahun';
      const planTitle = `${plan.name} (${periodLabel})`;
      const expiredUnix = Math.floor(Date.now() / 1000) + 24 * 3600;
      const cleanSchoolName = (license.schoolName || member.schoolName || 'Instansi Sekolah').split('|')[0].trim();

      let paymentInstructions: any = null;
      let finalAmount = Math.round(basePrice);

      if (paymentMethod.toLowerCase() === 'manual') {
        const bankName = await getSystemSetting('manual_bank_name', 'BCA');
        const bankAcc = await getSystemSetting('bank_account_info', 'Hubungi billing@eduhosta.id untuk nomor rekening.');
        paymentInstructions = {
          type: 'manual',
          bank_name: bankName,
          account_info: bankAcc,
          base_price: Math.round(basePrice),
          admin_fee: 0,
          instructions: [
            {
              title: `Transfer Bank Manual (${bankName})`,
              steps: [
                `Lakukan transfer sejumlah Rp ${finalAmount.toLocaleString('id-ID')} ke rekening: ${bankAcc}`,
                `Cantumkan nomor invoice ${invoiceNumber} pada berita transfer.`,
                'Kirim bukti transfer ke billing@eduhosta.id atau WhatsApp admin untuk aktivasi cepat.'
              ]
            }
          ]
        };
      } else {
        const tripayConfig = await getTripayConfigByProductId('web-sekolah');
        if (!tripayConfig.apiKey || !tripayConfig.privateKey || !tripayConfig.merchantCode) {
          return reply.status(500).send({
            success: false,
            message: 'Gateway pembayaran TriPay belum dikonfigurasi pada server.'
          });
        }

        const signature = crypto
          .createHmac('sha256', tripayConfig.privateKey)
          .update(tripayConfig.merchantCode + invoiceNumber + finalAmount)
          .digest('hex');

        const tripayPayload = {
          method: paymentMethod,
          merchant_ref: invoiceNumber,
          amount: finalAmount,
          customer_name: cleanSchoolName,
          customer_email: member.email || 'billing@eduhosta.id',
          customer_phone: member.phone || license.operatorPhone || '081234567890',
          order_items: [
            {
              sku: plan.id,
              name: planTitle,
              price: finalAmount,
              quantity: 1
            }
          ],
          return_url: 'https://eduhosta.id/portal',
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
            message: tripayJson?.message || 'Gagal membuat transaksi pembayaran di TriPay.'
          });
        }

        const td = tripayJson.data;
        finalAmount = Number(td.amount || finalAmount);
        paymentInstructions = {
          type: 'tripay',
          reference: td.reference,
          payment_name: td.payment_name,
          pay_code: td.pay_code || null,
          qr_url: td.qr_url || null,
          checkout_url: td.checkout_url || null,
          base_price: Math.round(basePrice),
          admin_fee: Math.max(0, finalAmount - Math.round(basePrice)),
          instructions: td.instructions || []
        };
      }

      const created = await prisma.invoice.create({
        data: {
          invoiceNumber,
          licenseId: license.id,
          schoolName: cleanSchoolName,
          productId: 'web-sekolah',
          planId: plan.id,
          planTitle,
          amount: finalAmount,
          subtotalAmount: Math.round(basePrice),
          totalAmount: finalAmount,
          status: 'unpaid',
          paymentMethod,
          paymentInstructions,
          expiredTime: String(expiredUnix)
        }
      });

      const sig = computeInvoiceTteSignature(created, license.licenseKey);
      return reply.send({
        success: true,
        message: 'Tagihan perpanjangan berhasil dibuat!',
        data: {
          invoiceNumber: created.invoiceNumber,
          planTitle: created.planTitle,
          amount: created.amount,
          status: created.status,
          paymentMethod: created.paymentMethod,
          expiredTime: created.expiredTime,
          paymentInstructions,
          pdfUrl: `/api/license/print-invoice/${encodeURIComponent(created.invoiceNumber)}`,
          verifyUrl: `/api/license/verify-invoice/${encodeURIComponent(created.invoiceNumber)}?sig=${sig}`
        }
      });
    } catch (err: any) {
      return reply.status(500).send({
        success: false,
        message: 'Gagal memproses checkout: ' + err.message
      });
    }
  });
}
