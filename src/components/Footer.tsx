import React from 'react';
import type { GameCatalogueItem } from '../types/index.ts';

interface FooterProps {
  games: GameCatalogueItem[];
  onNavigate: (path: string) => void;
}

export function Footer({ games, onNavigate }: FooterProps) {
  return (
    <footer className="bg-[#05080F] border-t border-slate-800/80 mt-20">
      <div className="max-w-[1280px] mx-auto px-6 py-14">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
          <div className="space-y-3">
            <span className="font-display text-lg font-bold text-white tracking-tight">
              NexusTopUp
            </span>
            <p className="text-sm text-slate-400 leading-relaxed">
              Direct UID gaming currency top-up platform for India and international gamers.
              Settled in INR (₹) via Razorpay with automated MooGold wholesaler fulfilment.
            </p>
            <p className="text-xs text-slate-500">
              Support: support@nexustopup.in · Hours: 24/7 Automated Delivery
            </p>
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-slate-200">Direct Game Top-Ups</h3>
            <ul className="space-y-2 text-sm text-slate-400">
              {games.map((g) => (
                <li key={g.id}>
                  <a
                    href={`/games/${g.slug}`}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate(`/games/${g.slug}`);
                    }}
                    className="hover:text-white transition-colors"
                  >
                    {g.name} — {g.currencyName}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-slate-200">Customer Tools</h3>
            <ul className="space-y-2 text-sm text-slate-400">
              <li>
                <a
                  href="/track-order"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/track-order');
                  }}
                  className="hover:text-white transition-colors"
                >
                  Track Order by ID
                </a>
              </li>
              <li>
                <a
                  href="/account"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/account');
                  }}
                  className="hover:text-white transition-colors"
                >
                  Customer Dashboard &amp; Saved UIDs
                </a>
              </li>
              <li>
                <a
                  href="/faq"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/faq');
                  }}
                  className="hover:text-white transition-colors"
                >
                  Frequently Asked Questions
                </a>
              </li>
              <li>
                <a
                  href="/about"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/about');
                  }}
                  className="hover:text-white transition-colors"
                >
                  About Us
                </a>
              </li>
              <li>
                <a
                  href="/contact"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/contact');
                  }}
                  className="hover:text-white transition-colors"
                >
                  Contact Support
                </a>
              </li>
            </ul>
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-slate-200">Legal &amp; Compliance</h3>
            <ul className="space-y-2 text-sm text-slate-400">
              <li>
                <a
                  href="/privacy"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/privacy');
                  }}
                  className="hover:text-white transition-colors"
                >
                  Privacy Policy
                </a>
              </li>
              <li>
                <a
                  href="/terms"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/terms');
                  }}
                  className="hover:text-white transition-colors"
                >
                  Terms and Conditions
                </a>
              </li>
              <li>
                <a
                  href="/refund-policy"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/refund-policy');
                  }}
                  className="hover:text-white transition-colors"
                >
                  Refund and Cancellation Policy
                </a>
              </li>
              <li>
                <a
                  href="/delivery-policy"
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate('/delivery-policy');
                  }}
                  className="hover:text-white transition-colors"
                >
                  Shipping and Digital Delivery Policy
                </a>
              </li>
              <li>
                <a
                  href="/sitemap.xml"
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-white transition-colors"
                >
                  XML Sitemap
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 pt-8 border-t border-slate-800/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500">
          <p>
            © 2026 NexusTopUp Digital Storefront. All game trademarks belong to their respective publishers (Riot Games, Moonton, Krafton, HoYoverse, Roblox Corp, Garena, TiMi Studio).
          </p>
          <p className="font-mono tabular-nums">
            Default Currency: INR (₹) · Razorpay &amp; MooGold Wholesaler Architecture
          </p>
        </div>
      </div>
    </footer>
  );
}
