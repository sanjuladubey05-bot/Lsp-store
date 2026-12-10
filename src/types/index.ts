export type OrderLifecycleStatus =
  | 'PENDING_PAYMENT'
  | 'PAYMENT_VERIFIED'
  | 'PROCESSING'
  | 'SUPPLIER_SUBMITTED'
  | 'COMPLETED'
  | 'PAYMENT_FAILED'
  | 'SUPPLIER_FAILED'
  | 'ON_HOLD'
  | 'CANCELLED'
  | 'REFUND_PENDING'
  | 'REFUNDED'
  | 'MANUAL_REVIEW';

export type PaymentVerificationStatus = 'PENDING' | 'VERIFIED' | 'FAILED' | 'REFUNDED';

export type PaymentMethodType =
  | 'UPI_INTENT'
  | 'UPI_QR'
  | 'DEBIT_CARD'
  | 'CREDIT_CARD'
  | 'NET_BANKING'
  | 'WALLET';

export interface PlayerInputFieldSpec {
  key: 'playerId' | 'zoneOrTag';
  label: string;
  placeholder: string;
  helperText: string;
  required: boolean;
  pattern: string;
  validationMessage: string;
}

export interface GameFAQ {
  question: string;
  answer: string;
}

export interface GameCatalogueItem {
  id: string;
  slug: string;
  name: string;
  shortName: string;
  publisher: string;
  currencyName: string;
  category: 'FPS & Tactical' | 'MOBA' | 'Battle Royale' | 'Action RPG' | 'Sandbox & Metaverse';
  moogoldProductId: string;
  moogoldCategoryId: number;
  bannerUrl: string;
  accentColor: string;
  enabled: boolean;
  featured: boolean;
  deliveryTimeEstimate: string;
  deliveryMethod: 'Direct UID Top-Up' | 'Instant Digital Code / Direct Top-Up';
  regions: string[];
  inputFields: PlayerInputFieldSpec[];
  description: string;
  howToFindId: string;
  refundPolicySummary: string;
  seoTitle: string;
  seoDescription: string;
  faqs: GameFAQ[];
  updatedAt: string;
}

export interface GamePackageItem {
  id: string;
  gameId: string;
  name: string;
  amount: number;
  bonusText: string;
  moogoldVariationId: string;
  supplierPriceInr: number;
  sellingPriceInr: number;
  originalPriceInr: number;
  inStock: boolean;
  enabled: boolean;
  popular: boolean;
  updatedAt: string;
}

export interface CouponConfig {
  code: string;
  description: string;
  discountType: 'PERCENTAGE' | 'FIXED_INR';
  discountValue: number;
  minOrderInr: number;
  maxDiscountInr: number;
  active: boolean;
  updatedAt: string;
}

export interface OrderAuditEntry {
  timestamp: string;
  status: OrderLifecycleStatus;
  actor: string;
  note: string;
}

export interface OrderRecord {
  orderId: string;
  userId: string;
  customerEmail?: string;
  gameId: string;
  gameName: string;
  packageId: string;
  packageName: string;
  playerId: string;
  zoneOrTag: string;
  region: string;
  amountInr: number;
  discountInr: number;
  finalAmountInr: number;
  supplierCostInr?: number;
  grossProfitInr?: number;
  couponCode: string;
  paymentMethod: PaymentMethodType;
  paymentStatus: PaymentVerificationStatus;
  orderStatus: OrderLifecycleStatus;
  razorpayOrderId: string;
  razorpayPaymentId: string;
  moogoldOrderId: string;
  deliveryNote: string;
  isSandboxTest?: boolean;
  auditTrail?: OrderAuditEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface SavedGameAccountRecord {
  id: string;
  uid: string;
  gameId: string;
  gameName: string;
  label: string;
  playerId: string;
  zoneOrTag: string;
  region: string;
  createdAt: string;
}

export interface SupportTicketRecord {
  ticketId: string;
  userId: string;
  orderId: string;
  subject: string;
  category: 'ORDER_DELIVERY' | 'PAYMENT_ISSUE' | 'REFUND_REQUEST' | 'ACCOUNT_ID_HELP' | 'OTHER';
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';
  message: string;
  adminReply: string;
  createdAt: string;
  updatedAt: string;
}

export interface AuditLogRecord {
  logId: string;
  actorUid: string;
  action: string;
  targetId: string;
  details: string;
  createdAt: string;
}
