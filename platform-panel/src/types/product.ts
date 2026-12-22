export interface ProductBranding {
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

export interface Product {
  id: string;
  name: string;
  prefix: string;
  paymentMode?: 'PRODUCTION' | 'SANDBOX' | string;
  brandingJson?: ProductBranding | null;
  createdAt?: string;
}

export interface Plan {
  id: string;
  productId: string;
  name: string;
  priceMonthly: number;
  priceYearly: number;
  deviceLimit: number;
  featuresJson: string[] | string;
  billingPeriod: string;
  isActive: boolean;
  createdAt?: string;
  moduleId?: string | null;
  serviceCode?: string | null;
}
