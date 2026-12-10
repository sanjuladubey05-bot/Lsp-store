import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  HelpCircle,
  Search,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import { HERO_BANNER_IMAGE } from '../data/catalog.ts';
import { evaluateCouponDiscount, formatInr } from '../lib/pricing.ts';
import { validatePlayerAccountInputs } from '../lib/validation.ts';
import type {
  CouponConfig,
  GameCatalogueItem,
  GamePackageItem,
  SavedGameAccountRecord,
} from '../types/index.ts';
import { ResilientGameArtwork } from './ResilientGameArtwork.tsx';

export interface PendingCheckoutDraft {
  game: GameCatalogueItem;
  pkg: GamePackageItem;
  playerId: string;
  zoneOrTag: string;
  region: string;
  couponCode: string;
  discountInr: number;
  finalAmountInr: number;
}

interface HomeViewProps {
  games: GameCatalogueItem[];
  packages: GamePackageItem[];
  coupons: CouponConfig[];
  onNavigate: (path: string) => void;
  onQuickSelectPackage: (gameSlug: string, packageId: string) => void;
}

export function HomeView({
  games,
  packages,
  coupons,
  onNavigate,
  onQuickSelectPackage,
}: HomeViewProps) {
  const enabledGames = useMemo(() => games.filter((g) => g.enabled), [games]);
  const popularPackages = useMemo(
    () => packages.filter((p) => p.enabled && p.popular).slice(0, 6),
    [packages]
  );

  const getStartingPrice = (gameId: string) => {
    const gamePkgs = packages.filter((p) => p.gameId === gameId && p.enabled);
    if (gamePkgs.length === 0) return 85;
    return Math.min(...gamePkgs.map((p) => p.sellingPriceInr));
  };

  return (
    <div className="space-y-16 pb-12">
      {/* Slim promotional bar (<= 40px height) */}
      {coupons.length > 0 && (
        <div className="bg-[#0E1526] border-b border-slate-800/80 py-2 px-6">
          <div className="max-w-[1280px] mx-auto flex items-center justify-between text-xs text-slate-300">
            <p className="truncate">
              Active Store Offer: Use code{' '}
              <span className="font-mono font-semibold text-indigo-400">
                {coupons[0].code}
              </span>{' '}
              at checkout — {coupons[0].description}
            </p>
            <button
              type="button"
              onClick={() => onNavigate('/games')}
              className="text-indigo-400 hover:text-indigo-300 font-medium whitespace-nowrap shrink-0 ml-4"
            >
              Browse Catalog →
            </button>
          </div>
        </div>
      )}

      {/* Section 1: Storefront Hero (2-Column Balanced Split + Full-Width Trust Strip below) */}
      <section className="max-w-[1280px] mx-auto px-6 pt-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-6 bg-[#0D1322] border border-slate-800/80 rounded-2xl p-6 sm:p-8 lg:p-10 flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-indigo-400 font-medium">
                <span className="whitespace-nowrap">Direct UID Top-Up</span>
                <span aria-hidden="true">·</span>
                <span className="whitespace-nowrap">Razorpay INR Checkout</span>
                <span aria-hidden="true">·</span>
                <span className="whitespace-nowrap">MooGold Fulfilment</span>
              </div>

              <h1
                className="font-display font-bold text-white tracking-tight leading-[1.12]"
                style={{ fontSize: 'clamp(2.25rem, 3.6vw, 3.35rem)' }}
              >
                Instant Game Currency Delivered Straight to Your Player ID.
              </h1>

              <p className="text-base text-slate-300 leading-relaxed max-w-[62ch]">
                Top up Valorant Points, MLBB Diamonds, PUBG Mobile UC, Genshin Impact
                Genesis Crystals, Roblox Robux, Free Fire MAX, and Honor of Kings Tokens
                in Indian Rupees (₹) with cryptographic payment verification.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                type="button"
                onClick={() => onNavigate('/games')}
                className="px-6 py-3 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-xl transition-colors flex items-center gap-2 whitespace-nowrap shrink-0"
              >
                <span>Browse All Games</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('/track-order')}
                className="px-5 py-3 text-sm font-semibold text-slate-200 bg-[#151E32] hover:bg-[#1C2842] border border-slate-700/80 rounded-xl transition-colors whitespace-nowrap shrink-0"
              >
                Track Order Status
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 relative rounded-2xl overflow-hidden border border-slate-800/80 min-h-[340px] lg:h-full bg-[#0D1322] group">
            <img
              src={HERO_BANNER_IMAGE}
              alt="NexusTopUp Featured Esports Digital Storefront"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent" />
            <div className="absolute bottom-0 inset-x-0 p-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="space-y-1">
                <p className="text-xs text-indigo-300 font-medium">
                  Featured Direct UID Recharge · Mumbai &amp; Global Servers
                </p>
                <h2 className="font-display text-2xl font-bold text-white">
                  Valorant Points &amp; MLBB Weekly Passes
                </h2>
                <p className="text-sm text-slate-300 font-mono tabular-nums">
                  Starting from ₹85 · Instant automated dispatch
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('/games/valorant')}
                className="px-4 py-2.5 text-xs font-semibold text-white bg-indigo-600/95 hover:bg-indigo-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Top Up Valorant VP
              </button>
            </div>
          </div>
        </div>

        {/* Full-Width 4-Column Trust & Quantitative Metrics Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mt-6">
          <div className="bg-[#0D1322] border border-slate-800/80 rounded-xl p-5 space-y-1">
            <p className="font-mono text-xl font-bold text-white tabular-nums">
              10–60 sec
            </p>
            <p className="text-xs text-slate-400">
              Automated MooGold API dispatch after payment verification
            </p>
          </div>
          <div className="bg-[#0D1322] border border-slate-800/80 rounded-xl p-5 space-y-1">
            <p className="font-mono text-xl font-bold text-white tabular-nums">
              100% INR (₹)
            </p>
            <p className="text-xs text-slate-400">
              Native UPI, UPI QR, Cards &amp; Net Banking via Razorpay
            </p>
          </div>
          <div className="bg-[#0D1322] border border-slate-800/80 rounded-xl p-5 space-y-1">
            <p className="font-mono text-xl font-bold text-white tabular-nums">
              Zero Password
            </p>
            <p className="text-xs text-slate-400">
              Only public Player UID &amp; Zone/Tagline required for recharge
            </p>
          </div>
          <div className="bg-[#0D1322] border border-slate-800/80 rounded-xl p-5 space-y-1">
            <p className="font-mono text-xl font-bold text-white tabular-nums">
              7 Official Titles
            </p>
            <p className="text-xs text-slate-400">
              Live wholesaler product ID mapping with audit-trailed delivery
            </p>
          </div>
        </div>
      </section>

      {/* Section 2: Featured Games Catalogue Grid (3-column desktop) */}
      <section className="max-w-[1280px] mx-auto px-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-800/80 pb-4">
          <div className="space-y-1">
            <h2 className="font-display text-2xl font-bold text-white">
              Official Game Top-Up Catalog
            </h2>
            <p className="text-sm text-slate-400">
              Select your game to enter your Player UID and choose a currency package.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('/games')}
            className="text-sm font-semibold text-indigo-400 hover:text-indigo-300 transition-colors whitespace-nowrap shrink-0"
          >
            View All {enabledGames.length} Games →
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {enabledGames.map((game) => {
            const startPrice = getStartingPrice(game.id);
            return (
              <article
                key={game.id}
                onClick={() => onNavigate(`/games/${game.slug}`)}
                className="group cursor-pointer bg-[#0D1322] border border-slate-800/80 hover:border-indigo-500/60 rounded-2xl overflow-hidden transition-all duration-150 hover:-translate-y-0.5 flex flex-col justify-between"
              >
                <div>
                  <ResilientGameArtwork
                    gameId={game.id}
                    title={game.name}
                    src={game.bannerUrl}
                    alt={`${game.name} — ${game.currencyName} Top-Up`}
                    aspectClass="aspect-[4/3]"
                  />

                  <div className="p-6 space-y-2.5">
                    {/* Clean unboxed metadata with typographic separators */}
                    <div className="flex items-center gap-2 text-xs text-slate-400">
                      <span>{game.publisher}</span>
                      <span aria-hidden="true">·</span>
                      <span>{game.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{game.deliveryMethod}</span>
                    </div>

                    <h3 className="font-display text-lg font-semibold text-white group-hover:text-indigo-300 transition-colors">
                      {game.name}
                    </h3>

                    <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed">
                      {game.description}
                    </p>
                  </div>
                </div>

                <div className="px-6 pb-6 pt-3 border-t border-slate-800/60 flex items-center justify-between">
                  <div>
                    <span className="text-xs text-slate-400 block">Starting from</span>
                    <span className="font-mono text-base font-bold text-white tabular-nums">
                      {formatInr(startPrice)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onNavigate(`/games/${game.slug}`);
                    }}
                    className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 group-hover:bg-indigo-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    Top Up {game.shortName}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Section 3: Popular Currency Packages */}
      <section className="max-w-[1280px] mx-auto px-6 space-y-6">
        <div className="border-b border-slate-800/80 pb-4 space-y-1">
          <h2 className="font-display text-2xl font-bold text-white">
            Most Popular Instant Denominations
          </h2>
          <p className="text-sm text-slate-400">
            Best-selling Battle Pass, Weekly Diamond Pass, and Welkin Moon packages with instant INR pricing.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {popularPackages.map((pkg) => {
            const game = games.find((g) => g.id === pkg.gameId);
            if (!game) return null;
            const savings = Math.max(0, pkg.originalPriceInr - pkg.sellingPriceInr);
            return (
              <div
                key={pkg.id}
                className="bg-[#0D1322] border border-slate-800/80 rounded-xl p-6 flex flex-col justify-between space-y-5"
              >
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <span>{game.name}</span>
                    <span aria-hidden="true">·</span>
                    <span>{pkg.bonusText}</span>
                  </div>
                  <h3 className="font-display text-lg font-semibold text-white">
                    {pkg.name}
                  </h3>
                  <p className="text-xs text-slate-400">
                    {game.deliveryTimeEstimate} · MooGold ID #{pkg.moogoldVariationId}
                  </p>
                </div>

                <div className="pt-4 border-t border-slate-800/60 flex items-center justify-between gap-4">
                  <div>
                    <div className="flex items-baseline gap-2">
                      <span className="font-mono text-lg font-bold text-white tabular-nums">
                        {formatInr(pkg.sellingPriceInr)}
                      </span>
                      {pkg.originalPriceInr > pkg.sellingPriceInr && (
                        <span className="font-mono text-xs text-slate-500 line-through tabular-nums">
                          {formatInr(pkg.originalPriceInr)}
                        </span>
                      )}
                    </div>
                    {savings > 0 && (
                      <span className="text-xs text-emerald-400 font-mono tabular-nums">
                        Save {formatInr(savings)}
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onQuickSelectPackage(game.slug, pkg.id)}
                    className="px-4 py-2 text-xs font-semibold text-white bg-[#17223B] hover:bg-indigo-600 border border-slate-700/80 hover:border-indigo-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    Select Package
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

interface AllGamesViewProps {
  games: GameCatalogueItem[];
  packages: GamePackageItem[];
  onNavigate: (path: string) => void;
}

export function AllGamesView({ games, packages, onNavigate }: AllGamesViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');

  const categories = [
    'ALL',
    'FPS & Tactical',
    'MOBA',
    'Battle Royale',
    'Action RPG',
    'Sandbox & Metaverse',
  ];

  const filteredGames = useMemo(() => {
    return games.filter((g) => {
      if (!g.enabled) return false;
      const matchesCat =
        selectedCategory === 'ALL' || g.category === selectedCategory;
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        g.name.toLowerCase().includes(q) ||
        g.shortName.toLowerCase().includes(q) ||
        g.currencyName.toLowerCase().includes(q) ||
        g.publisher.toLowerCase().includes(q);
      return matchesCat && matchesSearch;
    });
  }, [games, searchQuery, selectedCategory]);

  const getStartingPrice = (gameId: string) => {
    const gamePkgs = packages.filter((p) => p.gameId === gameId && p.enabled);
    if (gamePkgs.length === 0) return 85;
    return Math.min(...gamePkgs.map((p) => p.sellingPriceInr));
  };

  return (
    <div className="max-w-[1280px] mx-auto px-6 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-slate-800/80 pb-6">
        <div className="space-y-2">
          <p className="text-xs text-indigo-400 font-medium">
            Official Wholesaler Catalogue · INR Pricing
          </p>
          <h1 className="font-display text-3xl font-bold text-white">
            All Supported Games &amp; Top-Up Currencies
          </h1>
          <p className="text-sm text-slate-400">
            Choose a title below to configure your Player ID, Server Region, and denomination package.
          </p>
        </div>

        {/* Search input */}
        <div className="w-full md:w-80">
          <label htmlFor="catalog-search" className="sr-only">
            Search games or currencies
          </label>
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="catalog-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search Valorant, MLBB, UC, Robux..."
              className="w-full bg-[#0D1322] border border-slate-700/80 focus:border-indigo-500 rounded-xl pl-10 pr-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Interactive Category Segmented Filter Buttons */}
      <div className="flex items-center gap-1.5 p-1.5 bg-[#0D1322] border border-slate-800/80 rounded-xl overflow-x-auto no-scrollbar">
        {categories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSelectedCategory(cat)}
            className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              selectedCategory === cat
                ? 'bg-indigo-600 text-white'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/50'
            }`}
          >
            {cat === 'ALL' ? 'All Games' : cat}
          </button>
        ))}
      </div>

      {filteredGames.length === 0 ? (
        <div className="bg-[#0D1322] border border-slate-800/80 rounded-2xl p-12 text-center space-y-4">
          <p className="text-base font-semibold text-white">
            No games matched "{searchQuery}"
          </p>
          <p className="text-sm text-slate-400">
            Try clearing your search filter or browsing all supported categories.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setSelectedCategory('ALL');
            }}
            className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg transition-colors"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {filteredGames.map((game) => {
            const startPrice = getStartingPrice(game.id);
            const pkgCount = packages.filter(
              (p) => p.gameId === game.id && p.enabled
            ).length;
            return (
              <article
                key={game.id}
                onClick={() => onNavigate(`/games/${game.slug}`)}
                className="group cursor-pointer bg-[#0D1322] border border-slate-800/80 hover:border-indigo-500/60 rounded-2xl overflow-hidden transition-all duration-150 hover:-translate-y-0.5 flex flex-col justify-between"
              >
                <div>
                  <ResilientGameArtwork
                    gameId={game.id}
                    title={game.name}
                    src={game.bannerUrl}
                    alt={`${game.name} — ${game.currencyName}`}
                    aspectClass="aspect-[4/3]"
                  />

                  <div className="p-6 space-y-2.5">
                    <div className="flex items-center gap-2 text-xs text-slate-400">
                      <span>{game.publisher}</span>
                      <span aria-hidden="true">·</span>
                      <span>{game.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{pkgCount} Packages</span>
                    </div>

                    <h2 className="font-display text-lg font-semibold text-white group-hover:text-indigo-300 transition-colors">
                      {game.name} — {game.currencyName}
                    </h2>

                    <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed">
                      {game.description}
                    </p>
                  </div>
                </div>

                <div className="px-6 pb-6 pt-3 border-t border-slate-800/60 flex items-center justify-between">
                  <div>
                    <span className="text-xs text-slate-400 block">From</span>
                    <span className="font-mono text-base font-bold text-white tabular-nums">
                      {formatInr(startPrice)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onNavigate(`/games/${game.slug}`);
                    }}
                    className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 group-hover:bg-indigo-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    Configure Top-Up
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

interface GameDetailsViewProps {
  game: GameCatalogueItem;
  packages: GamePackageItem[];
  coupons: CouponConfig[];
  savedAccounts: SavedGameAccountRecord[];
  preselectedPackageId?: string | null;
  onNavigate: (path: string) => void;
  onProceedToCheckout: (draft: PendingCheckoutDraft) => void;
  onSaveGameAccount?: (account: Omit<SavedGameAccountRecord, 'id' | 'uid' | 'createdAt'>) => void;
}

export function GameDetailsView({
  game,
  packages,
  coupons,
  savedAccounts,
  preselectedPackageId,
  onNavigate,
  onProceedToCheckout,
  onSaveGameAccount,
}: GameDetailsViewProps) {
  const gamePackages = useMemo(
    () => packages.filter((p) => p.gameId === game.id && p.enabled),
    [packages, game.id]
  );

  const [selectedPkgId, setSelectedPkgId] = useState<string>(
    preselectedPackageId && gamePackages.some((p) => p.id === preselectedPackageId)
      ? preselectedPackageId
      : gamePackages.find((p) => p.popular)?.id || gamePackages[0]?.id || ''
  );

  const [playerId, setPlayerId] = useState('');
  const [zoneOrTag, setZoneOrTag] = useState('');
  const [region, setRegion] = useState(game.regions[0] || 'Global');
  const [couponInput, setCouponInput] = useState('');
  const [appliedCouponCode, setAppliedCouponCode] = useState('');
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
  const [couponMessage, setCouponMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );
  const [showIdHelper, setShowIdHelper] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');

  const selectedPackage = useMemo(
    () => gamePackages.find((p) => p.id === selectedPkgId) || gamePackages[0] || null,
    [gamePackages, selectedPkgId]
  );

  const matchingSavedAccounts = useMemo(
    () => savedAccounts.filter((acc) => acc.gameId === game.id),
    [savedAccounts, game.id]
  );

  const couponEvaluation = useMemo(() => {
    const subtotal = selectedPackage?.sellingPriceInr || 0;
    if (!appliedCouponCode) {
      return { valid: false, discountInr: 0, finalAmountInr: subtotal };
    }
    const foundCoupon = coupons.find(
      (c) => c.code.toUpperCase() === appliedCouponCode.toUpperCase()
    );
    return evaluateCouponDiscount(subtotal, foundCoupon);
  }, [selectedPackage, appliedCouponCode, coupons]);

  const handleApplyCoupon = (codeToApply?: string) => {
    const code = (codeToApply ?? couponInput).trim().toUpperCase();
    if (!code) {
      setAppliedCouponCode('');
      setCouponMessage(null);
      return;
    }
    const found = coupons.find((c) => c.code.toUpperCase() === code);
    const evalRes = evaluateCouponDiscount(selectedPackage?.sellingPriceInr || 0, found);
    if (!evalRes.valid) {
      setAppliedCouponCode('');
      setCouponMessage({ type: 'err', text: evalRes.reason || 'Invalid coupon code.' });
      return;
    }
    setCouponInput(code);
    setAppliedCouponCode(code);
    setCouponMessage({
      type: 'ok',
      text: `Coupon ${code} applied! You save ${formatInr(evalRes.discountInr)}.`,
    });
  };

  const handleContinueToCheckout = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPackage) return;

    const validation = validatePlayerAccountInputs(game, playerId, zoneOrTag, region);
    if (!validation.valid) {
      setValidationErrors(validation.errors);
      return;
    }
    setValidationErrors({});

    onProceedToCheckout({
      game,
      pkg: selectedPackage,
      playerId: playerId.trim(),
      zoneOrTag: zoneOrTag.trim(),
      region,
      couponCode: couponEvaluation.valid ? appliedCouponCode : '',
      discountInr: couponEvaluation.valid ? couponEvaluation.discountInr : 0,
      finalAmountInr: couponEvaluation.finalAmountInr,
    });
  };

  const handleSaveCurrentAccount = () => {
    const validation = validatePlayerAccountInputs(game, playerId, zoneOrTag, region);
    if (!validation.valid) {
      setValidationErrors(validation.errors);
      return;
    }
    setValidationErrors({});
    if (onSaveGameAccount) {
      onSaveGameAccount({
        gameId: game.id,
        gameName: game.name,
        label: `${game.shortName} (${playerId.trim()})`,
        playerId: playerId.trim(),
        zoneOrTag: zoneOrTag.trim(),
        region,
      });
      setSavedNotice('Player ID saved to your account for 1-click future top-ups.');
      setTimeout(() => setSavedNotice(''), 4000);
    }
  };

  return (
    <div className="max-w-[1280px] mx-auto px-6 py-8 space-y-10">
      {/* Breadcrumb Navigation */}
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs text-slate-400">
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('/');
          }}
          className="hover:text-white transition-colors"
        >
          Home
        </a>
        <span aria-hidden="true">/</span>
        <a
          href="/games"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('/games');
          }}
          className="hover:text-white transition-colors"
        >
          All Games
        </a>
        <span aria-hidden="true">/</span>
        <span className="text-slate-200 font-medium">{game.name}</span>
      </nav>

      {/* Game Header Banner */}
      <div className="bg-[#0D1322] border border-slate-800/80 rounded-2xl p-6 lg:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-4 rounded-xl overflow-hidden border border-slate-800/80">
          <ResilientGameArtwork
            gameId={game.id}
            title={game.name}
            src={game.bannerUrl}
            alt={game.name}
            aspectClass="aspect-[16/10]"
          />
        </div>
        <div className="lg:col-span-8 space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-xs text-indigo-400 font-medium">
            <span>{game.publisher}</span>
            <span aria-hidden="true">·</span>
            <span>{game.currencyName}</span>
            <span aria-hidden="true">·</span>
            <span>{game.deliveryTimeEstimate}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              MooGold Catalog #{game.moogoldProductId}
            </span>
          </div>
          <h1 className="font-display text-2xl lg:text-3xl font-bold text-white">
            {game.name} — Instant {game.currencyName} Top-Up
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed max-w-[70ch]">
            {game.description}
          </p>
        </div>
      </div>

      {/* Main 2-Column Layout: Configuration Steps Left + Contiguous Purchase Module Right */}
      <form
        onSubmit={handleContinueToCheckout}
        className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
      >
        <div className="lg:col-span-7 space-y-8">
          {/* Step 1: Enter Game Account Details */}
          <section className="bg-[#0D1322] border border-slate-800/80 rounded-2xl p-6 lg:p-8 space-y-6">
            <div className="flex items-center justify-between gap-4 border-b border-slate-800/80 pb-4">
              <div>
                <h2 className="font-display text-lg font-bold text-white">
                  01. Enter {game.shortName} Account Details
                </h2>
                <p className="text-xs text-slate-400">
                  Currency is credited directly to the Player ID and Server Region entered below.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowIdHelper((prev) => !prev)}
                className="text-xs font-medium text-indigo-400 hover:text-indigo-300 flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                <HelpCircle className="w-3.5 h-3.5" />
                <span>Where to find ID?</span>
              </button>
            </div>

            {showIdHelper && (
              <div className="bg-[#131C31] border border-slate-700/80 rounded-xl p-4 text-xs text-slate-300 leading-relaxed">
                <strong className="text-white block mb-1">
                  How to locate your {game.name} ID:
                </strong>
                {game.howToFindId}
              </div>
            )}

            {/* Quick-Fill from Saved Game IDs */}
            {matchingSavedAccounts.length > 0 && (
              <div className="space-y-2">
                <label className="text-xs font-medium text-slate-300 block">
                  Quick-Fill from Your Saved {game.shortName} Accounts
                </label>
                <div className="flex flex-wrap gap-2">
                  {matchingSavedAccounts.map((acc) => (
                    <button
                      key={acc.id}
                      type="button"
                      onClick={() => {
                        setPlayerId(acc.playerId);
                        setZoneOrTag(acc.zoneOrTag);
                        if (game.regions.includes(acc.region)) {
                          setRegion(acc.region);
                        }
                        setValidationErrors({});
                      }}
                      className="px-3 py-1.5 text-xs font-medium bg-[#151F36] hover:bg-indigo-600/30 border border-slate-700 hover:border-indigo-500 rounded-lg text-slate-200 transition-colors"
                    >
                      {acc.label}: <span className="font-mono">{acc.playerId}</span>
                      {acc.zoneOrTag ? ` (${acc.zoneOrTag})` : ''}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              {game.inputFields.map((field) => {
                const value = field.key === 'playerId' ? playerId : zoneOrTag;
                const errorText = validationErrors[field.key];
                return (
                  <div key={field.key} className="space-y-1.5">
                    <label
                      htmlFor={`input-${field.key}`}
                      className="block text-xs font-semibold text-slate-200"
                    >
                      {field.label} {field.required && <span className="text-rose-400">*</span>}
                    </label>
                    <input
                      id={`input-${field.key}`}
                      type="text"
                      value={value}
                      onChange={(e) => {
                        if (field.key === 'playerId') {
                          setPlayerId(e.target.value);
                        } else {
                          setZoneOrTag(e.target.value);
                        }
                        if (validationErrors[field.key]) {
                          setValidationErrors((prev) => ({ ...prev, [field.key]: '' }));
                        }
                      }}
                      placeholder={field.placeholder}
                      className={`w-full bg-[#070A12] border ${
                        errorText ? 'border-rose-500' : 'border-slate-700/80 focus:border-indigo-500'
                      } rounded-xl px-4 py-2.5 text-sm text-white font-mono placeholder:font-sans placeholder:text-slate-500 focus:outline-none`}
                    />
                    {errorText ? (
                      <p className="text-xs text-rose-400">{errorText}</p>
                    ) : (
                      <p className="text-xs text-slate-400">{field.helperText}</p>
                    )}
                  </div>
                );
              })}

              {/* Server / Region Selector */}
              <div className="space-y-1.5">
                <label
                  htmlFor="input-server-region"
                  className="block text-xs font-semibold text-slate-200"
                >
                  Server / Region <span className="text-rose-400">*</span>
                </label>
                <select
                  id="input-server-region"
                  value={region}
                  onChange={(e) => setRegion(e.target.value)}
                  className="w-full bg-[#070A12] border border-slate-700/80 focus:border-indigo-500 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none"
                >
                  {game.regions.map((reg) => (
                    <option key={reg} value={reg}>
                      {reg}
                    </option>
                  ))}
                </select>
                <p className="text-xs text-slate-400">
                  Match your in-game server region for direct delivery.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={handleSaveCurrentAccount}
                className="text-xs font-medium text-indigo-400 hover:text-indigo-300 transition-colors"
              >
                + Save this Player ID to my account for faster checkout
              </button>
              {savedNotice && (
                <span className="text-xs text-emerald-400">{savedNotice}</span>
              )}
            </div>
          </section>

          {/* Step 2: Select Package Denomination */}
          <section className="bg-[#0D1322] border border-slate-800/80 rounded-2xl p-6 lg:p-8 space-y-6">
            <div className="border-b border-slate-800/80 pb-4">
              <h2 className="font-display text-lg font-bold text-white">
                02. Select {game.currencyName} Package
              </h2>
              <p className="text-xs text-slate-400">
                All prices are inclusive of GST in Indian Rupees (₹).
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {gamePackages.map((pkg) => {
                const isSelected = selectedPackage?.id === pkg.id;
                const savings = Math.max(0, pkg.originalPriceInr - pkg.sellingPriceInr);
                return (
                  <button
                    key={pkg.id}
                    type="button"
                    disabled={!pkg.inStock}
                    onClick={() => setSelectedPkgId(pkg.id)}
                    aria-pressed={isSelected}
                    className={`text-left p-5 rounded-xl border transition-all flex flex-col justify-between space-y-4 ${
                      !pkg.inStock
                        ? 'opacity-50 cursor-not-allowed bg-[#080C17] border-slate-800'
                        : isSelected
                        ? 'bg-[#151F38] border-indigo-500 ring-1 ring-indigo-500'
                        : 'bg-[#080C17] border-slate-800/90 hover:border-slate-600'
                    }`}
                  >
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-xs text-slate-400">
                        <span>{pkg.bonusText}</span>
                        {pkg.popular && (
                          <span className="text-indigo-400 font-medium">Best Value</span>
                        )}
                      </div>
                      <p className="font-display text-base font-bold text-white">
                        {pkg.name}
                      </p>
                    </div>

                    <div className="flex items-baseline justify-between pt-2 border-t border-slate-800/70">
                      <div className="flex items-baseline gap-2">
                        <span className="font-mono text-lg font-bold text-white tabular-nums">
                          {formatInr(pkg.sellingPriceInr)}
                        </span>
                        {pkg.originalPriceInr > pkg.sellingPriceInr && (
                          <span className="font-mono text-xs text-slate-500 line-through tabular-nums">
                            {formatInr(pkg.originalPriceInr)}
                          </span>
                        )}
                      </div>
                      {savings > 0 && (
                        <span className="text-xs text-emerald-400 font-mono tabular-nums">
                          Save {formatInr(savings)}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Step 3: Delivery Info, Refund Policy & Game FAQs */}
          <section className="bg-[#0D1322] border border-slate-800/80 rounded-2xl p-6 lg:p-8 space-y-6">
            <h2 className="font-display text-lg font-bold text-white border-b border-slate-800/80 pb-3">
              Delivery Information, Refund Policy &amp; FAQs
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs text-slate-300 leading-relaxed">
              <div className="space-y-1.5">
                <h3 className="text-sm font-semibold text-white">
                  Automated Direct UID Delivery
                </h3>
                <p>
                  {game.deliveryMethod} — Estimated fulfilment time:{' '}
                  <strong className="text-white">{game.deliveryTimeEstimate}</strong>.
                  Once Razorpay confirms your payment signature, the order is dispatched
                  to MooGold wholesaler product #{game.moogoldProductId}.
                </p>
              </div>
              <div className="space-y-1.5">
                <h3 className="text-sm font-semibold text-white">
                  Refund &amp; Protection Guarantee
                </h3>
                <p>{game.refundPolicySummary}</p>
              </div>
            </div>

            <div className="space-y-4 pt-4 border-t border-slate-800/80">
              <h3 className="text-sm font-semibold text-white">
                Frequently Asked Questions ({game.shortName})
              </h3>
              <div className="space-y-3">
                {game.faqs.map((faq, idx) => (
                  <div
                    key={idx}
                    className="bg-[#080C17] border border-slate-800/80 rounded-xl p-4 space-y-1.5"
                  >
                    <p className="text-xs font-semibold text-white">{faq.question}</p>
                    <p className="text-xs text-slate-400 leading-relaxed">{faq.answer}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </div>

        {/* Right Column: Sticky Contiguous Purchase Module (PDP) */}
        <aside className="lg:col-span-5 lg:sticky lg:top-20 bg-[#0D1322] border border-slate-800/80 rounded-2xl p-6 lg:p-8 space-y-6">
          <div className="border-b border-slate-800/80 pb-4 space-y-1">
            <p className="text-xs text-indigo-400 font-medium">
              Instant Order Summary · INR (₹)
            </p>
            <h2 className="font-display text-xl font-bold text-white">
              {selectedPackage?.name || 'Select a Package'}
            </h2>
            <p className="text-xs text-slate-400">
              {game.name} · {region}
            </p>
          </div>

          {/* Account Binding Preview */}
          <div className="bg-[#080C17] border border-slate-800/80 rounded-xl p-4 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Target Player ID:</span>
              <span className="font-mono font-semibold text-white">
                {playerId.trim() || 'Not entered yet'}
              </span>
            </div>
            {game.inputFields.some((f) => f.key === 'zoneOrTag') && (
              <div className="flex items-center justify-between">
                <span className="text-slate-400">
                  {game.inputFields.find((f) => f.key === 'zoneOrTag')?.label}:
                </span>
                <span className="font-mono font-semibold text-white">
                  {zoneOrTag.trim() || 'Required'}
                </span>
              </div>
            )}
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Server Region:</span>
              <span className="text-slate-200 font-medium">{region}</span>
            </div>
          </div>

          {/* Promotional Coupon Applicator */}
          <div className="space-y-2.5">
            <label htmlFor="coupon-input" className="block text-xs font-semibold text-slate-200">
              Promotional Coupon Code
            </label>
            <div className="flex gap-2">
              <input
                id="coupon-input"
                type="text"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                placeholder="e.g. NEXUS10"
                className="flex-1 bg-[#070A12] border border-slate-700/80 focus:border-indigo-500 rounded-xl px-3.5 py-2 text-xs text-white font-mono uppercase placeholder:font-sans placeholder:normal-case placeholder:text-slate-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => handleApplyCoupon()}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#17223B] hover:bg-indigo-600 border border-slate-700 rounded-xl transition-colors whitespace-nowrap shrink-0"
              >
                Apply Code
              </button>
            </div>

            {/* Available Coupon Quick Buttons */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-xs text-slate-400">Tap to apply:</span>
              {coupons
                .filter((c) => c.active)
                .map((c) => (
                  <button
                    key={c.code}
                    type="button"
                    onClick={() => handleApplyCoupon(c.code)}
                    className="px-2.5 py-1 text-xs font-mono font-semibold text-indigo-300 bg-indigo-950/60 hover:bg-indigo-900/70 border border-indigo-500/40 rounded-md transition-colors"
                  >
                    {c.code}
                  </button>
                ))}
            </div>

            {couponMessage && (
              <p
                className={`text-xs ${
                  couponMessage.type === 'ok' ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {couponMessage.text}
              </p>
            )}
          </div>

          {/* Itemized Price Breakdown */}
          <div className="space-y-2.5 pt-4 border-t border-slate-800/80 text-sm">
            <div className="flex items-center justify-between text-slate-300">
              <span>Package Subtotal</span>
              <span className="font-mono tabular-nums">
                {formatInr(selectedPackage?.sellingPriceInr || 0)}
              </span>
            </div>

            {couponEvaluation.valid && couponEvaluation.discountInr > 0 && (
              <div className="flex items-center justify-between text-emerald-400">
                <span>Coupon Discount ({appliedCouponCode})</span>
                <span className="font-mono tabular-nums">
                  −{formatInr(couponEvaluation.discountInr)}
                </span>
              </div>
            )}

            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Instant UID Fulfilment Fee</span>
              <span className="font-mono tabular-nums">₹0</span>
            </div>

            <div className="pt-3 border-t border-slate-800/80 flex items-baseline justify-between">
              <span className="font-semibold text-white">Total Payable (INR)</span>
              <span className="font-mono text-2xl font-bold text-white tabular-nums">
                {formatInr(couponEvaluation.finalAmountInr)}
              </span>
            </div>
          </div>

          <button
            type="submit"
            disabled={!selectedPackage || !selectedPackage.inStock}
            className="w-full py-3.5 px-6 text-sm font-semibold text-white bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 rounded-xl transition-colors flex items-center justify-center gap-2"
          >
            <Zap className="w-4 h-4" />
            <span>
              Proceed to Checkout ({formatInr(couponEvaluation.finalAmountInr)})
            </span>
          </button>

          <div className="flex items-center justify-center gap-4 text-xs text-slate-400 pt-1">
            <span className="flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              Razorpay Verified
            </span>
            <span aria-hidden="true">·</span>
            <span className="flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5 text-indigo-400" />
              Automated MooGold API
            </span>
          </div>
        </aside>
      </form>
    </div>
  );
}
