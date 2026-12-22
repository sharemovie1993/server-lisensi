import { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { prisma } from '../license/helpers';
import { computeInvoiceTteSignature } from '../../utils/invoice-branding';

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
}
