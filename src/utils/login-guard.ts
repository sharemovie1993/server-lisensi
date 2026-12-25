import crypto from 'crypto';
import { FastifyRequest } from 'fastify';
import { prisma } from '../routes/license/helpers';
import { getSetting } from '../config/settings.service';
import { waGateway } from '../services/whatsapp.service';

export const MAX_FAILED_ATTEMPTS = 5;
export const LOCKOUT_MS = 15 * 60 * 1000; // 15 menit
export const ATTEMPT_WINDOW_MS = 15 * 60 * 1000; // 15 menit rolling window
const MAX_TRACKED_KEYS = 10000;
const MAX_AUDIT_EVENTS = 200;
const SECURITY_AUDIT_SETTING_KEY = 'security_auth_audit_logs';
const WA_ALERT_COOLDOWN_MS = 10 * 60 * 1000; // 10 menit cooldown per (action:ip) agar tidak spam

export type SecurityAuditAction =
  | 'ADMIN_LOGIN_FAILED_PIN'
  | 'ADMIN_LOGIN_FAILED_2FA'
  | 'ADMIN_LOGIN_LOCKED'
  | 'ADMIN_LOGIN_SUCCESS'
  | 'PORTAL_LOGIN_FAILED'
  | 'PORTAL_LOGIN_LOCKED'
  | 'PORTAL_ABUSE_RATE_LIMITED'
  | 'TENANT_LOGIN_LOCKED'
  | 'TENANT_PASSWORD_SPRAY_BLOCKED'
  | 'UFW_IP_BLOCKED'
  | 'UFW_IP_UNBLOCKED';

interface LoginAttemptRecord {
  count: number;
  firstFailedAt: number;
  lockedUntil: number | null;
}

export interface SecurityAuditLogEntry {
  id: string;
  action: SecurityAuditAction;
  productId: string;
  licenseKey: string;
  ipAddress: string;
  createdAt: string;
  license: {
    schoolName: string;
    requestedSlug: string | null;
    activeOs: string | null;
    activeHostname: string | null;
  };
}

const attemptsMap = new Map<string, LoginAttemptRecord>();

// Pembersihan berkala agar memori tidak membengkak (.unref() agar tidak menahan shutdown)
const cleanupTimer = setInterval(() => {
  const now = Date.now();
  for (const [key, rec] of attemptsMap.entries()) {
    const lockExpired = !rec.lockedUntil || rec.lockedUntil <= now;
    const windowExpired = now - rec.firstFailedAt > ATTEMPT_WINDOW_MS;
    if (lockExpired && windowExpired) {
      attemptsMap.delete(key);
    }
  }
}, 5 * 60 * 1000);
cleanupTimer.unref();

/**
 * Ekstrak IP asli pengunjung dengan prioritas Cloudflare (CF-Connecting-IP),
 * diikuti X-Forwarded-For, X-Real-IP, lalu request.ip.
 */
export function getClientIp(request: FastifyRequest): string {
  const cfIp = request.headers['cf-connecting-ip'];
  if (typeof cfIp === 'string' && cfIp.trim()) {
    return cfIp.trim();
  }
  if (Array.isArray(cfIp) && cfIp[0]?.trim()) {
    return cfIp[0].trim();
  }

  const xff = request.headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) {
    const first = xff.split(',')[0]?.trim();
    if (first) return first;
  }
  if (Array.isArray(xff) && xff[0]?.trim()) {
    const first = xff[0].split(',')[0]?.trim();
    if (first) return first;
  }

  const realIp = request.headers['x-real-ip'];
  if (typeof realIp === 'string' && realIp.trim()) {
    return realIp.trim();
  }

  return request.ip || 'unknown';
}

export function checkLoginLockout(bucketKey: string): {
  blocked: boolean;
  retryAfterSec: number;
  remainingMinutes: number;
  attempts: number;
} {
  const rec = attemptsMap.get(bucketKey);
  if (!rec) {
    return { blocked: false, retryAfterSec: 0, remainingMinutes: 0, attempts: 0 };
  }

  const now = Date.now();

  if (rec.lockedUntil && rec.lockedUntil > now) {
    const retryAfterSec = Math.ceil((rec.lockedUntil - now) / 1000);
    const remainingMinutes = Math.max(1, Math.ceil(retryAfterSec / 60));
    return {
      blocked: true,
      retryAfterSec,
      remainingMinutes,
      attempts: rec.count,
    };
  }

  // Jika masa lockout sudah lewat atau jendela waktu habis, reset record
  if ((rec.lockedUntil && rec.lockedUntil <= now) || now - rec.firstFailedAt > ATTEMPT_WINDOW_MS) {
    attemptsMap.delete(bucketKey);
    return { blocked: false, retryAfterSec: 0, remainingMinutes: 0, attempts: 0 };
  }

  return { blocked: false, retryAfterSec: 0, remainingMinutes: 0, attempts: rec.count };
}

export function recordLoginFailure(bucketKey: string): {
  lockedNow: boolean;
  attempts: number;
  remainingAttempts: number;
  remainingMinutes: number;
} {
  const now = Date.now();
  let rec = attemptsMap.get(bucketKey);

  if (!rec || now - rec.firstFailedAt > ATTEMPT_WINDOW_MS || (rec.lockedUntil && rec.lockedUntil <= now)) {
    // Lindungi batas maksimum Map saat serangan terdistribusi
    if (attemptsMap.size >= MAX_TRACKED_KEYS) {
      const oldestKey = attemptsMap.keys().next().value;
      if (oldestKey) attemptsMap.delete(oldestKey);
    }
    rec = { count: 0, firstFailedAt: now, lockedUntil: null };
  }

  rec.count += 1;
  let lockedNow = false;

  if (rec.count >= MAX_FAILED_ATTEMPTS) {
    rec.lockedUntil = now + LOCKOUT_MS;
    lockedNow = true;
  }

  attemptsMap.set(bucketKey, rec);

  return {
    lockedNow,
    attempts: rec.count,
    remainingAttempts: Math.max(0, MAX_FAILED_ATTEMPTS - rec.count),
    remainingMinutes: Math.ceil(LOCKOUT_MS / 60000),
  };
}

export function clearLoginFailures(bucketKey: string): void {
  attemptsMap.delete(bucketKey);
}

// ── Generic Sliding-Window Rate Limiter (OTP, Register, Checkout Anti-Spam) ──
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();

const rlCleanupTimer = setInterval(() => {
  const now = Date.now();
  for (const [k, v] of rateLimitMap.entries()) {
    if (v.resetAt <= now) rateLimitMap.delete(k);
  }
}, 5 * 60 * 1000);
rlCleanupTimer.unref();

export function consumeRateLimit(
  bucketKey: string,
  maxRequests: number,
  windowMs: number
): { allowed: boolean; remaining: number; retryAfterSec: number; count: number } {
  const now = Date.now();
  let rec = rateLimitMap.get(bucketKey);

  if (!rec || rec.resetAt <= now) {
    if (rateLimitMap.size >= MAX_TRACKED_KEYS) {
      const oldestKey = rateLimitMap.keys().next().value;
      if (oldestKey) rateLimitMap.delete(oldestKey);
    }
    rec = { count: 0, resetAt: now + windowMs };
  }

  rec.count += 1;
  rateLimitMap.set(bucketKey, rec);

  const retryAfterSec = Math.max(1, Math.ceil((rec.resetAt - now) / 1000));
  if (rec.count > maxRequests) {
    return { allowed: false, remaining: 0, retryAfterSec, count: rec.count };
  }

  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - rec.count),
    retryAfterSec,
    count: rec.count,
  };
}

export interface ActiveLoginLockout {
  bucketKey: string;
  scope: 'ADMIN_CONSOLE' | 'PORTAL_MEMBER';
  ipAddress: string;
  target: string;
  attempts: number;
  remainingMinutes: number;
  retryAfterSec: number;
}

export function getActiveLoginLockouts(): ActiveLoginLockout[] {
  const now = Date.now();
  const active: ActiveLoginLockout[] = [];

  for (const [bucketKey, rec] of attemptsMap.entries()) {
    if (rec.lockedUntil && rec.lockedUntil > now) {
      const retryAfterSec = Math.ceil((rec.lockedUntil - now) / 1000);
      const remainingMinutes = Math.max(1, Math.ceil(retryAfterSec / 60));
      const isAdmin = bucketKey.startsWith('admin:');
      let ipAddress = 'unknown';
      let target = bucketKey;

      if (isAdmin) {
        ipAddress = bucketKey.slice('admin:'.length) || 'unknown';
        target = 'Admin Console';
      } else if (bucketKey.startsWith('portal:')) {
        const rest = bucketKey.slice('portal:'.length);
        const lastColon = rest.lastIndexOf(':');
        if (lastColon > 0) {
          ipAddress = rest.slice(0, lastColon);
          target = rest.slice(lastColon + 1);
        }
      }

      active.push({
        bucketKey,
        scope: isAdmin ? 'ADMIN_CONSOLE' : 'PORTAL_MEMBER',
        ipAddress,
        target,
        attempts: rec.count,
        remainingMinutes,
        retryAfterSec,
      });
    }
  }

  return active.sort((a, b) => b.retryAfterSec - a.retryAfterSec);
}

// ── Security Audit Log Store (Persisted via SystemSetting + Memory Cache) ─────
let auditCache: SecurityAuditLogEntry[] | null = null;
let persistChain: Promise<void> = Promise.resolve();

async function ensureAuditCacheLoaded(): Promise<SecurityAuditLogEntry[]> {
  if (auditCache !== null) return auditCache;
  try {
    const row = await prisma.systemSetting.findUnique({
      where: { key: SECURITY_AUDIT_SETTING_KEY },
    });
    if (row?.value) {
      const parsed = JSON.parse(row.value);
      if (Array.isArray(parsed)) {
        auditCache = parsed.slice(0, MAX_AUDIT_EVENTS);
        return auditCache;
      }
    }
  } catch (err: any) {
    console.warn('[SECURITY AUDIT] Gagal memuat riwayat log keamanan:', err?.message || err);
  }
  auditCache = [];
  return auditCache;
}

const WA_ALERT_ACTIONS = new Set<SecurityAuditAction>([
  'ADMIN_LOGIN_LOCKED',
  'ADMIN_LOGIN_SUCCESS',
  'PORTAL_LOGIN_LOCKED',
  'PORTAL_ABUSE_RATE_LIMITED',
  'TENANT_LOGIN_LOCKED',
  'TENANT_PASSWORD_SPRAY_BLOCKED',
]);

const waAlertCooldownMap = new Map<string, number>();

function getWaAlertTitle(action: SecurityAuditAction): string {
  switch (action) {
    case 'ADMIN_LOGIN_LOCKED':
      return '🚨 *ALERT KEAMANAN: Brute-Force Admin Console Diblokir*';
    case 'ADMIN_LOGIN_SUCCESS':
      return '🔐 *INFO KEAMANAN: Login Admin Console dari IP Baru*';
    case 'PORTAL_LOGIN_LOCKED':
      return '⚠️ *ALERT KEAMANAN: Brute-Force Portal Klien Diblokir*';
    case 'PORTAL_ABUSE_RATE_LIMITED':
      return '🛡️ *ALERT KEAMANAN: Spam / Abuse Portal Klien Ditahan*';
    case 'TENANT_LOGIN_LOCKED':
      return '⚠️ *ALERT KEAMANAN: Brute-Force Login Sekolah (15m)*';
    case 'TENANT_PASSWORD_SPRAY_BLOCKED':
      return '🚨 *ALERT KEAMANAN: Bot Password Spraying Sekolah Auto-Blocked (24j)*';
    default:
      return `🛡️ *ALERT KEAMANAN: ${action}*`;
  }
}

function triggerSecurityWaAlertIfCritical(params: {
  action: SecurityAuditAction;
  ipAddress: string;
  target: string;
  scope: string;
  schoolName?: string;
  detail?: string;
}): void {
  if (!WA_ALERT_ACTIONS.has(params.action)) return;

  const cooldownKey = `${params.action}:${params.ipAddress}`;
  const now = Date.now();
  const lastSent = waAlertCooldownMap.get(cooldownKey) || 0;
  if (now - lastSent < WA_ALERT_COOLDOWN_MS) return;
  waAlertCooldownMap.set(cooldownKey, now);

  // Bersihkan entri cooldown yang sudah kedaluwarsa agar map tetap kecil
  if (waAlertCooldownMap.size > 500) {
    for (const [k, ts] of waAlertCooldownMap.entries()) {
      if (now - ts >= WA_ALERT_COOLDOWN_MS) waAlertCooldownMap.delete(k);
    }
  }

  (async () => {
    try {
      const enabledRaw = await getSetting('security_wa_alert_enabled', 'true');
      if (enabledRaw === 'false' || enabledRaw === '0') return;

      const ownerPhone = (await getSetting('OWNER_WA_NUMBER', '')).trim();
      if (!ownerPhone) return;

      const waktu = new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' });
      const lines = [
        getWaAlertTitle(params.action),
        '',
        `• *Waktu:* ${waktu} WIB`,
        `• *Cakupan:* ${params.scope}`,
        `• *Target:* ${params.schoolName || params.target}`,
        `• *IP Penyerang/Asal:* \`${params.ipAddress}\``,
      ];
      if (params.detail) {
        lines.push(`• *Detail:* ${params.detail}`);
      }
      lines.push('', '_Pantau & blokir IP 1-klik di Security Center: https://api.absenta.id/admin_');

      await waGateway.sendMessage(ownerPhone, lines.join('\n'), 'SECURITY_ALERT', 'system');
    } catch (err: any) {
      console.warn('[SECURITY WA ALERT] Gagal kirim notifikasi WA:', err?.message || err);
    }
  })();
}

export function recordSecurityAuditEvent(params: {
  action: SecurityAuditAction;
  ipAddress: string;
  target: string;
  scope: 'ADMIN_CONSOLE' | 'PORTAL_MEMBER' | 'TENANT_ABSENTA';
  schoolName?: string;
  detail?: string;
}): void {
  const entry: SecurityAuditLogEntry = {
    id: `sec_${crypto.randomUUID()}`,
    action: params.action,
    productId: params.scope,
    licenseKey: params.target,
    ipAddress: params.ipAddress,
    createdAt: new Date().toISOString(),
    license: {
      schoolName:
        params.schoolName ||
        (params.scope === 'ADMIN_CONSOLE'
          ? 'Admin Console (Server Lisensi)'
          : params.scope === 'TENANT_ABSENTA'
          ? `Sekolah Tenant (${params.target})`
          : `Portal Klien (${params.target})`),
      requestedSlug: params.detail || null,
      activeOs: null,
      activeHostname: null,
    },
  };

  console.warn(
    `[SECURITY] ${params.action} | ip=${params.ipAddress} | scope=${params.scope} | target=${params.target}${params.detail ? ` | ${params.detail}` : ''}`
  );

  triggerSecurityWaAlertIfCritical({
    action: params.action,
    ipAddress: params.ipAddress,
    target: params.target,
    scope: params.scope,
    schoolName: entry.license.schoolName,
    detail: params.detail,
  });

  persistChain = persistChain
    .then(async () => {
      const list = await ensureAuditCacheLoaded();
      list.unshift(entry);
      if (list.length > MAX_AUDIT_EVENTS) {
        list.length = MAX_AUDIT_EVENTS;
      }
      await prisma.systemSetting.upsert({
        where: { key: SECURITY_AUDIT_SETTING_KEY },
        create: {
          key: SECURITY_AUDIT_SETTING_KEY,
          value: JSON.stringify(list),
        },
        update: {
          value: JSON.stringify(list),
        },
      });
    })
    .catch((err: any) => {
      console.error('[SECURITY AUDIT] Gagal menyimpan log keamanan:', err?.message || err);
    });
}

export async function getSecurityAuditEvents(): Promise<SecurityAuditLogEntry[]> {
  const list = await ensureAuditCacheLoaded();
  return [...list];
}
