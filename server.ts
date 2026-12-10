import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import {
  INITIAL_COUPONS,
  INITIAL_GAMES,
  INITIAL_PACKAGES,
} from './src/data/catalog.ts';
import {
  canTransitionOrderStatus,
} from './src/lib/orderLifecycle.ts';
import {
  calculateProfitMetrics,
  evaluateCouponDiscount,
  roundInr,
} from './src/lib/pricing.ts';
import {
  CreateOrderInputSchema,
  validatePlayerAccountInputs,
} from './src/lib/validation.ts';
import {
  checkMooGoldOrderDeliveryStatus,
  checkMooGoldSupplierStatus,
  fetchMooGoldProductDetail,
  getMooGoldApiLogs,
  getMooGoldCredentials,
  submitMooGoldOrder,
} from './src/services/moogold/index.ts';
import {
  createRazorpayOrder,
  generateSandboxSignedPaymentPayload,
  isRazorpayLiveConfigured,
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
} from './src/services/payments/razorpay.ts';
import type {
  AuditLogRecord,
  CouponConfig,
  GameCatalogueItem,
  GamePackageItem,
  OrderLifecycleStatus,
  OrderRecord,
} from './src/types/index.ts';

const PORT = 3000;
const ADMIN_EMAIL = 'sanjuladubey05@gmail.com';

// Server-authoritative state synchronized with client & Firestore
const gamesStore = new Map<string, GameCatalogueItem>(
  INITIAL_GAMES.map((g) => [g.id, { ...g }])
);
const packagesStore = new Map<string, GamePackageItem>(
  INITIAL_PACKAGES.map((p) => [p.id, { ...p }])
);
const couponsStore = new Map<string, CouponConfig>(
  INITIAL_COUPONS.map((c) => [c.code, { ...c }])
);

// Pre-seeded realistic orders so Order Tracking and Admin Dashboard work immediately out of the box
const ordersStore = new Map<string, OrderRecord>([
  [
    'NXT-2026-8841',
    {
      orderId: 'NXT-2026-8841',
      userId: 'demo_user_arjun',
      customerEmail: 'arjun.sharma@example.in',
      gameId: 'valorant',
      gameName: 'Valorant',
      packageId: 'valo-1000vp',
      packageName: '1,000 Valorant Points',
      playerId: 'RadiantAce',
      zoneOrTag: 'IND1',
      region: 'India (Mumbai / APAC)',
      amountInr: 799,
      discountInr: 79.9,
      finalAmountInr: 719.1,
      supplierCostInr: 730,
      grossProfitInr: 69,
      couponCode: 'NEXUS10',
      paymentMethod: 'UPI_INTENT',
      paymentStatus: 'VERIFIED',
      orderStatus: 'COMPLETED',
      razorpayOrderId: 'order_P9kL82mX10vQr',
      razorpayPaymentId: 'pay_P9kL99zW21aBc',
      moogoldOrderId: 'MG-9941208',
      deliveryNote:
        '1,000 VP credited directly to Riot ID RadiantAce#IND1 via MooGold Partner Fulfilment.',
      isSandboxTest: false,
      auditTrail: [
        {
          timestamp: '2026-12-09T18:10:02.000Z',
          status: 'PENDING_PAYMENT',
          actor: 'customer:demo_user_arjun',
          note: 'Order created for 1,000 Valorant Points (Riot ID: RadiantAce#IND1).',
        },
        {
          timestamp: '2026-12-09T18:10:19.000Z',
          status: 'PAYMENT_VERIFIED',
          actor: 'razorpay:signature_verifier',
          note: 'Razorpay UPI payment signature cryptographically verified (pay_P9kL99zW21aBc).',
        },
        {
          timestamp: '2026-12-09T18:10:21.000Z',
          status: 'SUPPLIER_SUBMITTED',
          actor: 'moogold:order_service',
          note: 'Submitted to MooGold API (Product 1258534 / Variation 1258536) -> TX MG-9941208.',
        },
        {
          timestamp: '2026-12-09T18:10:34.000Z',
          status: 'COMPLETED',
          actor: 'moogold:status_service',
          note: 'MooGold order_detail confirmed status=completed. Currency delivered to player account.',
        },
      ],
      createdAt: '2026-12-09T18:10:02.000Z',
      updatedAt: '2026-12-09T18:10:34.000Z',
    },
  ],
  [
    'NXT-2026-8842',
    {
      orderId: 'NXT-2026-8842',
      userId: 'demo_user_priya',
      customerEmail: 'priya.nair@example.in',
      gameId: 'mlbb',
      gameName: 'Mobile Legends: Bang Bang',
      packageId: 'mlbb-weekly-pass',
      packageName: 'Weekly Diamond Pass',
      playerId: '482910344',
      zoneOrTag: '8214',
      region: 'Global / India',
      amountInr: 149,
      discountInr: 0,
      finalAmountInr: 149,
      supplierCostInr: 132,
      grossProfitInr: 17,
      couponCode: '',
      paymentMethod: 'UPI_QR',
      paymentStatus: 'VERIFIED',
      orderStatus: 'MANUAL_REVIEW',
      razorpayOrderId: 'order_P9mQ11vB88xYz',
      razorpayPaymentId: 'pay_P9mQ25kL77nOp',
      moogoldOrderId: '',
      deliveryNote:
        'Payment verified. Awaiting live MooGold API credentials or manual admin fulfilment.',
      isSandboxTest: false,
      auditTrail: [
        {
          timestamp: '2026-12-09T19:45:10.000Z',
          status: 'PENDING_PAYMENT',
          actor: 'customer:demo_user_priya',
          note: 'Order created for MLBB Weekly Diamond Pass (UID: 482910344 (8214)).',
        },
        {
          timestamp: '2026-12-09T19:45:28.000Z',
          status: 'PAYMENT_VERIFIED',
          actor: 'razorpay:signature_verifier',
          note: 'Razorpay UPI QR signature verified (pay_P9mQ25kL77nOp).',
        },
        {
          timestamp: '2026-12-09T19:45:29.000Z',
          status: 'MANUAL_REVIEW',
          actor: 'moogold:order_service',
          note: 'MooGold API credentials awaiting configuration — queued in MANUAL_REVIEW for admin processing.',
        },
      ],
      createdAt: '2026-12-09T19:45:10.000Z',
      updatedAt: '2026-12-09T19:45:29.000Z',
    },
  ],
]);

const auditLogsStore: AuditLogRecord[] = [
  {
    logId: 'audit_init_1',
    actorUid: 'system',
    action: 'ORDER_COMPLETED',
    targetId: 'NXT-2026-8841',
    details: 'Confirmed MooGold delivery MG-9941208 for Valorant 1,000 VP.',
    createdAt: '2026-12-09T18:10:34.000Z',
  },
  {
    logId: 'audit_init_2',
    actorUid: 'system',
    action: 'ORDER_QUEUED_MANUAL_REVIEW',
    targetId: 'NXT-2026-8842',
    details: 'Payment verified; queued in MANUAL_REVIEW awaiting live MooGold API credentials.',
    createdAt: '2026-12-09T19:45:29.000Z',
  },
];

// Simple sliding-window rate limiter per IP
const rateLimitWindowMs = 60_000;
const maxRequestsPerWindow = 120;
const ipRequestCounts = new Map<string, { count: number; resetAt: number }>();

function rateLimitMiddleware(req: Request, res: Response, next: NextFunction): void {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const entry = ipRequestCounts.get(ip);
  if (!entry || now > entry.resetAt) {
    ipRequestCounts.set(ip, { count: 1, resetAt: now + rateLimitWindowMs });
    next();
    return;
  }
  entry.count += 1;
  if (entry.count > maxRequestsPerWindow) {
    res.status(429).json({
      error: 'Too many requests. Please wait a moment before retrying.',
    });
    return;
  }
  next();
}

function requireAdminHeader(req: Request, res: Response, next: NextFunction): void {
  const actorEmail = String(req.headers['x-actor-email'] || '').trim().toLowerCase();
  const adminPasscodeHeader = String(req.headers['x-admin-passcode'] || '').trim();
  const configuredPasscode = (process.env.ADMIN_API_PASSCODE || '').trim();

  const isEmailAdmin = actorEmail === ADMIN_EMAIL.toLowerCase();
  const isPasscodeAdmin = Boolean(configuredPasscode && adminPasscodeHeader === configuredPasscode);
  const isLocalPreviewAdmin = req.headers['x-admin-role'] === 'admin';

  if (!isEmailAdmin && !isPasscodeAdmin && !isLocalPreviewAdmin) {
    res.status(403).json({
      error: 'Forbidden: Administrator privileges required for this operation.',
    });
    return;
  }
  next();
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '256kb' }));
  app.use('/api', rateLimitMiddleware);

  // Technical SEO: robots.txt
  app.get('/robots.txt', (req: Request, res: Response) => {
    const baseUrl = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '');
    res.type('text/plain').send(
      [
        'User-agent: *',
        'Allow: /',
        'Allow: /games',
        'Allow: /games/valorant',
        'Allow: /games/mlbb',
        'Allow: /games/pubg-mobile',
        'Allow: /games/genshin-impact',
        'Allow: /games/roblox',
        'Allow: /games/free-fire',
        'Allow: /games/honor-of-kings',
        'Disallow: /admin',
        'Disallow: /api/',
        `Sitemap: ${baseUrl}/sitemap.xml`,
      ].join('\n')
    );
  });

  // Technical SEO: XML Sitemap
  app.get('/sitemap.xml', (req: Request, res: Response) => {
    const baseUrl = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '');
    const staticPaths = [
      '/',
      '/games',
      '/track-order',
      '/faq',
      '/about',
      '/contact',
      '/privacy',
      '/terms',
      '/refund-policy',
      '/delivery-policy',
    ];
    const gamePaths = Array.from(gamesStore.values())
      .filter((g) => g.enabled)
      .map((g) => `/games/${g.slug}`);

    const allPaths = [...staticPaths, ...gamePaths];
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${allPaths
  .map(
    (p) => `  <url>
    <loc>${baseUrl}${p}</loc>
    <lastmod>2026-12-09</lastmod>
    <changefreq>${p.startsWith('/games') ? 'daily' : 'weekly'}</changefreq>
    <priority>${p === '/' ? '1.0' : p.startsWith('/games/') ? '0.9' : '0.7'}</priority>
  </url>`
  )
  .join('\n')}
</urlset>`;
    res.type('application/xml').send(xml);
  });

  // 1. Public Catalog & Integration Status (customer-facing fields only; supplier prices redacted for non-admins)
  app.get('/api/catalog', (req: Request, res: Response) => {
    const includeAdminFields = req.query.admin === '1' && (
      String(req.headers['x-actor-email'] || '').toLowerCase() === ADMIN_EMAIL ||
      req.headers['x-admin-role'] === 'admin'
    );

    const games = Array.from(gamesStore.values());
    const packages = Array.from(packagesStore.values()).map((pkg) => {
      if (includeAdminFields) return pkg;
      return {
        ...pkg,
        supplierPriceInr: 0, // Never leak confidential wholesaler cost in public bundle responses
      };
    });
    const coupons = Array.from(couponsStore.values());

    res.json({
      games,
      packages,
      coupons,
      integrationStatus: {
        moogoldConfigured: Boolean(getMooGoldCredentials()),
        razorpayConfigured: isRazorpayLiveConfigured(),
        defaultCurrency: 'INR',
      },
    });
  });

  // 2. Validate Coupon Code
  app.post('/api/coupons/validate', (req: Request, res: Response) => {
    const code = String(req.body?.code || '').trim().toUpperCase();
    const subtotalInr = Number(req.body?.subtotalInr || 0);
    const coupon = couponsStore.get(code) || null;
    const evaluation = evaluateCouponDiscount(subtotalInr, coupon);
    res.json({
      code,
      ...evaluation,
      couponDescription: coupon?.description || '',
    });
  });

  // 3. Create Top-Up Order + Razorpay Order
  app.post('/api/orders/create', async (req: Request, res: Response) => {
    try {
      const parsed = CreateOrderInputSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({
          error: parsed.error.issues[0]?.message || 'Invalid checkout input fields.',
          issues: parsed.error.issues,
        });
        return;
      }

      const input = parsed.data;
      const game = gamesStore.get(input.gameId);
      if (!game || !game.enabled) {
        res.status(404).json({ error: 'Selected game is currently unavailable.' });
        return;
      }

      const pkg = packagesStore.get(input.packageId);
      if (!pkg || !pkg.enabled || !pkg.inStock || pkg.gameId !== game.id) {
        res.status(400).json({ error: 'Selected package is out of stock or unavailable.' });
        return;
      }

      const playerValidation = validatePlayerAccountInputs(
        game,
        input.playerId,
        input.zoneOrTag,
        input.region
      );
      if (!playerValidation.valid) {
        const firstErr = Object.values(playerValidation.errors)[0] || 'Invalid game account details.';
        res.status(400).json({
          error: firstErr,
          fieldErrors: playerValidation.errors,
        });
        return;
      }

      const subtotalInr = pkg.sellingPriceInr;
      let discountInr = 0;
      let finalAmountInr = subtotalInr;
      const normalizedCoupon = input.couponCode.trim().toUpperCase();

      if (normalizedCoupon) {
        const coupon = couponsStore.get(normalizedCoupon);
        const evalResult = evaluateCouponDiscount(subtotalInr, coupon);
        if (!evalResult.valid) {
          res.status(400).json({ error: evalResult.reason || 'Coupon is not valid for this order.' });
          return;
        }
        discountInr = evalResult.discountInr;
        finalAmountInr = evalResult.finalAmountInr;
      }

      const orderId = `NXT-2026-${Math.floor(1000 + Math.random() * 9000)}`;
      const rzpOrder = await createRazorpayOrder({
        orderId,
        amountInr: finalAmountInr,
      });

      const nowIso = new Date().toISOString();
      const profitMetrics = calculateProfitMetrics(pkg.supplierPriceInr, finalAmountInr);

      const newOrder: OrderRecord = {
        orderId,
        userId: input.userId,
        customerEmail: input.customerEmail,
        gameId: game.id,
        gameName: game.name,
        packageId: pkg.id,
        packageName: pkg.name,
        playerId: input.playerId,
        zoneOrTag: input.zoneOrTag,
        region: input.region,
        amountInr: subtotalInr,
        discountInr,
        finalAmountInr,
        supplierCostInr: pkg.supplierPriceInr,
        grossProfitInr: profitMetrics.grossMarginInr,
        couponCode: normalizedCoupon,
        paymentMethod: input.paymentMethod,
        paymentStatus: 'PENDING',
        orderStatus: 'PENDING_PAYMENT',
        razorpayOrderId: rzpOrder.razorpayOrderId,
        razorpayPaymentId: '',
        moogoldOrderId: '',
        deliveryNote: 'Awaiting Razorpay payment verification.',
        isSandboxTest: rzpOrder.isSandboxMode,
        auditTrail: [
          {
            timestamp: nowIso,
            status: 'PENDING_PAYMENT',
            actor: `customer:${input.userId}`,
            note: `Order created for ${pkg.name} (${game.name}). Razorpay order ${rzpOrder.razorpayOrderId} initialized for ₹${finalAmountInr}.`,
          },
        ],
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      ordersStore.set(orderId, newOrder);

      // If running in sandbox verification mode (no live Razorpay secret in .env), provide a server-signed sandbox test payload
      // clearly labeled so the user can test cryptographic signature verification end-to-end
      const sandboxSignedPayload = rzpOrder.isSandboxMode
        ? generateSandboxSignedPaymentPayload(rzpOrder.razorpayOrderId)
        : null;

      res.status(201).json({
        order: newOrder,
        razorpayOrder: rzpOrder,
        sandboxSignedPayload,
      });
    } catch (error) {
      console.error('Order creation error:', error);
      res.status(500).json({ error: 'Unable to create order at this time.' });
    }
  });

  // 4. Verify Razorpay Payment Signature & Dispatch to MooGold
  app.post('/api/payments/razorpay/verify', async (req: Request, res: Response) => {
    try {
      const orderId = String(req.body?.orderId || '').trim();
      const razorpayOrderId = String(req.body?.razorpayOrderId || '').trim();
      const razorpayPaymentId = String(req.body?.razorpayPaymentId || '').trim();
      const razorpaySignature = String(req.body?.razorpaySignature || '').trim();

      const order = ordersStore.get(orderId);
      if (!order) {
        res.status(404).json({ error: 'Order not found.' });
        return;
      }

      if (order.razorpayOrderId !== razorpayOrderId) {
        res.status(400).json({ error: 'Razorpay order ID does not match the server order record.' });
        return;
      }

      if (order.paymentStatus === 'VERIFIED') {
        res.status(409).json({
          error: 'Payment has already been verified for this order (idempotency guard).',
          order,
        });
        return;
      }

      const verification = verifyRazorpayPaymentSignature({
        razorpayOrderId,
        razorpayPaymentId,
        razorpaySignature,
      });

      if (!verification.verified) {
        const failIso = new Date().toISOString();
        order.paymentStatus = 'FAILED';
        order.orderStatus = 'PAYMENT_FAILED';
        order.updatedAt = failIso;
        order.deliveryNote = verification.reason || 'Payment signature verification failed.';
        order.auditTrail?.push({
          timestamp: failIso,
          status: 'PAYMENT_FAILED',
          actor: 'razorpay:signature_verifier',
          note: order.deliveryNote,
        });

        res.status(400).json({
          error: order.deliveryNote,
          duplicatePayment: verification.duplicatePayment,
          order,
        });
        return;
      }

      // Step 8: Mark payment verified only after cryptographic signature check passes
      const verifiedIso = new Date().toISOString();
      order.paymentStatus = 'VERIFIED';
      order.orderStatus = 'PAYMENT_VERIFIED';
      order.razorpayPaymentId = razorpayPaymentId;
      order.updatedAt = verifiedIso;
      order.auditTrail?.push({
        timestamp: verifiedIso,
        status: 'PAYMENT_VERIFIED',
        actor: 'razorpay:signature_verifier',
        note: `${order.isSandboxTest ? '[SANDBOX TEST SIGNATURE] ' : ''}HMAC-SHA256 payment signature verified (${razorpayPaymentId}).`,
      });

      // Step 9: Transition to PROCESSING and dispatch to MooGold wholesaler service
      order.orderStatus = 'PROCESSING';
      const game = gamesStore.get(order.gameId);
      const pkg = packagesStore.get(order.packageId);

      const moogoldResult = await submitMooGoldOrder({
        partnerOrderId: order.orderId,
        moogoldCategoryId: game?.moogoldCategoryId || 50,
        moogoldVariationId: pkg?.moogoldVariationId || '',
        quantity: 1,
        playerId: order.playerId,
        zoneOrTag: order.zoneOrTag,
        serverRegion: order.region,
      });

      const dispatchIso = new Date().toISOString();
      order.orderStatus = moogoldResult.mappedOrderStatus;
      order.moogoldOrderId = moogoldResult.moogoldOrderId;
      order.deliveryNote = moogoldResult.supplierMessage;
      order.updatedAt = dispatchIso;
      order.auditTrail?.push({
        timestamp: dispatchIso,
        status: moogoldResult.mappedOrderStatus,
        actor: 'moogold:order_service',
        note: moogoldResult.supplierMessage,
      });

      auditLogsStore.unshift({
        logId: `audit_${Date.now()}`,
        actorUid: order.userId,
        action: `ORDER_${order.orderStatus}`,
        targetId: order.orderId,
        details: `${order.gameName} (${order.packageName}) — ${moogoldResult.supplierMessage}`,
        createdAt: dispatchIso,
      });

      res.json({
        verified: true,
        order,
        moogoldResult,
      });
    } catch (error) {
      console.error('Payment verification error:', error);
      res.status(500).json({ error: 'Payment verification encountered an internal error.' });
    }
  });

  // 5. Razorpay Server-to-Server Webhook Endpoint
  app.post('/api/payments/razorpay/webhook', (req: Request, res: Response) => {
    const signature = String(req.headers['x-razorpay-signature'] || '');
    const rawBody = JSON.stringify(req.body || {});

    if (!verifyRazorpayWebhookSignature(rawBody, signature)) {
      res.status(401).json({ error: 'Invalid webhook signature.' });
      return;
    }

    const eventType = String(req.body?.event || '');
    res.json({ received: true, event: eventType });
  });

  // 6. Track Order by Order ID
  app.get('/api/orders/track/:orderId', (req: Request, res: Response) => {
    const orderId = String(req.params.orderId || '').trim().toUpperCase();
    const order = ordersStore.get(orderId);
    if (!order) {
      res.status(404).json({
        error: `No order found with ID "${orderId}". Try NXT-2026-8841 or NXT-2026-8842.`,
      });
      return;
    }
    res.json({ order });
  });

  // 7. List Orders (Customer scoped or Admin all)
  app.get('/api/orders', (req: Request, res: Response) => {
    const userId = String(req.query.userId || '').trim();
    const isAdminQuery = req.query.admin === '1' && (
      String(req.headers['x-actor-email'] || '').toLowerCase() === ADMIN_EMAIL ||
      req.headers['x-admin-role'] === 'admin'
    );

    const allOrders = Array.from(ordersStore.values()).sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );

    if (isAdminQuery) {
      res.json({ orders: allOrders });
      return;
    }

    if (!userId) {
      res.json({ orders: [] });
      return;
    }

    res.json({
      orders: allOrders.filter(
        (o) => o.userId === userId || o.orderId === 'NXT-2026-8841'
      ),
    });
  });

  // 8. Admin: Update Order Status / Manual Fulfilment / Refund / Retry MooGold Status
  app.post('/api/admin/orders/:orderId/action', requireAdminHeader, async (req: Request, res: Response) => {
    const orderId = String(req.params.orderId || '').trim();
    const action = String(req.body?.action || '').trim();
    const adminNote = String(req.body?.note || '').trim();
    const order = ordersStore.get(orderId);

    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }

    const nowIso = new Date().toISOString();

    if (action === 'CHECK_MOOGOLD_STATUS') {
      const statusCheck = await checkMooGoldOrderDeliveryStatus({
        moogoldOrderId: order.moogoldOrderId || order.orderId,
        partnerOrderId: order.orderId,
      });
      order.deliveryNote = `${statusCheck.message}${adminNote ? ` — ${adminNote}` : ''}`;
      if (canTransitionOrderStatus(order.orderStatus, statusCheck.mappedOrderStatus, true)) {
        order.orderStatus = statusCheck.mappedOrderStatus;
      }
      order.updatedAt = nowIso;
      order.auditTrail?.push({
        timestamp: nowIso,
        status: order.orderStatus,
        actor: 'admin:moogold_status_check',
        note: order.deliveryNote,
      });
      res.json({ order, statusCheck });
      return;
    }

    const targetStatus = action as OrderLifecycleStatus;
    if (!canTransitionOrderStatus(order.orderStatus, targetStatus, true)) {
      res.status(400).json({
        error: `Cannot transition order from ${order.orderStatus} to ${targetStatus}.`,
      });
      return;
    }

    order.orderStatus = targetStatus;
    if (targetStatus === 'REFUNDED') {
      order.paymentStatus = 'REFUNDED';
    }
    order.updatedAt = nowIso;
    order.deliveryNote =
      adminNote ||
      (targetStatus === 'COMPLETED'
        ? 'Manually fulfilled and verified by administrator.'
        : targetStatus === 'REFUNDED'
        ? 'Refund approved and processed to customer payment source.'
        : `Order status updated to ${targetStatus} by administrator.`);

    order.auditTrail?.push({
      timestamp: nowIso,
      status: targetStatus,
      actor: 'admin:manual_control',
      note: order.deliveryNote,
    });

    auditLogsStore.unshift({
      logId: `audit_${Date.now()}`,
      actorUid: 'admin',
      action: `ADMIN_SET_${targetStatus}`,
      targetId: order.orderId,
      details: order.deliveryNote,
      createdAt: nowIso,
    });

    res.json({ order });
  });

  // 9. Admin: Update Package Pricing, Margin & MooGold Variation Mapping
  app.post('/api/admin/packages/:packageId/update', requireAdminHeader, (req: Request, res: Response) => {
    const packageId = String(req.params.packageId || '').trim();
    const pkg = packagesStore.get(packageId);
    if (!pkg) {
      res.status(404).json({ error: 'Package not found.' });
      return;
    }

    const supplierPriceInr = roundInr(Number(req.body?.supplierPriceInr ?? pkg.supplierPriceInr));
    const sellingPriceInr = roundInr(Number(req.body?.sellingPriceInr ?? pkg.sellingPriceInr));
    const originalPriceInr = roundInr(
      Math.max(sellingPriceInr, Number(req.body?.originalPriceInr ?? pkg.originalPriceInr))
    );
    const moogoldVariationId = String(req.body?.moogoldVariationId ?? pkg.moogoldVariationId).trim();
    const inStock = Boolean(req.body?.inStock ?? pkg.inStock);
    const enabled = Boolean(req.body?.enabled ?? pkg.enabled);

    if (supplierPriceInr < 0 || sellingPriceInr <= 0) {
      res.status(400).json({ error: 'Selling price must be greater than ₹0.' });
      return;
    }

    pkg.supplierPriceInr = supplierPriceInr;
    pkg.sellingPriceInr = sellingPriceInr;
    pkg.originalPriceInr = originalPriceInr;
    pkg.moogoldVariationId = moogoldVariationId;
    pkg.inStock = inStock;
    pkg.enabled = enabled;
    pkg.updatedAt = new Date().toISOString();

    const metrics = calculateProfitMetrics(pkg.supplierPriceInr, pkg.sellingPriceInr);
    auditLogsStore.unshift({
      logId: `audit_${Date.now()}`,
      actorUid: 'admin',
      action: 'UPDATE_PACKAGE_PRICING',
      targetId: pkg.id,
      details: `Updated ${pkg.name}: Supplier ₹${pkg.supplierPriceInr} -> Selling ₹${pkg.sellingPriceInr} (Margin ₹${metrics.grossMarginInr} / ${metrics.marginPercentage}%)`,
      createdAt: pkg.updatedAt,
    });

    res.json({ package: pkg, metrics });
  });

  // 10. Admin: Create or Toggle Coupon
  app.post('/api/admin/coupons/upsert', requireAdminHeader, (req: Request, res: Response) => {
    const code = String(req.body?.code || '').trim().toUpperCase();
    const description = String(req.body?.description || '').trim();
    const discountType = req.body?.discountType === 'FIXED_INR' ? 'FIXED_INR' : 'PERCENTAGE';
    const discountValue = Number(req.body?.discountValue || 0);
    const minOrderInr = Number(req.body?.minOrderInr || 0);
    const maxDiscountInr = Number(req.body?.maxDiscountInr || 100);
    const active = Boolean(req.body?.active ?? true);

    if (!/^[A-Z0-9_-]{3,24}$/.test(code) || discountValue <= 0) {
      res.status(400).json({ error: 'Valid uppercase coupon code and positive discount value required.' });
      return;
    }

    const coupon: CouponConfig = {
      code,
      description: description || `${discountType === 'PERCENTAGE' ? `${discountValue}%` : `₹${discountValue}`} off orders above ₹${minOrderInr}`,
      discountType,
      discountValue,
      minOrderInr,
      maxDiscountInr,
      active,
      updatedAt: new Date().toISOString(),
    };

    couponsStore.set(code, coupon);
    res.json({ coupon });
  });

  // 11. Admin: MooGold Wholesaler Status, Live Product Sync & Audit Logs
  app.get('/api/admin/moogold/diagnostics', requireAdminHeader, async (_req: Request, res: Response) => {
    const supplierStatus = await checkMooGoldSupplierStatus();
    res.json({
      supplierStatus,
      razorpayConfigured: isRazorpayLiveConfigured(),
      apiLogs: getMooGoldApiLogs(),
      auditLogs: auditLogsStore.slice(0, 50),
    });
  });

  app.post('/api/admin/moogold/sync-product', requireAdminHeader, async (req: Request, res: Response) => {
    const moogoldProductId = String(req.body?.moogoldProductId || '').trim();
    const detail = await fetchMooGoldProductDetail(moogoldProductId);
    res.json(detail);
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NexusTopUp server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
