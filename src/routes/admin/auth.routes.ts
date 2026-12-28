import { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import QRCode from 'qrcode';
import { verifyTOTP, generateBase32Secret, buildOtpAuthUri } from '../../utils/totp';
import { prisma } from '../license/helpers';
import { verifyAdmin } from './middleware';
import {
  getClientIp,
  checkLoginLockout,
  recordLoginFailure,
  clearLoginFailures,
  recordSecurityAuditEvent,
} from '../../utils/login-guard';

const ADMIN_SECRET = process.env.ADMIN_SECRET || '';
const ENV_TOTP_SECRET = process.env.TOTP_SECRET || '';

const KEY_2FA_ENABLED = 'admin_2fa_enabled';
const KEY_2FA_SECRET = 'admin_2fa_secret';
const KEY_2FA_PENDING = 'admin_2fa_pending_secret';
const KEY_2FA_STATIC_PIN = 'admin_2fa_static_pin_hash';

function hashStaticPin(pin: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(pin, salt, 32).toString('hex');
  return `${salt}:${derived}`;
}

function verifyStaticPin(storedHash: string, candidatePin: string): boolean {
  if (!storedHash || !candidatePin || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  try {
    const derived = crypto.scryptSync(candidatePin, salt, 32);
    const keyBuf = Buffer.from(keyHex, 'hex');
    if (derived.length !== keyBuf.length) return false;
    return crypto.timingSafeEqual(derived, keyBuf);
  } catch {
    return false;
  }
}

async function resolveAdmin2FAConfig(): Promise<{
  enabled: boolean;
  secret: string;
  staticPinHash: string;
  hasStaticPin: boolean;
  source: 'database' | 'env' | 'none';
}> {
  let staticPinHash = '';
  try {
    const rows = await prisma.systemSetting.findMany({
      where: { key: { in: [KEY_2FA_ENABLED, KEY_2FA_SECRET, KEY_2FA_STATIC_PIN] } },
    });
    const map = new Map(rows.map((r) => [r.key, r.value]));
    const dbEnabledRaw = map.get(KEY_2FA_ENABLED);
    const dbSecret = (map.get(KEY_2FA_SECRET) || '').trim();
    staticPinHash = (map.get(KEY_2FA_STATIC_PIN) || '').trim();

    if (dbEnabledRaw !== undefined) {
      const enabled = dbEnabledRaw === 'true' && Boolean(dbSecret || ENV_TOTP_SECRET);
      return {
        enabled,
        secret: dbSecret || ENV_TOTP_SECRET,
        staticPinHash,
        hasStaticPin: Boolean(staticPinHash),
        source: dbSecret ? 'database' : ENV_TOTP_SECRET ? 'env' : 'none',
      };
    }
  } catch {}

  const envDisabled = process.env.DISABLE_2FA === 'true';
  return {
    enabled: !envDisabled && Boolean(ENV_TOTP_SECRET),
    secret: ENV_TOTP_SECRET,
    staticPinHash,
    hasStaticPin: Boolean(staticPinHash),
    source: ENV_TOTP_SECRET ? 'env' : 'none',
  };
}

export const registerAuthRoutes = (fastify: FastifyInstance) => {
  // 0. Public login config (tells /admin login screen whether Google Authenticator 2FA & Static Backup PIN are active)
  fastify.get('/api/admin/login/config', async (_request: FastifyRequest, reply: FastifyReply) => {
    const cfg = await resolveAdmin2FAConfig();
    return reply.send({
      success: true,
      twoFactorEnabled: cfg.enabled,
      staticPinEnabled: cfg.hasStaticPin,
    });
  });

  // 1. Admin login with Google Authenticator TOTP verification
  fastify.post('/api/admin/login', async (request: FastifyRequest, reply: FastifyReply) => {
    const clientIp = getClientIp(request);
    const bucketKey = `admin:${clientIp}`;

    const lock = checkLoginLockout(bucketKey);
    if (lock.blocked) {
      reply.header('Retry-After', String(lock.retryAfterSec));
      return reply.status(429).send({
        success: false,
        message: `Terlalu banyak percobaan login Admin gagal. Akses dibekukan sementara, coba lagi dalam ${lock.remainingMinutes} menit.`,
      });
    }

    const { secret, totp_code } = (request.body as { secret?: string; totp_code?: string }) || {};

    if (secret && secret === ADMIN_SECRET) {
      const twoFa = await resolveAdmin2FAConfig();

      const cleanCode = String(totp_code || '').trim();
      if (twoFa.enabled && !cleanCode) {
        return reply.status(401).send({
          success: false,
          requires2fa: true,
          message: twoFa.hasStaticPin
            ? 'Masukkan 6 digit kode Google Authenticator atau PIN Statis cadangan untuk melanjutkan.'
            : 'Masukkan 6 digit kode Google Authenticator untuk melanjutkan.',
        });
      }

      const matchedTotp = !twoFa.enabled || verifyTOTP(twoFa.secret, cleanCode);
      const matchedStaticPin = twoFa.enabled && twoFa.hasStaticPin && verifyStaticPin(twoFa.staticPinHash, cleanCode);
      const isTotpValid = matchedTotp || matchedStaticPin;

      if (isTotpValid) {
        clearLoginFailures(bucketKey);

        // Deteksi login Admin dari IP baru -> catat ke Security Center + kirim WA alert instan ke Owner
        (async () => {
          try {
            const lastIpRow = await prisma.systemSetting.findUnique({ where: { key: 'admin_last_login_ip' } });
            const prevIp = (lastIpRow?.value || '').trim();
            if (clientIp && clientIp !== 'unknown' && clientIp !== prevIp) {
              await prisma.systemSetting.upsert({
                where: { key: 'admin_last_login_ip' },
                create: { key: 'admin_last_login_ip', value: clientIp },
                update: { value: clientIp },
              });
              recordSecurityAuditEvent({
                action: 'ADMIN_LOGIN_SUCCESS',
                ipAddress: clientIp,
                target: 'ADMIN-SESSION',
                scope: 'ADMIN_CONSOLE',
                detail: prevIp
                  ? `Login Admin berhasil dari IP baru (sebelumnya: ${prevIp})`
                  : 'Login Admin berhasil (IP pertama tercatat)',
              });
            }
          } catch {}
        })();

        const sessionToken = jwt.sign({ role: 'admin' }, ADMIN_SECRET + '_2fa_session', { expiresIn: '7d' });
        return reply.send({ success: true, token: sessionToken });
      } else {
        const fail = recordLoginFailure(bucketKey);
        recordSecurityAuditEvent({
          action: fail.lockedNow ? 'ADMIN_LOGIN_LOCKED' : 'ADMIN_LOGIN_FAILED_2FA',
          ipAddress: clientIp,
          target: 'ADMIN-2FA',
          scope: 'ADMIN_CONSOLE',
          detail: fail.lockedNow
            ? `Terkunci ${fail.remainingMinutes}m (${fail.attempts}x gagal 2FA)`
            : `Gagal 2FA ke-${fail.attempts}`,
        });

        if (fail.lockedNow) {
          reply.header('Retry-After', String(fail.remainingMinutes * 60));
          return reply.status(429).send({
            success: false,
            requires2fa: true,
            message: `Terlalu banyak percobaan kode 2FA salah. Akses dibekukan selama ${fail.remainingMinutes} menit.`,
          });
        }
        return reply.status(401).send({
          success: false,
          requires2fa: true,
          message: twoFa.hasStaticPin
            ? `Kode Authenticator / PIN Statis tidak valid! (Sisa percobaan: ${fail.remainingAttempts})`
            : `Kode Google Authenticator tidak valid! (Sisa percobaan: ${fail.remainingAttempts})`,
        });
      }
    }

    const fail = recordLoginFailure(bucketKey);
    recordSecurityAuditEvent({
      action: fail.lockedNow ? 'ADMIN_LOGIN_LOCKED' : 'ADMIN_LOGIN_FAILED_PIN',
      ipAddress: clientIp,
      target: 'ADMIN-PIN',
      scope: 'ADMIN_CONSOLE',
      detail: fail.lockedNow
        ? `Terkunci ${fail.remainingMinutes}m (${fail.attempts}x gagal PIN)`
        : `Gagal PIN ke-${fail.attempts}`,
    });

    if (fail.lockedNow) {
      reply.header('Retry-After', String(fail.remainingMinutes * 60));
      return reply.status(429).send({
        success: false,
        message: `Terlalu banyak percobaan PIN Admin salah. Akses dibekukan selama ${fail.remainingMinutes} menit.`,
      });
    }

    return reply.status(401).send({
      success: false,
      message: `PIN Admin tidak valid! (Sisa percobaan: ${fail.remainingAttempts})`,
    });
  });

  // 2. GET /api/admin/2fa/status — Check current Admin 2FA status
  fastify.get('/api/admin/2fa/status', async (request: FastifyRequest, reply: FastifyReply) => {
    await verifyAdmin(request, reply);
    if (reply.sent) return;

    const cfg = await resolveAdmin2FAConfig();
    return reply.send({
      success: true,
      data: {
        enabled: cfg.enabled,
        configured: Boolean(cfg.secret),
        staticPinConfigured: cfg.hasStaticPin,
        source: cfg.source,
      },
    });
  });

  // 2b. POST /api/admin/2fa/static-pin — Set or update Admin Static Backup PIN (6-16 digits, salted scrypt hash)
  fastify.post('/api/admin/2fa/static-pin', async (request: FastifyRequest, reply: FastifyReply) => {
    await verifyAdmin(request, reply);
    if (reply.sent) return;

    const { pin } = (request.body as { pin?: string }) || {};
    const cleanPin = String(pin || '').replace(/\s+/g, '').trim();
    if (!/^\d{6,16}$/.test(cleanPin)) {
      return reply.status(400).send({
        success: false,
        message: 'PIN Statis harus berupa angka 6 sampai 16 digit.',
      });
    }

    const hashed = hashStaticPin(cleanPin);
    await prisma.systemSetting.upsert({
      where: { key: KEY_2FA_STATIC_PIN },
      create: { key: KEY_2FA_STATIC_PIN, value: hashed },
      update: { value: hashed },
    });

    return reply.send({
      success: true,
      message: 'PIN Statis cadangan 2FA berhasil disimpan! Kini bisa dipakai saat HP Google Authenticator tidak tersedia.',
    });
  });

  // 2c. DELETE /api/admin/2fa/static-pin — Remove Admin Static Backup PIN
  fastify.delete('/api/admin/2fa/static-pin', async (request: FastifyRequest, reply: FastifyReply) => {
    await verifyAdmin(request, reply);
    if (reply.sent) return;

    await prisma.systemSetting.deleteMany({ where: { key: KEY_2FA_STATIC_PIN } });
    return reply.send({
      success: true,
      message: 'PIN Statis cadangan 2FA berhasil dihapus.',
    });
  });

  // 3. POST /api/admin/2fa/setup — Generate fresh TOTP secret & Google Authenticator QR Code
  fastify.post('/api/admin/2fa/setup', async (request: FastifyRequest, reply: FastifyReply) => {
    await verifyAdmin(request, reply);
    if (reply.sent) return;

    try {
      const secret = generateBase32Secret(20);
      const otpauthUri = buildOtpAuthUri(secret, 'admin@barayateknologi.id', 'Baraya Admin Console');
      const qrDataUrl = await QRCode.toDataURL(otpauthUri, { width: 220, margin: 1 });

      await prisma.systemSetting.upsert({
        where: { key: KEY_2FA_PENDING },
        create: { key: KEY_2FA_PENDING, value: secret },
        update: { value: secret },
      });

      return reply.send({
        success: true,
        data: { secret, qrDataUrl, otpauthUri },
      });
    } catch (err: any) {
      return reply.status(500).send({ success: false, message: 'Gagal membuat QR 2FA: ' + err.message });
    }
  });

  // 4. POST /api/admin/2fa/enable — Verify 6-digit code from Google Authenticator & activate 2FA
  fastify.post('/api/admin/2fa/enable', async (request: FastifyRequest, reply: FastifyReply) => {
    await verifyAdmin(request, reply);
    if (reply.sent) return;

    const { code } = (request.body as { code?: string }) || {};
    const cleanCode = String(code || '').trim();
    if (!/^\d{6}$/.test(cleanCode)) {
      return reply.status(400).send({ success: false, message: 'Masukkan 6 digit kode dari Google Authenticator.' });
    }

    const pendingRow = await prisma.systemSetting.findUnique({ where: { key: KEY_2FA_PENDING } });
    const pendingSecret = (pendingRow?.value || '').trim();
    if (!pendingSecret) {
      return reply.status(400).send({ success: false, message: 'Sesi setup 2FA belum dimulai. Klik tombol Setup QR terlebih dahulu.' });
    }

    if (!verifyTOTP(pendingSecret, cleanCode)) {
      return reply.status(400).send({ success: false, message: 'Kode 6 digit tidak cocok. Pastikan jam di HP sinkron dan coba kode terbaru.' });
    }

    await prisma.$transaction([
      prisma.systemSetting.upsert({
        where: { key: KEY_2FA_SECRET },
        create: { key: KEY_2FA_SECRET, value: pendingSecret },
        update: { value: pendingSecret },
      }),
      prisma.systemSetting.upsert({
        where: { key: KEY_2FA_ENABLED },
        create: { key: KEY_2FA_ENABLED, value: 'true' },
        update: { value: 'true' },
      }),
      prisma.systemSetting.deleteMany({ where: { key: KEY_2FA_PENDING } }),
    ]);

    return reply.send({
      success: true,
      message: 'Google Authenticator (2FA) berhasil diaktifkan! Login Admin berikutnya wajib memasukkan kode 6 digit.',
    });
  });

  // 5. POST /api/admin/2fa/disable — Require valid 6-digit code to disable 2FA
  fastify.post('/api/admin/2fa/disable', async (request: FastifyRequest, reply: FastifyReply) => {
    await verifyAdmin(request, reply);
    if (reply.sent) return;

    const { code } = (request.body as { code?: string }) || {};
    const cfg = await resolveAdmin2FAConfig();
    if (!cfg.enabled) {
      return reply.send({ success: true, message: '2FA sudah dalam keadaan nonaktif.' });
    }

    if (!verifyTOTP(cfg.secret, code || '')) {
      return reply.status(400).send({
        success: false,
        message: 'Kode 6 digit Google Authenticator tidak valid. Konfirmasi kode diperlukan untuk menonaktifkan 2FA.',
      });
    }

    await prisma.systemSetting.upsert({
      where: { key: KEY_2FA_ENABLED },
      create: { key: KEY_2FA_ENABLED, value: 'false' },
      update: { value: 'false' },
    });

    return reply.send({ success: true, message: 'Google Authenticator (2FA) berhasil dinonaktifkan.' });
  });
};
