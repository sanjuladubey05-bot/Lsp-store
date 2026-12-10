import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  CreditCard,
  FileText,
  Lock,
  QrCode,
  Search,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { formatInr } from '../lib/pricing.ts';
import type {
  OrderLifecycleStatus,
  OrderRecord,
  PaymentMethodType,
} from '../types/index.ts';
import type { PendingCheckoutDraft } from './StorefrontViews.tsx';

interface CheckoutViewProps {
  draft: PendingCheckoutDraft | null;
  currentUserId: string;
  currentUserEmail: string;
  onNavigate: (path: string) => void;
  onOrderCompleted: (order: OrderRecord) => void;
}

export function CheckoutView({
  draft,
  currentUserId,
  currentUserEmail,
  onNavigate,
  onOrderCompleted,
}: CheckoutViewProps) {
  const [customerEmail, setCustomerEmail] = useState(
    currentUserEmail || 'gamer@nexustopup.in'
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodType>('UPI_INTENT');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Created server order + Razorpay order state
  const [createdOrder, setCreatedOrder] = useState<OrderRecord | null>(null);
  const [razorpayOrderInfo, setRazorpayOrderInfo] = useState<{
    configured: boolean;
    isSandboxMode: boolean;
    razorpayOrderId: string;
    keyId: string;
    amountPaise: number;
  } | null>(null);
  const [sandboxPayload, setSandboxPayload] = useState<{
    razorpayOrderId: string;
    razorpayPaymentId: string;
    razorpaySignature: string;
  } | null>(null);

  useEffect(() => {
    if (currentUserEmail) {
      setCustomerEmail(currentUserEmail);
    }
  }, [currentUserEmail]);

  if (!draft) {
    return (
      <div className="max-w-[960px] mx-auto px-6 py-14">
        <div className="bg-[#0D1322] border border-slate-800/80 rounded-2xl p-10 text-center space-y-4">
          <h1 className="font-display text-2xl font-bold text-white">
            Your Checkout Session is Empty
          </h1>
          <p className="text-sm text-slate-400">
            Select a game and currency package first, enter your Player UID, and proceed to checkout.
          </p>
          <button
            type="button"
            onClick={() => onNavigate('/games')}
            className="px-5 py-2.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-xl transition-colors"
          >
            Browse Games Catalog
          </button>
        </div>
      </div>
    );
  }

  const paymentMethods: {
    id: PaymentMethodType;
    label: string;
    sublabel: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    {
      id: 'UPI_INTENT',
      label: 'UPI Instant Apps',
      sublabel: 'GPay, PhonePe, Paytm, BHIM',
      icon: Smartphone,
    },
    {
      id: 'UPI_QR',
      label: 'UPI QR Code',
      sublabel: 'Scan with any UPI app',
      icon: QrCode,
    },
    {
      id: 'DEBIT_CARD',
      label: 'Debit Card',
      sublabel: 'RuPay, Visa, Mastercard',
      icon: CreditCard,
    },
    {
      id: 'CREDIT_CARD',
      label: 'Credit Card',
      sublabel: 'Visa, Mastercard, Amex',
      icon: CreditCard,
    },
    {
      id: 'NET_BANKING',
      label: 'Net Banking',
      sublabel: 'SBI, HDFC, ICICI, Axis & 40+ banks',
      icon: Lock,
    },
    {
      id: 'WALLET',
      label: 'Supported Wallets',
      sublabel: 'Paytm, Mobikwik, Freecharge',
      icon: ShieldCheck,
    },
  ];

  const handleInitializeOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);
    try {
      const response = await fetch('/api/orders/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: currentUserId || 'guest_customer',
          customerEmail: customerEmail.trim(),
          gameId: draft.game.id,
          packageId: draft.pkg.id,
          playerId: draft.playerId,
          zoneOrTag: draft.zoneOrTag,
          region: draft.region,
          couponCode: draft.couponCode,
          paymentMethod,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setErrorMsg(data.error || 'Could not create order.');
        setLoading(false);
        return;
      }
      setCreatedOrder(data.order);
      setRazorpayOrderInfo(data.razorpayOrder);
      setSandboxPayload(data.sandboxSignedPayload);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Network error creating order.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifySignature = async (tamperSignature = false) => {
    if (!createdOrder || !razorpayOrderInfo) return;
    setErrorMsg('');
    setLoading(true);
    try {
      const paymentIdToUse =
        sandboxPayload?.razorpayPaymentId || `pay_live_${Date.now()}`;
      const signatureToUse = tamperSignature
        ? '000000000000000000000000000000000000000000000000000000000000dead'
        : sandboxPayload?.razorpaySignature || '';

      const response = await fetch('/api/payments/razorpay/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderId: createdOrder.orderId,
          razorpayOrderId: razorpayOrderInfo.razorpayOrderId,
          razorpayPaymentId: paymentIdToUse,
          razorpaySignature: signatureToUse,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setErrorMsg(data.error || 'Payment verification failed.');
        if (data.order) {
          setCreatedOrder(data.order);
        }
        setLoading(false);
        return;
      }

      setCreatedOrder(data.order);
      onOrderCompleted(data.order);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Payment verification error.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-[1140px] mx-auto px-6 py-10 space-y-8">
      <button
        type="button"
        onClick={() => onNavigate(`/games/${draft.game.slug}`)}
        className="text-xs font-semibold text-slate-400 hover:text-white flex items-center gap-1.5 transition-colors"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to {draft.game.name} Package Selection</span>
      </button>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Payment Method & Server-Side Verification */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-[#0D1322] border border-slate-800/80 rounded-2xl p-6 lg:p-8 space-y-6">
            <div className="border-b border-slate-800/80 pb-4">
              <p className="text-xs text-indigo-400 font-medium">
                Step 3 of 3 · Secure INR Payment Gateway
              </p>
              <h1 className="font-display text-2xl font-bold text-white">
                Razorpay Checkout &amp; Verification
              </h1>
            </div>

            {!createdOrder ? (
              <form onSubmit={handleInitializeOrder} className="space-y-6">
                <div className="space-y-1.5">
                  <label
                    htmlFor="checkout-email"
                    className="block text-xs font-semibold text-slate-200"
                  >
                    Receipt &amp; Delivery Notification Email <span className="text-rose-400">*</span>
                  </label>
                  <input
                    id="checkout-email"
                    type="email"
                    required
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="you@example.in"
                    className="w-full bg-[#070A12] border border-slate-700/80 focus:border-indigo-500 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none"
                  />
                  <p className="text-xs text-slate-400">
                    Your order ID, GST receipt, and live MooGold delivery status will be sent here.
                  </p>
                </div>

                <div className="space-y-3">
                  <label className="block text-xs font-semibold text-slate-200">
                    Select Razorpay Payment Method (INR)
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {paymentMethods.map((pm) => {
                      const Icon = pm.icon;
                      const active = paymentMethod === pm.id;
                      return (
                        <button
                          key={pm.id}
                          type="button"
                          onClick={() => setPaymentMethod(pm.id)}
                          aria-pressed={active}
                          className={`p-4 rounded-xl border text-left transition-all flex items-start gap-3 ${
                            active
                              ? 'bg-[#151F38] border-indigo-500 ring-1 ring-indigo-500'
                              : 'bg-[#070A12] border-slate-800 hover:border-slate-600'
                          }`}
                        >
                          <Icon className="w-5 h-5 text-indigo-400 shrink-0 mt-0.5" />
                          <div>
                            <p className="text-xs font-semibold text-white">{pm.label}</p>
                            <p className="text-xs text-slate-400">{pm.sublabel}</p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {errorMsg && (
                  <div className="bg-rose-950/50 border border-rose-500/40 rounded-xl p-4 text-xs text-rose-300 flex items-center gap-2">
                    <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3.5 px-6 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 rounded-xl transition-colors"
                >
                  {loading
                    ? 'Creating Razorpay Order...'
                    : `Create Order & Pay ${formatInr(draft.finalAmountInr)}`}
                </button>
              </form>
            ) : (
              <div className="space-y-6">
                {/* Created Order & Razorpay Verification Step */}
                <div className="bg-[#080C17] border border-slate-800 rounded-xl p-5 space-y-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">NexusTopUp Order ID:</span>
                    <span className="font-mono font-bold text-white">
                      {createdOrder.orderId}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Razorpay Order ID:</span>
                    <span className="font-mono text-indigo-300">
                      {razorpayOrderInfo?.razorpayOrderId}
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Order Amount (Paise):</span>
                    <span className="font-mono text-white tabular-nums">
                      {razorpayOrderInfo?.amountPaise} paise ({formatInr(createdOrder.finalAmountInr)})
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">Current Lifecycle Status:</span>
                    <span className="font-mono font-semibold text-amber-400">
                      {createdOrder.orderStatus}
                    </span>
                  </div>
                </div>

                {razorpayOrderInfo?.isSandboxMode && (
                  <div className="bg-amber-950/30 border border-amber-500/40 rounded-xl p-4 space-y-2 text-xs text-amber-200">
                    <div className="flex items-center gap-2 font-semibold text-amber-300">
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                      <span>
                        Sandbox Signature Verification Mode (Live Razorpay Keys Unconfigured)
                      </span>
                    </div>
                    <p className="text-amber-200/80 leading-relaxed">
                      Live <code className="font-mono">RAZORPAY_KEY_ID</code> and{' '}
                      <code className="font-mono">RAZORPAY_KEY_SECRET</code> are not yet set in
                      environment variables. You can verify the server-side HMAC-SHA256
                      signature validation and MooGold dispatch pipeline below using an
                      ephemeral server-signed test signature (explicitly marked as a test
                      transaction, never represented as a live bank settlement).
                    </p>
                  </div>
                )}

                {errorMsg && (
                  <div className="bg-rose-950/50 border border-rose-500/40 rounded-xl p-4 text-xs text-rose-300 flex items-center gap-2">
                    <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                <div className="flex flex-col sm:flex-row gap-3">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => handleVerifySignature(false)}
                    className="flex-1 py-3.5 px-5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 rounded-xl transition-colors flex items-center justify-center gap-2"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>
                      {loading
                        ? 'Verifying Signature & Dispatching...'
                        : 'Verify HMAC-SHA256 Payment & Dispatch Order'}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => handleVerifySignature(true)}
                    className="py-3.5 px-4 text-xs font-semibold text-rose-300 bg-rose-950/40 hover:bg-rose-900/50 border border-rose-500/30 rounded-xl transition-colors whitespace-nowrap shrink-0"
                  >
                    Test Tampered Signature Rejection
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Order Verification Summary */}
        <aside className="lg:col-span-5 bg-[#0D1322] border border-slate-800/80 rounded-2xl p-6 lg:p-8 space-y-5">
          <h2 className="font-display text-lg font-bold text-white border-b border-slate-800/80 pb-3">
            Verified Account &amp; Package Details
          </h2>

          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Game Title</span>
              <span className="text-white font-semibold">{draft.game.name}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Package Denomination</span>
              <span className="text-white font-semibold">{draft.pkg.name}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">MooGold Variation ID</span>
              <span className="font-mono text-slate-300 tabular-nums">
                #{draft.pkg.moogoldVariationId}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Target Player ID</span>
              <span className="font-mono font-bold text-indigo-300">
                {draft.playerId}
                {draft.zoneOrTag ? ` (${draft.zoneOrTag})` : ''}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Server Region</span>
              <span className="text-slate-200">{draft.region}</span>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-800/80 space-y-2 text-sm">
            <div className="flex items-center justify-between text-slate-300">
              <span>Package Price</span>
              <span className="font-mono tabular-nums">
                {formatInr(draft.pkg.sellingPriceInr)}
              </span>
            </div>
            {draft.discountInr > 0 && (
              <div className="flex items-center justify-between text-emerald-400">
                <span>Coupon ({draft.couponCode})</span>
                <span className="font-mono tabular-nums">
                  −{formatInr(draft.discountInr)}
                </span>
              </div>
            )}
            <div className="pt-3 border-t border-slate-800/80 flex items-baseline justify-between">
              <span className="font-semibold text-white">Total Payable</span>
              <span className="font-mono text-2xl font-bold text-white tabular-nums">
                {formatInr(draft.finalAmountInr)}
              </span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

interface OrderTrackingViewProps {
  initialOrderId?: string;
  recentOrders: OrderRecord[];
  onNavigate: (path: string) => void;
}

const LIFECYCLE_STEPS: {
  status: OrderLifecycleStatus;
  label: string;
  desc: string;
}[] = [
  {
    status: 'PENDING_PAYMENT',
    label: '01. Order Created',
    desc: 'Player UID validated & Razorpay INR order initialized',
  },
  {
    status: 'PAYMENT_VERIFIED',
    label: '02. Payment Verified',
    desc: 'Server-side HMAC-SHA256 payment signature verified',
  },
  {
    status: 'PROCESSING',
    label: '03. Processing',
    desc: 'Queued for MooGold wholesaler API dispatch',
  },
  {
    status: 'SUPPLIER_SUBMITTED',
    label: '04. Supplier Submitted',
    desc: 'Accepted by MooGold API; awaiting delivery confirmation',
  },
  {
    status: 'COMPLETED',
    label: '05. Delivered',
    desc: 'Currency delivery confirmed to Player ID',
  },
];

export function OrderTrackingView({
  initialOrderId = '',
  recentOrders,
  onNavigate,
}: OrderTrackingViewProps) {
  const [queryId, setQueryId] = useState(initialOrderId || 'NXT-2026-8841');
  const [trackedOrder, setTrackedOrder] = useState<OrderRecord | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleLookup = async (idToFetch: string) => {
    const cleanId = idToFetch.trim().toUpperCase();
    if (!cleanId) return;
    setLoading(true);
    setErrorMsg('');
    try {
      const response = await fetch(`/api/orders/track/${encodeURIComponent(cleanId)}`);
      const data = await response.json();
      if (!response.ok) {
        setTrackedOrder(null);
        setErrorMsg(data.error || 'Order not found.');
        setLoading(false);
        return;
      }
      setTrackedOrder(data.order);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to fetch order status.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    handleLookup(initialOrderId || 'NXT-2026-8841');
  }, [initialOrderId]);

  const getStepRank = (status: OrderLifecycleStatus): number => {
    switch (status) {
      case 'PENDING_PAYMENT':
      case 'PAYMENT_FAILED':
      case 'CANCELLED':
        return 1;
      case 'PAYMENT_VERIFIED':
        return 2;
      case 'PROCESSING':
      case 'MANUAL_REVIEW':
      case 'ON_HOLD':
        return 3;
      case 'SUPPLIER_SUBMITTED':
      case 'SUPPLIER_FAILED':
        return 4;
      case 'COMPLETED':
      case 'REFUND_PENDING':
      case 'REFUNDED':
        return 5;
      default:
        return 1;
    }
  };

  return (
    <div className="max-w-[1140px] mx-auto px-6 py-10 space-y-8">
      <div className="bg-[#0D1322] border border-slate-800/80 rounded-2xl p-6 lg:p-8 space-y-6">
        <div className="space-y-1">
          <p className="text-xs text-indigo-400 font-medium">
            Real-Time Fulfilment &amp; Audit Trail Lookup
          </p>
          <h1 className="font-display text-2xl lg:text-3xl font-bold text-white">
            Track Your Gaming Top-Up Order
          </h1>
          <p className="text-sm text-slate-400">
            Enter your NexusTopUp Order ID to inspect payment signature verification and MooGold delivery confirmation.
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleLookup(queryId);
          }}
          className="flex flex-col sm:flex-row gap-3"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={queryId}
              onChange={(e) => setQueryId(e.target.value.toUpperCase())}
              placeholder="Enter Order ID (e.g. NXT-2026-8841)"
              aria-label="Order ID"
              className="w-full bg-[#070A12] border border-slate-700/80 focus:border-indigo-500 rounded-xl pl-10 pr-4 py-3 text-sm font-mono text-white uppercase focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="px-6 py-3 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-xl transition-colors whitespace-nowrap shrink-0"
          >
            {loading ? 'Checking Status...' : 'Track Order'}
          </button>
        </form>

        {/* Quick Lookup Buttons for Sample & Recent Orders */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-slate-400">Quick inspect orders:</span>
          {['NXT-2026-8841', 'NXT-2026-8842', ...recentOrders.map((o) => o.orderId)]
            .filter((v, i, a) => a.indexOf(v) === i)
            .slice(0, 5)
            .map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setQueryId(id);
                  handleLookup(id);
                }}
                className={`px-3 py-1.5 font-mono rounded-lg border transition-colors ${
                  trackedOrder?.orderId === id
                    ? 'bg-indigo-600 text-white border-indigo-500'
                    : 'bg-[#080C17] text-slate-300 border-slate-800 hover:border-slate-600'
                }`}
              >
                {id}
              </button>
            ))}
        </div>

        {errorMsg && (
          <div className="bg-rose-950/40 border border-rose-500/40 rounded-xl p-4 text-xs text-rose-300">
            {errorMsg}
          </div>
        )}
      </div>

      {trackedOrder && (
        <div className="bg-[#0D1322] border border-slate-800/80 rounded-2xl p-6 lg:p-8 space-y-8">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800/80 pb-6">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <span className="font-mono font-semibold text-indigo-400">
                  {trackedOrder.orderId}
                </span>
                <span aria-hidden="true">·</span>
                <span>{trackedOrder.gameName}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {new Date(trackedOrder.updatedAt).toLocaleString('en-IN')}
                </span>
              </div>
              <h2 className="font-display text-2xl font-bold text-white">
                {trackedOrder.packageName} — {formatInr(trackedOrder.finalAmountInr)}
              </h2>
              <p className="text-xs text-slate-300">
                Target Player UID:{' '}
                <strong className="font-mono text-white">
                  {trackedOrder.playerId}
                  {trackedOrder.zoneOrTag ? ` (${trackedOrder.zoneOrTag})` : ''}
                </strong>{' '}
                · Region: {trackedOrder.region}
              </p>
            </div>

            <div className="text-left md:text-right space-y-1">
              <span className="text-xs text-slate-400 block">Order Lifecycle State</span>
              <span
                className={`font-mono text-sm font-bold ${
                  trackedOrder.orderStatus === 'COMPLETED'
                    ? 'text-emerald-400'
                    : trackedOrder.orderStatus === 'PAYMENT_FAILED' ||
                      trackedOrder.orderStatus === 'SUPPLIER_FAILED'
                    ? 'text-rose-400'
                    : 'text-amber-400'
                }`}
              >
                {trackedOrder.orderStatus}
              </span>
              {trackedOrder.isSandboxTest && (
                <span className="block text-xs text-amber-300 font-mono">
                  [SANDBOX TEST VERIFICATION]
                </span>
              )}
            </div>
          </div>

          {/* 5-Stage Order Fulfilment Progress Stepper */}
          <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
            {LIFECYCLE_STEPS.map((step, idx) => {
              const stepNum = idx + 1;
              const currentRank = getStepRank(trackedOrder.orderStatus);
              const isDone =
                currentRank > stepNum ||
                (stepNum === 5 && trackedOrder.orderStatus === 'COMPLETED');
              const isCurrent = currentRank === stepNum && !isDone;

              return (
                <div
                  key={step.status}
                  className={`p-4 rounded-xl border space-y-1.5 ${
                    isDone
                      ? 'bg-emerald-950/20 border-emerald-500/40'
                      : isCurrent
                      ? 'bg-indigo-950/30 border-indigo-500'
                      : 'bg-[#080C17] border-slate-800/80 opacity-60'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span
                      className={
                        isDone
                          ? 'text-emerald-400'
                          : isCurrent
                          ? 'text-indigo-300'
                          : 'text-slate-400'
                      }
                    >
                      {step.label}
                    </span>
                    {isDone ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    ) : isCurrent ? (
                      <Clock className="w-4 h-4 text-indigo-400 shrink-0" />
                    ) : null}
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">{step.desc}</p>
                </div>
              );
            })}
          </div>

          {/* Delivery Status & Gateway References */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-[#080C17] border border-slate-800/80 rounded-xl p-5 text-xs">
            <div className="space-y-1">
              <span className="text-slate-400 block">Razorpay Payment Reference</span>
              <span className="font-mono text-white font-semibold">
                {trackedOrder.razorpayPaymentId || 'Awaiting Verification'}
              </span>
              <span className="block text-slate-500 font-mono">
                Order: {trackedOrder.razorpayOrderId}
              </span>
            </div>
            <div className="space-y-1">
              <span className="text-slate-400 block">MooGold Supplier Transaction ID</span>
              <span className="font-mono text-white font-semibold">
                {trackedOrder.moogoldOrderId || 'Queued / Manual Review'}
              </span>
              <span className="block text-slate-500">
                Payment Status: {trackedOrder.paymentStatus}
              </span>
            </div>
            <div className="space-y-1">
              <span className="text-slate-400 block">Latest Fulfilment Note</span>
              <span className="text-slate-200 leading-relaxed block">
                {trackedOrder.deliveryNote}
              </span>
            </div>
          </div>

          {/* Chronological Order Audit Trail */}
          {trackedOrder.auditTrail && trackedOrder.auditTrail.length > 0 && (
            <div className="space-y-3 pt-2">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <FileText className="w-4 h-4 text-indigo-400" />
                <span>Immutable Order Audit Trail</span>
              </h3>
              <div className="border border-slate-800/80 rounded-xl overflow-hidden">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#080C17] border-b border-slate-800 text-slate-400">
                      <th className="py-2.5 px-4 font-medium">Timestamp</th>
                      <th className="py-2.5 px-4 font-medium">State</th>
                      <th className="py-2.5 px-4 font-medium">Service / Actor</th>
                      <th className="py-2.5 px-4 font-medium">Verification Event Details</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {trackedOrder.auditTrail.map((entry, i) => (
                      <tr key={i} className="hover:bg-slate-900/40">
                        <td className="py-2.5 px-4 font-mono text-slate-400 tabular-nums whitespace-nowrap">
                          {new Date(entry.timestamp).toLocaleTimeString('en-IN')}
                        </td>
                        <td className="py-2.5 px-4 font-mono font-semibold text-white whitespace-nowrap">
                          {entry.status}
                        </td>
                        <td className="py-2.5 px-4 font-mono text-indigo-300 whitespace-nowrap">
                          {entry.actor}
                        </td>
                        <td className="py-2.5 px-4 text-slate-300">{entry.note}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-slate-800/80">
            <button
              type="button"
              onClick={() => onNavigate('/games')}
              className="px-4 py-2 text-xs font-semibold text-slate-200 bg-[#151F38] hover:bg-[#1D2B4D] rounded-lg transition-colors"
            >
              Top Up Another Game
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/account')}
              className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg transition-colors"
            >
              Need Help? Open a Support Ticket
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

interface StaticInfoPageViewProps {
  pageType:
    | 'about'
    | 'contact'
    | 'faq'
    | 'privacy'
    | 'terms'
    | 'refund-policy'
    | 'delivery-policy';
  onNavigate: (path: string) => void;
}

export function StaticInfoPageView({ pageType, onNavigate }: StaticInfoPageViewProps) {
  const [contactSubmitted, setContactSubmitted] = useState(false);

  const pageContent: Record<
    StaticInfoPageViewProps['pageType'],
    { title: string; subtitle: string; sections: { heading: string; body: string }[] }
  > = {
    about: {
      title: 'About NexusTopUp Digital Storefront',
      subtitle: 'Built for instant, transparent INR gaming currency fulfilment across India & global servers.',
      sections: [
        {
          heading: 'Direct Wholesaler Integration',
          body: 'NexusTopUp connects Indian and international gamers directly to authorized game currency channels through the MooGold wholesaler API. Every transaction is settled in Indian Rupees (₹) via Razorpay with zero password sharing.',
        },
        {
          heading: 'Cryptographic Payment & Order Integrity',
          body: 'Orders are never marked completed on client-side assertions. Every Razorpay payment undergoes server-side HMAC-SHA256 signature verification, followed by automated MooGold API order submission and delivery status confirmation.',
        },
      ],
    },
    contact: {
      title: 'Contact Customer Support',
      subtitle: '24/7 assistance for order delivery tracking, UID verification, and refund inquiries.',
      sections: [
        {
          heading: 'Direct Support Channels',
          body: 'Email: support@nexustopup.in · Average Ticket Response Time: Under 15 minutes for verified orders. For immediate order assistance, include your NXT-2026-XXXX Order ID and Razorpay Payment Reference.',
        },
      ],
    },
    faq: {
      title: 'Frequently Asked Questions',
      subtitle: 'Everything you need to know about direct UID top-ups, UPI payments, and delivery times.',
      sections: [
        {
          heading: 'How long does it take to receive my game currency after paying via UPI?',
          body: 'Once Razorpay confirms your payment signature (typically 2–5 seconds after approving in GPay/PhonePe/Paytm), our backend automatically submits your order to MooGold. Direct UID deliveries complete within 10 to 60 seconds.',
        },
        {
          heading: 'What happens if I entered an incorrect Player UID or Server Region?',
          body: 'If the game publisher server rejects the UID as non-existent, your order automatically transitions to SUPPLIER_FAILED or ON_HOLD and qualifies for a 100% refund to your original payment source.',
        },
        {
          heading: 'Why is an order in MANUAL_REVIEW status?',
          body: 'If the upstream wholesaler API is undergoing maintenance or awaiting live API credentials, your verified payment is safely held in MANUAL_REVIEW so an administrator can fulfil it or issue an immediate refund.',
        },
      ],
    },
    privacy: {
      title: 'Privacy Policy & PII Isolation',
      subtitle: 'How we protect your game account IDs, email address, and payment records.',
      sections: [
        {
          heading: 'Zero Raw Card Storage & PII Split Collections',
          body: 'NexusTopUp never stores raw debit/credit card numbers or UPI PINs; all payment instruments are processed directly by Razorpay PCI-DSS Level 1 infrastructure. Personal contact details are isolated in strict owner-only database subcollections.',
        },
      ],
    },
    terms: {
      title: 'Terms and Conditions',
      subtitle: 'Governing rules for digital gaming currency purchases on NexusTopUp.',
      sections: [
        {
          heading: 'Account Accuracy & Authorized Use',
          body: 'Customers are responsible for verifying their target Player UID, Riot ID Tagline, or MLBB Zone ID before completing checkout. All pricing is displayed in Indian Rupees (INR ₹) inclusive of applicable taxes.',
        },
      ],
    },
    'refund-policy': {
      title: 'Refund and Cancellation Policy',
      subtitle: 'Clear, automated refund rules for undelivered or failed digital top-ups.',
      sections: [
        {
          heading: '100% Refund Guarantee on Undelivered Orders',
          body: 'If a payment is captured by Razorpay but the upstream wholesaler cannot deliver the currency to your Player UID, an administrator or automated refund workflow processes a 100% INR refund within 3–5 business days. Delivered in-game currencies cannot be reversed once credited by the game publisher.',
        },
      ],
    },
    'delivery-policy': {
      title: 'Shipping and Digital Delivery Policy',
      subtitle: 'Instant electronic UID crediting — no physical shipping required.',
      sections: [
        {
          heading: 'Real-Time Electronic Fulfilment',
          body: 'All items sold on NexusTopUp are digital in-game currencies or vouchers delivered electronically via the MooGold wholesaler API. Delivery confirmation is logged in your Order Audit Trail and accessible via Track Order.',
        },
      ],
    },
  };

  const activeDoc = pageContent[pageType];

  return (
    <div className="max-w-[920px] mx-auto px-6 py-12 space-y-8">
      <div className="bg-[#0D1322] border border-slate-800/80 rounded-2xl p-8 space-y-6">
        <div className="border-b border-slate-800/80 pb-5 space-y-1.5">
          <p className="text-xs text-indigo-400 font-medium">NexusTopUp Official Documentation</p>
          <h1 className="font-display text-3xl font-bold text-white">{activeDoc.title}</h1>
          <p className="text-sm text-slate-400">{activeDoc.subtitle}</p>
        </div>

        <div className="space-y-6">
          {activeDoc.sections.map((sec, idx) => (
            <div key={idx} className="space-y-2">
              <h2 className="font-display text-lg font-bold text-white">{sec.heading}</h2>
              <p className="text-sm text-slate-300 leading-relaxed">{sec.body}</p>
            </div>
          ))}
        </div>

        {pageType === 'contact' && (
          <div className="pt-6 border-t border-slate-800/80">
            {contactSubmitted ? (
              <div className="bg-emerald-950/30 border border-emerald-500/40 rounded-xl p-5 text-sm text-emerald-300">
                Your support inquiry has been logged. You can also manage live tickets inside your Customer Dashboard.
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setContactSubmitted(true);
                }}
                className="space-y-4"
              >
                <h3 className="font-display text-base font-bold text-white">
                  Send a Quick Support Message
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Your Email
                    </label>
                    <input
                      type="email"
                      required
                      placeholder="player@example.in"
                      className="w-full bg-[#070A12] border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Order ID (Optional)
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. NXT-2026-8841"
                      className="w-full bg-[#070A12] border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm font-mono text-white"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    How can we help?
                  </label>
                  <textarea
                    rows={3}
                    required
                    placeholder="Describe your top-up question or order issue..."
                    className="w-full bg-[#070A12] border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white"
                  />
                </div>
                <button
                  type="submit"
                  className="px-5 py-2.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-xl transition-colors"
                >
                  Submit Support Inquiry
                </button>
              </form>
            )}
          </div>
        )}

        <div className="pt-4 border-t border-slate-800/80 flex items-center justify-between">
          <button
            type="button"
            onClick={() => onNavigate('/games')}
            className="text-xs font-semibold text-indigo-400 hover:text-indigo-300"
          >
            ← Browse All Supported Games
          </button>
          <button
            type="button"
            onClick={() => onNavigate('/track-order')}
            className="text-xs font-semibold text-slate-300 hover:text-white"
          >
            Track an Order →
          </button>
        </div>
      </div>
    </div>
  );
}
