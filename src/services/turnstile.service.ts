import { getSetting } from '../config/settings.service';

export async function getTurnstileConfig(): Promise<{ enabled: boolean; siteKey: string }> {
  const [dbSiteKey, dbSecretKey] = await Promise.all([
    getSetting('turnstile_site_key', ''),
    getSetting('turnstile_secret_key', ''),
  ]);
  const siteKey = (dbSiteKey || process.env.TURNSTILE_SITE_KEY || '').trim();
  const secretKey = (dbSecretKey || process.env.TURNSTILE_SECRET_KEY || '').trim();
  return {
    enabled: Boolean(siteKey && secretKey),
    siteKey: siteKey && secretKey ? siteKey : '',
  };
}

export async function verifyTurnstileToken(params: {
  token?: string;
  remoteIp?: string;
}): Promise<{ ok: boolean; skipped?: boolean; message?: string }> {
  const [dbSiteKey, dbSecretKey] = await Promise.all([
    getSetting('turnstile_site_key', ''),
    getSetting('turnstile_secret_key', ''),
  ]);
  const siteKey = (dbSiteKey || process.env.TURNSTILE_SITE_KEY || '').trim();
  const secretKey = (dbSecretKey || process.env.TURNSTILE_SECRET_KEY || '').trim();

  // Jika belum dikonfigurasi, loloskan agar tidak memblokir environment lokal/dev
  if (!siteKey || !secretKey) {
    return { ok: true, skipped: true };
  }

  const cleanToken = String(params.token || '').trim();
  if (!cleanToken) {
    return {
      ok: false,
      message: 'Harap selesaikan verifikasi keamanan (Cloudflare Turnstile) terlebih dahulu.',
    };
  }

  try {
    const form = new URLSearchParams();
    form.set('secret', secretKey);
    form.set('response', cleanToken);
    if (params.remoteIp && params.remoteIp !== 'unknown') {
      form.set('remoteip', params.remoteIp);
    }

    const resp = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: form.toString(),
      signal: AbortSignal.timeout(5000),
    });

    if (!resp.ok) {
      console.warn('[TURNSTILE] siteverify HTTP error:', resp.status);
      return { ok: false, message: 'Gagal memverifikasi CAPTCHA. Silakan coba lagi.' };
    }

    const data = (await resp.json()) as { success?: boolean; 'error-codes'?: string[] };
    if (data?.success) {
      return { ok: true };
    }

    console.warn('[TURNSTILE] Verification failed:', data?.['error-codes'] || []);
    return {
      ok: false,
      message: 'Verifikasi anti-bot (Cloudflare Turnstile) tidak valid atau kedaluwarsa. Muat ulang dan coba lagi.',
    };
  } catch (err: any) {
    console.warn('[TURNSTILE] Request error:', err?.message || err);
    return { ok: false, message: 'Koneksi verifikasi keamanan gagal. Silakan coba beberapa saat lagi.' };
  }
}
