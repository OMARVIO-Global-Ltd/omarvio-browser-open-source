/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * OMARVIO BROWSER — Google-Style 9-Dot App & Power Tools Launcher
 * Keeps Home uncluttered while providing 1-tap access to Browser Power Tools
 * and the official OMARVIO App Store + Update Policy.
 */

import React from 'react';
import {
  X,
  Grid3X3,
  ShieldCheck,
  Columns,
  Lock,
  FileText,
  Wrench,
  Store,
  ExternalLink,
  NotebookPen,
} from 'lucide-react';
import { OMARVIO_ECOSYSTEM_APPS, OMARVIO_UPDATE_POLICY } from '../engine/microTools';
import { OmarvioPlatformBridge } from '../engine/platformBridge';
import { useLanguage } from '../engine/i18n';

interface AppSuiteLauncherModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenPowerTools: (initialTab?: string) => void;
  onOpenTrackerRadar: () => void;
  onToggleSplitScreen: () => void;
  onOpenSandboxedTab: () => void;
  onOpenOfflinePdf: () => void;
  onOpenScratchpad?: () => void;
  onNavigate: (url: string) => void;
}

export const AppSuiteLauncherModal: React.FC<AppSuiteLauncherModalProps> = ({
  isOpen,
  onClose,
  onOpenPowerTools,
  onOpenTrackerRadar,
  onToggleSplitScreen,
  onOpenSandboxedTab,
  onOpenOfflinePdf,
  onOpenScratchpad,
  onNavigate,
}) => {
  const { tx } = useLanguage();

  if (!isOpen) return null;

  const powerActions = [
    {
      id: 'radar',
      title: tx('Tracker Radar', 'ট্র্যাকার রাডার'),
      sub: tx('Live A+..F Score', 'লাইভ প্রাইভেসি স্কোর'),
      icon: ShieldCheck,
      color: 'from-emerald-600 to-teal-700',
      onClick: () => {
        onClose();
        onOpenTrackerRadar();
      },
    },
    {
      id: 'split',
      title: tx('Split-Screen', 'স্প্লিট-স্ক্রিন'),
      sub: tx('2 Pages Side by Side', 'পাশাপাশি ২ সাইট'),
      icon: Columns,
      color: 'from-blue-600 to-indigo-700',
      onClick: () => {
        onClose();
        onToggleSplitScreen();
      },
    },
    {
      id: 'sandbox',
      title: tx('Site Sandbox', 'সাইট স্যান্ডবক্স'),
      sub: tx('Isolated Untrusted Tab', 'আলাদা সুরক্ষিত ট্যাব'),
      icon: Lock,
      color: 'from-violet-600 to-purple-700',
      onClick: () => {
        onClose();
        onOpenSandboxedTab();
      },
    },
    {
      id: 'pdf',
      title: tx('Clean PDF Save', 'ক্লিন PDF সেভ'),
      sub: tx('0-Server Article PDF', 'অফলাইন পিডিএফ সেভ'),
      icon: FileText,
      color: 'from-rose-600 to-pink-700',
      onClick: () => {
        onClose();
        onOpenOfflinePdf();
      },
    },
    {
      id: 'tools',
      title: tx('Power Lab', 'পাওয়ার ল্যাব'),
      sub: tx('Diff · Img · Ghost · Focus', 'ইমেজ, অডিও ও ডক্টর'),
      icon: Wrench,
      color: 'from-cyan-600 to-blue-700',
      onClick: () => {
        onClose();
        onOpenPowerTools('focus');
      },
    },
    ...(onOpenScratchpad
      ? [
          {
            id: 'scratchpad',
            title: tx('Scratchpad', 'স্ক্র্যাচপ্যাড'),
            sub: tx('Instant Sidebar Notes', 'তাৎক্ষণিক সাইডবার নোট'),
            icon: NotebookPen,
            color: 'from-amber-600 to-orange-700',
            onClick: () => {
              onClose();
              onOpenScratchpad();
            },
          },
        ]
      : []),
  ];

  const handleOpenEcosystemApp = (deepLink: string, webUrl: string) => {
    onClose();
    const launchedNative = OmarvioPlatformBridge.launchEcosystemApp(deepLink, webUrl);
    if (!launchedNative) {
      onNavigate(webUrl);
    }
  };

  const officialAppStore = OMARVIO_ECOSYSTEM_APPS[0];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 dark:bg-black/70 backdrop-blur-sm flex items-start sm:items-center justify-center p-3 sm:p-4 pt-14 sm:pt-4 animate-fadeIn"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white dark:bg-[#121829] border border-slate-200 dark:border-slate-700/80 rounded-3xl shadow-2xl overflow-hidden animate-scaleUp"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3.5 bg-slate-50 dark:bg-slate-900/95 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-600 dark:text-cyan-400">
              <Grid3X3 className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white tracking-tight">
                {tx('OMARVIO Suite & Power Grid', 'ওমারভিও অ্যাপস ও পাওয়ার গ্রিড')}
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {tx('One-tap tools & official App Store', '১-ট্যাপ পাওয়ার টুল ও অফিশিয়াল অ্যাপ স্টোর')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={tx('Close', 'বন্ধ করুন')}
            className="w-10 h-10 flex items-center justify-center rounded-xl text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-4 max-h-[78vh] overflow-y-auto scrollbar-none">
          {/* Section 1: Built-In Browser Power Grid */}
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2.5">
              {tx('Browser Power Tools', 'ব্রাউজার পাওয়ার টুলস')}
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {powerActions.map((act) => {
                const Icon = act.icon;
                return (
                  <button
                    key={act.id}
                    type="button"
                    onClick={act.onClick}
                    className="min-h-[84px] p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-900/90 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 hover:border-cyan-500/40 flex flex-col items-center text-center gap-1.5 transition-all active:scale-95 cursor-pointer"
                  >
                    <div className={`w-9 h-9 rounded-xl bg-gradient-to-br ${act.color} flex items-center justify-center text-white shadow-sm`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <span className="text-[11px] font-bold text-slate-900 dark:text-slate-100 leading-tight">{act.title}</span>
                    <span className="text-[10px] text-slate-500 dark:text-slate-400 leading-tight">{act.sub}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Section 2: Official OMARVIO App Store & Update Policy */}
          {officialAppStore && (
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
              <p className="text-[10px] font-bold uppercase tracking-wider text-cyan-700 dark:text-cyan-400">
                {tx('Official OMARVIO App Store', 'অফিশিয়াল OMARVIO App Store')}
              </p>
              <button
                type="button"
                onClick={() => handleOpenEcosystemApp(officialAppStore.deepLink, officialAppStore.webUrl)}
                className="w-full min-h-[56px] p-3 rounded-2xl bg-slate-50 dark:bg-slate-900/90 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 hover:border-cyan-500/40 flex items-center justify-between gap-3 transition-all text-left cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 to-cyan-600 flex items-center justify-center text-white shrink-0">
                    <Store className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        {tx(officialAppStore.name, officialAppStore.nameBn)}
                      </span>
                      <span className="text-[10px] font-semibold text-cyan-700 dark:text-cyan-300">
                        · {officialAppStore.badge}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 leading-snug">
                      {tx(officialAppStore.tagline, officialAppStore.taglineBn)}
                    </p>
                  </div>
                </div>
                <ExternalLink className="w-4 h-4 text-slate-400 shrink-0" />
              </button>

              <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-500/25 text-[11px] text-slate-700 dark:text-slate-300 leading-relaxed">
                <p className="font-bold text-emerald-800 dark:text-emerald-300 mb-0.5">
                  {tx(OMARVIO_UPDATE_POLICY.rules[0].titleEn, OMARVIO_UPDATE_POLICY.rules[0].titleBn)}
                </p>
                <p>
                  {tx(OMARVIO_UPDATE_POLICY.rules[0].descEn, OMARVIO_UPDATE_POLICY.rules[0].descBn)}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
