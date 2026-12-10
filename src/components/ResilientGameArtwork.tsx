import React, { useState } from 'react';
import { Gamepad2, Shield, Sparkles, Crosshair,Flame, Crown } from 'lucide-react';

interface ResilientGameArtworkProps {
  gameId: string;
  title: string;
  src: string;
  alt: string;
  aspectClass?: string;
  className?: string;
}

/**
 * Enforces the Zero-Broken-Image Policy and renders custom bespoke vector artwork for slots
 * beyond the 6-image batch cap (Free Fire MAX and Honor of Kings) or if an image fails to load.
 */
export function ResilientGameArtwork({
  gameId,
  title,
  src,
  alt,
  aspectClass = 'aspect-[4/3]',
  className = '',
}: ResilientGameArtworkProps) {
  const [failed, setFailed] = useState(false);

  // Use custom bespoke SVG key art for Free Fire MAX and Honor of Kings so each of the 7 games has unique artwork
  const useCustomVectorArt =
    failed || gameId === 'free-fire' || gameId === 'honor-of-kings' || !src;

  if (useCustomVectorArt) {
    if (gameId === 'free-fire') {
      return (
        <div
          className={`relative overflow-hidden bg-gradient-to-br from-[#1A0B1E] via-[#2B0F28] to-[#0B1021] flex flex-col items-center justify-center p-6 select-none ${aspectClass} ${className}`}
        >
          <svg
            viewBox="0 0 400 300"
            className="absolute inset-0 w-full h-full opacity-35"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="ffGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#EC4899" />
                <stop offset="100%" stopColor="#F59E0B" />
              </linearGradient>
            </defs>
            <polygon points="200,25 350,150 200,275 50,150" fill="none" stroke="url(#ffGrad)" strokeWidth="2.5" />
            <polygon points="200,55 315,150 200,245 85,150" fill="none" stroke="url(#ffGrad)" strokeWidth="1.5" strokeDasharray="6 4" />
            <circle cx="200" cy="150" r="55" fill="url(#ffGrad)" fillOpacity="0.18" />
          </svg>
          <div className="relative z-10 flex flex-col items-center text-center space-y-2">
            <div className="w-14 h-14 rounded-xl bg-pink-500/15 border border-pink-500/40 flex items-center justify-center text-pink-400">
              <Flame className="w-8 h-8" />
            </div>
            <span className="font-display text-lg font-bold tracking-tight text-white">
              {title}
            </span>
            <span className="text-xs text-pink-300/80">
              Direct UID Diamonds Top-Up
            </span>
          </div>
        </div>
      );
    }

    if (gameId === 'honor-of-kings') {
      return (
        <div
          className={`relative overflow-hidden bg-gradient-to-br from-[#071F1B] via-[#0D2832] to-[#080E1E] flex flex-col items-center justify-center p-6 select-none ${aspectClass} ${className}`}
        >
          <svg
            viewBox="0 0 400 300"
            className="absolute inset-0 w-full h-full opacity-35"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="hokGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#10B981" />
                <stop offset="100%" stopColor="#38BDF8" />
              </linearGradient>
            </defs>
            <path
              d="M200 30 L330 95 L330 205 L200 270 L70 205 L70 95 Z"
              fill="none"
              stroke="url(#hokGrad)"
              strokeWidth="2.5"
            />
            <path
              d="M200 65 L295 112 L295 188 L200 235 L105 188 L105 112 Z"
              fill="url(#hokGrad)"
              fillOpacity="0.14"
              stroke="url(#hokGrad)"
              strokeWidth="1.2"
            />
          </svg>
          <div className="relative z-10 flex flex-col items-center text-center space-y-2">
            <div className="w-14 h-14 rounded-xl bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
              <Crown className="w-8 h-8" />
            </div>
            <span className="font-display text-lg font-bold tracking-tight text-white">
              {title}
            </span>
            <span className="text-xs text-emerald-300/80">
              Official Global UID Tokens
            </span>
          </div>
        </div>
      );
    }

    const IconComponent =
      gameId === 'valorant'
        ? Crosshair
        : gameId === 'mlbb'
        ? Shield
        : gameId === 'genshin-impact'
        ? Sparkles
        : Gamepad2;

    return (
      <div
        className={`relative overflow-hidden bg-gradient-to-br from-[#0F172A] via-[#131C33] to-[#070A12] flex flex-col items-center justify-center p-6 select-none ${aspectClass} ${className}`}
      >
        <div className="w-12 h-12 rounded-xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-400 mb-2">
          <IconComponent className="w-6 h-6" />
        </div>
        <span className="font-display text-base font-bold text-white text-center">
          {title}
        </span>
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-[#0F1626] ${aspectClass} ${className}`}>
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-[#070A12]/80 via-[#070A12]/20 to-transparent pointer-events-none" />
    </div>
  );
}
