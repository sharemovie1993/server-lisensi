import { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import jwt from 'jsonwebtoken';
import { verifyTOTP } from '../../utils/totp';
import {
  getClientIp,
  checkLoginLockout,
  recordLoginFailure,
  clearLoginFailures,
  recordSecurityAuditEvent,
} from '../../utils/login-guard';

const ADMIN_SECRET = process.env.ADMIN_SECRET || '';
const TOTP_SECRET = process.env.TOTP_SECRET || '';

export const registerAuthRoutes = (fastify: FastifyInstance) => {
  // 1. Admin login with TOTP verification (supports bypass via DISABLE_2FA=true)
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
      const disable2fa = process.env.DISABLE_2FA === 'true';
      const isTotpValid = disable2fa || verifyTOTP(TOTP_SECRET, totp_code || '');

      if (isTotpValid) {
        clearLoginFailures(bucketKey);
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
            message: `Terlalu banyak percobaan kode 2FA salah. Akses dibekukan selama ${fail.remainingMinutes} menit.`,
          });
        }
        return reply.status(401).send({
          success: false,
          message: `Kode 2FA tidak valid! (Sisa percobaan: ${fail.remainingAttempts})`,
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
};
