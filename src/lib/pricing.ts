import type { CouponConfig } from '../types/index.ts';

export interface MarginCalculationResult {
  supplierPriceInr: number;
  sellingPriceInr: number;
  grossMarginInr: number;
  marginPercentage: number;
  markupPercentage: number;
}

export interface CouponEvaluationResult {
  valid: boolean;
  discountInr: number;
  finalAmountInr: number;
  reason?: string;
}

/**
 * Rounds currency to 2 decimal places using integer paise arithmetic.
 */
export function roundInr(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value * 100) / 100;
}

/**
 * Converts INR amount to integer paise for Razorpay orders (1 INR = 100 paise).
 */
export function inrToPaise(amountInr: number): number {
  if (!Number.isFinite(amountInr) || amountInr < 0) {
    throw new Error('Invalid INR amount for paise conversion');
  }
  return Math.round(amountInr * 100);
}

/**
 * Calculates selling price from supplier base price using either fixed INR markup or percentage markup.
 */
export function calculateSellingPriceFromMarkup(
  supplierPriceInr: number,
  markupType: 'FIXED_INR' | 'PERCENTAGE',
  markupValue: number
): number {
  if (supplierPriceInr < 0) {
    throw new Error('Supplier price cannot be negative');
  }
  if (markupValue < 0) {
    throw new Error('Markup value cannot be negative');
  }
  if (markupType === 'FIXED_INR') {
    return roundInr(supplierPriceInr + markupValue);
  }
  return roundInr(supplierPriceInr * (1 + markupValue / 100));
}

/**
 * Computes gross margin in INR and margin/markup percentages.
 * Example: Supplier price = ₹80, Selling price = ₹100 -> Gross margin = ₹20 (20% margin, 25% markup).
 */
export function calculateProfitMetrics(
  supplierPriceInr: number,
  sellingPriceInr: number
): MarginCalculationResult {
  const cleanSupplier = roundInr(supplierPriceInr);
  const cleanSelling = roundInr(sellingPriceInr);
  const grossMarginInr = roundInr(cleanSelling - cleanSupplier);
  const marginPercentage =
    cleanSelling > 0 ? roundInr((grossMarginInr / cleanSelling) * 100) : 0;
  const markupPercentage =
    cleanSupplier > 0 ? roundInr((grossMarginInr / cleanSupplier) * 100) : 0;

  return {
    supplierPriceInr: cleanSupplier,
    sellingPriceInr: cleanSelling,
    grossMarginInr,
    marginPercentage,
    markupPercentage,
  };
}

/**
 * Evaluates a coupon code against an order subtotal in INR.
 */
export function evaluateCouponDiscount(
  subtotalInr: number,
  coupon: CouponConfig | null | undefined
): CouponEvaluationResult {
  const cleanSubtotal = roundInr(subtotalInr);
  if (cleanSubtotal <= 0) {
    return {
      valid: false,
      discountInr: 0,
      finalAmountInr: 0,
      reason: 'Order subtotal must be greater than ₹0.',
    };
  }

  if (!coupon) {
    return {
      valid: false,
      discountInr: 0,
      finalAmountInr: cleanSubtotal,
      reason: 'Invalid coupon code.',
    };
  }

  if (!coupon.active) {
    return {
      valid: false,
      discountInr: 0,
      finalAmountInr: cleanSubtotal,
      reason: `Coupon ${coupon.code} is currently inactive.`,
    };
  }

  if (cleanSubtotal < coupon.minOrderInr) {
    return {
      valid: false,
      discountInr: 0,
      finalAmountInr: cleanSubtotal,
      reason: `Minimum order of ₹${coupon.minOrderInr} required for ${coupon.code}.`,
    };
  }

  let rawDiscount = 0;
  if (coupon.discountType === 'PERCENTAGE') {
    rawDiscount = (cleanSubtotal * coupon.discountValue) / 100;
  } else {
    rawDiscount = coupon.discountValue;
  }

  const cappedDiscount = Math.min(rawDiscount, coupon.maxDiscountInr, cleanSubtotal - 1);
  const discountInr = Math.max(0, roundInr(cappedDiscount));
  const finalAmountInr = roundInr(cleanSubtotal - discountInr);

  return {
    valid: true,
    discountInr,
    finalAmountInr,
  };
}

export function formatInr(amountInr: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: amountInr % 1 === 0 ? 0 : 2,
  }).format(amountInr);
}
