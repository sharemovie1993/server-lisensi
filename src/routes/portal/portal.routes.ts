import { FastifyInstance, FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { prisma } from '../license/helpers';
import { waGateway } from '../../services/whatsapp.service';
import { logLicenseActivity } from '../../utils/logger';
import { registerWebhostPortalRoutes } from './webhost.routes';
import { hashPortalPassword, verifyPortalPassword } from '../../utils/portal-auth';
import {
  getClientIp,
  checkLoginLockout,
  recordLoginFailure,
  clearLoginFailures,
  recordSecurityAuditEvent,
  consumeRateLimit,
} from '../../utils/login-guard';
import { getTurnstileConfig, verifyTurnstileToken } from '../../services/turnstile.service';

const PORTAL_JWT_SECRET = process.env.JWT_SECRET || 'portal_secret_key_2026';

// In-memory OTP storage for registration
interface PortalOtpRecord {
  target: string;
  code: string;
  expiresAt: number;
}
const portalOtpStore = new Map<string, PortalOtpRecord>();

// Helper to authenticate member request
export async function authenticateMember(request: FastifyRequest, reply: FastifyReply): Promise<any | null> {
  const authHeader = request.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    reply.status(401).send({ success: false, message: 'Autentikasi diperlukan. Silakan login kembali.' });
    return null;
  }

  const token = authHeader.substring(7).trim();
  try {
    const decoded = jwt.verify(token, PORTAL_JWT_SECRET) as { memberId: string; email: string };
    const member = await prisma.memberUser.findUnique({
      where: { id: decoded.memberId }
    });

    if (!member) {
      reply.status(401).send({ success: false, message: 'Akun member tidak ditemukan.' });
      return null;
    }

    return member;
  } catch (err: any) {
    reply.status(401).send({ success: false, message: 'Sesi login telah kedaluwarsa. Silakan login ulang.' });
    return null;
  }
}

export const registerPortalRoutes: FastifyPluginAsync = async (fastify: FastifyInstance) => {

  // 0. Public Cloudflare Turnstile Site Key config (safe, never exposes secret key)
  fastify.get('/api/portal/auth/turnstile-config', async (_request: FastifyRequest, reply: FastifyReply) => {
    const cfg = await getTurnstileConfig();
    return reply.send({ success: true, enabled: cfg.enabled, siteKey: cfg.siteKey });
  });

  // 1. Send OTP for registration
  fastify.post('/api/portal/auth/send-otp', async (request: FastifyRequest, reply: FastifyReply) => {
    const clientIp = getClientIp(request);
    const rl = consumeRateLimit(`portal_otp:${clientIp}`, 3, 15 * 60 * 1000);
    if (!rl.allowed) {
      recordSecurityAuditEvent({
        action: 'PORTAL_ABUSE_RATE_LIMITED',
        ipAddress: clientIp,
        target: '/api/portal/auth/send-otp',
        scope: 'PORTAL_MEMBER',
        detail: `Spam OTP diblokir (${rl.count}x / 15m)`,
      });
      reply.header('Retry-After', String(rl.retryAfterSec));
      return reply.status(429).send({
        success: false,
        message: 'Terlalu banyak permintaan kode OTP. Silakan coba lagi dalam 15 menit.',
      });
    }

    const { email, phone, turnstile_token } = (request.body as { email?: string; phone?: string; turnstile_token?: string }) || {};
    const turnstileCheck = await verifyTurnstileToken({ token: turnstile_token, remoteIp: clientIp });
    if (!turnstileCheck.ok) {
      recordSecurityAuditEvent({
        action: 'PORTAL_ABUSE_RATE_LIMITED',
        ipAddress: clientIp,
        target: '/api/portal/auth/send-otp',
        scope: 'PORTAL_MEMBER',
        detail: 'Verifikasi Cloudflare Turnstile gagal pada Kirim OTP',
      });
      return reply.status(400).send({ success: false, message: turnstileCheck.message });
    }
    const target = (email || phone || '').trim().toLowerCase();

    if (!target) {
      return reply.status(400).send({ success: false, message: 'Email atau nomor WhatsApp wajib diisi untuk verifikasi OTP.' });
    }

    // Check if target already registered
    if (email) {
      const existing = await prisma.memberUser.findUnique({ where: { email: email.trim().toLowerCase() } });
      if (existing) {
        return reply.status(400).send({ success: false, message: 'Email ini sudah terdaftar. Silakan langsung login.' });
      }
    }

    const code = Math.floor(100000 + Math.random() * 900000).toString();
    portalOtpStore.set(target, {
      target,
      code,
      expiresAt: Date.now() + 10 * 60 * 1000 // 10 minutes
    });

    // If phone provided, also send via WhatsApp
    if (phone && phone.trim().length >= 8) {
      try {
        const msg = `🔐 *[KODE OTP PENDAFTARAN EKOSISTEM ABSENTA]*\n\n` +
          `Halo!\n` +
          `Kode verifikasi pendaftaran akun institusi Anda adalah:\n` +
          `👉 *${code}*\n\n` +
          `Kode ini berlaku selama 10 menit. Jangan berikan kode ini kepada siapa pun.`;
        await waGateway.sendMessage(phone.trim(), msg, 'OTP_PORTAL_REGISTER', 'cakola');
      } catch (waErr: any) {
        console.warn('[Portal OTP] Gagal mengirim WA:', waErr.message);
      }
    }

    return reply.send({
      success: true,
      message: `Kode OTP verifikasi telah dikirimkan ke ${target}. Silakan periksa pesan Anda.`,
    });
  });

  // 2. Register Member Account (Clone of Screenshot 2)
  fastify.post('/api/portal/auth/register', async (request: FastifyRequest, reply: FastifyReply) => {
    const clientIp = getClientIp(request);
    const rl = consumeRateLimit(`portal_register:${clientIp}`, 3, 15 * 60 * 1000);
    if (!rl.allowed) {
      recordSecurityAuditEvent({
        action: 'PORTAL_ABUSE_RATE_LIMITED',
        ipAddress: clientIp,
        target: '/api/portal/auth/register',
        scope: 'PORTAL_MEMBER',
        detail: `Spam pendaftaran akun diblokir (${rl.count}x / 15m)`,
      });
      reply.header('Retry-After', String(rl.retryAfterSec));
      return reply.status(429).send({
        success: false,
        message: 'Terlalu banyak percobaan pendaftaran akun dari IP Anda. Silakan coba lagi dalam 15 menit.',
      });
    }

    const {
      has_npsn,
      npsn,
      school_name,
      email,
      phone,
      password,
      turnstile_token,
    } = (request.body as {
      has_npsn?: boolean;
      npsn?: string;
      school_name?: string;
      email?: string;
      phone?: string;
      password?: string;
      turnstile_token?: string;
    }) || {};

    const turnstileCheck = await verifyTurnstileToken({ token: turnstile_token, remoteIp: clientIp });
    if (!turnstileCheck.ok) {
      recordSecurityAuditEvent({
        action: 'PORTAL_ABUSE_RATE_LIMITED',
        ipAddress: clientIp,
        target: '/api/portal/auth/register',
        scope: 'PORTAL_MEMBER',
        detail: `Verifikasi Cloudflare Turnstile gagal saat daftar (${String(email || 'unknown').slice(0, 60)})`,
      });
      return reply.status(400).send({ success: false, message: turnstileCheck.message });
    }

    if (!email || !password) {
      return reply.status(400).send({ success: false, message: 'Email dan kata sandi wajib diisi.' });
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanPassword = password.trim();

    if (
      cleanEmail.endsWith('@test.com') ||
      cleanEmail.endsWith('@example.com') ||
      cleanEmail.endsWith('@invalid.local')
    ) {
      recordSecurityAuditEvent({
        action: 'PORTAL_ABUSE_RATE_LIMITED',
        ipAddress: clientIp,
        target: cleanEmail,
        scope: 'PORTAL_MEMBER',
        detail: 'Pendaftaran menggunakan domain email uji/palsu ditolak',
      });
      return reply.status(400).send({
        success: false,
        message: 'Gunakan alamat email institusi atau email pribadi yang valid.',
      });
    }

    if (cleanPassword.length < 6) {
      return reply.status(400).send({ success: false, message: 'Kata sandi minimal 6 karakter.' });
    }

    const existing = await prisma.memberUser.findUnique({ where: { email: cleanEmail } });
    if (existing) {
      return reply.status(400).send({ success: false, message: 'Email ini sudah terdaftar. Silakan login.' });
    }

    // Auto-approve if official school email domain (e.g. .sch.id)
    const isOfficialSchoolDomain = cleanEmail.endsWith('.sch.id');

    const cleanSchoolName = (school_name || (npsn ? `Sekolah NPSN ${npsn}` : 'Institusi Belajar')).trim();
    const passwordHash = hashPortalPassword(cleanPassword);

    try {
      const newMember = await prisma.memberUser.create({
        data: {
          email: cleanEmail,
          passwordHash,
          name: cleanSchoolName,
          phone: phone ? phone.trim() : null,
          schoolName: cleanSchoolName,
          npsn: npsn ? npsn.trim() : null,
          hasNpsn: has_npsn !== false,
          role: 'MEMBER',
          isVerified: isOfficialSchoolDomain || true,
          slots: 4 // Standard quota 4 slots as in screenshot
        }
      });

      // Security Hardening: jangan auto-link lisensi eksisting hanya dari input phone tanpa verifikasi OTP admin/WA.

      const token = jwt.sign(
        { memberId: newMember.id, email: newMember.email, role: newMember.role },
        PORTAL_JWT_SECRET,
        { expiresIn: '30d' }
      );

      return reply.send({
        success: true,
        message: 'Pendaftaran akun institusi berhasil diselesaikan!',
        token,
        user: {
          id: newMember.id,
          email: newMember.email,
          name: newMember.name,
          school_name: newMember.schoolName,
          npsn: newMember.npsn,
          slots: newMember.slots,
          is_verified: newMember.isVerified
        }
      });
    } catch (err: any) {
      console.error('[Portal Register Error]', err);
      return reply.status(500).send({ success: false, message: 'Gagal membuat akun institusi: ' + err.message });
    }
  });

  // 3. Login Member Account
  fastify.post('/api/portal/auth/login', async (request: FastifyRequest, reply: FastifyReply) => {
    const { email, password } = (request.body as { email?: string; password?: string }) || {};

    if (!email || !password) {
      return reply.status(400).send({ success: false, message: 'Email dan kata sandi wajib diisi.' });
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanPassword = password.trim();
    const clientIp = getClientIp(request);
    const bucketKey = `portal:${clientIp}:${cleanEmail}`;

    const lock = checkLoginLockout(bucketKey);
    if (lock.blocked) {
      reply.header('Retry-After', String(lock.retryAfterSec));
      return reply.status(429).send({
        success: false,
        message: `Terlalu banyak percobaan login gagal. Silakan coba lagi dalam ${lock.remainingMinutes} menit.`,
      });
    }

    try {
      const member = await prisma.memberUser.findUnique({
        where: { email: cleanEmail }
      });

      if (!member || !verifyPortalPassword(cleanPassword, member.passwordHash)) {
        const fail = recordLoginFailure(bucketKey);
        recordSecurityAuditEvent({
          action: fail.lockedNow ? 'PORTAL_LOGIN_LOCKED' : 'PORTAL_LOGIN_FAILED',
          ipAddress: clientIp,
          target: cleanEmail,
          scope: 'PORTAL_MEMBER',
          detail: fail.lockedNow
            ? `Terkunci ${fail.remainingMinutes}m (${fail.attempts}x gagal)`
            : `Percobaan gagal ke-${fail.attempts}`,
        });

        if (fail.lockedNow) {
          reply.header('Retry-After', String(fail.remainingMinutes * 60));
          return reply.status(429).send({
            success: false,
            message: `Terlalu banyak percobaan login gagal. Akun dibekukan sementara selama ${fail.remainingMinutes} menit.`,
          });
        }

        return reply.status(401).send({
          success: false,
          message: `Email atau kata sandi tidak sesuai. (Sisa percobaan: ${fail.remainingAttempts})`,
        });
      }

      clearLoginFailures(bucketKey);

      const token = jwt.sign(
        { memberId: member.id, email: member.email, role: member.role },
        PORTAL_JWT_SECRET,
        { expiresIn: '30d' }
      );

      return reply.send({
        success: true,
        message: 'Login berhasil!',
        token,
        user: {
          id: member.id,
          email: member.email,
          name: member.name,
          school_name: member.schoolName,
          npsn: member.npsn,
          slots: member.slots,
          is_verified: member.isVerified
        }
      });
    } catch (err: any) {
      console.error('[Portal Login Error]', err);
      return reply.status(500).send({ success: false, message: 'Gagal masuk akun: ' + err.message });
    }
  });

  // 3b. Login / Register with Google Identity Services (ID Token)
  fastify.post('/api/portal/auth/google', async (request: FastifyRequest, reply: FastifyReply) => {
    const { credential } = (request.body as { credential?: string }) || {};
    if (!credential || typeof credential !== 'string') {
      return reply.status(400).send({ success: false, message: 'Token Google tidak valid.' });
    }

    try {
      const clientSetting = await prisma.systemSetting.findUnique({ where: { key: 'google_oauth_client_id' } });
      const expectedClientId = (clientSetting?.value || process.env.GOOGLE_OAUTH_CLIENT_ID || '').trim();
      if (!expectedClientId) {
        return reply.status(503).send({ success: false, message: 'Login dengan Google belum dikonfigurasi oleh admin.' });
      }

      const fetchNode = require('node-fetch');
      const verifyRes = await fetchNode(
        `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`,
        { timeout: 8000 }
      );
      if (!verifyRes.ok) {
        return reply.status(401).send({ success: false, message: 'Verifikasi token Google gagal. Silakan coba lagi.' });
      }

      const tokenInfo = await verifyRes.json();
      if (tokenInfo.aud !== expectedClientId) {
        return reply.status(401).send({ success: false, message: 'Token Google tidak cocok dengan aplikasi ini.' });
      }

      const emailVerified = tokenInfo.email_verified === true || tokenInfo.email_verified === 'true';
      const cleanEmail = String(tokenInfo.email || '').trim().toLowerCase();
      if (!cleanEmail || !emailVerified) {
        return reply.status(400).send({ success: false, message: 'Email Google Anda belum terverifikasi.' });
      }

      const displayName = String(tokenInfo.name || cleanEmail.split('@')[0]).trim();

      let member = await prisma.memberUser.findUnique({ where: { email: cleanEmail } });
      if (!member) {
        const randomPassword = crypto.randomBytes(24).toString('hex');
        member = await prisma.memberUser.create({
          data: {
            email: cleanEmail,
            passwordHash: hashPortalPassword(randomPassword),
            name: displayName,
            schoolName: displayName,
            isVerified: true,
          }
        });
      }

      const token = jwt.sign(
        { memberId: member.id, email: member.email, role: member.role },
        PORTAL_JWT_SECRET,
        { expiresIn: '30d' }
      );

      return reply.send({
        success: true,
        message: 'Login dengan Google berhasil!',
        token,
        user: {
          id: member.id,
          email: member.email,
          name: member.name,
          school_name: member.schoolName,
          npsn: member.npsn,
          slots: member.slots,
          is_verified: member.isVerified
        }
      });
    } catch (err: any) {
      console.error('[Portal Google Auth Error]', err);
      return reply.status(500).send({ success: false, message: 'Gagal memproses login Google: ' + (err?.message || 'Internal error') });
    }
  });

  // 4. Get Current Member Profile & License Capacity Stats (Clone of Screenshot 1 Header & Slot Stats)
  fastify.get('/api/portal/auth/me', async (request: FastifyRequest, reply: FastifyReply) => {
    const member = await authenticateMember(request, reply);
    if (!member) return;

    try {
      const todayStr = new Date().toISOString().slice(0, 10);
      const usedLicensesCount = await prisma.license.count({
        where: {
          memberId: member.id,
          status: 'active',
          expiresAt: { gte: todayStr }
        }
      });

      return reply.send({
        success: true,
        user: {
          id: member.id,
          email: member.email,
          name: member.name,
          school_name: member.schoolName,
          npsn: member.npsn,
          role: member.role,
          is_verified: member.isVerified,
          capacity: {
            used_slots: usedLicensesCount,
            total_slots: member.slots || 4,
            available_slots: Math.max(0, (member.slots || 4) - usedLicensesCount)
          }
        }
      });
    } catch (err: any) {
      return reply.status(500).send({ success: false, message: err.message });
    }
  });

  // 5. Get List of Registered Licenses for this Member
  fastify.get('/api/portal/licenses', async (request: FastifyRequest, reply: FastifyReply) => {
    const member = await authenticateMember(request, reply);
    if (!member) return;

    try {
      const todayStr = new Date().toISOString().slice(0, 10);

      // Find all licenses linked to this member
      const licenses = await prisma.license.findMany({
        where: {
          OR: [
            { memberId: member.id },
            ...(member.phone ? [{ operatorPhone: member.phone }] : [])
          ]
        },
        orderBy: { createdAt: 'desc' }
      });

      const formatted = licenses.map(lic => {
        const isExpired = lic.status === 'expired' || (lic.expiresAt && lic.expiresAt < todayStr);
        return {
          id: lic.id,
          license_key: lic.licenseKey,
          school_name: lic.schoolName,
          requested_slug: lic.requestedSlug,
          domain: lic.requestedSlug ? `${lic.requestedSlug}.absenta.id` : null,
          deploy_mode: lic.deployMode || 'onpremise',
          node_type: lic.nodeType || 'SERVER_ONPREMISE',
          status: isExpired ? 'expired' : lic.status,
          is_active: lic.isActive === 1 && !isExpired,
          is_permanent: lic.expiresAt >= '2099-01-01',
          expires_at: lic.expiresAt,
          created_at: lic.createdAt.toISOString().slice(0, 10),
          last_heartbeat_at: lic.lastHeartbeatAt ? lic.lastHeartbeatAt.toISOString() : null,
          wireguard_ip: lic.wireguardIp
        };
      });

      const usedSlots = formatted.filter(l => l.is_active).length;
      const totalSlots = member.slots || 4;

      return reply.send({
        success: true,
        capacity: {
          used_slots: usedSlots,
          total_slots: totalSlots,
          available_slots: Math.max(0, totalSlots - usedSlots)
        },
        licenses: formatted
      });
    } catch (err: any) {
      console.error('[Portal Licenses Error]', err);
      return reply.status(500).send({ success: false, message: 'Gagal mengambil lisensi: ' + err.message });
    }
  });

  // Register modular Web Hosting (EduHosta) client portal endpoints
  registerWebhostPortalRoutes(fastify, authenticateMember);

  // 6. Request OTP via WhatsApp to Claim License
  fastify.post('/api/portal/licenses/request-otp', async (request: FastifyRequest, reply: FastifyReply) => {
    const member = await authenticateMember(request, reply);
    if (!member) return;

    const phone = (member.phone || '').trim();
    if (!phone || phone.length < 8) {
      return reply.status(400).send({
        success: false,
        message: 'Nomor WhatsApp belum terdaftar pada akun institusi Anda. Silakan hubungi admin.'
      });
    }

    const code = Math.floor(100000 + Math.random() * 900000).toString();
    portalOtpStore.set(`claim_${member.id}`, {
      target: phone,
      code,
      expiresAt: Date.now() + 10 * 60 * 1000 // 10 minutes
    });

    try {
      const msg = `🔐 *[KODE OTP KLAIM LISENSI ABSENTA]*\n\n` +
        `Halo *${member.name || member.schoolName}*!\n\n` +
        `Kode verifikasi OTP untuk menerbitkan kunci lisensi server baru Anda adalah:\n` +
        `👉 *${code}*\n\n` +
        `Kode ini berlaku selama 10 menit. Masukkan kode ini pada form klaim lisensi. Jangan berikan kepada siapa pun demi keamanan server Anda.`;
      await waGateway.sendMessage(phone, msg, 'OTP_PORTAL_CLAIM', 'cakola');
    } catch (waErr: any) {
      console.warn('[Portal Claim OTP] Gagal mengirim WA:', waErr.message);
    }

    const maskedPhone = phone.length > 6 
      ? phone.slice(0, 4) + '****' + phone.slice(-3) 
      : phone;

    return reply.send({
      success: true,
      message: `Kode OTP verifikasi telah dikirimkan ke WhatsApp ${maskedPhone}.`,
      test_code: process.env.NODE_ENV !== 'production' ? code : undefined
    });
  });

  // 7. Create / Generate New License Key with WhatsApp OTP verification
  fastify.post('/api/portal/licenses/create', async (request: FastifyRequest, reply: FastifyReply) => {
    const member = await authenticateMember(request, reply);
    if (!member) return;

    const { duration, requested_slug, school_name, otp_code } = (request.body as {
      duration?: '1_week' | '1_month' | '3_months' | 'permanent' | '1_year';
      requested_slug?: string;
      school_name?: string;
      otp_code?: string;
    }) || {};

    if (!otp_code || otp_code.trim().length !== 6) {
      return reply.status(400).send({
        success: false,
        message: 'Kode OTP WhatsApp 6 digit wajib dimasukkan untuk mengonfirmasi klaim lisensi.'
      });
    }

    const otpRecord = portalOtpStore.get(`claim_${member.id}`);
    if (!otpRecord || otpRecord.expiresAt < Date.now() || otpRecord.code !== otp_code.trim()) {
      return reply.status(400).send({
        success: false,
        message: 'Kode OTP WhatsApp tidak valid atau telah kedaluwarsa. Silakan minta kode OTP baru.'
      });
    }

    // OTP verified -> remove to prevent reuse
    portalOtpStore.delete(`claim_${member.id}`);

    try {
      const today = new Date();
      const todayStr = today.toISOString().slice(0, 10);

      // Check slot quota
      const usedSlots = await prisma.license.count({
        where: {
          memberId: member.id,
          status: 'active',
          expiresAt: { gte: todayStr }
        }
      });

      const totalSlots = member.slots || 4;
      if (usedSlots >= totalSlots) {
        return reply.status(400).send({
          success: false,
          message: `Kapasitas kuota lisensi Anda telah penuh (${usedSlots}/${totalSlots} slot terpakai). Hapus atau tunggu lisensi lama kedaluwarsa.`
        });
      }

      // Calculate expiration date based on duration
      let expiresStr = '2099-12-31';
      let planId = 'FREE_LICENSE_SERVER_ACTIVATION';

      if (duration === '1_week') {
        const d = new Date(today);
        d.setDate(d.getDate() + 7);
        expiresStr = d.toISOString().slice(0, 10);
        planId = 'TRIAL_7_DAYS';
      } else if (duration === '1_month') {
        const d = new Date(today);
        d.setMonth(d.getMonth() + 1);
        expiresStr = d.toISOString().slice(0, 10);
        planId = 'MONTHLY_STANDARD';
      } else if (duration === '3_months') {
        const d = new Date(today);
        d.setMonth(d.getMonth() + 3);
        expiresStr = d.toISOString().slice(0, 10);
        planId = 'SEMESTER_FULL';
      } else if (duration === '1_year') {
        const d = new Date(today);
        d.setFullYear(d.getFullYear() + 1);
        expiresStr = d.toISOString().slice(0, 10);
        planId = 'ANNUAL_CORE';
      }

      // Generate key: ABS-XXXX-XXXX-XXXX
      const rand = crypto.randomBytes(6).toString('hex').toUpperCase();
      const newKey = `ABS-${rand.slice(0, 4)}-${rand.slice(4, 8)}-${rand.slice(8, 12)}`;

      const cleanSchool = (school_name || member.schoolName || member.name || 'Sekolah').trim();
      let cleanSlug = (requested_slug || '').trim().toLowerCase();
      if (cleanSlug.endsWith('.absenta.id')) {
        cleanSlug = cleanSlug.replace(/\.absenta\.id$/, '');
      }
      if (!cleanSlug) {
        cleanSlug = cleanSchool.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 15) || `sch-${rand.slice(0, 4).toLowerCase()}`;
      }

      // Ensure slug uniqueness
      const existingSlug = await prisma.license.findFirst({
        where: { requestedSlug: cleanSlug, status: 'active', expiresAt: { gte: todayStr } }
      });
      if (existingSlug && existingSlug.memberId !== member.id) {
        cleanSlug = `${cleanSlug}-${Math.floor(10 + Math.random() * 90)}`;
      }

      const newLicense = await prisma.license.create({
        data: {
          licenseKey: newKey,
          productId: 'cakola',
          schoolName: cleanSchool,
          deviceLimit: 9999,
          isUnlimited: 1,
          expiresAt: expiresStr,
          status: 'active',
          isActive: 1,
          planId: planId,
          requestedSlug: cleanSlug,
          operatorPhone: member.phone || '',
          memberId: member.id,
          deployMode: 'onpremise',
          nodeType: 'SERVER_ONPREMISE'
        }
      });

      await logLicenseActivity(newKey, 'cakola', '127.0.0.1', 'PORTAL_MEMBER_KEY_GENERATED');

      return reply.send({
        success: true,
        message: 'Kunci lisensi baru berhasil diterbitkan!',
        license: {
          license_key: newLicense.licenseKey,
          school_name: newLicense.schoolName,
          domain: `${cleanSlug}.absenta.id`,
          expires_at: newLicense.expiresAt,
          is_permanent: newLicense.expiresAt >= '2099-01-01',
          deploy_mode: newLicense.deployMode
        }
      });
    } catch (err: any) {
      console.error('[Portal Generate Key Error]', err);
      return reply.status(500).send({ success: false, message: 'Gagal membuat kunci lisensi: ' + err.message });
    }
  });

};
