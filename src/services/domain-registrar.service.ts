import https from 'https';
import http from 'http';
import crypto from 'crypto';
import dns from 'dns';
import { prisma } from '../routes/license/helpers';

export type RegistrarProviderId =
  | 'MANUAL_RDAP'
  | 'DIGITAL_REGISTRA_SRSX'
  | 'RESELLERCAMP_LIQUID';

export interface RegistrarConfig {
  provider: RegistrarProviderId;
  mode: 'SANDBOX' | 'PRODUCTION';
  apiUrl: string;
  username: string;
  apiKey: string;
  nameservers: string[];
  autoProvision: boolean;
}

export interface DomainAvailabilityResult {
  domain: string;
  tld: string;
  available: boolean;
  status: 'AVAILABLE' | 'REGISTERED' | 'UNKNOWN';
  message: string;
  source: string;
  provider: RegistrarProviderId;
  requiresPandiDocs: boolean;
  pandiDocs: string[];
}

export interface DomainActionResult {
  success: boolean;
  queuedManual?: boolean;
  orderId?: string;
  provider: RegistrarProviderId;
  message: string;
  raw?: unknown;
}

export interface DomainRegisterParams {
  domain: string;
  years?: number;
  schoolName: string;
  email: string;
  phone?: string;
  nameservers?: string[];
}

const PANDI_SCH_ID_DOCS = [
  'e-KTP Kepala Sekolah / Penanggung Jawab',
  'SK Pendirian Sekolah / NPSN Resmi',
  'Surat Permohonan Resmi dari Kepala Sekolah',
];

const domainCheckCache = new Map<string, { payload: DomainAvailabilityResult; expiresAt: number }>();
let cachedConfig: { value: RegistrarConfig; expiresAt: number } | null = null;

function httpRequest(
  urlStr: string,
  options: {
    method?: 'GET' | 'POST';
    headers?: Record<string, string>;
    body?: string;
    timeoutMs?: number;
  } = {}
): Promise<{ statusCode: number; body: string } | null> {
  return new Promise((resolve) => {
    try {
      const parsed = new URL(urlStr);
      const client = parsed.protocol === 'http:' ? http : https;
      const req = client.request(
        {
          hostname: parsed.hostname,
          port: parsed.port || (parsed.protocol === 'http:' ? 80 : 443),
          path: `${parsed.pathname}${parsed.search}`,
          method: options.method || 'GET',
          timeout: options.timeoutMs || 7000,
          headers: {
            'User-Agent': 'EduHosta-RegistrarGateway/1.0',
            ...(options.headers || {}),
            ...(options.body ? { 'Content-Length': Buffer.byteLength(options.body).toString() } : {}),
          },
        },
        (res) => {
          let body = '';
          res.setEncoding('utf8');
          res.on('data', (chunk) => {
            body += chunk;
            if (body.length > 128 * 1024) {
              req.destroy();
              resolve({ statusCode: res.statusCode || 0, body });
            }
          });
          res.on('end', () => resolve({ statusCode: res.statusCode || 0, body }));
        }
      );
      req.on('error', () => resolve(null));
      req.on('timeout', () => {
        req.destroy();
        resolve(null);
      });
      if (options.body) req.write(options.body);
      req.end();
    } catch {
      resolve(null);
    }
  });
}

function normalizeDomainInput(input: string, defaultTld = 'sch.id'): { domain: string; tld: string } | null {
  let raw = String(input || '')
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .replace(/\/.*$/, '')
    .replace(/\s+/g, '');

  if (!raw) return null;

  const cleanTld = String(defaultTld || 'sch.id').trim().toLowerCase().replace(/^\.+/, '') || 'sch.id';
  if (!raw.includes('.')) {
    raw = `${raw}.${cleanTld}`;
  }

  if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z]{2,})+$/.test(raw) || raw.length > 120) {
    return null;
  }

  const parts = raw.split('.');
  const tld =
    parts.length >= 3 && parts[parts.length - 1] === 'id'
      ? `${parts[parts.length - 2]}.${parts[parts.length - 1]}`
      : parts[parts.length - 1];

  return { domain: raw, tld };
}

async function checkViaFreeRdap(domain: string): Promise<{ available: boolean | null; source: string }> {
  let rdapUrl = `https://rdap.org/domain/${encodeURIComponent(domain)}`;
  let source = 'RDAP';
  if (domain.endsWith('.id')) {
    rdapUrl = `https://rdap.pandi.id/rdap/domain/${encodeURIComponent(domain)}`;
    source = 'PANDI RDAP';
  } else if (domain.endsWith('.com')) {
    rdapUrl = `https://rdap.verisign.com/com/v1/domain/${encodeURIComponent(domain)}`;
    source = 'Verisign RDAP';
  } else if (domain.endsWith('.net')) {
    rdapUrl = `https://rdap.verisign.com/net/v1/domain/${encodeURIComponent(domain)}`;
    source = 'Verisign RDAP';
  } else if (domain.endsWith('.org')) {
    rdapUrl = `https://rdap.publicinterestregistry.org/rdap/domain/${encodeURIComponent(domain)}`;
    source = 'PIR RDAP';
  }

  const rdapRes = await httpRequest(rdapUrl, {
    headers: { Accept: 'application/rdap+json, application/json' },
    timeoutMs: 6000,
  });

  if (rdapRes && rdapRes.statusCode === 404) return { available: true, source };
  if (rdapRes && rdapRes.statusCode === 200) return { available: false, source };

  // Fallback to DNS NS lookup
  try {
    const ns = await dns.promises.resolveNs(domain);
    return { available: !(ns && ns.length > 0), source: 'DNS Lookup' };
  } catch (err: any) {
    if (err?.code === 'ENOTFOUND' || err?.code === 'ENODATA') {
      return { available: true, source: 'DNS Lookup' };
    }
    return { available: null, source: 'DNS Lookup' };
  }
}

class DomainRegistrarService {
  public clearConfigCache() {
    cachedConfig = null;
    domainCheckCache.clear();
  }

  public async getConfig(): Promise<RegistrarConfig> {
    if (cachedConfig && Date.now() < cachedConfig.expiresAt) {
      return cachedConfig.value;
    }

    const keys = [
      'registrar_provider',
      'registrar_mode',
      'registrar_api_url',
      'registrar_username',
      'registrar_api_key',
      'registrar_nameservers',
      'registrar_auto_provision',
    ];
    const rows = await prisma.systemSetting.findMany({ where: { key: { in: keys } } });
    const map = new Map(rows.map((r) => [r.key, r.value]));

    const rawProvider = (map.get('registrar_provider') || 'MANUAL_RDAP').toUpperCase();
    const provider: RegistrarProviderId =
      rawProvider === 'DIGITAL_REGISTRA_SRSX' || rawProvider === 'RESELLERCAMP_LIQUID'
        ? rawProvider
        : 'MANUAL_RDAP';

    const mode: 'SANDBOX' | 'PRODUCTION' =
      (map.get('registrar_mode') || 'SANDBOX').toUpperCase() === 'PRODUCTION' ? 'PRODUCTION' : 'SANDBOX';

    const defaultApiUrl =
      provider === 'DIGITAL_REGISTRA_SRSX'
        ? mode === 'PRODUCTION'
          ? 'https://api.srs-x.com'
          : 'https://demo.srs-x.com'
        : provider === 'RESELLERCAMP_LIQUID'
          ? mode === 'PRODUCTION'
            ? 'https://api.liqu.id/v1'
            : 'https://api-ote.liqu.id/v1'
          : 'https://rdap.pandi.id';

    const nsRaw = map.get('registrar_nameservers') || 'grannbo.ns.cloudflare.com, julian.ns.cloudflare.com';
    const nameservers = nsRaw
      .split(/[,\n]+/)
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);

    const cfg: RegistrarConfig = {
      provider,
      mode,
      apiUrl: (map.get('registrar_api_url') || defaultApiUrl).replace(/\/+$/, ''),
      username: (map.get('registrar_username') || '').trim(),
      apiKey: (map.get('registrar_api_key') || '').trim(),
      nameservers,
      autoProvision: map.get('registrar_auto_provision') === '1' || map.get('registrar_auto_provision') === 'true',
    };

    cachedConfig = { value: cfg, expiresAt: Date.now() + 30 * 1000 };
    return cfg;
  }

  public async checkAvailability(
    rawInput: string,
    defaultTld = 'sch.id'
  ): Promise<{ valid: boolean; error?: string; data?: DomainAvailabilityResult; cached?: boolean }> {
    const parsed = normalizeDomainInput(rawInput, defaultTld);
    if (!parsed) {
      return {
        valid: false,
        error: 'Format domain tidak valid. Gunakan huruf, angka, dan tanda hubung (contoh: smkn1contoh.sch.id).',
      };
    }

    const { domain, tld } = parsed;
    const hit = domainCheckCache.get(domain);
    if (hit && Date.now() < hit.expiresAt) {
      return { valid: true, cached: true, data: hit.payload };
    }

    const cfg = await this.getConfig();
    let available: boolean | null = null;
    let source = 'PANDI RDAP';

    // When a paid reseller registrar is configured with credentials, try its API first, falling back to free RDAP seamlessly
    if (cfg.provider === 'DIGITAL_REGISTRA_SRSX' && cfg.username && cfg.apiKey) {
      const srsResult = await this.checkViaSrsX(cfg, domain);
      if (srsResult !== null) {
        available = srsResult;
        source = `Digital Registra SRS-X (${cfg.mode})`;
      }
    } else if (cfg.provider === 'RESELLERCAMP_LIQUID' && cfg.username && cfg.apiKey) {
      const liqResult = await this.checkViaLiquid(cfg, domain);
      if (liqResult !== null) {
        available = liqResult;
        source = `ResellerCamp Liqu.id (${cfg.mode})`;
      }
    }

    if (available === null) {
      const rdap = await checkViaFreeRdap(domain);
      available = rdap.available;
      source = rdap.source;
    }

    const requiresPandiDocs = domain.endsWith('.sch.id');
    const payload: DomainAvailabilityResult = {
      domain,
      tld,
      available: available === true,
      status: available === true ? 'AVAILABLE' : available === false ? 'REGISTERED' : 'UNKNOWN',
      message:
        available === true
          ? `Domain ${domain} tersedia dan siap didaftarkan!`
          : available === false
            ? `Domain ${domain} sudah terdaftar. Jika milik sekolah Anda, tetap bisa dihubungkan ke hosting EduHosta.`
            : `Status domain ${domain} belum dapat dipastikan saat ini. Silakan coba lagi beberapa saat.`,
      source,
      provider: cfg.provider,
      requiresPandiDocs,
      pandiDocs: requiresPandiDocs ? PANDI_SCH_ID_DOCS : [],
    };

    if (domainCheckCache.size > 300) {
      const firstKey = domainCheckCache.keys().next().value;
      if (firstKey) domainCheckCache.delete(firstKey);
    }
    domainCheckCache.set(domain, { payload, expiresAt: Date.now() + 3 * 60 * 1000 });

    return { valid: true, data: payload };
  }

  /**
   * Ready-to-activate domain registration hook (called after payment if autoProvision is enabled).
   * In MANUAL_RDAP mode, returns queuedManual: true so operator registers manually at Rumahweb.
   */
  public async registerDomain(params: DomainRegisterParams): Promise<DomainActionResult> {
    const cfg = await this.getConfig();
    if (cfg.provider === 'MANUAL_RDAP' || !cfg.autoProvision || !cfg.username || !cfg.apiKey) {
      return {
        success: true,
        queuedManual: true,
        provider: cfg.provider,
        message: `Mode Hemat aktif — pendaftaran domain ${params.domain} masuk antrean manual admin (Rumahweb).`,
      };
    }

    const ns = params.nameservers && params.nameservers.length > 0 ? params.nameservers : cfg.nameservers;
    const years = params.years || 1;

    if (cfg.provider === 'DIGITAL_REGISTRA_SRSX') {
      const hash = crypto.createHash('sha256').update(cfg.apiKey).digest('hex');
      const form = new URLSearchParams({
        username: cfg.username,
        password: hash,
        domain: params.domain,
        period: String(years),
        ...(ns[0] ? { ns1: ns[0] } : {}),
        ...(ns[1] ? { ns2: ns[1] } : {}),
      }).toString();

      const res = await httpRequest(`${cfg.apiUrl}/api/v1/domain/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: form,
      });

      if (res && res.statusCode >= 200 && res.statusCode < 300) {
        return {
          success: true,
          provider: cfg.provider,
          message: `Permintaan registrasi ${params.domain} terkirim ke Digital Registra (SRS-X).`,
          raw: res.body,
        };
      }
      return {
        success: false,
        provider: cfg.provider,
        message: `Digital Registra SRS-X gagal merespons (HTTP ${res?.statusCode || 'TIMEOUT'}).`,
        raw: res?.body,
      };
    }

    if (cfg.provider === 'RESELLERCAMP_LIQUID') {
      const auth = Buffer.from(`${cfg.username}:${cfg.apiKey}`).toString('base64');
      const form = new URLSearchParams({
        domain_name: params.domain,
        years: String(years),
        ns: ns.join(','),
      }).toString();

      const res = await httpRequest(`${cfg.apiUrl}/domains`, {
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: form,
      });

      if (res && res.statusCode >= 200 && res.statusCode < 300) {
        return {
          success: true,
          provider: cfg.provider,
          message: `Permintaan registrasi ${params.domain} terkirim ke ResellerCamp (Liqu.id).`,
          raw: res.body,
        };
      }
      return {
        success: false,
        provider: cfg.provider,
        message: `ResellerCamp Liqu.id gagal merespons (HTTP ${res?.statusCode || 'TIMEOUT'}).`,
        raw: res?.body,
      };
    }

    return {
      success: true,
      queuedManual: true,
      provider: cfg.provider,
      message: 'Dialihkan ke proses manual.',
    };
  }

  /**
   * Ready-to-activate domain renewal hook (called on renewal payment or manually from Admin GUI).
   */
  public async renewDomain(params: { domain: string; years?: number }): Promise<DomainActionResult> {
    const cfg = await this.getConfig();
    const years = params.years || 1;
    if (cfg.provider === 'MANUAL_RDAP' || !cfg.username || !cfg.apiKey) {
      return {
        success: true,
        queuedManual: true,
        provider: cfg.provider,
        message: `Mode Hemat aktif — perpanjangan domain ${params.domain} (+${years} thn) dilakukan manual di Rumahweb.`,
      };
    }

    if (cfg.provider === 'DIGITAL_REGISTRA_SRSX') {
      const hash = crypto.createHash('sha256').update(cfg.apiKey).digest('hex');
      const form = new URLSearchParams({
        username: cfg.username,
        password: hash,
        domain: params.domain,
        period: String(years),
      }).toString();

      const res = await httpRequest(`${cfg.apiUrl}/api/v1/domain/renew`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: form,
      });

      if (res && res.statusCode >= 200 && res.statusCode < 300) {
        return {
          success: true,
          provider: cfg.provider,
          message: `Perpanjangan ${params.domain} (+${years} thn) berhasil dikirim ke Digital Registra (SRS-X).`,
          raw: res.body,
        };
      }
      return {
        success: false,
        provider: cfg.provider,
        message: `Digital Registra SRS-X gagal memproses perpanjangan (HTTP ${res?.statusCode || 'TIMEOUT'}).`,
        raw: res?.body,
      };
    }

    if (cfg.provider === 'RESELLERCAMP_LIQUID') {
      const auth = Buffer.from(`${cfg.username}:${cfg.apiKey}`).toString('base64');
      const form = new URLSearchParams({ years: String(years) }).toString();
      const res = await httpRequest(`${cfg.apiUrl}/domains/${encodeURIComponent(params.domain)}/renew`, {
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: form,
      });

      if (res && res.statusCode >= 200 && res.statusCode < 300) {
        return {
          success: true,
          provider: cfg.provider,
          message: `Perpanjangan ${params.domain} (+${years} thn) berhasil dikirim ke ResellerCamp (Liqu.id).`,
          raw: res.body,
        };
      }
      return {
        success: false,
        provider: cfg.provider,
        message: `ResellerCamp Liqu.id gagal memproses perpanjangan (HTTP ${res?.statusCode || 'TIMEOUT'}).`,
        raw: res?.body,
      };
    }

    return {
      success: true,
      queuedManual: true,
      provider: cfg.provider,
      message: 'Dialihkan ke proses manual.',
    };
  }

  public async testConnection(): Promise<{ success: boolean; provider: RegistrarProviderId; message: string }> {
    const cfg = await this.getConfig();

    if (cfg.provider === 'MANUAL_RDAP') {
      const check = await checkViaFreeRdap('smkn1plered.sch.id');
      if (check.available !== null) {
        return {
          success: true,
          provider: cfg.provider,
          message: `Mode Hemat aktif! Koneksi ke ${check.source} berjalan lancar (Rp 0 deposit).`,
        };
      }
      return {
        success: false,
        provider: cfg.provider,
        message: 'Gagal menghubungi server RDAP PANDI saat ini.',
      };
    }

    if (!cfg.username || !cfg.apiKey) {
      return {
        success: false,
        provider: cfg.provider,
        message: 'Isi Reseller ID / API Username dan API Key terlebih dahulu sebelum tes koneksi.',
      };
    }

    if (cfg.provider === 'DIGITAL_REGISTRA_SRSX') {
      const ok = await this.checkViaSrsX(cfg, 'eduhosta.id');
      if (ok !== null) {
        return {
          success: true,
          provider: cfg.provider,
          message: `Koneksi ke Digital Registra SRS-X (${cfg.mode}) BERHASIL!`,
        };
      }
      return {
        success: false,
        provider: cfg.provider,
        message: `Gagal terhubung ke Digital Registra SRS-X (${cfg.apiUrl}). Pastikan kredensial valid dan IP VPS (38.47.191.153) sudah masuk IP Whitelist.`,
      };
    }

    if (cfg.provider === 'RESELLERCAMP_LIQUID') {
      const ok = await this.checkViaLiquid(cfg, 'eduhosta.id');
      if (ok !== null) {
        return {
          success: true,
          provider: cfg.provider,
          message: `Koneksi ke ResellerCamp Liqu.id (${cfg.mode}) BERHASIL!`,
        };
      }
      return {
        success: false,
        provider: cfg.provider,
        message: `Gagal terhubung ke ResellerCamp Liqu.id (${cfg.apiUrl}). Pastikan Reseller ID, API Key, dan IP Whitelist (38.47.191.153) sudah benar.`,
      };
    }

    return { success: false, provider: cfg.provider, message: 'Provider registrar tidak dikenal.' };
  }

  private async checkViaSrsX(cfg: RegistrarConfig, domain: string): Promise<boolean | null> {
    const hash = crypto.createHash('sha256').update(cfg.apiKey).digest('hex');
    const url = `${cfg.apiUrl}/api/v1/domain/check?username=${encodeURIComponent(cfg.username)}&password=${encodeURIComponent(hash)}&domain=${encodeURIComponent(domain)}`;
    const res = await httpRequest(url, { headers: { Accept: 'application/json' }, timeoutMs: 6000 });
    if (!res || res.statusCode < 200 || res.statusCode >= 300) return null;
    try {
      const json = JSON.parse(res.body);
      const status = String(json?.result?.status || json?.status || '').toLowerCase();
      if (status === 'available' || json?.available === true) return true;
      if (status === 'unavailable' || status === 'registered' || json?.available === false) return false;
      return null;
    } catch {
      return null;
    }
  }

  private async checkViaLiquid(cfg: RegistrarConfig, domain: string): Promise<boolean | null> {
    const auth = Buffer.from(`${cfg.username}:${cfg.apiKey}`).toString('base64');
    const url = `${cfg.apiUrl}/domains/availability?domain=${encodeURIComponent(domain)}`;
    const res = await httpRequest(url, {
      headers: { Authorization: `Basic ${auth}`, Accept: 'application/json' },
      timeoutMs: 6000,
    });
    if (!res || res.statusCode < 200 || res.statusCode >= 300) return null;
    try {
      const json = JSON.parse(res.body);
      if (typeof json?.available === 'boolean') return json.available;
      if (json?.[domain]?.status) return String(json[domain].status).toLowerCase() === 'available';
      return null;
    } catch {
      return null;
    }
  }
}

export const domainRegistrarService = new DomainRegistrarService();
