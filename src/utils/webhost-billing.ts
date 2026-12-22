import crypto from 'crypto';
import { prisma, getSystemSetting } from '../routes/license/helpers';
import { computeInvoiceTteSignature, formatEduHostaItemTitle, resolveInvoiceBranding } from './invoice-branding';
import { getTripayConfigByProductId } from '../services/tripay-resolver';

export interface CreateWebhostPaymentParams {
  license: {
    id: string;
    licenseKey: string;
    schoolName: string;
    customDomain?: string | null;
    operatorPhone?: string | null;
  };
  member: {
    email?: string | null;
    phone?: string | null;
    schoolName?: string | null;
  };
  plan: {
    id: string;
    name: string;
    priceMonthly: number;
    priceYearly: number;
    priceOnetime: number;
  };
  period: 'yearly' | 'monthly';
  paymentMethod: string;
}

export function generateWebhostLicenseKey(prefix = 'WEBS'): string {
  const seg = () => crypto.randomBytes(2).toString('hex').toUpperCase();
  return `${prefix.toUpperCase()}-${seg()}-${seg()}-${seg()}`;
}

export async function createWebhostInvoiceAndPayment(params: CreateWebhostPaymentParams) {
  const { license, member, plan, period, paymentMethod } = params;

  const basePrice =
    period === 'monthly'
      ? plan.priceMonthly || plan.priceYearly || plan.priceOnetime
      : plan.priceYearly || plan.priceMonthly * 12 || plan.priceOnetime;

  if (!basePrice || basePrice <= 0) {
    throw new Error('Harga paket belum dikonfigurasi.');
  }

  const invoiceNumber = `INV-EDH-${Date.now().toString().slice(-8)}-${Math.floor(100 + Math.random() * 900)}`;
  const periodLabel = period === 'monthly' ? '1 Bulan' : '1 Tahun';
  const rawPlanTitle = /(1\s*Tahun|1\s*Bulan|Tahunan|Bulanan)/i.test(plan.name)
    ? plan.name
    : `${plan.name} ${periodLabel}`;
  const planTitle = formatEduHostaItemTitle(plan.name, rawPlanTitle, license.customDomain);
  const expiredUnix = Math.floor(Date.now() / 1000) + 24 * 3600;
  const cleanSchoolName = (license.schoolName || member.schoolName || 'Instansi Sekolah').split('|')[0].trim();

  const webProduct = await prisma.product.findUnique({ where: { id: 'web-sekolah' } });
  const branding = resolveInvoiceBranding((webProduct as any)?.brandingJson);
  const isPkp = branding.isPkp === true;
  const ppnRate = typeof branding.ppnRate === 'number' ? branding.ppnRate : 11;
  const subtotalAmount = Math.round(basePrice);
  const ppnAmount = isPkp ? Math.round((subtotalAmount * ppnRate) / 100) : 0;
  const amountBeforeGateway = subtotalAmount + ppnAmount;

  let paymentInstructions: any = null;
  let finalAmount = amountBeforeGateway;

  if (paymentMethod.toLowerCase() === 'manual') {
    const bankName = await getSystemSetting('manual_bank_name', 'BCA');
    const bankAcc = await getSystemSetting('bank_account_info', 'Hubungi billing@eduhosta.id untuk nomor rekening.');
    paymentInstructions = {
      type: 'manual',
      bank_name: bankName,
      account_info: bankAcc,
      base_price: Math.round(basePrice),
      admin_fee: 0,
      instructions: [
        {
          title: `Transfer Bank Manual (${bankName})`,
          steps: [
            `Lakukan transfer sejumlah Rp ${finalAmount.toLocaleString('id-ID')} ke rekening: ${bankAcc}`,
            `Cantumkan nomor invoice ${invoiceNumber} pada berita transfer.`,
            'Kirim bukti transfer ke billing@eduhosta.id atau WhatsApp admin untuk aktivasi cepat.'
          ]
        }
      ]
    };
  } else {
    const tripayConfig = await getTripayConfigByProductId('web-sekolah');
    if (!tripayConfig.apiKey || !tripayConfig.privateKey || !tripayConfig.merchantCode) {
      throw new Error('Gateway pembayaran TriPay belum dikonfigurasi pada server.');
    }

    const signature = crypto
      .createHmac('sha256', tripayConfig.privateKey)
      .update(tripayConfig.merchantCode + invoiceNumber + finalAmount)
      .digest('hex');

    const tripayPayload = {
      method: paymentMethod,
      merchant_ref: invoiceNumber,
      amount: finalAmount,
      customer_name: cleanSchoolName,
      customer_email: member.email || 'billing@eduhosta.id',
      customer_phone: member.phone || license.operatorPhone || '081234567890',
      order_items: [
        {
          sku: plan.id,
          name: planTitle,
          price: finalAmount,
          quantity: 1
        }
      ],
      return_url: 'https://eduhosta.id/portal',
      expired_time: expiredUnix,
      signature
    };

    const fetchNode = require('node-fetch');
    const tripayRes = await fetchNode(`${tripayConfig.apiUrl}/transaction/create`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${tripayConfig.apiKey}`
      },
      body: JSON.stringify(tripayPayload),
      timeout: 8000
    });
    const tripayJson = await tripayRes.json();

    if (!tripayJson?.success || !tripayJson?.data) {
      throw new Error(tripayJson?.message || 'Gagal membuat transaksi pembayaran di TriPay.');
    }

    const td = tripayJson.data;
    finalAmount = Number(td.amount || finalAmount);
    paymentInstructions = {
      type: 'tripay',
      reference: td.reference,
      payment_name: td.payment_name,
      pay_code: td.pay_code || null,
      qr_url: td.qr_url || null,
      checkout_url: td.checkout_url || null,
      base_price: subtotalAmount,
      ppn_amount: ppnAmount,
      admin_fee: Math.max(0, finalAmount - amountBeforeGateway),
      instructions: td.instructions || []
    };
  }

  const created = await prisma.invoice.create({
    data: {
      invoiceNumber,
      licenseId: license.id,
      schoolName: cleanSchoolName,
      productId: 'web-sekolah',
      planId: plan.id,
      planTitle,
      amount: finalAmount,
      subtotalAmount,
      totalAmount: finalAmount,
      status: 'unpaid',
      paymentMethod,
      paymentInstructions,
      expiredTime: String(expiredUnix)
    }
  });

  const sig = computeInvoiceTteSignature(created, license.licenseKey);
  return {
    invoiceNumber: created.invoiceNumber,
    planTitle: created.planTitle,
    amount: created.amount,
    status: created.status,
    paymentMethod: created.paymentMethod,
    expiredTime: created.expiredTime,
    paymentInstructions,
    pdfUrl: `/api/license/print-invoice/${encodeURIComponent(created.invoiceNumber)}`,
    verifyUrl: `/api/license/verify-invoice/${encodeURIComponent(created.invoiceNumber)}?sig=${sig}`
  };
}
