/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { ShieldCheck, Lock } from 'lucide-react';
import { useLanguage } from '../engine/i18n';

interface HeaderBrandingProps {
  compact?: boolean;
  hideTextOnMobile?: boolean;
}

export const HeaderBranding: React.FC<HeaderBrandingProps> = ({
  compact = false,
  hideTextOnMobile = false,
}) => {
  const { t, tx } = useLanguage();
  const logoPath = './assets/omarvio-logo-256.webp';

  if (compact) {
    return (
      <div
        className="flex items-center gap-2 select-none"
        title="OMARVIO BROWSER"
      >
        <img
          src={logoPath}
          alt="OMARVIO BROWSER Logo"
          className="w-7 h-7 sm:w-8 sm:h-8 aspect-square rounded-lg shadow-sm object-contain bg-black shrink-0"
        />
        <span
          className={`${
            hideTextOnMobile ? 'hidden sm:inline' : 'inline'
          } font-bold text-sm tracking-wide whitespace-nowrap shrink-0 bg-gradient-to-r from-blue-600 via-cyan-600 to-indigo-600 dark:from-blue-400 dark:via-cyan-300 dark:to-indigo-300 bg-clip-text text-transparent`}
        >
          OMARVIO BROWSER
        </span>
      </div>
    );
  }

  return (
    <header className="w-full flex flex-col items-center text-center py-4 px-3 select-none">
      <div className="flex items-center justify-center gap-3 mb-2 flex-wrap">
        <img
          src={logoPath}
          alt="OMARVIO BROWSER Official Logo"
          className="w-16 h-16 aspect-square rounded-2xl shadow-lg shadow-cyan-900/20 dark:shadow-cyan-900/30 object-contain bg-black shrink-0"
        />
        <div className="text-left">
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight bg-gradient-to-r from-blue-600 via-cyan-600 to-indigo-600 dark:from-blue-400 dark:via-cyan-200 dark:to-indigo-300 bg-clip-text text-transparent">
              OMARVIO BROWSER
            </h1>
            <span className="text-emerald-700 dark:text-emerald-400 flex items-center gap-0.5 text-xs font-semibold px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/20">
              <ShieldCheck className="w-3.5 h-3.5" />
              256-Bit
            </span>
          </div>
          <a
            href="https://omarvio.pages.dev"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 mt-0.5 text-xs text-slate-600 dark:text-slate-300 hover:text-cyan-600 dark:hover:text-cyan-300 font-semibold tracking-wider no-underline transition-colors"
            title="OMARVIO GLOBAL LTD. — https://omarvio.pages.dev"
          >
            <img
              src="./assets/omarvio-search-logo.png"
              alt="OMARVIO GLOBAL LTD. Logo"
              className="w-4 h-4 rounded-full object-contain bg-white shrink-0"
            />
            <span>OMARVIO GLOBAL LTD.</span>
            <span className="text-[10px] font-mono text-cyan-700 dark:text-cyan-400">· omarvio.pages.dev</span>
          </a>
        </div>
      </div>

      {/* Official Slogan */}
      <div className="mt-1 px-4 py-1.5 rounded-lg bg-cyan-50 dark:bg-blue-950/40 [.omarvio-oled_&]:bg-neutral-950 border border-cyan-200 dark:border-blue-500/20 max-w-lg shadow-sm">
        <p className="text-xs sm:text-sm font-semibold tracking-wide text-cyan-800 dark:text-cyan-200 italic">
          &ldquo;{t('slogan')}&rdquo;
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 mt-2 text-[11px] text-slate-600 dark:text-slate-400 font-medium">
        <span className="flex items-center gap-1">
          <Lock className="w-3 h-3 text-cyan-600 dark:text-cyan-400" /> {t('zeroServerLoad')}
        </span>
        <span aria-hidden="true" className="text-slate-400 dark:text-slate-600">·</span>
        <span>{tx('Anti-Fingerprinting Shield', 'ফিঙ্গারপ্রিন্টিং প্রতিরোধী সুরক্ষা')}</span>
        <span aria-hidden="true" className="text-slate-400 dark:text-slate-600">·</span>
        <span>{tx('100% On-Device Privacy', '১০০% অন-ডিভাইস প্রাইভেসি')}</span>
      </div>
    </header>
  );
};
