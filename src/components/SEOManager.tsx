import { useEffect } from 'react';
import type { GameCatalogueItem, GamePackageItem } from '../types/index.ts';

interface SEOManagerProps {
  activePath: string;
  activeGame?: GameCatalogueItem | null;
  gamePackages?: GamePackageItem[];
}

export function SEOManager({ activePath, activeGame, gamePackages = [] }: SEOManagerProps) {
  useEffect(() => {
    let title = 'NexusTopUp — Instant Gaming Top-Up & Digital Currency Store';
    let description =
      'Official instant gaming top-up marketplace for Valorant VP, Roblox Robux, Mobile Legends Diamonds, PUBG Mobile UC, Free Fire Diamonds, Honor of Kings Tokens, and Genshin Impact Genesis Crystals in INR.';

    if (activeGame) {
      title = activeGame.seoTitle;
      description = activeGame.seoDescription;
    } else if (activePath === '/games') {
      title = 'All Supported Games & Digital Currency Catalog (INR) | NexusTopUp';
      description =
        'Browse all supported games including Valorant, Mobile Legends (MLBB), PUBG Mobile, Genshin Impact, Roblox, Free Fire MAX, and Honor of Kings with instant UID delivery.';
    } else if (activePath === '/track-order') {
      title = 'Live Order Tracking & Fulfilment Status | NexusTopUp';
      description =
        'Track your gaming top-up order in real time from payment verification to MooGold wholesaler delivery confirmation.';
    } else if (activePath === '/checkout') {
      title = 'Secure Razorpay Checkout (UPI, Cards, Net Banking) | NexusTopUp';
      description =
        'Complete your instant gaming currency purchase in INR using Razorpay UPI, QR, Debit/Credit Cards, or Net Banking.';
    } else if (activePath === '/account') {
      title = 'Customer Dashboard, Saved Game IDs & Support Tickets | NexusTopUp';
      description =
        'Manage your saved player UIDs, view order receipts, and contact customer support.';
    } else if (activePath === '/admin') {
      title = 'Admin Operations, Pricing Engine & MooGold Fulfilment Console | NexusTopUp';
      description =
        'Manage game catalogue pricing margins, inspect MooGold API transactions, and process manual order reviews.';
    } else if (activePath === '/faq') {
      title = 'Frequently Asked Questions — Instant UID Top-Up & Refunds | NexusTopUp';
      description =
        'Answers to common questions about direct UID gaming top-ups, Razorpay UPI payments, and refund eligibility.';
    }

    document.title = title;

    const setMeta = (selector: string, attr: string, value: string) => {
      const el = document.querySelector(selector);
      if (el) {
        el.setAttribute(attr, value);
      }
    };

    setMeta('meta[name="description"]', 'content', description);
    setMeta('meta[property="og:title"]', 'content', title);
    setMeta('meta[property="og:description"]', 'content', description);
    setMeta('meta[name="twitter:title"]', 'content', title);
    setMeta('meta[name="twitter:description"]', 'content', description);

    const canonicalUrl = `${window.location.origin}${activePath}`;
    setMeta('link[rel="canonical"]', 'href', canonicalUrl);

    // Dynamic JSON-LD structured data for Product, BreadcrumbList, and FAQPage
    const existingScript = document.getElementById('dynamic-jsonld-seo');
    if (existingScript) {
      existingScript.remove();
    }

    if (activeGame) {
      const lowestPrice =
        gamePackages.length > 0
          ? Math.min(...gamePackages.map((p) => p.sellingPriceInr))
          : 85;
      const highestPrice =
        gamePackages.length > 0
          ? Math.max(...gamePackages.map((p) => p.sellingPriceInr))
          : 3949;

      const jsonLd = {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'BreadcrumbList',
            itemListElement: [
              {
                '@type': 'ListItem',
                position: 1,
                name: 'Home',
                item: window.location.origin,
              },
              {
                '@type': 'ListItem',
                position: 2,
                name: 'All Games',
                item: `${window.location.origin}/games`,
              },
              {
                '@type': 'ListItem',
                position: 3,
                name: activeGame.name,
                item: canonicalUrl,
              },
            ],
          },
          {
            '@type': 'Product',
            name: `${activeGame.name} — ${activeGame.currencyName}`,
            description: activeGame.description,
            brand: {
              '@type': 'Brand',
              name: activeGame.publisher,
            },
            offers: {
              '@type': 'AggregateOffer',
              priceCurrency: 'INR',
              lowPrice: String(lowestPrice),
              highPrice: String(highestPrice),
              offerCount: String(gamePackages.length || 1),
              availability: 'https://schema.org/InStock',
            },
          },
          {
            '@type': 'FAQPage',
            mainEntity: activeGame.faqs.map((faq) => ({
              '@type': 'Question',
              name: faq.question,
              acceptedAnswer: {
                '@type': 'Answer',
                text: faq.answer,
              },
            })),
          },
        ],
      };

      const script = document.createElement('script');
      script.id = 'dynamic-jsonld-seo';
      script.type = 'application/ld+json';
      script.textContent = JSON.stringify(jsonLd);
      document.head.appendChild(script);
    }
  }, [activePath, activeGame, gamePackages]);

  return null;
}
