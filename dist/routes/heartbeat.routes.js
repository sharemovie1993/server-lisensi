"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.heartbeatRoutes = void 0;
const client_1 = require("@prisma/client");
const api_key_handshake_middleware_1 = require("../middlewares/api-key-handshake.middleware");
const risk_service_1 = require("../modules/risk/services/risk.service");
const prisma = new client_1.PrismaClient();
const heartbeatRoutes = async (fastify) => {
    fastify.post('/api/platform/heartbeat', { preHandler: api_key_handshake_middleware_1.apiKeyHandshakeMiddleware }, async (request, reply) => {
        try {
            const license = request.license;
            const { activeUsers, dbSize, memoryUsage, cpuUsage, localAvgResponseTimeMs, publicAvgResponseTimeMs, avgResponseTimeMs, requestsCount, localRequestsToday, publicRequestsToday, lastTapped, deployMode, schoolName, appDomain, hostname, osType, tenants, easyTunnelTelemetry } = request.body;
            if (typeof activeUsers === 'undefined' || typeof dbSize === 'undefined' || typeof memoryUsage === 'undefined') {
                return reply.status(400).send({ success: false, message: 'Invalid payload metrics.' });
            }
            // 0. Update the telemetry directly to the License model
            const updateData = {
                lastHeartbeatAt: new Date(),
                deployMode: deployMode || 'local',
                activeUsers: Number(activeUsers),
                dbSize: Number(dbSize),
                memoryUsage: Number(memoryUsage),
                lastTapped: new Date(lastTapped)
            };
            if (typeof cpuUsage !== 'undefined' && cpuUsage !== null) {
                updateData.cpuUsage = Number(cpuUsage);
            }
            if (typeof localAvgResponseTimeMs !== 'undefined' && localAvgResponseTimeMs !== null) {
                updateData.localAvgResponseTimeMs = Number(localAvgResponseTimeMs);
            }
            else if (typeof avgResponseTimeMs !== 'undefined' && avgResponseTimeMs !== null) {
                updateData.localAvgResponseTimeMs = Number(avgResponseTimeMs);
            }
            if (typeof publicAvgResponseTimeMs !== 'undefined' && publicAvgResponseTimeMs !== null) {
                updateData.publicAvgResponseTimeMs = Number(publicAvgResponseTimeMs);
            }
            if (typeof localRequestsToday !== 'undefined' && localRequestsToday !== null) {
                updateData.localRequestsToday = Number(localRequestsToday);
            }
            if (typeof publicRequestsToday !== 'undefined' && publicRequestsToday !== null) {
                updateData.publicRequestsToday = Number(publicRequestsToday);
            }
            if (easyTunnelTelemetry && Array.isArray(easyTunnelTelemetry) && easyTunnelTelemetry.length > 0) {
                const item = easyTunnelTelemetry[0];
                updateData.networkMode = item.networkMode || 'HYBRID_SPLIT_DNS';
                if (item.localRequestsToday !== undefined)
                    updateData.localRequestsToday = item.localRequestsToday;
                if (item.publicRequestsToday !== undefined)
                    updateData.publicRequestsToday = item.publicRequestsToday;
                if (item.localAvgResponseTimeMs !== undefined)
                    updateData.localAvgResponseTimeMs = item.localAvgResponseTimeMs;
                if (item.publicAvgResponseTimeMs !== undefined)
                    updateData.publicAvgResponseTimeMs = item.publicAvgResponseTimeMs;
            }
            if (schoolName && schoolName.trim()) {
                updateData.schoolName = schoolName.trim();
            }
            if (hostname && hostname.trim()) {
                updateData.activeHostname = hostname.trim();
            }
            if (osType && osType.trim()) {
                updateData.activeOs = osType.trim();
            }
            if (appDomain && appDomain.trim()) {
                const cleanDomain = appDomain.trim().toLowerCase();
                const domainParts = cleanDomain.split('.');
                const isSubdomain = cleanDomain.endsWith('.absenta.id') && domainParts.length >= 3;
                if (isSubdomain) {
                    updateData.requestedSlug = domainParts[0];
                    updateData.customDomain = null;
                }
                else {
                    updateData.requestedSlug = null;
                    updateData.customDomain = cleanDomain;
                }
            }
            const incomingBody = request.body || {};
            const netObj = incomingBody.network || {};
            const rxKbps = incomingBody.rxKbps ?? netObj.rxKbps ?? null;
            const txKbps = incomingBody.txKbps ?? netObj.txKbps ?? null;
            const peakRxKbps = incomingBody.peakRxKbps ?? netObj.peakRxKbps ?? rxKbps;
            const peakTxKbps = incomingBody.peakTxKbps ?? netObj.peakTxKbps ?? txKbps;
            const netIface = incomingBody.primaryIface ?? netObj.interface ?? null;
            if (rxKbps !== null && !isNaN(Number(rxKbps)))
                updateData.netRxKbps = Number(rxKbps);
            if (txKbps !== null && !isNaN(Number(txKbps)))
                updateData.netTxKbps = Number(txKbps);
            if (peakRxKbps !== null && !isNaN(Number(peakRxKbps)))
                updateData.netPeakRxKbps = Number(peakRxKbps);
            if (peakTxKbps !== null && !isNaN(Number(peakTxKbps)))
                updateData.netPeakTxKbps = Number(peakTxKbps);
            if (netIface && typeof netIface === 'string')
                updateData.netIface = netIface.trim();
            await prisma.license.update({
                where: { id: license.id },
                data: updateData
            });
            // 0.1 Record time-series metric log (rolling 2-minute window snapshots)
            try {
                const respTime = (typeof avgResponseTimeMs !== 'undefined' && avgResponseTimeMs !== null)
                    ? Number(avgResponseTimeMs)
                    : ((typeof localAvgResponseTimeMs !== 'undefined' && localAvgResponseTimeMs !== null) ? Number(localAvgResponseTimeMs) : null);
                await prisma.serverMetricLog.create({
                    data: {
                        licenseId: license.id,
                        cpuUsage: (typeof cpuUsage !== 'undefined' && cpuUsage !== null) ? Number(cpuUsage) : null,
                        memoryUsage: Number(memoryUsage),
                        responseTimeMs: respTime,
                        localLatencyMs: (typeof localAvgResponseTimeMs !== 'undefined' && localAvgResponseTimeMs !== null) ? Number(localAvgResponseTimeMs) : null,
                        publicLatencyMs: (typeof publicAvgResponseTimeMs !== 'undefined' && publicAvgResponseTimeMs !== null) ? Number(publicAvgResponseTimeMs) : null,
                        requestsCount: (typeof requestsCount !== 'undefined' && requestsCount !== null) ? Number(requestsCount) : 0,
                        activeUsers: Number(activeUsers),
                        dbSize: Number(dbSize),
                        rxKbps: rxKbps !== null && !isNaN(Number(rxKbps)) ? Number(rxKbps) : null,
                        txKbps: txKbps !== null && !isNaN(Number(txKbps)) ? Number(txKbps) : null,
                        peakRxKbps: peakRxKbps !== null && !isNaN(Number(peakRxKbps)) ? Number(peakRxKbps) : null,
                        peakTxKbps: peakTxKbps !== null && !isNaN(Number(peakTxKbps)) ? Number(peakTxKbps) : null,
                        recordedAt: new Date()
                    }
                });
            }
            catch (logErr) {
                console.error('[Heartbeat] Failed to insert metric log:', logErr.message);
            }
            // 0.5 Sync tenant list from multi-tenant server into subscriptions table
            if (tenants && Array.isArray(tenants) && tenants.length > 0) {
                const existingSubs = await prisma.subscription.findMany({
                    where: { licenseId: license.id },
                    select: { id: true, schoolName: true, planId: true }
                });
                // Prune saas-node placeholder subscriptions if tenant was removed from node
                const incomingNames = tenants.map(t => (t.name || '').trim().toLowerCase()).filter(Boolean);
                const incomingSlugs = tenants.map(t => (t.subdomain || '').trim().toLowerCase()).filter(Boolean);
                for (const s of existingSubs) {
                    if (s.planId === 'saas-node') {
                        const parts = s.schoolName.split('|');
                        const sName = parts[0].trim().toLowerCase();
                        const sSlug = parts[1] ? parts[1].trim().toLowerCase() : '';
                        const matchName = incomingNames.includes(sName);
                        const matchSlug = sSlug && incomingSlugs.includes(sSlug);
                        if (!matchName && !matchSlug) {
                            await prisma.subscription.delete({ where: { id: s.id } }).catch(() => { });
                        }
                    }
                }
                for (const t of tenants) {
                    const plainName = t.name ? t.name.trim() : '';
                    if (!plainName)
                        continue;
                    const tenantSlug = t.subdomain ? t.subdomain.trim().toLowerCase() : '';
                    // Pencocokan subscription WAJIB berbasis SUBDOMAIN (unik per tenant).
                    // Nama sekolah tidak unik (tenant hasil restore backup sering punya nama identik),
                    // sehingga pencocokan berbasis nama mencampur tenant berbeda dan memicu cascade
                    // rename requestedSlug yang salah antar-tenant.
                    let existing = tenantSlug
                        ? existingSubs.find(s => {
                            const parts = s.schoolName.split('|');
                            return parts.length > 1 && parts[1].trim().toLowerCase() === tenantSlug;
                        })
                        : undefined;
                    // Fallback ke nama HANYA bila tenant tidak memiliki subdomain.
                    if (!existing && !tenantSlug) {
                        existing = existingSubs.find(s => s.schoolName.split('|')[0].trim() === plainName);
                    }
                    if (existing) {
                        // Update existing subscription if the subdomain changed or is missing
                        const currentSubdomain = existing.schoolName.includes('|') ? existing.schoolName.split('|')[1].trim() : '';
                        if (tenantSlug && tenantSlug !== currentSubdomain.trim().toLowerCase()) {
                            await prisma.subscription.update({
                                where: { id: existing.id },
                                data: { schoolName: `${plainName}|${t.subdomain}` }
                            });
                            // Cascade update requestedSlug HANYA untuk lisensi milik host pengirim (hostLicenseKey),
                            // agar tidak menimpa slug lisensi tenant lain di host berbeda.
                            if (currentSubdomain) {
                                const oldSlug = currentSubdomain.trim().toLowerCase();
                                if (oldSlug !== tenantSlug) {
                                    const updateResult = await prisma.license.updateMany({
                                        where: {
                                            requestedSlug: oldSlug,
                                            productId: { in: ['easy-tunnel', 'vpn'] },
                                            hostLicenseKey: license.licenseKey
                                        },
                                        data: { requestedSlug: tenantSlug }
                                    });
                                    if (updateResult.count > 0) {
                                        console.log(`[Heartbeat-SlugSync] License:${license.id} Triggered cascade update: "${oldSlug}" -> "${tenantSlug}" (${updateResult.count} licenses)`);
                                        // Trigger Caddy reload to regenerate routing
                                        try {
                                            const { triggerCaddySync } = require('../services/caddy.service');
                                            await triggerCaddySync();
                                        }
                                        catch (caddyErr) {
                                            console.error('[Heartbeat-SlugSync] Failed to sync Caddy:', caddyErr.message);
                                        }
                                    }
                                }
                            }
                        }
                        continue;
                    }
                    // Create a placeholder subscription for this school if not already tracked
                    const dbSchoolName = t.subdomain ? `${plainName}|${t.subdomain}` : plainName;
                    await prisma.subscription.create({
                        data: {
                            licenseId: license.id,
                            schoolName: dbSchoolName,
                            productId: license.productId,
                            planId: license.planId || 'saas-node',
                            status: 'active',
                            startDate: new Date().toISOString().split('T')[0],
                            endDate: license.expiresAt
                        }
                    });
                }
            }
            let processedMetricId = '';
            if (tenants && Array.isArray(tenants) && tenants.length > 0) {
                // Multi-tenant path (tenant-centric processing)
                for (const t of tenants) {
                    const tenantSlug = t.subdomain ? t.subdomain.trim().toLowerCase() : license.requestedSlug || 'default';
                    // Cast activeUsers and lastTapped safely
                    const tActiveUsers = typeof t.activeUsers !== 'undefined' ? Number(t.activeUsers) : Number(activeUsers);
                    const tLastTapped = t.lastTapped ? new Date(t.lastTapped) : new Date(lastTapped);
                    // 0. Sync Principal & School Profile Telemetry ke License terkait
                    const profileUpdate = {};
                    if (t.principalName)
                        profileUpdate.principalName = String(t.principalName).trim();
                    if (t.principalNip)
                        profileUpdate.principalNip = String(t.principalNip).trim();
                    if (t.schoolAddress)
                        profileUpdate.schoolAddress = String(t.schoolAddress).trim();
                    if (t.npsn)
                        profileUpdate.npsn = String(t.npsn).trim();
                    if (Object.keys(profileUpdate).length > 0 && tenantSlug !== 'default') {
                        await prisma.license.updateMany({
                            where: {
                                OR: [
                                    { id: license.id, requestedSlug: tenantSlug },
                                    { hostLicenseKey: license.licenseKey, requestedSlug: tenantSlug }
                                ]
                            },
                            data: profileUpdate
                        }).catch(() => { });
                    }
                    // 1. Create TenantMetrics entry
                    const tMetric = await prisma.tenantMetrics.create({
                        data: {
                            tenantId: tenantSlug,
                            activeUsers: tActiveUsers,
                            dbSize: Number(dbSize),
                            memoryUsage: Number(memoryUsage),
                            lastTapped: tLastTapped
                        }
                    });
                    processedMetricId = tMetric.id;
                    // 2. Perform Tenant Churn Risk assessment
                    const { riskScore, riskLevel } = await (0, risk_service_1.calculateTenantRisk)(tenantSlug, tActiveUsers, tLastTapped);
                    await prisma.platformRisk.upsert({
                        where: { tenantId: tenantSlug },
                        create: {
                            tenantId: tenantSlug,
                            riskScore,
                            riskLevel,
                            emailFailureRate: 0,
                            paymentFailureRate: 0,
                            lastCalculatedAt: new Date()
                        },
                        update: {
                            riskScore,
                            riskLevel,
                            lastCalculatedAt: new Date()
                        }
                    });
                    // 3. Perform Upgrade Intelligence assessment
                    const intentScore = tActiveUsers > 100 ? 75 : 30;
                    const intentLevel = intentScore >= 70 ? 'HIGH' : 'LOW';
                    await prisma.upgradeIntelligence.upsert({
                        where: { tenantId: tenantSlug },
                        create: {
                            tenantId: tenantSlug,
                            intentScore,
                            intentLevel,
                            usageGrowthPercent: 5.0,
                            lastCalculatedAt: new Date()
                        },
                        update: {
                            intentScore,
                            intentLevel,
                            lastCalculatedAt: new Date()
                        }
                    });
                }
            }
            else {
                // Fallback: Single-tenant or legacy client path (uses license slug or id as tenantId)
                const fallbackSlug = license.requestedSlug || license.customDomain || license.id;
                // 1. Create TenantMetrics entry
                const metric = await prisma.tenantMetrics.create({
                    data: {
                        tenantId: fallbackSlug,
                        activeUsers: Number(activeUsers),
                        dbSize: Number(dbSize),
                        memoryUsage: Number(memoryUsage),
                        lastTapped: new Date(lastTapped)
                    }
                });
                processedMetricId = metric.id;
                // 2. Perform Tenant Churn Risk assessment
                const lastTappedDate = lastTapped ? new Date(lastTapped) : undefined;
                const { riskScore, riskLevel } = await (0, risk_service_1.calculateTenantRisk)(fallbackSlug, Number(activeUsers), lastTappedDate);
                await prisma.platformRisk.upsert({
                    where: { tenantId: fallbackSlug },
                    create: {
                        tenantId: fallbackSlug,
                        riskScore,
                        riskLevel,
                        emailFailureRate: 0,
                        paymentFailureRate: 0,
                        lastCalculatedAt: new Date()
                    },
                    update: {
                        riskScore,
                        riskLevel,
                        lastCalculatedAt: new Date()
                    }
                });
                // 3. Perform Upgrade Intelligence assessment
                const intentScore = activeUsers > 100 ? 75 : 30;
                const intentLevel = intentScore >= 70 ? 'HIGH' : 'LOW';
                await prisma.upgradeIntelligence.upsert({
                    where: { tenantId: fallbackSlug },
                    create: {
                        tenantId: fallbackSlug,
                        intentScore,
                        intentLevel,
                        usageGrowthPercent: 5.0,
                        lastCalculatedAt: new Date()
                    },
                    update: {
                        intentScore,
                        intentLevel,
                        lastCalculatedAt: new Date()
                    }
                });
            }
            return reply.send({
                success: true,
                message: 'Heartbeat metrics processed successfully.',
                metricId: processedMetricId
            });
        }
        catch (err) {
            fastify.log.error('[Heartbeat Error]', err.message);
            return reply.status(500).send({ success: false, message: 'Failed to process heartbeat: ' + err.message });
        }
    });
};
exports.heartbeatRoutes = heartbeatRoutes;
