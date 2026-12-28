import fs from 'fs';
import path from 'path';
import { exec } from 'child_process';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const MAIN_DOMAIN = process.env.MAIN_DOMAIN || 'absenta.id';
const isLinux = process.platform === 'linux';
const caddyfilePath = isLinux ? '/etc/caddy/Caddyfile' : path.join(__dirname, '../../Caddyfile.generated');
const caddySslBase = process.env.CADDY_SSL_BASE || '/var/lib/caddy/.local/share/caddy/certificates/acme-v02.api.letsencrypt.org-directory';
const cfToken = process.env.CLOUDFLARE_API_TOKEN;
const wildcardCertPath = `${caddySslBase}/wildcard_.${MAIN_DOMAIN}/wildcard_.${MAIN_DOMAIN}.crt`;
const wildcardKeyPath = `${caddySslBase}/wildcard_.${MAIN_DOMAIN}/wildcard_.${MAIN_DOMAIN}.key`;
const hasWildcardOnDisk = fs.existsSync(wildcardCertPath) && fs.existsSync(wildcardKeyPath);

const wildcardTlsDirective = hasWildcardOnDisk
  ? `tls ${wildcardCertPath} ${wildcardKeyPath}`
  : (cfToken
    ? `tls {\n        dns cloudflare ${cfToken}\n    }`
    : `tls ${wildcardCertPath} ${wildcardKeyPath}`);

const PORT_EXCEPTIONS: Record<string, { backend: number; frontend: number }> = {
  'cibinong': { backend: 5006, frontend: 5176 },
  '2pwk': { backend: 5005, frontend: 5174 }
};

let isSyncing = false;
let pendingSync = false;
const SYNC_COOLDOWN = 30000; // 30 seconds debounce
let lastSyncTime = 0;

export interface CustomDomainLicenseRecord {
  id?: string;
  licenseKey: string;
  productId: string;
  schoolName?: string;
  status: string;
  isActive: number;
  expiresAt: string;
  customDomain: string | null;
}

/**
 * SSOT Domain Isolir Evaluator (identik dengan scripts/sync-caddy.js).
 * Menentukan domain kustom mana yang harus dibentengi halaman Isolir EduHosta/Gateway.
 */
export function computeIsolatedDomains(
  customDomainLicenses: CustomDomainLicenseRecord[],
  mainDomain: string,
  brandDomains: string[]
): Map<string, { reason: 'suspended' | 'expired'; licenseKey: string; productId: string }> {
  const todayStr = new Date().toISOString().slice(0, 10);
  const mainLower = mainDomain.toLowerCase();
  const reserved = new Set<string>([
    mainLower,
    `www.${mainLower}`,
    `api.${mainLower}`,
    `portal.${mainLower}`,
    `app.${mainLower}`,
    `pos.${mainLower}`,
    ...brandDomains,
    ...brandDomains.map(bd => `www.${bd}`),
  ]);

  const byDomain = new Map<string, CustomDomainLicenseRecord[]>();
  for (const lic of customDomainLicenses) {
    const raw = (lic.customDomain || '').trim().toLowerCase().replace(/^www\./, '');
    if (!raw || reserved.has(raw) || raw.endsWith(`.${mainLower}`)) continue;
    if (!byDomain.has(raw)) byDomain.set(raw, []);
    byDomain.get(raw)!.push(lic);
  }

  const isolated = new Map<string, { reason: 'suspended' | 'expired'; licenseKey: string; productId: string }>();

  for (const [domain, group] of byDomain.entries()) {
    const webLics = group.filter(l => l.productId === 'web-sekolah');
    const targetGroup = webLics.length > 0 ? webLics : group;

    // 1. Jika ada lisensi yang secara eksplisit di-suspend (Isolir manual admin) -> langsung ISOLIR
    const suspendedLic = targetGroup.find(l => l.status === 'suspended');
    if (suspendedLic) {
      isolated.set(domain, {
        reason: 'suspended',
        licenseKey: suspendedLic.licenseKey,
        productId: suspendedLic.productId
      });
      continue;
    }

    // 2. Jika minimal satu lisensi aktif & belum melewati tanggal expiresAt -> AKTIF (tidak diisolir)
    const hasActiveValid = targetGroup.some(
      l => l.isActive === 1 && l.status === 'active' && (!l.expiresAt || String(l.expiresAt).slice(0, 10) >= todayStr)
    );
    if (hasActiveValid) {
      continue;
    }

    // 3. Jika tidak ada yang aktif valid, cek apakah ada lisensi yang kedaluwarsa (bukan sekadar draft pending tak pernah bayar)
    const expiredLic = targetGroup.find(
      l => l.status === 'expired' || (l.isActive === 1 && l.expiresAt && String(l.expiresAt).slice(0, 10) < todayStr)
    );
    if (expiredLic) {
      isolated.set(domain, {
        reason: 'expired',
        licenseKey: expiredLic.licenseKey,
        productId: expiredLic.productId
      });
    }
  }

  return isolated;
}

export async function triggerCaddySync(force = false): Promise<void> {
  const now = Date.now();
  
  if (isSyncing) {
    pendingSync = true;
    console.log('[Caddy-Sync] Sync already in progress, queuing next sync...');
    return;
  }

  const timeSinceLastSync = now - lastSyncTime;
  if (!force && timeSinceLastSync < SYNC_COOLDOWN) {
    if (!pendingSync) {
      pendingSync = true;
      const delay = SYNC_COOLDOWN - timeSinceLastSync;
      console.log(`[Caddy-Sync] Cooldown active, scheduling sync in ${delay}ms...`);
      setTimeout(() => {
        pendingSync = false;
        triggerCaddySync();
      }, delay);
    }
    return;
  }

  isSyncing = true;
  lastSyncTime = now;
  console.log('[Caddy-Sync] Starting Caddy configuration sync from PostgreSQL...');

  try {
    // 1. Fetch active licenses with WireGuard IPs + all custom-domain licenses + GUI gateway settings
    const [activeLicenses, customDomainLicenses, gatewaySettings] = await Promise.all([
      prisma.license.findMany({
        where: {
          isActive: 1,
          wireguardIp: { not: null }
        },
        select: {
          licenseKey: true,
          requestedSlug: true,
          wireguardIp: true,
          productId: true,
          localPort: true,
          customDomain: true
        }
      }),
      prisma.license.findMany({
        where: {
          customDomain: { not: null }
        },
        select: {
          id: true,
          licenseKey: true,
          productId: true,
          schoolName: true,
          status: true,
          isActive: true,
          expiresAt: true,
          customDomain: true
        }
      }),
      prisma.systemSetting.findMany({
        where: { key: { in: ['demo_upstream', 'brand_domains'] } }
      }).catch(() => [])
    ]);

    const settingMap = new Map(gatewaySettings.map(s => [s.key, s.value]));
    const effectiveDemoUpstream = (settingMap.get('demo_upstream') || process.env.DEMO_UPSTREAM || '10.0.2.2:80').trim();
    const effectiveBrandDomains = (settingMap.get('brand_domains') || process.env.BRAND_DOMAINS || 'eduhosta.id,barayateknologi.id')
      .split(',')
      .map(d => d.trim().toLowerCase().replace(/^www\./, ''))
      .filter(Boolean);

    const isolatedDomains = computeIsolatedDomains(customDomainLicenses, MAIN_DOMAIN, effectiveBrandDomains);
    console.log(`[Caddy-Sync] Loaded ${activeLicenses.length} active licenses with WireGuard IPs, ${isolatedDomains.size} isolated custom domain(s).`);

    const upstreams: Array<{
      slug: string;
      domains: string[];
      wireguard_ip: string;
      product_id: string;
      local_port?: number;
    }> = [];

    // Fallback/Add any licenses from database
    activeLicenses.forEach(lic => {
      if (lic.requestedSlug) {
        const slugClean = lic.requestedSlug.trim().toLowerCase();
        if (slugClean === 'www') return;

        const alreadyMapped = upstreams.some(u => u.slug.toLowerCase() === slugClean);
        if (!alreadyMapped) {
          const domainsSet = new Set<string>([`${slugClean}.${MAIN_DOMAIN}`]);
          if (lic.customDomain) {
            domainsSet.add(lic.customDomain.trim().toLowerCase());
          }
          upstreams.push({
            slug: lic.requestedSlug,
            domains: Array.from(domainsSet),
            wireguard_ip: lic.wireguardIp!,
            product_id: lic.productId,
            local_port: (lic.productId === 'easy-tunnel' || lic.productId === 'cakola') ? (lic.localPort || 80) : undefined
          });
        }
      }
    });

    // 2. Generate Caddyfile content
    let caddyfile = `# Caddyfile - Generated automatically by Fastify Licensing Server
# Do not edit this file directly, it will be overwritten.

{
    email sharemovie1993@gmail.com
    servers {
        protocols h1 h2
    }
    on_demand_tls {
        ask http://127.0.0.1:5001/api/public/validate-domain
    }
}

# Reusable Enterprise Security Headers Snippet
(security_headers) {
    header {
        Strict-Transport-Security "max-age=31536000; includeSubDomains"
        X-Content-Type-Options "nosniff"
        X-Frame-Options "SAMEORIGIN"
        Referrer-Policy "strict-origin-when-cross-origin"
        Permissions-Policy "geolocation=(self), camera=(self), microphone=(self)"
        -Server
        -Via
    }
}

# --- STATIC CENTRAL ROUTES ---

# Central Product Landing Page (Absenta — served independently by Licensing Server)
${MAIN_DOMAIN}, www.${MAIN_DOMAIN} {
    import security_headers
    reverse_proxy 127.0.0.1:5001
}

# Central License Server API & admin UI
api.${MAIN_DOMAIN} {
    ${wildcardTlsDirective}
    import security_headers
    reverse_proxy 127.0.0.1:5001
}

# Dedicated Absenta Client / Member Portal (Cloudflare Proxied)
portal.${MAIN_DOMAIN} {
    ${wildcardTlsDirective}
    import security_headers
    reverse_proxy 127.0.0.1:5001
}

# Multi-Brand White-Label Client Portals (EduHosta, Baraya Teknologi, etc.)
${effectiveBrandDomains.map(bd => `${bd}, www.${bd} {\n    import security_headers\n    reverse_proxy 127.0.0.1:5001\n}`).join('\n\n')}

# Central SaaS App Onboarding & Portal Gateway (Registrasi & RAB Calculator via WireGuard Tunnel)
app.${MAIN_DOMAIN} {
    ${wildcardTlsDirective}
    reverse_proxy 10.0.0.25:5174
}

# Permanent Official Demo Portal (Selalu aktif tanpa perlu langganan Easy Tunnel)
demo.${MAIN_DOMAIN} {
    ${wildcardTlsDirective}
    import security_headers
    reverse_proxy * http://${effectiveDemoUpstream} {
        header_up Host demo.${MAIN_DOMAIN}
        header_up X-Access-Gateway "easy-tunnel"
        transport http {
            keepalive 120s
            keepalive_idle_conns 500
        }
    }
}

# Central POS System
pos.${MAIN_DOMAIN} {
    reverse_proxy 10.0.0.3:3002
}





# --- DYNAMIC TENANT GATEWAYS ---
`;

    const emittedDomains = new Set<string>([
      MAIN_DOMAIN.toLowerCase(),
      `www.${MAIN_DOMAIN.toLowerCase()}`,
      `api.${MAIN_DOMAIN.toLowerCase()}`,
      `portal.${MAIN_DOMAIN.toLowerCase()}`,
      `app.${MAIN_DOMAIN.toLowerCase()}`,
      `demo.${MAIN_DOMAIN.toLowerCase()}`,
      `pos.${MAIN_DOMAIN.toLowerCase()}`,
      ...effectiveBrandDomains,
      ...effectiveBrandDomains.map(bd => `www.${bd}`),
    ]);

    // Emit ISOLIR GATEWAY routes FIRST for expired/suspended custom domains (EduHosta / Custom Domain)
    // Menambahkan domain ke emittedDomains mencegah rute proxy upstream normal mengambil alih selama masa isolir.
    for (const [isoDomain, meta] of isolatedDomains.entries()) {
      if (!isoDomain || emittedDomains.has(isoDomain)) continue;
      emittedDomains.add(isoDomain);
      emittedDomains.add(`www.${isoDomain}`);

      caddyfile += `
# ISOLIR GATEWAY: ${isoDomain} (${meta.productId} | ${meta.licenseKey} | ${meta.reason})
http://${isoDomain}, http://www.${isoDomain} {
    rewrite * /api/public/isolir?domain=${isoDomain}
    reverse_proxy 127.0.0.1:5001 {
        header_up X-Isolir-Domain ${isoDomain}
    }
}

https://${isoDomain}, https://www.${isoDomain} {
    import security_headers
    rewrite * /api/public/isolir?domain=${isoDomain}
    reverse_proxy 127.0.0.1:5001 {
        header_up X-Isolir-Domain ${isoDomain}
    }
}
`;
    }

    upstreams.forEach(up => {
      const ports = PORT_EXCEPTIONS[up.slug.toLowerCase()] || { backend: 5002, frontend: 5174 };

      // Proses per domain secara terpisah agar kita bisa memberikan tls directive wildcard atau on-demand secara spesifik
      up.domains.forEach(domain => {
        const domainClean = domain.trim().toLowerCase();
        if (!domainClean || emittedDomains.has(domainClean)) return;
        emittedDomains.add(domainClean);
        
        // Deteksi apakah domain berakhiran .MAIN_DOMAIN (domain internal absenta.id)
        const isInternalSubdomain = domainClean.endsWith(`.${MAIN_DOMAIN.toLowerCase()}`);
        
        let wildcardTlsBlock = '';
        if (isInternalSubdomain) {
          // Arahkan ke sertifikat wildcard otomatis (Cloudflare DNS / Caddy SSL)
          wildcardTlsBlock = `\n    ${wildcardTlsDirective}`;
        }

        if (up.product_id === 'easy-tunnel' || up.product_id === 'cakola') {
          const port = up.local_port || 5002;
          const isDevVitePort = port >= 5173 && port <= 5179;
          const isSplitDnsCaddyPort = port === 443 || port === 80;
          
          const targetPort = isSplitDnsCaddyPort ? 80 : port;
          const upstreamProtocol = isDevVitePort ? 'https' : 'http';
          const tlsConfig = isDevVitePort ? ` {
        header_up Host ${domainClean}
        header_up X-Access-Gateway "easy-tunnel"
        transport http {
            tls_insecure_skip_verify
            tls_server_name ${domainClean}
        }
    }` : ` {
        header_up Host ${domainClean}
        header_up X-Access-Gateway "easy-tunnel"
        transport http {
            keepalive 120s
            keepalive_idle_conns 500
        }
    }`;

          if (isInternalSubdomain) {
            caddyfile += `
# Tenant: ${up.slug} (Easy Tunnel - ${domainClean})
${domainClean} {${wildcardTlsBlock}
    import security_headers
    reverse_proxy * ${upstreamProtocol}://${up.wireguard_ip}:${targetPort}${tlsConfig}
}
`;
          } else {
            caddyfile += `
# Tenant: ${up.slug} (Easy Tunnel - ${domainClean})
http://${domainClean} {
    reverse_proxy * ${upstreamProtocol}://${up.wireguard_ip}:${targetPort}${tlsConfig}
}

https://${domainClean} {
    import security_headers
    reverse_proxy * ${upstreamProtocol}://${up.wireguard_ip}:${targetPort}${tlsConfig}
}
`;
          }
        } else {
          if (isInternalSubdomain) {
            caddyfile += `
# Tenant: ${up.slug} (${domainClean})
${domainClean} {${wildcardTlsBlock}
    # Route backend API
    reverse_proxy /api/* http://${up.wireguard_ip}:${ports.backend} {
        header_up Host ${domainClean}
        header_up X-Access-Gateway "easy-tunnel"
    }
    
    # Route frontend Vite / Web client
    reverse_proxy * http://${up.wireguard_ip}:${ports.frontend} {
        header_up Host ${domainClean}
        header_up X-Access-Gateway "easy-tunnel"
    }
}
`;
          } else {
            caddyfile += `
# Tenant: ${up.slug} (${domainClean})
http://${domainClean} {
    # Route backend API
    reverse_proxy /api/* http://${up.wireguard_ip}:${ports.backend} {
        header_up Host ${domainClean}
        header_up X-Access-Gateway "easy-tunnel"
    }
    
    # Route frontend Vite / Web client
    reverse_proxy * http://${up.wireguard_ip}:${ports.frontend} {
        header_up Host ${domainClean}
        header_up X-Access-Gateway "easy-tunnel"
    }
}

https://${domainClean} {
    # Route backend API
    reverse_proxy /api/* http://${up.wireguard_ip}:${ports.backend} {
        header_up Host ${domainClean}
        header_up X-Access-Gateway "easy-tunnel"
    }
    
    # Route frontend Vite / Web client
    reverse_proxy * http://${up.wireguard_ip}:${ports.frontend} {
        header_up Host ${domainClean}
        header_up X-Access-Gateway "easy-tunnel"
    }
}
`;
          }
        }
      });
    });

    // Add fallback for inactive subdomains: Send 421 Misdirected Request
    // RFC 7540 / RFC 9113: Browser MUST drop connection, re-resolve DNS, and reconnect to local Split-DNS IP
    caddyfile += `
# Fallback catch-all for inactive/unmapped subdomains
*.${MAIN_DOMAIN} {
    ${wildcardTlsDirective}
    root * /var/www/${MAIN_DOMAIN}
    header Connection close
    header Alt-Svc "clear"
    header Cache-Control "no-store, no-cache, must-revalidate"
    handle_errors {
        rewrite * /blocked.html
        file_server
    }
    error 421
}
`;

    // Write to Caddyfile
    fs.writeFileSync(caddyfilePath, caddyfile, 'utf8');
    console.log(`[Caddy-Sync] Successfully wrote Caddy configuration to ${caddyfilePath}`);

    // 3. Reload Caddy if on Linux
    if (isLinux) {
      exec('sudo systemctl is-active caddy', (activeErr, activeStdout) => {
        const isActive = !activeErr && activeStdout.trim() === 'active';
        const reloadCmd = isActive ? 'sudo systemctl reload caddy' : 'sudo systemctl restart caddy';
        console.log(`[Caddy-Sync] Caddy service is ${isActive ? 'active' : 'inactive'}. Running: ${reloadCmd}`);
        
        exec(reloadCmd, (err, _stdout, stderr) => {
          if (err) {
            console.error('[Caddy-Sync] Failed to update Caddy service:', stderr || err.message);
          } else {
            console.log('[Caddy-Sync] Caddy service successfully updated.');
          }
          isSyncing = false;
          if (pendingSync) {
            pendingSync = false;
            triggerCaddySync();
          }
        });
      });
    } else {
      console.log('[Caddy-Sync] Local environment detected. Skipping Caddy service reload.');
      isSyncing = false;
    }

  } catch (err: any) {
    console.error('[Caddy-Sync] Critical error during sync:', err.message);
    isSyncing = false;
  }
}
