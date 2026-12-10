import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateProfitMetrics,
  calculateSellingPriceFromMarkup,
  evaluateCouponDiscount,
  inrToPaise,
} from './pricing.ts';
import {
  canTransitionOrderStatus,
  isTerminalOrderStatus,
  mapMooGoldDeliveryStatus,
} from './orderLifecycle.ts';
import { validatePlayerAccountInputs } from './validation.ts';
import { INITIAL_COUPONS, INITIAL_GAMES } from '../data/catalog.ts';
import {
  clearMooGoldIdempotencyLedgerForTests,
  generateMooGoldAuthHeaders,
  submitMooGoldOrder,
} from '../services/moogold/index.ts';
import {
  clearVerifiedPaymentsForTests,
  computeRazorpayPaymentSignature,
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
} from '../services/payments/razorpay.ts';

test('Pricing Engine: Supplier ₹80, Selling ₹100 yields ₹20 gross margin (20% margin, 25% markup)', () => {
  const metrics = calculateProfitMetrics(80, 100);
  assert.equal(metrics.supplierPriceInr, 80);
  assert.equal(metrics.sellingPriceInr, 100);
  assert.equal(metrics.grossMarginInr, 20);
  assert.equal(metrics.marginPercentage, 20);
  assert.equal(metrics.markupPercentage, 25);
});

test('Pricing Engine: Fixed and Percentage markups and paise conversion work accurately', () => {
  assert.equal(calculateSellingPriceFromMarkup(80, 'FIXED_INR', 20), 100);
  assert.equal(calculateSellingPriceFromMarkup(80, 'PERCENTAGE', 25), 100);
  assert.equal(inrToPaise(799.5), 79950);
});

test('Coupon Evaluation: Enforces minimum order and maximum discount caps in INR', () => {
  const nexus10 = INITIAL_COUPONS.find((c) => c.code === 'NEXUS10')!;
  const belowMin = evaluateCouponDiscount(150, nexus10);
  assert.equal(belowMin.valid, false);
  assert.equal(belowMin.discountInr, 0);

  const validOrder = evaluateCouponDiscount(799, nexus10);
  assert.equal(validOrder.valid, true);
  assert.equal(validOrder.discountInr, 79.9);
  assert.equal(validOrder.finalAmountInr, 719.1);

  const cappedOrder = evaluateCouponDiscount(3949, nexus10);
  assert.equal(cappedOrder.valid, true);
  assert.equal(cappedOrder.discountInr, 150); // capped at maxDiscountInr=150
  assert.equal(cappedOrder.finalAmountInr, 3799);
});

test('Order Lifecycle: Forbids shortcutting PENDING_PAYMENT -> COMPLETED and maps MooGold statuses accurately', () => {
  assert.equal(canTransitionOrderStatus('PENDING_PAYMENT', 'COMPLETED', false), false);
  assert.equal(canTransitionOrderStatus('PENDING_PAYMENT', 'COMPLETED', true), false);
  assert.equal(canTransitionOrderStatus('PENDING_PAYMENT', 'PAYMENT_VERIFIED', false), true);
  assert.equal(canTransitionOrderStatus('PAYMENT_VERIFIED', 'PROCESSING', false), true);
  assert.equal(canTransitionOrderStatus('PROCESSING', 'SUPPLIER_SUBMITTED', false), true);
  assert.equal(canTransitionOrderStatus('SUPPLIER_SUBMITTED', 'COMPLETED', false), true);
  assert.equal(isTerminalOrderStatus('COMPLETED'), true);

  // MooGold 'processing' must map to SUPPLIER_SUBMITTED, never COMPLETED
  assert.equal(mapMooGoldDeliveryStatus('processing'), 'SUPPLIER_SUBMITTED');
  assert.equal(mapMooGoldDeliveryStatus('completed'), 'COMPLETED');
  assert.equal(mapMooGoldDeliveryStatus('incorrect-details'), 'SUPPLIER_FAILED');
});

test('Game-Specific Player Account Validation: Enforces Valorant Riot ID + Tagline and MLBB UID + Zone ID', () => {
  const valorant = INITIAL_GAMES.find((g) => g.id === 'valorant')!;
  const missingTag = validatePlayerAccountInputs(valorant, 'TenZ', '', 'India (Mumbai / APAC)');
  assert.equal(missingTag.valid, false);
  assert.ok(missingTag.errors.zoneOrTag);

  const validValo = validatePlayerAccountInputs(valorant, 'TenZ', 'IND1', 'India (Mumbai / APAC)');
  assert.equal(validValo.valid, true);

  const mlbb = INITIAL_GAMES.find((g) => g.id === 'mlbb')!;
  const invalidMlbb = validatePlayerAccountInputs(mlbb, 'abc', '1234', 'Global / India');
  assert.equal(invalidMlbb.valid, false);
  const validMlbb = validatePlayerAccountInputs(mlbb, '123456789', '1234', 'Global / India');
  assert.equal(validMlbb.valid, true);
});

test('Razorpay Security: Verifies valid HMAC-SHA256 payment & webhook signatures and blocks duplicate payment IDs', () => {
  clearVerifiedPaymentsForTests();
  const testSecret = 'rzp_secret_unit_test_key_999';
  const orderId = 'order_test_101';
  const paymentId = 'pay_test_202';
  const validSig = computeRazorpayPaymentSignature(orderId, paymentId, testSecret);

  const badCheck = verifyRazorpayPaymentSignature({
    razorpayOrderId: orderId,
    razorpayPaymentId: paymentId,
    razorpaySignature: '0'.repeat(validSig.length),
    secretOverride: testSecret,
  });
  assert.equal(badCheck.verified, false);

  const goodCheck = verifyRazorpayPaymentSignature({
    razorpayOrderId: orderId,
    razorpayPaymentId: paymentId,
    razorpaySignature: validSig,
    secretOverride: testSecret,
  });
  assert.equal(goodCheck.verified, true);
  assert.equal(goodCheck.duplicatePayment, false);

  // Replay attempt with same paymentId must be blocked by idempotency guard
  const replayCheck = verifyRazorpayPaymentSignature({
    razorpayOrderId: orderId,
    razorpayPaymentId: paymentId,
    razorpaySignature: validSig,
    secretOverride: testSecret,
  });
  assert.equal(replayCheck.verified, false);
  assert.equal(replayCheck.duplicatePayment, true);

  // Webhook signature test
  const rawWebhook = JSON.stringify({ event: 'payment.captured', payload: { id: paymentId } });
  const webhookSig = computeRazorpayPaymentSignature('dummy', 'dummy', testSecret); // wrong format
  assert.equal(verifyRazorpayWebhookSignature(rawWebhook, webhookSig, testSecret), false);
});

test('MooGold Service: Generates official HMAC-SHA256 auth headers and never fakes live completion when unconfigured', async () => {
  clearMooGoldIdempotencyLedgerForTests();
  const headers = generateMooGoldAuthHeaders(
    '{"path":"user/balance"}',
    'user/balance',
    {
      partnerId: 'partner_demo',
      secretKey: 'secret_demo',
      baseUrl: 'https://moogold.com/wp-json/v1/api',
    },
    1700000000
  );
  assert.ok(headers.Authorization.startsWith('Basic '));
  assert.equal(headers.timestamp, '1700000000');
  assert.equal(headers.auth.length, 64);

  // When MOOGOLD_PARTNER_ID is not set in env, submitMooGoldOrder must return configured: false & MANUAL_REVIEW
  const submission = await submitMooGoldOrder({
    partnerOrderId: 'NXT-TEST-9001',
    moogoldCategoryId: 50,
    moogoldVariationId: '1258536',
    quantity: 1,
    playerId: 'TenZ',
    zoneOrTag: 'IND1',
  });
  assert.equal(submission.configured, false);
  assert.equal(submission.submitted, false);
  assert.equal(submission.mappedOrderStatus, 'MANUAL_REVIEW');
});
