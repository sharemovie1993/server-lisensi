"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerBillingRoutes = void 0;
exports.processPrivateerTopUp = processPrivateerTopUp;
const crypto_1 = __importDefault(require("crypto"));
const helpers_1 = require("../license/helpers");
const middleware_1 = require("./middleware");
const caddy_service_1 = require("../../services/caddy.service");
const settings_service_1 = require("../../config/settings.service");
const http_1 = require("../../utils/http");
const whatsapp_service_1 = require("../../services/whatsapp.service");
const tripay_resolver_1 = require("../../services/tripay-resolver");
const tripay_service_1 = require("../license/services/tripay.service");
const constants_1 = require("../../config/constants");
async function processPrivateerTopUp(invoice) {
    const cleanPhone = (0, helpers_1.formatWA)(invoice.licenseId);
    const studentName = invoice.schoolName || 'Siswa';
    // Extract sessions count from plan title, e.g. "10 Sesi Belajar" -> 10
    const sessions = parseInt(invoice.planTitle) || 0;
    if (sessions <= 0) {
        throw new Error('Sesi tidak valid pada Invoice planTitle');
    }
    // 1. Upsert UserCredit
    const userCredit = await helpers_1.prisma.userCredit.upsert({
        where: { phone: cleanPhone },
        update: {
            balance: { increment: sessions },
            studentName: studentName
        },
        create: {
            phone: cleanPhone,
            balance: sessions,
            studentName: studentName
        }
    });
    // 2. Create TopUpTransaction
    await helpers_1.prisma.topUpTransaction.create({
        data: {
            userCreditId: userCredit.id,
            amount: sessions,
            pricePaid: invoice.amount || 0,
            invoiceNumber: invoice.invoiceNumber,
            status: 'PAID',
            paidAt: new Date()
        }
    });
    // 3. Send WhatsApp Lunas Notification
    const message = `*💎 [Privateer] TOP-UP BERHASIL (CONFIRMED)*\n\n` +
        `Halo *${studentName}*, pembayaran invoice Anda telah kami konfirmasi secara otomatis. Kuota belajar Anda telah ditambahkan.\n\n` +
        `*📋 Rincian Top-up:*\n` +
        `- *No. Transaksi*: ${invoice.invoiceNumber}\n` +
        `- *Tambahan Sesi*: *+${sessions} Sesi Belajar*\n` +
        `- *Status*: ✅ *LUNAS*\n\n` +
        `*💳 Saldo Sesi Belajar Anda Sekarang:*\n` +
        `- *Total Saldo*: *${userCredit.balance} Sesi Belajar*\n\n` +
        `Terima kasih. Selamat belajar di Privateer! ✨🚀`;
    await whatsapp_service_1.waGateway.sendMessage(cleanPhone, message, 'TOPUP_AUTO_CONFIRM', 'privateer');
}
const registerBillingRoutes = (fastify) => {
    // GET /api/admin/revenue (Get total revenue stats)
    fastify.get('/api/admin/revenue', async (request, reply) => {
        await (0, middleware_1.verifyAdmin)(request, reply);
        if (reply.sent)
            return;
        try {
            const paidInvoices = await helpers_1.prisma.invoice.findMany({
                where: { status: 'paid' }
            });
            const total = paidInvoices.reduce((sum, inv) => sum + inv.amount, 0);
            return reply.send({
                success: true,
                data: {
                    total_revenue: total,
                    formatted_revenue: `Rp ${total.toLocaleString('id-ID')}`
                }
            });
        }
        catch (err) {
            return reply.status(500).send({ success: false, message: 'Gagal mengambil laporan pendapatan.' });
        }
    });
    // GET /api/admin/invoices (Get all invoices)
    fastify.get('/api/admin/invoices', async (request, reply) => {
        await (0, middleware_1.verifyAdmin)(request, reply);
        if (reply.sent)
            return;
        try {
            const list = await helpers_1.prisma.invoice.findMany({
                orderBy: { createdAt: 'desc' }
            });
            const mapped = list.map(i => ({
                id: i.id,
                invoice_number: i.invoiceNumber,
                license_id: i.licenseId,
                school_name: i.schoolName,
                product_id: (0, helpers_1.normalizeProductId)(i.productId),
                plan_title: i.planTitle,
                amount: i.amount,
                status: i.status,
                payment_method: i.paymentMethod,
                expired_time: i.expiredTime,
                paid_at: i.paidAt ? i.paidAt.toISOString() : null,
                created_at: i.createdAt,
                payment_instructions: i.paymentInstructions,
                payment_proof: i.paymentProof
            }));
            return reply.send({ success: true, data: mapped });
        }
        catch (err) {
            return reply.status(500).send({ success: false, message: 'Gagal mengambil daftar invoice.' });
        }
    });
    // POST /api/admin/invoices (Create manual B2B/VPS/SaaS invoice)
    fastify.post('/api/admin/invoices', async (request, reply) => {
        await (0, middleware_1.verifyAdmin)(request, reply);
        if (reply.sent)
            return;
        const body = (request.body || {});
        const schoolName = String(body.schoolName || '').trim();
        const rawProductId = String(body.productId || '').trim();
        if (!schoolName || !rawProductId) {
            return reply.status(400).send({
                success: false,
                message: 'Nama Klien/Sekolah dan Produk wajib diisi.'
            });
        }
        try {
            const product = await helpers_1.prisma.product.findFirst({
                where: {
                    OR: [{ id: rawProductId }, { id: (0, helpers_1.normalizeProductId)(rawProductId) }]
                }
            });
            if (!product) {
                return reply.status(404).send({ success: false, message: 'Produk tidak ditemukan.' });
            }
            const plan = body.planId
                ? await helpers_1.prisma.plan.findUnique({ where: { id: String(body.planId).trim() } })
                : null;
            const cycle = (body.billingCycle || 'MONTHLY').toUpperCase();
            let computedAmount = Number(body.amount);
            if (!Number.isFinite(computedAmount) || computedAmount <= 0) {
                if (plan) {
                    computedAmount = cycle === 'YEARLY'
                        ? (plan.priceYearly || plan.priceMonthly * 12)
                        : cycle === 'ONETIME'
                            ? (plan.priceOnetime || plan.priceYearly || plan.priceMonthly)
                            : (plan.priceMonthly || plan.priceYearly);
                }
            }
            const finalAmount = Math.round(Number(computedAmount || 0));
            if (finalAmount <= 0) {
                return reply.status(400).send({
                    success: false,
                    message: 'Nominal tagihan harus lebih besar dari 0.'
                });
            }
            const cycleLabel = cycle === 'YEARLY' ? 'Tahunan' : cycle === 'ONETIME' ? 'Sekali Bayar' : 'Bulanan';
            const hasCycleSuffix = plan?.name && (plan.name.toLowerCase().includes('bulanan') || plan.name.toLowerCase().includes('tahunan'));
            const resolvedPlanTitle = String(body.planTitle || '').trim() || (plan ? (hasCycleSuffix ? plan.name : `${plan.name} (${cycleLabel})`) : `${product.name} (${cycleLabel})`);
            const durationDays = cycle === 'YEARLY' ? 365 : cycle === 'ONETIME' ? 3650 : 30;
            const now = new Date();
            let issueDate = now;
            const hasCustomDate = Boolean(body.invoiceDate && /^\d{4}-\d{2}-\d{2}$/.test(String(body.invoiceDate).trim()));
            const hasCustomTime = Boolean(body.invoiceTime && /^\d{2}:\d{2}$/.test(String(body.invoiceTime).trim()));
            if (hasCustomDate || hasCustomTime) {
                const datePartStr = hasCustomDate
                    ? String(body.invoiceDate).trim()
                    : new Date(now.getTime() + 7 * 3600000).toISOString().slice(0, 10);
                const timePartStr = hasCustomTime ? String(body.invoiceTime).trim() : '09:00';
                const parsedIssue = new Date(`${datePartStr}T${timePartStr}:00+07:00`);
                if (!isNaN(parsedIssue.getTime())) {
                    issueDate = parsedIssue;
                }
            }
            const targetExpiresAt = new Date(issueDate.getTime() + durationDays * 86400000).toISOString().split('T')[0];
            const markAsPaid = Boolean(body.markAsPaid);
            const expiryHours = Math.max(1, Number(body.expiryHours || 72));
            const expiredTimeIso = new Date(issueDate.getTime() + expiryHours * 3600000).toISOString();
            const prefix = (product.prefix || 'INV').toUpperCase();
            const requestedMethod = String(body.paymentMethod || 'manual').trim() || 'manual';
            const isManualMethod = requestedMethod.toLowerCase() === 'manual';
            const datePart = issueDate.toISOString().slice(0, 10).replace(/-/g, '');
            const randInv = crypto_1.default.randomBytes(2).toString('hex').toUpperCase();
            const invoiceNumber = `INV-${prefix}-${datePart}-${randInv}`;
            let invoiceAmount = finalAmount;
            let resolvedExpiredTime = expiredTimeIso;
            let resolvedPaymentInstructions = body.notes ? { notes: String(body.notes).trim() } : undefined;
            // Jika belum lunas & memilih channel Payment Gateway aktif pada produk induk → buat transaksi Tripay sungguhan
            if (!markAsPaid && !isManualMethod) {
                const tripayCfg = await (0, tripay_resolver_1.getTripayConfigByProductId)(product.id);
                if (!tripayCfg.merchantCode || !tripayCfg.apiKey || !tripayCfg.privateKey) {
                    return reply.status(400).send({
                        success: false,
                        message: `Konfigurasi Payment Gateway Tripay (${tripayCfg.mode}) untuk produk ${product.name} belum lengkap.`
                    });
                }
                const signature = (0, tripay_service_1.buildTripaySignature)(tripayCfg.merchantCode, invoiceNumber, finalAmount, tripayCfg.privateKey);
                const tripayPayload = (0, tripay_service_1.buildTripayPayload)({
                    method: requestedMethod,
                    merchantRef: invoiceNumber,
                    amount: finalAmount,
                    customerName: schoolName,
                    customerEmail: (await (0, settings_service_1.getSetting)('billing_email', 'billing@absenta.id')) || 'billing@absenta.id',
                    customerPhone: body.customerPhone ? (0, helpers_1.formatWA)(body.customerPhone) : ((await (0, settings_service_1.getSetting)('contact_phone', '087779937341')) || '087779937341'),
                    sku: plan?.id || product.id.toUpperCase(),
                    itemName: resolvedPlanTitle,
                    expirySeconds: Math.max(constants_1.TRIPAY_EXPIRY_SECONDS, expiryHours * 3600),
                    signature
                });
                const tx = await (0, tripay_service_1.createTripayTransaction)(tripayPayload, tripayCfg.apiUrl, tripayCfg.apiKey);
                if (!tx) {
                    return reply.status(502).send({
                        success: false,
                        message: `Gagal membuat transaksi di Tripay (${tripayCfg.mode}) untuk metode ${requestedMethod}.`
                    });
                }
                invoiceAmount = Number(tx.amount) || finalAmount;
                if (tx.expired_time) {
                    resolvedExpiredTime = new Date(Number(tx.expired_time) * 1000).toISOString();
                }
                resolvedPaymentInstructions = {
                    instructions: tx.instructions || [],
                    pay_code: tx.pay_code || '',
                    qr_url: tx.qr_url || '',
                    reference: tx.reference || '',
                    checkout_url: tx.checkout_url || '',
                    gateway_mode: tripayCfg.mode,
                    ...(body.notes ? { notes: String(body.notes).trim() } : {})
                };
            }
            const created = await helpers_1.prisma.$transaction(async (tx) => {
                let targetLicenseId = body.licenseId ? String(body.licenseId).trim() : '';
                let linkedLicense = null;
                if (targetLicenseId) {
                    linkedLicense = await tx.license.findUnique({ where: { id: targetLicenseId } });
                    if (!linkedLicense)
                        targetLicenseId = '';
                }
                let resolvedSchoolName = schoolName;
                if (linkedLicense?.requestedSlug && !resolvedSchoolName.includes('|')) {
                    resolvedSchoolName = `${resolvedSchoolName} | ${linkedLicense.requestedSlug}`;
                }
                if (!targetLicenseId) {
                    const randKey = crypto_1.default.randomBytes(4).toString('hex').toUpperCase();
                    linkedLicense = await tx.license.create({
                        data: {
                            licenseKey: `${prefix}-${now.getFullYear()}-${randKey}`,
                            productId: product.id,
                            schoolName: resolvedSchoolName,
                            deviceLimit: plan?.deviceLimit || 1,
                            isUnlimited: 0,
                            expiresAt: targetExpiresAt,
                            status: markAsPaid ? 'active' : 'pending',
                            isActive: markAsPaid ? 1 : 0,
                            planId: plan?.id || null,
                            operatorPhone: body.customerPhone ? (0, helpers_1.formatWA)(body.customerPhone) : null,
                            entitlementStatus: 'ACTIVE',
                        }
                    });
                    targetLicenseId = linkedLicense.id;
                }
                else if (markAsPaid && linkedLicense && linkedLicense.status !== 'active') {
                    await tx.license.update({
                        where: { id: targetLicenseId },
                        data: { status: 'active', isActive: 1, expiresAt: targetExpiresAt }
                    });
                }
                const invoice = await tx.invoice.create({
                    data: {
                        invoiceNumber,
                        licenseId: targetLicenseId,
                        schoolName: resolvedSchoolName,
                        productId: product.id,
                        planId: plan?.id || null,
                        planTitle: resolvedPlanTitle,
                        amount: invoiceAmount,
                        subtotalAmount: finalAmount,
                        shippingCost: 0,
                        totalAmount: invoiceAmount,
                        status: markAsPaid ? 'paid' : 'unpaid',
                        paymentMethod: requestedMethod,
                        expiredTime: resolvedExpiredTime,
                        paidAt: markAsPaid ? issueDate : null,
                        createdAt: issueDate,
                        itemsJson: [
                            {
                                name: resolvedPlanTitle,
                                qty: 1,
                                price: finalAmount,
                                notes: body.notes ? String(body.notes).trim() : undefined,
                            }
                        ],
                        paymentInstructions: resolvedPaymentInstructions,
                    }
                });
                if (markAsPaid) {
                    await tx.subscription.create({
                        data: {
                            licenseId: targetLicenseId,
                            schoolName: resolvedSchoolName,
                            productId: product.id,
                            planId: plan?.id || 'CUSTOM',
                            status: 'active',
                            startDate: issueDate.toISOString().slice(0, 10),
                            endDate: targetExpiresAt,
                        }
                    });
                }
                return { invoice, linkedLicense };
            });
            if (markAsPaid && created.linkedLicense?.requestedSlug) {
                const dbMainDomain = await (0, settings_service_1.getSetting)('main_domain', 'absenta.id');
                const schoolDomain = `https://${created.linkedLicense.requestedSlug}.${dbMainDomain}`;
                const callbackUrl = `${schoolDomain}/api/billing/subscriptions/license/callback`;
                (0, http_1.httpPost)(callbackUrl, {
                    license_key: created.linkedLicense.licenseKey,
                    tenant_id: created.linkedLicense.requestedSlug
                }, {}, 6000)
                    .then(res => console.log('[Manual Invoice Inject Callback Success]', res.status))
                    .catch(err => console.log('[Manual Invoice Inject Callback Offline/NAT]', err.message));
            }
            const inv = created.invoice;
            return reply.status(201).send({
                success: true,
                message: `Invoice ${inv.invoiceNumber} berhasil diterbitkan!`,
                data: {
                    id: inv.id,
                    invoice_number: inv.invoiceNumber,
                    license_id: inv.licenseId,
                    school_name: inv.schoolName,
                    product_id: (0, helpers_1.normalizeProductId)(inv.productId),
                    plan_title: inv.planTitle,
                    amount: inv.amount,
                    status: inv.status,
                    payment_method: inv.paymentMethod,
                    expired_time: inv.expiredTime,
                    paid_at: inv.paidAt ? inv.paidAt.toISOString() : null,
                    created_at: inv.createdAt,
                }
            });
        }
        catch (err) {
            return reply.status(500).send({
                success: false,
                message: 'Gagal menerbitkan invoice manual: ' + (err?.message || 'Internal error')
            });
        }
    });
    // GET /api/admin/subscriptions (Get all subscriptions)
    fastify.get('/api/admin/subscriptions', async (request, reply) => {
        await (0, middleware_1.verifyAdmin)(request, reply);
        if (reply.sent)
            return;
        try {
            const [list, plans, products, paidInvoices] = await Promise.all([
                helpers_1.prisma.subscription.findMany({
                    include: {
                        license: true
                    },
                    orderBy: { id: 'desc' }
                }),
                helpers_1.prisma.plan.findMany(),
                helpers_1.prisma.product.findMany(),
                helpers_1.prisma.invoice.findMany({
                    where: { status: { in: ['paid', 'PAID'] } },
                    select: { licenseId: true, schoolName: true }
                })
            ]);
            const planMap = new Map(plans.map(p => [(p.id || '').toLowerCase(), p]));
            const productMap = new Map(products.map(p => [(p.id || '').toLowerCase(), p]));
            const paidLicenseIds = new Set(paidInvoices.map(inv => inv.licenseId).filter(Boolean));
            const paidSchoolNames = new Set(paidInvoices.map(inv => {
                const parts = inv.schoolName ? inv.schoolName.split('|') : [];
                return (parts[0] ? parts[0].trim() : (inv.schoolName || '')).toLowerCase();
            }).filter(Boolean));
            const mapped = list.map(s => {
                const parts = s.schoolName ? s.schoolName.split('|') : [];
                const namePart = parts[0] ? parts[0].trim() : '';
                const realSchoolName = namePart || s.license?.schoolName || 'Sekolah Tidak Dikenal';
                const slug = parts[1] ? parts[1].trim() : (s.license?.requestedSlug || '');
                const licenseKey = s.license?.licenseKey || '';
                const cleanProductId = (0, helpers_1.normalizeProductId)(s.productId);
                const prod = productMap.get(cleanProductId.toLowerCase()) || productMap.get((s.productId || '').toLowerCase());
                const productName = prod ? prod.name : 'Platform Cakola';
                const plan = planMap.get((s.planId || '').toLowerCase());
                let rawPlanName = s.planId === 'saas-node' ? 'Akses Portal Utama' : (plan ? plan.name : s.planId || 'Standard');
                if (rawPlanName && rawPlanName.includes('_')) {
                    rawPlanName = rawPlanName
                        .split('_')
                        .map(word => word.charAt(0).toUpperCase() + word.slice(1))
                        .join(' ');
                }
                const isPaid = (s.licenseId && paidLicenseIds.has(s.licenseId)) || paidSchoolNames.has(realSchoolName.toLowerCase());
                const isTrial = !isPaid;
                return {
                    id: s.id,
                    license_id: s.licenseId,
                    licenseId: s.licenseId,
                    school_name: realSchoolName,
                    schoolName: realSchoolName,
                    tenant_id: realSchoolName,
                    tenantId: realSchoolName,
                    slug,
                    licenseKey,
                    serverName: s.license?.schoolName || 'Server Induk',
                    server_name: s.license?.schoolName || 'Server Induk',
                    serverLastHeartbeatAt: s.license?.lastHeartbeatAt || null,
                    product_id: (0, helpers_1.normalizeProductId)(s.productId),
                    productId: (0, helpers_1.normalizeProductId)(s.productId),
                    productName,
                    product_name: productName,
                    plan_id: s.planId,
                    planId: s.planId,
                    plan_name: rawPlanName,
                    planName: rawPlanName,
                    status: s.status ? s.status.toUpperCase() : 'PENDING',
                    start_date: s.startDate,
                    startDate: s.startDate,
                    end_date: s.endDate,
                    endDate: s.endDate,
                    created_at: s.createdAt,
                    createdAt: s.createdAt,
                    isTrial
                };
            });
            return reply.send({ success: true, data: mapped });
        }
        catch (err) {
            return reply.status(500).send({ success: false, message: 'Gagal mengambil daftar langganan.' });
        }
    });
    // GET /api/admin/privateer/topups (Get Privateer topups history)
    fastify.get('/api/admin/privateer/topups', async (request, reply) => {
        await (0, middleware_1.verifyAdmin)(request, reply);
        if (reply.sent)
            return;
        try {
            const [credits, transactions] = await Promise.all([
                helpers_1.prisma.userCredit.findMany({
                    orderBy: { balance: 'desc' }
                }),
                helpers_1.prisma.topUpTransaction.findMany({
                    include: {
                        userCredit: true
                    },
                    orderBy: { createdAt: 'desc' }
                })
            ]);
            const mappedCredits = credits.map(c => ({
                id: c.id,
                phone: c.phone,
                balance: c.balance,
                studentName: c.studentName,
                createdAt: c.createdAt,
                updatedAt: c.updatedAt
            }));
            const mappedTx = transactions.map(t => ({
                id: t.id,
                phone: t.userCredit.phone,
                studentName: t.userCredit.studentName || 'Siswa',
                amount: t.amount,
                pricePaid: t.pricePaid,
                invoiceNumber: t.invoiceNumber,
                status: t.status,
                paidAt: t.paidAt,
                createdAt: t.createdAt
            }));
            return reply.send({
                success: true,
                data: {
                    credits: mappedCredits,
                    transactions: mappedTx
                }
            });
        }
        catch (err) {
            return reply.status(500).send({ success: false, message: 'Gagal mengambil riwayat top-up Privateer: ' + err.message });
        }
    });
    // POST /api/admin/privateer/manual-topup (Process Manual Top-up for Privateer)
    fastify.post('/api/admin/privateer/manual-topup', async (request, reply) => {
        await (0, middleware_1.verifyAdmin)(request, reply);
        if (reply.sent)
            return;
        const { phone, studentName, sessions, price } = request.body;
        if (!phone || !studentName || !sessions) {
            return reply.status(400).send({ success: false, message: 'Parameter phone, studentName, dan sessions wajib diisi.' });
        }
        try {
            const cleanPhone = (0, helpers_1.formatWA)(phone);
            const invoiceNumber = `INV-PVT-MAN-${Math.floor(1000 + Math.random() * 9000)}-${new Date().getFullYear()}`;
            const userCredit = await helpers_1.prisma.userCredit.upsert({
                where: { phone: cleanPhone },
                update: {
                    balance: { increment: sessions },
                    studentName: studentName
                },
                create: {
                    phone: cleanPhone,
                    balance: sessions,
                    studentName: studentName
                }
            });
            await helpers_1.prisma.topUpTransaction.create({
                data: {
                    userCreditId: userCredit.id,
                    amount: sessions,
                    pricePaid: price || 0,
                    invoiceNumber: invoiceNumber,
                    status: 'PAID',
                    paidAt: new Date()
                }
            });
            const message = `*💎 [Privateer] TOP-UP MANUAL BERHASIL (CASH)*\n\n` +
                `Halo *${studentName}*, kuota belajar Anda telah ditambahkan oleh Admin.\n\n` +
                `*📋 Rincian Top-up:*\n` +
                `- *No. Transaksi*: ${invoiceNumber}\n` +
                `- *Tambahan Sesi*: *+${sessions} Sesi Belajar*\n` +
                `- *Status*: ✅ *DITERIMA & LUNAS*\n\n` +
                `*💳 Saldo Sesi Belajar Anda Sekarang:*\n` +
                `- *Total Saldo*: *${userCredit.balance} Sesi Belajar*\n\n` +
                `Terima kasih. Selamat belajar di Privateer! ✨🚀`;
            await whatsapp_service_1.waGateway.sendMessage(cleanPhone, message, 'TOPUP_MANUAL', 'privateer');
            return reply.send({
                success: true,
                message: 'Top-up manual berhasil diproses dan saldo telah ditambahkan.',
                data: userCredit
            });
        }
        catch (err) {
            return reply.status(500).send({ success: false, message: 'Gagal memproses top-up manual: ' + err.message });
        }
    });
    // POST /api/admin/subscriptions/migrate (Migrate all school subscriptions to another server)
    fastify.post('/api/admin/subscriptions/migrate', async (request, reply) => {
        await (0, middleware_1.verifyAdmin)(request, reply);
        if (reply.sent)
            return;
        const { schoolName, targetLicenseId } = request.body;
        if (!schoolName || !targetLicenseId) {
            return reply.status(400).send({ success: false, message: 'Parameter schoolName dan targetLicenseId wajib diisi.' });
        }
        try {
            const targetLic = await helpers_1.prisma.license.findUnique({
                where: { id: targetLicenseId }
            });
            if (!targetLic) {
                return reply.status(404).send({ success: false, message: 'Server target tidak ditemukan.' });
            }
            const updateRes = await helpers_1.prisma.subscription.updateMany({
                where: { schoolName: { startsWith: schoolName } },
                data: { licenseId: targetLicenseId }
            });
            if (targetLic.productId !== 'privateer') {
                await (0, caddy_service_1.triggerCaddySync)();
            }
            return reply.send({
                success: true,
                message: `Berhasil memindahkan ${updateRes.count} langganan sekolah ke server ${targetLic.schoolName}.`,
            });
        }
        catch (err) {
            return reply.status(500).send({ success: false, message: 'Gagal memindahkan server: ' + err.message });
        }
    });
    // POST /api/admin/invoices/pay/:id (Manually mark invoice as paid)
    fastify.post('/api/admin/invoices/pay/:id', async (request, reply) => {
        await (0, middleware_1.verifyAdmin)(request, reply);
        if (reply.sent)
            return;
        const { id } = request.params;
        try {
            const invoice = await helpers_1.prisma.invoice.findUnique({
                where: { id: id }
            });
            if (!invoice) {
                return reply.status(404).send({ success: false, message: 'Invoice tidak ditemukan.' });
            }
            // Idempotency: klaim invoice secara ATOMIK. Hanya pemroses pertama yang berhasil
            // mengubah status dari non-paid → paid yang boleh melanjutkan aktivasi. Mencegah
            // aktivasi/perpanjangan ganda bila endpoint dipanggil berulang atau bersamaan.
            const claim = await helpers_1.prisma.invoice.updateMany({
                where: { id: id, status: { not: 'paid' } },
                data: { status: 'paid', paidAt: new Date() }
            });
            if (claim.count === 0) {
                return reply.send({ success: true, message: 'Invoice sudah lunas.' });
            }
            const updatedInvoice = await helpers_1.prisma.invoice.findUnique({
                where: { id: id }
            });
            if ((0, helpers_1.normalizeProductId)(invoice.productId) === 'privateer') {
                await processPrivateerTopUp(updatedInvoice);
                return reply.send({ success: true, message: 'Transaksi Privateer dikonfirmasi & sesi berhasil ditambahkan!' });
            }
            const existingLic = await helpers_1.prisma.license.findUnique({
                where: { id: invoice.licenseId }
            });
            const planId = (invoice.planId || '').toLowerCase();
            let days = 30;
            if (planId.includes('tahun') || planId.includes('annual') || planId.includes('yearly'))
                days = 365;
            else if (planId.includes('sem') || planId.includes('semester'))
                days = 180;
            else if (planId.includes('lifetime'))
                days = 3650;
            // 🛡️ Guard Lock: Jika invoice salah menempel ke server node, redirect ke lisensi tenant
            let targetLic = existingLic;
            let tenantSlugForGuard = (existingLic?.requestedSlug || existingLic?.tenantIdentifier || '').trim().toLowerCase();
            if (!tenantSlugForGuard && invoice.schoolName && invoice.schoolName.includes('|')) {
                tenantSlugForGuard = invoice.schoolName.split('|')[1].trim().toLowerCase();
            }
            if (existingLic && (existingLic.nodeType === 'SERVER_SAAS' || existingLic.nodeType === 'SERVER_ONPREMISE') && tenantSlugForGuard) {
                const realTenantLic = await helpers_1.prisma.license.findFirst({
                    where: {
                        requestedSlug: tenantSlugForGuard,
                        productId: invoice.productId || 'cakola',
                        nodeType: { notIn: ['SERVER_SAAS', 'SERVER_ONPREMISE'] }
                    }
                });
                if (realTenantLic) {
                    targetLic = realTenantLic;
                }
            }
            // Akumulasi masa aktif jika lisensi saat ini masih aktif
            const today = new Date();
            const todayStr = today.toISOString().slice(0, 10);
            let baseDate = new Date();
            let isRenewalAccumulation = false;
            if (targetLic && targetLic.nodeType !== 'SERVER_SAAS' && targetLic.nodeType !== 'SERVER_ONPREMISE') {
                if (targetLic.status === 'active' && targetLic.expiresAt && targetLic.expiresAt > todayStr) {
                    if (targetLic.expiresAt < '2090-01-01') {
                        const currentExp = new Date(targetLic.expiresAt);
                        if (!isNaN(currentExp.getTime())) {
                            baseDate = currentExp;
                            isRenewalAccumulation = true;
                        }
                    }
                }
            }
            const cycleStartDate = isRenewalAccumulation && targetLic?.expiresAt
                ? targetLic.expiresAt
                : todayStr;
            baseDate.setDate(baseDate.getDate() + days);
            const expiresStr = baseDate.toISOString().slice(0, 10);
            const lic = await helpers_1.prisma.license.update({
                where: { id: targetLic?.id || invoice.licenseId },
                data: { status: 'active', isActive: 1, expiresAt: expiresStr }
            });
            // Simpan Subscription cycle baru
            await helpers_1.prisma.subscription.create({
                data: {
                    licenseId: lic.id,
                    schoolName: invoice.schoolName,
                    productId: lic.productId,
                    planId,
                    status: 'active',
                    startDate: cycleStartDate,
                    endDate: expiresStr
                }
            });
            if (lic.requestedSlug) {
                const dbMainDomain = await (0, settings_service_1.getSetting)('main_domain', 'absenta.id');
                const schoolDomain = `https://${lic.requestedSlug}.${dbMainDomain}`;
                const callbackUrl = `${schoolDomain}/api/billing/subscriptions/license/callback`;
                (0, http_1.httpPost)(callbackUrl, { license_key: lic.licenseKey, tenant_id: lic.requestedSlug }, {}, 6000)
                    .then(res => console.log('[Manual Approval Callback Push Success]', res.status))
                    .catch(err => console.log('[Manual Approval Callback Push Offline/NAT]', err.message));
            }
            // Kirim Notifikasi WA Lunas ke Operator Pembeli
            if (lic.operatorPhone) {
                const isBundled = (lic.includeVpn === 1) || planId.includes('paket_lengkap') || (invoice.planTitle || '').toLowerCase().includes('paket lengkap');
                (0, helpers_1.sendLicenseWhatsAppNotification)({
                    phone: lic.operatorPhone,
                    schoolName: invoice.schoolName,
                    slug: lic.requestedSlug,
                    prodId: lic.productId,
                    planName: invoice.planTitle,
                    key: lic.licenseKey,
                    invoiceNum: invoice.invoiceNumber,
                    amount: Number(invoice.amount),
                    paymentMethod: invoice.paymentMethod,
                    status: 'paid',
                    isRenewal: isRenewalAccumulation,
                    expiresAt: expiresStr,
                    isBundledVpn: isBundled
                }).catch(e => console.error('[Manual Approval WA Notify Error]', e.message));
            }
            if (invoice.productId !== 'privateer' && lic.productId !== 'privateer') {
                await (0, caddy_service_1.triggerCaddySync)();
            }
            return reply.send({ success: true, message: 'Invoice berhasil dikonfirmasi lunas secara manual!' });
        }
        catch (err) {
            console.error('[Manual Approval Error]', err.message);
            return reply.status(500).send({ success: false, message: 'Gagal mengonfirmasi invoice: ' + err.message });
        }
    });
    // POST /api/admin/subscriptions/bulk-delete (Bulk delete subscriptions)
    fastify.post('/api/admin/subscriptions/bulk-delete', async (request, reply) => {
        await (0, middleware_1.verifyAdmin)(request, reply);
        if (reply.sent)
            return;
        const { ids } = request.body;
        if (!ids || !Array.isArray(ids) || ids.length === 0) {
            return reply.status(400).send({ success: false, message: 'ID langganan tidak valid.' });
        }
        try {
            await helpers_1.prisma.subscription.deleteMany({
                where: { id: { in: ids } }
            });
            return reply.send({ success: true, message: `${ids.length} langganan berhasil dihapus.` });
        }
        catch (err) {
            return reply.status(500).send({ success: false, message: 'Gagal menghapus langganan: ' + err.message });
        }
    });
    // DELETE /api/admin/invoices/:id (Delete an invoice)
    fastify.delete('/api/admin/invoices/:id', async (request, reply) => {
        await (0, middleware_1.verifyAdmin)(request, reply);
        if (reply.sent)
            return;
        const { id } = request.params;
        try {
            const existing = await helpers_1.prisma.invoice.findUnique({ where: { id } });
            if (!existing) {
                return reply.status(404).send({ success: false, message: 'Invoice tidak ditemukan.' });
            }
            await helpers_1.prisma.invoice.delete({ where: { id } });
            return reply.send({ success: true, message: `Invoice ${existing.invoiceNumber} berhasil dihapus.` });
        }
        catch (err) {
            return reply.status(500).send({ success: false, message: 'Gagal menghapus invoice: ' + (err?.message || 'Internal error') });
        }
    });
};
exports.registerBillingRoutes = registerBillingRoutes;
