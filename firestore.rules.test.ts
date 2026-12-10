import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  BLUEPRINT_CONSTRAINTS,
  CreateOrderInputSchema,
  CreateSupportTicketSchema,
} from './src/lib/validation.ts';

const rulesSource = fs.readFileSync('./firestore.rules', 'utf8');
const blueprintSource = JSON.parse(fs.readFileSync('./firebase-blueprint.json', 'utf8'));

test('Phase 0 Dirty Dozen #1 & #2: Blueprint and Firestore rules enforce strict keys (hasAll + hasOnly) and prevent self-assigned admin role', () => {
  assert.ok(rulesSource.includes("rules_version = '2';"));
  assert.ok(rulesSource.includes("incoming().role == 'customer'"));
  assert.ok(rulesSource.includes('data.keys().hasAll('));
  assert.ok(rulesSource.includes('data.keys().hasOnly('));
});

test('Phase 0 Dirty Dozen #3: Email spoofing guard enforces email_verified == true on isAdmin and isVerifiedUser', () => {
  assert.ok(rulesSource.includes('request.auth.token.email_verified == true'));
  assert.ok(rulesSource.includes("request.auth.token.email == 'sanjuladubey05@gmail.com'"));
});

test('Phase 0 Dirty Dozen #4: PII Isolation splits /users/{userId} and /users/{userId}/private/{docId}', () => {
  assert.ok(blueprintSource.firestore['/users/{userId}']);
  assert.ok(blueprintSource.firestore['/users/{userId}/private/{docId}']);
  assert.ok(rulesSource.includes('match /private/{docId}'));
  assert.ok(rulesSource.includes('isActiveParentUser(userId)'));
});

test('Phase 0 Dirty Dozen #5 & #6: Order creation enforces PENDING_PAYMENT and terminal states are locked for non-admins', () => {
  assert.ok(rulesSource.includes("incoming().paymentStatus == 'PENDING'"));
  assert.ok(rulesSource.includes("incoming().orderStatus == 'PENDING_PAYMENT'"));
  assert.ok(rulesSource.includes("existing().orderStatus == 'PENDING_PAYMENT'"));
  assert.ok(rulesSource.includes("incoming().orderStatus == 'CANCELLED'"));
});

test('Phase 0 Dirty Dozen #7 & #12: Path variable ID poisoning and value poisoning blocked by regex and maxLength', () => {
  const oversizedId = 'a'.repeat(200);
  const badResult = CreateOrderInputSchema.safeParse({
    userId: oversizedId,
    customerEmail: 'player@example.in',
    gameId: 'valorant',
    packageId: 'valo-1000vp',
    playerId: 'TenZ',
    zoneOrTag: 'IND',
    region: 'India (Mumbai / APAC)',
    couponCode: '',
    paymentMethod: 'UPI_INTENT',
  });
  assert.equal(badResult.success, false);

  const oversizedTicket = CreateSupportTicketSchema.safeParse({
    userId: 'user_123',
    orderId: 'NXT-2026-8841',
    subject: 'S'.repeat(BLUEPRINT_CONSTRAINTS.SUBJECT_MAX_LEN + 10),
    category: 'ORDER_DELIVERY',
    message: 'Valid length message for test',
  });
  assert.equal(oversizedTicket.success, false);
});

test('Phase 0 Dirty Dozen #8, #9, #10, #11: Master Gate exists(), Query Enforcer resource.data.userId, immutable createdAt, and request.time enforced', () => {
  assert.ok(rulesSource.includes('resource.data.userId == request.auth.uid'));
  assert.ok(rulesSource.includes('incoming().createdAt == request.time'));
  assert.ok(rulesSource.includes('incoming().updatedAt == request.time'));
  assert.ok(rulesSource.includes('incoming().createdAt == existing().createdAt'));
  assert.ok(
    rulesSource.includes('exists(/databases/$(database)/documents/games/$(incoming().gameId))')
  );
});
