import crypto from 'crypto';

const PORTAL_PASSWORD_SALT = 'absenta_ecosystem_salt_2026';

export function hashPortalPassword(password: string): string {
  return crypto.pbkdf2Sync(password, PORTAL_PASSWORD_SALT, 1000, 64, 'sha512').toString('hex');
}

export function verifyPortalPassword(password: string, hash: string): boolean {
  return hashPortalPassword(password) === hash;
}
