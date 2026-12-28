import { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import crypto from 'crypto';
import { prisma, normalizeProductId, sendLicenseWhatsAppNotification, getSystemSetting } from './helpers';
import { httpPost } from '../../utils/http';
import { renderInvoiceTemplate, formatIndonesianDate } from '../../utils/invoice-template';
import { renderInvoicePdf } from '../../utils/invoice-pdf';
import { renderEduHostaInvoiceHtml } from '../../utils/invoice-eduhosta-template';
import { renderEduHostaInvoicePdf } from '../../utils/invoice-eduhosta-pdf';
import { resolveInvoiceBranding, computeInvoiceTteSignature } from '../../utils/invoice-branding';
import { triggerCaddySync } from '../../services/caddy.service';
import { logLicenseActivity } from '../../utils/logger';
import { getTripayConfigByProductId, getAllTripayPrivateKeys } from '../../services/tripay-resolver';
import { handleHotspotTripayCallback } from '../hotspot.routes';

export const registerPaymentLicenseRoutes = (fastify: FastifyInstance) => {
  // 1. Get packages / plans list
  fastify.get('/api/license/packages', async (request: FastifyRequest, reply: FastifyReply) => {
    const query = request.query as any;
    const productId = normalizeProductId(query.product_id || 'cakola');

    try {
      const targetProductIds = productId === 'cakola' ? ['cakola', 'web-sekolah'] : [productId];
      const plans = await prisma.plan.findMany({
        where: {
          productId: { in: targetProductIds },
          isActive: true
        },
        orderBy: { id: 'asc' }
      });

      // Map plans to match Express old response
      const mappedPlans = plans.map(p => {
        const effectivePrice = p.priceOnetime > 0 ? p.priceOnetime : p.priceMonthly;
        return {
          id: p.id,
          product_id: p.productId,
          title: p.name,
          price: `Rp ${effectivePrice.toLocaleString('id-ID')}`,
          device_limit: p.deviceLimit,
          is_unlimited: p.deviceLimit === 0 ? 1 : 0,
          name: p.name,
          features_json: JSON.stringify(p.featuresJson),
          tech_specs_json: p.techSpecsJson ? (typeof p.techSpecsJson === 'string' ? p.techSpecsJson : JSON.stringify(p.techSpecsJson)) : null,
          billing_period: p.billingPeriod,
          price_monthly: p.priceMonthly,
          price_yearly: p.priceYearly,
          price_onetime: p.priceOnetime,
          weight_grams: p.weightGrams,
          image_url: p.imageUrl,
          module_id: p.moduleId,
          service_code: p.serviceCode
        };
      });

      return reply.send({ success: true, data: mappedPlans });
    } catch (err: any) {
      console.error('[Get Packages Error]', err.message);
      return reply.status(500).send({ success: false, message: 'Gagal mengambil daftar paket: ' + err.message });
    }
  });

  // 2. Check subdomain / slug availability
  fastify.get('/api/license/check-slug/:slug', async (request: FastifyRequest, reply: FastifyReply) => {
    const { slug } = request.params as { slug: string };
    if (!slug) {
      return reply.status(400).send({ success: false, message: 'Slug tidak boleh kosong' });
    }

    try {
      const cleanSlug = slug.trim().toLowerCase();

      // Query from PostgreSQL using Prisma Client
      const existingLocal = await prisma.license.findFirst({
        where: { requestedSlug: cleanSlug },
        orderBy: { createdAt: 'desc' }
      });

      if (existingLocal) {
        const todayStr = new Date().toISOString().slice(0, 10);
        const isExpired = existingLocal.status === 'expired' || existingLocal.expiresAt < todayStr;
        const isPending = existingLocal.status === 'pending';

        if (isExpired) {
          return reply.send({
            success: true,
            available: false,
            is_recovery: true,
            message: 'Subdomain terdaftar namun lisensi kedaluwarsa'
          });
        }
        return reply.send({
          success: true,
          available: false,
          is_recovery: false,
          status_code: isPending ? 'pending_payment' : 'active_license',
          message: isPending ? 'Subdomain sedang dipesan (Menunggu Pembayaran)' : 'Subdomain sudah digunakan dan masih aktif'
        });
      }

      return reply.send({ success: true, available: true, message: 'Subdomain tersedia' });
    } catch (err: any) {
      console.error('[Check Slug Error]', err.message);
      return reply.status(500).send({ success: false, message: 'Gagal mengecek ketersediaan subdomain.' });
    }
  });

  // 3. Tripay callback webhook receiver
  fastify.post('/api/license/tripay-callback', async (request: FastifyRequest, reply: FastifyReply) => {
    const callbackSignature = request.headers['x-callback-signature'] as string;

    if (!callbackSignature) {
      return reply.status(400).send({ success: false, message: 'Missing callback signature.' });
    }

    const rawPayload = JSON.stringify(request.body);
    const validPrivateKeys = getAllTripayPrivateKeys();
    const isValidSignature = validPrivateKeys.some(key => {
      const calculatedSignature = crypto
        .createHmac('sha256', key)
        .update(rawPayload)
        .digest('hex');
      return callbackSignature === calculatedSignature;
    });

    if (!isValidSignature) {
      return reply.status(403).send({ success: false, message: 'Invalid callback signature.' });
    }

    const body = request.body as any;
    const { merchant_ref, status } = body;

    // 0. Hotspot Self-Service Orders (starts with HSP-)
    if (merchant_ref && merchant_ref.startsWith('HSP-')) {
      return await handleHotspotTripayCallback(body, reply);
    }

    // 1. If merchant_ref is from Project Rekening Bersama (starts with INV-), forward ALL statuses (PAID, EXPIRED, FAILED, REFUND)
    if (merchant_ref && merchant_ref.startsWith('INV-')) {
      try {
        const fetchNode = require('node-fetch');
        await fetchNode('http://localhost:5050/api/webhook/server-lisensi', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
          timeout: 4000
        });
        console.log(`[REKBER Forward Success] Forwarded ${status} callback for ${merchant_ref} to Project Rekening Bersama`);
      } catch (e) {
        console.warn('[REKBER Forward Error]', (e as any).message);
      }
      // PENTING: untuk status PAID JANGAN return di sini.
      // Bug sebelumnya: `return` ini membuat blok aktivasi di bawah dilewati, sehingga invoice
      // berbayar (prefix INV-) tidak pernah mengaktifkan lisensi & tidak pernah membuat
      // subscription di Server Lisensi. Cukup teruskan (forward) untuk status non-PAID.
      if (status !== 'PAID') {
        return reply.send({ success: true, message: `Forwarded ${status} to Project Rekening Bersama` });
      }
    }

    if (status === 'PAID') {
      try {
        let invoice = await prisma.invoice.findUnique({
          where: { invoiceNumber: merchant_ref }
        });

        // Support refreshed VA merchant_ref suffix (e.g. INV-EDH-123456-R1 -> INV-EDH-123456)
        if (!invoice && typeof merchant_ref === 'string' && /-R\d+$/.test(merchant_ref)) {
          const baseInvoiceNo = merchant_ref.replace(/-R\d+$/, '');
          invoice = await prisma.invoice.findUnique({
            where: { invoiceNumber: baseInvoiceNo }
          });
        }

        if (!invoice) {
          return reply.status(404).send({ success: false, message: 'Invoice not found.' });
        }

        // Idempotency: klaim invoice secara ATOMIK. Hanya pemroses pertama yang berhasil
        // mengubah status dari non-paid → paid yang boleh melanjutkan aktivasi. Mencegah
        // aktivasi/perpanjangan ganda bila callback dipanggil berulang atau bersamaan.
        const claim = await prisma.invoice.updateMany({
          where: { id: invoice.id, status: { not: 'paid' } },
          data: { status: 'paid', paidAt: new Date() }
        });
        if (claim.count === 0) {
          return reply.send({ success: true, message: 'Already paid.' });
        }

        const updatedInvoice = await prisma.invoice.findUnique({ where: { id: invoice.id } });

        // Jika ini transaksi Privateer, proses penambahan sesi dan langsung return
        if (normalizeProductId(invoice.productId) === 'privateer') {
          const { processPrivateerTopUp } = require('./helpers');
          await processPrivateerTopUp(updatedInvoice);
          return reply.send({ success: true, message: 'Privateer topup processed.' });
        }

        // Ambil data lisensi sebelum update untuk akumulasi masa aktif perpanjangan
        const existingLic = await prisma.license.findUnique({
          where: { id: invoice.licenseId }
        });

        // 🛡️ Guard Lock: Jika invoice salah menempel ke server node, redirect ke lisensi tenant
        let targetLic = existingLic;
        let tenantSlugForGuard = (existingLic?.requestedSlug || existingLic?.tenantIdentifier || '').trim().toLowerCase();
        if (!tenantSlugForGuard && invoice.schoolName && invoice.schoolName.includes('|')) {
          tenantSlugForGuard = invoice.schoolName.split('|')[1].trim().toLowerCase();
        }
        if (existingLic && (existingLic.nodeType === 'SERVER_SAAS' || existingLic.nodeType === 'SERVER_ONPREMISE') && tenantSlugForGuard) {
          const realTenantLic = await prisma.license.findFirst({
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

        // Resolve license duration (kalikan qty jika berasal dari checkout multi-item)
        const getPlanUnitDays = (pId: string) => {
          const lower = (pId || '').toLowerCase();
          if (lower.includes('sem') || lower.includes('semester')) return 180;
          if (lower.includes('annual') || lower.includes('tahun') || lower.includes('yearly')) return 365;
          if (lower.includes('lifetime')) return 3650;
          return 30;
        };

        const itemsList = Array.isArray((invoice as any).itemsJson) ? ((invoice as any).itemsJson as any[]) : [];
        const planId = (invoice.planId || '').toLowerCase();
        const primaryCartItem = itemsList.find(
          (it: any) => String(it?.planId || '').toLowerCase() === planId
        ) || itemsList.find(
          (it: any) => it?.type === 'SOFTWARE_SUBSCRIPTION' || it?.type === 'SOFTWARE_ONETIME'
        );
        const primaryQty = Math.max(1, Number(primaryCartItem?.qty) || 1);
        const days = getPlanUnitDays(planId) * primaryQty;

        // Akumulasi masa aktif jika lisensi saat ini masih aktif
        const today = new Date();
        const todayStr = today.toISOString().slice(0, 10);
        let baseDate = new Date();
        let isRenewalAccumulation = false;

        if (targetLic && targetLic.nodeType !== 'SERVER_SAAS' && targetLic.nodeType !== 'SERVER_ONPREMISE') {
          // Hanya akumulasi jika lisensi SEBELUMNYA memang sudah ACTIVE dan belum kedaluwarsa
          if (targetLic.status === 'active' && targetLic.expiresAt && targetLic.expiresAt > todayStr) {
            // Anti-permanent overflow: jika tanggal >= 2090, jangan tambah hari ke 2099/2100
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

        // Activate / Update target license
        const lic = await prisma.license.update({
          where: { id: targetLic?.id || invoice.licenseId },
          data: { status: 'active', isActive: 1, expiresAt: expiresStr }
        });

        // Simpan Subscription Cycle baru (Mendukung multi-siklus linimasa & multi-item software)
        await prisma.subscription.create({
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

        // Aktivasi item software tambahan jika checkout multi-produk berisi lebih dari 1 paket langganan
        const extraSoftwareItems = itemsList.filter(
          (it: any) =>
            (it?.type === 'SOFTWARE_SUBSCRIPTION' || it?.type === 'SOFTWARE_ONETIME') &&
            String(it?.planId || '').toLowerCase() !== planId
        );
        for (const extraItem of extraSoftwareItems) {
          const extraPlanId = String(extraItem.planId || '').toLowerCase();
          const extraQty = Math.max(1, Number(extraItem.qty) || 1);
          const extraDays = getPlanUnitDays(extraPlanId) * extraQty;
          const extraEnd = new Date(cycleStartDate);
          extraEnd.setDate(extraEnd.getDate() + extraDays);
          await prisma.subscription.create({
            data: {
              licenseId: lic.id,
              schoolName: invoice.schoolName,
              productId: lic.productId,
              planId: extraPlanId,
              status: 'active',
              startDate: cycleStartDate,
              endDate: extraEnd.toISOString().slice(0, 10)
            }
          });
        }
 
        
        // === AUTO-BUNDLING PROVISIONING & CO-TERMINATION: EASY TUNNEL ===
        const isBundledTunnel = (lic.includeVpn === 1) || 
                                (planId || '').toLowerCase().includes('paket_lengkap') || 
                                (invoice.planTitle || '').toLowerCase().includes('paket lengkap');

        let extractedSlug = (lic.requestedSlug || lic.tenantIdentifier || '').trim().toLowerCase();
        if (!extractedSlug && invoice.schoolName && invoice.schoolName.includes('|')) {
          extractedSlug = invoice.schoolName.split('|')[1].trim().toLowerCase();
        }

        if (isBundledTunnel && extractedSlug) {
          const tenantSlug = extractedSlug;
          const hostKey = lic.hostLicenseKey || lic.licenseKey;
          const tunnelPlanId = ((planId || '').toLowerCase().includes('annual') || (planId || '').toLowerCase().includes('tahun') || (planId || '').toLowerCase().includes('yearly')) ? 'easy_tunnel_annual' : 'easy_tunnel_monthly';

          try {
            console.log(`[AUTO-BUNDLING] Processing Easy Tunnel for bundled plan: ${planId}, Tenant: ${tenantSlug}, Host: ${hostKey}...`);
            
            // 1. Cek apakah sudah ada lisensi easy-tunnel untuk tenant ini
            let tunnelLic = await prisma.license.findFirst({
              where: {
                productId: 'easy-tunnel',
                requestedSlug: tenantSlug,
                OR: [
                  { hostLicenseKey: hostKey },
                  { hostLicenseKey: null }
                ]
              }
            });

            if (tunnelLic) {
              // Jika sudah ada: Perpanjang masa aktifnya (Co-Termination)
              console.log(`[AUTO-BUNDLING] Extending existing Easy Tunnel license: ${tunnelLic.licenseKey} to ${expiresStr}`);
              await prisma.license.update({
                where: { id: tunnelLic.id },
                data: {
                  status: 'active',
                  isActive: 1,
                  expiresAt: expiresStr,
                  hostLicenseKey: hostKey,
                  schoolName: invoice.schoolName
                }
              });

              // Perpanjang juga subscription-nya jika ada
              const existingTunnelSub = await prisma.subscription.findFirst({
                where: { licenseId: tunnelLic.id }
              });
              if (existingTunnelSub) {
                await prisma.subscription.update({
                  where: { id: existingTunnelSub.id },
                  data: {
                    status: 'active',
                    endDate: expiresStr,
                    schoolName: invoice.schoolName
                  }
                });
              }
            } else {
              // Jika belum ada: Generate lisensi easy-tunnel baru
              const randBytes = crypto.randomBytes(8).toString('hex').toUpperCase();
              const newTunnelKey = `ET-${randBytes.slice(0, 4)}-${randBytes.slice(4, 8)}-${randBytes.slice(8, 12)}`;
              
              console.log(`[AUTO-BUNDLING] Creating NEW Easy Tunnel license: ${newTunnelKey} for tenant ${tenantSlug}`);
              const createdTunnelLic = await prisma.license.create({
                data: {
                  licenseKey: newTunnelKey,
                  productId: 'easy-tunnel',
                  schoolName: invoice.schoolName,
                  deviceLimit: 1,
                  isUnlimited: 0,
                  expiresAt: expiresStr,
                  status: 'active',
                  isActive: 1,
                  planId: tunnelPlanId,
                  requestedSlug: tenantSlug,
                  includeVpn: 1,
                  hostLicenseKey: hostKey,
                  tenantIdentifier: tenantSlug,
                  operatorPhone: lic.operatorPhone || null
                }
              });

              await prisma.subscription.create({
                data: {
                  licenseId: createdTunnelLic.id,
                  schoolName: invoice.schoolName,
                  productId: 'easy-tunnel',
                  planId: tunnelPlanId,
                  status: 'active',
                  startDate: new Date().toISOString().slice(0, 10),
                  endDate: expiresStr
                }
              });
              console.log(`[AUTO-BUNDLING] ✅ Easy Tunnel license ${newTunnelKey} successfully bundled & activated!`);
            }
          } catch (tunnelErr: any) {
            console.error('[AUTO-BUNDLING ERROR] Failed to provision bundled Easy Tunnel license:', tunnelErr.message);
          }
        }

        // 1. Kirim notifikasi WA Lunas ke Pembeli (Operator)
        if (lic.operatorPhone) {
          sendLicenseWhatsAppNotification({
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
            isBundledVpn: isBundledTunnel
          }).catch(e => console.error('[WA Paid License Notify Error]', e.message));
        }

        // 2. Kirim notifikasi WA Info Lunas ke Owner
        const ownerWA = await getSystemSetting('OWNER_WA_NUMBER', '6287779937341');
        if (ownerWA) {
          const cleanSchoolName = invoice.schoolName.includes('|') ? invoice.schoolName.split('|')[0].trim() : invoice.schoolName.trim();
          const cleanSlug = lic.requestedSlug || (invoice.schoolName.includes('|') ? invoice.schoolName.split('|')[1].trim() : '');

          const ownerMsg = `*📢 [NOTIFIKASI OWNER] PEMBAYARAN LUNAS (PAID)*

Pembayaran untuk invoice *${invoice.invoiceNumber}* telah berhasil diterima!

- *Instansi*: ${cleanSchoolName}
- *Subdomain*: ${cleanSlug ? cleanSlug + '.absenta.id' : '-'}
- *Tipe Transaksi*: *${isRenewalAccumulation ? '🔄 Perpanjangan' : '✨ Order Baru'}*
- *Produk*: ${lic.productId === 'cakola' ? 'Platform Absenta' : lic.productId.toUpperCase()}
- *Paket*: ${invoice.planTitle}
- *Kunci Lisensi*: \`${lic.licenseKey}\`
- *Metode*: ${invoice.paymentMethod}
- *Jumlah*: Rp ${Number(invoice.amount).toLocaleString('id-ID')}
- *Status*: ✅ *LUNAS (Aktif s.d ${expiresStr})*`;
          
          const { waGateway } = require('../../services/whatsapp.service');
          waGateway.sendMessage(ownerWA, ownerMsg, 'ADMIN_NOTIFICATION', lic.productId)
            .catch((e: any) => console.error('[WA Owner Paid Notify Error]', e.message));
        }

        // Fire-and-forget automatic PAID confirmation email via Resend for EduHosta / web-sekolah
        if ((invoice.productId === 'web-sekolah' || lic.productId === 'web-sekolah') && lic.memberId) {
          prisma.memberUser.findUnique({ where: { id: lic.memberId } }).then((mem) => {
            if (mem?.email && mem.email.includes('@')) {
              const { sendEduHostaInvoiceEmail } = require('../../services/email.service');
              sendEduHostaInvoiceEmail({
                to: mem.email,
                schoolName: (invoice.schoolName || lic.schoolName || 'Instansi Sekolah').split('|')[0].trim(),
                domain: lic.customDomain || null,
                invoiceNumber: invoice.invoiceNumber,
                planTitle: invoice.planTitle,
                amount: Number(invoice.amount),
                status: 'paid',
                payUrl: `https://eduhosta.id/pay/${encodeURIComponent(invoice.invoiceNumber)}`,
                pdfUrl: `https://eduhosta.id/api/license/print-invoice/${encodeURIComponent(invoice.invoiceNumber)}`,
                expiresAtStr: expiresStr,
              }).catch((e: any) => console.error('[Resend Paid Email Error]', e?.message));
            }
          }).catch(() => {});
        }

        // Realtime webhook push to school client
        if (lic.requestedSlug) {
          const schoolDomain = `https://${lic.requestedSlug}.absenta.id`;
          const callbackUrl = `${schoolDomain}/api/billing/subscriptions/license/callback`;
          httpPost(callbackUrl, { license_key: lic.licenseKey, tenant_id: lic.requestedSlug }, {}, 6000)
            .then(res => console.log('[Tripay Callback Push Success]', res.status))
            .catch(err => console.log('[Tripay Callback Push Offline/NAT]', err.message));
        }

        // Fire-and-forget automatic Domain Registrar provisioning/renewal if enabled in System Settings (GUI)
        if ((invoice.productId === 'web-sekolah' || lic.productId === 'web-sekolah') && lic.customDomain) {
          const { domainRegistrarService } = require('../../services/domain-registrar.service');
          domainRegistrarService
            .getConfig()
            .then(async (regCfg: any) => {
              if (!regCfg.autoProvision || regCfg.provider === 'MANUAL_RDAP') return;
              const check = await domainRegistrarService.checkAvailability(lic.customDomain!);
              const actionRes = check?.data?.available
                ? await domainRegistrarService.registerDomain({
                    domain: lic.customDomain!,
                    years: 1,
                    schoolName: (invoice.schoolName || lic.schoolName || 'Sekolah').split('|')[0].trim(),
                    email: 'billing@eduhosta.id',
                    phone: lic.operatorPhone || undefined,
                  })
                : await domainRegistrarService.renewDomain({ domain: lic.customDomain!, years: 1 });
              await prisma.activityLog.create({
                data: {
                  licenseKey: lic.licenseKey,
                  productId: lic.productId,
                  ipAddress: 'registrar-auto',
                  action: `REGISTRAR_${actionRes.success ? 'OK' : 'FAIL'}: ${actionRes.message.slice(0, 180)}`,
                },
              });
            })
            .catch((e: any) => console.error('[Registrar Auto-Provision Error]', e?.message));
        }

        // Trigger dynamic routing sync
        if (invoice.productId !== 'privateer' && lic.productId !== 'privateer') {
          await triggerCaddySync();
        }

      } catch (err: any) {
        console.error('[Tripay Callback Database Error]', err.message);
        return reply.status(500).send({ success: false, message: 'Database sync error.' });
      }
    } else if (status === 'EXPIRED') {
      try {
        const invoice = await prisma.invoice.findUnique({
          where: { invoiceNumber: merchant_ref }
        });
        if (invoice && invoice.status !== 'paid') {
          await prisma.invoice.update({
            where: { id: invoice.id },
            data: { status: 'expired' }
          });
          console.log(`[Server Lisensi] Invoice ${merchant_ref} marked as EXPIRED.`);

          // 1. Webhook Push to Absenta School Instance if applicable
          const lic = invoice.licenseId
            ? await prisma.license.findUnique({ where: { id: invoice.licenseId } })
            : null;

          if (lic && lic.requestedSlug) {
            const schoolDomain = `https://${lic.requestedSlug}.absenta.id`;
            const callbackUrl = `${schoolDomain}/api/billing/subscriptions/license/callback`;
            httpPost(callbackUrl, { license_key: lic.licenseKey, tenant_id: lic.requestedSlug, status: 'expired', invoice_number: invoice.invoiceNumber }, {}, 5000)
              .then(res => console.log('[Tripay Expired Push Success]', res.status))
              .catch(err => console.log('[Tripay Expired Push Offline/NAT]', err.message));
          }

          // 2. WhatsApp Notification (Expired Notice)
          if (lic && lic.operatorPhone) {
            sendLicenseWhatsAppNotification(
              lic.operatorPhone,
              invoice.schoolName,
              lic.requestedSlug,
              lic.productId,
              invoice.planTitle,
              lic.licenseKey,
              invoice.invoiceNumber,
              Number(invoice.amount),
              invoice.paymentMethod,
              'expired'
            ).catch(e => console.error('[WA Expired License Notify Error]', e.message));
          }
        }
      } catch (e: any) {
        console.warn('[Server Lisensi Expired Handle Error]', e.message);
      }
    } else if (status === 'FAILED' || status === 'CANCELLED') {
      try {
        const invoice = await prisma.invoice.findUnique({
          where: { invoiceNumber: merchant_ref }
        });
        if (invoice && invoice.status !== 'paid') {
          await prisma.invoice.update({
            where: { id: invoice.id },
            data: { status: 'failed' }
          });
          console.log(`[Server Lisensi] Invoice ${merchant_ref} marked as FAILED/CANCELLED.`);

          // Webhook Push to Client
          const lic = invoice.licenseId
            ? await prisma.license.findUnique({ where: { id: invoice.licenseId } })
            : null;

          if (lic && lic.requestedSlug) {
            const schoolDomain = `https://${lic.requestedSlug}.absenta.id`;
            const callbackUrl = `${schoolDomain}/api/billing/subscriptions/license/callback`;
            httpPost(callbackUrl, { license_key: lic.licenseKey, tenant_id: lic.requestedSlug, status: 'failed', invoice_number: invoice.invoiceNumber }, {}, 5000)
              .then(res => console.log('[Tripay Failed Push Success]', res.status))
              .catch(err => console.log('[Tripay Failed Push Offline/NAT]', err.message));
          }
        }
      } catch (e: any) {
        console.warn('[Server Lisensi Failed Handle Error]', e.message);
      }
    }

    return reply.send({ success: true });
  });

  // 4. Get school licenses & invoices history by core license key (Stateless Pull Sync API)
  fastify.get('/api/license/history-by-core-key/:coreKey', async (request: FastifyRequest, reply: FastifyReply) => {
    const { coreKey } = request.params as { coreKey: string };
    try {
      const coreLicense = await prisma.license.findUnique({
        where: { licenseKey: coreKey.trim() },
        select: { id: true, productId: true, requestedSlug: true }
      });

      if (!coreLicense) {
        return reply.status(404).send({ success: false, message: 'Lisensi core tidak terdaftar.' });
      }

      let slugs: string[] = [];
      if (coreLicense.requestedSlug) {
        slugs.push(coreLicense.requestedSlug.toLowerCase());
      }

      // If it is a SaaS platform core, pull all tenant slugs from active subscriptions
      if (normalizeProductId(coreLicense.productId) === 'cakola') {
        const platformSubs = await prisma.subscription.findMany({
          where: { licenseId: coreLicense.id },
          select: { schoolName: true }
        });
        platformSubs.forEach(s => {
          if (s.schoolName && s.schoolName.includes('|')) {
            const parts = s.schoolName.split('|');
            const slug = parts[parts.length - 1].trim().toLowerCase();
            if (slug && !slugs.includes(slug)) {
              slugs.push(slug);
            }
          }
        });
      }

      // Find all licenses under these subdomain slugs or bound to this host (2-Tier)
      const licenseOrs: any[] = [
        { hostLicenseKey: coreKey.trim() }
      ];
      if (slugs.length > 0) {
        licenseOrs.push({ requestedSlug: { in: slugs } });
      }
      const licenses = await prisma.license.findMany({
        where: { OR: licenseOrs },
        orderBy: { id: 'desc' }
      });

      // Find all invoices under these license IDs (including the core license itself)
      const licenseIds = licenses.map(l => l.id);
      if (!licenseIds.includes(coreLicense.id)) {
        licenseIds.push(coreLicense.id);
      }
      
      let invoices: any[] = [];
      if (licenseIds.length > 0) {
        invoices = await prisma.invoice.findMany({
          where: { licenseId: { in: licenseIds } },
          orderBy: { createdAt: 'desc' }
        });
      }

      // Map response to match Express naming format (using flat mappings)
      const mappedLicenses = licenses.map(l => ({
        id: l.id,
        product_id: l.productId,
        license_key: l.licenseKey,
        school_name: l.schoolName,
        status: l.status,
        is_active: l.isActive,
        requested_slug: l.requestedSlug,
        wireguard_ip: l.wireguardIp,
        expires_at: l.expiresAt
      }));

      const mappedInvoices = invoices.map(i => {
        let instructions: any[] = [];
        let payCode = '';
        let qrUrl = '';
        let reference = '';

        if (i.paymentInstructions) {
          try {
            const parsed = typeof i.paymentInstructions === 'string'
              ? JSON.parse(i.paymentInstructions)
              : i.paymentInstructions;

            if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
              instructions = parsed.instructions || [];
              payCode = parsed.pay_code || '';
              qrUrl = parsed.qr_url || '';
              reference = parsed.reference || '';
            } else if (Array.isArray(parsed)) {
              instructions = parsed;
              
              // Fallback: extract payCode from instructions array by searching for a 10-20 digit number in payment steps
              for (const instObj of parsed) {
                if (instObj.steps && Array.isArray(instObj.steps)) {
                  for (const step of instObj.steps) {
                    const stepClean = String(step).toLowerCase();
                    if (stepClean.includes('virtual account') || stepClean.includes('va') || stepClean.includes('transfer') || stepClean.includes('bayar') || stepClean.includes('rekening')) {
                      const m = String(step).match(/\d{10,20}/);
                      if (m) {
                        payCode = m[0];
                        break;
                      }
                    }
                  }
                }
                if (payCode) break;
              }
            }
          } catch (e) {}
        }

        return {
          id: i.id,
          invoice_number: i.invoiceNumber,
          license_id: i.licenseId,
          school_name: i.schoolName,
          product_id: i.productId,
          plan_title: i.planTitle,
          amount: i.amount,
          status: i.status,
          payment_method: i.paymentMethod,
          payment_instructions: JSON.stringify(instructions),
          pay_code: payCode,
          qr_url: qrUrl,
          payment_reference: reference,
          expired_time: i.expiredTime,
          paid_at: i.paidAt ? i.paidAt.toISOString() : null,
          created_at: i.createdAt ? i.createdAt.toISOString() : null,
          plan_id: i.planId
        };
      });

      return reply.send({
        success: true,
        data: {
          licenses: mappedLicenses,
          invoices: mappedInvoices
        }
      });

    } catch (err: any) {
      console.error('[History by Core Key Error]', err.message);
      return reply.status(500).send({ success: false, message: 'Gagal memuat riwayat transaksi: ' + err.message });
    }
  });

  // 5. Renders clean, premium invoice receipt HTML printable page
  fastify.get('/api/license/print-invoice/:invoiceNumber', async (request: FastifyRequest, reply: FastifyReply) => {
    const { invoiceNumber } = request.params as { invoiceNumber: string };
    try {
      const inv = await prisma.invoice.findUnique({
        where: { invoiceNumber: invoiceNumber.trim() },
        include: {
          license: { include: { plan: true } },
          plan: true
        }
      });

      if (!inv) {
        return reply.status(404).type('text/html').send('<h1>Error 404: Invoice tidak ditemukan</h1>');
      }

      const planTitle = inv.planTitle;
      const invItemsList = Array.isArray((inv as any).itemsJson) ? ((inv as any).itemsJson as any[]) : [];
      const totalQty = invItemsList.length > 0
        ? invItemsList.reduce((acc, it) => acc + Math.max(1, Number(it?.qty) || 1), 0)
        : 1;
      const unitDays = planTitle.toLowerCase().includes('bulan') ? 30 : (planTitle.toLowerCase().includes('sem') ? 180 : 365);
      const totalDurationDays = unitDays * totalQty;
      const planDuration = `${totalDurationDays} Hari`;
      const qtyLabel = invItemsList.length > 1
        ? `${totalQty} Item`
        : (totalQty > 1 ? `${totalQty} Siklus (${totalQty}×${unitDays} Hr)` : '1 Tenant');

      const baseStartDate = inv.paidAt ? new Date(inv.paidAt) : new Date(inv.createdAt);
      const baseEndDate = new Date(baseStartDate.getTime() + totalDurationDays * 86400000);
      const servicePeriod = `${formatIndonesianDate(baseStartDate.toISOString().slice(0, 10))} – ${formatIndonesianDate(baseEndDate.toISOString().slice(0, 10))}`;
      const paidAtStr = inv.paidAt
        ? `${formatIndonesianDate(inv.paidAt.toISOString().slice(0, 10))}, ${inv.paidAt.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' })} WIB`
        : null;
      const gatewayRef = (inv as any).tripayReference || null;

      const dateStr = formatIndonesianDate(inv.createdAt.toISOString().slice(0, 10));

      const isWebSekolahPlan =
        inv.plan?.moduleId === 'WEB_SEKOLAH' ||
        inv.plan?.serviceCode === 'WEB_SEKOLAH' ||
        inv.planId === 'WEBS-CUSTOM-SCH-TAHUNAN' ||
        inv.productId === 'web-sekolah';
      const brandProductId = isWebSekolahPlan ? 'web-sekolah' : inv.productId;
      const product = await prisma.product.findUnique({ where: { id: brandProductId } });
      const productName = product ? product.name : 'Aplikasi Premium';

      const sysSignerName = await getSystemSetting('invoice_signer_name', 'Finance Department');
      const sysSignerRole = await getSystemSetting('invoice_signer_role', 'PT Baraya Teknologi Indonesia');
      const branding = resolveInvoiceBranding((product as any)?.brandingJson, {
        signerName: sysSignerName,
        signerRole: sysSignerRole,
      });

      let productDesc = branding.defaultProductDesc || 'Sistem terintegrasi dan berkinerja tinggi skala SaaS Enterprise.';
      const cleanProdId = inv.productId.toLowerCase().replace('platform-', '');
      const titleUpper = planTitle.toUpperCase();
      const isWebHostProduct =
        cleanProdId === 'web-sekolah' ||
        cleanProdId.includes('eduhosta') ||
        cleanProdId.includes('webhost') ||
        cleanProdId.includes('hosting') ||
        titleUpper.includes('WEB HOST') ||
        titleUpper.includes('WEB SEKOLAH') ||
        titleUpper.includes('HOSTING');

      if (branding.defaultProductDesc && (isWebHostProduct || branding.isCustomBrand)) {
        productDesc = branding.defaultProductDesc;
      } else if (titleUpper.includes('HUBUNGAN INDUSTRI') || titleUpper.includes('HUBIN')) {
        productDesc = 'Layanan manajemen hubungan industri, praktek kerja lapangan (PKL), penempatan & monitoring siswa magang, serta jurnal digital PKL.';
      } else if (titleUpper.includes('SARANA PRASARANA') || titleUpper.includes('SARPRAS') || titleUpper.includes('SARANA & PRASARANA')) {
        productDesc = 'Layanan manajemen aset sekolah, sarana prasarana, inventarisasi barang, pelaporan kerusakan, dan log pemeliharaan.';
      } else if (titleUpper.includes('KOPERASI')) {
        productDesc = 'Layanan sistem informasi koperasi sekolah, pencatatan transaksi kasir, simpan pinjam, dan pembukuan otomatis.';
      } else if (titleUpper.includes('KANTIN')) {
        productDesc = 'Layanan sistem kasir kantin sekolah dan transaksi cashless siswa/guru.';
      } else if (titleUpper.includes('EASY TUNNEL') || titleUpper.includes('EASY-TUNNEL') || titleUpper.includes('TUNNEL')) {
        productDesc = 'Layanan tunnel jaringan aman untuk konektivitas server lokal ke cloud publik.';
      } else if (titleUpper.includes('VPN')) {
        productDesc = 'Layanan koneksi VPN aman untuk akses multi-cabang terintegrasi.';
      } else if (titleUpper.includes('CBT') || titleUpper.includes('UJIAN ONLINE')) {
        productDesc = 'Layanan sistem ujian online (CBT) native dengan bank soal terpusat, anti-split-screen, proctor live, & auto-grading ke rapor.';
      } else if (cleanProdId === 'vps-server' || titleUpper.includes('VPS')) {
        productDesc = 'Layanan infrastruktur VPS Cloud Managed berkinerja tinggi dengan IPv4 dedicated, NVMe SSD, & monitoring 24/7.';
      } else if (isWebHostProduct) {
        productDesc = 'Layanan Managed Cloud Web Hosting untuk website resmi sekolah, termasuk sertifikat SSL/HTTPS, backup otomatis, optimasi performa, integrasi portal, dan pemeliharaan server.';
      } else if (cleanProdId === 'cakola' || cleanProdId === 'absenta' || titleUpper.includes('ABSENSI') || titleUpper.includes('ATTENDANCE')) {
        productDesc = `Layanan sistem absensi digital ${productName} berbasis scan wajah/kartu dan real-time notification.`;
      } else {
        productDesc = `Layanan ${productName} terintegrasi dan berkinerja tinggi skala SaaS Enterprise.`;
      }

      let displayModuleId = '';
      if (inv.plan && inv.plan.moduleId) {
        displayModuleId = inv.plan.moduleId.trim().toUpperCase();
      } else {
        if (titleUpper.includes('HUBUNGAN INDUSTRI') || titleUpper.includes('HUBIN')) {
          displayModuleId = 'HUBIN';
        } else if (titleUpper.includes('SARANA PRASARANA') || titleUpper.includes('SARPRAS') || titleUpper.includes('SARANA & PRASARANA')) {
          displayModuleId = 'SARPRAS';
        } else if (titleUpper.includes('KOPERASI')) {
          displayModuleId = 'KOPERASI';
        } else if (titleUpper.includes('KANTIN')) {
          displayModuleId = 'KANTIN';
        } else if (titleUpper.includes('EASY TUNNEL') || titleUpper.includes('EASY-TUNNEL') || titleUpper.includes('TUNNEL') || titleUpper.includes('VPN')) {
          displayModuleId = 'TUNNEL';
        } else if (titleUpper.includes('WHATSAPP') || titleUpper.includes('WA')) {
          displayModuleId = 'WHATSAPP';
        } else if (titleUpper.includes('RAPOR') || titleUpper.includes('ACADEMIC')) {
          displayModuleId = 'AKADEMIK';
        } else {
          displayModuleId = 'ABSENSI';
        }
      }

      // Cek apakah invoice ini menggunakan mode Produk Manual / Custom Items
      let parsedCustomItems: Array<{
        name: string;
        desc: string;
        duration: string;
        capacity: string;
        quantity: string;
        price: number;
      }> | undefined;
      let isCustomManualInvoice = cleanProdId === 'custom';
      try {
        const rawItemsJson: any = typeof inv.itemsJson === 'string' ? JSON.parse(inv.itemsJson) : inv.itemsJson;
        if (rawItemsJson?.customMode && Array.isArray(rawItemsJson.items) && rawItemsJson.items.length > 0) {
          isCustomManualInvoice = true;
          parsedCustomItems = rawItemsJson.items.map((it: any) => {
            const qtyNum = Math.max(1, Number(it.qty || 1));
            const unitLabel = String(it.unit || 'Paket').trim() || 'Paket';
            const unitPriceNum = Math.max(0, Number(it.unitPrice || 0));
            const lineTotal = Number(it.totalPrice || qtyNum * unitPriceNum);
            const descParts: string[] = [];
            if (it.description) descParts.push(String(it.description).trim());
            if (qtyNum > 1 && unitPriceNum > 0) {
              descParts.push(`Harga satuan: Rp ${unitPriceNum.toLocaleString('id-ID')} / ${unitLabel}`);
            }
            return {
              name: String(it.name || inv.planTitle || 'Layanan Khusus'),
              desc: descParts.join(' • ') || 'Layanan / produk khusus PT Baraya Teknologi Indonesia.',
              duration: String(it.duration || 'Sekali Bayar'),
              capacity: String(it.capacity || '-'),
              quantity: `${qtyNum} ${unitLabel}`,
              price: lineTotal,
            };
          });
        }
      } catch {}

      // Format: Platform {productName} — Modul {moduleId} (kecuali VPS / Web Host / Custom Brand / Produk Manual)
      const isVpsProduct = cleanProdId === 'vps-server' || displayModuleId === 'VPS_COMPUTE';
      const displayProductName = (isCustomManualInvoice || isVpsProduct || isWebHostProduct || branding.isCustomBrand)
        ? (isCustomManualInvoice ? 'Layanan Khusus' : productName)
        : `${productName} — Modul ${displayModuleId}`;

      // Kapasitas Dinamis: prioritas utama dari paket di invoice (inv.plan.deviceLimit), fallback ke lisensi induk
      const isAbsenta = normalizeProductId(inv.productId) === 'cakola';
      const isVps = cleanProdId === 'vps-server' || displayModuleId === 'VPS_COMPUTE';
      const licPlan = (inv.license as any).plan as ({ deviceLimit: number } | null);
      const rawLimit = inv.plan?.deviceLimit ?? licPlan?.deviceLimit ?? inv.license.deviceLimit;
      const isUnlimited = rawLimit === 0 || rawLimit === 9999;

      let capacityStr = 'Standar';
      if (isWebHostProduct) {
        capacityStr = isUnlimited ? 'Cloud SSD & Unlimited Bandwidth' : `Maks. ${rawLimit.toLocaleString('id-ID')} Portal/Domain`;
      } else if (isAbsenta || isVps) {
        const unitCap = displayModuleId === 'KOPERASI' ? 'Anggota' : 'Pengguna';
        capacityStr = isUnlimited ? `Unlimited ${unitCap}` : `Maks. ${rawLimit.toLocaleString('id-ID')} ${unitCap}`;
      } else {
        capacityStr = isUnlimited ? 'Unlimited HP/Akses' : `Maks. ${rawLimit} HP/Akses`;
      }

      // Calculate Subtotal (Base Price) & Transaction/Admin Fee dynamically
      const itemsSubtotalSum = invItemsList.reduce((acc, it) => acc + (Number(it?.subtotal) || (Number(it?.unitPrice || 0) * Math.max(1, Number(it?.qty) || 1))), 0);
      const storedSubtotalWithShipping = Number((inv as any).subtotalAmount || 0) + Number((inv as any).shippingCost || 0);

      let basePriceVal = inv.plan ? inv.plan.priceMonthly * totalQty : inv.amount;
      if (inv.plan && planTitle.toLowerCase().includes('tahun')) {
        basePriceVal = inv.plan.priceYearly * totalQty;
      }
      if (storedSubtotalWithShipping > 0) {
        basePriceVal = storedSubtotalWithShipping;
      } else if (itemsSubtotalSum > 0) {
        basePriceVal = itemsSubtotalSum + Number((inv as any).shippingCost || 0);
      }
      
      let adminFeeVal = 0;
      let storedPpnAmount: number | null = null;
      let storedIsPkp: boolean | null = null;
      let storedPpnRate: number | null = null;
      let parsedPayInstructions: any = null;
      if (inv.paymentInstructions) {
        try {
          const parsed = typeof inv.paymentInstructions === 'string'
            ? JSON.parse(inv.paymentInstructions)
            : inv.paymentInstructions;
          if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
            parsedPayInstructions = parsed;
            if (typeof parsed.base_price === 'number') basePriceVal = parsed.base_price;
            if (typeof parsed.admin_fee === 'number') adminFeeVal = parsed.admin_fee;
            if (typeof parsed.ppn_amount === 'number') storedPpnAmount = parsed.ppn_amount;
            if (typeof parsed.is_pkp === 'boolean') storedIsPkp = parsed.is_pkp;
            if (typeof parsed.ppn_rate === 'number') storedPpnRate = parsed.ppn_rate;
          }
        } catch {}
      }

      const isPkpSetting = await getSystemSetting('is_pkp', '0');
      const ppnRateSetting = await getSystemSetting('ppn_rate', '11');
      const globalIsPkp = isPkpSetting === '1' || isPkpSetting === 'true';
      const isPkp = storedIsPkp !== null ? storedIsPkp : (branding.isPkp !== null ? branding.isPkp : globalIsPkp);
      const ppnRateNum = storedPpnRate !== null ? storedPpnRate : (branding.ppnRate !== null ? branding.ppnRate : (Number(ppnRateSetting) || 11));

      let displaySubtotalVal = basePriceVal;
      let ppnVal = 0;
      if (storedPpnAmount !== null) {
        // Exclusive PPN stored explicitly at checkout / VA refresh (SSOT)
        displaySubtotalVal = basePriceVal;
        ppnVal = storedPpnAmount;
      } else if (isPkp && ppnRateNum > 0) {
        // Legacy fallback for historical invoices without stored ppn_amount
        displaySubtotalVal = Math.round(basePriceVal / (1 + ppnRateNum / 100));
        ppnVal = Math.max(0, basePriceVal - displaySubtotalVal);
      }

      const expectedBeforeGateway = displaySubtotalVal + ppnVal;
      if (adminFeeVal === 0 && inv.amount > expectedBeforeGateway) {
        adminFeeVal = inv.amount - expectedBeforeGateway;
      }
      if (expectedBeforeGateway > inv.amount && storedPpnAmount === null) {
        displaySubtotalVal = inv.amount;
        ppnVal = 0;
        adminFeeVal = 0;
      }

      const adminFee = `Rp ${adminFeeVal.toLocaleString('id-ID')}`;
      const totalPrice = `Rp ${inv.amount.toLocaleString('id-ID')}`;

      const verifyHash = computeInvoiceTteSignature(inv, inv.license.licenseKey);
      const verifyBaseUrl = (branding.isCustomBrand && branding.website)
        ? branding.website.replace(/\/+$/, '')
        : isCustomManualInvoice
          ? 'https://barayateknologi.id'
          : 'https://api.absenta.id';
      const verifyUrl = `${verifyBaseUrl}/api/license/verify-invoice/${encodeURIComponent(inv.invoiceNumber)}?sig=${verifyHash}`;

      const nowUnix = Math.floor(Date.now() / 1000);
      const isExpired = inv.status !== 'paid' && inv.status !== 'cancelled' && Number(inv.expiredTime || 0) > 0 && nowUnix > Number(inv.expiredTime);

      const statusLabel = inv.status === 'paid'
        ? 'LUNAS'
        : (isExpired ? 'KEDALUWARSA' : 'BELUM BAYAR');

      let cleanSchoolName = inv.schoolName;
      if (!cleanSchoolName || cleanSchoolName === '0') {
        cleanSchoolName = inv.license?.schoolName && inv.license?.schoolName !== '0'
          ? inv.license.schoolName
          : (inv.license?.requestedSlug ? `${inv.license.requestedSlug.toUpperCase()} (Cakola)` : 'Instansi Sekolah');
      }
      if (cleanSchoolName && cleanSchoolName.includes('|')) {
        cleanSchoolName = cleanSchoolName.split('|')[0].trim();
      }

      const finalPlanPrice = `Rp ${displaySubtotalVal.toLocaleString('id-ID')}`;
      const ppnAmountStr = `Rp ${ppnVal.toLocaleString('id-ID')}`;
      const signedAtStr = paidAtStr || `${dateStr}`;
      const payPortalUrl = `${verifyBaseUrl}/pay/${encodeURIComponent(inv.invoiceNumber)}`;
      const expUnixNum = Number(inv.expiredTime || 0);
      const expiredAtStr = expUnixNum > 0
        ? `${formatIndonesianDate(new Date(expUnixNum * 1000).toISOString().slice(0, 10))}, ${new Date(expUnixNum * 1000).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' })} WIB`
        : null;

      const rawMethodStr = String(inv.paymentMethod || '').trim();
      const friendlyPayMethod =
        rawMethodStr.toLowerCase() === 'flexible'
          ? 'Virtual Account / QRIS (Fleksibel)'
          : rawMethodStr.toLowerCase() === 'manual'
            ? 'Transfer Manual / Tunai'
            : rawMethodStr;

      const resolvedBrandingForPdf = isCustomManualInvoice
        ? {
            ...branding,
            brandName: 'BARAYA TEKNOLOGI',
            legalName: 'PT Baraya Teknologi Indonesia',
            tagline: 'PT Baraya Teknologi Indonesia',
            email: 'info@barayateknologi.id',
            website: 'https://barayateknologi.id',
          }
        : branding;

      const customFallbackDesc =
        String(parsedPayInstructions?.notes || '').trim() ||
        'Layanan / pengadaan khusus PT Baraya Teknologi Indonesia.';

      const invoicePayload = {
        invoiceNumber: inv.invoiceNumber,
        cleanSchoolName,
        dateStr,
        statusLabel,
        isPaid: inv.status === 'paid',
        isExpired,
        payMethodLabel: friendlyPayMethod,
        licenseKey: inv.license.licenseKey,
        productName: displayProductName,
        planTitle,
        productDesc: isCustomManualInvoice ? customFallbackDesc : productDesc,
        planDuration: isCustomManualInvoice ? 'Sekali Bayar' : planDuration,
        capacityStr: isCustomManualInvoice ? '-' : capacityStr,
        qtyLabel: isCustomManualInvoice ? '1 Paket' : (isWebHostProduct ? `${totalQty} Portal Web` : qtyLabel),
        planPrice: finalPlanPrice,
        adminFee,
        totalPrice,
        verifyHash,
        verifyUrl,
        signerName: resolvedBrandingForPdf.signerName,
        signerRole: resolvedBrandingForPdf.signerRole,
        signedAtStr,
        servicePeriod: isCustomManualInvoice ? null : servicePeriod,
        paidAtStr,
        gatewayRef: gatewayRef || parsedPayInstructions?.reference || null,
        isPkp,
        ppnLabel: `PPN (${ppnRateNum}%)`,
        ppnAmount: ppnAmountStr,
        paymentUrl: payPortalUrl,
        payCode: parsedPayInstructions?.pay_code || null,
        paymentName: parsedPayInstructions?.payment_name || friendlyPayMethod,
        expiredAtStr,
        domain: inv.license.customDomain || (inv.license.requestedSlug ? `${inv.license.requestedSlug}.absenta.id` : null),
        items: parsedCustomItems,
        isCustomManual: isCustomManualInvoice,
        branding: resolvedBrandingForPdf
      };

      const reqFormat = String((request.query as any)?.format || '').toLowerCase();
      if (reqFormat === 'html') {
        const invoiceHtml = branding.isCustomBrand
          ? renderEduHostaInvoiceHtml(invoicePayload)
          : renderInvoiceTemplate(invoicePayload);
        return reply.type('text/html').send(invoiceHtml);
      }

      const pdfBuffer = branding.isCustomBrand
        ? await renderEduHostaInvoicePdf(invoicePayload)
        : await renderInvoicePdf(invoicePayload);
      return reply
        .header('Content-Type', 'application/pdf')
        .header('Content-Disposition', `inline; filename="Invoice-${inv.invoiceNumber}.pdf"`)
        .send(pdfBuffer);
    } catch (err: any) {
      console.error('[Print Invoice Error]', err.message);
      return reply.status(500).type('text/html').send('<h1>Error 500: Gagal merender invoice</h1>');
    }
  });

  // 5b. Public TTE Digital Signature Verification Endpoint (QR Scan Target)
  fastify.get('/api/license/verify-invoice/:invoiceNumber', async (request: FastifyRequest, reply: FastifyReply) => {
    const { invoiceNumber } = request.params as { invoiceNumber: string };
    const { sig } = (request.query || {}) as { sig?: string };
    try {
      const inv = await prisma.invoice.findUnique({
        where: { invoiceNumber: invoiceNumber.trim() },
        include: { license: true, plan: true }
      });
      if (!inv) {
        return reply.status(404).type('text/html').send(`<!DOCTYPE html><html lang="id"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Verifikasi Invoice</title></head><body style="font-family:Inter,sans-serif;background:#f8fafc;padding:24px;display:flex;justify-content:center;"><div style="max-width:460px;width:100%;background:#fff;border:1px solid #fecaca;border-radius:16px;padding:24px;text-align:center;"><div style="font-size:32px;margin-bottom:8px;">&#10060;</div><h2 style="color:#b91c1c;margin:0 0 8px;">Dokumen Tidak Ditemukan</h2><p style="color:#475569;font-size:14px;">Nomor invoice <strong>${invoiceNumber}</strong> tidak terdaftar pada sistem verifikasi invoice.</p></div></body></html>`);
      }
      const expectedSig = computeInvoiceTteSignature(inv, inv.license.licenseKey);
      const isValid = Boolean(sig && sig.trim().toUpperCase() === expectedSig);
      const isWebSekolahVerify =
        inv.plan?.moduleId === 'WEB_SEKOLAH' ||
        inv.plan?.serviceCode === 'WEB_SEKOLAH' ||
        inv.planId === 'WEBS-CUSTOM-SCH-TAHUNAN' ||
        inv.productId === 'web-sekolah';
      const product = await prisma.product.findUnique({ where: { id: isWebSekolahVerify ? 'web-sekolah' : inv.productId } });
      const sysSignerName = await getSystemSetting('invoice_signer_name', 'Finance Department');
      const sysSignerRole = await getSystemSetting('invoice_signer_role', 'PT Baraya Teknologi Indonesia');
      const branding = resolveInvoiceBranding((product as any)?.brandingJson, {
        signerName: sysSignerName,
        signerRole: sysSignerRole,
      });
      const schoolLabel = (inv.schoolName || inv.license.schoolName || 'Instansi Lembaga').split('|')[0].trim();
      const paidInfo = inv.paidAt ? `${formatIndonesianDate(inv.paidAt.toISOString().slice(0, 10))}` : '-';

      return reply.type('text/html').send(`<!DOCTYPE html><html lang="id"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Verifikasi TTE ${inv.invoiceNumber}</title></head><body style="font-family:Inter,system-ui,sans-serif;background:#f1f5f9;padding:20px;display:flex;justify-content:center;"><div style="max-width:500px;width:100%;background:#fff;border:1px solid ${isValid ? '#a7f3d0' : '#fecaca'};border-radius:16px;padding:24px;box-shadow:0 10px 25px rgba(0,0,0,0.06);"><div style="text-align:center;margin-bottom:18px;"><div style="display:inline-block;padding:6px 14px;border-radius:999px;font-size:12px;font-weight:700;background:${isValid ? '#d1fae5' : '#fee2e2'};color:${isValid ? '#065f46' : '#991b1b'};">${isValid ? '&#10003; DOKUMEN ELEKTRONIK VALID &amp; ASLI' : '&#9888; TANDA TANGAN TIDAK COCOK'}</div><h2 style="margin:10px 0 4px;color:#0f172a;font-size:18px;">Verifikasi Tanda Tangan Elektronik</h2><p style="margin:0;color:#64748b;font-size:12px;">${branding.legalName} &bull; UU ITE No. 11/2008</p></div><div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:14px;font-size:13px;line-height:1.8;color:#334155;"><div><strong>Penerbit:</strong> ${branding.brandName} (${branding.legalName})</div><div><strong>No. Invoice:</strong> ${inv.invoiceNumber}</div><div><strong>Lembaga:</strong> ${schoolLabel}</div><div><strong>Paket Layanan:</strong> ${inv.planTitle}</div><div><strong>Total Nominal:</strong> Rp ${inv.amount.toLocaleString('id-ID')}</div><div><strong>Status:</strong> ${inv.status === 'paid' ? 'LUNAS' : inv.status.toUpperCase()} ${inv.paidAt ? `(${paidInfo})` : ''}</div><div><strong>Penandatangan:</strong> ${branding.signerName} (${branding.signerRole})</div><div><strong>Hash HMAC-SHA256:</strong> <code>${expectedSig}</code></div></div><div style="text-align:center;margin-top:16px;"><a href="/api/license/print-invoice/${encodeURIComponent(inv.invoiceNumber)}" style="display:inline-block;padding:10px 18px;background:${branding.primaryColor};color:#fff;text-decoration:none;border-radius:10px;font-size:13px;font-weight:600;">Lihat Dokumen Invoice</a></div></div></body></html>`);
    } catch (err: any) {
      return reply.status(500).type('text/html').send('<h1>Error 500: Gagal memverifikasi dokumen</h1>');
    }
  });

  // In-memory cache for payment channels per mode
  const paymentChannelsCache: Record<string, { data: any[]; expiration: number }> = {};

  const FALLBACK_PAYMENT_CHANNELS = [
    { group: "Virtual Account", code: "BCAVA", name: "BCA Virtual Account", type: "direct", active: true, fee_flat: 5500, fee_percent: 0, icon_url: "https://assets.tripay.co.id/upload/payment-icon/ytBKvaleGy1605201833.png" },
    { group: "Virtual Account", code: "BNIVA", name: "BNI Virtual Account", type: "direct", active: true, fee_flat: 4250, fee_percent: 0, icon_url: "https://assets.tripay.co.id/upload/payment-icon/n22Qsh8jMa1583433577.png" },
    { group: "Virtual Account", code: "BRIVA", name: "BRI Virtual Account", type: "direct", active: true, fee_flat: 4250, fee_percent: 0, icon_url: "https://assets.tripay.co.id/upload/payment-icon/8WQ3APST5s1579461828.png" },
    { group: "Virtual Account", code: "MANDIRIVA", name: "Mandiri Virtual Account", type: "direct", active: true, fee_flat: 4250, fee_percent: 0, icon_url: "https://assets.tripay.co.id/upload/payment-icon/T9Z012UE331583531536.png" },
    { group: "Virtual Account", code: "PERMATAVA", name: "Permata Virtual Account", type: "direct", active: true, fee_flat: 4250, fee_percent: 0, icon_url: "https://assets.tripay.co.id/upload/payment-icon/szezRhAALB1583408731.png" },
    { group: "E-Wallet", code: "QRIS", name: "QRIS by ShopeePay", type: "direct", active: true, fee_flat: 750, fee_percent: 0.7, icon_url: "https://assets.tripay.co.id/upload/payment-icon/BpE4BPVyIw1605597490.png" }
  ];

  // 6. Payment Channels list
  fastify.get('/api/license/payment-channels', async (request: FastifyRequest, reply: FastifyReply) => {
    const currentTime = Date.now();
    const query = request.query as any;
    let targetProductId = query?.productId || query?.product_id;

    // 1. Check custom header if present
    if (!targetProductId && request.headers['x-product-id']) {
      targetProductId = String(request.headers['x-product-id']);
    }

    // 2. Check planId in query
    if (!targetProductId && (query?.planId || query?.plan_id)) {
      try {
        const plan = await prisma.plan.findUnique({
          where: { id: String(query.planId || query.plan_id) },
          select: { productId: true }
        });
        if (plan?.productId) targetProductId = plan.productId;
      } catch (err) {}
    }

    // 3. Check licenseKey in query
    if (!targetProductId && (query?.key || query?.licenseKey || query?.license_key)) {
      try {
        const lic = await prisma.license.findFirst({
          where: { licenseKey: String(query.key || query.licenseKey || query.license_key) },
          select: { productId: true }
        });
        if (lic?.productId) targetProductId = lic.productId;
      } catch (err) {}
    }

    // 4. Dynamic database lookup from domain / referer (supports any custom domain in DB)
    if (!targetProductId) {
      const rawOrigin = String(request.headers.origin || request.headers.referer || '').trim();
      if (rawOrigin) {
        try {
          const urlObj = new URL(rawOrigin.startsWith('http') ? rawOrigin : `http://${rawOrigin}`);
          const hostname = urlObj.hostname.toLowerCase();
          const subdomain = hostname.split('.')[0];

          const lic = await prisma.license.findFirst({
            where: {
              OR: [
                { customDomain: hostname },
                { requestedSlug: subdomain }
              ]
            },
            select: { productId: true }
          });
          if (lic?.productId) targetProductId = lic.productId;
        } catch (err) {}
      }
    }

    const tripayConfig = await getTripayConfigByProductId(targetProductId);
    const cacheKey = tripayConfig.mode;
    let manualChannel: any = null;

    try {
      const manualEnabledRow = await prisma.systemSetting.findUnique({ where: { key: 'manual_payment_enabled' } }) || { value: '1' };
      if (manualEnabledRow.value === '1') {
        const bankNameRow = await prisma.systemSetting.findUnique({ where: { key: 'manual_bank_name' } }) || { value: 'BCA' };
        manualChannel = {
          group: "Transfer Manual",
          code: "Manual",
          name: `Transfer Bank Manual (${bankNameRow.value})`,
          type: "direct",
          active: true,
          fee_flat: 0,
          fee_percent: 0,
          icon_url: "https://img.icons8.com/fluency/96/bank-card-back-side.png",
          minimum_amount: 10000,
          maximum_amount: 50000000
        };
      }
    } catch (err: any) {
      console.error('[payment-channels] Failed to read manual payment settings:', err.message);
    }

    if (paymentChannelsCache[cacheKey] && currentTime < paymentChannelsCache[cacheKey].expiration) {
      const resultData = [...paymentChannelsCache[cacheKey].data];
      if (manualChannel) {
        resultData.unshift(manualChannel);
      }
      return reply.send({ success: true, gateway_online: true, payment_mode: tripayConfig.mode, message: 'Success', data: resultData });
    }

    try {
      const fetch = require('node-fetch');
      const tripayApiUrl = tripayConfig.apiUrl;
      const tripayApiKey = tripayConfig.apiKey;

      if (!tripayApiUrl || !tripayApiKey) {
        throw new Error('Tripay credentials are not properly configured.');
      }

      const response = await fetch(`${tripayApiUrl}/merchant/payment-channel`, {
        headers: { 'Authorization': `Bearer ${tripayApiKey}` },
        timeout: 3000
      });
      const data = await response.json();

      if (data.success && Array.isArray(data.data)) {
        const mappedData = data.data.map((channel: any) => {
          const feeFlat = channel && channel.fee_customer && typeof channel.fee_customer.flat !== 'undefined'
            ? (parseInt(channel.fee_customer.flat, 10) || 0)
            : 0;
          const feePercent = channel && channel.fee_customer && typeof channel.fee_customer.percent !== 'undefined'
            ? (parseFloat(channel.fee_customer.percent) || 0)
            : 0;
          return {
            ...channel,
            fee_flat: feeFlat,
            fee_percent: feePercent
          };
        });

        paymentChannelsCache[cacheKey] = {
          data: mappedData,
          expiration: currentTime + (5 * 60 * 1000)
        };

        const resultData = [...mappedData];
        if (manualChannel) {
          resultData.unshift(manualChannel);
        }
        return reply.send({ success: true, gateway_online: true, payment_mode: tripayConfig.mode, message: 'Success', data: resultData });
      }

      throw new Error(data.message || 'API responded with success=false');
    } catch (err: any) {
      console.error('[payment-channels API Error] Fetching Tripay failed:', err.message);
      if (paymentChannelsCache[cacheKey]) {
        const resultData = [...paymentChannelsCache[cacheKey].data];
        if (manualChannel) {
          resultData.unshift(manualChannel);
        }
        return reply.send({ success: true, gateway_online: false, payment_mode: tripayConfig.mode, message: 'Cached data', data: resultData });
      }

      const resultData = [...FALLBACK_PAYMENT_CHANNELS];
      if (manualChannel) {
        resultData.unshift(manualChannel);
      }
      return reply.send({ success: true, gateway_online: false, payment_mode: tripayConfig.mode, message: 'Fallback data', data: resultData });
    }
  });

  // 7. Upload manual receipt
  fastify.post('/api/license/upload-receipt', async (request: FastifyRequest, reply: FastifyReply) => {
    const { license_key, image } = request.body as { license_key: string; image: string };

    if (!license_key || !image) {
      return reply.status(400).send({ success: false, message: 'Kunci Lisensi dan Gambar Bukti Transfer wajib dikirim.' });
    }

    const clientIp = request.ip;

    try {
      const license = await prisma.license.findUnique({
        where: { licenseKey: license_key.trim() }
      });
      if (!license) {
        return reply.status(404).send({ success: false, message: 'Lisensi tidak ditemukan.' });
      }

      const lastInvoice = await prisma.invoice.findFirst({
        where: { licenseId: license.id },
        orderBy: { createdAt: 'desc' }
      });
      if (!lastInvoice) {
        return reply.status(404).send({ success: false, message: 'Tagihan untuk lisensi ini tidak ditemukan.' });
      }

      const matches = image.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
      if (!matches || matches.length !== 3) {
        return reply.status(400).send({ success: false, message: 'Format base64 gambar bukti bayar tidak valid.' });
      }

      const fileExtension = matches[1].split('/')[1] || 'png';
      const base64Data = matches[2];
      const buffer = Buffer.from(base64Data, 'base64');

      const fs = require('fs');
      const path = require('path');
      const uploadDir = path.join(__dirname, '../../public/uploads/receipts');
      if (!fs.existsSync(uploadDir)) {
        fs.mkdirSync(uploadDir, { recursive: true });
      }

      const filename = `${lastInvoice.invoiceNumber}_${Date.now()}.${fileExtension}`;
      const targetPath = path.join(uploadDir, filename);
      fs.writeFileSync(targetPath, buffer);

      const relativePath = `/uploads/receipts/${filename}`;

      await prisma.invoice.update({
        where: { id: lastInvoice.id },
        data: { paymentProof: relativePath }
      });

      await logLicenseActivity(license_key, license.productId, clientIp, 'RECEIPT_UPLOAD_SUCCESS');

      return reply.send({
        success: true,
        message: 'Bukti transfer berhasil diunggah! Mohon tunggu konfirmasi admin.',
        data: {
          payment_proof: relativePath
        }
      });
    } catch (err: any) {
      console.error('[RECEIPT UPLOAD ERROR]', err.message);
      return reply.status(500).send({ success: false, message: 'Gagal mengunggah gambar bukti transfer di server.' });
    }
  });

  // 8. Download APK
  fastify.get('/download-apk', async (request: FastifyRequest, reply: FastifyReply) => {
    const fs = require('fs');
    const path = require('path');
    const apkPath = path.join(__dirname, '../../public/Orkestrator Ujian.apk');
    const clientIp = request.ip;

    if (fs.existsSync(apkPath)) {
      console.log(`[Download APK] ✓ Serving local static APK instantly to ${clientIp}`);

      try {
        const metaPath = path.join(__dirname, '../../public/build-meta.json');
        let meta = { downloadCount: 0 };
        if (fs.existsSync(metaPath)) {
          meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
        }
        meta.downloadCount = (meta.downloadCount || 0) + 1;
        fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2));
      } catch (e: any) {
        console.error('[Download APK Counter Error]', e.message);
      }

      return reply.sendFile('Orkestrator Ujian.apk');
    }

    return reply.status(404).send({ success: false, message: 'File APK tidak ditemukan di server.' });
  });

  // 9. Specialized Endpoint for Dynamic REKBER & Custom Billing Transactions
  fastify.post('/api/license/rekber/create-transaction', async (request: FastifyRequest, reply: FastifyReply) => {
    const {
      invoice_number,
      amount,
      payment_method,
      customer_name,
      customer_phone,
      customer_email,
      order_items,
      expired_time
    } = request.body as any;

    if (!invoice_number || !amount || !payment_method) {
      return reply.status(400).send({ success: false, message: 'invoice_number, amount, and payment_method are required.' });
    }

    try {
      const tripayConfig = await getTripayConfigByProductId('REKBER');
      const TRIPAY_API_KEY = tripayConfig.apiKey;
      const TRIPAY_PRIVATE_KEY = tripayConfig.privateKey;
      const TRIPAY_MERCHANT_CODE = tripayConfig.merchantCode;
      const TRIPAY_API_URL = tripayConfig.apiUrl;

      if (!TRIPAY_API_KEY || !TRIPAY_PRIVATE_KEY || !TRIPAY_MERCHANT_CODE) {
        return reply.status(500).send({ success: false, message: 'Tripay credentials not configured on Server Lisensi.' });
      }

      const signature = crypto
        .createHmac('sha256', TRIPAY_PRIVATE_KEY)
        .update(TRIPAY_MERCHANT_CODE + invoice_number + amount)
        .digest('hex');

      const tripayPayload = {
        method: payment_method,
        merchant_ref: invoice_number,
        amount: Math.round(amount),
        customer_name: customer_name || 'Pelanggan',
        customer_email: customer_email || 'billing@barayaproject.id',
        customer_phone: customer_phone || '081234567890',
        order_items: order_items && order_items.length > 0
          ? order_items.map((it: any) => ({
              sku: it.sku || 'ITEM',
              name: it.name || 'Layanan',
              price: Math.round(it.price || amount),
              quantity: it.quantity || 1
            }))
          : [
              {
                sku: 'REKBER-CUSTOM',
                name: `Tagihan: ${invoice_number}`,
                price: Math.round(amount),
                quantity: 1
              }
            ],
        expired_time: expired_time || Math.floor(Date.now() / 1000) + 24 * 3600,
        signature
      };

      const fetchNode = require('node-fetch');
      const response = await fetchNode(`${TRIPAY_API_URL}/transaction/create`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${TRIPAY_API_KEY}`
        },
        body: JSON.stringify(tripayPayload),
        timeout: 6000
      });

      const tripayData = await response.json();

      if (!tripayData.success) {
        return reply.status(400).send({ success: false, message: tripayData.message || 'Tripay transaction creation failed' });
      }

      return reply.send({
        success: true,
        message: 'Transaction created successfully in Gateway',
        data: tripayData.data
      });
    } catch (err: any) {
      console.error('[REKBER Gateway Tx Error]', err.message);
      return reply.status(500).send({ success: false, message: 'Server Lisensi Gateway Error: ' + err.message });
    }
  });

  // 10. Check Transaction Live Status from Tripay Gateway for REKBER
  fastify.get('/api/license/rekber/check-status', async (request: FastifyRequest, reply: FastifyReply) => {
    const query = request.query as any;
    const reference = query?.reference || query?.ref || query?.invoice_number;

    if (!reference) {
      return reply.status(400).send({ success: false, message: 'reference is required.' });
    }

    try {
      const tripayConfig = await getTripayConfigByProductId('REKBER');
      const fetchNode = require('node-fetch');
      const response = await fetchNode(`${tripayConfig.apiUrl}/transaction/detail?reference=${encodeURIComponent(reference)}`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${tripayConfig.apiKey}`
        },
        timeout: 5000
      });

      const json = await response.json();
      if (json.success && json.data) {
        return reply.send({
          success: true,
          status: json.data.status,
          paid_at: json.data.paid_at ? new Date(json.data.paid_at * 1000).toISOString() : null,
          data: json.data
        });
      }

      return reply.status(404).send({ success: false, message: json.message || 'Transaction detail not found' });
    } catch (e: any) {
      return reply.status(500).send({ success: false, message: 'Error checking Tripay status: ' + e.message });
    }
  });

};
