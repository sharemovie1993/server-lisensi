import { formatRupiah, type EduHostaBranding } from './types';

export interface PaymentChannel {
  code: string;
  name: string;
  group: string;
  active?: boolean;
  icon_url?: string;
  fee_flat?: number;
  fee_percent?: number;
  fee_customer?: {
    flat?: number | string;
    percent?: number | string;
  } | null;
  fee_merchant?: {
    flat?: number | string;
    percent?: number | string;
  } | null;
  minimum_amount?: number;
  maximum_amount?: number;
}

export interface ChannelFeeResult {
  customerFee: number;
  merchantFee: number;
  isFreeForCustomer: boolean;
  badgeText: string;
}

export function calculateChannelFee(amount: number, channel?: PaymentChannel | null): ChannelFeeResult {
  if (!channel) {
    return { customerFee: 0, merchantFee: 0, isFreeForCustomer: true, badgeText: 'Gratis Admin' };
  }

  const custFlat = Number(channel.fee_customer?.flat ?? channel.fee_flat ?? 0) || 0;
  const custPct = Number(channel.fee_customer?.percent ?? channel.fee_percent ?? 0) || 0;
  const merchFlat = Number(channel.fee_merchant?.flat ?? 0) || 0;
  const merchPct = Number(channel.fee_merchant?.percent ?? 0) || 0;

  const customerFee = Math.round(custFlat + (amount * custPct) / 100);
  const merchantFee = Math.round(merchFlat + (amount * merchPct) / 100);
  const isFreeForCustomer = customerFee <= 0;

  let badgeText = 'Gratis Admin';
  if (!isFreeForCustomer) {
    badgeText = `+${formatRupiah(customerFee)}`;
  }

  return { customerFee, merchantFee, isFreeForCustomer, badgeText };
}

export interface CheckoutBreakdown {
  subtotal: number;
  isPkp: boolean;
  ppnRate: number;
  ppnAmount: number;
  amountBeforeGateway: number;
  customerFee: number;
  merchantFee: number;
  isFreeForCustomer: boolean;
  grandTotal: number;
}

export function calculateCheckoutBreakdown(
  subtotal: number,
  brand: EduHostaBranding,
  channel?: PaymentChannel | null
): CheckoutBreakdown {
  const cleanSubtotal = Math.max(0, Math.round(subtotal || 0));
  const isPkp = brand.isPkp === true;
  const ppnRate = typeof brand.ppnRate === 'number' ? brand.ppnRate : 11;
  const ppnAmount = isPkp ? Math.round((cleanSubtotal * ppnRate) / 100) : 0;
  const amountBeforeGateway = cleanSubtotal + ppnAmount;
  const fee = calculateChannelFee(amountBeforeGateway, channel);

  return {
    subtotal: cleanSubtotal,
    isPkp,
    ppnRate,
    ppnAmount,
    amountBeforeGateway,
    customerFee: fee.customerFee,
    merchantFee: fee.merchantFee,
    isFreeForCustomer: fee.isFreeForCustomer,
    grandTotal: amountBeforeGateway + fee.customerFee,
  };
}
