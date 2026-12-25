/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Star,
  RotateCw,
  Ghost,
  FolderPlus,
  History,
  Sliders,
  Bookmark,
  Layers,
  Search,
  Languages,
  BookOpen,
  Smartphone,
  Monitor,
  Settings,
  HelpCircle,
  Edit3,
  Zap,
  Sparkles,
  Volume2,
  NotebookPen,
} from 'lucide-react';
import { ModernDownloadIcon, ModernPlusIcon, ModernTrashIcon, ModernShareIcon } from './icons/ModernIcons';
import { useBrowserEvent } from '../engine/eventBus';
import { useLanguage } from '../engine/i18n';

interface ChromeMenuDropdownProps {
  isOpen: boolean;
  onClose: () => void;
  isHomePage: boolean;
  canGoBack: boolean;
  canGoForward: boolean;
  isBookmarked: boolean;
  isDesktopMode: boolean;
  isReadingMode?: boolean;
  onGoBack: () => void;
  onGoForward: () => void;
  onToggleBookmark: () => void;
  onDownloadPage: () => void;
  onReload: () => void;
  onNewTab: () => void;
  onNewIncognitoTab: () => void;
  onAddTabToGroup: () => void;
  onOpenHistory: () => void;
  onOpenDeleteData: () => void;
  onOpenSiteControls: () => void;
  onOpenDownloads: () => void;
  onOpenBookmarks: () => void;
  onOpenRecentTabs: () => void;
  onShare: () => void;
  onFindInPage: () => void;
  onTranslate: () => void;
  onListenPage?: () => void;
  onToggleReadingMode: () => void;
  onInstallShortcut: () => void;
  onOpenDefaultBrowser?: () => void;
  onToggleDesktopSite: () => void;
  onCustomizeHome: () => void;
  onOpenAIMode?: () => void;
  onOpenScratchpad?: () => void;
  onOpenSettings: () => void;
  onOpenHelp: () => void;
}

export const ChromeMenuDropdown: React.FC<ChromeMenuDropdownProps> = ({
  isOpen,
  onClose,
  isHomePage,
  canGoBack,
  canGoForward,
  isBookmarked,
  isDesktopMode,
  isReadingMode = false,
  onGoBack,
  onGoForward,
  onToggleBookmark,
  onDownloadPage,
  onReload,
  onNewTab,
  onNewIncognitoTab,
  onAddTabToGroup,
  onOpenHistory,
  onOpenDeleteData,
  onOpenSiteControls,
  onOpenDownloads,
  onOpenBookmarks,
  onOpenRecentTabs,
  onShare,
  onFindInPage,
  onTranslate,
  onListenPage,
  onToggleReadingMode,
  onInstallShortcut,
  onOpenDefaultBrowser,
  onToggleDesktopSite,
  onCustomizeHome,
  onOpenAIMode,
  onOpenScratchpad,
  onOpenSettings,
  onOpenHelp,
}) => {
  const { t, tx } = useLanguage();
  const [liveDesktopMode, setLiveDesktopMode] = useState(isDesktopMode);
  const [liveReadingMode, setLiveReadingMode] = useState(isReadingMode);
  const [liveBookmarked, setLiveBookmarked] = useState(isBookmarked);

  useEffect(() => {
    setLiveDesktopMode(isDesktopMode);
    setLiveReadingMode(isReadingMode);
    setLiveBookmarked(isBookmarked);
  }, [isDesktopMode, isReadingMode, isBookmarked]);

  useBrowserEvent(
    'DESKTOP_MODE_CHANGED',
    React.useCallback((payload) => {
      setLiveDesktopMode(payload.isDesktopMode);
    }, [])
  );

  useBrowserEvent(
    'READING_MODE_CHANGED',
    React.useCallback((payload) => {
      setLiveReadingMode(payload.isReadingMode);
    }, [])
  );

  useBrowserEvent(
    'BOOKMARK_UPDATED',
    React.useCallback((payload) => {
      if (typeof payload.added === 'boolean') {
        setLiveBookmarked(payload.added);
      }
    }, [])
  );

  if (!isOpen) return null;

  const handleAction = (cb: () => void) => {
    cb();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end select-none animate-fadeIn">
      {/* Invisible backdrop */}
      <div className="fixed inset-0 bg-black/40 backdrop-blur-[2px]" onClick={onClose} />

      {/* Chrome Android Dropdown Floating Panel */}
      <div
        className="relative z-10 w-[290px] xs:w-[320px] max-h-[92vh] overflow-y-auto mt-2 mr-2 rounded-2xl bg-white dark:bg-[#28292c] [.omarvio-oled_&]:bg-neutral-950 text-slate-800 dark:text-[#e3e3e3] border border-slate-200 dark:border-[#3c4043] shadow-2xl flex flex-col py-1.5 scrollbar-thin scrollbar-thumb-neutral-400 dark:scrollbar-thumb-neutral-600"
      >
        {/* Top 5-Action Buttons Row: Back, Forward, Bookmark, Download, Reload */}
        <div className="flex items-center justify-between px-2.5 py-1.5 border-b border-slate-200 dark:border-[#3c4043]/60 mb-1">
          {/* Back */}
          <button
            type="button"
            disabled={!canGoBack}
            onClick={() => handleAction(onGoBack)}
            title={t('back')}
            className={`w-10 h-10 rounded-xl flex items-center justify-center transition-colors ${
              canGoBack
                ? 'text-slate-700 dark:text-[#e3e3e3] hover:bg-slate-100 dark:hover:bg-[#3c4043] active:scale-95 cursor-pointer'
                : 'text-slate-300 dark:text-[#80868b] cursor-not-allowed opacity-50'
            }`}
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          {/* Forward */}
          <button
            type="button"
            disabled={!canGoForward}
            onClick={() => handleAction(onGoForward)}
            title={t('forward')}
            className={`w-10 h-10 rounded-xl flex items-center justify-center transition-colors ${
              canGoForward
                ? 'text-slate-700 dark:text-[#e3e3e3] hover:bg-slate-100 dark:hover:bg-[#3c4043] active:scale-95 cursor-pointer'
                : 'text-slate-300 dark:text-[#80868b] cursor-not-allowed opacity-50'
            }`}
          >
            <ArrowRight className="w-5 h-5" />
          </button>

          {/* Bookmark */}
          <button
            type="button"
            onClick={() => handleAction(onToggleBookmark)}
            title={liveBookmarked ? tx('Bookmarked', 'বুকমার্ক করা হয়েছে') : tx('Add bookmark', 'বুকমার্ক যোগ করুন')}
            className="w-10 h-10 rounded-xl flex items-center justify-center text-slate-700 dark:text-[#e3e3e3] hover:bg-slate-100 dark:hover:bg-[#3c4043] active:scale-95 transition-colors cursor-pointer"
          >
            <Star
              className={`w-5 h-5 ${
                liveBookmarked ? 'fill-amber-400 text-amber-500 dark:text-amber-400' : 'text-slate-700 dark:text-[#e3e3e3]'
              }`}
            />
          </button>

          {/* Download */}
          <button
            type="button"
            onClick={() => handleAction(onDownloadPage)}
            title={tx('Download page offline', 'অফলাইনের জন্য ডাউনলোড করুন')}
            className="w-10 h-10 rounded-xl flex items-center justify-center text-slate-700 dark:text-[#e3e3e3] hover:bg-slate-100 dark:hover:bg-[#3c4043] active:scale-95 transition-colors cursor-pointer"
          >
            <ModernDownloadIcon className="w-5 h-5" />
          </button>

          {/* Reload */}
          <button
            type="button"
            onClick={() => handleAction(onReload)}
            title={t('reload')}
            className="w-10 h-10 rounded-xl flex items-center justify-center text-slate-700 dark:text-[#e3e3e3] hover:bg-slate-100 dark:hover:bg-[#3c4043] active:scale-95 transition-colors cursor-pointer"
          >
            <RotateCw className="w-5 h-5" />
          </button>
        </div>

        {/* Menu Items List */}
        <div className="flex flex-col py-0.5">
          {/* New Tab */}
          <button
            type="button"
            onClick={() => handleAction(onNewTab)}
            className="w-full min-h-[44px] flex items-center gap-3.5 px-4 py-2.5 hover:bg-slate-100 dark:hover:bg-[#35363a] active:bg-slate-200 dark:active:bg-[#3c4043] text-left text-sm transition-colors cursor-pointer"
          >
            <ModernPlusIcon className="w-5 h-5 text-slate-500 dark:text-[#c4c7c5] shrink-0" />
            <span className="text-slate-800 dark:text-[#e3e3e3] font-normal">{t('menuNewTab')}</span>
          </button>

          {/* New Incognito Tab */}
          <button
            type="button"
            onClick={() => handleAction(onNewIncognitoTab)}
            className="w-full min-h-[44px] flex items-center gap-3.5 px-4 py-2.5 hover:bg-slate-100 dark:hover:bg-[#35363a] active:bg-slate-200 dark:active:bg-[#3c4043] text-left text-sm transition-colors cursor-pointer"
          >
            <Ghost className="w-5 h-5 text-slate-500 dark:text-[#c4c7c5] shrink-0" />
            <span className="text-slate-800 dark:text-[#e3e3e3] font-normal">{t('menuIncognito')}</span>
          </button>

          {/* Add tab to new group */}
          <button
            type="button"
            onClick={() => handleAction(onAddTabToGroup)}
            className="w-full min-h-[44px] flex items-center gap-3.5 px-4 py-2.5 hover:bg-slate-100 dark:hover:bg-[#35363a] active:bg-slate-200 dark:active:bg-[#3c4043] text-left text-sm transition-colors cursor-pointer"
          >
            <FolderPlus className="w-5 h-5 text-slate-500 dark:text-[#c4c7c5] shrink-0" />
            <span className="text-slate-800 dark:text-[#e3e3e3] font-normal">{t('menuGroup')}</span>
          </button>

          <div className="my-1 border-t border-slate-200 dark:border-[#3c4043]/80" />

          {/* History */}
          <button
            type="button"
            onClick={() => handleAction(onOpenHistory)}
            className="w-full min-h-[44px] flex items-center gap-3.5 px-4 py-2.5 hover:bg-slate-100 dark:hover:bg-[#35363a] active:bg-slate-200 dark:active:bg-[#3c4043] text-left text-sm transition-colors cursor-pointer"
          >
            <History className="w-5 h-5 text-slate-500 dark:text-[#c4c7c5] shrink-0" />
            <span className="text-slate-800 dark:text-[#e3e3e3] font-normal">{t('menuHistory')}</span>
          </button>

          {/* Delete browsing data */}
          <button
            type="button"
            onClick={() => handleAction(onOpenDeleteData)}
            className="w-full min-h-[44px] flex items-center gap-3.5 px-4 py-2.5 hover:bg-slate-100 dark:hover:bg-[#35363a] active:bg-slate-200 dark:active:bg-[#3c4043] text-left text-sm transition-colors cursor-pointer"
          >
            <ModernTrashIcon className="w-5 h-5 text-slate-500 dark:text-[#c4c7c5] shrink-0" />
            <span className="text-slate-800 dark:text-[#e3e3e3] font-normal">{t('menuDeleteData')}</span>
          </button>

          {/* Site controls (Webpage only) */}
          {!isHomePage && (
            <button
              type="button"
              onClick={() => handleAction(onOpenSiteControls)}
              className="w-full min-h-[44px] flex items-center gap-3.5 px-4 py-2.5 hover:bg-slate-100 dark:hover:bg-[#35363a] active:bg-slate-200 dark:active:bg-[#3c4043] text-left text-sm transition-colors cursor-pointer"
            >
              <Sliders className="w-5 h-5 text-slate-500 dark:text-[#c4c7c5] shrink-0" />
              <span className="text-slate-800 dark:text-[#e3e3e3] font-normal">{t('menuSiteControls')}</span>
            </button>
          )}

          <div className="my-1 border-t border-slate-200 dark:border-[#3c4043]/80" />

          {/* Downloads */}
          <button
            type="button"
            onClick={() => handleAction(onOpenDownloads)}
            className="w-full min-h-[44px] flex items-center gap-3.5 px-4 py-2.5 hover:bg-slate-100 dark:hover:bg-[#35363a] active:bg-slate-200 dark:active:bg-[#3c4043] text-left text-sm transition-colors cursor-pointer"
          >
            <ModernDownloadIcon className="w-5 h-5 text-slate-500 dark:text-[#c4c7c5] shrink-0" />
            <span className="text-slate-800 dark:text-[#e3e3e3] font-normal">{t('menuDownloads')}</span>
          </button>

          {/* Bookmarks */}
          <button
            type="button"
            onClick={() => handleAction(onOpenBookmarks)}
            className="w-full min-h-[44px] flex items-center gap-3.5 px-4 py-2.5 hover:bg-slate-100 dark:hover:bg-[#35363a] active:bg-slate-200 dark:active:bg-[#3c4043] text-left text-sm transition-colors cursor-pointer"
          >
            <Bookmark className="w-5 h-5 text-slate-500 dark:text-[#c4c7c5] shrink-0" />
            <span className="text-slate-800 dark:text-[#e3e3e3] font-normal">{t('menuBookmarks')}</span>
          </button>

          {/* Recent tabs */}
          <button
            type="button"
            onClick={() => handleAction(onOpenRecentTabs)}
            className="w-full min-h-[44px] flex items-center gap-3.5 px-4 py-2.5 hover:bg-slate-100 dark:hover:bg-[#35363a] active:bg-slate-200 dark:active:bg-[#3c4043] text-left text-sm transition-colors cursor-pointer"
          >
            <Layers className="w-5 h-5 text-slate-500 dark:text-[#c4c7c5] shrink-0" />
            <span className="text-slate-800 dark:text-[#e3e3e3] font-normal">{t('menuRecentTabs')}</span>
          </button>

          {/* Quick Scratchpad Sidebar */}
          {onOpenScratchpad && (
            <button
              type="button"
              onClick={() => handleAction(onOpenScratchpad)}
              className="w-full min-h-[44px] flex items-center gap-3.5 px-4 py-2.5 hover:bg-slate-100 dark:hover:bg-[#35363a] active:bg-slate-200 dark:active:bg-[#3c4043] text-left text-sm transition-colors cursor-pointer"
            >
              <NotebookPen className="w-5 h-5 text-cyan-600 dark:text-cyan-400 shrink-0" />
              <span className="text-slate-800 dark:text-[#e3e3e3] font-normal">
                {tx('Quick Scratchpad', 'কুইক স্ক্র্যাচপ্যাড')}
              </span>
            </button>
          )}

          <div className="my-1 border-t border-slate-200 dark:border-[#3c4043]/80" />

          {/* Webpage-specific items */}
          {!isHomePage && (
            <>
              {/* Share... */}
              <button
                type="button"
                onClick={() => handleAction(onShare)}
                className="w-full min-h-[44px] flex items-center justify-between px-4 py-2.5 hover:bg-slate-100 dark:hover:bg-[#35363a] active:bg-slate-200 dark:active:bg-[#3c4043] text-left text-sm transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3.5">
                  <ModernShareIcon className="w-5 h-5 text-slate-500 dark:text-[#c4c7c5] shrink-0" />
                  <span className="text-slate-800 dark:text-[#e3e3e3] font-normal">{t('menuShare')}</span>
                </div>
                <div className="w-6 h-6 rounded-xl bg-gradient-to-tr from-cyan-500 to-blue-600 flex items-center justify-center shadow-sm shadow-cyan-500/25">
                  <ModernShareIcon className="w-3.5 h-3.5 text-white" />
                </div>
              </button>

              {/* Find in page */}
              <button
                type="button"
                onClick={() => handleAction(onFindInPage)}
                className="w-full min-h-[44px] flex items-center gap-3.5 px-4 py-2.5 hover:bg-slate-100 dark:hover:bg-[#35363a] active:bg-slate-200 dark:active:bg-[#3c4043] text-left text-sm transition-colors cursor-pointer"
              >
                <Search className="w-5 h-5 text-slate-500 dark:text-[#c4c7c5] shrink-0" />
                <span className="text-slate-800 dark:text-[#e3e3e3] font-normal">{t('menuFind')}</span>
              </button>

              {/* Translate... */}
              <button
                type="button"
                onClick={() => handleAction(onTranslate)}
                className="w-full min-h-[44px] flex items-center gap-3.5 px-4 py-2.5 hover:bg-slate-100 dark:hover:bg-[#35363a] active:bg-slate-200 dark:active:bg-[#3c4043] text-left text-sm transition-colors cursor-pointer"
              >
                <Languages className="w-5 h-5 text-slate-500 dark:text-[#c4c7c5] shrink-0" />
                <span className="text-slate-800 dark:text-[#e3e3e3] font-normal">{t('menuTranslate')}</span>
              </button>

              {/* Listen to this page (Voice Read Aloud) */}
              {onListenPage && (
                <button
                  type="button"
                  onClick={() => handleAction(onListenPage)}
                  className="w-full min-h-[44px] flex items-center gap-3.5 px-4 py-2.5 hover:bg-slate-100 dark:hover:bg-[#35363a] active:bg-slate-200 dark:active:bg-[#3c4043] text-left text-sm transition-colors cursor-pointer"
                >
                  <Volume2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span className="text-slate-800 dark:text-[#e3e3e3] font-normal">{t('menuListen')}</span>
                </button>
              )}

              {/* Show / Exit Reading mode */}
              <button
                type="button"
                onClick={() => handleAction(onToggleReadingMode)}
                className="w-full min-h-[44px] flex items-center justify-between px-4 py-2.5 hover:bg-slate-100 dark:hover:bg-[#35363a] active:bg-slate-200 dark:active:bg-[#3c4043] text-left text-sm transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3.5">
                  <BookOpen
                    className={`w-5 h-5 shrink-0 ${
                      liveReadingMode ? 'text-cyan-600 dark:text-cyan-400' : 'text-slate-500 dark:text-[#c4c7c5]'
                    }`}
                  />
                  <span className={liveReadingMode ? 'text-cyan-700 dark:text-cyan-300 font-medium' : 'text-slate-800 dark:text-[#e3e3e3] font-normal'}>
                    {liveReadingMode ? t('menuExitReader') : t('menuShowReader')}
                  </span>
                </div>
                <div className="text-cyan-500 dark:text-cyan-400">
                  {liveReadingMode ? (
                    <div className="w-5 h-5 rounded bg-cyan-500 border border-cyan-400 flex items-center justify-center text-white dark:text-slate-950 font-bold shadow-sm">
                      <svg className="w-3.5 h-3.5 stroke-current stroke-2 fill-none" viewBox="0 0 24 24">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    </div>
                  ) : (
                    <div className="w-5 h-5 rounded border-2 border-slate-400 dark:border-[#8e918f] bg-transparent" />
                  )}
                </div>
              </button>

              {/* Add to Home screen (Chrome / PWA Shortcut Pinning) */}
              <button
                type="button"
                onClick={() => handleAction(onInstallShortcut)}
                className="w-full min-h-[44px] flex items-center justify-between px-4 py-2.5 hover:bg-slate-100 dark:hover:bg-[#35363a] active:bg-slate-200 dark:active:bg-[#3c4043] text-left text-sm transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3.5">
                  <Smartphone className="w-5 h-5 text-cyan-600 dark:text-cyan-400 shrink-0" />
                  <span className="text-slate-800 dark:text-[#e3e3e3] font-normal">{t('menuAddToHome')}</span>
                </div>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-50 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30">
                  PWA
                </span>
              </button>

              {/* Set as default browser & WhatsApp link suggestion optimizer */}
              {onOpenDefaultBrowser && (
                <button
                  type="button"
                  onClick={() => handleAction(onOpenDefaultBrowser)}
                  className="w-full min-h-[44px] flex items-center justify-between px-4 py-2.5 hover:bg-slate-100 dark:hover:bg-[#35363a] active:bg-slate-200 dark:active:bg-[#3c4043] text-left text-sm transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3.5">
                    <Zap className="w-5 h-5 text-cyan-600 dark:text-cyan-400 shrink-0" />
                    <span className="text-slate-800 dark:text-[#e3e3e3] font-normal">{t('menuSetDefault')}</span>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-cyan-50 dark:bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-500/30">
                    {t('tabDefaultBrowser')}
                  </span>
                </button>
              )}

              {/* Desktop site with CHECKBOX toggle */}
              <button
                type="button"
                onClick={() => {
                  onToggleDesktopSite();
                  onClose();
                }}
                className="w-full min-h-[44px] flex items-center justify-between px-4 py-2.5 hover:bg-slate-100 dark:hover:bg-[#35363a] active:bg-slate-200 dark:active:bg-[#3c4043] text-left text-sm transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3.5">
                  <Monitor className="w-5 h-5 text-slate-500 dark:text-[#c4c7c5] shrink-0" />
                  <span className="text-slate-800 dark:text-[#e3e3e3] font-normal">{t('menuDesktopSite')}</span>
                </div>
                <div className="text-cyan-500 dark:text-cyan-400">
                  {liveDesktopMode ? (
                    <div className="w-5 h-5 rounded bg-cyan-500 border border-cyan-400 flex items-center justify-center text-white dark:text-slate-950 font-bold shadow-sm">
                      <svg className="w-3.5 h-3.5 stroke-current stroke-2 fill-none" viewBox="0 0 24 24">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    </div>
                  ) : (
                    <div className="w-5 h-5 rounded border-2 border-slate-400 dark:border-[#8e918f] bg-transparent" />
                  )}
                </div>
              </button>

              <div className="my-1 border-t border-slate-200 dark:border-[#3c4043]/80" />
            </>
          )}

          {/* Home-specific items */}
          {isHomePage && (
            <>
              {/* Add OMARVIO PWA to Home screen */}
              <button
                type="button"
                onClick={() => handleAction(onInstallShortcut)}
                className="w-full min-h-[44px] flex items-center gap-3.5 px-4 py-2.5 hover:bg-slate-100 dark:hover:bg-[#35363a] active:bg-slate-200 dark:active:bg-[#3c4043] text-left text-sm transition-colors cursor-pointer"
              >
                <Smartphone className="w-5 h-5 text-cyan-600 dark:text-cyan-400 shrink-0" />
                <span className="text-slate-800 dark:text-[#e3e3e3] font-normal">{t('menuAddToHome')}</span>
              </button>

              {/* Customize new tab page */}
              <button
                type="button"
                onClick={() => handleAction(onCustomizeHome)}
                className="w-full min-h-[44px] flex items-center gap-3.5 px-4 py-2.5 hover:bg-slate-100 dark:hover:bg-[#35363a] active:bg-slate-200 dark:active:bg-[#3c4043] text-left text-sm transition-colors cursor-pointer"
              >
                <Edit3 className="w-5 h-5 text-slate-500 dark:text-[#c4c7c5] shrink-0" />
                <span className="text-slate-800 dark:text-[#e3e3e3] font-normal">{t('menuCustomizeHome')}</span>
              </button>

              <div className="my-1 border-t border-slate-200 dark:border-[#3c4043]/80" />
            </>
          )}

          {/* Omarvio AI & Voice Assistant */}
          {onOpenAIMode && (
            <button
              type="button"
              onClick={() => handleAction(onOpenAIMode)}
              className="w-full min-h-[44px] flex items-center gap-3.5 px-4 py-2.5 hover:bg-slate-100 dark:hover:bg-[#35363a] active:bg-slate-200 dark:active:bg-[#3c4043] text-left text-sm transition-colors cursor-pointer"
            >
              <Sparkles className="w-5 h-5 text-cyan-600 dark:text-cyan-400 shrink-0" />
              <span className="text-slate-800 dark:text-[#e3e3e3] font-normal">{t('menuAiAssistant')}</span>
            </button>
          )}

          {/* Settings */}
          <button
            type="button"
            onClick={() => handleAction(onOpenSettings)}
            className="w-full min-h-[44px] flex items-center gap-3.5 px-4 py-2.5 hover:bg-slate-100 dark:hover:bg-[#35363a] active:bg-slate-200 dark:active:bg-[#3c4043] text-left text-sm transition-colors cursor-pointer"
          >
            <Settings className="w-5 h-5 text-slate-500 dark:text-[#c4c7c5] shrink-0" />
            <span className="text-slate-800 dark:text-[#e3e3e3] font-normal">{t('menuSettings')}</span>
          </button>

          {/* Help & feedback */}
          <button
            type="button"
            onClick={() => handleAction(onOpenHelp)}
            className="w-full min-h-[44px] flex items-center gap-3.5 px-4 py-2.5 hover:bg-slate-100 dark:hover:bg-[#35363a] active:bg-slate-200 dark:active:bg-[#3c4043] text-left text-sm transition-colors cursor-pointer"
          >
            <HelpCircle className="w-5 h-5 text-slate-500 dark:text-[#c4c7c5] shrink-0" />
            <span className="text-slate-800 dark:text-[#e3e3e3] font-normal">{t('menuHelpFeedback')}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
