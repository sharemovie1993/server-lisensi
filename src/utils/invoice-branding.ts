import crypto from 'crypto';

export function computeInvoiceTteSignature(
  inv: { invoiceNumber: string; id: string; amount: number; status: string },
  licKey: string
): string {
  const secret = process.env.JWT_SECRET || process.env.LICENSE_SIGNING_SECRET || 'absenta-tte-hmac-secret-2026';
  const payload = `${inv.invoiceNumber}|${inv.id}|${inv.amount}|${inv.status}|${licKey}`;
  return crypto.createHmac('sha256', secret).update(payload).digest('hex').slice(0, 16).toUpperCase();
}

export interface InvoiceBrandingConfig {
  brandName?: string;
  legalName?: string;
  tagline?: string;
  email?: string;
  website?: string;
  primaryColor?: string;
  accentColor?: string;
  logoUrl?: string;
  signerName?: string;
  signerRole?: string;
  paymentGatewayNote?: string;
  footerNote?: string;
  defaultProductDesc?: string;
  npwp?: string;
  taxStatusNote?: string;
  suketUrl?: string;
  isPkp?: boolean | null;
  ppnRate?: number | null;
}

export interface ResolvedInvoiceBranding {
  isCustomBrand: boolean;
  brandName: string;
  legalName: string;
  tagline: string;
  email: string;
  website: string;
  primaryColor: string;
  accentColor: string;
  logoUrl: string | null;
  signerName: string;
  signerRole: string;
  paymentGatewayNote: string | null;
  footerNote: string | null;
  defaultProductDesc: string | null;
  npwp: string | null;
  taxStatusNote: string | null;
  suketUrl: string | null;
  isPkp: boolean | null;
  ppnRate: number | null;
}

export const DEFAULT_INVOICE_BRANDING: ResolvedInvoiceBranding = {
  isCustomBrand: false,
  brandName: 'BARAYA TEKNOLOGI',
  legalName: 'PT Baraya Teknologi Indonesia',
  tagline: 'PT Baraya Teknologi Indonesia',
  email: 'barayatekindo@gmail.com',
  website: 'https://absenta.id',
  primaryColor: '#1e40af',
  accentColor: '#0ea5e9',
  logoUrl: null,
  signerName: 'Finance Department',
  signerRole: 'PT Baraya Teknologi Indonesia',
  paymentGatewayNote: null,
  footerNote: null,
  defaultProductDesc: null,
  npwp: null,
  taxStatusNote: null,
  suketUrl: null,
  isPkp: null,
  ppnRate: null,
};

export const EDUHOSTA_BRANDING_PRESET: InvoiceBrandingConfig = {
  brandName: 'EDUHOSTA',
  legalName: 'EduHosta Cloud Services',
  tagline: 'Managed School Web Hosting & Cloud Portal',
  email: 'billing@eduhosta.id',
  website: 'https://eduhosta.id',
  primaryColor: '#0f766e',
  accentColor: '#14b8a6',
  signerName: 'Billing & Finance Department',
  signerRole: 'EduHosta Cloud Services',
  paymentGatewayNote: 'Pembayaran resmi diproses melalui Payment Gateway TriPay (PT Trijaya Digital Grup).',
  defaultProductDesc:
    'Layanan Managed Cloud Web Hosting untuk website resmi sekolah, termasuk sertifikat SSL/HTTPS, backup otomatis, optimasi performa, integrasi portal, dan pemeliharaan server.',
};

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

function cleanText(val: unknown, maxLen = 240): string | undefined {
  if (typeof val !== 'string') return undefined;
  const trimmed = val.trim();
  if (!trimmed) return undefined;
  return trimmed.slice(0, maxLen);
}

function cleanColor(val: unknown): string | undefined {
  if (typeof val !== 'string') return undefined;
  const trimmed = val.trim();
  return HEX_COLOR_RE.test(trimmed) ? trimmed : undefined;
}

export function parseBrandingJson(raw: unknown): InvoiceBrandingConfig | null {
  if (!raw) return null;
  let obj: any = raw;
  if (typeof raw === 'string') {
    try {
      obj = JSON.parse(raw);
    } catch {
      return null;
    }
  }
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return null;
  return sanitizeBrandingPayload(obj);
}

export function sanitizeBrandingPayload(raw: unknown): InvoiceBrandingConfig | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const src = raw as Record<string, unknown>;
  const cleaned: InvoiceBrandingConfig = {
    brandName: cleanText(src.brandName, 80),
    legalName: cleanText(src.legalName, 120),
    tagline: cleanText(src.tagline, 160),
    email: cleanText(src.email, 120),
    website: cleanText(src.website, 160),
    primaryColor: cleanColor(src.primaryColor),
    accentColor: cleanColor(src.accentColor),
    logoUrl: cleanText(src.logoUrl, 300),
    signerName: cleanText(src.signerName, 100),
    signerRole: cleanText(src.signerRole, 120),
    paymentGatewayNote: cleanText(src.paymentGatewayNote, 240),
    footerNote: cleanText(src.footerNote, 240),
    defaultProductDesc: cleanText(src.defaultProductDesc, 400),
    npwp: cleanText(src.npwp, 60),
    taxStatusNote: cleanText(src.taxStatusNote, 240),
    suketUrl: cleanText(src.suketUrl, 300),
    isPkp: typeof src.isPkp === 'boolean' ? src.isPkp : undefined,
    ppnRate:
      typeof src.ppnRate === 'number' && Number.isFinite(src.ppnRate) && src.ppnRate >= 0 && src.ppnRate <= 30
        ? src.ppnRate
        : typeof src.ppnRate === 'string' && src.ppnRate.trim() !== '' && Number.isFinite(Number(src.ppnRate))
        ? Math.min(30, Math.max(0, Number(src.ppnRate)))
        : undefined,
  };

  // Strip undefined keys
  const result: InvoiceBrandingConfig = {};
  for (const [k, v] of Object.entries(cleaned)) {
    if (v !== undefined) {
      (result as any)[k] = v;
    }
  }
  return Object.keys(result).length > 0 ? result : null;
}

export function resolveInvoiceBranding(
  productBrandingRaw?: unknown,
  systemFallbacks?: {
    signerName?: string;
    signerRole?: string;
  }
): ResolvedInvoiceBranding {
  const custom = parseBrandingJson(productBrandingRaw);
  const fallbackSignerName = cleanText(systemFallbacks?.signerName, 100) || DEFAULT_INVOICE_BRANDING.signerName;
  const fallbackSignerRole = cleanText(systemFallbacks?.signerRole, 120) || DEFAULT_INVOICE_BRANDING.signerRole;

  if (!custom) {
    return {
      ...DEFAULT_INVOICE_BRANDING,
      signerName: fallbackSignerName,
      signerRole: fallbackSignerRole,
    };
  }

  const brandName = custom.brandName || DEFAULT_INVOICE_BRANDING.brandName;
  const legalName = custom.legalName || custom.brandName || DEFAULT_INVOICE_BRANDING.legalName;
  const isCustomBrand = Boolean(
    custom.brandName &&
      custom.brandName.toUpperCase() !== DEFAULT_INVOICE_BRANDING.brandName.toUpperCase()
  );

  return {
    isCustomBrand,
    brandName,
    legalName,
    tagline: custom.tagline || legalName,
    email: custom.email || DEFAULT_INVOICE_BRANDING.email,
    website: custom.website || DEFAULT_INVOICE_BRANDING.website,
    primaryColor: custom.primaryColor || DEFAULT_INVOICE_BRANDING.primaryColor,
    accentColor: custom.accentColor || custom.primaryColor || DEFAULT_INVOICE_BRANDING.accentColor,
    logoUrl: custom.logoUrl || null,
    signerName: custom.signerName || fallbackSignerName,
    signerRole: custom.signerRole || (isCustomBrand ? legalName : fallbackSignerRole),
    paymentGatewayNote: custom.paymentGatewayNote || null,
    footerNote: custom.footerNote || null,
    defaultProductDesc: custom.defaultProductDesc || null,
    npwp: custom.npwp || null,
    taxStatusNote: custom.taxStatusNote || null,
    suketUrl: custom.suketUrl || null,
    isPkp: typeof custom.isPkp === 'boolean' ? custom.isPkp : null,
    ppnRate: typeof custom.ppnRate === 'number' ? custom.ppnRate : null,
  };
}

/**
 * SSOT formatter for EduHosta / Web Hosting invoice item title.
 * Produces clean format: "Paket Web Terintegrasi 1 Tahun - smkn1plered.sch.id"
 */
export function formatEduHostaItemTitle(
  productName?: string | null,
  planTitle?: string | null,
  domain?: string | null
): string {
  const p = (productName || '').trim();
  let t = (planTitle || '').trim();
  const cleanDomain = (domain || '').trim().toLowerCase();

  // Normalize legacy verbose plan titles so existing invoices also render cleanly
  if (/^Web Sekolah Integrated Custom/i.test(t)) {
    t = /bulanan|1\s*bulan/i.test(t)
      ? 'Paket Web Terintegrasi 1 Bulan'
      : 'Paket Web Terintegrasi 1 Tahun';
  } else {
    t = t
      .replace(/\s*-\s*Tahunan\s*\(1 Tahun\)/i, ' 1 Tahun')
      .replace(/\s*-\s*Bulanan\s*\(1 Bulan\)/i, ' 1 Bulan')
      .replace(/(1 Tahun)\s*\(1 Tahun\)/i, '$1')
      .replace(/(1 Bulan)\s*\(1 Bulan\)/i, '$1')
      .trim();
  }

  let base = t || p || 'Paket Web Terintegrasi 1 Tahun';
  if (cleanDomain && !base.toLowerCase().includes(cleanDomain)) {
    base = `${base} - ${cleanDomain}`;
  }
  return base;
}

export function cleanDurationLabel(dur?: string | null): string {
  const d = (dur || '').trim();
  if (d === '365 Hari' || d === '366 Hari') return '1 Tahun';
  if (d === '30 Hari') return '1 Bulan';
  return d || '1 Tahun';
}

/**
 * SSOT Effective Tax Resolver (Product Branding overrides Global System Setting).
 */
export function resolveEffectiveTaxConfig(
  branding: ResolvedInvoiceBranding,
  globalIsPkp: boolean,
  globalPpnRate = 11
): { isPkp: boolean; ppnRate: number } {
  const isPkp = branding.isPkp !== null ? branding.isPkp : globalIsPkp;
  const ppnRate = branding.ppnRate !== null ? branding.ppnRate : (Number(globalPpnRate) || 11);
  return { isPkp, ppnRate };
}

/**
 * SSOT Exclusive Tax Breakdown (DPP + PPN = Amount Before Gateway Fee).
 * Used identically across Private Checkout, Public Bendahara VA Refresh, and PDF/HTML Invoices.
 */
export function computeExclusiveTaxBreakdown(
  subtotal: number,
  isPkp: boolean,
  ppnRate = 11
): { subtotal: number; ppnAmount: number; amountBeforeGateway: number } {
  const cleanSubtotal = Math.max(0, Math.round(Number(subtotal) || 0));
  const ppnAmount = isPkp && ppnRate > 0 ? Math.round((cleanSubtotal * ppnRate) / 100) : 0;
  return {
    subtotal: cleanSubtotal,
    ppnAmount,
    amountBeforeGateway: cleanSubtotal + ppnAmount,
  };
}
