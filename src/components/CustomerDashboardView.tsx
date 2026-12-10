import React, { useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Bookmark,
  ExternalLink,
  LifeBuoy,
  LogIn,
  LogOut,
  Package,
  Plus,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { formatInr } from '../lib/pricing.ts';
import type {
  GameCatalogueItem,
  OrderRecord,
  SavedGameAccountRecord,
  SupportTicketRecord,
} from '../types/index.ts';

interface CustomerDashboardViewProps {
  currentUser: User | null;
  games: GameCatalogueItem[];
  orders: OrderRecord[];
  savedAccounts: SavedGameAccountRecord[];
  tickets: SupportTicketRecord[];
  onSignInGoogle: () => Promise<void>;
  onSignOutUser: () => Promise<void>;
  onAddSavedAccount: (
    acc: Omit<SavedGameAccountRecord, 'id' | 'uid' | 'createdAt'>
  ) => Promise<void>;
  onDeleteSavedAccount: (id: string) => Promise<void>;
  onCreateTicket: (
    ticket: Omit<
      SupportTicketRecord,
      'ticketId' | 'userId' | 'status' | 'adminReply' | 'createdAt' | 'updatedAt'
    >
  ) => Promise<void>;
  onInspectOrder: (orderId: string) => void;
  onNavigate: (path: string) => void;
}

export function CustomerDashboardView({
  currentUser,
  games,
  orders,
  savedAccounts,
  tickets,
  onSignInGoogle,
  onSignOutUser,
  onAddSavedAccount,
  onDeleteSavedAccount,
  onCreateTicket,
  onInspectOrder,
  onNavigate,
}: CustomerDashboardViewProps) {
  const [activeTab, setActiveTab] = useState<'orders' | 'saved-ids' | 'tickets' | 'profile'>(
    'orders'
  );

  // Saved Game Account Form State
  const [selectedGameId, setSelectedGameId] = useState(games[0]?.id || 'valorant');
  const [accountLabel, setAccountLabel] = useState('');
  const [accountPlayerId, setAccountPlayerId] = useState('');
  const [accountZone, setAccountZone] = useState('');
  const [accountRegion, setAccountRegion] = useState(
    games[0]?.regions[0] || 'India (Mumbai / APAC)'
  );
  const [accountNotice, setAccountNotice] = useState('');

  // Support Ticket Form State
  const [ticketOrderId, setTicketOrderId] = useState(orders[0]?.orderId || 'NXT-2026-8841');
  const [ticketCategory, setTicketCategory] =
    useState<SupportTicketRecord['category']>('ORDER_DELIVERY');
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketMessage, setTicketMessage] = useState('');
  const [ticketNotice, setTicketNotice] = useState('');

  // Profile State
  const [profileDisplayName, setProfileDisplayName] = useState(
    currentUser?.displayName || 'Arjun Sharma'
  );
  const [profilePhone, setProfilePhone] = useState('+91 98765 43210');
  const [profileSavedMsg, setProfileSavedMsg] = useState('');

  const selectedGameObj = games.find((g) => g.id === selectedGameId) || games[0];

  const handleSaveNewId = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!accountPlayerId.trim()) return;
    await onAddSavedAccount({
      gameId: selectedGameObj.id,
      gameName: selectedGameObj.name,
      label: accountLabel.trim() || `${selectedGameObj.shortName} Main`,
      playerId: accountPlayerId.trim(),
      zoneOrTag: accountZone.trim(),
      region: accountRegion,
    });
    setAccountLabel('');
    setAccountPlayerId('');
    setAccountZone('');
    setAccountNotice('Saved game ID added to your profile.');
    setTimeout(() => setAccountNotice(''), 3500);
  };

  const handleCreateSupportTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticketSubject.trim() || ticketMessage.trim().length < 10) return;
    await onCreateTicket({
      orderId: ticketOrderId.trim(),
      category: ticketCategory,
      subject: ticketSubject.trim(),
      message: ticketMessage.trim(),
    });
    setTicketSubject('');
    setTicketMessage('');
    setTicketNotice('Support ticket created and routed to our fulfilment desk.');
    setTimeout(() => setTicketNotice(''), 3500);
  };

  return (
    <div className="max-w-[1280px] mx-auto px-6 py-10 space-y-8">
      {/* Header Banner */}
      <div className="bg-[#0D1322] border border-slate-800/80 rounded-2xl p-6 lg:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-indigo-400 font-medium">
            <span>Customer Account Portal</span>
            <span aria-hidden="true">·</span>
            <span>
              {currentUser
                ? `Signed in as ${currentUser.email}`
                : 'Preview Session (Sign in with Google to sync across devices)'}
            </span>
          </div>
          <h1 className="font-display text-2xl lg:text-3xl font-bold text-white">
            {currentUser?.displayName || 'Customer Dashboard & Saved Game IDs'}
          </h1>
          <p className="text-sm text-slate-400">
            Access your INR top-up receipts, manage saved Player UIDs, and track support tickets.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {currentUser ? (
            <button
              type="button"
              onClick={onSignOutUser}
              className="px-4 py-2.5 text-xs font-semibold text-slate-200 bg-[#151F38] hover:bg-rose-950/60 border border-slate-700 hover:border-rose-500/40 rounded-xl transition-colors flex items-center gap-2 whitespace-nowrap"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignInGoogle}
              className="px-5 py-2.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-xl transition-colors flex items-center gap-2 whitespace-nowrap"
            >
              <LogIn className="w-4 h-4" />
              <span>Sign In with Google</span>
            </button>
          )}
        </div>
      </div>

      {/* Interactive Segmented Navigation Tabs */}
      <div className="flex items-center gap-2 p-1.5 bg-[#0D1322] border border-slate-800/80 rounded-xl overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={() => setActiveTab('orders')}
          className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 ${
            activeTab === 'orders'
              ? 'bg-indigo-600 text-white'
              : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
          }`}
        >
          <Package className="w-4 h-4" />
          <span>My Orders &amp; Receipts ({orders.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('saved-ids')}
          className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 ${
            activeTab === 'saved-ids'
              ? 'bg-indigo-600 text-white'
              : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
          }`}
        >
          <Bookmark className="w-4 h-4" />
          <span>Saved Game IDs ({savedAccounts.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('tickets')}
          className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 ${
            activeTab === 'tickets'
              ? 'bg-indigo-600 text-white'
              : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
          }`}
        >
          <LifeBuoy className="w-4 h-4" />
          <span>Support Tickets ({tickets.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('profile')}
          className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 ${
            activeTab === 'profile'
              ? 'bg-indigo-600 text-white'
              : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
          }`}
        >
          <UserCheck className="w-4 h-4" />
          <span>Profile &amp; PII Security</span>
        </button>
      </div>

      {/* Tab 1: My Orders & Transaction History */}
      {activeTab === 'orders' && (
        <div className="bg-[#0D1322] border border-slate-800/80 rounded-2xl p-6 lg:p-8 space-y-6">
          <div className="flex items-center justify-between border-b border-slate-800/80 pb-4">
            <div>
              <h2 className="font-display text-lg font-bold text-white">
                Order &amp; Transaction History
              </h2>
              <p className="text-xs text-slate-400">
                All purchases settled in INR with Razorpay payment IDs and MooGold delivery references.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/games')}
              className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              + New Top-Up
            </button>
          </div>

          <div className="overflow-x-auto border border-slate-800/80 rounded-xl">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#080C17] border-b border-slate-800 text-slate-400">
                  <th className="py-3 px-4 font-medium">Order ID</th>
                  <th className="py-3 px-4 font-medium">Game &amp; Package</th>
                  <th className="py-3 px-4 font-medium">Player UID / Region</th>
                  <th className="py-3 px-4 font-medium text-right">Amount (INR)</th>
                  <th className="py-3 px-4 font-medium">Payment Status</th>
                  <th className="py-3 px-4 font-medium">Fulfilment Status</th>
                  <th className="py-3 px-4 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {orders.map((order) => (
                  <tr key={order.orderId} className="hover:bg-slate-900/40">
                    <td className="py-3.5 px-4 font-mono font-bold text-indigo-300 whitespace-nowrap">
                      {order.orderId}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="font-semibold text-white block">{order.packageName}</span>
                      <span className="text-slate-400">{order.gameName}</span>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-slate-200">
                      {order.playerId}
                      {order.zoneOrTag ? ` (${order.zoneOrTag})` : ''}
                      <span className="block font-sans text-slate-500">{order.region}</span>
                    </td>
                    <td className="py-3.5 px-4 font-mono font-bold text-white text-right tabular-nums whitespace-nowrap">
                      {formatInr(order.finalAmountInr)}
                    </td>
                    <td className="py-3.5 px-4 font-mono whitespace-nowrap">
                      <span
                        className={
                          order.paymentStatus === 'VERIFIED'
                            ? 'text-emerald-400 font-semibold'
                            : order.paymentStatus === 'FAILED'
                            ? 'text-rose-400 font-semibold'
                            : 'text-amber-400'
                        }
                      >
                        {order.paymentStatus}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-mono whitespace-nowrap">
                      <span
                        className={
                          order.orderStatus === 'COMPLETED'
                            ? 'text-emerald-400 font-semibold'
                            : order.orderStatus === 'PAYMENT_FAILED' ||
                              order.orderStatus === 'SUPPLIER_FAILED'
                            ? 'text-rose-400 font-semibold'
                            : 'text-amber-400 font-semibold'
                        }
                      >
                        {order.orderStatus}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onInspectOrder(order.orderId)}
                        className="px-3 py-1.5 text-xs font-semibold text-indigo-300 hover:text-white bg-indigo-950/60 hover:bg-indigo-600 border border-indigo-500/30 rounded-lg transition-colors inline-flex items-center gap-1"
                      >
                        <span>Track</span>
                        <ExternalLink className="w-3 h-3" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 2: Saved Game IDs */}
      {activeTab === 'saved-ids' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 bg-[#0D1322] border border-slate-800/80 rounded-2xl p-6 space-y-5">
            <h2 className="font-display text-lg font-bold text-white border-b border-slate-800/80 pb-3">
              Add New Saved Game ID
            </h2>
            <form onSubmit={handleSaveNewId} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Select Game
                </label>
                <select
                  value={selectedGameId}
                  onChange={(e) => {
                    const gId = e.target.value;
                    setSelectedGameId(gId);
                    const found = games.find((g) => g.id === gId);
                    if (found && found.regions[0]) {
                      setAccountRegion(found.regions[0]);
                    }
                  }}
                  className="w-full bg-[#070A12] border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white"
                >
                  {games.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Nickname / Label
                </label>
                <input
                  type="text"
                  value={accountLabel}
                  onChange={(e) => setAccountLabel(e.target.value)}
                  placeholder="e.g. My Mumbai Ranked Account"
                  className="w-full bg-[#070A12] border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Player ID / Riot ID <span className="text-rose-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={accountPlayerId}
                  onChange={(e) => setAccountPlayerId(e.target.value)}
                  placeholder="e.g. RadiantAce or 123456789"
                  className="w-full bg-[#070A12] border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm font-mono text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Zone ID or Tagline (If required by game)
                </label>
                <input
                  type="text"
                  value={accountZone}
                  onChange={(e) => setAccountZone(e.target.value)}
                  placeholder="e.g. IND1 or 8214"
                  className="w-full bg-[#070A12] border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm font-mono text-white"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Server Region
                </label>
                <select
                  value={accountRegion}
                  onChange={(e) => setAccountRegion(e.target.value)}
                  className="w-full bg-[#070A12] border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white"
                >
                  {selectedGameObj?.regions.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>

              {accountNotice && (
                <p className="text-xs text-emerald-400">{accountNotice}</p>
              )}

              <button
                type="submit"
                className="w-full py-2.5 px-4 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-xl transition-colors flex items-center justify-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                <span>Save Game Account</span>
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 bg-[#0D1322] border border-slate-800/80 rounded-2xl p-6 space-y-5">
            <h2 className="font-display text-lg font-bold text-white border-b border-slate-800/80 pb-3">
              Your Saved Player Accounts ({savedAccounts.length})
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {savedAccounts.map((acc) => {
                const gameObj = games.find((g) => g.id === acc.gameId);
                return (
                  <div
                    key={acc.id}
                    className="bg-[#080C17] border border-slate-800 rounded-xl p-4 flex flex-col justify-between space-y-4"
                  >
                    <div className="space-y-1">
                      <span className="text-xs text-indigo-400 font-medium block">
                        {acc.gameName} · {acc.region}
                      </span>
                      <h3 className="font-semibold text-sm text-white">{acc.label}</h3>
                      <p className="font-mono text-xs text-slate-300">
                        UID: {acc.playerId}
                        {acc.zoneOrTag ? ` · Zone/Tag: ${acc.zoneOrTag}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center justify-between pt-3 border-t border-slate-800/80">
                      <button
                        type="button"
                        onClick={() =>
                          onNavigate(`/games/${gameObj?.slug || acc.gameId}`)
                        }
                        className="text-xs font-semibold text-indigo-400 hover:text-indigo-300"
                      >
                        Top Up Now →
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteSavedAccount(acc.id)}
                        aria-label={`Delete ${acc.label}`}
                        className="text-slate-500 hover:text-rose-400 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: Support Tickets */}
      {activeTab === 'tickets' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 bg-[#0D1322] border border-slate-800/80 rounded-2xl p-6 space-y-5">
            <h2 className="font-display text-lg font-bold text-white border-b border-slate-800/80 pb-3">
              Open a Support Ticket
            </h2>
            <form onSubmit={handleCreateSupportTicket} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Related Order ID
                </label>
                <input
                  type="text"
                  value={ticketOrderId}
                  onChange={(e) => setTicketOrderId(e.target.value.toUpperCase())}
                  placeholder="e.g. NXT-2026-8841"
                  className="w-full bg-[#070A12] border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm font-mono text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Issue Category
                </label>
                <select
                  value={ticketCategory}
                  onChange={(e) =>
                    setTicketCategory(e.target.value as SupportTicketRecord['category'])
                  }
                  className="w-full bg-[#070A12] border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white"
                >
                  <option value="ORDER_DELIVERY">Order Delivery / Fulfilment Status</option>
                  <option value="PAYMENT_ISSUE">Razorpay UPI / Payment Deduction</option>
                  <option value="REFUND_REQUEST">Refund Request</option>
                  <option value="ACCOUNT_ID_HELP">Player UID / Zone ID Correction</option>
                  <option value="OTHER">Other Inquiry</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Subject <span className="text-rose-400">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={ticketSubject}
                  onChange={(e) => setTicketSubject(e.target.value)}
                  placeholder="Brief summary of your request"
                  className="w-full bg-[#070A12] border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Message Details (Min 10 chars) <span className="text-rose-400">*</span>
                </label>
                <textarea
                  rows={3}
                  required
                  minLength={10}
                  value={ticketMessage}
                  onChange={(e) => setTicketMessage(e.target.value)}
                  placeholder="Include your Player UID and any transaction details..."
                  className="w-full bg-[#070A12] border border-slate-700 rounded-xl px-3.5 py-2.5 text-sm text-white"
                />
              </div>
              {ticketNotice && <p className="text-xs text-emerald-400">{ticketNotice}</p>}
              <button
                type="submit"
                className="w-full py-2.5 px-4 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-xl transition-colors"
              >
                Submit Support Ticket
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 bg-[#0D1322] border border-slate-800/80 rounded-2xl p-6 space-y-5">
            <h2 className="font-display text-lg font-bold text-white border-b border-slate-800/80 pb-3">
              Active &amp; Past Tickets ({tickets.length})
            </h2>
            <div className="space-y-4">
              {tickets.map((t) => (
                <div
                  key={t.ticketId}
                  className="bg-[#080C17] border border-slate-800 rounded-xl p-4 space-y-2 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-indigo-300 font-semibold">
                      {t.ticketId} · Order: {t.orderId || 'General'}
                    </span>
                    <span className="font-mono font-bold text-emerald-400">{t.status}</span>
                  </div>
                  <h3 className="text-sm font-semibold text-white">{t.subject}</h3>
                  <p className="text-slate-300 leading-relaxed">{t.message}</p>
                  {t.adminReply && (
                    <div className="mt-2 pt-2 border-t border-slate-800 text-indigo-200">
                      <strong className="text-indigo-400">Support Desk Response:</strong>{' '}
                      {t.adminReply}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Tab 4: Profile & PII Isolation */}
      {activeTab === 'profile' && (
        <div className="bg-[#0D1322] border border-slate-800/80 rounded-2xl p-6 lg:p-8 max-w-2xl space-y-6">
          <div className="border-b border-slate-800/80 pb-4">
            <h2 className="font-display text-lg font-bold text-white">
              Profile Management &amp; Isolated PII Vault
            </h2>
            <p className="text-xs text-slate-400">
              Your email and phone number are stored in an isolated owner-only subcollection (`/users/&#123;uid&#125;/private/info`) protected by hardened Firestore security rules.
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              setProfileSavedMsg('Profile preferences updated.');
              setTimeout(() => setProfileSavedMsg(''), 3000);
            }}
            className="space-y-4"
          >
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Gamer Display Name (Public Profile)
              </label>
              <input
                type="text"
                value={profileDisplayName}
                onChange={(e) => setProfileDisplayName(e.target.value)}
                className="w-full bg-[#070A12] border border-slate-700 rounded-xl px-4 py-2.5 text-sm text-white"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Verified Email (Isolated PII Vault)
              </label>
              <input
                type="email"
                disabled
                value={currentUser?.email || 'arjun.sharma@example.in'}
                className="w-full bg-[#080C17] border border-slate-800 rounded-xl px-4 py-2.5 text-sm text-slate-400 cursor-not-allowed"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                SMS / WhatsApp Delivery Alert Phone (Isolated PII Vault)
              </label>
              <input
                type="tel"
                value={profilePhone}
                onChange={(e) => setProfilePhone(e.target.value)}
                className="w-full bg-[#070A12] border border-slate-700 rounded-xl px-4 py-2.5 text-sm font-mono text-white"
              />
            </div>

            {profileSavedMsg && (
              <p className="text-xs text-emerald-400">{profileSavedMsg}</p>
            )}

            <button
              type="submit"
              className="px-5 py-2.5 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-xl transition-colors"
            >
              Save Profile Settings
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
