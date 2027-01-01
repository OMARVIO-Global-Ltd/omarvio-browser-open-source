/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * OMARVIO BROWSER — Theme-Adaptive Brand Wordmark (OMΛRVIO BR[O]WSER)
 * Mirrors the official parent logo's electric-blue Λ and circular O emblem
 * while switching cleanly between crisp deep-navy/black (Light) and white (Dark/OLED).
 * Plain text "OMARVIO BROWSER" is preserved via aria-label + sr-only for search & accessibility.
 */

import React from 'react';

export interface OmarvioWordmarkProps {
  size?: 'sm' | 'md' | 'lg';
  hideTextOnMobile?: boolean;
  className?: string;
}

const SIZE_CONFIG = {
  sm: {
    text: 'text-sm font-extrabold tracking-tight',
    aW: 'w-[10px] h-[11px]',
    oSize: 'w-[14px] h-[14px]',
    gap: 'gap-1.5',
  },
  md: {
    text: 'text-2xl sm:text-3xl font-extrabold tracking-tight',
    aW: 'w-[17px] h-[18px] sm:w-[21px] sm:h-[22px]',
    oSize: 'w-[22px] h-[22px] sm:w-[26px] sm:h-[26px]',
    gap: 'gap-2',
  },
  lg: {
    text: 'text-[26px] sm:text-3xl font-extrabold tracking-tight',
    aW: 'w-[19px] h-[20px] sm:w-[22px] sm:h-[23px]',
    oSize: 'w-[23px] h-[23px] sm:w-[27px] sm:h-[27px]',
    gap: 'gap-2.5',
  },
} as const;

export const OmarvioWordmark: React.FC<OmarvioWordmarkProps> = ({
  size = 'lg',
  hideTextOnMobile = false,
  className = '',
}) => {
  const cfg = SIZE_CONFIG[size];

  return (
    <span
      aria-label="OMARVIO BROWSER"
      className={`${
        hideTextOnMobile ? 'hidden sm:inline-flex' : 'inline-flex'
      } items-center whitespace-nowrap select-none leading-none text-[#061A5C] dark:text-white transition-colors duration-200 ${cfg.text} ${cfg.gap} ${className}`}
    >
      <span className="sr-only">OMARVIO BROWSER</span>

      {/* OMARVIO with official electric-blue bar-less Λ */}
      <span aria-hidden="true" className="inline-flex items-baseline">
        <span>OM</span>
        <svg
          viewBox="0 0 24 24"
          className={`${cfg.aW} inline-block self-center translate-y-[-0.5px] mx-[0.5px] shrink-0 text-[#0080FF] dark:text-[#38BDF8] transition-colors duration-200`}
          fill="currentColor"
          aria-hidden="true"
        >
          <path d="M12 1.8L22.6 22.2H17.3L12 11.4L6.7 22.2H1.4L12 1.8Z" />
        </svg>
        <span>RVIO</span>
      </span>

      {/* BROWSER with official circular O emblem */}
      <span aria-hidden="true" className="inline-flex items-center">
        <span>BR</span>
        <img
          src="./assets/omarvio-search-logo.png"
          alt=""
          aria-hidden="true"
          decoding="sync"
          className={`${cfg.oSize} rounded-full object-contain bg-white mx-[1px] ring-1 ring-sky-500/30 dark:ring-white/25 shadow-sm shrink-0`}
        />
        <span>WSER</span>
      </span>
    </span>
  );
};
