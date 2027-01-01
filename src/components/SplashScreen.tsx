/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { ShieldCheck, ArrowRight } from 'lucide-react';
import { useLanguage } from '../engine/i18n';
import { OmarvioWordmark } from './OmarvioWordmark';

export interface SplashScreenProps {
  isVisible: boolean;
  isExiting: boolean;
  progress: number;
  stageLabel: string;
  showSkip: boolean;
  isOledDark?: boolean;
  language?: string;
  onSkip: () => void;
}

export const SplashScreen: React.FC<SplashScreenProps> = ({
  isVisible,
  isExiting,
  progress,
  stageLabel,
  showSkip,
  isOledDark = false,
  language = 'en',
  onSkip,
}) => {
  const { t, tx } = useLanguage();
  const [logoFailed, setLogoFailed] = useState(false);

  if (!isVisible) return null;

  const clampedProgress = Math.max(0, Math.min(100, Math.round(progress)));
  const isBangla = language === 'bn';

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label={isBangla ? 'OMARVIO ব্রাউজার চালু হচ্ছে' : 'Initializing OMARVIO Browser'}
      className={`fixed inset-0 z-50 flex flex-col justify-between px-6 py-8 select-none transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-opacity motion-reduce:transform-none bg-slate-50 text-slate-900 dark:bg-[#060913] dark:text-white [.omarvio-oled_&]:bg-black ${
        isOledDark ? 'bg-black text-white' : ''
      } ${isExiting ? 'opacity-0 scale-[1.015] pointer-events-none' : 'opacity-100 scale-100'}`}
    >
      {/* Top Quiet Wordmark Bar */}
      <div className="w-full max-w-2xl mx-auto flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
        <span className="font-semibold tracking-wider text-slate-700 dark:text-slate-300">
          OMARVIO GLOBAL
        </span>
        <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
          {clampedProgress}%
        </span>
      </div>

      {/* Center Focal Anchor: Official Emblem + Brand Identity + Progress Track */}
      <div className="w-full max-w-md mx-auto flex flex-col items-center text-center">
        <div className="relative mb-6 flex items-center justify-center">
          <div className="w-32 h-32 aspect-square rounded-[28px] bg-white p-0 ring-2 ring-white/95 border border-cyan-500/25 shadow-2xl shadow-cyan-950/30 dark:shadow-cyan-950/50 flex items-center justify-center overflow-hidden">
            {!logoFailed ? (
              <img
                src="./assets/omarvio-browser-profile.png"
                alt="OMARVIO BROWSER Official Emblem"
                decoding="sync"
                fetchPriority="high"
                referrerPolicy="no-referrer"
                onError={() => setLogoFailed(true)}
                className="w-full h-full object-contain scale-[1.03]"
              />
            ) : (
              <div className="w-full h-full rounded-2xl bg-cyan-950/70 flex items-center justify-center text-cyan-300">
                <ShieldCheck className="w-10 h-10" aria-hidden="true" />
              </div>
            )}
          </div>
        </div>

        <h1 className="flex items-center justify-center">
          <OmarvioWordmark size="lg" />
        </h1>

        <p className="mt-2 text-sm sm:text-base font-medium text-cyan-700 dark:text-cyan-200/90 max-w-xs text-balance leading-relaxed">
          &ldquo;{t('slogan')}&rdquo;
        </p>

        {/* Quiet Unboxed Metadata Capabilities (Zero-Pill Discipline) */}
        <div className="mt-4 flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
          <span>{tx('Privacy Shield', 'প্রাইভেসি শিল্ড')}</span>
          <span aria-hidden="true">·</span>
          <span>{tx('On-Device Engine', 'অন-ডিভাইস ইঞ্জিন')}</span>
          <span aria-hidden="true">·</span>
          <span>{tx('Offline PWA', 'অফলাইন PWA')}</span>
        </div>

        {/* Compositor-Only Initialization Progress Track */}
        <div className="w-full max-w-xs mt-8">
          <div
            className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800/90 [.omarvio-oled_&]:bg-neutral-900 overflow-hidden"
            role="progressbar"
            aria-valuenow={clampedProgress}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className="h-full w-full origin-left rounded-full bg-gradient-to-r from-blue-600 via-cyan-500 to-emerald-500 dark:from-blue-500 dark:via-cyan-400 dark:to-emerald-400 transition-transform duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none"
              style={{ transform: `scaleX(${clampedProgress / 100})` }}
            />
          </div>

          <p className="mt-3 text-xs font-medium text-slate-600 dark:text-slate-300 tracking-wide truncate">
            {stageLabel}
          </p>
        </div>
      </div>

      {/* Bottom Ergonomic Thumb Zone: Optional Skip Control */}
      <div className="w-full max-w-md mx-auto flex flex-col items-center justify-end min-h-[56px]">
        {showSkip ? (
          <button
            type="button"
            onClick={onSkip}
            className="min-h-[44px] min-w-[44px] px-5 py-2.5 rounded-xl bg-white dark:bg-slate-900/90 [.omarvio-oled_&]:bg-neutral-950 border border-slate-300 dark:border-slate-700/80 text-slate-800 dark:text-slate-200 hover:text-cyan-700 dark:hover:text-white hover:border-cyan-500/60 dark:hover:border-cyan-400/60 text-xs font-semibold inline-flex items-center gap-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-400 cursor-pointer whitespace-nowrap shrink-0 shadow-sm"
          >
            <span>{isBangla ? 'ব্রাউজারে প্রবেশ করুন' : 'Continue to Browser'}</span>
            <ArrowRight className="w-4 h-4 text-cyan-600 dark:text-cyan-400" aria-hidden="true" />
          </button>
        ) : (
          <p className="text-[11px] text-slate-500 font-medium">
            {isBangla ? 'নিরাপদ ক্রোমিয়াম ও PWA ইঞ্জিন প্রস্তুত হচ্ছে' : 'Preparing private browsing engine'}
          </p>
        )}
      </div>
    </div>
  );
};
