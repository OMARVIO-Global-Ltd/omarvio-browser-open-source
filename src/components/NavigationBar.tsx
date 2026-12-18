/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  RotateCw,
  Ghost,
} from 'lucide-react';
import { ModernPlusIcon } from './icons/ModernIcons';
import { useBrowserEvent } from '../engine/eventBus';
import { getEnergySaverEnabled } from '../engine/energySaver';
import { BrowserHistory } from '../engine/browserHistory';
import { useLanguage } from '../engine/i18n';

interface NavigationBarProps {
  canGoBack: boolean;
  canGoForward: boolean;
  isLoading: boolean;
  onGoBack: () => void;
  onGoForward: () => void;
  onReload: () => void;
  onOpenPanic: () => void;
  onNewTab: () => void;
}

export const NavigationBar: React.FC<NavigationBarProps> = ({
  canGoBack,
  canGoForward,
  isLoading,
  onGoBack,
  onGoForward,
  onReload,
  onOpenPanic,
  onNewTab,
}) => {
  const { t, tx } = useLanguage();
  const [energySaverActive, setEnergySaverActive] = useState(getEnergySaverEnabled);
  const [historySnapshot, setHistorySnapshot] = useState(() => BrowserHistory.getSnapshot());

  useBrowserEvent(
    'ENERGY_SAVER_CHANGED',
    React.useCallback((payload) => {
      setEnergySaverActive(payload.enabled);
    }, [])
  );

  useEffect(() => {
    return BrowserHistory.subscribeSnapshot(setHistorySnapshot);
  }, []);

  const effectiveCanGoBack = canGoBack || historySnapshot.canGoBack;
  const effectiveCanGoForward = canGoForward || historySnapshot.canGoForward;

  const handleBackPress = React.useCallback(() => {
    if (!effectiveCanGoBack) return;
    BrowserHistory.triggerBack(onGoBack);
  }, [effectiveCanGoBack, onGoBack]);

  const handleForwardPress = React.useCallback(() => {
    if (!effectiveCanGoForward) return;
    BrowserHistory.triggerForward(onGoForward);
  }, [effectiveCanGoForward, onGoForward]);

  return (
    <nav
      role="navigation"
      aria-label="Browser navigation controls"
      className={`w-full md:hidden border-t px-4 py-1.5 flex items-center justify-around safe-bottom backdrop-blur-md z-40 touch-manipulation ${
        energySaverActive
          ? 'bg-slate-100/95 dark:bg-black/95 border-emerald-200 dark:border-emerald-900/50'
          : 'bg-white/95 dark:bg-slate-950/95 [.omarvio-oled_&]:bg-black border-slate-200 dark:border-slate-800/80'
      }`}
    >
      <button
        type="button"
        onClick={handleBackPress}
        disabled={!effectiveCanGoBack}
        aria-disabled={!effectiveCanGoBack}
        aria-label={t('back')}
        title={t('back')}
        className={`w-11 h-11 flex items-center justify-center rounded-full transition-colors touch-manipulation ${
          effectiveCanGoBack
            ? 'text-slate-700 dark:text-slate-200 hover:text-cyan-700 dark:hover:text-cyan-300 hover:bg-slate-100 dark:hover:bg-slate-900 active:scale-95 cursor-pointer'
            : 'text-slate-300 dark:text-slate-600 cursor-not-allowed'
        }`}
      >
        <ChevronLeft className="w-5 h-5" aria-hidden="true" />
      </button>

      <button
        type="button"
        onClick={handleForwardPress}
        disabled={!effectiveCanGoForward}
        aria-disabled={!effectiveCanGoForward}
        aria-label={t('forward')}
        title={t('forward')}
        className={`w-11 h-11 flex items-center justify-center rounded-full transition-colors touch-manipulation ${
          effectiveCanGoForward
            ? 'text-slate-700 dark:text-slate-200 hover:text-cyan-700 dark:hover:text-cyan-300 hover:bg-slate-100 dark:hover:bg-slate-900 active:scale-95 cursor-pointer'
            : 'text-slate-300 dark:text-slate-600 cursor-not-allowed'
        }`}
      >
        <ChevronRight className="w-5 h-5" aria-hidden="true" />
      </button>

      <button
        type="button"
        onClick={onReload}
        aria-label={isLoading ? tx('Reloading active page', 'পৃষ্ঠা রিলোড হচ্ছে') : t('reload')}
        title={t('reload')}
        className="w-11 h-11 flex items-center justify-center text-slate-700 dark:text-slate-300 hover:text-cyan-700 dark:hover:text-cyan-300 hover:bg-slate-100 dark:hover:bg-slate-900 rounded-full transition-colors active:scale-95 cursor-pointer touch-manipulation"
      >
        <RotateCw
          className={`w-4 h-4 ${isLoading ? 'animate-spin text-cyan-600 dark:text-cyan-400' : ''}`}
          aria-hidden="true"
        />
      </button>

      <button
        type="button"
        onClick={onNewTab}
        aria-label={t('newTab')}
        title={t('newTab')}
        className="w-11 h-11 text-cyan-700 dark:text-cyan-300 hover:text-white bg-cyan-50 dark:bg-cyan-950/60 border border-cyan-200 dark:border-cyan-500/40 hover:bg-cyan-600 dark:hover:bg-cyan-900 rounded-xl transition-all active:scale-95 flex items-center justify-center cursor-pointer shadow-sm touch-manipulation"
      >
        <ModernPlusIcon className="w-5 h-5" />
      </button>

      <button
        type="button"
        onClick={onOpenPanic}
        aria-label={t('panicTitle')}
        title={t('panicTitle')}
        className="w-11 h-11 flex items-center justify-center rounded-full bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-500/30 text-rose-600 dark:text-rose-300 hover:text-rose-700 dark:hover:text-rose-100 hover:bg-rose-100 dark:hover:bg-rose-900/60 transition-all active:scale-95 cursor-pointer touch-manipulation"
      >
        <Ghost className="w-4 h-4 text-rose-500 dark:text-rose-400" aria-hidden="true" />
      </button>
    </nav>
  );
};
