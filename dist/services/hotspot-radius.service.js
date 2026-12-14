"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.formatFreeRadiusExpiration = formatFreeRadiusExpiration;
exports.ensureDefaultHotspotTenant = ensureDefaultHotspotTenant;
exports.resolveHotspotTenant = resolveHotspotTenant;
exports.ensureDefaultHotspotPackages = ensureDefaultHotspotPackages;
exports.syncMemberToFreeRadius = syncMemberToFreeRadius;
exports.activateHotspotOrderPaid = activateHotspotOrderPaid;
const crypto_1 = __importDefault(require("crypto"));
const helpers_1 = require("../routes/license/helpers");
const whatsapp_service_1 = require("./whatsapp.service");
const VOUCHER_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
async function generateUniqueVoucherCode(length = 8) {
    for (let attempt = 0; attempt < 10; attempt++) {
        const bytes = crypto_1.default.randomBytes(length);
        let code = '';
        for (let i = 0; i < length; i++) {
            code += VOUCHER_ALPHABET[bytes[i] % VOUCHER_ALPHABET.length];
        }
        const exists = await helpers_1.prisma.hotspotOrder.findUnique({
            where: { voucherCode: code },
            select: { id: true }
        });
        if (!exists)
            return code;
    }
    return `W${Date.now().toString(36).toUpperCase().slice(-7)}`;
}
const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function formatFreeRadiusExpiration(date) {
    const pad = (n) => String(n).padStart(2, '0');
    const day = pad(date.getDate());
    const mon = MONTHS_EN[date.getMonth()];
    const year = date.getFullYear();
    const hrs = pad(date.getHours());
    const min = pad(date.getMinutes());
    const sec = pad(date.getSeconds());
    return `${day} ${mon} ${year} ${hrs}:${min}:${sec}`;
}
/**
 * Ensure default hotspot tenant exists and backfill legacy null tenantId rows.
 */
async function ensureDefaultHotspotTenant() {
    let tenant = await helpers_1.prisma.hotspotTenant.findUnique({ where: { slug: 'default' } });
    if (!tenant) {
        tenant = await helpers_1.prisma.hotspotTenant.create({
            data: {
                slug: 'default',
                brandName: 'TJKT Net Hotspot',
                tagline: 'Akses WiFi Cepat & Mandiri',
                primaryColor: '#1d4ed8',
                supportPhone: '087779937341',
                isActive: true
            }
        });
    }
    // Backfill any unlinked packages/members/orders to default tenant
    await Promise.all([
        helpers_1.prisma.hotspotPackage.updateMany({ where: { tenantId: null }, data: { tenantId: tenant.id } }),
        helpers_1.prisma.hotspotMember.updateMany({ where: { tenantId: null }, data: { tenantId: tenant.id } }),
        helpers_1.prisma.hotspotOrder.updateMany({ where: { tenantId: null }, data: { tenantId: tenant.id } })
    ]);
    return tenant;
}
/**
 * Resolve an active hotspot tenant by slug, falling back to default tenant.
 */
async function resolveHotspotTenant(slugOrId) {
    const defaultTenant = await ensureDefaultHotspotTenant();
    const clean = (slugOrId || '').trim().toLowerCase();
    if (!clean || clean === 'default')
        return defaultTenant;
    const found = await helpers_1.prisma.hotspotTenant.findFirst({
        where: {
            isActive: true,
            OR: [{ slug: clean }, { id: clean }]
        }
    });
    return found || defaultTenant;
}
/**
 * Ensure default hotspot packages exist if table is empty.
 */
async function ensureDefaultHotspotPackages(tenantId) {
    const count = await helpers_1.prisma.hotspotPackage.count();
    if (count > 0)
        return;
    const targetTenantId = tenantId || (await ensureDefaultHotspotTenant()).id;
    await helpers_1.prisma.hotspotPackage.createMany({
        data: [
            {
                tenantId: targetTenantId,
                name: 'Paket Harian 24 Jam',
                description: 'Akses WiFi 24 jam nonstop (1 perangkat)',
                price: 3000,
                durationMinutes: 1440,
                rateLimit: '5M/5M',
                sharedUsers: 1,
                isActive: true,
                sortOrder: 1
            },
            {
                tenantId: targetTenantId,
                name: 'Paket Mingguan 7 Hari',
                description: 'Akses WiFi 7 hari penuh (1 perangkat)',
                price: 15000,
                durationMinutes: 10080,
                rateLimit: '10M/10M',
                sharedUsers: 1,
                isActive: true,
                sortOrder: 2
            },
            {
                tenantId: targetTenantId,
                name: 'Paket Bulanan 30 Hari',
                description: 'Akses WiFi 30 hari hemat (2 perangkat)',
                price: 50000,
                durationMinutes: 43200,
                rateLimit: '15M/15M',
                sharedUsers: 2,
                isActive: true,
                sortOrder: 3
            }
        ]
    });
}
/**
 * Sync hotspot member credentials, expiration, and MikroTik rate limit into FreeRADIUS tables.
 */
async function syncMemberToFreeRadius(params) {
    const { username, radiusPassword, expiresAt, rateLimit, sharedUsers } = params;
    const sessionTimeoutSec = Math.max(60, Math.floor((expiresAt.getTime() - Date.now()) / 1000));
    const expirationStr = formatFreeRadiusExpiration(expiresAt);
    await helpers_1.prisma.$transaction([
        helpers_1.prisma.radCheck.deleteMany({
            where: {
                username,
                attribute: { in: ['Cleartext-Password', 'Expiration', 'Simultaneous-Use'] }
            }
        }),
        helpers_1.prisma.radCheck.createMany({
            data: [
                { username, attribute: 'Cleartext-Password', op: ':=', value: radiusPassword },
                { username, attribute: 'Expiration', op: ':=', value: expirationStr },
                { username, attribute: 'Simultaneous-Use', op: ':=', value: String(Math.max(1, sharedUsers || 1)) }
            ]
        }),
        helpers_1.prisma.radReply.deleteMany({
            where: {
                username,
                attribute: { in: ['Mikrotik-Rate-Limit', 'Session-Timeout'] }
            }
        }),
        helpers_1.prisma.radReply.createMany({
            data: [
                { username, attribute: 'Mikrotik-Rate-Limit', op: ':=', value: rateLimit || '5M/5M' },
                { username, attribute: 'Session-Timeout', op: ':=', value: String(sessionTimeoutSec) }
            ]
        })
    ]);
}
/**
 * Mark a HotspotOrder as PAID, extend member expiration, update FreeRADIUS, and notify via WA.
 */
async function activateHotspotOrderPaid(merchantRef) {
    const order = await helpers_1.prisma.hotspotOrder.findUnique({
        where: { merchantRef },
        include: { member: true, package: true, tenant: true }
    });
    if (!order) {
        return { found: false, alreadyPaid: false, order: null };
    }
    if (order.status === 'PAID') {
        return { found: true, alreadyPaid: true, order };
    }
    const now = new Date();
    const voucherExpiresAt = new Date(now.getTime() + order.package.durationMinutes * 60 * 1000);
    const memberExpiresAt = order.member.expiresAt && order.member.expiresAt > voucherExpiresAt
        ? order.member.expiresAt
        : voucherExpiresAt;
    const voucherCode = order.voucherCode || (await generateUniqueVoucherCode(8));
    const [updatedOrder] = await helpers_1.prisma.$transaction([
        helpers_1.prisma.hotspotOrder.update({
            where: { id: order.id },
            data: {
                status: 'PAID',
                paidAt: now,
                voucherCode,
                voucherExpiresAt
            }
        }),
        helpers_1.prisma.hotspotMember.update({
            where: { id: order.memberId },
            data: {
                status: 'active',
                activePackageId: order.packageId,
                expiresAt: memberExpiresAt
            }
        })
    ]);
    // Sinkronkan voucher unik ke FreeRADIUS (username = password = voucherCode)
    // sekaligus hapus kredensial legacy berbasis username member agar tidak menjadi celah multi-login
    await Promise.all([
        syncMemberToFreeRadius({
            username: voucherCode,
            radiusPassword: voucherCode,
            expiresAt: voucherExpiresAt,
            rateLimit: order.package.rateLimit,
            sharedUsers: order.package.sharedUsers
        }),
        helpers_1.prisma.radCheck.deleteMany({ where: { username: order.member.username } }),
        helpers_1.prisma.radReply.deleteMany({ where: { username: order.member.username } })
    ]);
    const brandName = order.tenant?.brandName || 'WiFi Hotspot';
    const portalUrl = order.tenant?.slug && order.tenant.slug !== 'default'
        ? `https://api.absenta.id/h/${order.tenant.slug}`
        : 'https://api.absenta.id/hotspot-portal';
    const targetPhone = (order.member.phone || order.member.username || '').trim();
    if (targetPhone && /\d{8,15}/.test(targetPhone.replace(/\D/g, ''))) {
        const expWib = voucherExpiresAt.toLocaleString('id-ID', {
            timeZone: 'Asia/Jakarta',
            dateStyle: 'medium',
            timeStyle: 'short'
        });
        const waMsg = `*✅ [${brandName}] PEMBAYARAN BERHASIL*\n\n` +
            `Halo *${order.member.fullName || order.member.username}*, kode akses WiFi Anda sudah aktif!\n\n` +
            `*📋 Rincian Transaksi:*\n` +
            `- *No. Order*: ${order.merchantRef}\n` +
            `- *Paket*: ${order.package.name} (${order.package.sharedUsers} perangkat)\n` +
            `- *Total Bayar*: Rp ${Number(order.amount).toLocaleString('id-ID')}\n` +
            `- *Berlaku Hingga*: ${expWib} WIB\n\n` +
            `*🔐 Kode Voucher WiFi Anda:*\n` +
            `- *Kode Akses*: \`${voucherCode}\`\n\n` +
            `Pilih kode atau hubungkan WiFi langsung melalui:\n` +
            `${portalUrl}`;
        whatsapp_service_1.waGateway.sendMessage(targetPhone, waMsg, 'HOTSPOT_CHECKOUT_PAID', 'hotspot').catch((err) => {
            console.warn('[Hotspot WA] Gagal mengirim notifikasi WA:', err?.message || err);
        });
    }
    return { found: true, alreadyPaid: false, order: updatedOrder, expiresAt: voucherExpiresAt };
}
