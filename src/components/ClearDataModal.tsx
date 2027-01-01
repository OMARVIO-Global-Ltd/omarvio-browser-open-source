/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { X } from 'lucide-react';
import { ModernTrashIcon } from './icons/ModernIcons';
import { useLanguage } from '../engine/i18n';

interface ClearDataModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirmClear: (options: {
    history: boolean;
    cookies: boolean;
    cache: boolean;
    passwords: boolean;
    timeRange: 'lastHour' | 'last24' | 'last7' | 'all';
  }) => void;
}

export const ClearDataModal: React.FC<ClearDataModalProps> = ({
  isOpen,
  onClose,
  onConfirmClear,
}) => {
  const { t } = useLanguage();
  const [history, setHistory] = useState(true);
  const [cookies, setCookies] = useState(true);
  const [cache, setCache] = useState(true);
  const [passwords, setPasswords] = useState(false);
  const [timeRange, setTimeRange] = useState<'lastHour' | 'last24' | 'last7' | 'all'>('all');

  if (!isOpen) return null;

  const handleClear = () => {
    onConfirmClear({ history, cookies, cache, passwords, timeRange });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 dark:bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-2 sm:p-4 select-none animate-fadeIn">
      <div className="w-full max-w-md bg-white dark:bg-[#28292c] [.omarvio-oled_&]:bg-black text-slate-900 dark:text-[#e3e3e3] border border-slate-200 dark:border-[#3c4043] [.omarvio-oled_&]:border-neutral-800 rounded-3xl p-5 shadow-2xl flex flex-col">
        <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-[#3c4043] [.omarvio-oled_&]:border-neutral-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-rose-50 dark:bg-rose-950/70 border border-rose-200 dark:border-rose-500/40 flex items-center justify-center text-rose-600 dark:text-rose-400 shrink-0">
              <ModernTrashIcon className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">{t('clearDataTitle')}</h3>
              <p className="text-[11px] text-slate-500 dark:text-[#9aa0a6] break-words">{t('clearDataSub')}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-full text-slate-500 dark:text-[#c4c7c5] hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-[#3c4043] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="pt-3 pb-2 flex items-center justify-between gap-2 text-xs">
          <span className="text-slate-600 dark:text-[#9aa0a6]">{t('clearDataTimeRange')}</span>
          <select
            value={timeRange}
            onChange={(e) => setTimeRange(e.target.value as 'lastHour' | 'last24' | 'last7' | 'all')}
            className="bg-slate-100 dark:bg-[#1f1f23] [.omarvio-oled_&]:bg-neutral-950 border border-slate-300 dark:border-[#3c4043] [.omarvio-oled_&]:border-neutral-800 text-slate-900 dark:text-white text-xs rounded-xl px-2.5 py-1.5 focus:outline-none cursor-pointer"
          >
            <option value="lastHour">{t('clearRangeHour')}</option>
            <option value="last24">{t('clearRange24')}</option>
            <option value="last7">{t('clearRange7')}</option>
            <option value="all">{t('clearRangeAll')}</option>
          </select>
        </div>

        <div className="py-2 space-y-3">
          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={history}
              onChange={(e) => setHistory(e.target.checked)}
              className="mt-1 w-4 h-4 accent-cyan-600 dark:accent-cyan-500 rounded shrink-0"
            />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-900 dark:text-white">{t('clearHistoryTitle')}</p>
              <p className="text-[10px] text-slate-500 dark:text-[#9aa0a6]">{t('clearHistorySub')}</p>
            </div>
          </label>

          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={cookies}
              onChange={(e) => setCookies(e.target.checked)}
              className="mt-1 w-4 h-4 accent-cyan-600 dark:accent-cyan-500 rounded shrink-0"
            />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-900 dark:text-white">{t('clearCookiesTitle')}</p>
              <p className="text-[10px] text-slate-500 dark:text-[#9aa0a6]">{t('clearCookiesSub')}</p>
            </div>
          </label>

          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={cache}
              onChange={(e) => setCache(e.target.checked)}
              className="mt-1 w-4 h-4 accent-cyan-600 dark:accent-cyan-500 rounded shrink-0"
            />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-900 dark:text-white">{t('clearCacheTitle')}</p>
              <p className="text-[10px] text-slate-500 dark:text-[#9aa0a6]">{t('clearCacheSub')}</p>
            </div>
          </label>

          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={passwords}
              onChange={(e) => setPasswords(e.target.checked)}
              className="mt-1 w-4 h-4 accent-cyan-600 dark:accent-cyan-500 rounded shrink-0"
            />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-900 dark:text-white">{t('clearPasswordsTitle')}</p>
              <p className="text-[10px] text-slate-500 dark:text-[#9aa0a6]">{t('clearPasswordsSub')}</p>
            </div>
          </label>

          <div className="rounded-2xl bg-slate-100/90 dark:bg-[#1f1f23] [.omarvio-oled_&]:bg-neutral-950 border border-slate-200 dark:border-[#3c4043] px-3 py-2 text-[11px] text-slate-600 dark:text-[#9aa0a6]">
            {t('clearCacheTitle')}: {cookies || cache ? '✓ Tracker logs, blocked counters & site storage will also reset to 0.' : 'Enable Cache or Cookies to zero live tracker logs & counters.'}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-[#3c4043] [.omarvio-oled_&]:border-neutral-800 mt-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-[#9aa0a6] hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
          >
            {t('cancel')}
          </button>
          <button
            type="button"
            onClick={handleClear}
            className="min-h-[40px] px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs shadow-md transition-colors cursor-pointer"
          >
            {t('clearDataBtn')}
          </button>
        </div>
      </div>
    </div>
  );
};
