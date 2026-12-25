import fastify, { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import fastifyCors from '@fastify/cors';
import fastifyStatic from '@fastify/static';
import fs from 'fs';
import path from 'path';
import { licenseRoutes } from './routes/license.routes';
import { adminRoutes } from './routes/admin.routes';
import { heartbeatRoutes } from './routes/heartbeat.routes';
import { ticketsRoutes } from './routes/tickets.routes';
import { riskAdminRoutes } from './modules/risk/routes/risk-admin.routes';
import { analyticsAdminRoutes } from './modules/analytics/routes/analytics-admin.routes';
import { revenueAdminRoutes } from './modules/revenue/routes/revenue-admin.routes';
import { upgradeIntelligenceAdminRoutes } from './modules/upgrade-intelligence/routes/upgrade-intelligence-admin.routes';
import { registerPortalRoutes } from './routes/portal/portal.routes';
import { registerPublicPayRoutes } from './routes/portal/public-pay.routes';
import { registerLegalPagesRoutes } from './routes/portal/legal-pages.routes';
import { skkniRoutes } from './routes/skkni.routes';
import { ptnRoutes } from './routes/ptn.routes';
import { sarprasCatalogRoutes } from './routes/sarpras-catalog.routes';
import { hotspotRoutes } from './routes/hotspot.routes';

export function buildApp(): FastifyInstance {
  const app = fastify({
    logger: false,
    trustProxy: true
  });

  // Custom Human-Readable Logger (Format Rapi seperti Absenta)
  app.addHook('onResponse', async (req, reply) => {
    // Filter polling status otomatis agar log tetap bersih & tidak penuh spam
    if (req.url.includes('/api/admin/wa/status') || req.url.includes('/api/admin/system/telemetry') || req.url.includes('/api/admin/system/network-telemetry')) {
      return;
    }
    const responseTime = reply.elapsedTime ? reply.elapsedTime.toFixed(1) : '0.0';
    const d = new Date();
    const dateStr = d.getFullYear() + '-' +
      String(d.getMonth() + 1).padStart(2, '0') + '-' +
      String(d.getDate()).padStart(2, '0') + ' ' +
      String(d.getHours()).padStart(2, '0') + ':' +
      String(d.getMinutes()).padStart(2, '0') + ':' +
      String(d.getSeconds()).padStart(2, '0');
    console.log(`[${dateStr}] [HTTP] ${req.method} ${req.url} -> ${reply.statusCode} (${responseTime}ms)`);
  });

  // 1. Register CORS
  app.register(fastifyCors, {
    origin: true,
    credentials: true
  });

  // 2. Register Static Folder (Serving Dashboards, Logos, QRIS)
  const publicDir = path.join(__dirname, '../public');
  app.register(fastifyStatic, {
    root: publicDir,
    prefix: '/',
    index: false,
  });

  // Helper: serve domain-aware SPA index.html with Open Graph metadata for WhatsApp/Telegram/SEO crawlers
  let cachedIndexHtml: string | null = null;
  const sendBrandAwareHtml = async (request: FastifyRequest, reply: FastifyReply, customTitle?: string, customDesc?: string) => {
    try {
      if (!cachedIndexHtml) {
        cachedIndexHtml = fs.readFileSync(path.join(publicDir, 'index.html'), 'utf-8');
      }
      const host = String(request.headers['x-forwarded-host'] || request.headers.host || '').toLowerCase();
      if (host.includes('eduhosta')) {
        const ogTitle = customTitle || 'EDUHOSTA — Managed School Web Hosting';
        const ogDesc = customDesc || 'Layanan Managed Cloud Web Hosting, Domain .sch.id, SSL Otomatis, dan Portal Pembayaran SPJ Resmi Sekolah.';
        const ogTags = [
          `<meta name="description" content="${ogDesc}" />`,
          `<meta property="og:type" content="website" />`,
          `<meta property="og:site_name" content="EDUHOSTA" />`,
          `<meta property="og:title" content="${ogTitle}" />`,
          `<meta property="og:description" content="${ogDesc}" />`,
          `<meta property="og:image" content="https://eduhosta.id/eduhosta-logo.png" />`,
          `<meta name="twitter:card" content="summary_large_image" />`,
          `<meta name="twitter:title" content="${ogTitle}" />`,
          `<meta name="twitter:description" content="${ogDesc}" />`,
          `<meta name="twitter:image" content="https://eduhosta.id/eduhosta-logo.png" />`,
        ].join('\n    ');

        const html = cachedIndexHtml
          .replace(/<title>[\s\S]*?<\/title>/i, `<title>${ogTitle}</title>\n    ${ogTags}`)
          .replace(/href="\/favicon\.svg"/i, 'type="image/png" href="/eduhosta-favicon.png"');

        return reply.type('text/html; charset=utf-8').send(html);
      }
      if (host.includes('barayateknologi')) {
        const ogTitle = customTitle || 'PT Baraya Teknologi Indonesia — Digitalisasi Pendidikan & Cloud Infrastruktur';
        const ogDesc =
          customDesc ||
          'Penyedia ekosistem digitalisasi sekolah (Absenta), Managed School Web Hosting & Domain .sch.id (EduHosta), serta infrastruktur server & jaringan pendidikan.';
        const ogTags = [
          `<meta name="description" content="${ogDesc}" />`,
          `<meta property="og:type" content="website" />`,
          `<meta property="og:site_name" content="PT Baraya Teknologi Indonesia" />`,
          `<meta property="og:title" content="${ogTitle}" />`,
          `<meta property="og:description" content="${ogDesc}" />`,
          `<meta property="og:image" content="https://barayateknologi.id/baraya-logo.png" />`,
          `<meta name="twitter:card" content="summary_large_image" />`,
          `<meta name="twitter:title" content="${ogTitle}" />`,
          `<meta name="twitter:description" content="${ogDesc}" />`,
          `<meta name="twitter:image" content="https://barayateknologi.id/baraya-logo.png" />`,
        ].join('\n    ');

        const html = cachedIndexHtml
          .replace(/<title>[\s\S]*?<\/title>/i, `<title>${ogTitle}</title>\n    ${ogTags}`)
          .replace(/href="\/favicon\.svg"/i, 'type="image/png" href="/baraya-logo.png"');
        return reply.type('text/html; charset=utf-8').send(html);
      }
      const cleanHost = host.split(':')[0];
      if (cleanHost === 'absenta.id' || cleanHost === 'www.absenta.id') {
        const ogTitle = customTitle || 'ABSENTA — Ekosistem Digitalisasi Sekolah Terpadu';
        const ogDesc =
          customDesc ||
          'Platform manajemen sekolah terpadu: Presensi Biometrik & Gerbang, Kurikulum Merdeka & Rapor, PKL & UKK SMK, Sarpras, BPBK, Portal Web .sch.id, dan Aplikasi Android.';
        const ogTags = [
          `<meta name="description" content="${ogDesc}" />`,
          `<meta property="og:type" content="website" />`,
          `<meta property="og:site_name" content="ABSENTA" />`,
          `<meta property="og:title" content="${ogTitle}" />`,
          `<meta property="og:description" content="${ogDesc}" />`,
          `<meta property="og:image" content="https://absenta.id/logo.png" />`,
          `<meta name="twitter:card" content="summary_large_image" />`,
          `<meta name="twitter:title" content="${ogTitle}" />`,
          `<meta name="twitter:description" content="${ogDesc}" />`,
          `<meta name="twitter:image" content="https://absenta.id/logo.png" />`,
        ].join('\n    ');

        const html = cachedIndexHtml.replace(
          /<title>[\s\S]*?<\/title>/i,
          `<title>${ogTitle}</title>\n    ${ogTags}`
        );
        return reply.type('text/html; charset=utf-8').send(html);
      }
      return reply.type('text/html; charset=utf-8').send(cachedIndexHtml);
    } catch {
      return reply.sendFile('index.html');
    }
  };

  // 3. Fallback routes for admin & member portal HTML files (React Single Page App)
  app.get('/', async (request, reply) => {
    return sendBrandAwareHtml(request, reply);
  });

  app.get('/admin', async (request, reply) => {
    return sendBrandAwareHtml(request, reply);
  });

  app.get('/admin/*', async (request, reply) => {
    return sendBrandAwareHtml(request, reply);
  });

  app.get('/login', async (request, reply) => {
    return sendBrandAwareHtml(request, reply, 'Masuk Client Area — EDUHOSTA');
  });

  app.get('/register', async (request, reply) => {
    return sendBrandAwareHtml(request, reply, 'Daftar Client Area — EDUHOSTA');
  });

  app.get('/d', async (request, reply) => {
    return sendBrandAwareHtml(request, reply);
  });

  app.get('/d/*', async (request, reply) => {
    return sendBrandAwareHtml(request, reply);
  });

  app.get('/portal', async (request, reply) => {
    return sendBrandAwareHtml(request, reply, 'Client Area & Tagihan SPJ — EDUHOSTA');
  });

  app.get('/portal/*', async (request, reply) => {
    return sendBrandAwareHtml(request, reply, 'Client Area & Tagihan SPJ — EDUHOSTA');
  });

  app.get('/client', async (request, reply) => {
    return sendBrandAwareHtml(request, reply, 'Client Area & Tagihan SPJ — EDUHOSTA');
  });

  app.get('/client/*', async (request, reply) => {
    return sendBrandAwareHtml(request, reply, 'Client Area & Tagihan SPJ — EDUHOSTA');
  });

  app.get('/verify', async (request, reply) => {
    return sendBrandAwareHtml(request, reply);
  });

  app.get('/pay/:invoiceNumber', async (request, reply) => {
    const { invoiceNumber } = request.params as { invoiceNumber: string };
    const host = String(request.headers['x-forwarded-host'] || request.headers.host || '').toLowerCase();
    const isEduHostaPay = host.includes('eduhosta') || String(invoiceNumber || '').toUpperCase().startsWith('INV-EDH-');
    const ogTitle = isEduHostaPay
      ? `Pembayaran Invoice ${invoiceNumber} — EDUHOSTA`
      : `Pembayaran Invoice ${invoiceNumber} — PT Baraya Teknologi Indonesia`;
    const ogDesc = isEduHostaPay
      ? `Link pembayaran resmi Virtual Account / QRIS untuk Invoice ${invoiceNumber}. Tanpa login, verifikasi otomatis, siap SPJ BOS/RKAS.`
      : `Link pembayaran resmi Virtual Account / QRIS untuk Invoice ${invoiceNumber}. Tanpa login, verifikasi otomatis, dilengkapi invoice PDF resmi ber-TTE.`;
    return sendBrandAwareHtml(request, reply, ogTitle, ogDesc);
  });

  app.get('/hotspot-portal', async (_request, reply) => {
    return reply.sendFile('hotspot-portal.html');
  });

  app.get('/h/:slug', async (_request, reply) => {
    return reply.sendFile('hotspot-portal.html');
  });

  // 4. Register route plugins
  app.register(licenseRoutes);
  app.register(adminRoutes);
  app.register(heartbeatRoutes);
  app.register(ticketsRoutes);
  app.register(riskAdminRoutes);
  app.register(analyticsAdminRoutes);
  app.register(revenueAdminRoutes);
  app.register(upgradeIntelligenceAdminRoutes);
  app.register(registerPortalRoutes);
  app.register(registerPublicPayRoutes);
  app.register(registerLegalPagesRoutes);
  app.register(skkniRoutes);
  app.register(ptnRoutes);
  app.register(sarprasCatalogRoutes);
  app.register(hotspotRoutes);

  return app;
}
