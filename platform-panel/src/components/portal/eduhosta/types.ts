export interface EduHostaBranding {
  brandName: string;
  legalName: string;
  tagline: string;
  email: string;
  website: string;
  primaryColor: string;
  accentColor: string;
  paymentGatewayNote?: string | null;
  npwp?: string | null;
  taxStatusNote?: string | null;
  suketUrl?: string | null;
  isPkp?: boolean | null;
  ppnRate?: number | null;
}

export interface EduHostaPlan {
  id: string;
  name: string;
  priceMonthly: number;
  priceYearly: number;
  priceOnetime: number;
  billingPeriod: string;
  deviceLimit: number;
  features: string[];
}

export interface BrandPortalData {
  product: {
    id: string;
    name: string;
    prefix: string;
  };
  branding: EduHostaBranding;
  googleClientId?: string | null;
  plans: EduHostaPlan[];
}

export interface WebHostService {
  id: string;
  licenseKey: string;
  schoolName: string;
  domain: string | null;
  planName: string;
  status: string;
  isActive: boolean;
  expiresAt: string;
  sslActive: boolean;
  lastHeartbeatAt: string | null;
}

export interface WebHostInvoice {
  invoiceNumber: string;
  licenseKey: string;
  schoolName: string;
  planTitle: string;
  amount: number;
  status: string;
  paymentMethod: string;
  createdAt: string;
  paidAt: string | null;
  pdfUrl: string;
  verifyUrl: string;
}

export interface PortalUser {
  id: string;
  email: string;
  name: string;
  schoolName?: string;
  school_name?: string;
  npsn?: string | null;
  phone?: string | null;
}

export const DEFAULT_EDUHOSTA_BRANDING: EduHostaBranding = {
  brandName: 'EDUHOSTA',
  legalName: 'EduHosta Cloud Services',
  tagline: 'Managed School Web Hosting & Cloud Portal',
  email: 'billing@eduhosta.id',
  website: 'https://eduhosta.id',
  primaryColor: '#059669',
  accentColor: '#10b981',
  paymentGatewayNote: 'Pembayaran resmi diproses melalui Payment Gateway TriPay (PT Trijaya Digital Grup).',
};

export function formatRupiah(amount: number): string {
  return `Rp ${Number(amount || 0).toLocaleString('id-ID')}`;
}
