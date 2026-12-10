import crypto from 'node:crypto';
import { inrToPaise } from '../../lib/pricing.ts';

export interface RazorpayOrderCreateResult {
  configured: boolean;
  isSandboxMode: boolean;
  razorpayOrderId: string;
  keyId: string;
  amountPaise: number;
  currency: 'INR';
  receipt: string;
}

export interface RazorpaySignatureVerificationInput {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
  secretOverride?: string;
}

// Ephemeral in-memory secret used ONLY for explicitly labeled sandbox test signature verification when RAZORPAY_KEY_SECRET is unset
const EPHEMERAL_SANDBOX_SECRET = crypto.randomBytes(32).toString('hex');

// Idempotency store for verified payment IDs to prevent duplicate payment processing
const verifiedPaymentIds = new Set<string>();

export function isRazorpayLiveConfigured(): boolean {
  const keyId = (process.env.RAZORPAY_KEY_ID || '').trim();
  const keySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
  return Boolean(keyId && keySecret);
}

/**
 * Generates an HMAC-SHA256 signature for `razorpay_order_id|razorpay_payment_id`.
 */
export function computeRazorpayPaymentSignature(
  razorpayOrderId: string,
  razorpayPaymentId: string,
  secret: string
): string {
  return crypto
    .createHmac('sha256', secret)
    .update(`${razorpayOrderId}|${razorpayPaymentId}`)
    .digest('hex');
}

/**
 * Cryptographically verifies a Razorpay payment signature using constant-time comparison.
 */
export function verifyRazorpayPaymentSignature(
  input: RazorpaySignatureVerificationInput
): { verified: boolean; duplicatePayment: boolean; reason?: string } {
  if (!input.razorpayOrderId || !input.razorpayPaymentId || !input.razorpaySignature) {
    return {
      verified: false,
      duplicatePayment: false,
      reason: 'Missing razorpay_order_id, razorpay_payment_id, or razorpay_signature.',
    };
  }

  if (verifiedPaymentIds.has(input.razorpayPaymentId)) {
    return {
      verified: false,
      duplicatePayment: true,
      reason: `Duplicate payment confirmation rejected for payment ID ${input.razorpayPaymentId}.`,
    };
  }

  const activeSecret =
    input.secretOverride ||
    (process.env.RAZORPAY_KEY_SECRET || '').trim() ||
    EPHEMERAL_SANDBOX_SECRET;

  const expectedSignature = computeRazorpayPaymentSignature(
    input.razorpayOrderId,
    input.razorpayPaymentId,
    activeSecret
  );

  const expectedBuf = Buffer.from(expectedSignature, 'utf8');
  const providedBuf = Buffer.from(input.razorpaySignature, 'utf8');

  if (
    expectedBuf.length !== providedBuf.length ||
    !crypto.timingSafeEqual(expectedBuf, providedBuf)
  ) {
    return {
      verified: false,
      duplicatePayment: false,
      reason: 'Cryptographic HMAC-SHA256 payment signature mismatch.',
    };
  }

  verifiedPaymentIds.add(input.razorpayPaymentId);
  return {
    verified: true,
    duplicatePayment: false,
  };
}

/**
 * Cryptographically verifies a Razorpay Webhook payload signature (`X-Razorpay-Signature`).
 */
export function verifyRazorpayWebhookSignature(
  rawBody: string,
  signatureHeader: string,
  webhookSecretOverride?: string
): boolean {
  const secret =
    webhookSecretOverride || (process.env.RAZORPAY_WEBHOOK_SECRET || '').trim();
  if (!secret || !rawBody || !signatureHeader) {
    return false;
  }

  const expected = crypto
    .createHmac('sha256', secret)
    .update(rawBody)
    .digest('hex');

  const expectedBuf = Buffer.from(expected, 'utf8');
  const providedBuf = Buffer.from(signatureHeader, 'utf8');

  if (expectedBuf.length !== providedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(expectedBuf, providedBuf);
}

/**
 * Creates a Razorpay order in INR paise.
 * If live RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET are present, calls `https://api.razorpay.com/v1/orders`.
 * Otherwise creates an explicitly marked Sandbox Verification order so the cryptographic signature pipeline can be tested without misrepresenting it as a live payment.
 */
export async function createRazorpayOrder(params: {
  orderId: string;
  amountInr: number;
}): Promise<RazorpayOrderCreateResult> {
  const amountPaise = inrToPaise(params.amountInr);
  const keyId = (process.env.RAZORPAY_KEY_ID || '').trim();
  const keySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();

  if (keyId && keySecret) {
    const basicAuth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
    const response = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basicAuth}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: amountPaise,
        currency: 'INR',
        receipt: params.orderId,
        payment_capture: 1,
      }),
    });

    if (!response.ok) {
      throw new Error(`Razorpay order creation failed with HTTP ${response.status}`);
    }

    const data = (await response.json()) as { id: string };
    return {
      configured: true,
      isSandboxMode: false,
      razorpayOrderId: data.id,
      keyId,
      amountPaise,
      currency: 'INR',
      receipt: params.orderId,
    };
  }

  // Sandbox verification order (clearly marked isSandboxMode: true)
  const sandboxOrderId = `order_sandbox_${params.orderId.replace(/[^a-zA-Z0-9]/g, '')}`;
  return {
    configured: false,
    isSandboxMode: true,
    razorpayOrderId: sandboxOrderId,
    keyId: 'rzp_test_sandbox_unconfigured',
    amountPaise,
    currency: 'INR',
    receipt: params.orderId,
  };
}

/**
 * Generates a signed test payload strictly for sandbox verification mode when live Razorpay credentials are not set.
 */
export function generateSandboxSignedPaymentPayload(razorpayOrderId: string): {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
} {
  const razorpayPaymentId = `pay_sandbox_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const razorpaySignature = computeRazorpayPaymentSignature(
    razorpayOrderId,
    razorpayPaymentId,
    EPHEMERAL_SANDBOX_SECRET
  );
  return {
    razorpayOrderId,
    razorpayPaymentId,
    razorpaySignature,
  };
}

export function clearVerifiedPaymentsForTests(): void {
  verifiedPaymentIds.clear();
}
