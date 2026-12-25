import net from 'net';

export interface IpGeoInfo {
  ip: string;
  countryCode: string;
  country: string;
  region: string;
  city: string;
  isp: string;
  org: string;
  hosting: boolean;
  proxy: boolean;
}

interface CacheEntry {
  data: IpGeoInfo;
  expiresAt: number;
}

const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 jam
const MAX_CACHE_SIZE = 2000;
const geoCache = new Map<string, CacheEntry>();

function isPrivateOrLocalIp(ip: string): boolean {
  const clean = ip.replace(/^::ffff:/i, '').trim().toLowerCase();
  if (!clean) return true;
  if (clean === '127.0.0.1' || clean === '::1' || clean === 'localhost') return true;
  if (/^10\./.test(clean)) return true;
  if (/^192\.168\./.test(clean)) return true;
  if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(clean)) return true;
  if (/^100\.(6[4-9]|[7-9]\d|1[0-1]\d|12[0-7])\./.test(clean)) return true;
  if (clean.startsWith('fc') || clean.startsWith('fd') || clean.startsWith('fe80:')) return true;
  return false;
}

function setCache(ip: string, data: IpGeoInfo): void {
  if (geoCache.size >= MAX_CACHE_SIZE) {
    const oldestKey = geoCache.keys().next().value;
    if (oldestKey) geoCache.delete(oldestKey);
  }
  geoCache.set(ip, { data, expiresAt: Date.now() + CACHE_TTL_MS });
}

export function getCachedIpGeo(ip: string): IpGeoInfo | null {
  const clean = String(ip || '').replace(/^::ffff:/i, '').trim();
  if (!clean) return null;
  const hit = geoCache.get(clean);
  if (hit && hit.expiresAt > Date.now()) {
    return hit.data;
  }
  return null;
}

/**
 * Resolve Geolocation (Negara, Kota, ISP, dan deteksi Datacenter/Cloud Hosting)
 * untuk daftar IP secara batch (max 100 IP per 1 request, cached 24 jam).
 */
export async function resolveIpGeolocations(ips: string[]): Promise<Record<string, IpGeoInfo>> {
  const result: Record<string, IpGeoInfo> = {};
  const toFetch: string[] = [];
  const now = Date.now();

  for (const rawIp of ips) {
    const clean = String(rawIp || '').replace(/^::ffff:/i, '').trim();
    if (!clean || clean === '-' || clean === 'unknown' || net.isIP(clean) === 0) continue;
    if (result[clean]) continue;

    if (isPrivateOrLocalIp(clean)) {
      result[clean] = {
        ip: clean,
        countryCode: 'LAN',
        country: 'Jaringan Lokal',
        region: '',
        city: 'Private / WireGuard',
        isp: 'Internal Network',
        org: '',
        hosting: false,
        proxy: false,
      };
      continue;
    }

    const cached = geoCache.get(clean);
    if (cached && cached.expiresAt > now) {
      result[clean] = cached.data;
      continue;
    }

    if (!toFetch.includes(clean)) {
      toFetch.push(clean);
    }
  }

  if (toFetch.length === 0) {
    return result;
  }

  // Batch up to 90 IPs per single call to ip-api.com (gratis, support IPv4 & IPv6)
  const batch = toFetch.slice(0, 90);
  try {
    const resp = await fetch(
      'http://ip-api.com/batch?fields=status,query,country,countryCode,regionName,city,isp,org,hosting,proxy',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(batch),
        signal: AbortSignal.timeout(3500),
      }
    );

    if (resp.ok) {
      const rows = (await resp.json()) as Array<{
        status?: string;
        query?: string;
        country?: string;
        countryCode?: string;
        regionName?: string;
        city?: string;
        isp?: string;
        org?: string;
        hosting?: boolean;
        proxy?: boolean;
      }>;

      if (Array.isArray(rows)) {
        for (const row of rows) {
          const ip = String(row?.query || '').trim();
          if (!ip || row?.status !== 'success') continue;
          const info: IpGeoInfo = {
            ip,
            countryCode: String(row.countryCode || '').toUpperCase(),
            country: String(row.country || ''),
            region: String(row.regionName || ''),
            city: String(row.city || ''),
            isp: String(row.isp || row.org || ''),
            org: String(row.org || ''),
            hosting: Boolean(row.hosting),
            proxy: Boolean(row.proxy),
          };
          setCache(ip, info);
          result[ip] = info;
        }
      }
    }
  } catch (err: any) {
    console.warn('[IP-GEO] Gagal mengambil geolocation batch:', err?.message || err);
  }

  return result;
}
