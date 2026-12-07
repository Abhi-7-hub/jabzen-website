"use client";

import React from "react";

interface JabzenLogoProps {
  size?: number;
  showWordmark?: boolean;
  showTagline?: boolean;
  animated?: boolean;
  className?: string;
}

export function JabzenLogo({
  size = 36,
  showWordmark = true,
  showTagline = false,
  animated = true,
  className = "",
}: JabzenLogoProps) {
  return (
    <div className={`inline-flex items-center gap-3 select-none ${className}`}>
      <svg
        width={size}
        height={size}
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label="JABZEN AI"
        className="shrink-0"
      >
        <defs>
          <linearGradient id="jabzen-logo-stroke" x1="8" y1="8" x2="56" y2="56" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#38BDF8" />
            <stop offset="55%" stopColor="#2563EB" />
            <stop offset="100%" stopColor="#06B6D4" />
          </linearGradient>
          <linearGradient id="jabzen-logo-core" x1="24" y1="24" x2="40" y2="40" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#67E8F9" />
            <stop offset="100%" stopColor="#2563EB" />
          </linearGradient>
        </defs>

        <path
          d="M32 5L54.5 18V46L32 59L9.5 46V18L32 5Z"
          stroke="url(#jabzen-logo-stroke)"
          strokeWidth="2.2"
          strokeLinejoin="round"
          fill="#070D1B"
        />

        <circle
          cx="32"
          cy="32"
          r="15.5"
          stroke="#38BDF8"
          strokeOpacity="0.24"
          strokeWidth="1.2"
          strokeDasharray="4 3"
          className={animated ? "origin-center animate-[spin_28s_linear_infinite]" : undefined}
        />

        <path
          d="M42 18V35.5C42 41.299 37.299 46 31.5 46C27.2 46 23.5 43.4 22 39.7"
          stroke="url(#jabzen-logo-stroke)"
          strokeWidth="2.6"
          strokeLinecap="round"
        />

        <path
          d="M21 23L32 32L42 18"
          stroke="#38BDF8"
          strokeOpacity="0.65"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        <path
          d="M32 32L22 39.7"
          stroke="#2563EB"
          strokeOpacity="0.75"
          strokeWidth="1.5"
          strokeLinecap="round"
        />

        <circle cx="42" cy="18" r="2.8" fill="#38BDF8" />
        <circle cx="21" cy="23" r="2.4" fill="#2563EB" />
        <circle cx="22" cy="39.7" r="2.6" fill="#06B6D4" />

        <path d="M32 25.5L38.5 32L32 38.5L25.5 32L32 25.5Z" fill="url(#jabzen-logo-core)" />
        <circle cx="32" cy="32" r="2.2" fill="#050811" />
      </svg>

      {showWordmark && (
        <div className="flex flex-col leading-none">
          <div className="flex items-center gap-1.5">
            <span className="font-display text-base font-semibold tracking-[0.16em] text-slate-100">
              JABZEN
            </span>
            <span className="rounded border border-cyan-400/30 bg-cyan-500/10 px-1.5 py-0.5 font-mono text-[10px] font-medium tracking-wider text-cyan-300">
              AI
            </span>
          </div>
          {showTagline && (
            <span className="mt-1 text-[11px] tracking-wide text-slate-400">
              Your Personal Intelligence.
            </span>
          )}
        </div>
      )}
    </div>
  );
}
