import { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import fs from 'fs';
import path from 'path';
import https from 'https';
import dns from 'dns';
import { prisma } from '../license/helpers';
import { getSetting } from '../../config/settings.service';
import { resolveInvoiceBranding, computeInvoiceTteSignature, resolveEffectiveTaxConfig } from '../../utils/invoice-branding';

export const registerPublicRoutes = (fastify: FastifyInstance) => {
  // GET /api/public/validate-domain (Public check for Caddy on-demand TLS)
  fastify.get('/api/public/validate-domain', async (request: FastifyRequest, reply: FastifyReply) => {
    const query = request.query as { domain?: string };
    const domain = query.domain;
    if (!domain) {
      return reply.status(400).send('Domain parameter required');
    }

    const cleanDomain = domain.trim().toLowerCase();
    const dbMainDomain = await getSetting('main_domain', 'absenta.id');
    const MAIN_DOMAIN = (process.env.MAIN_DOMAIN || dbMainDomain).toLowerCase();

    // 1. Allow main domain, its platform subdomains (including permanent demo), and EduHosta brand domain
    if (
      cleanDomain === MAIN_DOMAIN ||
      cleanDomain === `www.${MAIN_DOMAIN}` ||
      cleanDomain === `api.${MAIN_DOMAIN}` ||
      cleanDomain === `portal.${MAIN_DOMAIN}` ||
      cleanDomain === `demo.${MAIN_DOMAIN}` ||
      cleanDomain === 'eduhosta.id' ||
      cleanDomain === 'www.eduhosta.id'
    ) {
      return reply.status(200).send('OK');
    }

    // 2. Allow registered active platform subdomains (*.absenta.id)
    if (cleanDomain.endsWith(`.${MAIN_DOMAIN}`)) {
      const slug = cleanDomain.replace(`.${MAIN_DOMAIN}`, '');
      try {
        const lic = await prisma.license.findFirst({
          where: { requestedSlug: slug, isActive: 1 }
        });
        if (lic) {
          return reply.status(200).send('OK');
        }
      } catch (e) {}
    }

    // 3. Allow registered active, expired, or suspended custom domains (e.g. smkn1plered.sch.id)
    // Expired/suspended domains MUST still pass On-Demand TLS so Caddy can serve the HTTPS Isolir page cleanly.
    try {
      const bareDomain = cleanDomain.replace(/^www\./, '');
      const lic = await prisma.license.findFirst({
        where: {
          OR: [
            { customDomain: { equals: cleanDomain, mode: 'insensitive' } },
            { customDomain: { equals: bareDomain, mode: 'insensitive' } }
          ],
          AND: [
            {
              OR: [
                { isActive: 1 },
                { status: { in: ['active', 'expired', 'suspended'] } }
              ]
            }
          ]
        }
      });
      if (lic) {
        return reply.status(200).send('OK');
      }
    } catch (e) {}

    return reply.status(404).send('Domain not found or inactive');
  });

  // GET /api/public/isolir (Industry-Standard Privacy-Safe EduHosta / Absenta Auto-Isolir Page)
  fastify.get('/api/public/isolir', async (request: FastifyRequest, reply: FastifyReply) => {
    const query = (request.query || {}) as { domain?: string; preview?: string };
    const rawHost = String(
      query.domain ||
      request.headers['x-isolir-domain'] ||
      request.headers['x-forwarded-host'] ||
      request.headers.host ||
      ''
    )
      .split(':')[0]
      .trim()
      .toLowerCase()
      .replace(/^www\./, '');

    const escapeHtml = (input: unknown): string =>
      String(input ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');

    // Only look up minimal productId for brand theming — NEVER expose license keys, invoices, plans, or contract dates publicly
    let productId: string | null = null;
    if (rawHost) {
      try {
        const candidates = await prisma.license.findMany({
          where: {
            OR: [
              { customDomain: { equals: rawHost, mode: 'insensitive' } },
              { customDomain: { equals: `www.${rawHost}`, mode: 'insensitive' } }
            ]
          },
          select: { productId: true, status: true, isActive: true },
          orderBy: { updatedAt: 'desc' },
          take: 5
        });
        const webLic = candidates.find((c) => c.productId === 'web-sekolah');
        productId = webLic?.productId || candidates[0]?.productId || null;
      } catch (e) {
        console.error('[Isolir Page] DB lookup error:', e);
      }
    }

    const isAbsenta = productId === 'cakola' || rawHost.endsWith('.absenta.id');
    const brandName = isAbsenta ? 'Absenta Cloud' : 'EduHosta';
    const supportEmail = isAbsenta ? 'billing@absenta.id' : 'billing@eduhosta.id';
    const portalBaseUrl = isAbsenta ? 'https://portal.absenta.id' : 'https://eduhosta.id/portal';
    const displayDomain = rawHost || 'situs ini';

    // Non-sensitive deterministic reference code (zero PII / zero license key)
    let refHash = 0;
    for (let i = 0; i < displayDomain.length; i++) {
      refHash = ((refHash << 5) - refHash + displayDomain.charCodeAt(i)) | 0;
    }
    const refCode = `GW-503-${Math.abs(refHash).toString(16).toUpperCase().padStart(6, '0').slice(0, 6)}`;

    const accentColor = isAbsenta ? '#4f46e5' : '#059669';
    const accentHover = isAbsenta ? '#4338ca' : '#047857';
    const accentSoftBg = isAbsenta ? '#eef2ff' : '#ecfdf5';
    const accentSoftBorder = isAbsenta ? '#c7d2fe' : '#a7f3d0';

    const html = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="robots" content="noindex, nofollow" />
  <title>Situs Tidak Tersedia Sementara — ${escapeHtml(displayDomain)}</title>
  <style>
    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      background: linear-gradient(160deg, #f8fafc 0%, #f1f5f9 100%);
      color: #0f172a;
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      padding: 24px 16px;
      line-height: 1.6;
    }
    .card {
      width: 100%;
      max-width: 560px;
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 20px;
      box-shadow: 0 20px 45px -20px rgba(15, 23, 42, 0.12);
      overflow: hidden;
    }
    .top-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 16px 24px;
      background: #f8fafc;
      border-bottom: 1px solid #e2e8f0;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 10px;
      font-weight: 800;
      font-size: 15px;
      color: ${accentColor};
      letter-spacing: -0.01em;
    }
    .brand-icon {
      width: 32px;
      height: 32px;
      border-radius: 9px;
      background: ${accentSoftBg};
      border: 1px solid ${accentSoftBorder};
      display: flex;
      align-items: center;
      justify-content: center;
      color: ${accentColor};
    }
    .pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 4px 11px;
      border-radius: 999px;
      font-size: 11.5px;
      font-weight: 700;
      background: #fffbeb;
      color: #b45309;
      border: 1px solid #fde68a;
    }
    .pill-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: #f59e0b;
    }
    .body {
      padding: 28px 24px 24px;
    }
    .hero-icon {
      width: 52px;
      height: 52px;
      border-radius: 14px;
      background: #f1f5f9;
      border: 1px solid #e2e8f0;
      color: #475569;
      display: flex;
      align-items: center;
      justify-content: center;
      margin-bottom: 16px;
    }
    h1 {
      font-size: 21px;
      font-weight: 800;
      color: #0f172a;
      letter-spacing: -0.02em;
      margin-bottom: 8px;
    }
    .desc {
      font-size: 14.5px;
      color: #475569;
      margin-bottom: 20px;
    }
    .meta-strip {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 12px;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      padding: 13px 16px;
      margin-bottom: 20px;
    }
    .meta-label {
      font-size: 10.5px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: #64748b;
      margin-bottom: 2px;
    }
    .meta-value {
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 13px;
      font-weight: 700;
      color: #0f172a;
      word-break: break-word;
    }
    .admin-box {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 14px;
      padding: 16px;
    }
    .admin-title {
      font-size: 13px;
      font-weight: 700;
      color: #0f172a;
      margin-bottom: 4px;
    }
    .admin-desc {
      font-size: 13px;
      color: #64748b;
      margin-bottom: 14px;
    }
    .btn-primary {
      width: 100%;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      padding: 12px 18px;
      border-radius: 11px;
      background: ${accentColor};
      color: #ffffff;
      font-size: 13.5px;
      font-weight: 700;
      text-decoration: none;
      transition: background 0.15s ease;
    }
    .btn-primary:hover { background: ${accentHover}; }
    .footer {
      padding: 14px 24px;
      background: #f8fafc;
      border-top: 1px solid #e2e8f0;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      font-size: 12px;
      color: #64748b;
    }
    .footer a { color: ${accentColor}; text-decoration: none; font-weight: 600; }
    @media (max-width: 520px) {
      .meta-strip { grid-template-columns: 1fr; }
      .top-bar { flex-direction: column; align-items: flex-start; }
      h1 { font-size: 19px; }
    }
  </style>
</head>
<body>
  <main class="card">
    <header class="top-bar">
      <div class="brand">
        <div class="brand-icon">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
        </div>
        <span>${escapeHtml(brandName)}</span>
      </div>
      <span class="pill"><span class="pill-dot"></span>HTTP 503 &bull; Pemeliharaan Layanan</span>
    </header>

    <section class="body">
      <div class="hero-icon">
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
      </div>
      <h1>Situs Sedang Tidak Tersedia Sementara</h1>
      <p class="desc">Halaman untuk <strong>${escapeHtml(displayDomain)}</strong> saat ini belum dapat diakses karena sedang dalam penyesuaian atau pemeliharaan layanan. Silakan coba kembali beberapa saat lagi.</p>

      <div class="meta-strip">
        <div>
          <div class="meta-label">Domain</div>
          <div class="meta-value">${escapeHtml(displayDomain)}</div>
        </div>
        <div>
          <div class="meta-label">Kode Referensi</div>
          <div class="meta-value">${escapeHtml(refCode)}</div>
        </div>
      </div>

      <div class="admin-box">
        <div class="admin-title">Apakah Anda Administrator / Operator Situs Ini?</div>
        <p class="admin-desc">Masuk ke Client Area untuk memeriksa status layanan atau menyelesaikan administrasi akun. Seluruh data dan berkas situs Anda tetap tersimpan dengan aman.</p>
        <a class="btn-primary" href="${escapeHtml(portalBaseUrl)}">Masuk ke Client Area ${escapeHtml(brandName)} &rarr;</a>
      </div>
    </section>

    <footer class="footer">
      <span>Infrastruktur dikelola oleh <strong>${escapeHtml(brandName)}</strong></span>
      <span>Bantuan: <a href="mailto:${escapeHtml(supportEmail)}">${escapeHtml(supportEmail)}</a></span>
    </footer>
  </main>
</body>
</html>`;

    const statusCode = query.preview === '1' ? 200 : 503;
    return reply
      .status(statusCode)
      .header('Content-Type', 'text/html; charset=utf-8')
      .header('Cache-Control', 'no-store, no-cache, must-revalidate')
      .header('X-Robots-Tag', 'noindex, nofollow')
      .header('Retry-After', '3600')
      .send(html);
  });

  // GET /api/public/domain-check (Free Real-Time Domain Availability Check via Official PANDI / Verisign RDAP + DNS Fallback)
  const domainCheckCache = new Map<string, { payload: any; expiresAt: number }>();

  const fetchRdapStatus = (url: string, timeoutMs = 6000): Promise<{ statusCode: number; body: string } | null> =>
    new Promise((resolve) => {
      const req = https.get(
        url,
        {
          timeout: timeoutMs,
          headers: {
            Accept: 'application/rdap+json, application/json',
            'User-Agent': 'EduHosta-DomainChecker/1.0',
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
    });

  fastify.get('/api/public/domain-check', async (request: FastifyRequest, reply: FastifyReply) => {
    const query = (request.query || {}) as { domain?: string; tld?: string };
    let raw = String(query.domain || '')
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/^www\./, '')
      .replace(/\/.*$/, '')
      .replace(/\s+/g, '');

    if (!raw) {
      return reply.status(400).send({ success: false, message: 'Masukkan nama domain yang ingin diperiksa.' });
    }

    const defaultTld = String(query.tld || 'sch.id').trim().toLowerCase().replace(/^\.+/, '') || 'sch.id';
    if (!raw.includes('.')) {
      raw = `${raw}.${defaultTld}`;
    }

    // Strict domain format validation (RFC 1035 / IDN ASCII)
    if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z]{2,})+$/.test(raw) || raw.length > 120) {
      return reply.status(400).send({
        success: false,
        message: 'Format domain tidak valid. Gunakan huruf, angka, dan tanda hubung (contoh: smkn1contoh.sch.id).',
      });
    }

    const cached = domainCheckCache.get(raw);
    if (cached && Date.now() < cached.expiresAt) {
      return reply.send({ success: true, cached: true, data: cached.payload });
    }

    const parts = raw.split('.');
    const tld = parts.length >= 3 && parts[parts.length - 1] === 'id'
      ? `${parts[parts.length - 2]}.${parts[parts.length - 1]}`
      : parts[parts.length - 1];

    let rdapUrl = `https://rdap.org/domain/${encodeURIComponent(raw)}`;
    let source = 'RDAP';
    if (raw.endsWith('.id')) {
      rdapUrl = `https://rdap.pandi.id/rdap/domain/${encodeURIComponent(raw)}`;
      source = 'PANDI RDAP';
    } else if (raw.endsWith('.com')) {
      rdapUrl = `https://rdap.verisign.com/com/v1/domain/${encodeURIComponent(raw)}`;
      source = 'Verisign RDAP';
    } else if (raw.endsWith('.net')) {
      rdapUrl = `https://rdap.verisign.com/net/v1/domain/${encodeURIComponent(raw)}`;
      source = 'Verisign RDAP';
    } else if (raw.endsWith('.org')) {
      rdapUrl = `https://rdap.publicinterestregistry.org/rdap/domain/${encodeURIComponent(raw)}`;
      source = 'PIR RDAP';
    }

    let available: boolean | null = null;
    const rdapRes = await fetchRdapStatus(rdapUrl);

    if (rdapRes && rdapRes.statusCode === 404) {
      available = true;
    } else if (rdapRes && rdapRes.statusCode === 200) {
      available = false;
    } else {
      // Fallback to DNS NS lookup if RDAP is temporarily rate-limited or unreachable
      source = 'DNS Lookup';
      try {
        const ns = await dns.promises.resolveNs(raw);
        available = !(ns && ns.length > 0);
      } catch (dnsErr: any) {
        if (dnsErr?.code === 'ENOTFOUND' || dnsErr?.code === 'ENODATA') {
          available = true;
        } else {
          available = null;
        }
      }
    }

    const requiresPandiDocs = raw.endsWith('.sch.id');
    const payload = {
      domain: raw,
      tld,
      available: available === true,
      status: available === true ? 'AVAILABLE' : available === false ? 'REGISTERED' : 'UNKNOWN',
      message:
        available === true
          ? `Domain ${raw} tersedia dan siap didaftarkan!`
          : available === false
            ? `Domain ${raw} sudah terdaftar. Jika milik sekolah Anda, tetap bisa dihubungkan ke hosting EduHosta.`
            : `Status domain ${raw} belum dapat dipastikan saat ini. Silakan coba lagi beberapa saat.`,
      source,
      requiresPandiDocs,
      pandiDocs: requiresPandiDocs
        ? [
            'e-KTP Kepala Sekolah / Penanggung Jawab',
            'SK Pendirian Sekolah / NPSN Resmi',
            'Surat Permohonan Resmi dari Kepala Sekolah',
          ]
        : [],
    };

    if (domainCheckCache.size > 300) {
      const firstKey = domainCheckCache.keys().next().value;
      if (firstKey) domainCheckCache.delete(firstKey);
    }
    domainCheckCache.set(raw, { payload, expiresAt: Date.now() + 3 * 60 * 1000 });

    return reply.send({ success: true, data: payload });
  });

  // GET /api/public/brand-portal (Domain-aware white-label portal config & plans)
  fastify.get('/api/public/brand-portal', async (request: FastifyRequest, reply: FastifyReply) => {
    const query = (request.query || {}) as { domain?: string; productId?: string };
    const rawHost = (query.domain || String(request.headers['x-forwarded-host'] || request.headers.host || '')).split(':')[0].trim().toLowerCase().replace(/^www\./, '');

    try {
      const allProducts = await prisma.product.findMany({
        include: {
          plans: {
            where: { isActive: true },
            orderBy: { priceYearly: 'asc' }
          }
        }
      });

      let matched = query.productId
        ? allProducts.find(p => p.id === query.productId)
        : allProducts.find(p => {
            const b = resolveInvoiceBranding((p as any).brandingJson);
            if (!b.isCustomBrand || !b.website) return false;
            try {
              const host = new URL(b.website.startsWith('http') ? b.website : `https://${b.website}`).hostname.toLowerCase().replace(/^www\./, '');
              return host === rawHost;
            } catch {
              return false;
            }
          });

      // Fallback for eduhosta.id -> web-sekolah
      if (!matched && (rawHost === 'eduhosta.id' || rawHost.endsWith('.eduhosta.id'))) {
        matched = allProducts.find(p => p.id === 'web-sekolah');
      }

      if (!matched) {
        return reply.status(404).send({ success: false, message: 'Brand portal tidak ditemukan untuk domain ini.' });
      }

      const rawBranding = resolveInvoiceBranding((matched as any).brandingJson);
      const [isPkpRow, ppnRateRow, googleClientRow] = await Promise.all([
        prisma.systemSetting.findUnique({ where: { key: 'is_pkp' } }),
        prisma.systemSetting.findUnique({ where: { key: 'ppn_rate' } }),
        prisma.systemSetting.findUnique({ where: { key: 'google_oauth_client_id' } }),
      ]);
      const globalIsPkp = isPkpRow?.value === '1' || isPkpRow?.value === 'true';
      const globalPpnRate = Number(ppnRateRow?.value) || 11;
      const effectiveTax = resolveEffectiveTaxConfig(rawBranding, globalIsPkp, globalPpnRate);
      const googleClientId = (googleClientRow?.value || process.env.GOOGLE_OAUTH_CLIENT_ID || '').trim() || null;
      const branding = {
        ...rawBranding,
        isPkp: effectiveTax.isPkp,
        ppnRate: effectiveTax.ppnRate,
      };
      return reply.send({
        success: true,
        data: {
          product: {
            id: matched.id,
            name: matched.name,
            prefix: matched.prefix,
          },
          branding,
          googleClientId,
          plans: matched.plans.map(pl => ({
            id: pl.id,
            name: pl.name,
            priceMonthly: pl.priceMonthly,
            priceYearly: pl.priceYearly,
            priceOnetime: pl.priceOnetime,
            billingPeriod: pl.billingPeriod,
            deviceLimit: pl.deviceLimit,
            features: Array.isArray(pl.featuresJson) ? pl.featuresJson : [],
          })),
        }
      });
    } catch (err: any) {
      return reply.status(500).send({ success: false, message: 'Gagal memuat konfigurasi portal brand.' });
    }
  });

  // POST /api/public/brand-client-lookup (Client area lookup by License Key, Domain, or Invoice Number)
  fastify.post('/api/public/brand-client-lookup', async (request: FastifyRequest, reply: FastifyReply) => {
    const body = (request.body || {}) as { query?: string; productId?: string };
    const keyword = (body.query || '').trim();
    const targetProductId = (body.productId || 'web-sekolah').trim();

    if (!keyword || keyword.length < 3) {
      return reply.status(400).send({
        success: false,
        message: 'Masukkan Kode Layanan, Domain Sekolah, atau Nomor Invoice (minimal 3 karakter).'
      });
    }

    try {
      const cleanLower = keyword.toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '').trim();
      let license = await prisma.license.findFirst({
        where: {
          productId: targetProductId,
          OR: [
            { licenseKey: { equals: keyword, mode: 'insensitive' } },
            { customDomain: { equals: cleanLower, mode: 'insensitive' } },
            { requestedSlug: { equals: cleanLower.split('.')[0], mode: 'insensitive' } }
          ]
        },
        include: {
          plan: true,
          invoices: {
            orderBy: { createdAt: 'desc' },
            take: 25
          }
        }
      });

      // Fallback: search by invoice number
      if (!license) {
        const inv = await prisma.invoice.findFirst({
          where: {
            productId: targetProductId,
            invoiceNumber: { equals: keyword, mode: 'insensitive' }
          },
          include: {
            license: {
              include: {
                plan: true,
                invoices: {
                  orderBy: { createdAt: 'desc' },
                  take: 25
                }
              }
            }
          }
        });
        if (inv?.license) {
          license = inv.license;
        }
      }

      if (!license) {
        return reply.status(404).send({
          success: false,
          message: 'Data layanan Web Hosting tidak ditemukan. Periksa kembali Kode Layanan, Domain Sekolah, atau Nomor Invoice Anda.'
        });
      }

      const schoolName = (license.schoolName || 'Instansi Sekolah').split('|')[0].trim();
      const domain = license.customDomain || (license.requestedSlug ? `${license.requestedSlug}.absenta.id` : null);

      return reply.send({
        success: true,
        data: {
          service: {
            licenseKey: license.licenseKey,
            schoolName,
            domain,
            planName: license.plan?.name || 'Managed School Web Hosting',
            status: license.isActive === 1 ? 'ACTIVE' : (license.status || 'PENDING').toUpperCase(),
            isActive: license.isActive === 1,
            expiresAt: license.expiresAt,
            sslActive: Boolean(domain && license.isActive === 1),
            lastHeartbeatAt: license.lastHeartbeatAt,
          },
          invoices: license.invoices.map(inv => {
            const sig = computeInvoiceTteSignature(inv, license!.licenseKey);
            return {
              invoiceNumber: inv.invoiceNumber,
              planTitle: inv.planTitle,
              amount: inv.amount,
              status: inv.status,
              paymentMethod: inv.paymentMethod,
              createdAt: inv.createdAt,
              paidAt: inv.paidAt,
              pdfUrl: `/api/license/print-invoice/${encodeURIComponent(inv.invoiceNumber)}`,
              verifyUrl: `/api/license/verify-invoice/${encodeURIComponent(inv.invoiceNumber)}?sig=${sig}`,
            };
          })
        }
      });
    } catch (err: any) {
      return reply.status(500).send({
        success: false,
        message: 'Terjadi kesalahan saat mencari data layanan.'
      });
    }
  });

  // GET /api/public/release/check (Public check for latest product releases)
  fastify.get('/api/public/release/check', async (_request: FastifyRequest, reply: FastifyReply) => {
    try {
      const manifestPath = path.join(__dirname, '../../public/releases/manifest.json');
      if (fs.existsSync(manifestPath)) {
        const manifestContent = fs.readFileSync(manifestPath, 'utf8');
        const manifest = JSON.parse(manifestContent);
        return reply.send({
          success: true,
          ...manifest
        });
      } else {
        return reply.status(404).send({
          success: false,
          message: 'Release manifest not found'
        });
      }
    } catch (err: any) {
      return reply.status(500).send({
        success: false,
        message: 'Failed to read release manifest: ' + err.message
      });
    }
  });

  // GET /api/public/tenant-status (Public status check for tenant server online/offline)
  fastify.get('/api/public/tenant-status', async (request: FastifyRequest, reply: FastifyReply) => {
    const query = request.query as { domain?: string; slug?: string };
    const rawDomain = query.domain?.trim().toLowerCase();
    let rawSlug = query.slug?.trim().toLowerCase();

    const dbMainDomain = await getSetting('main_domain', 'absenta.id');
    const MAIN_DOMAIN = (process.env.MAIN_DOMAIN || dbMainDomain).toLowerCase();

    if (!rawSlug && rawDomain) {
      if (rawDomain.endsWith(`.${MAIN_DOMAIN}`)) {
        rawSlug = rawDomain.replace(`.${MAIN_DOMAIN}`, '').split('.')[0];
      } else {
        rawSlug = rawDomain.split('.')[0];
      }
    }

    if (!rawSlug) {
      return reply.status(400).send({
        success: false,
        message: 'Parameter slug atau domain wajib disertakan'
      });
    }

    const cleanSlug = rawSlug.trim().toLowerCase();

    try {
      // 1. Search in Subscription (SaaS multi-tenant node)
      const subCandidates = await prisma.subscription.findMany({
        where: {
          schoolName: { contains: `|${cleanSlug}` }
        },
        include: { license: true }
      });

      // 2. Search in License directly (On-premise single appliance or easy-tunnel license)
      const licConditions: any[] = [
        { requestedSlug: cleanSlug }
      ];
      if (rawDomain) {
        licConditions.push({ customDomain: rawDomain });
      }
      licConditions.push({ customDomain: cleanSlug });

      const licCandidates = await prisma.license.findMany({
        where: {
          OR: licConditions
        },
        include: { subscriptions: true }
      });

      type Candidate = {
        schoolName: string;
        lastHeartbeatAt: Date | null;
        wireguardIp: string | null;
        deployMode: string | null;
        nodeType: string;
        isActive: number;
      };

      const candidates: Candidate[] = [];

      for (const sub of subCandidates) {
        const parts = sub.schoolName.split('|');
        const extractedName = parts[0]?.trim() || sub.license?.schoolName || cleanSlug;
        const subSlug = parts[1]?.trim().toLowerCase();
        if (subSlug === cleanSlug) {
          candidates.push({
            schoolName: extractedName,
            lastHeartbeatAt: sub.license?.lastHeartbeatAt ? new Date(sub.license.lastHeartbeatAt) : null,
            wireguardIp: sub.license?.wireguardIp || null,
            deployMode: sub.license?.deployMode || null,
            nodeType: sub.license?.nodeType || 'SERVER_SAAS',
            isActive: sub.license?.isActive ?? 1
          });
        }
      }

      for (const lic of licCandidates) {
        candidates.push({
          schoolName: lic.schoolName || cleanSlug,
          lastHeartbeatAt: lic.lastHeartbeatAt ? new Date(lic.lastHeartbeatAt) : null,
          wireguardIp: lic.wireguardIp || null,
          deployMode: lic.deployMode || null,
          nodeType: lic.nodeType || 'SERVER_ONPREMISE',
          isActive: lic.isActive
        });
      }

      if (candidates.length === 0) {
        return reply.status(200).send({
          success: true,
          found: false,
          slug: cleanSlug,
          domain: rawDomain || `${cleanSlug}.${MAIN_DOMAIN}`,
          message: `Tenant dengan subdomain '${cleanSlug}' belum terdaftar di Server Lisensi.`
        });
      }

      // Sort candidates by lastHeartbeatAt descending (most recent first)
      candidates.sort((a, b) => {
        const timeA = a.lastHeartbeatAt ? a.lastHeartbeatAt.getTime() : 0;
        const timeB = b.lastHeartbeatAt ? b.lastHeartbeatAt.getTime() : 0;
        return timeB - timeA;
      });

      const best = candidates[0];
      const now = Date.now();
      const lastHbTime = best.lastHeartbeatAt ? best.lastHeartbeatAt.getTime() : null;
      const ageMs = lastHbTime ? (now - lastHbTime) : null;
      const ageSeconds = ageMs !== null ? Math.max(0, Math.floor(ageMs / 1000)) : null;

      // Online threshold: heartbeat received within 5 minutes (300 seconds)
      const ONLINE_THRESHOLD_MS = 5 * 60 * 1000;
      const isOnline = ageMs !== null && ageMs <= ONLINE_THRESHOLD_MS;
      const serverStatus = isOnline ? 'ONLINE' : 'OFFLINE';

      const formatHeartbeatAgo = (diffMs: number): string => {
        const sec = Math.floor(diffMs / 1000);
        if (sec < 60) return `${sec} detik yang lalu`;
        const min = Math.floor(sec / 60);
        if (min < 60) return `${min} menit yang lalu`;
        const hr = Math.floor(min / 60);
        if (hr < 24) return `${hr} jam yang lalu`;
        const dy = Math.floor(hr / 24);
        return `${dy} hari yang lalu`;
      };

      const formatDeployMode = (mode?: string | null): string => {
        switch (mode?.toLowerCase()) {
          case 'saas-local':
            return 'SaaS Local (Home-Lab / Broadband)';
          case 'saas-public':
          case 'saas':
            return 'SaaS Public (Cloud Server)';
          case 'onpremise':
            return 'On-Premise (Server Sekolah)';
          default:
            return mode || 'Standar';
        }
      };

      let lastHeartbeatHuman = 'Belum pernah terdeteksi';
      if (ageMs !== null) {
        lastHeartbeatHuman = formatHeartbeatAgo(ageMs);
      }

      const easyTunnelConnected = !!best.wireguardIp;

      let explanation = '';
      if (isOnline) {
        explanation = `Server fisik sekolah saat ini AKTIF / MENYALA (detak terakhir: ${lastHeartbeatHuman}). Namun jalur online Easy Tunnel belum terhubung ke gateway pusat.`;
      } else {
        if (ageMs !== null) {
          explanation = `Server fisik sekolah saat ini MATI / OFFLINE atau koneksi internet sekolah terputus (terakhir aktif: ${lastHeartbeatHuman}).`;
        } else {
          explanation = 'Server fisik sekolah belum pernah mengirimkan sinyal detak jantung ke Server Lisensi.';
        }
      }

      return reply.send({
        success: true,
        found: true,
        slug: cleanSlug,
        domain: rawDomain || `${cleanSlug}.${MAIN_DOMAIN}`,
        schoolName: best.schoolName,
        serverStatus,
        isOnline,
        lastHeartbeatAt: best.lastHeartbeatAt?.toISOString() || null,
        lastHeartbeatHuman,
        heartbeatAgeSeconds: ageSeconds,
        deployMode: best.deployMode,
        deployModeLabel: formatDeployMode(best.deployMode),
        easyTunnelStatus: easyTunnelConnected ? 'CONNECTED' : 'NOT_CONNECTED',
        explanation
      });
    } catch (err: any) {
      console.error('[Tenant-Status] Error fetching tenant status:', err);
      return reply.status(500).send({
        success: false,
        message: 'Gagal memeriksa status tenant: ' + err.message
      });
    }
  });
};
