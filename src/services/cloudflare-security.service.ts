import axios from 'axios';
import { prisma } from '../routes/license/helpers';

const CF_SECURITY_TOKEN_KEY = 'cloudflare_security_api_token';
const CACHE_TTL_MS = 60 * 1000; // 60 detik

export interface CloudflareZoneSummary {
  id: string;
  name: string;
  blockedCount: number;
}

export interface CloudflareSecurityEvent {
  rayName: string;
  datetime: string;
  action: string;
  host: string;
  method: string;
  path: string;
  query: string;
  protocol: string;
  refererHost: string;
  country: string;
  ip: string;
  asn: string;
  asnDescription: string;
  source: string;
  description: string;
  ruleId: string;
  rulesetId: string;
  userAgent: string;
  zoneName: string;
}

export interface CloudflareSecurityOverview {
  configured: boolean;
  tokenSource: 'database' | 'env' | 'none';
  fetchedAt: string | null;
  zones: CloudflareZoneSummary[];
  totalEvents24h: number;
  events: CloudflareSecurityEvent[];
  error: string | null;
}

let cachedOverview: { data: CloudflareSecurityOverview; expiresAt: number } | null = null;

export function clearCloudflareSecurityCache(): void {
  cachedOverview = null;
}

async function resolveCloudflareToken(): Promise<{ token: string; source: 'database' | 'env' | 'none' }> {
  try {
    const row = await prisma.systemSetting.findUnique({ where: { key: CF_SECURITY_TOKEN_KEY } });
    if (row?.value && row.value.trim()) {
      return { token: row.value.trim(), source: 'database' };
    }
  } catch {
    // fallback to env
  }

  const envToken = (process.env.CLOUDFLARE_API_TOKEN || '').trim();
  if (envToken) {
    return { token: envToken, source: 'env' };
  }

  return { token: '', source: 'none' };
}

export async function saveCloudflareSecurityToken(rawToken: string): Promise<{
  success: boolean;
  message: string;
  zones?: string[];
}> {
  const token = rawToken.trim();

  if (!token) {
    await prisma.systemSetting.deleteMany({ where: { key: CF_SECURITY_TOKEN_KEY } });
    clearCloudflareSecurityCache();
    return { success: true, message: 'Token Cloudflare Security dihapus.' };
  }

  // Verifikasi token dengan mengambil daftar zone aktif
  try {
    const res = await axios.get('https://api.cloudflare.com/client/v4/zones?status=active&per_page=50', {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      timeout: 10000,
    });

    if (!res.data?.success || !Array.isArray(res.data?.result)) {
      return {
        success: false,
        message: 'Token ditolak Cloudflare. Pastikan izin Zone:Read & Analytics:Read aktif.',
      };
    }

    const zoneNames: string[] = res.data.result.map((z: any) => String(z.name || '')).filter(Boolean);

    await prisma.systemSetting.upsert({
      where: { key: CF_SECURITY_TOKEN_KEY },
      create: { key: CF_SECURITY_TOKEN_KEY, value: token },
      update: { value: token },
    });
    clearCloudflareSecurityCache();

    return {
      success: true,
      message: `Token valid & tersimpan! Terhubung ke ${zoneNames.length} domain (${zoneNames.join(', ')}).`,
      zones: zoneNames,
    };
  } catch (err: any) {
    const cfMsg = err?.response?.data?.errors?.[0]?.message || err?.message || 'Gagal menghubungi Cloudflare API.';
    return {
      success: false,
      message: `Verifikasi token Cloudflare gagal: ${cfMsg}`,
    };
  }
}

export async function getCloudflareSecurityOverview(forceRefresh = false): Promise<CloudflareSecurityOverview> {
  if (!forceRefresh && cachedOverview && cachedOverview.expiresAt > Date.now()) {
    return cachedOverview.data;
  }

  const { token, source } = await resolveCloudflareToken();
  if (!token) {
    return {
      configured: false,
      tokenSource: 'none',
      fetchedAt: null,
      zones: [],
      totalEvents24h: 0,
      events: [],
      error: null,
    };
  }

  try {
    // 1. Ambil seluruh zone aktif di akun Cloudflare
    const zonesRes = await axios.get('https://api.cloudflare.com/client/v4/zones?status=active&per_page=50', {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      timeout: 10000,
    });

    if (!zonesRes.data?.success || !Array.isArray(zonesRes.data?.result)) {
      const errMsg = zonesRes.data?.errors?.[0]?.message || 'Gagal membaca daftar domain Cloudflare.';
      return {
        configured: true,
        tokenSource: source,
        fetchedAt: new Date().toISOString(),
        zones: [],
        totalEvents24h: 0,
        events: [],
        error: errMsg,
      };
    }

    const rawZones: Array<{ id: string; name: string }> = zonesRes.data.result
      .map((z: any) => ({ id: String(z.id || ''), name: String(z.name || '') }))
      .filter((z: { id: string; name: string }) => z.id && z.name);

    const nowIso = new Date().toISOString();
    const sinceIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

    const graphqlQuery = `
      query SecurityEvents($zoneTag: string!, $since: Time!, $until: Time!) {
        viewer {
          zones(filter: { zoneTag: $zoneTag }) {
            firewallEventsAdaptive(
              filter: { datetime_geq: $since, datetime_leq: $until }
              limit: 25
              orderBy: [datetime_DESC]
            ) {
              action
              clientAsn
              clientASNDescription
              clientCountryName
              clientIP
              clientRefererHost
              clientRequestHTTPHost
              clientRequestHTTPMethodName
              clientRequestHTTPProtocol
              clientRequestPath
              clientRequestQuery
              datetime
              description
              rayName
              ruleId
              rulesetId
              source
              userAgent
            }
          }
        }
      }
    `;

    // 2. Query GraphQL Analytics per zone secara paralel
    const zoneResults = await Promise.all(
      rawZones.map(async (zone) => {
        try {
          const gqlRes = await axios.post(
            'https://api.cloudflare.com/client/v4/graphql',
            {
              query: graphqlQuery,
              variables: { zoneTag: zone.id, since: sinceIso, until: nowIso },
            },
            {
              headers: {
                Authorization: `Bearer ${token}`,
                'Content-Type': 'application/json',
              },
              timeout: 12000,
            }
          );

          const gqlErrors = gqlRes.data?.errors;
          if (Array.isArray(gqlErrors) && gqlErrors.length > 0) {
            return {
              zone,
              events: [] as CloudflareSecurityEvent[],
              error: String(gqlErrors[0]?.message || 'GraphQL error'),
            };
          }

          const rows = gqlRes.data?.data?.viewer?.zones?.[0]?.firewallEventsAdaptive || [];
          const mapped: CloudflareSecurityEvent[] = rows.map((r: any) => ({
            rayName: String(r.rayName || ''),
            datetime: String(r.datetime || ''),
            action: String(r.action || 'block'),
            host: String(r.clientRequestHTTPHost || zone.name),
            method: String(r.clientRequestHTTPMethodName || 'GET'),
            path: String(r.clientRequestPath || '/'),
            query: String(r.clientRequestQuery || ''),
            protocol: String(r.clientRequestHTTPProtocol || 'HTTP/1.1'),
            refererHost: String(r.clientRefererHost || ''),
            country: String(r.clientCountryName || '-'),
            ip: String(r.clientIP || '-'),
            asn: String(r.clientAsn || ''),
            asnDescription: String(r.clientASNDescription || ''),
            source: String(r.source || ''),
            description: String(r.description || ''),
            ruleId: String(r.ruleId || ''),
            rulesetId: String(r.rulesetId || ''),
            userAgent: String(r.userAgent || ''),
            zoneName: zone.name,
          }));

          return { zone, events: mapped, error: null as string | null };
        } catch (err: any) {
          return {
            zone,
            events: [] as CloudflareSecurityEvent[],
            error: err?.response?.data?.errors?.[0]?.message || err?.message || 'Timeout GraphQL',
          };
        }
      })
    );

    const zones: CloudflareZoneSummary[] = zoneResults.map((zr) => ({
      id: zr.zone.id,
      name: zr.zone.name,
      blockedCount: zr.events.length,
    }));

    const allEvents = zoneResults
      .flatMap((zr) => zr.events)
      .sort((a, b) => new Date(b.datetime).getTime() - new Date(a.datetime).getTime())
      .slice(0, 100);

    const firstError = zoneResults.find((zr) => zr.error)?.error || null;
    const allFailed = zoneResults.length > 0 && zoneResults.every((zr) => zr.error);

    const result: CloudflareSecurityOverview = {
      configured: true,
      tokenSource: source,
      fetchedAt: nowIso,
      zones,
      totalEvents24h: allEvents.length,
      events: allEvents,
      error: allFailed
        ? `Gagal membaca Analytics Cloudflare (${firstError}). Pastikan API Token memiliki izin Zone:Analytics:Read.`
        : null,
    };

    cachedOverview = { data: result, expiresAt: Date.now() + CACHE_TTL_MS };
    return result;
  } catch (err: any) {
    const cfMsg = err?.response?.data?.errors?.[0]?.message || err?.message || 'Gagal menghubungi Cloudflare API.';
    return {
      configured: true,
      tokenSource: source,
      fetchedAt: new Date().toISOString(),
      zones: [],
      totalEvents24h: 0,
      events: [],
      error: `Cloudflare API error: ${cfMsg}`,
    };
  }
}
