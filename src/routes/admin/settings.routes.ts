import { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { prisma } from '../license/helpers';
import { verifyAdmin } from './middleware';
import { sendResendEmail } from '../../services/email.service';
import { domainRegistrarService } from '../../services/domain-registrar.service';
import { triggerCaddySync } from '../../services/caddy.service';

export const registerSettingsRoutes = (fastify: FastifyInstance) => {
  // GET /api/admin/settings (Get system settings)
  fastify.get('/api/admin/settings', async (request: FastifyRequest, reply: FastifyReply) => {
    await verifyAdmin(request, reply);
    if (reply.sent) return;

    try {
      const list = await prisma.systemSetting.findMany();
      const settings: Record<string, string> = {};
      list.forEach(row => {
        if (row.key === 'resend_api_key') {
          settings.resend_api_key_configured = row.value ? '1' : '0';
          settings.resend_api_key_masked = row.value ? `${row.value.slice(0, 5)}••••${row.value.slice(-4)}` : '';
        } else if (row.key === 'turnstile_secret_key') {
          settings.turnstile_secret_key_configured = row.value ? '1' : '0';
          settings.turnstile_secret_key_masked = row.value ? `${row.value.slice(0, 6)}••••${row.value.slice(-4)}` : '';
        } else if (row.key === 'registrar_api_key') {
          settings.registrar_api_key_configured = row.value ? '1' : '0';
          settings.registrar_api_key_masked = row.value ? `${row.value.slice(0, 4)}••••${row.value.slice(-4)}` : '';
        } else {
          settings[row.key] = row.value;
        }
      });
      return reply.send({ success: true, data: settings });
    } catch (err: any) {
      return reply.status(500).send({ success: false, message: 'Gagal mengambil pengaturan sistem.' });
    }
  });

  // POST /api/admin/settings (Update system settings)
  fastify.post('/api/admin/settings', async (request: FastifyRequest, reply: FastifyReply) => {
    await verifyAdmin(request, reply);
    if (reply.sent) return;

    const body = request.body as Record<string, string>;

    try {
      for (const [key, value] of Object.entries(body)) {
        if (
          key === 'resend_api_key_configured' ||
          key === 'resend_api_key_masked' ||
          key === 'turnstile_secret_key_configured' ||
          key === 'turnstile_secret_key_masked' ||
          key === 'registrar_api_key_configured' ||
          key === 'registrar_api_key_masked'
        ) continue;
        // Do not overwrite existing secret keys when left blank in UI
        if ((key === 'resend_api_key' || key === 'turnstile_secret_key' || key === 'registrar_api_key') && (!value || !String(value).trim())) continue;
        if (value !== undefined && value !== null) {
          await prisma.systemSetting.upsert({
            where: { key },
            update: { value: String(value).trim() },
            create: { key, value: String(value).trim() }
          });
        }
      }

      domainRegistrarService.clearConfigCache();
      if (body.demo_upstream !== undefined || body.brand_domains !== undefined) {
        triggerCaddySync(true).catch(() => {});
      }
      return reply.send({ success: true, message: 'Pengaturan sistem berhasil diperbarui!' });
    } catch (err: any) {
      return reply.status(500).send({ success: false, message: 'Gagal memperbarui pengaturan sistem.' });
    }
  });

  // POST /api/admin/settings/test-email (Send a live test email via Resend)
  fastify.post('/api/admin/settings/test-email', async (request: FastifyRequest, reply: FastifyReply) => {
    await verifyAdmin(request, reply);
    if (reply.sent) return;

    const { to } = (request.body || {}) as { to?: string };
    const recipient = (to || '').trim();
    if (!recipient || !recipient.includes('@')) {
      return reply.status(400).send({ success: false, message: 'Masukkan alamat email tujuan yang valid.' });
    }

    const result = await sendResendEmail({
      to: recipient,
      subject: 'Tes Koneksi Email Otomatis — EduHosta (Resend)',
      html: `<div style="font-family:sans-serif;padding:20px;max-width:520px;margin:0 auto;border:1px solid #e2e8f0;border-radius:12px;">
        <img src="https://eduhosta.id/eduhosta-logo.png" alt="EduHosta" style="height:28px;margin-bottom:14px;" />
        <h3 style="margin:0 0 8px;color:#065f46;">Email Otomatis EduHosta Aktif!</h3>
        <p style="font-size:13px;color:#475569;line-height:1.6;">
          Selamat! Server Lisensi berhasil terhubung dengan <strong>Resend API</strong> menggunakan domain <strong>eduhosta.id</strong>.
          Setiap tagihan baru dan konfirmasi pembayaran lunas kini akan terkirim otomatis ke email sekolah.
        </p>
      </div>`,
    });

    if (!result.success) {
      return reply.status(400).send({ success: false, message: result.error || 'Gagal mengirim email tes.' });
    }
    return reply.send({ success: true, message: `Email tes berhasil dikirim ke ${recipient} (ID: ${result.id}).` });
  });

  // POST /api/admin/settings/test-registrar (Test active Domain Registrar connection)
  fastify.post('/api/admin/settings/test-registrar', async (request: FastifyRequest, reply: FastifyReply) => {
    await verifyAdmin(request, reply);
    if (reply.sent) return;

    domainRegistrarService.clearConfigCache();
    const result = await domainRegistrarService.testConnection();
    if (!result.success) {
      return reply.status(400).send({ success: false, message: result.message, provider: result.provider });
    }
    return reply.send({ success: true, message: result.message, provider: result.provider });
  });
};
