/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Tab } from '../types/browser';
import { Plus, X, Globe } from 'lucide-react';
import { useLanguage } from '../engine/i18n';

interface TabBarProps {
  tabs: Tab[];
  activeTabId: string;
  onSelectTab: (tabId: string) => void;
  onCloseTab: (tabId: string) => void;
  onNewTab: () => void;
}

export const TabBar: React.FC<TabBarProps> = ({
  tabs,
  activeTabId,
  onSelectTab,
  onCloseTab,
  onNewTab,
}) => {
  const { t, tx } = useLanguage();
  return (
    <div className="w-full flex items-center bg-slate-100/95 dark:bg-slate-950/80 [.omarvio-oled_&]:bg-black border-b border-slate-200 dark:border-slate-800/80 px-2 pt-1 gap-1 overflow-x-auto select-none no-scrollbar">
      {/* Tab Items */}
      <div
        role="tablist"
        aria-label={t('tabsOverview')}
        className="flex items-center gap-1 flex-1 overflow-x-auto no-scrollbar"
      >
        {tabs.map((tab, index) => {
          const isActive = tab.id === activeTabId;
          const tabLabel = tab.title || (tab.url ? new URL(tab.url).hostname : t('newTab'));
          return (
            <div
              key={tab.id}
              role="tab"
              aria-selected={isActive}
              tabIndex={isActive ? 0 : -1}
              aria-label={`Tab ${index + 1} of ${tabs.length}: ${tabLabel}${isActive ? ', active' : ''}${tab.isIncognito ? ', incognito' : ''}${tab.isLoading ? ', loading' : ''}`}
              onClick={() => onSelectTab(tab.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onSelectTab(tab.id);
                }
              }}
              className={`group relative flex items-center gap-2 px-3 py-1.5 rounded-t-lg text-xs font-medium cursor-pointer transition-all duration-150 max-w-[200px] min-w-[110px] shrink-0 border-t border-x ${
                isActive
                  ? 'bg-white dark:bg-slate-900 [.omarvio-oled_&]:bg-neutral-950 text-cyan-700 dark:text-cyan-300 border-slate-200 dark:border-slate-700/80 shadow-sm'
                  : 'bg-slate-100 dark:bg-slate-950 [.omarvio-oled_&]:bg-black text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-900/50 border-transparent'
              }`}
            >
              {/* Group Indicator Dot */}
              {tab.groupId && (
                <span
                  aria-hidden="true"
                  title={tab.groupName || 'Tab Group'}
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    tab.groupColor === 'emerald'
                      ? 'bg-emerald-400'
                      : tab.groupColor === 'amber'
                      ? 'bg-amber-400'
                      : tab.groupColor === 'violet'
                      ? 'bg-violet-400'
                      : tab.groupColor === 'rose'
                      ? 'bg-rose-400'
                      : 'bg-cyan-400'
                  }`}
                />
              )}

              {/* Tab Icon */}
              {tab.favicon ? (
                <img
                  src={tab.favicon}
                  alt=""
                  aria-hidden="true"
                  className="w-3.5 h-3.5 rounded shrink-0 object-contain"
                  onError={(e) => {
                    (e.target as HTMLElement).style.display = 'none';
                  }}
                />
              ) : (
                <Globe className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-500/70 shrink-0" aria-hidden="true" />
              )}

              {/* Title */}
              <span className="truncate flex-1 text-left">
                {tabLabel}
              </span>

              {/* Close Button */}
              {tabs.length > 1 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onCloseTab(tab.id);
                  }}
                  aria-label={`${tx('Close tab', 'ট্যাব বন্ধ করুন')} ${tabLabel}`}
                  className={`p-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-rose-500 dark:hover:text-rose-400 transition-colors ${
                    isActive ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                  }`}
                  title={tx('Close Tab', 'ট্যাব বন্ধ করুন')}
                >
                  <X className="w-3 h-3" aria-hidden="true" />
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* New Tab Button */}
      <button
        type="button"
        onClick={onNewTab}
        aria-label={t('newTab')}
        className="p-1.5 text-slate-600 dark:text-slate-400 hover:text-cyan-700 dark:hover:text-cyan-300 hover:bg-slate-200 dark:hover:bg-slate-800 rounded-md transition-colors shrink-0 cursor-pointer"
        title={t('newTab')}
      >
        <Plus className="w-4 h-4" aria-hidden="true" />
      </button>
    </div>
  );
};
