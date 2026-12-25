import { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import crypto from 'crypto';
import { prisma, normalizeProductId, formatWA, sendLicenseWhatsAppNotification } from '../license/helpers';
import { verifyAdmin } from './middleware';
import { triggerCaddySync } from '../../services/caddy.service';
import { getSetting } from '../../config/settings.service';
import { httpPost } from '../../utils/http';
import { waGateway } from '../../services/whatsapp.service';
import { getTripayConfigByProductId } from '../../services/tripay-resolver';
import { buildTripayPayload, buildTripaySignature, createTripayTransaction } from '../license/services/tripay.service';
import { TRIPAY_EXPIRY_SECONDS } from '../../config/constants';

export async function processPrivateerTopUp(invoice: any) {
  const cleanPhone = formatWA(invoice.licenseId);
  const studentName = invoice.schoolName || 'Siswa';
  
  // Extract sessions count from plan title, e.g. "10 Sesi Belajar" -> 10
  const sessions = parseInt(invoice.planTitle) || 0;
  
  if (sessions <= 0) {
    throw new Error('Sesi tidak valid pada Invoice planTitle');
  }

  // 1. Upsert UserCredit
  const userCredit = await prisma.userCredit.upsert({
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
  await prisma.topUpTransaction.create({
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

  await waGateway.sendMessage(cleanPhone, message, 'TOPUP_AUTO_CONFIRM', 'privateer');
}

export const registerBillingRoutes = (fastify: FastifyInstance) => {
  // GET /api/admin/revenue (Get total revenue stats)
  fastify.get('/api/admin/revenue', async (request: FastifyRequest, reply: FastifyReply) => {
    await verifyAdmin(request, reply);
    if (reply.sent) return;

    try {
      const paidInvoices = await prisma.invoice.findMany({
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
    } catch (err: any) {
      return reply.status(500).send({ success: false, message: 'Gagal mengambil laporan pendapatan.' });
    }
  });

  // GET /api/admin/invoices (Get all invoices)
  fastify.get('/api/admin/invoices', async (request: FastifyRequest, reply: FastifyReply) => {
    await verifyAdmin(request, reply);
    if (reply.sent) return;

    try {
      const list = await prisma.invoice.findMany({
        orderBy: { createdAt: 'desc' }
      });

      const mapped = list.map(i => ({
        id: i.id,
        invoice_number: i.invoiceNumber,
        license_id: i.licenseId,
        school_name: i.schoolName,
        product_id: normalizeProductId(i.productId),
        plan_title: i.planTitle,
        amount: i.amount,
        subtotal_amount: i.subtotalAmount,
        status: i.status,
        payment_method: i.paymentMethod,
        expired_time: i.expiredTime,
        paid_at: i.paidAt ? i.paidAt.toISOString() : null,
        created_at: i.createdAt,
        payment_instructions: i.paymentInstructions,
        payment_proof: i.paymentProof,
        items_json: i.itemsJson
      }));

      return reply.send({ success: true, data: mapped });
    } catch (err: any) {
      return reply.status(500).send({ success: false, message: 'Gagal mengambil daftar invoice.' });
    }
  });

  // PUT /api/admin/invoices/:id (Edit existing invoice — client name, items/amount, date, notes, payment method)
  fastify.put('/api/admin/invoices/:id', async (request: FastifyRequest, reply: FastifyReply) => {
    await verifyAdmin(request, reply);
    if (reply.sent) return;

    const { id } = request.params as { id: string };
    const body = (request.body || {}) as {
      schoolName?: string;
      planTitle?: string;
      amount?: number;
      notes?: string;
      invoiceDate?: string;
      invoiceTime?: string;
      paymentMethod?: string;
      isCustomProduct?: boolean;
      customItems?: Array<{
        name?: string;
        description?: string;
        duration?: string;
        capacity?: string;
        qty?: number;
        unit?: string;
        unitPrice?: number;
      }>;
    };

    try {
      const existing = await prisma.invoice.findUnique({
        where: { id },
        include: { license: true },
      });
      if (!existing) {
        return reply.status(404).send({ success: false, message: 'Invoice tidak ditemukan.' });
      }

      const isPaid = String(existing.status || '').toLowerCase() === 'paid';
      const schoolName = String(body.schoolName || existing.schoolName || '').trim();
      if (!schoolName) {
        return reply.status(400).send({ success: false, message: 'Nama Klien / Lembaga wajib diisi.' });
      }

      const updateData: any = { schoolName };

      // Update tanggal/jam invoice jika diisi
      const hasCustomDate = Boolean(body.invoiceDate && /^\d{4}-\d{2}-\d{2}$/.test(String(body.invoiceDate).trim()));
      const hasCustomTime = Boolean(body.invoiceTime && /^\d{2}:\d{2}$/.test(String(body.invoiceTime).trim()));
      if (hasCustomDate || hasCustomTime) {
        const baseDate = existing.createdAt || new Date();
        const datePartStr = hasCustomDate
          ? String(body.invoiceDate).trim()
          : new Date(baseDate.getTime() + 7 * 3600000).toISOString().slice(0, 10);
        const timePartStr = hasCustomTime ? String(body.invoiceTime).trim() : '09:00';
        const parsedIssue = new Date(`${datePartStr}T${timePartStr}:00+07:00`);
        if (!isNaN(parsedIssue.getTime())) {
          updateData.createdAt = parsedIssue;
        }
      }

      let existingPayInfo: Record<string, any> = {};
      if (existing.paymentInstructions) {
        try {
          existingPayInfo =
            typeof existing.paymentInstructions === 'string'
              ? JSON.parse(existing.paymentInstructions)
              : { ...(existing.paymentInstructions as any) };
        } catch {}
      }
      if (body.notes !== undefined) {
        const cleanNotes = String(body.notes || '').trim();
        if (cleanNotes) existingPayInfo.notes = cleanNotes;
        else delete existingPayInfo.notes;
      }

      if (!isPaid) {
        const isCustom =
          Boolean(body.isCustomProduct) ||
          existing.productId === 'custom' ||
          existing.invoiceNumber.startsWith('INV-MAN-');

        if (isCustom && Array.isArray(body.customItems) && body.customItems.length > 0) {
          const normalizedItems = body.customItems
            .map((it) => {
              const name = String(it?.name || '').trim();
              const qty = Math.max(1, Math.round(Number(it?.qty || 1)));
              const unitPrice = Math.max(0, Math.round(Number(it?.unitPrice || 0)));
              const unit = String(it?.unit || 'Paket').trim() || 'Paket';
              const description = String(it?.description || '').trim();
              const duration = String(it?.duration || 'Sekali Bayar').trim() || 'Sekali Bayar';
              const capacity = String(it?.capacity || '-').trim() || '-';
              return { name, description, duration, capacity, qty, unit, unitPrice, totalPrice: qty * unitPrice };
            })
            .filter((it) => it.name && it.unitPrice > 0);

          if (normalizedItems.length === 0) {
            return reply.status(400).send({
              success: false,
              message: 'Minimal 1 item dengan nama & harga > 0 wajib diisi.',
            });
          }

          const newSubtotal = normalizedItems.reduce((sum, it) => sum + it.totalPrice, 0);
          updateData.itemsJson = { customMode: true, items: normalizedItems };
          updateData.subtotalAmount = newSubtotal;
          updateData.amount = newSubtotal;
          updateData.totalAmount = newSubtotal;
          updateData.planTitle =
            normalizedItems.length === 1
              ? normalizedItems[0].name
              : `${normalizedItems[0].name} (+${normalizedItems.length - 1} item lainnya)`;
          existingPayInfo.base_price = newSubtotal;
          delete existingPayInfo.admin_fee;
        } else {
          if (body.planTitle !== undefined && String(body.planTitle).trim()) {
            updateData.planTitle = String(body.planTitle).trim();
          }
          if (body.amount !== undefined) {
            const newAmt = Math.round(Number(body.amount));
            if (!Number.isFinite(newAmt) || newAmt <= 0) {
              return reply.status(400).send({ success: false, message: 'Nominal tagihan harus lebih dari 0.' });
            }
            updateData.amount = newAmt;
            updateData.subtotalAmount = newAmt;
            updateData.totalAmount = newAmt;
            existingPayInfo.base_price = newAmt;
          }
        }

        if (body.paymentMethod) {
          const nextMethod = String(body.paymentMethod).trim();
          updateData.paymentMethod = nextMethod;
          if (nextMethod.toLowerCase() === 'flexible') {
            updateData.expiredTime = '0';
            updateData.status = 'unpaid';
            delete existingPayInfo.pay_code;
            delete existingPayInfo.qr_url;
            delete existingPayInfo.reference;
            delete existingPayInfo.instructions;
            existingPayInfo.flexible = true;
          } else if (nextMethod.toLowerCase() === 'manual') {
            updateData.status = 'unpaid';
            delete existingPayInfo.flexible;
          }
        }
      }

      updateData.paymentInstructions = Object.keys(existingPayInfo).length > 0 ? existingPayInfo : undefined;

      const updated = await prisma.invoice.update({
        where: { id },
        data: updateData,
      });

      if (existing.productId === 'custom' && existing.licenseId) {
        await prisma.license.update({
          where: { id: existing.licenseId },
          data: { schoolName },
        }).catch(() => {});
      }

      return reply.send({
        success: true,
        message: isPaid
          ? 'Informasi tampilan invoice (Lunas) berhasil diperbarui.'
          : 'Invoice berhasil diperbarui!',
        data: {
          id: updated.id,
          invoice_number: updated.invoiceNumber,
          license_id: updated.licenseId,
          school_name: updated.schoolName,
          product_id: normalizeProductId(updated.productId),
          plan_title: updated.planTitle,
          amount: updated.amount,
          subtotal_amount: updated.subtotalAmount,
          status: updated.status,
          payment_method: updated.paymentMethod,
          expired_time: updated.expiredTime,
          paid_at: updated.paidAt ? updated.paidAt.toISOString() : null,
          created_at: updated.createdAt,
          payment_instructions: updated.paymentInstructions,
          payment_proof: updated.paymentProof,
          items_json: updated.itemsJson,
        },
      });
    } catch (err: any) {
      return reply.status(500).send({ success: false, message: 'Gagal memperbarui invoice: ' + err.message });
    }
  });

  // POST /api/admin/invoices (Create manual B2B/VPS/SaaS invoice)
  fastify.post('/api/admin/invoices', async (request: FastifyRequest, reply: FastifyReply) => {
    await verifyAdmin(request, reply);
    if (reply.sent) return;

    const body = (request.body || {}) as {
      schoolName?: string;
      productId?: string;
      planId?: string;
      planTitle?: string;
      billingCycle?: 'MONTHLY' | 'YEARLY' | 'ONETIME';
      amount?: number;
      customerPhone?: string;
      licenseId?: string;
      notes?: string;
      markAsPaid?: boolean;
      expiryHours?: number;
      invoiceDate?: string;
      invoiceTime?: string;
      paymentMethod?: string;
      isCustomProduct?: boolean;
      customItems?: Array<{
        name?: string;
        description?: string;
        duration?: string;
        capacity?: string;
        qty?: number;
        unit?: string;
        unitPrice?: number;
      }>;
    };

    const schoolName = String(body.schoolName || '').trim();
    const isCustomProduct = Boolean(body.isCustomProduct) || String(body.productId || '').trim().toLowerCase() === 'custom';
    const rawProductId = isCustomProduct ? 'custom' : String(body.productId || '').trim();
    if (!schoolName || (!rawProductId && !isCustomProduct)) {
      return reply.status(400).send({
        success: false,
        message: 'Nama Klien/Sekolah dan Produk wajib diisi.'
      });
    }

    try {
      let product = await prisma.product.findFirst({
        where: {
          OR: [{ id: rawProductId }, { id: normalizeProductId(rawProductId) }]
        }
      });
      if (!product && isCustomProduct) {
        product = await prisma.product.upsert({
          where: { id: 'custom' },
          update: {},
          create: {
            id: 'custom',
            name: 'Layanan & Produk Khusus',
            prefix: 'MAN',
            paymentMode: 'PRODUCTION',
          }
        });
      }
      if (!product) {
        return reply.status(404).send({ success: false, message: 'Produk tidak ditemukan.' });
      }

      // Normalisasi item manual jika mode Produk Manual / Custom aktif
      const normalizedCustomItems = isCustomProduct && Array.isArray(body.customItems)
        ? body.customItems
            .map((it) => {
              const name = String(it?.name || '').trim();
              const qty = Math.max(1, Math.round(Number(it?.qty || 1)));
              const unitPrice = Math.max(0, Math.round(Number(it?.unitPrice || 0)));
              const unit = String(it?.unit || 'Paket').trim() || 'Paket';
              const description = String(it?.description || '').trim();
              const duration = String(it?.duration || 'Sekali Bayar').trim() || 'Sekali Bayar';
              const capacity = String(it?.capacity || '-').trim() || '-';
              return {
                name,
                description,
                duration,
                capacity,
                qty,
                unit,
                unitPrice,
                totalPrice: qty * unitPrice,
              };
            })
            .filter((it) => it.name && it.unitPrice > 0)
        : [];

      if (isCustomProduct && normalizedCustomItems.length === 0) {
        return reply.status(400).send({
          success: false,
          message: 'Minimal 1 item produk manual (dengan nama & harga > 0) wajib diisi.'
        });
      }

      const plan = !isCustomProduct && body.planId
        ? await prisma.plan.findUnique({ where: { id: String(body.planId).trim() } })
        : null;

      const cycle = (body.billingCycle || (isCustomProduct ? 'ONETIME' : 'MONTHLY')).toUpperCase() as 'MONTHLY' | 'YEARLY' | 'ONETIME';
      let computedAmount = isCustomProduct
        ? normalizedCustomItems.reduce((sum, it) => sum + it.totalPrice, 0)
        : Number(body.amount);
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
      const customSummaryTitle =
        normalizedCustomItems.length === 1
          ? normalizedCustomItems[0].name
          : normalizedCustomItems.length > 1
            ? `${normalizedCustomItems[0].name} (+${normalizedCustomItems.length - 1} item lainnya)`
            : '';
      const resolvedPlanTitle =
        String(body.planTitle || '').trim() ||
        customSummaryTitle ||
        (plan ? (hasCycleSuffix ? plan.name : `${plan.name} (${cycleLabel})`) : `${product.name} (${cycleLabel})`);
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
      const requestedMethod = String(body.paymentMethod || (isCustomProduct ? 'flexible' : 'manual')).trim() || 'manual';
      const isFlexibleMethod = requestedMethod.toLowerCase() === 'flexible';
      const isManualMethod = requestedMethod.toLowerCase() === 'manual';

      const datePart = issueDate.toISOString().slice(0, 10).replace(/-/g, '');
      const randInv = crypto.randomBytes(2).toString('hex').toUpperCase();
      const invoiceNumber = `INV-${prefix}-${datePart}-${randInv}`;

      let invoiceAmount = finalAmount;
      let resolvedExpiredTime = isFlexibleMethod ? '0' : expiredTimeIso;
      let resolvedPaymentInstructions: any = isFlexibleMethod
        ? {
            flexible: true,
            base_price: finalAmount,
            ...(body.notes ? { notes: String(body.notes).trim() } : {})
          }
        : (body.notes ? { notes: String(body.notes).trim() } : undefined);

      // Jika belum lunas & memilih channel Payment Gateway aktif pada produk induk → buat transaksi Tripay sungguhan
      if (!markAsPaid && !isManualMethod && !isFlexibleMethod) {
        const tripayCfg = await getTripayConfigByProductId(product.id);
        if (!tripayCfg.merchantCode || !tripayCfg.apiKey || !tripayCfg.privateKey) {
          return reply.status(400).send({
            success: false,
            message: `Konfigurasi Payment Gateway Tripay (${tripayCfg.mode}) untuk produk ${product.name} belum lengkap.`
          });
        }
        const signature = buildTripaySignature(tripayCfg.merchantCode, invoiceNumber, finalAmount, tripayCfg.privateKey);
        const tripayPayload = buildTripayPayload({
          method: requestedMethod,
          merchantRef: invoiceNumber,
          amount: finalAmount,
          customerName: schoolName,
          customerEmail: (await getSetting('billing_email', 'billing@absenta.id')) || 'billing@absenta.id',
          customerPhone: body.customerPhone ? formatWA(body.customerPhone) : ((await getSetting('contact_phone', '087779937341')) || '087779937341'),
          sku: plan?.id || product.id.toUpperCase(),
          itemName: resolvedPlanTitle,
          expirySeconds: Math.max(TRIPAY_EXPIRY_SECONDS, expiryHours * 3600),
          signature
        });
        const tx = await createTripayTransaction(tripayPayload, tripayCfg.apiUrl, tripayCfg.apiKey);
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

      const created = await prisma.$transaction(async (tx) => {
        let targetLicenseId = body.licenseId ? String(body.licenseId).trim() : '';
        let linkedLicense: any = null;
        if (targetLicenseId) {
          linkedLicense = await tx.license.findUnique({ where: { id: targetLicenseId } });
          if (!linkedLicense) targetLicenseId = '';
        }

        let resolvedSchoolName = schoolName;
        if (linkedLicense?.requestedSlug && !resolvedSchoolName.includes('|')) {
          resolvedSchoolName = `${resolvedSchoolName} | ${linkedLicense.requestedSlug}`;
        }

        if (!targetLicenseId) {
          const randKey = crypto.randomBytes(4).toString('hex').toUpperCase();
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
              operatorPhone: body.customerPhone ? formatWA(body.customerPhone) : null,
              entitlementStatus: 'ACTIVE',
            }
          });
          targetLicenseId = linkedLicense.id;
        } else if (markAsPaid && linkedLicense && linkedLicense.status !== 'active') {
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
            ...(isCustomProduct && normalizedCustomItems.length > 0
              ? {
                  itemsJson: {
                    customMode: true,
                    items: normalizedCustomItems,
                  },
                }
              : {}),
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
        const dbMainDomain = await getSetting('main_domain', 'absenta.id');
        const schoolDomain = `https://${created.linkedLicense.requestedSlug}.${dbMainDomain}`;
        const callbackUrl = `${schoolDomain}/api/billing/subscriptions/license/callback`;
        httpPost(callbackUrl, {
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
          product_id: normalizeProductId(inv.productId),
          plan_title: inv.planTitle,
          amount: inv.amount,
          status: inv.status,
          payment_method: inv.paymentMethod,
          expired_time: inv.expiredTime,
          paid_at: inv.paidAt ? inv.paidAt.toISOString() : null,
          created_at: inv.createdAt,
        }
      });
    } catch (err: any) {
      return reply.status(500).send({
        success: false,
        message: 'Gagal menerbitkan invoice manual: ' + (err?.message || 'Internal error')
      });
    }
  });

  // GET /api/admin/subscriptions (Get all subscriptions)
  fastify.get('/api/admin/subscriptions', async (request: FastifyRequest, reply: FastifyReply) => {
    await verifyAdmin(request, reply);
    if (reply.sent) return;

    try {
      const [list, plans, products, paidInvoices] = await Promise.all([
        prisma.subscription.findMany({
          include: {
            license: true
          },
          orderBy: { id: 'desc' }
        }),
        prisma.plan.findMany(),
        prisma.product.findMany(),
        prisma.invoice.findMany({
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

        const cleanProductId = normalizeProductId(s.productId);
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
          product_id: normalizeProductId(s.productId),
          productId: normalizeProductId(s.productId),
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
    } catch (err: any) {
      return reply.status(500).send({ success: false, message: 'Gagal mengambil daftar langganan.' });
    }
  });

  // GET /api/admin/privateer/topups (Get Privateer topups history)
  fastify.get('/api/admin/privateer/topups', async (request: FastifyRequest, reply: FastifyReply) => {
    await verifyAdmin(request, reply);
    if (reply.sent) return;

    try {
      const [credits, transactions] = await Promise.all([
        prisma.userCredit.findMany({
          orderBy: { balance: 'desc' }
        }),
        prisma.topUpTransaction.findMany({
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
    } catch (err: any) {
      return reply.status(500).send({ success: false, message: 'Gagal mengambil riwayat top-up Privateer: ' + err.message });
    }
  });

  // POST /api/admin/privateer/manual-topup (Process Manual Top-up for Privateer)
  fastify.post('/api/admin/privateer/manual-topup', async (request: FastifyRequest, reply: FastifyReply) => {
    await verifyAdmin(request, reply);
    if (reply.sent) return;

    const { phone, studentName, sessions, price } = request.body as {
      phone: string;
      studentName: string;
      sessions: number;
      price: number;
    };

    if (!phone || !studentName || !sessions) {
      return reply.status(400).send({ success: false, message: 'Parameter phone, studentName, dan sessions wajib diisi.' });
    }

    try {
      const cleanPhone = formatWA(phone);
      const invoiceNumber = `INV-PVT-MAN-${Math.floor(1000 + Math.random() * 9000)}-${new Date().getFullYear()}`;

      const userCredit = await prisma.userCredit.upsert({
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

      await prisma.topUpTransaction.create({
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
      
      await waGateway.sendMessage(cleanPhone, message, 'TOPUP_MANUAL', 'privateer');

      return reply.send({
        success: true,
        message: 'Top-up manual berhasil diproses dan saldo telah ditambahkan.',
        data: userCredit
      });
    } catch (err: any) {
      return reply.status(500).send({ success: false, message: 'Gagal memproses top-up manual: ' + err.message });
    }
  });

  // POST /api/admin/subscriptions/migrate (Migrate all school subscriptions to another server)
  fastify.post('/api/admin/subscriptions/migrate', async (request: FastifyRequest, reply: FastifyReply) => {
    await verifyAdmin(request, reply);
    if (reply.sent) return;

    const { schoolName, targetLicenseId } = request.body as { schoolName: string; targetLicenseId: string };

    if (!schoolName || !targetLicenseId) {
      return reply.status(400).send({ success: false, message: 'Parameter schoolName dan targetLicenseId wajib diisi.' });
    }

    try {
      const targetLic = await prisma.license.findUnique({
        where: { id: targetLicenseId }
      });
      if (!targetLic) {
        return reply.status(404).send({ success: false, message: 'Server target tidak ditemukan.' });
      }

      const updateRes = await prisma.subscription.updateMany({
        where: { schoolName: { startsWith: schoolName } },
        data: { licenseId: targetLicenseId }
      });

      if (targetLic.productId !== 'privateer') {
        await triggerCaddySync();
      }

      return reply.send({
        success: true,
        message: `Berhasil memindahkan ${updateRes.count} langganan sekolah ke server ${targetLic.schoolName}.`,
      });
    } catch (err: any) {
      return reply.status(500).send({ success: false, message: 'Gagal memindahkan server: ' + err.message });
    }
  });

  // POST /api/admin/invoices/pay/:id (Manually mark invoice as paid)
  fastify.post('/api/admin/invoices/pay/:id', async (request: FastifyRequest, reply: FastifyReply) => {
    await verifyAdmin(request, reply);
    if (reply.sent) return;

    const { id } = request.params as { id: string };

    try {
      const invoice = await prisma.invoice.findUnique({
        where: { id: id }
      });

      if (!invoice) {
        return reply.status(404).send({ success: false, message: 'Invoice tidak ditemukan.' });
      }

      // Idempotency: klaim invoice secara ATOMIK. Hanya pemroses pertama yang berhasil
      // mengubah status dari non-paid → paid yang boleh melanjutkan aktivasi. Mencegah
      // aktivasi/perpanjangan ganda bila endpoint dipanggil berulang atau bersamaan.
      const claim = await prisma.invoice.updateMany({
        where: { id: id, status: { not: 'paid' } },
        data: { status: 'paid', paidAt: new Date() }
      });

      if (claim.count === 0) {
        return reply.send({ success: true, message: 'Invoice sudah lunas.' });
      }

      const updatedInvoice = await prisma.invoice.findUnique({
        where: { id: id }
      });

      if (normalizeProductId(invoice.productId) === 'privateer') {
        await processPrivateerTopUp(updatedInvoice);
        return reply.send({ success: true, message: 'Transaksi Privateer dikonfirmasi & sesi berhasil ditambahkan!' });
      }

      const existingLic = await prisma.license.findUnique({
        where: { id: invoice.licenseId }
      });

      const planId = (invoice.planId || '').toLowerCase();
      let days = 30;
      if (planId.includes('tahun') || planId.includes('annual') || planId.includes('yearly')) days = 365;
      else if (planId.includes('sem') || planId.includes('semester')) days = 180;
      else if (planId.includes('lifetime')) days = 3650;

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

      const lic = await prisma.license.update({
        where: { id: targetLic?.id || invoice.licenseId },
        data: { status: 'active', isActive: 1, expiresAt: expiresStr }
      });

      // Simpan Subscription cycle baru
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

      if (lic.requestedSlug) {
        const dbMainDomain = await getSetting('main_domain', 'absenta.id');
        const schoolDomain = `https://${lic.requestedSlug}.${dbMainDomain}`;
        const callbackUrl = `${schoolDomain}/api/billing/subscriptions/license/callback`;
        httpPost(callbackUrl, { license_key: lic.licenseKey, tenant_id: lic.requestedSlug }, {}, 6000)
          .then(res => console.log('[Manual Approval Callback Push Success]', res.status))
          .catch(err => console.log('[Manual Approval Callback Push Offline/NAT]', err.message));
      }

      // Kirim Notifikasi WA Lunas ke Operator Pembeli
      if (lic.operatorPhone) {
        const isBundled = (lic.includeVpn === 1) || planId.includes('paket_lengkap') || (invoice.planTitle || '').toLowerCase().includes('paket lengkap');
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
          isBundledVpn: isBundled
        }).catch(e => console.error('[Manual Approval WA Notify Error]', e.message));
      }

      if (invoice.productId !== 'privateer' && lic.productId !== 'privateer') {
        await triggerCaddySync();
      }

      return reply.send({ success: true, message: 'Invoice berhasil dikonfirmasi lunas secara manual!' });
    } catch (err: any) {
      console.error('[Manual Approval Error]', err.message);
      return reply.status(500).send({ success: false, message: 'Gagal mengonfirmasi invoice: ' + err.message });
    }
  });

  // POST /api/admin/subscriptions/bulk-delete (Bulk delete subscriptions)
  fastify.post('/api/admin/subscriptions/bulk-delete', async (request: FastifyRequest, reply: FastifyReply) => {
    await verifyAdmin(request, reply);
    if (reply.sent) return;

    const { ids } = request.body as { ids: string[] };
    if (!ids || !Array.isArray(ids) || ids.length === 0) {
      return reply.status(400).send({ success: false, message: 'ID langganan tidak valid.' });
    }

    try {
      await prisma.subscription.deleteMany({
        where: { id: { in: ids } }
      });
      return reply.send({ success: true, message: `${ids.length} langganan berhasil dihapus.` });
    } catch (err: any) {
      return reply.status(500).send({ success: false, message: 'Gagal menghapus langganan: ' + err.message });
    }
  });

  // DELETE /api/admin/invoices/:id (Delete an invoice)
  fastify.delete('/api/admin/invoices/:id', async (request: FastifyRequest, reply: FastifyReply) => {
    await verifyAdmin(request, reply);
    if (reply.sent) return;

    const { id } = request.params as { id: string };
    try {
      const existing = await prisma.invoice.findUnique({
        where: { id },
        include: { license: true }
      });
      if (!existing) {
        return reply.status(404).send({ success: false, message: 'Invoice tidak ditemukan.' });
      }
      await prisma.invoice.delete({ where: { id } });

      // Auto-cleanup orphan never-activated PENDING license if no other invoices remain
      let cleanedOrphanLicense: string | null = null;
      if (
        existing.license &&
        existing.license.status === 'pending' &&
        existing.license.isActive === 0
      ) {
        const remainingInvoices = await prisma.invoice.count({
          where: { licenseId: existing.license.id }
        });
        if (remainingInvoices === 0) {
          await prisma.license.delete({ where: { id: existing.license.id } }).catch(() => {});
          cleanedOrphanLicense = existing.license.licenseKey;
        }
      }

      return reply.send({
        success: true,
        message: cleanedOrphanLicense
          ? `Invoice ${existing.invoiceNumber} & layanan PENDING yatim (${cleanedOrphanLicense}) berhasil dihapus.`
          : `Invoice ${existing.invoiceNumber} berhasil dihapus.`
      });
    } catch (err: any) {
      return reply.status(500).send({ success: false, message: 'Gagal menghapus invoice: ' + (err?.message || 'Internal error') });
    }
  });
};
