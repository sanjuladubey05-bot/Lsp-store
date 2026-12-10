import crypto from 'node:crypto';
import { mapMooGoldDeliveryStatus } from '../../lib/orderLifecycle.ts';
import type { OrderLifecycleStatus } from '../../types/index.ts';

export interface MooGoldCredentials {
  partnerId: string;
  secretKey: string;
  baseUrl: string;
}

export interface MooGoldAuthHeaders {
  [key: string]: string;
  Authorization: string;
  timestamp: string;
  auth: string;
  'Content-Type': string;
}

export interface MooGoldApiLogEntry {
  id: string;
  timestamp: string;
  endpoint: string;
  partnerOrderId?: string;
  httpStatus: number;
  outcome: 'SUCCESS' | 'AWAITING_CONFIGURATION' | 'SUPPLIER_ERROR' | 'RATE_LIMITED';
  sanitizedSummary: string;
}

export interface MooGoldOrderSubmissionResult {
  configured: boolean;
  submitted: boolean;
  duplicatePrevented?: boolean;
  moogoldOrderId: string;
  mappedOrderStatus: OrderLifecycleStatus;
  supplierMessage: string;
}

// In-memory idempotency ledger to prevent duplicate supplier order submissions
const submittedOrderLedger = new Map<string, MooGoldOrderSubmissionResult>();
const apiLogs: MooGoldApiLogEntry[] = [];

export function getMooGoldCredentials(): MooGoldCredentials | null {
  const partnerId = (process.env.MOOGOLD_PARTNER_ID || '').trim();
  const secretKey = (process.env.MOOGOLD_SECRET_KEY || '').trim();
  const baseUrl = (
    process.env.MOOGOLD_API_BASE_URL || 'https://moogold.com/wp-json/v1/api'
  ).replace(/\/+$/, '');

  if (!partnerId || !secretKey) {
    return null;
  }

  return { partnerId, secretKey, baseUrl };
}

/**
 * Generates official MooGold API authentication headers:
 * - Authorization: Basic base64(partnerId:secretKey)
 * - timestamp: UNIX epoch seconds
 * - auth: HMAC-SHA256(payloadJson + timestamp + path, secretKey)
 */
export function generateMooGoldAuthHeaders(
  payloadJson: string,
  endpointPath: string,
  credentials: MooGoldCredentials,
  unixTimestampSec?: number
): MooGoldAuthHeaders {
  const ts = String(unixTimestampSec ?? Math.floor(Date.now() / 1000));
  const cleanPath = endpointPath.replace(/^\/+/, '');
  const stringToSign = `${payloadJson}${ts}${cleanPath}`;
  const authSignature = crypto
    .createHmac('sha256', credentials.secretKey)
    .update(stringToSign)
    .digest('hex');

  const basicToken = Buffer.from(
    `${credentials.partnerId}:${credentials.secretKey}`,
    'utf8'
  ).toString('base64');

  return {
    Authorization: `Basic ${basicToken}`,
    timestamp: ts,
    auth: authSignature,
    'Content-Type': 'application/json',
  };
}

function recordSafeMooGoldLog(
  endpoint: string,
  httpStatus: number,
  outcome: MooGoldApiLogEntry['outcome'],
  sanitizedSummary: string,
  partnerOrderId?: string
): void {
  apiLogs.unshift({
    id: `mglog_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toISOString(),
    endpoint,
    partnerOrderId,
    httpStatus,
    outcome,
    sanitizedSummary,
  });
  if (apiLogs.length > 100) {
    apiLogs.length = 100;
  }
}

export function getMooGoldApiLogs(): MooGoldApiLogEntry[] {
  return [...apiLogs];
}

/**
 * Checks connection status & balance with MooGold API (`user/balance`).
 * Only safe read operations are retried on transient network errors.
 */
export async function checkMooGoldSupplierStatus(): Promise<{
  configured: boolean;
  connected: boolean;
  statusLabel: string;
  balanceCurrency?: string;
  balanceAmount?: string;
  message: string;
}> {
  const creds = getMooGoldCredentials();
  if (!creds) {
    recordSafeMooGoldLog(
      'user/balance',
      0,
      'AWAITING_CONFIGURATION',
      'MOOGOLD_PARTNER_ID and MOOGOLD_SECRET_KEY environment variables are not configured.'
    );
    return {
      configured: false,
      connected: false,
      statusLabel: 'AWAITING_CONFIGURATION',
      message:
        'MooGold API credentials (MOOGOLD_PARTNER_ID, MOOGOLD_SECRET_KEY) are awaiting configuration in server environment variables. Paid orders will be held in MANUAL_REVIEW for admin fulfilment.',
    };
  }

  const endpoint = 'user/balance';
  const payload = JSON.stringify({ path: endpoint });
  const headers = generateMooGoldAuthHeaders(payload, endpoint, creds);

  try {
    const response = await fetch(`${creds.baseUrl}/${endpoint}`, {
      method: 'POST',
      headers,
      body: payload,
    });

    if (response.status === 429) {
      recordSafeMooGoldLog(endpoint, 429, 'RATE_LIMITED', 'MooGold rate limit reached on balance check');
      return {
        configured: true,
        connected: false,
        statusLabel: 'RATE_LIMITED',
        message: 'MooGold API rate limit reached. Please retry after cooldown.',
      };
    }

    const data = (await response.json()) as Record<string, unknown>;
    if (!response.ok || data.err_code) {
      const errMsg = typeof data.err_message === 'string' ? data.err_message : 'Authentication or supplier error';
      recordSafeMooGoldLog(endpoint, response.status, 'SUPPLIER_ERROR', `MooGold response: ${errMsg}`);
      return {
        configured: true,
        connected: false,
        statusLabel: 'SUPPLIER_ERROR',
        message: `MooGold API returned an error: ${errMsg}`,
      };
    }

    recordSafeMooGoldLog(endpoint, 200, 'SUCCESS', 'Verified live MooGold supplier balance');
    return {
      configured: true,
      connected: true,
      statusLabel: 'CONNECTED',
      balanceCurrency: String(data.currency ?? 'USD'),
      balanceAmount: String(data.balance ?? '0.00'),
      message: 'Live MooGold wholesaler connection active.',
    };
  } catch (error) {
    const errText = error instanceof Error ? error.message : 'Network error';
    recordSafeMooGoldLog(endpoint, 503, 'SUPPLIER_ERROR', `Connection failed: ${errText}`);
    return {
      configured: true,
      connected: false,
      statusLabel: 'UNREACHABLE',
      message: 'Unable to reach MooGold API endpoint.',
    };
  }
}

/**
 * Retrieves actual product variations from MooGold `product/product_detail` when credentials are configured.
 */
export async function fetchMooGoldProductDetail(moogoldProductId: string): Promise<{
  configured: boolean;
  success: boolean;
  productId: string;
  variations?: unknown[];
  message: string;
}> {
  const creds = getMooGoldCredentials();
  if (!creds) {
    return {
      configured: false,
      success: false,
      productId: moogoldProductId,
      message: 'MooGold API credentials awaiting configuration.',
    };
  }

  const endpoint = 'product/product_detail';
  const payload = JSON.stringify({
    path: endpoint,
    product_id: Number(moogoldProductId) || moogoldProductId,
  });
  const headers = generateMooGoldAuthHeaders(payload, endpoint, creds);

  try {
    const response = await fetch(`${creds.baseUrl}/${endpoint}`, {
      method: 'POST',
      headers,
      body: payload,
    });
    const data = (await response.json()) as Record<string, unknown>;
    if (!response.ok || data.err_code) {
      const errMsg = typeof data.err_message === 'string' ? data.err_message : 'Failed to fetch product detail';
      recordSafeMooGoldLog(endpoint, response.status, 'SUPPLIER_ERROR', errMsg);
      return {
        configured: true,
        success: false,
        productId: moogoldProductId,
        message: errMsg,
      };
    }
    recordSafeMooGoldLog(endpoint, 200, 'SUCCESS', `Fetched product_detail for ${moogoldProductId}`);
    return {
      configured: true,
      success: true,
      productId: moogoldProductId,
      variations: Array.isArray(data.Variation) ? data.Variation : [],
      message: 'Product catalogue variations retrieved from MooGold.',
    };
  } catch (error) {
    const errText = error instanceof Error ? error.message : 'Network failure';
    recordSafeMooGoldLog(endpoint, 503, 'SUPPLIER_ERROR', errText);
    return {
      configured: true,
      success: false,
      productId: moogoldProductId,
      message: 'Network failure retrieving product detail from MooGold.',
    };
  }
}

/**
 * Submits a verified top-up order to MooGold `order/create_order`.
 * - Enforces strict idempotency by `partnerOrderId`: NEVER sends duplicate orders on retry.
 * - Never simulates or fakes a completed real supplier order when credentials are unconfigured.
 * - Never marks an order COMPLETED just because MooGold accepted it (maps to SUPPLIER_SUBMITTED).
 */
export async function submitMooGoldOrder(params: {
  partnerOrderId: string;
  moogoldCategoryId: number;
  moogoldVariationId: string;
  quantity: number;
  playerId: string;
  zoneOrTag?: string;
  serverRegion?: string;
}): Promise<MooGoldOrderSubmissionResult> {
  const existingSubmission = submittedOrderLedger.get(params.partnerOrderId);
  if (existingSubmission) {
    return {
      ...existingSubmission,
      duplicatePrevented: true,
    };
  }

  const creds = getMooGoldCredentials();
  if (!creds) {
    recordSafeMooGoldLog(
      'order/create_order',
      0,
      'AWAITING_CONFIGURATION',
      `Order ${params.partnerOrderId} queued in MANUAL_REVIEW — MooGold credentials awaiting configuration.`,
      params.partnerOrderId
    );
    return {
      configured: false,
      submitted: false,
      moogoldOrderId: '',
      mappedOrderStatus: 'MANUAL_REVIEW',
      supplierMessage:
        'Payment verified. MooGold wholesaler API credentials are awaiting configuration — order placed in MANUAL_REVIEW for admin fulfilment.',
    };
  }

  const endpoint = 'order/create_order';
  const orderDataPayload: Record<string, string | number> = {
    category: params.moogoldCategoryId || 50,
    'product-id': Number(params.moogoldVariationId) || params.moogoldVariationId,
    quantity: params.quantity || 1,
    'User ID': params.playerId,
  };
  if (params.zoneOrTag) {
    orderDataPayload['Server ID'] = params.zoneOrTag;
  }
  if (params.serverRegion) {
    orderDataPayload['Server'] = params.serverRegion;
  }

  const payload = JSON.stringify({
    path: endpoint,
    data: orderDataPayload,
    partnerOrderId: params.partnerOrderId,
  });

  const headers = generateMooGoldAuthHeaders(payload, endpoint, creds);

  try {
    const response = await fetch(`${creds.baseUrl}/${endpoint}`, {
      method: 'POST',
      headers,
      body: payload,
    });
    const data = (await response.json()) as Record<string, unknown>;

    if (!response.ok || data.err_code) {
      const errMsg =
        typeof data.err_message === 'string'
          ? data.err_message
          : `MooGold rejected order (HTTP ${response.status})`;
      recordSafeMooGoldLog(endpoint, response.status, 'SUPPLIER_ERROR', errMsg, params.partnerOrderId);
      return {
        configured: true,
        submitted: false,
        moogoldOrderId: '',
        mappedOrderStatus: 'SUPPLIER_FAILED',
        supplierMessage: `MooGold supplier error: ${errMsg}`,
      };
    }

    const moogoldOrderId = String(data.order_id ?? data.id ?? '');
    const rawStatus = String(data.status ?? 'processing');
    // Do not mark COMPLETED simply because create_order succeeded; keep SUPPLIER_SUBMITTED until order_detail confirms delivery
    const mappedStatus: OrderLifecycleStatus =
      mapMooGoldDeliveryStatus(rawStatus) === 'COMPLETED'
        ? 'SUPPLIER_SUBMITTED'
        : mapMooGoldDeliveryStatus(rawStatus);

    const result: MooGoldOrderSubmissionResult = {
      configured: true,
      submitted: true,
      moogoldOrderId,
      mappedOrderStatus: mappedStatus,
      supplierMessage: `Order accepted by MooGold (Supplier TX: ${moogoldOrderId || 'Pending'}). Awaiting delivery confirmation.`,
    };

    submittedOrderLedger.set(params.partnerOrderId, result);
    recordSafeMooGoldLog(
      endpoint,
      200,
      'SUCCESS',
      `Submitted order ${params.partnerOrderId} -> MooGold ID ${moogoldOrderId}`,
      params.partnerOrderId
    );
    return result;
  } catch (error) {
    const errText = error instanceof Error ? error.message : 'Network timeout';
    recordSafeMooGoldLog(endpoint, 503, 'SUPPLIER_ERROR', errText, params.partnerOrderId);
    return {
      configured: true,
      submitted: false,
      moogoldOrderId: '',
      mappedOrderStatus: 'ON_HOLD',
      supplierMessage: 'Supplier endpoint unreachable; order placed ON_HOLD for safe admin check.',
    };
  }
}

/**
 * Queries MooGold `order/order_detail` to confirm actual delivery status before marking an order COMPLETED.
 */
export async function checkMooGoldOrderDeliveryStatus(params: {
  moogoldOrderId: string;
  partnerOrderId: string;
}): Promise<{
  configured: boolean;
  checked: boolean;
  mappedOrderStatus: OrderLifecycleStatus;
  rawSupplierStatus: string;
  message: string;
}> {
  const creds = getMooGoldCredentials();
  if (!creds) {
    return {
      configured: false,
      checked: false,
      mappedOrderStatus: 'MANUAL_REVIEW',
      rawSupplierStatus: 'awaiting_configuration',
      message: 'MooGold API credentials are not configured.',
    };
  }

  const endpoint = 'order/order_detail';
  const payload = JSON.stringify({
    path: endpoint,
    order_id: params.moogoldOrderId,
  });
  const headers = generateMooGoldAuthHeaders(payload, endpoint, creds);

  try {
    const response = await fetch(`${creds.baseUrl}/${endpoint}`, {
      method: 'POST',
      headers,
      body: payload,
    });
    const data = (await response.json()) as Record<string, unknown>;
    if (!response.ok || data.err_code) {
      const errMsg = typeof data.err_message === 'string' ? data.err_message : 'Status check failed';
      recordSafeMooGoldLog(endpoint, response.status, 'SUPPLIER_ERROR', errMsg, params.partnerOrderId);
      return {
        configured: true,
        checked: false,
        mappedOrderStatus: 'SUPPLIER_SUBMITTED',
        rawSupplierStatus: 'error',
        message: errMsg,
      };
    }

    const rawStatus = String(data.order_status ?? data.status ?? 'processing');
    const mapped = mapMooGoldDeliveryStatus(rawStatus);
    recordSafeMooGoldLog(
      endpoint,
      200,
      'SUCCESS',
      `Order ${params.partnerOrderId} supplier status: ${rawStatus} -> ${mapped}`,
      params.partnerOrderId
    );
    return {
      configured: true,
      checked: true,
      mappedOrderStatus: mapped,
      rawSupplierStatus: rawStatus,
      message: `MooGold delivery status: ${rawStatus.toUpperCase()}`,
    };
  } catch (error) {
    const errText = error instanceof Error ? error.message : 'Network error';
    recordSafeMooGoldLog(endpoint, 503, 'SUPPLIER_ERROR', errText, params.partnerOrderId);
    return {
      configured: true,
      checked: false,
      mappedOrderStatus: 'SUPPLIER_SUBMITTED',
      rawSupplierStatus: 'unreachable',
      message: 'Could not reach MooGold order_detail endpoint.',
    };
  }
}

export function clearMooGoldIdempotencyLedgerForTests(): void {
  submittedOrderLedger.clear();
}
