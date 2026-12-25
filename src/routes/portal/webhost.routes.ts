import { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { getClientIp, consumeRateLimit, recordSecurityAuditEvent } from '../../utils/login-guard';
import { prisma } from '../license/helpers';
import { computeInvoiceTteSignature, formatEduHostaItemTitle } from '../../utils/invoice-branding';
import { createWebhostInvoiceAndPayment, generateWebhostLicenseKey } from '../../utils/webhost-billing';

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

      const services = licenses.map((lic) => {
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
        .flatMap((lic) =>
          lic.invoices.map((inv) => {
            const sig = computeInvoiceTteSignature(inv, lic.licenseKey);
            const domain = lic.customDomain || (lic.requestedSlug ? `${lic.requestedSlug}.absenta.id` : null);
            return {
              invoiceNumber: inv.invoiceNumber,
              licenseKey: lic.licenseKey,
              schoolName: (inv.schoolName || lic.schoolName || '').split('|')[0].trim(),
              planTitle: formatEduHostaItemTitle(lic.plan?.name, inv.planTitle, domain),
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

    const { code } = (request.body || {}) as { code?: string };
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

  // GET /api/portal/webhost-invoice/:invoiceNumber (Payment instructions & status for member's own invoice)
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
      const invDomain = inv.license.customDomain || (inv.license.requestedSlug ? `${inv.license.requestedSlug}.absenta.id` : null);
      return reply.send({
        success: true,
        data: {
          invoiceNumber: inv.invoiceNumber,
          planTitle: formatEduHostaItemTitle(null, inv.planTitle, invDomain),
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

  // POST /api/portal/webhost-order (Order a BRAND NEW Web Hosting service + first Invoice)
  fastify.post('/api/portal/webhost-order', async (request: FastifyRequest, reply: FastifyReply) => {
    const member = await authenticateMember(request, reply);
    if (!member) return;

    const clientIp = getClientIp(request);
    const rl = consumeRateLimit(`portal_webhost_order:${clientIp}`, 5, 15 * 60 * 1000);
    if (!rl.allowed) {
      recordSecurityAuditEvent({
        action: 'PORTAL_ABUSE_RATE_LIMITED',
        ipAddress: clientIp,
        target: member.email || '/api/portal/webhost-order',
        scope: 'PORTAL_MEMBER',
        detail: `Spam order EduHosta diblokir (${rl.count}x / 15m)`,
      });
      reply.header('Retry-After', String(rl.retryAfterSec));
      return reply.status(429).send({
        success: false,
        message: 'Terlalu banyak percobaan pembuatan pesanan dalam 15 menit. Silakan coba lagi nanti.',
      });
    }

    const body = (request.body || {}) as {
      planId?: string;
      period?: 'yearly' | 'monthly';
      domain?: string;
      schoolName?: string;
      paymentMethod?: string;
    };

    const planId = (body.planId || '').trim();
    const period = body.period === 'monthly' ? 'monthly' : 'yearly';
    const paymentMethod = (body.paymentMethod || 'QRIS').trim();
    const cleanDomain = (body.domain || '')
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/\/.*$/, '');
    const cleanSchool = (body.schoolName || member.schoolName || member.name || 'Instansi Sekolah').trim();

    if (!planId) {
      return reply.status(400).send({ success: false, message: 'Pilih paket Web Hosting terlebih dahulu.' });
    }
    if (!cleanDomain || !cleanDomain.includes('.')) {
      return reply.status(400).send({
        success: false,
        message: 'Masukkan domain sekolah yang valid (contoh: smkn1contoh.sch.id).'
      });
    }

    try {
      const plan = await prisma.plan.findUnique({ where: { id: planId } });
      if (!plan || plan.productId !== 'web-sekolah' || !plan.isActive) {
        return reply.status(404).send({ success: false, message: 'Paket Web Hosting tidak ditemukan atau nonaktif.' });
      }

      const product = await prisma.product.findUnique({ where: { id: 'web-sekolah' } });
      const todayStr = new Date().toISOString().slice(0, 10);

      // Reuse an existing never-activated PENDING license for the same domain & member to prevent duplicate cards
      const existingPending = await prisma.license.findFirst({
        where: {
          productId: 'web-sekolah',
          memberId: member.id,
          status: 'pending',
          isActive: 0,
          customDomain: { equals: cleanDomain, mode: 'insensitive' }
        },
        orderBy: { createdAt: 'desc' }
      });

      const targetLicense = existingPending
        ? await prisma.license.update({
            where: { id: existingPending.id },
            data: {
              planId: plan.id,
              schoolName: cleanSchool,
              customDomain: cleanDomain,
              deviceLimit: plan.deviceLimit || 1,
              isUnlimited: plan.deviceLimit === 0 || plan.deviceLimit === 9999 ? 1 : 0,
            }
          })
        : await prisma.license.create({
            data: {
              licenseKey: generateWebhostLicenseKey(product?.prefix || 'WEBS'),
              productId: 'web-sekolah',
              planId: plan.id,
              schoolName: cleanSchool,
              customDomain: cleanDomain,
              deviceLimit: plan.deviceLimit || 1,
              isUnlimited: plan.deviceLimit === 0 || plan.deviceLimit === 9999 ? 1 : 0,
              expiresAt: todayStr,
              status: 'pending',
              isActive: 0,
              memberId: member.id,
              operatorPhone: member.phone || null,
              npsn: member.npsn || null
            }
          });

      const invoiceData = await createWebhostInvoiceAndPayment({
        license: targetLicense,
        member,
        plan,
        period,
        paymentMethod
      });

      return reply.send({
        success: true,
        message: `Order layanan ${cleanDomain} berhasil dibuat! Silakan selesaikan pembayaran.`,
        data: invoiceData
      });
    } catch (err: any) {
      return reply.status(500).send({
        success: false,
        message: err.message || 'Gagal membuat order layanan baru.'
      });
    }
  });

  // POST /api/portal/webhost-checkout (Renew an EXISTING Web Hosting service)
  fastify.post('/api/portal/webhost-checkout', async (request: FastifyRequest, reply: FastifyReply) => {
    const member = await authenticateMember(request, reply);
    if (!member) return;

    const clientIp = getClientIp(request);
    const rl = consumeRateLimit(`portal_webhost_checkout:${clientIp}`, 5, 15 * 60 * 1000);
    if (!rl.allowed) {
      recordSecurityAuditEvent({
        action: 'PORTAL_ABUSE_RATE_LIMITED',
        ipAddress: clientIp,
        target: member.email || '/api/portal/webhost-checkout',
        scope: 'PORTAL_MEMBER',
        detail: `Spam checkout EduHosta diblokir (${rl.count}x / 15m)`,
      });
      reply.header('Retry-After', String(rl.retryAfterSec));
      return reply.status(429).send({
        success: false,
        message: 'Terlalu banyak percobaan checkout dalam 15 menit. Silakan coba lagi nanti.',
      });
    }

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

      const invoiceData = await createWebhostInvoiceAndPayment({
        license,
        member,
        plan,
        period,
        paymentMethod
      });

      return reply.send({
        success: true,
        message: 'Tagihan perpanjangan berhasil dibuat!',
        data: invoiceData
      });
    } catch (err: any) {
      return reply.status(500).send({
        success: false,
        message: err.message || 'Gagal memproses checkout.'
      });
    }
  });
}
