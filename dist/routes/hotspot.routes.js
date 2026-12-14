"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.hotspotRoutes = hotspotRoutes;
exports.handleHotspotTripayCallback = handleHotspotTripayCallback;
const crypto_1 = __importDefault(require("crypto"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const helpers_1 = require("./license/helpers");
const middleware_1 = require("./admin/middleware");
const tripay_resolver_1 = require("../services/tripay-resolver");
const tripay_service_1 = require("./license/services/tripay.service");
const hotspot_radius_service_1 = require("../services/hotspot-radius.service");
const HOTSPOT_JWT_SECRET = process.env.JWT_SECRET || 'portal_secret_key_2026';
function hashPassword(password) {
    const salt = 'absenta_hotspot_salt_2026';
    return crypto_1.default.pbkdf2Sync(password, salt, 1000, 64, 'sha512').toString('hex');
}
function verifyPassword(password, hash) {
    return hashPassword(password) === hash;
}
function normalizeHotspotUsername(raw) {
    const trimmed = (raw || '').trim().toLowerCase();
    const digitsOnly = trimmed.replace(/[\s\-()+]/g, '');
    if (/^(0|62)?8\d{7,13}$/.test(digitsOnly)) {
        if (digitsOnly.startsWith('62'))
            return '0' + digitsOnly.slice(2);
        if (digitsOnly.startsWith('8'))
            return '0' + digitsOnly;
        return digitsOnly;
    }
    return trimmed;
}
async function authenticateHotspotMember(request, reply) {
    const authHeader = request.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        reply.status(401).send({ success: false, message: 'Silakan login terlebih dahulu.' });
        return null;
    }
    const token = authHeader.substring(7).trim();
    try {
        const decoded = jsonwebtoken_1.default.verify(token, HOTSPOT_JWT_SECRET);
        if (!decoded?.hotspotMemberId) {
            reply.status(401).send({ success: false, message: 'Token tidak valid.' });
            return null;
        }
        const member = await helpers_1.prisma.hotspotMember.findUnique({
            where: { id: decoded.hotspotMemberId }
        });
        if (!member) {
            reply.status(401).send({ success: false, message: 'Akun hotspot tidak ditemukan.' });
            return null;
        }
        return member;
    }
    catch {
        reply.status(401).send({ success: false, message: 'Sesi login berakhir. Silakan login ulang.' });
        return null;
    }
}
async function hotspotRoutes(fastify) {
    // 0. Public: Get tenant branding config
    fastify.get('/api/hotspot/config', async (request, reply) => {
        try {
            const q = (request.query || {});
            const tenant = await (0, hotspot_radius_service_1.resolveHotspotTenant)(q.tenant);
            return reply.send({
                success: true,
                tenant: {
                    id: tenant.id,
                    slug: tenant.slug,
                    brandName: tenant.brandName,
                    tagline: tenant.tagline,
                    logoUrl: tenant.logoUrl,
                    primaryColor: tenant.primaryColor,
                    supportPhone: tenant.supportPhone
                }
            });
        }
        catch (err) {
            return reply.status(500).send({ success: false, message: 'Gagal memuat konfigurasi: ' + err.message });
        }
    });
    // 1. Public: List active WiFi packages (scoped by tenant)
    fastify.get('/api/hotspot/packages', async (request, reply) => {
        try {
            const q = (request.query || {});
            const tenant = await (0, hotspot_radius_service_1.resolveHotspotTenant)(q.tenant);
            await (0, hotspot_radius_service_1.ensureDefaultHotspotPackages)(tenant.id);
            const packages = await helpers_1.prisma.hotspotPackage.findMany({
                where: { tenantId: tenant.id, isActive: true },
                orderBy: [{ sortOrder: 'asc' }, { price: 'asc' }]
            });
            return reply.send({ success: true, data: packages });
        }
        catch (err) {
            return reply.status(500).send({ success: false, message: 'Gagal memuat paket: ' + err.message });
        }
    });
    // 2. Public: Register Hotspot Member Account
    fastify.post('/api/hotspot/auth/register', async (request, reply) => {
        const body = (request.body || {});
        const rawUser = body.phone || body.username || '';
        const username = normalizeHotspotUsername(rawUser);
        const password = (body.password || '').trim();
        const fullName = (body.fullName || '').trim() || username;
        const phone = username;
        const email = (body.email || '').trim();
        if (!/^08\d{7,13}$/.test(username) && !/^[a-z0-9_.-]{3,32}$/.test(username)) {
            return reply.status(400).send({
                success: false,
                message: 'Nomor HP tidak valid. Gunakan format 08xxxxxxxxxx.'
            });
        }
        if (password.length < 4 || password.length > 64) {
            return reply.status(400).send({
                success: false,
                message: 'Password minimal 4 karakter.'
            });
        }
        try {
            const tenant = await (0, hotspot_radius_service_1.resolveHotspotTenant)(body.tenant);
            const existing = await helpers_1.prisma.hotspotMember.findUnique({ where: { username } });
            if (existing) {
                return reply.status(409).send({
                    success: false,
                    message: 'Nomor HP ini sudah terdaftar. Silakan langsung masuk.'
                });
            }
            const member = await helpers_1.prisma.hotspotMember.create({
                data: {
                    tenantId: tenant.id,
                    username,
                    passwordHash: hashPassword(password),
                    radiusPassword: password,
                    fullName,
                    phone: phone || null,
                    email: email || null,
                    status: 'inactive'
                }
            });
            const token = jsonwebtoken_1.default.sign({ hotspotMemberId: member.id, username: member.username }, HOTSPOT_JWT_SECRET, { expiresIn: '7d' });
            return reply.send({
                success: true,
                message: 'Pendaftaran berhasil!',
                token,
                member: {
                    id: member.id,
                    username: member.username,
                    fullName: member.fullName,
                    phone: member.phone,
                    status: member.status,
                    expiresAt: member.expiresAt
                }
            });
        }
        catch (err) {
            return reply.status(500).send({ success: false, message: 'Gagal mendaftar: ' + err.message });
        }
    });
    // 3. Public: Login Hotspot Member Account
    fastify.post('/api/hotspot/auth/login', async (request, reply) => {
        const body = (request.body || {});
        const username = normalizeHotspotUsername(body.username || body.phone || '');
        const password = (body.password || '').trim();
        if (!username || !password) {
            return reply.status(400).send({ success: false, message: 'Nomor HP dan password wajib diisi.' });
        }
        try {
            const member = await helpers_1.prisma.hotspotMember.findUnique({ where: { username } });
            if (!member || !verifyPassword(password, member.passwordHash)) {
                return reply.status(401).send({ success: false, message: 'Nomor HP atau password salah.' });
            }
            const token = jsonwebtoken_1.default.sign({ hotspotMemberId: member.id, username: member.username }, HOTSPOT_JWT_SECRET, { expiresIn: '7d' });
            return reply.send({
                success: true,
                token,
                member: {
                    id: member.id,
                    username: member.username,
                    fullName: member.fullName,
                    phone: member.phone,
                    status: member.status,
                    expiresAt: member.expiresAt
                }
            });
        }
        catch (err) {
            return reply.status(500).send({ success: false, message: 'Gagal login: ' + err.message });
        }
    });
    // 4. Auth: Get current member profile, active status, and order history
    fastify.get('/api/hotspot/me', async (request, reply) => {
        const member = await authenticateHotspotMember(request, reply);
        if (!member)
            return;
        const now = new Date();
        const isActive = Boolean(member.status === 'active' && member.expiresAt && member.expiresAt > now);
        const orders = await helpers_1.prisma.hotspotOrder.findMany({
            where: { memberId: member.id },
            include: { package: true },
            orderBy: { createdAt: 'desc' },
            take: 20
        });
        const activeVouchers = orders
            .filter((o) => o.status === 'PAID' && o.voucherCode && (!o.voucherExpiresAt || o.voucherExpiresAt > now))
            .map((o) => ({
            merchantRef: o.merchantRef,
            voucherCode: o.voucherCode,
            packageName: o.package.name,
            rateLimit: o.package.rateLimit,
            sharedUsers: o.package.sharedUsers,
            expiresAt: o.voucherExpiresAt || member.expiresAt
        }));
        return reply.send({
            success: true,
            member: {
                id: member.id,
                username: member.username,
                fullName: member.fullName,
                phone: member.phone,
                status: isActive ? 'active' : 'inactive',
                expiresAt: member.expiresAt
            },
            activeVouchers,
            orders: orders.map(o => ({
                merchantRef: o.merchantRef,
                packageName: o.package.name,
                sharedUsers: o.package.sharedUsers,
                amount: o.amount,
                status: o.status,
                voucherCode: o.voucherCode,
                voucherExpiresAt: o.voucherExpiresAt,
                qrUrl: o.qrUrl,
                expiredAt: o.expiredAt,
                paidAt: o.paidAt,
                createdAt: o.createdAt
            }))
        });
    });
    // 5. Auth: Create QRIS order via Tripay
    fastify.post('/api/hotspot/orders', async (request, reply) => {
        const member = await authenticateHotspotMember(request, reply);
        if (!member)
            return;
        const body = (request.body || {});
        if (!body.packageId) {
            return reply.status(400).send({ success: false, message: 'Pilih paket terlebih dahulu.' });
        }
        try {
            const pkg = await helpers_1.prisma.hotspotPackage.findFirst({
                where: { id: body.packageId, isActive: true }
            });
            if (!pkg) {
                return reply.status(404).send({ success: false, message: 'Paket tidak ditemukan.' });
            }
            const tenant = await (0, hotspot_radius_service_1.resolveHotspotTenant)(body.tenant || pkg.tenantId || member.tenantId);
            const productKey = process.env.HOTSPOT_TRIPAY_PRODUCT_ID || 'hotspot';
            const tripayCfg = await (0, tripay_resolver_1.getTripayConfigByProductId)(productKey);
            if (!tripayCfg.merchantCode || !tripayCfg.apiKey || !tripayCfg.privateKey) {
                return reply.status(500).send({
                    success: false,
                    message: 'Konfigurasi Tripay belum lengkap di server.'
                });
            }
            const rand = crypto_1.default.randomBytes(3).toString('hex').toUpperCase();
            const merchantRef = `HSP-${Date.now()}-${rand}`;
            const amount = Math.round(pkg.price);
            const expirySeconds = Number(process.env.HOTSPOT_QRIS_EXPIRY_SECONDS || 86400); // default 24 jam sesuai standar Tripay
            const signature = (0, tripay_service_1.buildTripaySignature)(tripayCfg.merchantCode, merchantRef, amount, tripayCfg.privateKey);
            const payload = (0, tripay_service_1.buildTripayPayload)({
                method: 'QRIS',
                merchantRef,
                amount,
                customerName: member.fullName || member.username,
                customerEmail: member.email || `${member.username}@hotspot.local`,
                customerPhone: member.phone || '080000000000',
                sku: `WIFI-${pkg.durationMinutes}M`,
                itemName: `[${tenant.brandName}] ${pkg.name}`,
                expirySeconds,
                signature
            });
            const tripayData = await (0, tripay_service_1.createTripayTransaction)(payload, tripayCfg.apiUrl, tripayCfg.apiKey);
            const finalAmount = Number(tripayData?.amount) || amount;
            const feeAmount = Math.max(0, finalAmount - amount);
            const gatewayExpiredAt = tripayData?.expired_time
                ? new Date(Number(tripayData.expired_time) * 1000)
                : new Date(Date.now() + expirySeconds * 1000);
            const order = await helpers_1.prisma.hotspotOrder.create({
                data: {
                    tenantId: pkg.tenantId || tenant.id,
                    merchantRef,
                    memberId: member.id,
                    packageId: pkg.id,
                    amount: finalAmount,
                    status: 'UNPAID',
                    paymentMethod: 'QRIS',
                    tripayReference: tripayData?.reference || null,
                    qrUrl: tripayData?.qr_url || null,
                    qrString: tripayData?.qr_string || null,
                    checkoutUrl: tripayData?.checkout_url || null,
                    expiredAt: gatewayExpiredAt
                }
            });
            return reply.send({
                success: true,
                order: {
                    merchantRef: order.merchantRef,
                    packageName: pkg.name,
                    baseAmount: amount,
                    feeAmount: feeAmount,
                    amount: order.amount,
                    status: order.status,
                    qrUrl: order.qrUrl,
                    qrString: order.qrString,
                    checkoutUrl: order.checkoutUrl,
                    expiredAt: order.expiredAt
                }
            });
        }
        catch (err) {
            return reply.status(500).send({
                success: false,
                message: 'Gagal membuat QRIS: ' + err.message
            });
        }
    });
    // 6. Auth: Poll order status (returns radius credentials when PAID)
    fastify.get('/api/hotspot/orders/:merchantRef', async (request, reply) => {
        const member = await authenticateHotspotMember(request, reply);
        if (!member)
            return;
        const { merchantRef } = request.params;
        const order = await helpers_1.prisma.hotspotOrder.findFirst({
            where: { merchantRef, memberId: member.id },
            include: { package: true }
        });
        if (!order) {
            return reply.status(404).send({ success: false, message: 'Order tidak ditemukan.' });
        }
        return reply.send({
            success: true,
            order: {
                merchantRef: order.merchantRef,
                packageName: order.package.name,
                amount: order.amount,
                status: order.status,
                voucherCode: order.voucherCode,
                voucherExpiresAt: order.voucherExpiresAt,
                qrUrl: order.qrUrl,
                paidAt: order.paidAt,
                expiredAt: order.expiredAt
            },
            radiusCredentials: order.status === 'PAID'
                ? {
                    username: order.voucherCode || member.username,
                    password: order.voucherCode || member.radiusPassword
                }
                : null
        });
    });
    // =========================================================================
    // ADMIN HOTSPOT MULTI-TENANT & MANAGEMENT ENDPOINTS
    // =========================================================================
    fastify.get('/api/admin/hotspot/tenants', async (request, reply) => {
        await (0, middleware_1.verifyAdmin)(request, reply);
        if (reply.sent)
            return;
        await (0, hotspot_radius_service_1.ensureDefaultHotspotTenant)();
        const list = await helpers_1.prisma.hotspotTenant.findMany({ orderBy: { createdAt: 'asc' } });
        return reply.send({ success: true, data: list });
    });
    fastify.post('/api/admin/hotspot/tenants', async (request, reply) => {
        await (0, middleware_1.verifyAdmin)(request, reply);
        if (reply.sent)
            return;
        const b = (request.body || {});
        const slug = String(b.slug || '').trim().toLowerCase().replace(/[^a-z0-9-]/g, '');
        const brandName = String(b.brandName || '').trim();
        if (!slug || !brandName) {
            return reply.status(400).send({ success: false, message: 'Slug dan Nama Brand wajib diisi.' });
        }
        const existing = await helpers_1.prisma.hotspotTenant.findUnique({ where: { slug } });
        if (existing) {
            return reply.status(409).send({ success: false, message: 'Slug tenant sudah digunakan.' });
        }
        const created = await helpers_1.prisma.hotspotTenant.create({
            data: {
                slug,
                brandName,
                tagline: b.tagline ? String(b.tagline).trim() : null,
                logoUrl: b.logoUrl ? String(b.logoUrl).trim() : null,
                primaryColor: String(b.primaryColor || '#1d4ed8').trim(),
                supportPhone: b.supportPhone ? String(b.supportPhone).trim() : null,
                isActive: b.isActive !== false
            }
        });
        return reply.send({ success: true, data: created });
    });
    fastify.put('/api/admin/hotspot/tenants/:id', async (request, reply) => {
        await (0, middleware_1.verifyAdmin)(request, reply);
        if (reply.sent)
            return;
        const { id } = request.params;
        const b = (request.body || {});
        const updated = await helpers_1.prisma.hotspotTenant.update({
            where: { id },
            data: {
                ...(b.brandName !== undefined ? { brandName: String(b.brandName).trim() } : {}),
                ...(b.tagline !== undefined ? { tagline: b.tagline ? String(b.tagline).trim() : null } : {}),
                ...(b.logoUrl !== undefined ? { logoUrl: b.logoUrl ? String(b.logoUrl).trim() : null } : {}),
                ...(b.primaryColor !== undefined ? { primaryColor: String(b.primaryColor || '#1d4ed8').trim() } : {}),
                ...(b.supportPhone !== undefined ? { supportPhone: b.supportPhone ? String(b.supportPhone).trim() : null } : {}),
                ...(b.isActive !== undefined ? { isActive: Boolean(b.isActive) } : {})
            }
        });
        return reply.send({ success: true, data: updated });
    });
    fastify.get('/api/admin/hotspot/packages', async (request, reply) => {
        await (0, middleware_1.verifyAdmin)(request, reply);
        if (reply.sent)
            return;
        const q = (request.query || {});
        const def = await (0, hotspot_radius_service_1.ensureDefaultHotspotTenant)();
        await (0, hotspot_radius_service_1.ensureDefaultHotspotPackages)(def.id);
        const list = await helpers_1.prisma.hotspotPackage.findMany({
            where: q.tenantId ? { tenantId: q.tenantId } : {},
            include: { tenant: true },
            orderBy: [{ sortOrder: 'asc' }, { price: 'asc' }]
        });
        return reply.send({ success: true, data: list });
    });
    fastify.post('/api/admin/hotspot/packages', async (request, reply) => {
        await (0, middleware_1.verifyAdmin)(request, reply);
        if (reply.sent)
            return;
        const b = (request.body || {});
        if (!b.name || !b.price || !b.durationMinutes) {
            return reply.status(400).send({ success: false, message: 'Nama, harga, dan durasi wajib diisi.' });
        }
        const def = await (0, hotspot_radius_service_1.ensureDefaultHotspotTenant)();
        const created = await helpers_1.prisma.hotspotPackage.create({
            data: {
                tenantId: b.tenantId || def.id,
                name: String(b.name).trim(),
                description: b.description ? String(b.description).trim() : null,
                price: Number(b.price),
                durationMinutes: Math.max(1, Number(b.durationMinutes)),
                rateLimit: String(b.rateLimit || '5M/5M').trim(),
                sharedUsers: Math.max(1, Number(b.sharedUsers || 1)),
                isActive: b.isActive !== false,
                sortOrder: Number(b.sortOrder || 0)
            }
        });
        return reply.send({ success: true, data: created });
    });
    fastify.put('/api/admin/hotspot/packages/:id', async (request, reply) => {
        await (0, middleware_1.verifyAdmin)(request, reply);
        if (reply.sent)
            return;
        const { id } = request.params;
        const b = (request.body || {});
        const updated = await helpers_1.prisma.hotspotPackage.update({
            where: { id },
            data: {
                ...(b.tenantId !== undefined ? { tenantId: b.tenantId } : {}),
                ...(b.name !== undefined ? { name: String(b.name).trim() } : {}),
                ...(b.description !== undefined ? { description: b.description ? String(b.description).trim() : null } : {}),
                ...(b.price !== undefined ? { price: Number(b.price) } : {}),
                ...(b.durationMinutes !== undefined ? { durationMinutes: Math.max(1, Number(b.durationMinutes)) } : {}),
                ...(b.rateLimit !== undefined ? { rateLimit: String(b.rateLimit).trim() } : {}),
                ...(b.sharedUsers !== undefined ? { sharedUsers: Math.max(1, Number(b.sharedUsers)) } : {}),
                ...(b.isActive !== undefined ? { isActive: Boolean(b.isActive) } : {}),
                ...(b.sortOrder !== undefined ? { sortOrder: Number(b.sortOrder) } : {})
            }
        });
        return reply.send({ success: true, data: updated });
    });
    fastify.delete('/api/admin/hotspot/packages/:id', async (request, reply) => {
        await (0, middleware_1.verifyAdmin)(request, reply);
        if (reply.sent)
            return;
        const { id } = request.params;
        const orderCount = await helpers_1.prisma.hotspotOrder.count({ where: { packageId: id } });
        if (orderCount > 0) {
            await helpers_1.prisma.hotspotPackage.update({ where: { id }, data: { isActive: false } });
            return reply.send({ success: true, archived: true, message: 'Paket dinonaktifkan karena sudah memiliki riwayat transaksi.' });
        }
        await helpers_1.prisma.hotspotPackage.delete({ where: { id } });
        return reply.send({ success: true, archived: false, message: 'Paket dihapus.' });
    });
    fastify.get('/api/admin/hotspot/overview', async (request, reply) => {
        await (0, middleware_1.verifyAdmin)(request, reply);
        if (reply.sent)
            return;
        const q = (request.query || {});
        const whereTenant = q.tenantId ? { tenantId: q.tenantId } : {};
        const [members, orders, paidAgg] = await Promise.all([
            helpers_1.prisma.hotspotMember.findMany({ where: whereTenant, include: { tenant: true }, orderBy: { createdAt: 'desc' }, take: 100 }),
            helpers_1.prisma.hotspotOrder.findMany({
                where: whereTenant,
                include: { member: true, package: true, tenant: true },
                orderBy: { createdAt: 'desc' },
                take: 100
            }),
            helpers_1.prisma.hotspotOrder.aggregate({
                where: { ...whereTenant, status: 'PAID' },
                _sum: { amount: true },
                _count: { id: true }
            })
        ]);
        return reply.send({
            success: true,
            stats: {
                totalMembers: members.length,
                activeMembers: members.filter(m => m.status === 'active' && m.expiresAt && m.expiresAt > new Date()).length,
                paidOrdersCount: paidAgg._count.id || 0,
                totalRevenue: paidAgg._sum.amount || 0
            },
            members: members.map(m => ({
                id: m.id,
                tenantName: m.tenant?.brandName || 'Default',
                username: m.username,
                fullName: m.fullName,
                phone: m.phone,
                status: m.status,
                expiresAt: m.expiresAt,
                createdAt: m.createdAt
            })),
            orders: orders.map(o => ({
                id: o.id,
                tenantName: o.tenant?.brandName || 'Default',
                merchantRef: o.merchantRef,
                memberUsername: o.member.username,
                memberName: o.member.fullName,
                packageName: o.package.name,
                amount: o.amount,
                status: o.status,
                paidAt: o.paidAt,
                createdAt: o.createdAt
            }))
        });
    });
}
async function handleHotspotTripayCallback(body, reply) {
    const { merchant_ref, status } = body || {};
    if (status === 'PAID') {
        const result = await (0, hotspot_radius_service_1.activateHotspotOrderPaid)(merchant_ref);
        if (!result.found) {
            return reply.status(404).send({ success: false, message: 'Hotspot order not found.' });
        }
        return reply.send({
            success: true,
            message: result.alreadyPaid ? 'Hotspot order already paid.' : 'Hotspot package activated.'
        });
    }
    if (status === 'EXPIRED' || status === 'FAILED') {
        await helpers_1.prisma.hotspotOrder.updateMany({
            where: { merchantRef: merchant_ref, status: 'UNPAID' },
            data: { status }
        });
        return reply.send({ success: true, message: `Hotspot order marked as ${status}.` });
    }
    return reply.send({ success: true, message: `Ignored hotspot status ${status}.` });
}
