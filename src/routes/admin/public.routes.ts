import { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import fs from 'fs';
import path from 'path';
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

    // 1. Allow main domain, its platform subdomains, and EduHosta brand domain
    if (
      cleanDomain === MAIN_DOMAIN ||
      cleanDomain === `www.${MAIN_DOMAIN}` ||
      cleanDomain === `api.${MAIN_DOMAIN}` ||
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

  // GET /api/public/isolir (Branded EduHosta / Absenta Auto-Isolir Gateway Page)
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

    const formatDateId = (raw?: string | null): string => {
      if (!raw) return '-';
      const parsed = new Date(raw.includes('T') ? raw : `${raw.slice(0, 10)}T00:00:00Z`);
      if (isNaN(parsed.getTime())) return raw;
      return parsed.toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: 'Asia/Jakarta'
      });
    };

    const todayStr = new Date().toISOString().slice(0, 10);
    let matchedLic: any = null;

    if (rawHost) {
      try {
        const candidates = await prisma.license.findMany({
          where: {
            OR: [
              { customDomain: { equals: rawHost, mode: 'insensitive' } },
              { customDomain: { equals: `www.${rawHost}`, mode: 'insensitive' } }
            ]
          },
          include: {
            product: true,
            plan: true,
            invoices: {
              where: { status: 'unpaid' },
              orderBy: { createdAt: 'desc' },
              take: 1
            }
          },
          orderBy: { updatedAt: 'desc' }
        });

        // Prioritize web-sekolah (EduHosta): suspended -> expired -> active paid -> fallback (ignore stale pending drafts when paid exists)
        const webLics = candidates.filter((c) => c.productId === 'web-sekolah');
        matchedLic =
          webLics.find((c) => c.status === 'suspended') ||
          webLics.find((c) => c.status === 'expired' || (c.isActive === 1 && c.expiresAt && c.expiresAt.slice(0, 10) < todayStr)) ||
          webLics.find((c) => c.isActive === 1 && c.status === 'active') ||
          webLics[0] ||
          candidates.find((c) => c.status === 'suspended') ||
          candidates.find((c) => c.status === 'expired') ||
          candidates.find((c) => c.isActive === 1) ||
          candidates[0] ||
          null;
      } catch (e) {
        console.error('[Isolir Page] DB lookup error:', e);
      }
    }

    const isAbsenta = matchedLic?.productId === 'cakola' || rawHost.endsWith('.absenta.id');
    const brandName = isAbsenta ? 'Absenta Cloud' : 'EduHosta';
    const brandDomain = isAbsenta ? 'absenta.id' : 'eduhosta.id';
    const supportEmail = isAbsenta ? 'billing@absenta.id' : 'billing@eduhosta.id';
    const portalBaseUrl = isAbsenta ? 'https://portal.absenta.id' : 'https://eduhosta.id/portal';

    const schoolName = matchedLic?.schoolName
      ? String(matchedLic.schoolName).split('|')[0].trim()
      : 'Instansi Sekolah';
    const displayDomain = rawHost || matchedLic?.customDomain || '-';
    const licenseKey = matchedLic?.licenseKey || '-';
    const planName = matchedLic?.plan?.name || (isAbsenta ? 'Layanan Platform Absenta' : 'Paket Web Hosting Sekolah');
    const expiresAtFormatted = formatDateId(matchedLic?.expiresAt);
    const unpaidInvoice = matchedLic?.invoices?.[0] || null;

    const isSuspended = matchedLic?.status === 'suspended';
    const isExpired =
      matchedLic?.status === 'expired' ||
      Boolean(matchedLic?.expiresAt && String(matchedLic.expiresAt).slice(0, 10) < todayStr);

    const statusBadge = isSuspended
      ? 'Layanan Ditangguhkan'
      : isExpired
        ? 'Masa Aktif Berakhir'
        : 'Layanan Diisolir Sementara';

    const headline = isSuspended
      ? 'Website Sekolah Sedang Ditangguhkan Sementara'
      : 'Masa Aktif Layanan Website Sekolah Telah Berakhir';

    const description = isSuspended
      ? `Akses publik ke <strong>${escapeHtml(displayDomain)}</strong> saat ini dibatasi sementara oleh sistem gateway ${escapeHtml(brandName)}. Silakan hubungi administrator atau selesaikan administrasi layanan melalui Client Area.`
      : `Masa berlaku layanan hosting untuk <strong>${escapeHtml(displayDomain)}</strong> telah berakhir. Silakan lakukan perpanjangan layanan melalui Client Area ${escapeHtml(brandName)} agar website sekolah dapat aktif kembali secara otomatis.`;

    const primaryCtaUrl = unpaidInvoice
      ? `https://${brandDomain}/pay/${encodeURIComponent(unpaidInvoice.invoiceNumber)}`
      : portalBaseUrl;
    const primaryCtaLabel = unpaidInvoice
      ? `Bayar Tagihan (${unpaidInvoice.invoiceNumber})`
      : `Perpanjang Layanan di ${brandName}`;

    const accentColor = isAbsenta ? '#4f46e5' : '#059669';
    const accentHover = isAbsenta ? '#4338ca' : '#047857';
    const accentSoftBg = isAbsenta ? '#eef2ff' : '#ecfdf5';
    const accentSoftBorder = isAbsenta ? '#c7d2fe' : '#a7f3d0';
    const accentSoftText = isAbsenta ? '#3730a3' : '#065f46';

    const html = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="robots" content="noindex, nofollow" />
  <title>${escapeHtml(statusBadge)} — ${escapeHtml(displayDomain)} | ${escapeHtml(brandName)}</title>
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
      line-height: 1.55;
    }
    .card {
      width: 100%;
      max-width: 620px;
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 20px;
      box-shadow: 0 20px 45px -20px rgba(15, 23, 42, 0.14);
      overflow: hidden;
    }
    .top-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 18px 24px;
      background: #f8fafc;
      border-bottom: 1px solid #e2e8f0;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 10px;
      font-weight: 800;
      font-size: 16px;
      color: ${accentColor};
      letter-spacing: -0.01em;
    }
    .brand-icon {
      width: 34px;
      height: 34px;
      border-radius: 10px;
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
      padding: 5px 12px;
      border-radius: 999px;
      font-size: 12px;
      font-weight: 700;
      background: #fef2f2;
      color: #b91c1c;
      border: 1px solid #fecaca;
    }
    .pill-dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: #ef4444;
    }
    .body {
      padding: 28px 24px 24px;
    }
    .hero-icon {
      width: 56px;
      height: 56px;
      border-radius: 16px;
      background: #fff7ed;
      border: 1px solid #fed7aa;
      color: #c2410c;
      display: flex;
      align-items: center;
      justify-content: center;
      margin-bottom: 16px;
    }
    h1 {
      font-size: 22px;
      font-weight: 800;
      color: #0f172a;
      letter-spacing: -0.02em;
      margin-bottom: 10px;
    }
    .desc {
      font-size: 14.5px;
      color: #475569;
      margin-bottom: 22px;
    }
    .info-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 12px;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 14px;
      padding: 16px;
      margin-bottom: 18px;
    }
    .info-item {
      min-width: 0;
    }
    .info-label {
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: #64748b;
      margin-bottom: 3px;
    }
    .info-value {
      font-size: 13.5px;
      font-weight: 700;
      color: #0f172a;
      word-break: break-word;
    }
    .info-value.mono {
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 13px;
    }
    .safe-banner {
      display: flex;
      align-items: flex-start;
      gap: 10px;
      padding: 12px 14px;
      border-radius: 12px;
      background: ${accentSoftBg};
      border: 1px solid ${accentSoftBorder};
      color: ${accentSoftText};
      font-size: 13px;
      margin-bottom: 22px;
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
    }
    .btn-primary {
      flex: 1 1 220px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      padding: 13px 18px;
      border-radius: 12px;
      background: ${accentColor};
      color: #ffffff;
      font-size: 14px;
      font-weight: 700;
      text-decoration: none;
      transition: background 0.15s ease;
    }
    .btn-primary:hover { background: ${accentHover}; }
    .btn-secondary {
      flex: 0 1 auto;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      padding: 13px 16px;
      border-radius: 12px;
      background: #ffffff;
      color: #334155;
      border: 1px solid #cbd5e1;
      font-size: 13.5px;
      font-weight: 600;
      text-decoration: none;
    }
    .btn-secondary:hover { background: #f8fafc; }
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
      .info-grid { grid-template-columns: 1fr; }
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
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
        </div>
        <span>${escapeHtml(brandName)} Gateway</span>
      </div>
      <span class="pill"><span class="pill-dot"></span>${escapeHtml(statusBadge)}</span>
    </header>

    <section class="body">
      <div class="hero-icon">
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
      </div>
      <h1>${escapeHtml(headline)}</h1>
      <p class="desc">${description}</p>

      <div class="info-grid">
        <div class="info-item">
          <div class="info-label">Instansi Sekolah</div>
          <div class="info-value">${escapeHtml(schoolName)}</div>
        </div>
        <div class="info-item">
          <div class="info-label">Domain Website</div>
          <div class="info-value mono">${escapeHtml(displayDomain)}</div>
        </div>
        <div class="info-item">
          <div class="info-label">Kode Layanan</div>
          <div class="info-value mono">${escapeHtml(licenseKey)}</div>
        </div>
        <div class="info-item">
          <div class="info-label">Masa Aktif Hingga</div>
          <div class="info-value">${escapeHtml(expiresAtFormatted)}</div>
        </div>
        <div class="info-item" style="grid-column: 1 / -1;">
          <div class="info-label">Paket Layanan</div>
          <div class="info-value">${escapeHtml(planName)}</div>
        </div>
      </div>

      <div class="safe-banner">
        <svg width="18" height="18" style="flex-shrink:0;margin-top:2px" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
        <div><strong>Data Website Anda Aman:</strong> Seluruh berkas, artikel, database, dan konfigurasi website sekolah tetap tersimpan utuh di server. Begitu perpanjangan selesai diverifikasi, halaman isolir ini akan terbuka secara otomatis dalam hitungan detik.</div>
      </div>

      <div class="actions">
        <a class="btn-primary" href="${escapeHtml(primaryCtaUrl)}">${escapeHtml(primaryCtaLabel)} &rarr;</a>
        ${unpaidInvoice ? `<a class="btn-secondary" href="${escapeHtml(portalBaseUrl)}">Buka Client Area</a>` : ''}
      </div>
    </section>

    <footer class="footer">
      <span>Dikelola oleh <strong>${escapeHtml(brandName)}</strong></span>
      <span>Butuh bantuan? <a href="mailto:${escapeHtml(supportEmail)}">${escapeHtml(supportEmail)}</a></span>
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
