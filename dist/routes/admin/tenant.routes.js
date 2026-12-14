"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerTenantRoutes = void 0;
const crypto_1 = __importDefault(require("crypto"));
const helpers_1 = require("../license/helpers");
const middleware_1 = require("./middleware");
const caddy_service_1 = require("../../services/caddy.service");
const settings_service_1 = require("../../config/settings.service");
const whatsapp_service_1 = require("../../services/whatsapp.service");
const logger_1 = require("../../utils/logger");
const registerTenantRoutes = (fastify) => {
    // GET /api/admin/tenants (List active tenants with modules and schools)
    fastify.get('/api/admin/tenants', async (request, reply) => {
        await (0, middleware_1.verifyAdmin)(request, reply);
        if (reply.sent)
            return;
        try {
            const [list, subscriptions, paidInvoices] = await Promise.all([
                helpers_1.prisma.license.findMany({
                    include: {
                        activatedDevices: true
                    },
                    orderBy: { createdAt: 'desc' }
                }),
                helpers_1.prisma.subscription.findMany({
                    where: { status: 'active' },
                    select: { licenseId: true, productId: true, schoolName: true }
                }),
                helpers_1.prisma.invoice.findMany({
                    where: { status: { in: ['paid', 'PAID'] } },
                    select: { licenseId: true }
                })
            ]);
            const paidLicenseIds = new Set(paidInvoices.map(inv => inv.licenseId));
            const subscriptionMap = new Map();
            for (const sub of subscriptions) {
                if (!subscriptionMap.has(sub.licenseId)) {
                    subscriptionMap.set(sub.licenseId, []);
                }
                const parts = sub.schoolName.split('|');
                subscriptionMap.get(sub.licenseId).push({
                    productId: sub.productId,
                    name: parts[0].trim(),
                    subdomain: parts[1] ? parts[1].trim() : null
                });
            }
            const enrichedTenants = list.map(t => {
                const licenseSubs = subscriptionMap.get(t.id) || [];
                const seen = new Set();
                const uniqueSchools = [];
                for (const s of licenseSubs) {
                    if (!s.name || seen.has(s.name))
                        continue;
                    seen.add(s.name);
                    uniqueSchools.push({ name: s.name, subdomain: s.subdomain });
                }
                const modules = licenseSubs.map(s => s.productId);
                const isTrial = !paidLicenseIds.has(t.id);
                return {
                    id: t.id,
                    name: t.schoolName,
                    schoolName: t.schoolName,
                    domain_or_slug: t.requestedSlug,
                    requestedSlug: t.requestedSlug,
                    license_key: t.licenseKey,
                    licenseKey: t.licenseKey,
                    created_at: t.createdAt,
                    createdAt: t.createdAt,
                    isActive: t.isActive,
                    status: t.status,
                    is_trial: isTrial,
                    productId: (0, helpers_1.normalizeProductId)(t.productId),
                    nodeType: t.nodeType,
                    hostLicenseKey: t.hostLicenseKey,
                    principalName: t.principalName,
                    principalNip: t.principalNip,
                    schoolAddress: t.schoolAddress,
                    npsn: t.npsn,
                    custom_domain: t.customDomain,
                    lastHeartbeatAt: t.lastHeartbeatAt,
                    deployMode: t.deployMode,
                    wireguardIp: t.wireguardIp,
                    activeUsers: t.activeUsers,
                    dbSize: t.dbSize,
                    memoryUsage: t.memoryUsage,
                    lastTapped: t.lastTapped,
                    hostname: t.activeHostname,
                    osType: t.activeOs,
                    modules: modules,
                    schools: uniqueSchools.length > 0 ? uniqueSchools : [{ name: t.schoolName, subdomain: t.requestedSlug || null }],
                    activeDevices: t.activatedDevices.length,
                    activatedDevices: t.activatedDevices.map(d => ({
                        id: d.id,
                        deviceId: d.deviceId,
                        activatedAt: d.activatedAt.toISOString()
                    })),
                    license_details: {
                        status: t.status,
                        expires_at: t.expiresAt,
                        is_active: t.isActive
                    }
                };
            });
            return reply.send({ success: true, count: enrichedTenants.length, data: enrichedTenants });
        }
        catch (err) {
            return reply.status(500).send({ success: false, message: 'Gagal mengambil daftar tenant: ' + err.message });
        }
    });
    // POST /api/admin/tenants (Manual tenant/school registration - frontend compatibility)
    fastify.post('/api/admin/tenants', async (request, reply) => {
        await (0, middleware_1.verifyAdmin)(request, reply);
        if (reply.sent)
            return;
        const { schoolName, requestedSlug, packageId, licenseKey, nodeType, deployMode, deviceLimit, isUnlimited, expiresAt, planId } = request.body;
        if (!schoolName) {
            return reply.status(400).send({ success: false, message: 'Nama server / sekolah wajib diisi.' });
        }
        try {
            const targetProductId = (0, helpers_1.normalizeProductId)(packageId || 'cakola');
            const product = await helpers_1.prisma.product.findUnique({ where: { id: targetProductId } });
            if (!product) {
                return reply.status(404).send({ success: false, message: `Produk ${targetProductId} tidak ditemukan.` });
            }
            const generateKey = (prefix) => {
                const rand = crypto_1.default.randomBytes(8).toString('hex').toUpperCase();
                return `${prefix}-${rand.slice(0, 4)}-${rand.slice(4, 8)}-${rand.slice(8, 12)}`;
            };
            let key = (licenseKey || '').trim().toUpperCase();
            if (key) {
                const existingKey = await helpers_1.prisma.license.findUnique({ where: { licenseKey: key } });
                if (existingKey) {
                    return reply.status(400).send({
                        success: false,
                        message: `License key ${key} sudah terdaftar di database Server Lisensi.`
                    });
                }
            }
            else {
                key = generateKey(product.prefix);
            }
            // Default expired 1 tahun jika tidak ditentukan
            const defaultExpires = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
            const effectiveExpires = expiresAt || defaultExpires;
            const effectiveNodeType = nodeType || 'SERVER_ONPREMISE';
            const effectiveDeployMode = deployMode || (effectiveNodeType === 'SERVER_SAAS' ? 'saas' : 'local');
            const effectiveDeviceLimit = Number(deviceLimit) || 1200;
            const effectiveIsUnlimited = isUnlimited ? 1 : (effectiveDeviceLimit >= 99999 ? 1 : 0);
            const license = await helpers_1.prisma.license.create({
                data: {
                    licenseKey: key,
                    productId: targetProductId,
                    schoolName: schoolName.trim(),
                    deviceLimit: effectiveDeviceLimit,
                    isUnlimited: effectiveIsUnlimited,
                    expiresAt: effectiveExpires,
                    status: 'active',
                    isActive: 1,
                    requestedSlug: requestedSlug ? requestedSlug.trim().toLowerCase() : null,
                    nodeType: effectiveNodeType,
                    deployMode: effectiveDeployMode,
                    planId: planId || (effectiveNodeType === 'SERVER_SAAS' ? 'SW_SAAS_ENTERPRISE' : 'SW_ONPREM_ENTERPRISE'),
                    hostLicenseKey: null, // Host Server Appliance adalah root server
                }
            });
            // Seed dynamic routing configuration if slug exists
            if (requestedSlug) {
                await (0, caddy_service_1.triggerCaddySync)().catch(() => { });
            }
            return reply.status(201).send({
                success: true,
                message: 'Lisensi Server / Node Appliance berhasil didaftarkan.',
                data: license
            });
        }
        catch (err) {
            return reply.status(500).send({ success: false, message: 'Gagal mendaftarkan lisensi: ' + err.message });
        }
    });
    // GET /api/admin/nodes (Get active infrastructure server & tunnel nodes)
    fastify.get('/api/admin/nodes', async (request, reply) => {
        await (0, middleware_1.verifyAdmin)(request, reply);
        if (reply.sent)
            return;
        try {
            // 1. Ambil Server Host Appliance (hostLicenseKey null) ATAU lisensi Easy Tunnel
            const list = await helpers_1.prisma.license.findMany({
                where: {
                    OR: [
                        { productId: 'cakola', hostLicenseKey: null },
                        { productId: 'easy-tunnel' }
                    ]
                },
                include: {
                    activatedDevices: true,
                    subscriptions: true
                },
                orderBy: { createdAt: 'desc' }
            });
            // 2. Ambil seluruh lisensi anak (child licenses) yang menumpang di server host ini
            const childLicenses = await helpers_1.prisma.license.findMany({
                where: {
                    hostLicenseKey: { not: null }
                },
                select: {
                    hostLicenseKey: true,
                    schoolName: true,
                    requestedSlug: true,
                    productId: true
                }
            });
            // Buat pemetaan child licenses per hostLicenseKey
            const childLicensesByHost = new Map();
            for (const cl of childLicenses) {
                if (!cl.hostLicenseKey)
                    continue;
                if (!childLicensesByHost.has(cl.hostLicenseKey)) {
                    childLicensesByHost.set(cl.hostLicenseKey, []);
                }
                childLicensesByHost.get(cl.hostLicenseKey).push({
                    schoolName: cl.schoolName,
                    requestedSlug: cl.requestedSlug
                });
            }
            const mapped = list.map(t => {
                const hostedTenants = [];
                // Sumber 1: Ambil dari subscriptions yang dikirim langsung oleh Heartbeat telemetri node ini
                if (t.subscriptions && Array.isArray(t.subscriptions)) {
                    for (const sub of t.subscriptions) {
                        if (!sub.schoolName)
                            continue;
                        const parts = sub.schoolName.split('|');
                        const name = parts[0].trim();
                        const slug = parts[1] ? parts[1].trim().toLowerCase() : null;
                        if (name.toLowerCase().startsWith('saas node') || name.toLowerCase().startsWith('server host'))
                            continue;
                        if (!hostedTenants.some(h => (slug && h.slug === slug) || h.name.toLowerCase() === name.toLowerCase())) {
                            hostedTenants.push({ name, slug });
                        }
                    }
                }
                // Sumber 2: Ambil dari child licenses yang terikat ke hostLicenseKey ini (cakola maupun easy-tunnel)
                const childs = t.licenseKey ? (childLicensesByHost.get(t.licenseKey) || []) : [];
                for (const cl of childs) {
                    const parts = cl.schoolName.split('|');
                    const name = parts[0].trim();
                    const slug = cl.requestedSlug ? cl.requestedSlug.trim().toLowerCase() : (parts[1] ? parts[1].trim().toLowerCase() : null);
                    if (name.toLowerCase().startsWith('saas node') || name.toLowerCase().startsWith('server host'))
                        continue;
                    const existingIdx = hostedTenants.findIndex(h => (slug && h.slug === slug) || h.name.toLowerCase() === name.toLowerCase());
                    if (existingIdx >= 0) {
                        if (!hostedTenants[existingIdx].slug && slug) {
                            hostedTenants[existingIdx].slug = slug;
                        }
                    }
                    else {
                        hostedTenants.push({ name, slug });
                    }
                }
                const isTunnel = t.productId === 'easy-tunnel';
                const effectiveNodeType = isTunnel ? 'TUNNEL' : (t.nodeType || 'SERVER_SAAS');
                // Sinkronkan Nama Server / Header secara dinamis:
                let displayName = t.schoolName;
                if (!isTunnel && t.schoolName.includes('|')) {
                    displayName = t.schoolName.split('|')[0].trim();
                }
                // Jika server menampung tenant, sesuaikan angka di judul kartu secara otomatis
                if (hostedTenants.length > 0) {
                    if (displayName.toLowerCase().startsWith('saas node') || displayName.includes('Tenant')) {
                        displayName = `SaaS Node (${hostedTenants.length} Tenant)`;
                    }
                }
                return {
                    id: t.id,
                    schoolName: displayName,
                    requestedSlug: t.requestedSlug,
                    licenseKey: t.licenseKey,
                    productId: t.productId,
                    nodeType: effectiveNodeType,
                    status: t.status,
                    lastHeartbeatAt: t.lastHeartbeatAt,
                    deployMode: t.deployMode,
                    activeUsers: t.activeUsers,
                    dbSize: t.dbSize,
                    memoryUsage: t.memoryUsage,
                    lastTapped: t.lastTapped,
                    wireguardIp: t.wireguardIp,
                    is_trial: t.status === 'active' && t.isActive === 1 && !t.planId,
                    hostname: t.activeHostname,
                    osType: t.activeOs,
                    activeDevices: t.activatedDevices.length,
                    hostedTenantsCount: hostedTenants.length,
                    hostedTenants: hostedTenants,
                    createdAt: t.createdAt
                };
            });
            return reply.send({ success: true, count: mapped.length, data: mapped });
        }
        catch (err) {
            return reply.status(500).send({ success: false, message: 'Gagal mengambil daftar server node: ' + err.message });
        }
    });
    // POST /api/license/generate (Generate new license key manually)
    fastify.post('/api/license/generate', async (request, reply) => {
        await (0, middleware_1.verifyAdmin)(request, reply);
        if (reply.sent)
            return;
        const { school_name, device_limit, expires_at, product_id, is_unlimited, requested_slug, include_vpn, wireguard_ip } = request.body;
        if (!school_name || !product_id || !expires_at) {
            return reply.status(400).send({ success: false, message: 'Parameter school_name, product_id, dan expires_at wajib diisi.' });
        }
        try {
            const targetProductId = (0, helpers_1.normalizeProductId)(product_id);
            const product = await helpers_1.prisma.product.findUnique({ where: { id: targetProductId } });
            if (!product) {
                return reply.status(404).send({ success: false, message: 'Produk tidak ditemukan.' });
            }
            const generateKey = (prefix) => {
                const rand = crypto_1.default.randomBytes(8).toString('hex').toUpperCase();
                return `${prefix}-${rand.slice(0, 4)}-${rand.slice(4, 8)}-${rand.slice(8, 12)}`;
            };
            const key = generateKey(product.prefix);
            const license = await helpers_1.prisma.license.create({
                data: {
                    licenseKey: key,
                    productId: targetProductId,
                    schoolName: school_name.trim(),
                    deviceLimit: device_limit || 0,
                    isUnlimited: is_unlimited ? 1 : 0,
                    expiresAt: expires_at,
                    status: 'active',
                    isActive: 1,
                    requestedSlug: requested_slug ? requested_slug.trim().toLowerCase() : null,
                    includeVpn: include_vpn ? 1 : 0,
                    wireguardIp: wireguard_ip || null
                }
            });
            if (requested_slug) {
                await (0, caddy_service_1.triggerCaddySync)();
            }
            return reply.send({
                success: true,
                message: 'Lisensi berhasil digenerate secara manual.',
                data: license
            });
        }
        catch (err) {
            return reply.status(500).send({ success: false, message: 'Gagal generate lisensi: ' + err.message });
        }
    });
    // GET /api/license/list (List all licenses)
    fastify.get('/api/license/list', async (request, reply) => {
        await (0, middleware_1.verifyAdmin)(request, reply);
        if (reply.sent)
            return;
        try {
            const list = await helpers_1.prisma.license.findMany({
                orderBy: { createdAt: 'desc' }
            });
            const mapped = list.map(l => ({
                id: l.id,
                license_key: l.licenseKey,
                product_id: (0, helpers_1.normalizeProductId)(l.productId),
                school_name: l.schoolName,
                device_limit: l.deviceLimit,
                is_unlimited: l.isUnlimited,
                expires_at: l.expiresAt,
                status: l.status,
                is_active: l.isActive,
                plan_id: l.planId,
                requested_slug: l.requestedSlug,
                wireguard_ip: l.wireguardIp,
                include_vpn: l.includeVpn,
                created_at: l.createdAt
            }));
            return reply.send({ success: true, data: mapped });
        }
        catch (err) {
            return reply.status(500).send({ success: false, message: 'Gagal memuat daftar lisensi.' });
        }
    });
    // POST /api/license/approve/:id (Approve license manually)
    fastify.post('/api/license/approve/:id', async (request, reply) => {
        await (0, middleware_1.verifyAdmin)(request, reply);
        if (reply.sent)
            return;
        const { id } = request.params;
        try {
            const license = await helpers_1.prisma.license.findUnique({ where: { id } });
            if (!license) {
                return reply.status(404).send({ success: false, message: 'Lisensi tidak ditemukan.' });
            }
            await helpers_1.prisma.license.update({
                where: { id },
                data: { status: 'active', isActive: 1 }
            });
            await helpers_1.prisma.subscription.updateMany({
                where: { licenseId: id },
                data: { status: 'active' }
            });
            if (license.productId !== 'privateer') {
                await (0, caddy_service_1.triggerCaddySync)();
            }
            return reply.send({
                success: true,
                message: `Lisensi untuk ${license.schoolName} berhasil disetujui!`
            });
        }
        catch (err) {
            return reply.status(500).send({ success: false, message: 'Gagal menyetujui lisensi.' });
        }
    });
    // DELETE /api/license/delete/:id (Delete license key)
    fastify.delete('/api/license/delete/:id', async (request, reply) => {
        await (0, middleware_1.verifyAdmin)(request, reply);
        if (reply.sent)
            return;
        const { id } = request.params;
        try {
            const license = await helpers_1.prisma.license.findUnique({ where: { id } });
            if (license) {
                await helpers_1.prisma.activityLog.deleteMany({ where: { licenseKey: license.licenseKey } });
                await helpers_1.prisma.subscription.deleteMany({ where: { licenseId: id } });
                await helpers_1.prisma.invoice.deleteMany({ where: { licenseId: id } });
                await helpers_1.prisma.activatedDevice.deleteMany({ where: { licenseId: id } });
                await helpers_1.prisma.license.delete({ where: { id } });
                if (license.productId !== 'privateer') {
                    await (0, caddy_service_1.triggerCaddySync)();
                }
            }
            return reply.send({ success: true, message: 'Lisensi berhasil dibersihkan dari server secara permanen.' });
        }
        catch (err) {
            return reply.status(500).send({ success: false, message: 'Gagal menghapus lisensi.' });
        }
    });
    // POST /api/admin/license/reset-devices/:id (Reset device lock/HWID)
    fastify.post('/api/admin/license/reset-devices/:id', async (request, reply) => {
        await (0, middleware_1.verifyAdmin)(request, reply);
        if (reply.sent)
            return;
        const { id } = request.params;
        try {
            const license = await helpers_1.prisma.license.findUnique({ where: { id } });
            if (!license) {
                return reply.status(404).send({ success: false, message: 'Lisensi tidak ditemukan.' });
            }
            await helpers_1.prisma.activatedDevice.deleteMany({
                where: { licenseId: id }
            });
            await helpers_1.prisma.license.update({
                where: { id },
                data: {
                    activeHostname: null,
                    activeOs: null,
                    originalDeviceId: null
                }
            });
            console.log(`[Admin License Reset] Reset devices/hosts lock for license: ${license.licenseKey} by admin`);
            return reply.send({ success: true, message: 'Kunci perangkat (device lock) berhasil dilepas oleh admin.' });
        }
        catch (err) {
            return reply.status(500).send({ success: false, message: 'Gagal melepas kunci perangkat: ' + err.message });
        }
    });
    // POST /api/admin/license/resend-wa/:id (Resend license details via WA)
    fastify.post('/api/admin/license/resend-wa/:id', async (request, reply) => {
        await (0, middleware_1.verifyAdmin)(request, reply);
        if (reply.sent)
            return;
        const { id } = request.params;
        try {
            const license = await helpers_1.prisma.license.findUnique({ where: { id } });
            if (!license) {
                return reply.status(404).send({ success: false, message: 'Lisensi tidak ditemukan.' });
            }
            if (!license.operatorPhone) {
                return reply.status(400).send({ success: false, message: 'Nomor WhatsApp operator tidak terdaftar di lisensi ini.' });
            }
            const cleanWaNumber = license.operatorPhone.trim();
            const cleanSchoolName = license.schoolName.trim();
            const cleanSlug = license.requestedSlug ? license.requestedSlug.trim().toLowerCase() : '';
            const newKey = license.licenseKey;
            const dbMainDomain = await (0, settings_service_1.getSetting)('main_domain', 'absenta.id');
            const waMessage = `🟢 *[AKTIVASI LISENSI LOKAL PLATFORM CAKOLA SUCCESS]*\n\n` +
                `Yth. Operator *${cleanSchoolName}*,\n` +
                `Selamat! Proses registrasi server dan pemasangan Platform Cakola untuk sekolah Anda telah berhasil diselesaikan secara sempurna.\n\n` +
                `Berikut adalah detail lisensi dan akses Anda:\n` +
                `🔑 Kunci Lisensi: \`${newKey}\`\n` +
                `🌐 Subdomain Akses Online: *https://${cleanSlug}.${dbMainDomain}*\n` +
                `📅 Status Lisensi: *AKTIF*\n\n` +
                `*Catatan Penting*:\n` +
                `- *Akses Online (Easy-Tunnel)*: Sudah aktif secara otomatis. Aplikasi dapat langsung diakses dari internet luar melalui tautan domain di atas.\n` +
                `- *Akses Lokal (Intranet)*: Dapat diakses menggunakan IP lokal server atau pengaturan Split DNS di jaringan internal sekolah.\n` +
                `- *Langkah Selanjutnya*: Buka tautan domain sekolah Anda di atas, lalu masuk menu *Daftar Sekolah / Registrasi Sekolah* untuk membuat akun Administrator utama sekolah Anda.\n\n` +
                `Simpan pesan ini sebagai bukti catatan lisensi Anda. Terima kasih!`;
            await whatsapp_service_1.waGateway.sendMessage(cleanWaNumber, waMessage, 'MANUAL_RESEND', license.productId);
            await (0, logger_1.logLicenseActivity)(newKey, license.productId, request.ip, 'WA_RESEND_LICENSE_SUCCESS');
            return reply.send({ success: true, message: 'Data lisensi berhasil dikirim ulang ke nomor WhatsApp operator!' });
        }
        catch (err) {
            console.error('[Admin License Resend WA Error]', err.message);
            return reply.status(500).send({ success: false, message: 'Gagal mengirim ulang WhatsApp: ' + err.message });
        }
    });
    // GET /api/admin/tenants/:id/metrics & /api/admin/nodes/:id/metrics (Time-series audit metrics)
    const getMetricsHandler = async (request, reply) => {
        await (0, middleware_1.verifyAdmin)(request, reply);
        if (reply.sent)
            return;
        const { id } = request.params;
        const query = (request.query || {});
        const range = (query.range || '24h').toLowerCase();
        try {
            let license = await helpers_1.prisma.license.findUnique({ where: { id } });
            if (!license) {
                license = await helpers_1.prisma.license.findUnique({ where: { licenseKey: id } });
            }
            if (!license) {
                return reply.status(404).send({ success: false, message: 'Node lisensi tidak ditemukan.' });
            }
            const now = new Date();
            let fromTime;
            let bucketIntervalMs;
            switch (range) {
                case '1h':
                    fromTime = new Date(now.getTime() - 60 * 60 * 1000);
                    bucketIntervalMs = 0; // Raw logs (per 2 menit)
                    break;
                case '24h':
                    fromTime = new Date(now.getTime() - 24 * 60 * 60 * 1000);
                    bucketIntervalMs = 15 * 60 * 1000; // Tiap 15 menit (resolusi tajam untuk tangkap spike ujian)
                    break;
                case '7d':
                    fromTime = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
                    bucketIntervalMs = 2 * 60 * 60 * 1000; // Tiap 2 jam
                    break;
                case '30d':
                    fromTime = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
                    bucketIntervalMs = 12 * 60 * 60 * 1000; // Tiap 12 jam
                    break;
                default:
                    fromTime = new Date(now.getTime() - 24 * 60 * 60 * 1000);
                    bucketIntervalMs = 15 * 60 * 1000;
                    break;
            }
            const logs = await helpers_1.prisma.serverMetricLog.findMany({
                where: {
                    licenseId: license.id,
                    recordedAt: { gte: fromTime }
                },
                orderBy: { recordedAt: 'asc' }
            });
            // Parse total RAM (GB -> MB) from activeOs string (e.g. "... | RAM: 23 GB | ...")
            let totalMemoryMb = 24 * 1024; // Default 24 GB
            if (license.activeOs) {
                const ramMatch = String(license.activeOs).match(/RAM:\s*(\d+(?:\.\d+)?)\s*GB/i);
                if (ramMatch && ramMatch[1]) {
                    const gb = parseFloat(ramMatch[1]);
                    if (gb > 0)
                        totalMemoryMb = Math.round(gb * 1024);
                }
            }
            // Normalisasi rasio 0.0 - 1.0 menjadi persentase 0.0 - 100.0%
            const toPercent = (v) => {
                if (v === null || v === undefined || Number.isNaN(Number(v)))
                    return null;
                const n = Number(v);
                const pct = n <= 1.0 ? n * 100 : n;
                return Math.round(pct * 10) / 10;
            };
            const pctToMb = (pct) => Math.round((pct / 100) * totalMemoryMb);
            const avg = (arr) => arr.length ? Math.round((arr.reduce((a, b) => a + b, 0) / arr.length) * 10) / 10 : 0;
            const max = (arr) => arr.length ? Math.round(Math.max(...arr) * 10) / 10 : 0;
            const allCpus = logs.map(l => toPercent(l.cpuUsage)).filter((v) => v !== null);
            const allMems = logs.map(l => toPercent(l.memoryUsage)).filter((v) => v !== null);
            const allResps = logs.map(l => l.responseTimeMs).filter((v) => v !== null && v !== undefined);
            const allUsers = logs.map(l => l.activeUsers || 0);
            const totalRequests = logs.reduce((sum, l) => sum + (l.requestsCount || 0), 0);
            const allRx = logs.map(l => l.rxKbps).filter((v) => v !== null && v !== undefined);
            const allTx = logs.map(l => l.txKbps).filter((v) => v !== null && v !== undefined);
            const allPeakRx = logs.map(l => l.peakRxKbps || l.rxKbps).filter((v) => v !== null && v !== undefined);
            const allPeakTx = logs.map(l => l.peakTxKbps || l.txKbps).filter((v) => v !== null && v !== undefined);
            const fallbackCpuPct = toPercent(license.cpuUsage) || 0;
            const fallbackMemPct = toPercent(license.memoryUsage) || 0;
            const avgMemPct = allMems.length ? avg(allMems) : fallbackMemPct;
            const maxMemPct = allMems.length ? max(allMems) : fallbackMemPct;
            const summary = {
                avgCpu: allCpus.length ? avg(allCpus) : fallbackCpuPct,
                maxCpu: allCpus.length ? max(allCpus) : fallbackCpuPct,
                avgMemory: avgMemPct,
                maxMemory: maxMemPct,
                avgMemoryMb: pctToMb(avgMemPct),
                maxMemoryMb: pctToMb(maxMemPct),
                totalMemoryMb,
                avgResponseTime: allResps.length ? avg(allResps) : (license.localAvgResponseTimeMs || 0),
                maxResponseTime: allResps.length ? max(allResps) : (license.localAvgResponseTimeMs || 0),
                totalRequests: totalRequests || ((license.localRequestsToday || 0) + (license.publicRequestsToday || 0)),
                peakUsers: allUsers.length ? Math.max(...allUsers) : (license.activeUsers || 0),
                avgRxKbps: allRx.length ? avg(allRx) : (license.netRxKbps || 0),
                peakRxKbps: allPeakRx.length ? max(allPeakRx) : (license.netPeakRxKbps || license.netRxKbps || 0),
                avgTxKbps: allTx.length ? avg(allTx) : (license.netTxKbps || 0),
                peakTxKbps: allPeakTx.length ? max(allPeakTx) : (license.netPeakTxKbps || license.netTxKbps || 0),
                netIface: license.netIface || 'eth0',
                totalSamples: logs.length
            };
            let points = [];
            if (bucketIntervalMs === 0) {
                points = logs.map(l => {
                    const cpuPct = toPercent(l.cpuUsage) ?? 0;
                    const memPct = toPercent(l.memoryUsage) ?? 0;
                    const respMs = l.responseTimeMs != null ? Math.round(l.responseTimeMs * 10) / 10 : 0;
                    const locMs = l.localLatencyMs != null ? Math.round(l.localLatencyMs * 10) / 10 : 0;
                    const pubMs = l.publicLatencyMs != null ? Math.round(l.publicLatencyMs * 10) / 10 : 0;
                    const peakMs = Math.max(respMs, locMs, pubMs);
                    return {
                        timestamp: l.recordedAt.toISOString(),
                        cpuUsage: cpuPct,
                        maxCpuUsage: cpuPct,
                        memoryUsage: memPct,
                        maxMemoryUsage: memPct,
                        memoryUsedMb: pctToMb(memPct),
                        maxMemoryUsedMb: pctToMb(memPct),
                        responseTimeMs: respMs,
                        maxResponseTimeMs: peakMs,
                        localLatencyMs: locMs,
                        publicLatencyMs: pubMs,
                        requestsCount: l.requestsCount || 0,
                        activeUsers: l.activeUsers || 0,
                        dbSize: l.dbSize || 0,
                        rxKbps: Math.round((l.rxKbps || 0) * 10) / 10,
                        txKbps: Math.round((l.txKbps || 0) * 10) / 10,
                        peakRxKbps: Math.round((l.peakRxKbps || l.rxKbps || 0) * 10) / 10,
                        peakTxKbps: Math.round((l.peakTxKbps || l.txKbps || 0) * 10) / 10,
                    };
                });
            }
            else {
                const bucketMap = new Map();
                for (const l of logs) {
                    const bucketKey = Math.floor(l.recordedAt.getTime() / bucketIntervalMs) * bucketIntervalMs;
                    if (!bucketMap.has(bucketKey))
                        bucketMap.set(bucketKey, []);
                    bucketMap.get(bucketKey).push(l);
                }
                points = Array.from(bucketMap.entries()).map(([ts, group]) => {
                    const cpuList = group.map(g => toPercent(g.cpuUsage)).filter((v) => v !== null);
                    const memList = group.map(g => toPercent(g.memoryUsage)).filter((v) => v !== null);
                    const respList = group.map(g => g.responseTimeMs).filter((v) => v !== null && v !== undefined);
                    const locList = group.map(g => g.localLatencyMs).filter((v) => v !== null && v !== undefined);
                    const pubList = group.map(g => g.publicLatencyMs).filter((v) => v !== null && v !== undefined);
                    const rxList = group.map(g => g.rxKbps).filter((v) => v !== null && v !== undefined);
                    const txList = group.map(g => g.txKbps).filter((v) => v !== null && v !== undefined);
                    const peakRxList = group.map(g => g.peakRxKbps || g.rxKbps).filter((v) => v !== null && v !== undefined);
                    const peakTxList = group.map(g => g.peakTxKbps || g.txKbps).filter((v) => v !== null && v !== undefined);
                    const reqSum = group.reduce((sum, g) => sum + (g.requestsCount || 0), 0);
                    const userMax = Math.max(...group.map(g => g.activeUsers || 0), 0);
                    const lastDb = group[group.length - 1]?.dbSize || 0;
                    const avgMem = avg(memList);
                    const peakMem = max(memList);
                    const peakResp = Math.max(max(respList), max(locList), max(pubList));
                    return {
                        timestamp: new Date(ts).toISOString(),
                        cpuUsage: avg(cpuList),
                        maxCpuUsage: max(cpuList),
                        memoryUsage: avgMem,
                        maxMemoryUsage: peakMem,
                        memoryUsedMb: pctToMb(avgMem),
                        maxMemoryUsedMb: pctToMb(peakMem),
                        responseTimeMs: avg(respList),
                        maxResponseTimeMs: peakResp,
                        localLatencyMs: avg(locList),
                        publicLatencyMs: avg(pubList),
                        requestsCount: reqSum,
                        activeUsers: userMax,
                        dbSize: lastDb,
                        rxKbps: avg(rxList),
                        txKbps: avg(txList),
                        peakRxKbps: max(peakRxList),
                        peakTxKbps: max(peakTxList),
                    };
                });
            }
            return reply.send({
                success: true,
                license: {
                    id: license.id,
                    schoolName: license.schoolName,
                    requestedSlug: license.requestedSlug,
                    customDomain: license.customDomain,
                    networkMode: license.networkMode,
                    lastHeartbeatAt: license.lastHeartbeatAt,
                    activeHostname: license.activeHostname,
                    activeOs: license.activeOs
                },
                range,
                summary,
                points
            });
        }
        catch (err) {
            console.error('[Admin Node Metrics Error]', err.message);
            return reply.status(500).send({ success: false, message: 'Gagal memuat metrik time-series: ' + err.message });
        }
    };
    fastify.get('/api/admin/tenants/:id/metrics', getMetricsHandler);
    fastify.get('/api/admin/nodes/:id/metrics', getMetricsHandler);
};
exports.registerTenantRoutes = registerTenantRoutes;
