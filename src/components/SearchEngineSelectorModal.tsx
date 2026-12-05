/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * OMARVIO BROWSER - Search Engine Selector Modal
 * Modern squircle badge icons + reactive multi-language support (0 hardcoded leaks)
 */

import React from 'react';
import { ArrowLeft, ShieldCheck, Zap, Sparkles, Compass, Globe2 } from 'lucide-react';
import { useLanguage } from '../engine/i18n';

export interface SearchEngineOption {
  id: string;
  name: string;
  logo: React.ReactNode;
  urlPattern: string;
  isPrivate: boolean;
  badgeEn?: string;
  badgeBn?: string;
  subtitleEn?: string;
  subtitleBn?: string;
}

export const OMARVIO_SEARCH_LOGO_SRC = './assets/omarvio-search-logo.png';

/**
 * Modular Smart Search emblem — pure circular OMARVIO emblem without aspect-ratio distortion.
 */
export const OmarvioSmartSearchLogo: React.FC<{ className?: string }> = ({
  className = 'w-9 h-9',
}) => (
  <div
    className={`${className} aspect-square rounded-full bg-white border border-slate-200/80 shadow-sm shrink-0 overflow-hidden flex items-center justify-center`}
  >
    <img
      src={OMARVIO_SEARCH_LOGO_SRC}
      alt="OMARVIO Smart Search"
      decoding="sync"
      draggable={false}
      className="w-full h-full object-contain select-none pointer-events-none"
    />
  </div>
);

export const SEARCH_ENGINES: SearchEngineOption[] = [
  {
    id: 'omarvio',
    name: 'OMARVIO Search',
    isPrivate: true,
    subtitleEn: 'Smart · Tracker-free private search',
    subtitleBn: 'স্মার্ট · ট্র্যাকারমুক্ত গোপনীয় সার্চ',
    urlPattern: 'search:omarvio:',
    logo: <OmarvioSmartSearchLogo />,
  },
  {
    id: 'brave',
    name: 'Brave',
    isPrivate: true,
    badgeEn: 'Privacy Default',
    badgeBn: 'প্রাইভেসি ডিফল্ট',
    urlPattern: 'https://search.brave.com/search?q=',
    logo: (
      <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#FF6432] to-[#E1381B] flex items-center justify-center text-white shadow-md shadow-orange-950/40 shrink-0">
        <svg viewBox="0 0 32 32" className="w-5 h-5 fill-white" aria-hidden="true">
          <path d="M26.2 12.2l-2.9-6.2c-.3-.6-.8-1-1.4-1.2L16 3l-5.9 1.8c-.6.2-1.1.6-1.4 1.2l-2.9 6.2c-.3.6-.3 1.3 0 1.9l4.3 9.4c.3.6.8 1.1 1.4 1.3l4.5 1.7 4.5-1.7c.6-.2 1.1-.7 1.4-1.3l4.3-9.4c.3-.6.3-1.3 0-1.9z" />
          <path d="M16 6.8l3.8 1.1 1.9 4.1-3.3.9-2.4-2.3-2.4 2.3-3.3-.9 1.9-4.1L16 6.8z" fill="#EB441E" />
        </svg>
      </div>
    ),
  },
  {
    id: 'google',
    name: 'Google',
    isPrivate: false,
    badgeEn: 'Popular',
    badgeBn: 'জনপ্রিয়',
    urlPattern: 'https://www.google.com/search?q=',
    logo: (
      <div className="w-9 h-9 rounded-xl bg-white border border-slate-200/80 flex items-center justify-center shadow-sm shrink-0">
        <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
          <path
            fill="#4285F4"
            d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
          />
          <path
            fill="#34A853"
            d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
          />
          <path
            fill="#FBBC05"
            d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
          />
          <path
            fill="#EA4335"
            d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
          />
        </svg>
      </div>
    ),
  },
  {
    id: 'duckduckgo',
    name: 'DuckDuckGo',
    isPrivate: true,
    badgeEn: 'Zero Tracking',
    badgeBn: 'ট্র্যাকারমুক্ত',
    urlPattern: 'https://duckduckgo.com/?q=',
    logo: (
      <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#DE5833] to-[#C23E1B] flex items-center justify-center shadow-md shrink-0 overflow-hidden p-1">
        <svg viewBox="0 0 32 32" className="w-full h-full" aria-hidden="true">
          <path
            d="M16 5.5c-3.8 0-6.5 2.7-6.5 6.4 0 1.6.6 3 1.5 4.2L9.4 23c1.8.8 4 1.2 6.6 1.2 2.4 0 4.6-.4 6.2-1.1l-1-4.8c1-1.3 1.6-3 1.6-4.8 0-4.5-2.8-8-6.8-8z"
            fill="#FFFFFF"
          />
          <circle cx="17.8" cy="11.6" r="1.3" fill="#0F172A" />
          <path
            d="M19.2 13.4c2.1-.2 5.3.4 5.3 1.8 0 1.3-2.6 2-5.4 1.8-1-.1-1.8-.4-2.1-.9-.3-.5.4-2.5 2.2-2.7z"
            fill="#F59E0B"
          />
          <path
            d="M11.6 21.5l3.6 1.7-3.6 1.7v-3.4zm8.8 0l-3.6 1.7 3.6 1.7v-3.4z"
            fill="#16A34A"
          />
          <circle cx="16" cy="23.2" r="1.1" fill="#15803D" />
        </svg>
      </div>
    ),
  },
  {
    id: 'bing',
    name: 'Bing',
    isPrivate: false,
    badgeEn: 'Microsoft',
    badgeBn: 'মাইক্রোসফট',
    urlPattern: 'https://www.bing.com/search?q=',
    logo: (
      <div className="w-9 h-9 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center shadow-sm shrink-0 p-1.5">
        <svg viewBox="0 0 24 24" className="w-5 h-5" aria-hidden="true">
          <defs>
            <linearGradient id="bing-fluent-a" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#0D9488" />
              <stop offset="55%" stopColor="#0EA5E9" />
              <stop offset="100%" stopColor="#2563EB" />
            </linearGradient>
            <linearGradient id="bing-fluent-b" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#38BDF8" />
              <stop offset="100%" stopColor="#1D4ED8" />
            </linearGradient>
          </defs>
          <path
            d="M6.2 2.4c0-.6.7-1 1.2-.6l3.3 2.3v10.2l3.8-2.1-2-1c-.8-.4-.9-1.5-.1-2l4.8-2.8c.7-.4 1.6.1 1.6 1v6.2c0 1-.5 1.9-1.4 2.4l-6.8 3.9c-1.5.9-3.4.9-4.9 0-1.1-.6-1.8-1.8-1.8-3.1V2.4h2.3z"
            fill="url(#bing-fluent-a)"
          />
          <path
            d="M10.7 14.3l3.8-2.1 4.3 2.2c0 1-.5 1.9-1.4 2.4l-6.8 3.9c-.8.4-1.7.7-2.6.7l2.7-7.1z"
            fill="url(#bing-fluent-b)"
          />
        </svg>
      </div>
    ),
  },
  {
    id: 'startpage',
    name: 'Startpage',
    isPrivate: true,
    badgeEn: 'Private Google',
    badgeBn: 'প্রাইভেট গুগল',
    urlPattern: 'https://www.startpage.com/sp/search?query=',
    logo: (
      <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#0F172A] to-[#1E3A8A] border border-blue-500/30 flex items-center justify-center text-white shadow-sm shrink-0 p-1.5">
        <Compass className="w-5 h-5 text-sky-400" />
      </div>
    ),
  },
  {
    id: 'ecosia',
    name: 'Ecosia',
    isPrivate: true,
    badgeEn: 'Eco Green',
    badgeBn: 'ইকো গ্রিন',
    urlPattern: 'https://www.ecosia.org/search?q=',
    logo: (
      <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500 to-green-700 flex items-center justify-center text-white shadow-sm shrink-0 p-1.5">
        <Globe2 className="w-5 h-5 text-white" />
      </div>
    ),
  },
  {
    id: 'qwant',
    name: 'Qwant',
    isPrivate: true,
    badgeEn: 'EU Privacy',
    badgeBn: 'ইইউ প্রাইভেসি',
    urlPattern: 'https://www.qwant.com/?q=',
    logo: (
      <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 border border-indigo-500/30 flex items-center justify-center shadow-sm shrink-0 p-1.5">
        <Sparkles className="w-5 h-5 text-indigo-300" />
      </div>
    ),
  },
];

interface SearchEngineSelectorModalProps {
  isOpen: boolean;
  currentEngine: string;
  onSelectEngine: (engineId: string) => void;
  onClose: () => void;
}

export const SearchEngineSelectorModal: React.FC<SearchEngineSelectorModalProps> = ({
  isOpen,
  currentEngine,
  onSelectEngine,
  onClose,
}) => {
  const { t, tx } = useLanguage();

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 dark:bg-black/75 backdrop-blur-md animate-fadeIn touch-manipulation"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white dark:bg-[#1e2025] rounded-3xl border border-slate-200 dark:border-neutral-700/80 shadow-2xl overflow-hidden flex flex-col max-h-[85vh] animate-scaleUp"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 flex items-center gap-3 border-b border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-[#252830]">
          <button
            type="button"
            onClick={onClose}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center -ml-1 rounded-full text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-white/10 transition-colors cursor-pointer"
            title={t('back')}
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">{t('searchEngine')}</h2>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">{t('searchEngineSub')}</p>
          </div>
        </div>

        <div className="p-4 overflow-y-auto space-y-2 scrollbar-none">
          {SEARCH_ENGINES.map((engine) => {
            const isSelected = currentEngine.toLowerCase() === engine.id.toLowerCase();
            const badgeText = engine.badgeEn ? tx(engine.badgeEn, engine.badgeBn || engine.badgeEn) : undefined;

            return (
              <button
                key={engine.id}
                type="button"
                onClick={() => {
                  onSelectEngine(engine.id);
                  onClose();
                }}
                className={`w-full min-h-[56px] flex items-center justify-between p-3.5 rounded-2xl transition-all cursor-pointer border ${
                  isSelected
                    ? 'bg-blue-50 dark:bg-blue-600/15 border-blue-500 dark:border-blue-500/80 shadow-sm'
                    : 'bg-slate-50 dark:bg-[#292c34] hover:bg-slate-100 dark:hover:bg-[#323640] border-slate-200/70 dark:border-transparent'
                }`}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  {engine.logo}
                  <div className="text-left min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-semibold text-slate-900 dark:text-white tracking-wide">
                        {engine.name}
                      </span>
                      {badgeText && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-cyan-50 dark:bg-cyan-950/80 border border-cyan-200 dark:border-cyan-500/30 text-cyan-700 dark:text-cyan-300 font-medium">
                          {badgeText}
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1 mt-0.5">
                      {engine.isPrivate ? (
                        <>
                          <ShieldCheck className="w-3 h-3 text-emerald-600 dark:text-emerald-400 shrink-0" />
                          <span>
                            {engine.subtitleEn
                              ? tx(engine.subtitleEn, engine.subtitleBn || engine.subtitleEn)
                              : tx('Tracker-free private search', 'ট্র্যাকারমুক্ত গোপনীয় সার্চ')}
                          </span>
                        </>
                      ) : (
                        <>
                          <Zap className="w-3 h-3 text-amber-500 dark:text-amber-400 shrink-0" />
                          <span>
                            {engine.subtitleEn
                              ? tx(engine.subtitleEn, engine.subtitleBn || engine.subtitleEn)
                              : tx('High-speed web results', 'দ্রুত গতির রেজাল্ট')}
                          </span>
                        </>
                      )}
                    </span>
                  </div>
                </div>

                <div className="shrink-0 ml-3">
                  <div
                    className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all ${
                      isSelected
                        ? 'border-blue-600 dark:border-blue-500 bg-blue-600 shadow-[0_0_8px_rgba(59,130,246,0.4)]'
                        : 'border-slate-400 dark:border-slate-500 hover:border-slate-500 dark:hover:border-slate-400'
                    }`}
                  >
                    {isSelected && <div className="w-2 h-2 rounded-full bg-white" />}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        <div className="p-4 border-t border-slate-200 dark:border-neutral-800 bg-slate-50 dark:bg-[#252830]/80 flex items-center justify-between text-xs text-slate-600 dark:text-slate-400">
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-cyan-600 dark:text-cyan-400 shrink-0" />
            <span>{t('searchPrivacyNote')}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg bg-slate-200 dark:bg-neutral-700 hover:bg-slate-300 dark:hover:bg-neutral-600 text-slate-900 dark:text-white font-medium text-xs transition-colors cursor-pointer shrink-0 ml-2"
          >
            {t('done')}
          </button>
        </div>
      </div>
    </div>
  );
};
