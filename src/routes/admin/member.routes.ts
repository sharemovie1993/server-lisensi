import { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { prisma } from '../license/helpers';
import { verifyAdmin } from './middleware';
import { hashPortalPassword } from '../../utils/portal-auth';

export const registerMemberAdminRoutes = (fastify: FastifyInstance) => {
  // GET /api/admin/members — list all client portal accounts (MemberUser)
  fastify.get('/api/admin/members', async (request: FastifyRequest, reply: FastifyReply) => {
    await verifyAdmin(request, reply);
    if (reply.sent) return;

    const query = (request.query || {}) as { search?: string };
    const search = (query.search || '').trim();

    try {
      const members = await prisma.memberUser.findMany({
        where: search
          ? {
              OR: [
                { email: { contains: search, mode: 'insensitive' } },
                { schoolName: { contains: search, mode: 'insensitive' } },
                { name: { contains: search, mode: 'insensitive' } },
                { phone: { contains: search, mode: 'insensitive' } },
                { npsn: { contains: search, mode: 'insensitive' } }
              ]
            }
          : undefined,
        include: {
          licenses: {
            select: {
              id: true,
              licenseKey: true,
              productId: true,
              customDomain: true,
              status: true,
              isActive: true,
              expiresAt: true
            }
          }
        },
        orderBy: { createdAt: 'desc' },
        take: 200
      });

      const formatted = members.map((m) => ({
        id: m.id,
        email: m.email,
        name: m.name,
        schoolName: m.schoolName,
        npsn: m.npsn,
        phone: m.phone,
        role: m.role,
        isVerified: m.isVerified,
        createdAt: m.createdAt,
        licenses: m.licenses
      }));

      return reply.send({ success: true, data: formatted });
    } catch (err: any) {
      return reply.status(500).send({ success: false, message: 'Gagal memuat akun client: ' + err.message });
    }
  });

  // POST /api/admin/members — create client account & optionally link license
  fastify.post('/api/admin/members', async (request: FastifyRequest, reply: FastifyReply) => {
    await verifyAdmin(request, reply);
    if (reply.sent) return;

    const body = (request.body || {}) as {
      email?: string;
      password?: string;
      schoolName?: string;
      npsn?: string;
      phone?: string;
      licenseKey?: string;
    };

    const cleanEmail = (body.email || '').trim().toLowerCase();
    const cleanPassword = (body.password || '').trim();
    const cleanSchool = (body.schoolName || '').trim();

    if (!cleanEmail || !cleanPassword || !cleanSchool) {
      return reply.status(400).send({
        success: false,
        message: 'Nama sekolah, email, dan kata sandi wajib diisi.'
      });
    }
    if (cleanPassword.length < 6) {
      return reply.status(400).send({ success: false, message: 'Kata sandi minimal 6 karakter.' });
    }

    try {
      const exists = await prisma.memberUser.findUnique({ where: { email: cleanEmail } });
      if (exists) {
        return reply.status(400).send({ success: false, message: 'Email sudah terdaftar sebagai akun client.' });
      }

      const member = await prisma.memberUser.create({
        data: {
          email: cleanEmail,
          passwordHash: hashPortalPassword(cleanPassword),
          name: cleanSchool,
          schoolName: cleanSchool,
          npsn: body.npsn?.trim() || null,
          phone: body.phone?.trim() || null,
          hasNpsn: Boolean(body.npsn?.trim()),
          role: 'MEMBER',
          isVerified: true,
          slots: 4
        }
      });

      // Link specific licenseKey if provided
      if (body.licenseKey && body.licenseKey.trim()) {
        await prisma.license.updateMany({
          where: { licenseKey: { equals: body.licenseKey.trim(), mode: 'insensitive' } },
          data: { memberId: member.id }
        });
      }

      // Auto-link any unlinked licenses matching phone or NPSN
      if (body.phone?.trim()) {
        await prisma.license.updateMany({
          where: { operatorPhone: body.phone.trim(), memberId: null },
          data: { memberId: member.id }
        });
      }
      if (body.npsn?.trim()) {
        await prisma.license.updateMany({
          where: { npsn: body.npsn.trim(), memberId: null },
          data: { memberId: member.id }
        });
      }

      return reply.send({
        success: true,
        message: `Akun client ${cleanEmail} berhasil dibuat.`,
        data: { id: member.id, email: member.email, schoolName: member.schoolName }
      });
    } catch (err: any) {
      return reply.status(500).send({ success: false, message: 'Gagal membuat akun client: ' + err.message });
    }
  });

  // PUT /api/admin/members/:id/reset-password — reset client password
  fastify.put('/api/admin/members/:id/reset-password', async (request: FastifyRequest, reply: FastifyReply) => {
    await verifyAdmin(request, reply);
    if (reply.sent) return;

    const { id } = request.params as { id: string };
    const { newPassword } = (request.body || {}) as { newPassword?: string };
    const cleanPass = (newPassword || '').trim();
    if (cleanPass.length < 6) {
      return reply.status(400).send({ success: false, message: 'Kata sandi baru minimal 6 karakter.' });
    }

    try {
      await prisma.memberUser.update({
        where: { id },
        data: { passwordHash: hashPortalPassword(cleanPass) }
      });
      return reply.send({ success: true, message: 'Kata sandi akun client berhasil diperbarui.' });
    } catch (err: any) {
      return reply.status(500).send({ success: false, message: 'Gagal mereset kata sandi: ' + err.message });
    }
  });

  // DELETE /api/admin/members/:id — remove client account without deleting licenses
  fastify.delete('/api/admin/members/:id', async (request: FastifyRequest, reply: FastifyReply) => {
    await verifyAdmin(request, reply);
    if (reply.sent) return;

    const { id } = request.params as { id: string };
    try {
      await prisma.license.updateMany({ where: { memberId: id }, data: { memberId: null } });
      await prisma.memberUser.delete({ where: { id } });
      return reply.send({ success: true, message: 'Akun client berhasil dihapus.' });
    } catch (err: any) {
      return reply.status(500).send({ success: false, message: 'Gagal menghapus akun client: ' + err.message });
    }
  });
};
