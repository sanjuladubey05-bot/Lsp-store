import { z } from 'zod';
import type { GameCatalogueItem } from '../types/index.ts';

/**
 * Verbatim validation constants matching firebase-blueprint.json
 */
export const BLUEPRINT_CONSTRAINTS = {
  ID_MAX_LEN: 64,
  UID_MAX_LEN: 128,
  ID_REGEX: /^[a-zA-Z0-9_-]+$/,
  SLUG_REGEX: /^[a-z0-9-]+$/,
  COUPON_REGEX: /^[A-Z0-9_-]+$/,
  PLAYER_ID_MAX_LEN: 80,
  ZONE_TAG_MAX_LEN: 64,
  SUBJECT_MAX_LEN: 140,
  MESSAGE_MAX_LEN: 1000,
} as const;

export const CreateOrderInputSchema = z.object({
  userId: z
    .string()
    .min(1)
    .max(BLUEPRINT_CONSTRAINTS.UID_MAX_LEN)
    .regex(BLUEPRINT_CONSTRAINTS.ID_REGEX, 'Invalid user identifier'),
  customerEmail: z.string().email('Valid email address required for delivery receipt').max(200),
  gameId: z
    .string()
    .min(1)
    .max(BLUEPRINT_CONSTRAINTS.ID_MAX_LEN)
    .regex(BLUEPRINT_CONSTRAINTS.ID_REGEX),
  packageId: z
    .string()
    .min(1)
    .max(BLUEPRINT_CONSTRAINTS.ID_MAX_LEN)
    .regex(BLUEPRINT_CONSTRAINTS.ID_REGEX),
  playerId: z
    .string()
    .trim()
    .min(2, 'Player ID is required')
    .max(BLUEPRINT_CONSTRAINTS.PLAYER_ID_MAX_LEN),
  zoneOrTag: z
    .string()
    .trim()
    .max(BLUEPRINT_CONSTRAINTS.ZONE_TAG_MAX_LEN)
    .optional()
    .default(''),
  region: z.string().trim().min(1, 'Server region is required').max(64),
  couponCode: z.string().trim().max(32).optional().default(''),
  paymentMethod: z.enum([
    'UPI_INTENT',
    'UPI_QR',
    'DEBIT_CARD',
    'CREDIT_CARD',
    'NET_BANKING',
    'WALLET',
  ]),
});

export const CreateSupportTicketSchema = z.object({
  userId: z
    .string()
    .min(1)
    .max(BLUEPRINT_CONSTRAINTS.UID_MAX_LEN)
    .regex(BLUEPRINT_CONSTRAINTS.ID_REGEX),
  orderId: z.string().trim().max(64).optional().default(''),
  subject: z.string().trim().min(3, 'Subject must be at least 3 characters').max(BLUEPRINT_CONSTRAINTS.SUBJECT_MAX_LEN),
  category: z.enum([
    'ORDER_DELIVERY',
    'PAYMENT_ISSUE',
    'REFUND_REQUEST',
    'ACCOUNT_ID_HELP',
    'OTHER',
  ]),
  message: z.string().trim().min(10, 'Please provide at least 10 characters of detail').max(BLUEPRINT_CONSTRAINTS.MESSAGE_MAX_LEN),
});

/**
 * Validates game-specific player account inputs (such as Riot ID#Tag, MLBB UID + Zone ID, Genshin 9-digit UID).
 */
export function validatePlayerAccountInputs(
  game: GameCatalogueItem,
  playerId: string,
  zoneOrTag: string,
  region: string
): { valid: boolean; errors: Record<string, string> } {
  const errors: Record<string, string> = {};
  const cleanPlayerId = playerId.trim();
  const cleanZone = zoneOrTag.trim();
  const cleanRegion = region.trim();

  if (!cleanRegion || !game.regions.includes(cleanRegion)) {
    errors.region = 'Please select a valid game server/region.';
  }

  for (const field of game.inputFields) {
    const val = field.key === 'playerId' ? cleanPlayerId : cleanZone;
    if (field.required && !val) {
      errors[field.key] = `${field.label} is required.`;
      continue;
    }
    if (val && field.pattern) {
      const regex = new RegExp(field.pattern);
      if (!regex.test(val)) {
        errors[field.key] = field.validationMessage;
      }
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}
