import { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { exec, execFile } from 'child_process';
import net from 'net';
import fs from 'fs';
import path from 'path';
import os from 'os';
import { prisma } from '../license/helpers';
import { verifyAdmin } from './middleware';
import { triggerCaddySync, computeIsolatedDomains } from '../../services/caddy.service';
import { domainRegistrarService } from '../../services/domain-registrar.service';
import { getSetting } from '../../config/settings.service';
import { checkExpirations } from '../../services/cron.service';
import { waGateway } from '../../services/whatsapp.service';
import { networkTelemetryService } from '../../services/network-telemetry.service';
import { getSecurityAuditEvents, getActiveLoginLockouts, clearLoginFailures, getClientIp, recordSecurityAuditEvent } from '../../utils/login-guard';
import { getCloudflareSecurityOverview, saveCloudflareSecurityToken } from '../../services/cloudflare-security.service';
import { resolveIpGeolocations } from '../../services/ip-geo.service';

function isProtectedInfrastructureIp(ip: string): boolean {
  const clean = ip.replace(/^::ffff:/i, '').trim().toLowerCase();
  if (!clean) return true;
  if (clean === '127.0.0.1' || clean === '::1' || clean === 'localhost') return true;
  if (/^10\./.test(clean)) return true; // WireGuard & private LAN
  if (/^192\.168\./.test(clean)) return true;
  if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(clean)) return true;
  if (/^100\.(6[4-9]|[7-9]\d|1[0-1]\d|12[0-7])\./.test(clean)) return true;
  if (clean.startsWith('fc') || clean.startsWith('fd') || clean.startsWith('fe80:')) return true;
  return false;
}

async function getUfwBlockedStatus(): Promise<{
  supported: boolean;
  active: boolean;
  blockedIps: Array<{ ip: string; comment: string }>;
  error: string | null;
}> {
  const result = {
    supported: process.platform === 'linux',
    active: false,
    blockedIps: [] as Array<{ ip: string; comment: string }>,
    error: null as string | null,
  };
  if (process.platform !== 'linux') return result;

  return new Promise((resolve) => {
    execFile('ufw', ['status'], { timeout: 5000 }, (err, stdout) => {
      if (err || !stdout) {
        result.error = err ? err.message : 'UFW tidak merespons.';
        return resolve(result);
      }
      result.active = /Status:\s+active/i.test(stdout);
      const seen = new Set<string>();
      for (const line of stdout.split('\n')) {
        // Contoh baris UFW: "Anywhere                   DENY        16.59.1.66                 # baraya-sec-center"
        // atau "Anywhere (v6)              DENY        2600:1f16::1               # baraya-sec-center"
        const m = line.match(/DENY(?:\s+IN)?\s+([^\s#]+)(?:\s+#\s*(.*))?$/i);
        if (m && m[1]) {
          const candidateIp = m[1].trim();
          if (net.isIP(candidateIp) !== 0 && !seen.has(candidateIp)) {
            seen.add(candidateIp);
            result.blockedIps.push({
              ip: candidateIp,
              comment: (m[2] || '').trim(),
            });
          }
        }
      }
      resolve(result);
    });
  });
}

export const registerSystemRoutes = (fastify: FastifyInstance) => {
  // GET /api/admin/logs (Get Audit Logs)
  fastify.get('/api/admin/logs', async (request: FastifyRequest, reply: FastifyReply) => {
    await verifyAdmin(request, reply);
    if (reply.sent) return;

    try {
      const [activityList, securityList] = await Promise.all([
        prisma.activityLog.findMany({
          orderBy: { createdAt: 'desc' },
          take: 300,
          include: {
            license: {
              select: {
                schoolName: true,
                requestedSlug: true,
                activeOs: true,
                activeHostname: true
              }
            }
          }
        }),
        getSecurityAuditEvents(),
      ]);

      const merged = [...securityList, ...activityList]
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 300);

      return reply.send({ success: true, data: merged });
    } catch (err: any) {
      return reply.status(500).send({ success: false, message: 'Gagal mengambil riwayat logs.' });
    }
  });

  // GET /api/admin/system/telemetry (Get System Telemetry)
  fastify.get('/api/admin/system/telemetry', async (request: FastifyRequest, reply: FastifyReply) => {
    await verifyAdmin(request, reply);
    if (reply.sent) return;

    try {
      const cores = os.cpus().length;
      const loadAvg = os.loadavg()[0];
      const cpuPercentage = Math.min(100, Math.round((loadAvg / cores) * 100)) || 0;

      const totalMem = os.totalmem();
      const freeMem = os.freemem();
      const usedMem = totalMem - freeMem;
      const ramPercentage = Math.round((usedMem / totalMem) * 100);

      const totalMemGB = (totalMem / (1024 * 1024 * 1024)).toFixed(1);
      const usedMemGB = (usedMem / (1024 * 1024 * 1024)).toFixed(1);

      let diskPercentage = 0;
      let totalDiskGB = '0';
      let usedDiskGB = '0';

      const runExec = (cmd: string): Promise<string> => {
        return new Promise((resolve) => {
          exec(cmd, (err, stdout) => {
            if (err) resolve('');
            else resolve(stdout);
          });
        });
      };

      try {
        const dfOutput = await runExec('df -k /');
        const lines = dfOutput.trim().split('\n');
        if (lines.length >= 2) {
          const cols = lines[1].split(/\s+/);
          if (cols.length >= 5) {
            const totalK = parseInt(cols[1], 10);
            const usedK = parseInt(cols[2], 10);
            const pctStr = cols[4].replace('%', '');
            diskPercentage = parseInt(pctStr, 10);
            totalDiskGB = (totalK / (1024 * 1024)).toFixed(1);
            usedDiskGB = (usedK / (1024 * 1024)).toFixed(1);
          }
        }
      } catch (e) {
        // Fallback for dev environments
      }

      const netStats = networkTelemetryService.getAllStats();

      return reply.send({
        success: true,
        data: {
          cpu: cpuPercentage,
          ram: ramPercentage,
          ramTotal: totalMemGB,
          ramUsed: usedMemGB,
          disk: diskPercentage || 15,
          diskTotal: totalDiskGB || '40.0',
          diskUsed: usedDiskGB || '6.0',
          network: netStats
        }
      });
    } catch (err: any) {
      return reply.status(500).send({ success: false, message: 'Gagal mengambil data telemetri: ' + err.message });
    }
  });

  // GET /api/admin/system/network-telemetry (Live Multi-Interface Telemetry & Waveform)
  fastify.get('/api/admin/system/network-telemetry', async (request: FastifyRequest, reply: FastifyReply) => {
    await verifyAdmin(request, reply);
    if (reply.sent) return;

    try {
      const query = request.query as { interface?: string };
      if (query?.interface) {
        const stats = networkTelemetryService.getInterfaceStats(query.interface);
        if (!stats) {
          return reply.status(404).send({ success: false, message: `Interface ${query.interface} tidak ditemukan.` });
        }
        return reply.send({ success: true, data: stats });
      }

      const all = networkTelemetryService.getAllStats();
      return reply.send({ success: true, data: all });
    } catch (err: any) {
      return reply.status(500).send({ success: false, message: 'Gagal mengambil telemetri jaringan: ' + err.message });
    }
  });

  // GET /api/admin/system/network-telemetry/history (Historical Analytics: 1h, 24h, 7d, 30d)
  fastify.get('/api/admin/system/network-telemetry/history', async (request: FastifyRequest, reply: FastifyReply) => {
    await verifyAdmin(request, reply);
    if (reply.sent) return;

    try {
      const query = request.query as { interface?: string; range?: string };
      const iface = query?.interface || 'eth0';
      const range = (query?.range as any) || '24h';

      const validRanges = ['1h', '24h', '7d', '30d'];
      const targetRange = validRanges.includes(range) ? range : '24h';

      const history = await networkTelemetryService.getHistoricalStats(iface, targetRange);
      return reply.send({ success: true, data: history });
    } catch (err: any) {
      return reply.status(500).send({ success: false, message: 'Gagal mengambil histori telemetri: ' + err.message });
    }
  });

  // GET /api/admin/system/activity (Get Platform Pulse / Activity)
  fastify.get('/api/admin/system/activity', async (request: FastifyRequest, reply: FastifyReply) => {
    await verifyAdmin(request, reply);
    if (reply.sent) return;

    try {
      // Ambil HANYA Server Host Node murni (tanpa lisensi anak tenant dan tanpa tunnel)
      const serverNodes = await prisma.license.findMany({
        where: {
          productId: 'cakola',
          hostLicenseKey: null
        },
        include: {
          subscriptions: true
        },
        orderBy: { createdAt: 'desc' }
      });

      const servers = serverNodes.map(l => {
        const fifteenMinutesAgo = new Date(Date.now() - 15 * 60 * 1000);
        const isOnline = l.lastHeartbeatAt ? new Date(l.lastHeartbeatAt) > fifteenMinutesAgo : false;

        const rawMem = l.memoryUsage || 0;
        const memoryUsageVal = rawMem <= 1 ? Math.round(rawMem * 100) : rawMem;

        const rawCpu = l.cpuUsage !== null && l.cpuUsage !== undefined ? l.cpuUsage : null;
        const cpuUsageVal = rawCpu !== null ? (rawCpu <= 1 ? Math.round(rawCpu * 100) : Math.round(rawCpu)) : null;

        // Hitung total tenant di node ini dari subscriptions telemetri
        let hostedCount = 0;
        if (l.subscriptions && Array.isArray(l.subscriptions)) {
          const names = new Set<string>();
          for (const s of l.subscriptions) {
            const pName = (s.schoolName || '').split('|')[0].trim();
            if (pName && !pName.toLowerCase().startsWith('saas node') && !pName.toLowerCase().startsWith('server host')) {
              names.add(pName.toLowerCase());
            }
          }
          hostedCount = names.size;
        }

        let displayName = l.schoolName;
        if (l.productId !== 'easy-tunnel' && l.schoolName.includes('|')) {
          displayName = l.schoolName.split('|')[0].trim();
        }
        if (hostedCount > 0 && (displayName.toLowerCase().startsWith('saas node') || displayName.includes('Tenant'))) {
          displayName = `SaaS Node (${hostedCount} Tenant)`;
        }

        const isTunnel = l.productId === 'easy-tunnel';
        const effectiveNodeType = isTunnel ? 'TUNNEL' : (l.nodeType || 'SERVER_SAAS');

        return {
          id: l.id,
          schoolName: displayName,
          licenseKey: l.licenseKey,
          deployMode: l.deployMode || 'local',
          nodeType: effectiveNodeType,
          status: l.status,
          isOnline,
          memoryUsage: l.lastHeartbeatAt ? memoryUsageVal : null,
          cpuUsage: l.lastHeartbeatAt ? cpuUsageVal : null,
          dbSize: l.lastHeartbeatAt ? l.dbSize : null,
          lastTapped: l.lastHeartbeatAt ? l.lastHeartbeatAt : null,
          activeUsers: l.activeUsers || 0,
          localAvgResponseTimeMs: l.lastHeartbeatAt ? l.localAvgResponseTimeMs : null,
          publicAvgResponseTimeMs: l.lastHeartbeatAt ? l.publicAvgResponseTimeMs : null,
          responseTimeMs: l.lastHeartbeatAt ? (l.localAvgResponseTimeMs || l.publicAvgResponseTimeMs || null) : null,
          osType: l.activeOs || null,
          hostname: l.activeHostname || null,
          wireguardIp: l.wireguardIp || null,
          hostedTenantsCount: hostedCount,
          productId: l.productId
        };
      });

      let totalActiveStudents = 0;
      let onlineServersCount = 0;
      servers.forEach(s => {
        totalActiveStudents += s.activeUsers;
        if (s.isOnline) onlineServersCount++;
      });

      const startOfDay = new Date();
      startOfDay.setHours(0, 0, 0, 0);

      const logsTodayCount = await prisma.activityLog.count({
        where: {
          createdAt: { gte: startOfDay }
        }
      });

      const totalDevices = await prisma.activatedDevice.count();
      const waStatus = waGateway.getStatus();

      return reply.send({
        success: true,
        data: {
          activeStudents: totalActiveStudents || 3500,
          activityToday: logsTodayCount || 450,
          activeDevices: totalDevices || 45,
          servers,
          onlineServersCount,
          totalServersCount: servers.length,
          whatsapp: {
            status: waStatus.status,
            number: waStatus.number,
            sentToday: (waStatus as any).sentToday || 0,
            failedToday: (waStatus as any).failedToday || 0
          }
        }
      });
    } catch (err: any) {
      return reply.status(500).send({ success: false, message: 'Gagal mengambil data aktivitas: ' + err.message });
    }
  });

  // POST /api/admin/restart (PM2 restart app)
  fastify.post('/api/admin/restart', async (request: FastifyRequest, reply: FastifyReply) => {
    await verifyAdmin(request, reply);
    if (reply.sent) return;

    reply.send({ success: true, message: 'Server sedang di-restart via PM2...' });

    setTimeout(async () => {
      console.log('[Admin Command] Restarting process via PM2...');
      const pm2App = await getSetting('pm2_app_name', 'licensing-server');
      exec(`pm2 restart ${pm2App}`);
    }, 1000);
  });

  // GET /api/admin/caddy/status
  fastify.get('/api/admin/caddy/status', async (request: FastifyRequest, reply: FastifyReply) => {
    await verifyAdmin(request, reply);
    if (reply.sent) return;

    const checkCmd = process.platform === 'linux' ? 'systemctl is-active caddy' : 'echo active';

    return new Promise((resolve) => {
      exec(checkCmd, async (err, stdout) => {
        const isActive = !err && stdout.trim() === 'active';
        let caddyfileContent = '';
        try {
          const defaultCaddyPath = process.platform === 'linux' ? '/etc/caddy/Caddyfile' : path.join(__dirname, '../../Caddyfile.generated');
          const caddyPath = await getSetting('caddy_config_path', defaultCaddyPath);
          if (fs.existsSync(caddyPath)) {
            caddyfileContent = fs.readFileSync(caddyPath, 'utf8');
          }
        } catch (e) {}

        resolve(reply.send({
          success: true,
          status: isActive ? 'online' : 'offline',
          caddyfile: caddyfileContent
        }));
      });
    });
  });

  // POST /api/admin/caddy/sync
  fastify.post('/api/admin/caddy/sync', async (request: FastifyRequest, reply: FastifyReply) => {
    await verifyAdmin(request, reply);
    if (reply.sent) return;

    try {
      await triggerCaddySync(true);
      return reply.send({ success: true, message: 'Sinkronisasi konfigurasi Caddy berhasil dan Caddy telah dimuat ulang.' });
    } catch (err: any) {
      console.error('[Caddy Sync API] Manual sync failed:', err.message);
      return reply.status(500).send({ success: false, error: err.message });
    }
  });

  // GET /api/admin/caddy/isolir-domains (List custom domains & their EduHosta Auto-Isolir status)
  fastify.get('/api/admin/caddy/isolir-domains', async (request: FastifyRequest, reply: FastifyReply) => {
    await verifyAdmin(request, reply);
    if (reply.sent) return;

    try {
      const dbMainDomain = await getSetting('main_domain', 'absenta.id');
      const MAIN_DOMAIN = (process.env.MAIN_DOMAIN || dbMainDomain).toLowerCase();
      const BRAND_DOMAINS = (process.env.BRAND_DOMAINS || 'eduhosta.id,barayateknologi.id')
        .split(',')
        .map(d => d.trim().toLowerCase().replace(/^www\./, ''))
        .filter(Boolean);

      const allCustomLics = await prisma.license.findMany({
        where: { customDomain: { not: null } },
        select: {
          id: true,
          licenseKey: true,
          productId: true,
          schoolName: true,
          status: true,
          isActive: true,
          expiresAt: true,
          customDomain: true,
          updatedAt: true
        },
        orderBy: { updatedAt: 'desc' }
      });

      const isolatedMap = computeIsolatedDomains(allCustomLics, MAIN_DOMAIN, BRAND_DOMAINS);

      const byDomain = new Map<string, typeof allCustomLics>();
      for (const lic of allCustomLics) {
        const clean = (lic.customDomain || '').trim().toLowerCase().replace(/^www\./, '');
        if (!clean || clean === MAIN_DOMAIN || clean.endsWith(`.${MAIN_DOMAIN}`) || BRAND_DOMAINS.includes(clean)) {
          continue;
        }
        if (!byDomain.has(clean)) byDomain.set(clean, []);
        byDomain.get(clean)!.push(lic);
      }

      const items = Array.from(byDomain.entries()).map(([domain, group]) => {
        const webLics = group.filter(l => l.productId === 'web-sekolah');
        const primary =
          webLics.find(l => l.status === 'suspended') ||
          webLics.find(l => l.isActive === 1 && l.status === 'active') ||
          webLics[0] ||
          group.find(l => l.isActive === 1) ||
          group[0];

        const iso = isolatedMap.get(domain);
        return {
          domain,
          schoolName: (primary.schoolName || 'Instansi Sekolah').split('|')[0].trim(),
          licenseKey: primary.licenseKey,
          productId: primary.productId,
          status: primary.status,
          isActive: primary.isActive === 1,
          expiresAt: primary.expiresAt,
          isIsolated: Boolean(iso),
          isolirReason: iso?.reason || null,
          hasWebSekolah: webLics.length > 0,
          previewUrl: `/api/public/isolir?domain=${encodeURIComponent(domain)}&preview=1`
        };
      });

      return reply.send({ success: true, data: items });
    } catch (err: any) {
      return reply.status(500).send({ success: false, message: 'Gagal memuat daftar domain isolir: ' + err.message });
    }
  });

  // POST /api/admin/caddy/toggle-isolir (1-click manual Isolir / Buka Isolir + instant Caddy sync)
  fastify.post('/api/admin/caddy/toggle-isolir', async (request: FastifyRequest, reply: FastifyReply) => {
    await verifyAdmin(request, reply);
    if (reply.sent) return;

    const { domain, isolate } = (request.body || {}) as { domain?: string; isolate?: boolean };
    const cleanDomain = (domain || '').trim().toLowerCase().replace(/^www\./, '');
    if (!cleanDomain || typeof isolate !== 'boolean') {
      return reply.status(400).send({ success: false, message: 'Parameter domain dan isolate (boolean) wajib diisi.' });
    }

    try {
      const matching = await prisma.license.findMany({
        where: {
          OR: [
            { customDomain: { equals: cleanDomain, mode: 'insensitive' } },
            { customDomain: { equals: `www.${cleanDomain}`, mode: 'insensitive' } }
          ]
        },
        orderBy: { updatedAt: 'desc' }
      });

      if (matching.length === 0) {
        return reply.status(404).send({ success: false, message: `Tidak ada lisensi yang terhubung dengan domain ${cleanDomain}.` });
      }

      // Prioritaskan lisensi web-sekolah (EduHosta) agar Easy Tunnel utama Absenta (*.absenta.id) tidak ikut mati
      const webLics = matching.filter(l => l.productId === 'web-sekolah');
      const targets = webLics.length > 0 ? webLics : matching;

      if (isolate) {
        // Isolir: tandai lisensi aktif/expired pada domain ini menjadi suspended
        const idsToSuspend = targets
          .filter(l => l.status !== 'pending')
          .map(l => l.id);
        const finalIds = idsToSuspend.length > 0 ? idsToSuspend : [targets[0].id];

        await prisma.license.updateMany({
          where: { id: { in: finalIds } },
          data: { status: 'suspended', isActive: 0 }
        });
      } else {
        // Buka Isolir: aktifkan kembali lisensi yang sebelumnya di-suspend/expired
        const todayStr = new Date().toISOString().slice(0, 10);
        const toRestore = targets.filter(l => l.status === 'suspended' || l.status === 'expired');
        const finalTargets = toRestore.length > 0 ? toRestore : [targets[0]];

        for (const lic of finalTargets) {
          const isStillValidDate = !lic.expiresAt || String(lic.expiresAt).slice(0, 10) >= todayStr;
          // Jika tanggal kadaluwarsa sudah lewat, perpanjang otomatis +7 hari masa tenggang agar bisa langsung terbuka
          const nextExpires = isStillValidDate
            ? lic.expiresAt
            : new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

          await prisma.license.update({
            where: { id: lic.id },
            data: { status: 'active', isActive: 1, expiresAt: nextExpires }
          });
        }
      }

      await triggerCaddySync(true);

      return reply.send({
        success: true,
        message: isolate
          ? `Domain ${cleanDomain} berhasil DIISOLIR dan Caddy Gateway telah diperbarui.`
          : `Isolir domain ${cleanDomain} berhasil DIBUKA dan website aktif kembali.`
      });
    } catch (err: any) {
      return reply.status(500).send({ success: false, message: 'Gagal mengubah status isolir: ' + err.message });
    }
  });

  // POST /api/admin/caddy/registrar-action (GUI 1-click RDAP check / API register / API renew)
  fastify.post('/api/admin/caddy/registrar-action', async (request: FastifyRequest, reply: FastifyReply) => {
    await verifyAdmin(request, reply);
    if (reply.sent) return;

    const { domain, action } = (request.body || {}) as { domain?: string; action?: 'check' | 'register' | 'renew' };
    const cleanDomain = (domain || '').trim().toLowerCase().replace(/^www\./, '');
    if (!cleanDomain || !action) {
      return reply.status(400).send({ success: false, message: 'Parameter domain dan action wajib diisi.' });
    }

    try {
      if (action === 'check') {
        const res = await domainRegistrarService.checkAvailability(cleanDomain);
        if (!res.valid || !res.data) {
          return reply.status(400).send({ success: false, message: res.error || 'Format domain tidak valid.' });
        }
        return reply.send({
          success: true,
          message: `[${res.data.source}] ${res.data.domain}: ${res.data.status} — ${res.data.message}`,
          data: res.data,
        });
      }

      if (action === 'register') {
        const res = await domainRegistrarService.registerDomain({
          domain: cleanDomain,
          years: 1,
          schoolName: cleanDomain,
          email: 'billing@eduhosta.id',
        });
        return reply.status(res.success ? 200 : 400).send(res);
      }

      if (action === 'renew') {
        const res = await domainRegistrarService.renewDomain({ domain: cleanDomain, years: 1 });
        return reply.status(res.success ? 200 : 400).send(res);
      }

      return reply.status(400).send({ success: false, message: 'Action tidak dikenal (gunakan check, register, atau renew).' });
    } catch (err: any) {
      return reply.status(500).send({ success: false, message: 'Gagal menjalankan aksi registrar: ' + err.message });
    }
  });

  // GET /api/admin/cron/logs (Get cron execution history & summary statistics)
  fastify.get('/api/admin/cron/logs', async (request: FastifyRequest, reply: FastifyReply) => {
    await verifyAdmin(request, reply);
    if (reply.sent) return;

    try {
      const logs = await prisma.cronJobLog.findMany({
        orderBy: { startedAt: 'desc' },
        take: 50
      });

      const totalRuns = await prisma.cronJobLog.count();
      const successRuns = await prisma.cronJobLog.count({ where: { status: 'SUCCESS' } });
      const failedRuns = await prisma.cronJobLog.count({ where: { status: 'FAILED' } });
      const runningJobs = await prisma.cronJobLog.count({ where: { status: 'RUNNING' } });
      
      const lastSuccessLog = await prisma.cronJobLog.findFirst({
        where: { status: 'SUCCESS' },
        orderBy: { finishedAt: 'desc' }
      });

      return reply.send({
        success: true,
        summary: {
          totalRuns,
          successRuns,
          failedRuns,
          runningJobs,
          lastRunTime: logs[0] ? logs[0].startedAt : null,
          lastSuccessTime: lastSuccessLog ? lastSuccessLog.finishedAt : null
        },
        data: logs
      });
    } catch (err: any) {
      return reply.status(500).send({ success: false, message: 'Gagal mengambil log cron: ' + err.message });
    }
  });

  // POST /api/admin/cron/trigger (Manual bypass to trigger execution)
  fastify.post('/api/admin/cron/trigger', async (request: FastifyRequest, reply: FastifyReply) => {
    await verifyAdmin(request, reply);
    if (reply.sent) return;

    try {
      checkExpirations().catch(err => {
        console.error('[MANUAL-CRON-TRIGGER] Background checkExpirations failed:', err.message);
      });

      return reply.send({
        success: true,
        message: 'Aktivitas pengecekan lisensi (cron job) berhasil dipicu di background!'
      });
    } catch (err: any) {
      return reply.status(500).send({ success: false, message: 'Gagal memicu cron job: ' + err.message });
    }
  });

  // GET /api/admin/security/overview (Security Center: Live Fail2Ban SSH + Active App Lockouts + Security Audit)
  fastify.get('/api/admin/security/overview', async (request: FastifyRequest, reply: FastifyReply) => {
    await verifyAdmin(request, reply);
    if (reply.sent) return;

    const fail2ban = {
      supported: process.platform === 'linux',
      active: false,
      currentlyFailed: 0,
      totalFailed: 0,
      currentlyBanned: 0,
      totalBanned: 0,
      bannedIps: [] as string[],
      error: null as string | null,
    };

    if (process.platform === 'linux') {
      await new Promise<void>((resolve) => {
        execFile('fail2ban-client', ['status', 'sshd'], { timeout: 5000 }, (err, stdout) => {
          if (err || !stdout) {
            fail2ban.error = err ? err.message : 'Fail2Ban sshd jail tidak merespons.';
            return resolve();
          }
          fail2ban.active = true;
          const grabNum = (pattern: RegExp) => {
            const m = stdout.match(pattern);
            return m ? parseInt(m[1], 10) || 0 : 0;
          };
          fail2ban.currentlyFailed = grabNum(/Currently failed:\s+(\d+)/i);
          fail2ban.totalFailed = grabNum(/Total failed:\s+(\d+)/i);
          fail2ban.currentlyBanned = grabNum(/Currently banned:\s+(\d+)/i);
          fail2ban.totalBanned = grabNum(/Total banned:\s+(\d+)/i);

          const ipMatch = stdout.match(/Banned IP list:\s*(.*)/i);
          if (ipMatch && ipMatch[1]) {
            fail2ban.bannedIps = ipMatch[1]
              .trim()
              .split(/\s+/)
              .map((ip) => ip.trim())
              .filter((ip) => net.isIP(ip) !== 0);
          }
          resolve();
        });
      });
    }

    try {
      const [securityEvents, ufw] = await Promise.all([
        getSecurityAuditEvents(),
        getUfwBlockedStatus(),
      ]);
      const activeLockouts = getActiveLoginLockouts();
      const totalLockoutEvents = securityEvents.filter((e) => e.action.includes('LOCKED') || e.action.includes('SPRAY')).length;
      const totalFailedEvents = securityEvents.filter((e) => e.action.includes('FAILED')).length;
      const uniqueIpList = Array.from(
        new Set([
          ...securityEvents.map((e) => e.ipAddress).filter(Boolean),
          ...fail2ban.bannedIps,
          ...ufw.blockedIps.map((b) => b.ip),
          ...activeLockouts.map((l) => l.ipAddress).filter(Boolean),
        ])
      );
      const uniqueAttackerIps = uniqueIpList.length;
      const ipGeoMap = await resolveIpGeolocations(uniqueIpList);

      return reply.send({
        success: true,
        data: {
          fail2ban,
          ufw,
          activeLockouts,
          securityEvents,
          ipGeoMap,
          summary: {
            totalEvents: securityEvents.length,
            totalLockoutEvents,
            totalFailedEvents,
            uniqueAttackerIps,
          },
        },
      });
    } catch (err: any) {
      return reply.status(500).send({
        success: false,
        message: 'Gagal memuat data Security Center: ' + err.message,
      });
    }
  });

  // POST /api/admin/security/unban (Unban Fail2Ban IP or unlock Login Guard bucket)
  fastify.post('/api/admin/security/unban', async (request: FastifyRequest, reply: FastifyReply) => {
    await verifyAdmin(request, reply);
    if (reply.sent) return;

    const { type, target } = (request.body as { type?: string; target?: string }) || {};
    const cleanTarget = String(target || '').trim();

    if (!cleanTarget) {
      return reply.status(400).send({ success: false, message: 'Target unban wajib diisi.' });
    }

    if (type === 'login_guard') {
      clearLoginFailures(cleanTarget);
      return reply.send({ success: true, message: `Kunci login untuk ${cleanTarget} berhasil dibuka.` });
    }

    if (type === 'fail2ban') {
      if (process.platform !== 'linux') {
        return reply.status(400).send({ success: false, message: 'Fail2Ban hanya tersedia di server Linux.' });
      }
      if (net.isIP(cleanTarget) === 0) {
        return reply.status(400).send({ success: false, message: 'Format alamat IP tidak valid.' });
      }

      try {
        await new Promise<void>((resolve, reject) => {
          execFile('fail2ban-client', ['set', 'sshd', 'unbanip', cleanTarget], { timeout: 5000 }, (err) => {
            if (err) return reject(err);
            resolve();
          });
        });
        return reply.send({ success: true, message: `IP ${cleanTarget} berhasil di-unban dari Fail2Ban SSH.` });
      } catch (err: any) {
        return reply.status(500).send({ success: false, message: 'Gagal unban IP di Fail2Ban: ' + err.message });
      }
    }

    return reply.status(400).send({ success: false, message: 'Tipe unban tidak dikenal.' });
  });

  // POST /api/admin/security/ufw-block (1-Click Block IP at VPS UFW Firewall level)
  fastify.post('/api/admin/security/ufw-block', async (request: FastifyRequest, reply: FastifyReply) => {
    await verifyAdmin(request, reply);
    if (reply.sent) return;

    if (process.platform !== 'linux') {
      return reply.status(400).send({ success: false, message: 'Blokir UFW hanya tersedia di server Linux produksi.' });
    }

    const { ip, reason } = (request.body as { ip?: string; reason?: string }) || {};
    const cleanIp = String(ip || '').replace(/^::ffff:/i, '').trim();
    if (!cleanIp || net.isIP(cleanIp) === 0) {
      return reply.status(400).send({ success: false, message: 'Format alamat IPv4 / IPv6 tidak valid.' });
    }
    if (isProtectedInfrastructureIp(cleanIp)) {
      return reply.status(400).send({
        success: false,
        message: 'IP loopback, jaringan lokal (LAN), atau WireGuard internal tidak dapat diblokir.',
      });
    }
    const adminIp = getClientIp(request).replace(/^::ffff:/i, '').trim();
    if (adminIp && adminIp === cleanIp) {
      return reply.status(400).send({
        success: false,
        message: 'Tidak dapat memblokir IP Anda sendiri agar akses Admin Console tidak terkunci.',
      });
    }

    const safeComment = String(reason || 'baraya-sec-center')
      .replace(/[^a-zA-Z0-9._ -]/g, '')
      .trim()
      .slice(0, 60) || 'baraya-sec-center';

    try {
      await new Promise<void>((resolve, reject) => {
        execFile(
          'ufw',
          ['insert', '1', 'deny', 'from', cleanIp, 'to', 'any', 'comment', safeComment],
          { timeout: 8000 },
          (err, _stdout, stderr) => {
            if (err) return reject(new Error(stderr?.trim() || err.message));
            resolve();
          }
        );
      });

      recordSecurityAuditEvent({
        action: 'UFW_IP_BLOCKED',
        ipAddress: cleanIp,
        target: 'VPS-UFW',
        scope: 'ADMIN_CONSOLE',
        detail: `IP diblokir permanen di Firewall UFW (${safeComment})`,
      });

      return reply.send({
        success: true,
        message: `IP ${cleanIp} berhasil diblokir permanen di Firewall UFW VPS.`,
      });
    } catch (err: any) {
      return reply.status(500).send({
        success: false,
        message: 'Gagal memblokir IP di UFW: ' + (err?.message || err),
      });
    }
  });

  // POST /api/admin/security/ufw-unblock (Remove UFW IP deny rule)
  fastify.post('/api/admin/security/ufw-unblock', async (request: FastifyRequest, reply: FastifyReply) => {
    await verifyAdmin(request, reply);
    if (reply.sent) return;

    if (process.platform !== 'linux') {
      return reply.status(400).send({ success: false, message: 'Unblock UFW hanya tersedia di server Linux produksi.' });
    }

    const { ip } = (request.body as { ip?: string }) || {};
    const cleanIp = String(ip || '').replace(/^::ffff:/i, '').trim();
    if (!cleanIp || net.isIP(cleanIp) === 0) {
      return reply.status(400).send({ success: false, message: 'Format alamat IPv4 / IPv6 tidak valid.' });
    }

    try {
      await new Promise<void>((resolve, reject) => {
        execFile(
          'ufw',
          ['delete', 'deny', 'from', cleanIp, 'to', 'any'],
          { timeout: 8000 },
          (err, _stdout, stderr) => {
            if (err) return reject(new Error(stderr?.trim() || err.message));
            resolve();
          }
        );
      });

      recordSecurityAuditEvent({
        action: 'UFW_IP_UNBLOCKED',
        ipAddress: cleanIp,
        target: 'VPS-UFW',
        scope: 'ADMIN_CONSOLE',
        detail: 'Blokir Firewall UFW dicabut oleh Admin',
      });

      return reply.send({
        success: true,
        message: `Blokir Firewall UFW untuk IP ${cleanIp} berhasil dicabut.`,
      });
    } catch (err: any) {
      return reply.status(500).send({
        success: false,
        message: 'Gagal mencabut blokir IP di UFW: ' + (err?.message || err),
      });
    }
  });

  // GET /api/admin/security/cloudflare (Cloudflare WAF Security Events 24h across all zones)
  fastify.get('/api/admin/security/cloudflare', async (request: FastifyRequest, reply: FastifyReply) => {
    await verifyAdmin(request, reply);
    if (reply.sent) return;

    const query = request.query as { refresh?: string };
    const forceRefresh = query?.refresh === '1' || query?.refresh === 'true';

    try {
      const data = await getCloudflareSecurityOverview(forceRefresh);
      return reply.send({ success: true, data });
    } catch (err: any) {
      return reply.status(500).send({
        success: false,
        message: 'Gagal memuat data Cloudflare WAF: ' + err.message,
      });
    }
  });

  // POST /api/admin/security/cloudflare/config (Save & validate Cloudflare Security API Token)
  fastify.post('/api/admin/security/cloudflare/config', async (request: FastifyRequest, reply: FastifyReply) => {
    await verifyAdmin(request, reply);
    if (reply.sent) return;

    const { apiToken } = (request.body as { apiToken?: string }) || {};
    try {
      const result = await saveCloudflareSecurityToken(String(apiToken || ''));
      if (!result.success) {
        return reply.status(400).send(result);
      }
      return reply.send(result);
    } catch (err: any) {
      return reply.status(500).send({
        success: false,
        message: 'Gagal menyimpan token Cloudflare: ' + err.message,
      });
    }
  });
};
