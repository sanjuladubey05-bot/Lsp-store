import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  DollarSign,
  Package,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Tag,
} from 'lucide-react';
import { calculateProfitMetrics, formatInr } from '../lib/pricing.ts';
import type {
  AuditLogRecord,
  CouponConfig,
  GameCatalogueItem,
  GamePackageItem,
  OrderRecord,
} from '../types/index.ts';

interface AdminDashboardViewProps {
  games: GameCatalogueItem[];
  packages: GamePackageItem[];
  coupons: CouponConfig[];
  orders: OrderRecord[];
  actorEmail: string;
  onRefreshData: () => Promise<void>;
  onInspectOrder: (orderId: string) => void;
}

export function AdminDashboardView({
  games,
  packages,
  coupons,
  orders,
  actorEmail,
  onRefreshData,
  onInspectOrder,
}: AdminDashboardViewProps) {
  const [activeSection, setActiveSection] = useState<
    'overview' | 'orders' | 'pricing' | 'moogold' | 'coupons'
  >('overview');

  const [orderSearch, setOrderSearch] = useState('');
  const [orderFilterStatus, setOrderFilterStatus] = useState<string>('ALL');
  const [actionFeedback, setActionFeedback] = useState('');
  const [busyId, setBusyId] = useState('');

  // Package Pricing Inline Editor State
  const [editingPkgId, setEditingPkgId] = useState<string>('');
  const [editSupplierPrice, setEditSupplierPrice] = useState<string>('');
  const [editSellingPrice, setEditSellingPrice] = useState<string>('');
  const [editVariationId, setEditVariationId] = useState<string>('');

  // MooGold Diagnostics State
  const [diagnostics, setDiagnostics] = useState<{
    supplierStatus?: {
      configured: boolean;
      connected: boolean;
      statusLabel: string;
      balanceCurrency?: string;
      balanceAmount?: string;
      message: string;
    };
    razorpayConfigured?: boolean;
    apiLogs?: {
      id: string;
      timestamp: string;
      endpoint: string;
      partnerOrderId?: string;
      httpStatus: number;
      outcome: string;
      sanitizedSummary: string;
    }[];
    auditLogs?: AuditLogRecord[];
  } | null>(null);
  const [diagLoading, setDiagLoading] = useState(false);

  // New Coupon State
  const [newCouponCode, setNewCouponCode] = useState('');
  const [newCouponType, setNewCouponType] = useState<'PERCENTAGE' | 'FIXED_INR'>('PERCENTAGE');
  const [newCouponVal, setNewCouponVal] = useState('15');
  const [newCouponMin, setNewCouponMin] = useState('500');
  const [newCouponMax, setNewCouponMax] = useState('200');

  const adminHeaders = useMemo(
    () => ({
      'Content-Type': 'application/json',
      'x-actor-email': actorEmail || 'sanjuladubey05@gmail.com',
      'x-admin-role': 'admin',
    }),
    [actorEmail]
  );

  const loadDiagnostics = async () => {
    setDiagLoading(true);
    try {
      const res = await fetch('/api/admin/moogold/diagnostics', {
        headers: adminHeaders,
      });
      if (res.ok) {
        const data = await res.json();
        setDiagnostics(data);
      }
    } finally {
      setDiagLoading(false);
    }
  };

  useEffect(() => {
    loadDiagnostics();
  }, []);

  // Financial & Operational KPIs
  const kpis = useMemo(() => {
    const verifiedOrders = orders.filter((o) => o.paymentStatus === 'VERIFIED');
    const totalRevenueInr = verifiedOrders.reduce((acc, o) => acc + o.finalAmountInr, 0);
    const totalProfitInr = verifiedOrders.reduce(
      (acc, o) => acc + (o.grossProfitInr ?? Math.max(0, o.finalAmountInr * 0.1)),
      0
    );
    const completedCount = orders.filter((o) => o.orderStatus === 'COMPLETED').length;
    const pendingOrReviewCount = orders.filter(
      (o) =>
        o.orderStatus === 'MANUAL_REVIEW' ||
        o.orderStatus === 'ON_HOLD' ||
        o.orderStatus === 'SUPPLIER_SUBMITTED' ||
        o.orderStatus === 'PROCESSING'
    ).length;
    const failedCount = orders.filter(
      (o) => o.orderStatus === 'PAYMENT_FAILED' || o.orderStatus === 'SUPPLIER_FAILED'
    ).length;

    return {
      totalRevenueInr,
      totalProfitInr,
      totalOrders: orders.length,
      completedCount,
      pendingOrReviewCount,
      failedCount,
    };
  }, [orders]);

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      const matchesStatus =
        orderFilterStatus === 'ALL' || o.orderStatus === orderFilterStatus;
      const q = orderSearch.trim().toLowerCase();
      const matchesSearch =
        !q ||
        o.orderId.toLowerCase().includes(q) ||
        o.playerId.toLowerCase().includes(q) ||
        o.gameName.toLowerCase().includes(q) ||
        (o.customerEmail || '').toLowerCase().includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [orders, orderFilterStatus, orderSearch]);

  const handleOrderAction = async (orderId: string, action: string, note?: string) => {
    setBusyId(orderId);
    setActionFeedback('');
    try {
      const res = await fetch(`/api/admin/orders/${encodeURIComponent(orderId)}/action`, {
        method: 'POST',
        headers: adminHeaders,
        body: JSON.stringify({ action, note }),
      });
      const data = await res.json();
      if (!res.ok) {
        setActionFeedback(`Error: ${data.error || 'Action failed'}`);
        return;
      }
      setActionFeedback(
        `Order ${orderId} updated -> ${data.order.orderStatus} (${data.order.deliveryNote})`
      );
      await onRefreshData();
      await loadDiagnostics();
    } finally {
      setBusyId('');
    }
  };

  const startEditingPackage = (pkg: GamePackageItem) => {
    setEditingPkgId(pkg.id);
    setEditSupplierPrice(String(pkg.supplierPriceInr || Math.round(pkg.sellingPriceInr * 0.88)));
    setEditSellingPrice(String(pkg.sellingPriceInr));
    setEditVariationId(pkg.moogoldVariationId);
  };

  const handleSavePackagePricing = async (pkg: GamePackageItem) => {
    setBusyId(pkg.id);
    setActionFeedback('');
    try {
      const res = await fetch(`/api/admin/packages/${encodeURIComponent(pkg.id)}/update`, {
        method: 'POST',
        headers: adminHeaders,
        body: JSON.stringify({
          supplierPriceInr: Number(editSupplierPrice),
          sellingPriceInr: Number(editSellingPrice),
          originalPriceInr: Math.max(Number(editSellingPrice), pkg.originalPriceInr),
          moogoldVariationId: editVariationId,
          inStock: pkg.inStock,
          enabled: pkg.enabled,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setEditingPkgId('');
        setActionFeedback(
          `Saved ${pkg.name}: Selling ${formatInr(data.package.sellingPriceInr)} | Gross Margin ${formatInr(
            data.metrics.grossMarginInr
          )} (${data.metrics.marginPercentage}%)`
        );
        await onRefreshData();
      } else {
        setActionFeedback(data.error || 'Failed to update package.');
      }
    } finally {
      setBusyId('');
    }
  };

  const handleUpsertCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCouponCode.trim()) return;
    const res = await fetch('/api/admin/coupons/upsert', {
      method: 'POST',
      headers: adminHeaders,
      body: JSON.stringify({
        code: newCouponCode.trim().toUpperCase(),
        discountType: newCouponType,
        discountValue: Number(newCouponVal),
        minOrderInr: Number(newCouponMin),
        maxDiscountInr: Number(newCouponMax),
        active: true,
      }),
    });
    if (res.ok) {
      setNewCouponCode('');
      setActionFeedback('Promotional coupon saved and active.');
      await onRefreshData();
    }
  };

  return (
    <div className="max-w-[1280px] mx-auto px-6 py-10 space-y-8">
      {/* Admin Top Header */}
      <div className="bg-[#0D1322] border border-slate-800/80 rounded-2xl p-6 lg:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-indigo-400 font-medium">
            <span>Role-Based Access Control (RBAC)</span>
            <span aria-hidden="true">·</span>
            <span>Admin Operator: {actorEmail || 'sanjuladubey05@gmail.com'}</span>
          </div>
          <h1 className="font-display text-2xl lg:text-3xl font-bold text-white">
            Operations, Pricing Engine &amp; MooGold Wholesaler Console
          </h1>
          <p className="text-sm text-slate-400">
            Monitor INR gross margins, process MANUAL_REVIEW orders, and inspect MooGold API transactions.
          </p>
        </div>

        <button
          type="button"
          onClick={async () => {
            await onRefreshData();
            await loadDiagnostics();
          }}
          className="px-4 py-2.5 text-xs font-semibold text-white bg-[#151F38] hover:bg-indigo-600 border border-slate-700 rounded-xl transition-colors flex items-center gap-2 whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`w-4 h-4 ${diagLoading ? 'animate-spin' : ''}`} />
          <span>Sync Live State</span>
        </button>
      </div>

      {actionFeedback && (
        <div className="bg-indigo-950/50 border border-indigo-500/40 rounded-xl p-4 text-xs text-indigo-200 flex items-center justify-between">
          <span>{actionFeedback}</span>
          <button
            type="button"
            onClick={() => setActionFeedback('')}
            className="text-indigo-400 hover:text-white font-semibold ml-4"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Admin Navigation Tabs */}
      <div className="flex items-center gap-2 p-1.5 bg-[#0D1322] border border-slate-800/80 rounded-xl overflow-x-auto no-scrollbar">
        {[
          { id: 'overview', label: '01. Overview & KPIs', icon: Activity },
          { id: 'orders', label: `02. Order Fulfilment (${orders.length})`, icon: Package },
          { id: 'pricing', label: `03. Pricing & Margin Engine (${packages.length})`, icon: DollarSign },
          { id: 'moogold', label: '04. MooGold API & Audit Logs', icon: Settings },
          { id: 'coupons', label: `05. Coupons & SEO (${coupons.length})`, icon: Tag },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeSection === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveSection(tab.id as typeof activeSection)}
              className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Section 1: Overview & Analytics */}
      {activeSection === 'overview' && (
        <div className="space-y-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-5">
            <div className="bg-[#0D1322] border border-slate-800/80 rounded-xl p-5 space-y-1">
              <span className="text-xs text-slate-400 block">Verified Gross Revenue</span>
              <span className="font-mono text-2xl font-bold text-white tabular-nums">
                {formatInr(kpis.totalRevenueInr)}
              </span>
              <span className="text-xs text-emerald-400 block">Settled in INR (₹)</span>
            </div>

            <div className="bg-[#0D1322] border border-slate-800/80 rounded-xl p-5 space-y-1">
              <span className="text-xs text-slate-400 block">Estimated Net Profit</span>
              <span className="font-mono text-2xl font-bold text-emerald-400 tabular-nums">
                {formatInr(kpis.totalProfitInr)}
              </span>
              <span className="text-xs text-slate-400 block">Selling minus MooGold base</span>
            </div>

            <div className="bg-[#0D1322] border border-slate-800/80 rounded-xl p-5 space-y-1">
              <span className="text-xs text-slate-400 block">Completed Deliveries</span>
              <span className="font-mono text-2xl font-bold text-white tabular-nums">
                {kpis.completedCount} / {kpis.totalOrders}
              </span>
              <span className="text-xs text-slate-400 block">Confirmed UID credit</span>
            </div>

            <div className="bg-[#0D1322] border border-slate-800/80 rounded-xl p-5 space-y-1">
              <span className="text-xs text-slate-400 block">Awaiting Review / Queue</span>
              <span className="font-mono text-2xl font-bold text-amber-400 tabular-nums">
                {kpis.pendingOrReviewCount}
              </span>
              <span className="text-xs text-slate-400 block">Manual fallback ready</span>
            </div>

            <div className="bg-[#0D1322] border border-slate-800/80 rounded-xl p-5 space-y-1">
              <span className="text-xs text-slate-400 block">Failed / Rejected</span>
              <span className="font-mono text-2xl font-bold text-rose-400 tabular-nums">
                {kpis.failedCount}
              </span>
              <span className="text-xs text-slate-400 block">Signature or UID error</span>
            </div>
          </div>

          {/* Supplier & Payment Gateway Status Summary */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-[#0D1322] border border-slate-800/80 rounded-2xl p-6 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-bold text-white">
                  MooGold Wholesaler Integration Status
                </h2>
                <span className="font-mono text-xs font-bold text-amber-400">
                  {diagnostics?.supplierStatus?.statusLabel || 'AWAITING_CONFIGURATION'}
                </span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                {diagnostics?.supplierStatus?.message ||
                  'MooGold Partner API adapter initialized. Configure MOOGOLD_PARTNER_ID and MOOGOLD_SECRET_KEY in environment secrets for live automated dispatch.'}
              </p>
            </div>

            <div className="bg-[#0D1322] border border-slate-800/80 rounded-2xl p-6 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-bold text-white">
                  Razorpay INR Gateway &amp; Webhook Guard
                </h2>
                <span className="font-mono text-xs font-bold text-emerald-400">
                  HMAC-SHA256 VERIFIER ACTIVE
                </span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                {diagnostics?.razorpayConfigured
                  ? 'Live Razorpay credentials configured.'
                  : 'Running with cryptographic HMAC-SHA256 signature verification and idempotency protection. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in secrets for live bank capture.'}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Section 2: Order Management & Manual Fulfilment */}
      {activeSection === 'orders' && (
        <div className="bg-[#0D1322] border border-slate-800/80 rounded-2xl p-6 lg:p-8 space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800/80 pb-4">
            <div>
              <h2 className="font-display text-lg font-bold text-white">
                Order Management &amp; Fulfilment Desk
              </h2>
              <p className="text-xs text-slate-400">
                Inspect payment verification, query MooGold delivery status, or manually complete/refund orders.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={orderSearch}
                  onChange={(e) => setOrderSearch(e.target.value)}
                  placeholder="Search Order ID, UID, Email..."
                  className="bg-[#070A12] border border-slate-700 rounded-xl pl-9 pr-3.5 py-2 text-xs text-white"
                />
              </div>

              <select
                value={orderFilterStatus}
                onChange={(e) => setOrderFilterStatus(e.target.value)}
                className="bg-[#070A12] border border-slate-700 rounded-xl px-3 py-2 text-xs text-white"
              >
                <option value="ALL">All Statuses</option>
                <option value="MANUAL_REVIEW">MANUAL_REVIEW</option>
                <option value="SUPPLIER_SUBMITTED">SUPPLIER_SUBMITTED</option>
                <option value="COMPLETED">COMPLETED</option>
                <option value="ON_HOLD">ON_HOLD</option>
                <option value="PAYMENT_FAILED">PAYMENT_FAILED</option>
                <option value="REFUNDED">REFUNDED</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto border border-slate-800/80 rounded-xl">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#080C17] border-b border-slate-800 text-slate-400">
                  <th className="py-3 px-4 font-medium">Order ID</th>
                  <th className="py-3 px-4 font-medium">Customer &amp; UID</th>
                  <th className="py-3 px-4 font-medium">Game Package</th>
                  <th className="py-3 px-4 font-medium text-right">Paid / Margin</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Admin Fulfilment Controls</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filteredOrders.map((o) => (
                  <tr key={o.orderId} className="hover:bg-slate-900/40">
                    <td className="py-3.5 px-4 font-mono font-bold text-indigo-300 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onInspectOrder(o.orderId)}
                        className="hover:underline"
                      >
                        {o.orderId}
                      </button>
                      <span className="block text-[11px] text-slate-500 font-normal">
                        {o.razorpayPaymentId || o.razorpayOrderId}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="font-mono text-white font-semibold block">
                        UID: {o.playerId}
                        {o.zoneOrTag ? ` (${o.zoneOrTag})` : ''}
                      </span>
                      <span className="text-slate-400">
                        {o.customerEmail || o.userId} · {o.region}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="font-semibold text-white block">{o.packageName}</span>
                      <span className="text-slate-400">
                        {o.gameName} · MooGold TX: {o.moogoldOrderId || 'None'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-right tabular-nums whitespace-nowrap">
                      <span className="text-white font-bold block">
                        {formatInr(o.finalAmountInr)}
                      </span>
                      <span className="text-emerald-400 text-[11px]">
                        +{formatInr(o.grossProfitInr ?? Math.round(o.finalAmountInr * 0.1))} profit
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-mono whitespace-nowrap">
                      <span
                        className={`font-bold ${
                          o.orderStatus === 'COMPLETED'
                            ? 'text-emerald-400'
                            : o.orderStatus === 'REFUNDED' ||
                              o.orderStatus === 'PAYMENT_FAILED'
                            ? 'text-rose-400'
                            : 'text-amber-400'
                        }`}
                      >
                        {o.orderStatus}
                      </span>
                      <span className="block font-sans text-[11px] text-slate-400 max-w-[200px] truncate">
                        {o.deliveryNote}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1.5">
                        {o.orderStatus !== 'COMPLETED' &&
                          o.orderStatus !== 'REFUNDED' &&
                          o.orderStatus !== 'PENDING_PAYMENT' && (
                            <>
                              <button
                                type="button"
                                disabled={busyId === o.orderId}
                                onClick={() =>
                                  handleOrderAction(
                                    o.orderId,
                                    'COMPLETED',
                                    'Admin confirmed direct UID top-up delivery.'
                                  )
                                }
                                className="px-2.5 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg transition-colors"
                              >
                                Complete
                              </button>
                              <button
                                type="button"
                                disabled={busyId === o.orderId}
                                onClick={() =>
                                  handleOrderAction(o.orderId, 'CHECK_MOOGOLD_STATUS')
                                }
                                className="px-2.5 py-1.5 text-xs font-semibold text-slate-200 bg-[#151F38] hover:bg-indigo-600 border border-slate-700 rounded-lg transition-colors"
                              >
                                Poll MooGold
                              </button>
                              <button
                                type="button"
                                disabled={busyId === o.orderId}
                                onClick={() =>
                                  handleOrderAction(
                                    o.orderId,
                                    'REFUNDED',
                                    'Admin approved full INR refund to customer.'
                                  )
                                }
                                className="px-2.5 py-1.5 text-xs font-semibold text-rose-300 bg-rose-950/50 hover:bg-rose-900/70 border border-rose-500/30 rounded-lg transition-colors"
                              >
                                Refund
                              </button>
                            </>
                          )}
                        <button
                          type="button"
                          onClick={() => onInspectOrder(o.orderId)}
                          className="px-2.5 py-1.5 text-xs font-semibold text-slate-300 hover:text-white bg-[#080C17] border border-slate-800 rounded-lg"
                        >
                          Audit Log
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Section 3: Pricing & Profit Margin Engine */}
      {activeSection === 'pricing' && (
        <div className="bg-[#0D1322] border border-slate-800/80 rounded-2xl p-6 lg:p-8 space-y-6">
          <div className="border-b border-slate-800/80 pb-4">
            <h2 className="font-display text-lg font-bold text-white">
              Flexible Pricing &amp; Profit Margin Engine (INR ₹)
            </h2>
            <p className="text-xs text-slate-400">
              Configure MooGold variation IDs, supplier base cost (₹), customer selling price (₹), and gross profit margins. Supplier costs are strictly confidential and redacted from public customer responses.
            </p>
          </div>

          <div className="overflow-x-auto border border-slate-800/80 rounded-xl">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#080C17] border-b border-slate-800 text-slate-400">
                  <th className="py-3 px-4 font-medium">Game &amp; Package</th>
                  <th className="py-3 px-4 font-medium">MooGold Variation ID</th>
                  <th className="py-3 px-4 font-medium text-right">Supplier Base (₹)</th>
                  <th className="py-3 px-4 font-medium text-right">Selling Price (₹)</th>
                  <th className="py-3 px-4 font-medium text-right">Gross Profit &amp; Margin</th>
                  <th className="py-3 px-4 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {packages.map((pkg) => {
                  const game = games.find((g) => g.id === pkg.gameId);
                  const isEditing = editingPkgId === pkg.id;
                  const supplierCost =
                    pkg.supplierPriceInr > 0
                      ? pkg.supplierPriceInr
                      : Math.round(pkg.sellingPriceInr * 0.9);
                  const metrics = calculateProfitMetrics(
                    isEditing ? Number(editSupplierPrice || 0) : supplierCost,
                    isEditing ? Number(editSellingPrice || 0) : pkg.sellingPriceInr
                  );

                  return (
                    <tr key={pkg.id} className="hover:bg-slate-900/40">
                      <td className="py-3 px-4">
                        <span className="font-semibold text-white block">{pkg.name}</span>
                        <span className="text-slate-400">
                          {game?.name} · {pkg.bonusText}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono">
                        {isEditing ? (
                          <input
                            type="text"
                            value={editVariationId}
                            onChange={(e) => setEditVariationId(e.target.value)}
                            className="w-28 bg-[#070A12] border border-indigo-500 rounded px-2 py-1 text-xs text-white font-mono"
                          />
                        ) : (
                          <span className="text-indigo-300">#{pkg.moogoldVariationId}</span>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono text-right tabular-nums">
                        {isEditing ? (
                          <input
                            type="number"
                            value={editSupplierPrice}
                            onChange={(e) => setEditSupplierPrice(e.target.value)}
                            className="w-24 bg-[#070A12] border border-indigo-500 rounded px-2 py-1 text-xs text-white font-mono text-right"
                          />
                        ) : (
                          <span className="text-slate-300">{formatInr(supplierCost)}</span>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono text-right tabular-nums">
                        {isEditing ? (
                          <input
                            type="number"
                            value={editSellingPrice}
                            onChange={(e) => setEditSellingPrice(e.target.value)}
                            className="w-24 bg-[#070A12] border border-indigo-500 rounded px-2 py-1 text-xs text-white font-mono text-right"
                          />
                        ) : (
                          <span className="text-white font-bold">
                            {formatInr(pkg.sellingPriceInr)}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono text-right tabular-nums">
                        <span
                          className={`font-bold ${
                            metrics.grossMarginInr >= 0
                              ? 'text-emerald-400'
                              : 'text-rose-400'
                          }`}
                        >
                          {formatInr(metrics.grossMarginInr)} ({metrics.marginPercentage}%)
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {isEditing ? (
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              disabled={busyId === pkg.id}
                              onClick={() => handleSavePackagePricing(pkg)}
                              className="px-3 py-1 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingPkgId('')}
                              className="px-2.5 py-1 text-xs text-slate-400 hover:text-white"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => startEditingPackage(pkg)}
                            className="px-3 py-1.5 text-xs font-semibold text-slate-200 bg-[#151F38] hover:bg-indigo-600 border border-slate-700 rounded-lg transition-colors"
                          >
                            Edit Margin
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Section 4: MooGold Wholesaler API & Audit Trail */}
      {activeSection === 'moogold' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-6 bg-[#0D1322] border border-slate-800/80 rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-white border-b border-slate-800/80 pb-3">
              MooGold API Request Logs (Sanitized)
            </h2>
            <div className="space-y-2.5 max-h-[420px] overflow-y-auto">
              {(diagnostics?.apiLogs || []).map((log) => (
                <div
                  key={log.id}
                  className="bg-[#080C17] border border-slate-800 rounded-xl p-3.5 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between font-mono">
                    <span className="text-indigo-300 font-semibold">{log.endpoint}</span>
                    <span className="text-amber-400">{log.outcome}</span>
                  </div>
                  <p className="text-slate-300">{log.sanitizedSummary}</p>
                  <span className="block text-[11px] font-mono text-slate-500">
                    {new Date(log.timestamp).toLocaleString('en-IN')}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6 bg-[#0D1322] border border-slate-800/80 rounded-2xl p-6 space-y-4">
            <h2 className="font-display text-lg font-bold text-white border-b border-slate-800/80 pb-3">
              Immutable Administrative Audit Logs
            </h2>
            <div className="space-y-2.5 max-h-[420px] overflow-y-auto">
              {(diagnostics?.auditLogs || []).map((audit) => (
                <div
                  key={audit.logId}
                  className="bg-[#080C17] border border-slate-800 rounded-xl p-3.5 text-xs space-y-1"
                >
                  <div className="flex items-center justify-between font-mono">
                    <span className="text-emerald-400 font-semibold">{audit.action}</span>
                    <span className="text-slate-400">Target: {audit.targetId}</span>
                  </div>
                  <p className="text-slate-300">{audit.details}</p>
                  <span className="block text-[11px] font-mono text-slate-500">
                    Actor: {audit.actorUid} · {new Date(audit.createdAt).toLocaleString('en-IN')}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Section 5: Coupons & Technical SEO Index */}
      {activeSection === 'coupons' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 bg-[#0D1322] border border-slate-800/80 rounded-2xl p-6 space-y-5">
            <h2 className="font-display text-lg font-bold text-white border-b border-slate-800/80 pb-3">
              Create / Update Coupon Code
            </h2>
            <form onSubmit={handleUpsertCoupon} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-300 mb-1">
                  Coupon Code (Uppercase)
                </label>
                <input
                  type="text"
                  required
                  value={newCouponCode}
                  onChange={(e) => setNewCouponCode(e.target.value.toUpperCase())}
                  placeholder="e.g. DIWALI20"
                  className="w-full bg-[#070A12] border border-slate-700 rounded-xl px-3.5 py-2.5 font-mono text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">
                    Discount Type
                  </label>
                  <select
                    value={newCouponType}
                    onChange={(e) =>
                      setNewCouponType(e.target.value as 'PERCENTAGE' | 'FIXED_INR')
                    }
                    className="w-full bg-[#070A12] border border-slate-700 rounded-xl px-3 py-2.5 text-white"
                  >
                    <option value="PERCENTAGE">Percentage (%)</option>
                    <option value="FIXED_INR">Flat INR (₹)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">
                    Discount Value
                  </label>
                  <input
                    type="number"
                    required
                    value={newCouponVal}
                    onChange={(e) => setNewCouponVal(e.target.value)}
                    className="w-full bg-[#070A12] border border-slate-700 rounded-xl px-3.5 py-2.5 font-mono text-white"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">
                    Min Order (₹)
                  </label>
                  <input
                    type="number"
                    required
                    value={newCouponMin}
                    onChange={(e) => setNewCouponMin(e.target.value)}
                    className="w-full bg-[#070A12] border border-slate-700 rounded-xl px-3.5 py-2.5 font-mono text-white"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">
                    Max Cap (₹)
                  </label>
                  <input
                    type="number"
                    required
                    value={newCouponMax}
                    onChange={(e) => setNewCouponMax(e.target.value)}
                    className="w-full bg-[#070A12] border border-slate-700 rounded-xl px-3.5 py-2.5 font-mono text-white"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="w-full py-2.5 px-4 font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-xl transition-colors"
              >
                Save Coupon Configuration
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 space-y-6">
            <div className="bg-[#0D1322] border border-slate-800/80 rounded-2xl p-6 space-y-4">
              <h2 className="font-display text-lg font-bold text-white border-b border-slate-800/80 pb-3">
                Active Promotional Coupons ({coupons.length})
              </h2>
              <div className="space-y-3">
                {coupons.map((c) => (
                  <div
                    key={c.code}
                    className="bg-[#080C17] border border-slate-800 rounded-xl p-4 flex items-center justify-between text-xs"
                  >
                    <div>
                      <span className="font-mono font-bold text-indigo-300 text-sm">
                        {c.code}
                      </span>
                      <p className="text-slate-300">{c.description}</p>
                      <span className="text-slate-500 font-mono">
                        Min: ₹{c.minOrderInr} · Cap: ₹{c.maxDiscountInr}
                      </span>
                    </div>
                    <span className="font-mono font-semibold text-emerald-400">
                      {c.active ? 'ACTIVE' : 'DISABLED'}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-[#0D1322] border border-slate-800/80 rounded-2xl p-6 space-y-3 text-xs">
              <h2 className="font-display text-base font-bold text-white flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span>Technical SEO &amp; Indexing Verification</span>
              </h2>
              <p className="text-slate-300 leading-relaxed">
                Clean SEO URLs (`/games/valorant`, `/games/mlbb`, `/games/pubg-mobile`, `/games/genshin-impact`, `/games/roblox`, `/games/free-fire`, `/games/honor-of-kings`), dynamic Schema.org JSON-LD (`Product`, `AggregateOffer`, `BreadcrumbList`, `FAQPage`), `/robots.txt`, and `/sitemap.xml` are active.
              </p>
              <div className="flex gap-3 pt-1">
                <a
                  href="/sitemap.xml"
                  target="_blank"
                  rel="noreferrer"
                  className="text-indigo-400 hover:underline font-mono"
                >
                  Inspect /sitemap.xml ↗
                </a>
                <a
                  href="/robots.txt"
                  target="_blank"
                  rel="noreferrer"
                  className="text-indigo-400 hover:underline font-mono"
                >
                  Inspect /robots.txt ↗
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
