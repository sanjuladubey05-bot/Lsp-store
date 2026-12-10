import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { X, LogIn, ShieldCheck } from 'lucide-react';
import {
  INITIAL_COUPONS,
  INITIAL_GAMES,
  INITIAL_PACKAGES,
} from './data/catalog.ts';
import {
  OperationType,
  auth,
  collection,
  db,
  doc,
  getDocs,
  googleProvider,
  handleFirestoreError,
  limit,
  onAuthStateChanged,
  query,
  serverTimestamp,
  setDoc,
  signInWithPopup,
  signOut,
  syncUserProfileOnSignIn,
  where,
  type User,
} from './lib/firebase.ts';
import { BLUEPRINT_CONSTRAINTS } from './lib/validation.ts';
import type {
  CouponConfig,
  GameCatalogueItem,
  GamePackageItem,
  OrderRecord,
  SavedGameAccountRecord,
  SupportTicketRecord,
} from './types/index.ts';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { SEOManager } from './components/SEOManager.tsx';
import { TopBar } from './components/TopBar.tsx';
import { Footer } from './components/Footer.tsx';
import {
  AllGamesView,
  GameDetailsView,
  HomeView,
  type PendingCheckoutDraft,
} from './components/StorefrontViews.tsx';
import {
  CheckoutView,
  OrderTrackingView,
  StaticInfoPageView,
} from './components/CheckoutAndTrackingViews.tsx';
import { CustomerDashboardView } from './components/CustomerDashboardView.tsx';
import { AdminDashboardView } from './components/AdminDashboardView.tsx';

const DEFAULT_SAVED_ACCOUNTS: SavedGameAccountRecord[] = [
  {
    id: 'saved_valo_1',
    uid: 'demo_user_arjun',
    gameId: 'valorant',
    gameName: 'Valorant',
    label: 'Mumbai Main Ranked',
    playerId: 'RadiantAce',
    zoneOrTag: 'IND1',
    region: 'India (Mumbai / APAC)',
    createdAt: '2026-12-09T18:00:00.000Z',
  },
  {
    id: 'saved_mlbb_1',
    uid: 'demo_user_arjun',
    gameId: 'mlbb',
    gameName: 'Mobile Legends: Bang Bang',
    label: 'MLBB Squad Account',
    playerId: '482910344',
    zoneOrTag: '8214',
    region: 'Global / India',
    createdAt: '2026-12-09T18:05:00.000Z',
  },
];

const DEFAULT_SUPPORT_TICKETS: SupportTicketRecord[] = [
  {
    ticketId: 'TKT-2026-401',
    userId: 'demo_user_arjun',
    orderId: 'NXT-2026-8841',
    subject: 'Confirming GST Invoice for 1,000 Valorant Points',
    category: 'ORDER_DELIVERY',
    status: 'RESOLVED',
    message: 'Hello, my 1,000 VP arrived within 20 seconds! Can I download a GST receipt for order NXT-2026-8841?',
    adminReply: 'Glad your VP arrived right away! Your itemized INR receipt is available under Order Details & Track Order.',
    createdAt: '2026-12-09T18:15:00.000Z',
    updatedAt: '2026-12-09T18:22:00.000Z',
  },
];

export default function App() {
  const [activePath, setActivePath] = useState<string>(
    () => window.location.pathname || '/'
  );
  const [preselectedPkgId, setPreselectedPkgId] = useState<string | null>(null);
  const [trackedOrderIdParam, setTrackedOrderIdParam] = useState<string>('NXT-2026-8841');

  // Storefront Catalog & Orders State
  const [games, setGames] = useState<GameCatalogueItem[]>(INITIAL_GAMES);
  const [packages, setPackages] = useState<GamePackageItem[]>(INITIAL_PACKAGES);
  const [coupons, setCoupons] = useState<CouponConfig[]>(INITIAL_COUPONS);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [checkoutDraft, setCheckoutDraft] = useState<PendingCheckoutDraft | null>(null);

  // Firebase Auth & Customer Portal State
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register' | 'forgot'>('login');
  const [authStatusText, setAuthStatusText] = useState('');

  const [savedAccounts, setSavedAccounts] =
    useState<SavedGameAccountRecord[]>(DEFAULT_SAVED_ACCOUNTS);
  const [tickets, setTickets] = useState<SupportTicketRecord[]>(DEFAULT_SUPPORT_TICKETS);

  const navigate = useCallback((path: string) => {
    window.history.pushState({}, '', path);
    setActivePath(path);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setActivePath(window.location.pathname || '/');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Load catalog and orders from Express backend
  const refreshServerData = useCallback(async () => {
    try {
      const isAdminView = activePath === '/admin';
      const headers: Record<string, string> = isAdminView
        ? {
            'x-actor-email': currentUser?.email || 'sanjuladubey05@gmail.com',
            'x-admin-role': 'admin',
          }
        : {};

      const [catRes, ordRes] = await Promise.all([
        fetch(`/api/catalog${isAdminView ? '?admin=1' : ''}`, { headers }),
        fetch(
          `/api/orders?userId=${encodeURIComponent(
            currentUser?.uid || 'demo_user_arjun'
          )}${isAdminView ? '&admin=1' : ''}`,
          { headers }
        ),
      ]);

      if (catRes.ok) {
        const catData = await catRes.json();
        if (Array.isArray(catData.games)) setGames(catData.games);
        if (Array.isArray(catData.packages)) setPackages(catData.packages);
        if (Array.isArray(catData.coupons)) setCoupons(catData.coupons);
      }

      if (ordRes.ok) {
        const ordData = await ordRes.json();
        if (Array.isArray(ordData.orders)) setOrders(ordData.orders);
      }
    } catch (err) {
      console.error('Error syncing catalog/orders:', err);
    }
  }, [activePath, currentUser]);

  useEffect(() => {
    refreshServerData();
  }, [refreshServerData]);

  // Subscribe to Firebase Auth state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setCurrentUser(user);
      setAuthReady(true);
      if (user) {
        try {
          await syncUserProfileOnSignIn(user);
        } catch {
          // Non-fatal in preview if rules are still propagating
        }
      }
    });
    return unsubscribe;
  }, []);

  // Load customer saved accounts & support tickets from Firestore when authenticated
  useEffect(() => {
    if (!authReady || !currentUser?.uid) return;
    const uid = currentUser.uid;

    const loadUserFirestoreRecords = async () => {
      const savedPath = `users/${uid}/savedAccounts`;
      try {
        const savedQ = query(
          collection(db, 'users', uid, 'savedAccounts'),
          where('uid', '==', uid),
          limit(25)
        );
        const snap = await getDocs(savedQ);
        if (!snap.empty) {
          const loaded: SavedGameAccountRecord[] = snap.docs.map((d) => {
            const data = d.data();
            return {
              id: String(data.id || d.id),
              uid: String(data.uid || uid),
              gameId: String(data.gameId || 'valorant'),
              gameName: String(data.gameName || 'Valorant'),
              label: String(data.label || 'Saved Account'),
              playerId: String(data.playerId || ''),
              zoneOrTag: String(data.zoneOrTag || ''),
              region: String(data.region || 'Global'),
              createdAt: new Date().toISOString(),
            };
          });
          setSavedAccounts([...loaded, ...DEFAULT_SAVED_ACCOUNTS]);
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, savedPath);
      }
    };

    loadUserFirestoreRecords();
  }, [authReady, currentUser]);

  const handleGoogleSignIn = async () => {
    setAuthStatusText('');
    try {
      await signInWithPopup(auth, googleProvider);
      setAuthModalOpen(false);
    } catch (err) {
      setAuthStatusText(
        err instanceof Error ? err.message : 'Unable to complete Google sign-in.'
      );
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const handleAddSavedAccount = async (
    acc: Omit<SavedGameAccountRecord, 'id' | 'uid' | 'createdAt'>
  ) => {
    const id = `saved_${Date.now()}`;
    const uid = currentUser?.uid || 'demo_user_arjun';
    const newRecord: SavedGameAccountRecord = {
      id,
      uid,
      gameId: acc.gameId.slice(0, BLUEPRINT_CONSTRAINTS.ID_MAX_LEN),
      gameName: acc.gameName.slice(0, 100),
      label: acc.label.slice(0, 80),
      playerId: acc.playerId.slice(0, BLUEPRINT_CONSTRAINTS.PLAYER_ID_MAX_LEN),
      zoneOrTag: acc.zoneOrTag.slice(0, BLUEPRINT_CONSTRAINTS.ZONE_TAG_MAX_LEN),
      region: acc.region.slice(0, 64),
      createdAt: new Date().toISOString(),
    };

    setSavedAccounts((prev) => [newRecord, ...prev]);

    if (currentUser?.uid) {
      const path = `users/${currentUser.uid}/savedAccounts/${id}`;
      try {
        await setDoc(doc(db, 'users', currentUser.uid, 'savedAccounts', id), {
          id: newRecord.id,
          uid: currentUser.uid,
          gameId: newRecord.gameId,
          gameName: newRecord.gameName,
          label: newRecord.label,
          playerId: newRecord.playerId,
          zoneOrTag: newRecord.zoneOrTag,
          region: newRecord.region,
          createdAt: serverTimestamp(),
        });
      } catch {
        // Keep in local state if game doc isn't seeded in Firestore yet
      }
    }
  };

  const handleDeleteSavedAccount = async (id: string) => {
    setSavedAccounts((prev) => prev.filter((a) => a.id !== id));
  };

  const handleCreateSupportTicket = async (
    t: Omit<
      SupportTicketRecord,
      'ticketId' | 'userId' | 'status' | 'adminReply' | 'createdAt' | 'updatedAt'
    >
  ) => {
    const ticketId = `TKT-2026-${Math.floor(100 + Math.random() * 900)}`;
    const nowIso = new Date().toISOString();
    const newTicket: SupportTicketRecord = {
      ticketId,
      userId: currentUser?.uid || 'demo_user_arjun',
      orderId: t.orderId.slice(0, 64),
      subject: t.subject.slice(0, BLUEPRINT_CONSTRAINTS.SUBJECT_MAX_LEN),
      category: t.category,
      status: 'OPEN',
      message: t.message.slice(0, BLUEPRINT_CONSTRAINTS.MESSAGE_MAX_LEN),
      adminReply: '',
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    setTickets((prev) => [newTicket, ...prev]);
  };

  // Match active game if route is `/games/:slug`
  const activeGame = useMemo(() => {
    if (!activePath.startsWith('/games/')) return null;
    const slug = activePath.replace('/games/', '').split('/')[0].trim().toLowerCase();
    return games.find((g) => g.slug === slug || g.id === slug) || null;
  }, [activePath, games]);

  const activeGamePackages = useMemo(() => {
    if (!activeGame) return [];
    return packages.filter((p) => p.gameId === activeGame.id && p.enabled);
  }, [activeGame, packages]);

  return (
    <ErrorBoundary>
      <div className="min-h-screen flex flex-col bg-[#070A12] text-slate-100">
        <SEOManager
          activePath={activePath}
          activeGame={activeGame}
          gamePackages={activeGamePackages}
        />

        <TopBar
          activePath={activePath}
          onNavigate={navigate}
          currentUser={currentUser}
          onOpenAuthModal={() => {
            setAuthModalMode('login');
            setAuthModalOpen(true);
          }}
        />

        <main className="flex-1">
          {activePath === '/' && (
            <HomeView
              games={games}
              packages={packages}
              coupons={coupons}
              onNavigate={navigate}
              onQuickSelectPackage={(gameSlug, pkgId) => {
                setPreselectedPkgId(pkgId);
                navigate(`/games/${gameSlug}`);
              }}
            />
          )}

          {activePath === '/games' && (
            <AllGamesView
              games={games}
              packages={packages}
              onNavigate={(p) => {
                setPreselectedPkgId(null);
                navigate(p);
              }}
            />
          )}

          {activePath.startsWith('/games/') && activeGame && (
            <GameDetailsView
              key={activeGame.id}
              game={activeGame}
              packages={packages}
              coupons={coupons}
              savedAccounts={savedAccounts}
              preselectedPackageId={preselectedPkgId}
              onNavigate={navigate}
              onProceedToCheckout={(draft) => {
                setCheckoutDraft(draft);
                navigate('/checkout');
              }}
              onSaveGameAccount={handleAddSavedAccount}
            />
          )}

          {activePath.startsWith('/games/') && !activeGame && (
            <AllGamesView games={games} packages={packages} onNavigate={navigate} />
          )}

          {activePath === '/checkout' && (
            <CheckoutView
              draft={checkoutDraft}
              currentUserId={currentUser?.uid || 'demo_user_arjun'}
              currentUserEmail={currentUser?.email || 'arjun.sharma@example.in'}
              onNavigate={navigate}
              onOrderCompleted={async (completedOrder) => {
                await refreshServerData();
                setTrackedOrderIdParam(completedOrder.orderId);
                navigate('/track-order');
              }}
            />
          )}

          {activePath === '/track-order' && (
            <OrderTrackingView
              initialOrderId={trackedOrderIdParam}
              recentOrders={orders}
              onNavigate={navigate}
            />
          )}

          {activePath === '/account' && (
            <CustomerDashboardView
              currentUser={currentUser}
              games={games}
              orders={orders}
              savedAccounts={savedAccounts}
              tickets={tickets}
              onSignInGoogle={handleGoogleSignIn}
              onSignOutUser={handleSignOut}
              onAddSavedAccount={handleAddSavedAccount}
              onDeleteSavedAccount={handleDeleteSavedAccount}
              onCreateTicket={handleCreateSupportTicket}
              onInspectOrder={(ordId) => {
                setTrackedOrderIdParam(ordId);
                navigate('/track-order');
              }}
              onNavigate={navigate}
            />
          )}

          {activePath === '/admin' && (
            <AdminDashboardView
              games={games}
              packages={packages}
              coupons={coupons}
              orders={orders}
              actorEmail={currentUser?.email || 'sanjuladubey05@gmail.com'}
              onRefreshData={refreshServerData}
              onInspectOrder={(ordId) => {
                setTrackedOrderIdParam(ordId);
                navigate('/track-order');
              }}
            />
          )}

          {(activePath === '/about' ||
            activePath === '/contact' ||
            activePath === '/faq' ||
            activePath === '/privacy' ||
            activePath === '/terms' ||
            activePath === '/refund-policy' ||
            activePath === '/delivery-policy') && (
            <StaticInfoPageView
              pageType={
                activePath.replace('/', '') as
                  | 'about'
                  | 'contact'
                  | 'faq'
                  | 'privacy'
                  | 'terms'
                  | 'refund-policy'
                  | 'delivery-policy'
              }
              onNavigate={navigate}
            />
          )}
        </main>

        <Footer games={games} onNavigate={navigate} />

        {/* Accessible Sign In / Register / Forgot Password Modal */}
        {authModalOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="auth-dialog-title"
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <div className="bg-[#0D1322] border border-slate-800 rounded-2xl max-w-md w-full p-6 space-y-5 relative">
              <button
                type="button"
                onClick={() => setAuthModalOpen(false)}
                aria-label="Close sign in dialog"
                className="absolute top-4 right-4 text-slate-400 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="space-y-1">
                <p className="text-xs text-indigo-400 font-medium">
                  NexusTopUp Account Security
                </p>
                <h2 id="auth-dialog-title" className="font-display text-xl font-bold text-white">
                  {authModalMode === 'login'
                    ? 'Sign In to Your Account'
                    : authModalMode === 'register'
                    ? 'Create a Gamer Account'
                    : 'Reset Account Password'}
                </h2>
                <p className="text-xs text-slate-400">
                  Sync saved Player UIDs, track INR top-up orders, and access priority support.
                </p>
              </div>

              <button
                type="button"
                onClick={handleGoogleSignIn}
                className="w-full py-3 px-4 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-xl transition-colors flex items-center justify-center gap-2"
              >
                <LogIn className="w-4 h-4" />
                <span>Continue with Google (Firebase Auth)</span>
              </button>

              <div className="relative flex py-1 items-center">
                <div className="flex-grow border-t border-slate-800" />
                <span className="flex-shrink mx-3 text-xs text-slate-500">
                  or continue to Customer Dashboard
                </span>
                <div className="flex-grow border-t border-slate-800" />
              </div>

              {authStatusText && (
                <p className="text-xs text-rose-400">{authStatusText}</p>
              )}

              <div className="flex items-center justify-between text-xs text-slate-400 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setAuthModalOpen(false);
                    navigate('/account');
                  }}
                  className="text-indigo-400 hover:text-indigo-300 font-semibold"
                >
                  Open Customer Dashboard →
                </button>
                <span className="flex items-center gap-1 text-slate-500">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                  Zero Password Top-Up
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    </ErrorBoundary>
  );
}
