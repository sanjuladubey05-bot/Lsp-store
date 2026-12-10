import React from 'react';
import type { User } from 'firebase/auth';

interface TopBarProps {
  activePath: string;
  onNavigate: (path: string) => void;
  currentUser: User | null;
  onOpenAuthModal: () => void;
}

/**
 * Top Bar Contract:
 * Strictly 1 row, 3 zones separated by gap-8:
 * Zone 1: Single text element wordmark (whitespace-nowrap shrink-0)
 * Zone 2: 5 concise single-line text navigation links (whitespace-nowrap shrink-0)
 * Zone 3: 1 primary action button (whitespace-nowrap shrink-0)
 */
export function TopBar({
  activePath,
  onNavigate,
  currentUser,
  onOpenAuthModal,
}: TopBarProps) {
  const navItems = [
    { label: 'Home', path: '/' },
    { label: 'All Games', path: '/games' },
    { label: 'Track Order', path: '/track-order' },
    { label: 'Account', path: '/account' },
    { label: 'Admin', path: '/admin' },
  ];

  const isLinkActive = (path: string) => {
    if (path === '/') return activePath === '/';
    if (path === '/games') return activePath.startsWith('/games');
    return activePath === path;
  };

  return (
    <header className="sticky top-0 z-40 bg-[#070A12]/95 backdrop-blur-md border-b border-slate-800/80">
      <div className="max-w-[1280px] mx-auto flex items-center justify-between gap-3 sm:gap-6 lg:gap-8 px-4 sm:px-6 py-3">
        {/* Zone 1: Single text element brand wordmark */}
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('/');
          }}
          className="font-display text-lg sm:text-xl font-bold tracking-tight text-white whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-indigo-500"
        >
          NexusTopUp
        </a>

        {/* Zone 2: 5 clean single-line text navigation links */}
        <nav
          aria-label="Primary Navigation"
          className="flex items-center gap-3.5 sm:gap-6 overflow-x-auto no-scrollbar text-xs sm:text-sm font-medium"
        >
          {navItems.map((item) => {
            const active = isLinkActive(item.path);
            return (
              <a
                key={item.path}
                href={item.path}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(item.path);
                }}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  active
                    ? 'border-indigo-500 text-white font-semibold'
                    : 'border-transparent text-slate-400 hover:text-slate-100 hover:border-slate-700'
                }`}
              >
                {item.label}
              </a>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center shrink-0">
          {currentUser ? (
            <button
              type="button"
              onClick={() => onNavigate('/account')}
              className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              {currentUser.displayName?.split(' ')[0] || 'Dashboard'}
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenAuthModal}
              className="px-4 py-2 text-xs font-semibold text-white bg-indigo-600 hover:bg-indigo-500 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Sign In
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
