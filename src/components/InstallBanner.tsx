/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * OMARVIO BROWSER - Universal 1-Click PWA / Standalone Engine
 * Enables 100% standalone browsing on Android, iOS Safari, and Desktop
 * Launches full-screen without Chrome/Safari frames or address bars.
 */

import React, { useState, useEffect } from 'react';
import { Download, X, Smartphone, Check, Laptop, Share, Compass, Sparkles } from 'lucide-react';
import {
  isAndroidNativeShell,
  triggerAndroidAppUpdateCheck,
  fetchLiveApkReleaseStatus,
  ApkReleaseStatus,
} from '../engine/nativeBridge';
import { setGlobalPwaInstallPrompt, emitBrowserEvent } from '../engine/eventBus';
import { useLanguage } from '../engine/i18n';
import { OMARVIO_APP_VERSION, OMARVIO_PUBLIC_APK_URL } from '../engine/version';

const DISMISSED_VERSION_KEY = 'omarvio_dismissed_update_ver';

export const InstallBanner: React.FC = () => {
  const { tx } = useLanguage();
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isStandalone, setIsStandalone] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [installedSuccess, setInstalledSuccess] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [deviceType, setDeviceType] = useState<'ios' | 'android' | 'desktop'>('android');
  const [inAndroidApp, setInAndroidApp] = useState(false);
  const [apkStatus, setApkStatus] = useState<ApkReleaseStatus | null>(null);

  useEffect(() => {
    setInAndroidApp(isAndroidNativeShell());
    // Detect device environment
    const ua = navigator.userAgent.toLowerCase();
    const isIos = /iphone|ipad|ipod/.test(ua);
    const isAndroid = /android/.test(ua);
    if (isIos) setDeviceType('ios');
    else if (isAndroid) setDeviceType('android');
    else setDeviceType('desktop');

    // Check if already running in standalone mode (installed as PWA)
    const checkStandalone = () => {
      const isStandaloneMode =
        window.matchMedia('(display-mode: standalone)').matches ||
        (window.navigator as any).standalone === true ||
        document.referrer.includes('android-app://');
      setIsStandalone(isStandaloneMode);
    };

    checkStandalone();

    const loadApkRelease = async () => {
      const live = await fetchLiveApkReleaseStatus();
      if (live) {
        setApkStatus(live);
        emitBrowserEvent('APK_UPDATE_AVAILABLE', {
          version: live.version,
          versionCode: live.versionCode,
          directApkUrl: live.directApkUrl,
        });
        const dismissedVer = localStorage.getItem(DISMISSED_VERSION_KEY);
        if (dismissedVer && dismissedVer === live.version) {
          setDismissed(true);
        } else {
          // Automatically show banner again when a newer release version drops
          setDismissed(false);
        }
      }
    };
    loadApkRelease();

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setGlobalPwaInstallPrompt(e);
    };

    const handleAppInstalled = () => {
      setInstalledSuccess(true);
      setIsStandalone(true);
      setDeferredPrompt(null);
      setGlobalPwaInstallPrompt(null);
      setTimeout(() => setDismissed(true), 3500);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    window.addEventListener('focus', loadApkRelease);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
      window.removeEventListener('focus', loadApkRelease);
    };
  }, []);

  const liveVersion = apkStatus?.version || OMARVIO_APP_VERSION;
  const directApkUrl = apkStatus?.directApkUrl || OMARVIO_PUBLIC_APK_URL;

  // If already standalone (installed PWA) or dismissed for this exact release, do not render
  if (isStandalone || dismissed) {
    return null;
  }

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      try {
        deferredPrompt.prompt();
        const { outcome } = await deferredPrompt.userChoice;
        if (outcome === 'accepted') {
          setInstalledSuccess(true);
          setTimeout(() => setIsStandalone(true), 1500);
        }
        setDeferredPrompt(null);
      } catch (err) {
        console.warn('Install prompt error:', err);
        setShowGuide(true);
      }
    } else {
      setShowGuide((prev) => !prev);
    }
  };

  return (
    <div className="w-full bg-gradient-to-r from-sky-50 via-cyan-50 to-slate-50 dark:from-blue-950 dark:via-indigo-950 dark:to-slate-950 [.omarvio-oled_&]:from-black [.omarvio-oled_&]:via-neutral-950 [.omarvio-oled_&]:to-black border-b border-slate-200 dark:border-cyan-500/30 [.omarvio-oled_&]:border-neutral-800 text-xs shadow-sm z-30 select-none animate-fadeIn">
      <div className="max-w-7xl mx-auto px-3 py-1.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <img
            src="./assets/omarvio-browser-profile.png"
            alt="OMARVIO BROWSER"
            decoding="sync"
            className="w-9 h-9 aspect-square rounded-lg object-contain bg-white p-0 ring-1 ring-white/90 shrink-0 shadow-sm scale-[1.03]"
          />
          <div className="min-w-0">
            <p className="font-bold text-slate-900 dark:text-slate-100 text-xs whitespace-nowrap truncate flex items-center gap-1.5">
              <span>OMARVIO BROWSER</span>
              <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 dark:bg-emerald-500/20 border border-emerald-600/30 dark:border-emerald-500/40 text-emerald-700 dark:text-emerald-300 text-[10px] font-mono">
                v{liveVersion}
              </span>
            </p>
            <p className="text-[11px] text-slate-600 dark:text-slate-400 truncate hidden sm:block">
              {tx(
                'New version ready · Use as native Android APK or PWA app',
                'নতুন ভার্সন আপডেট রেডি · নেটিভ Android APK অথবা PWA অ্যাপ হিসেবে ব্যবহার করুন'
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {installedSuccess ? (
            <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold text-xs px-2.5 py-1">
              <Check className="w-3.5 h-3.5" /> {tx('Installed', 'ইনস্টল সম্পন্ন')}
            </span>
          ) : (
            <div className="flex items-center gap-1.5">
              {inAndroidApp ? (
                <button
                  type="button"
                  onClick={() => {
                    if (!triggerAndroidAppUpdateCheck()) {
                      window.location.href = directApkUrl;
                    }
                  }}
                  className="min-h-[36px] flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs shadow-sm active:scale-95 transition-all cursor-pointer touch-manipulation whitespace-nowrap"
                  title={tx('Check & install app update', 'অ্যাপ আপডেট চেক ও ইনস্টল করুন')}
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{tx(`Update v${liveVersion}`, `আপডেট v${liveVersion}`)}</span>
                </button>
              ) : (
                <a
                  href={directApkUrl}
                  download="omarvio-browser.apk"
                  onClick={() => {
                    try {
                      localStorage.setItem(DISMISSED_VERSION_KEY, liveVersion);
                    } catch {}
                    setInstalledSuccess(true);
                    window.setTimeout(() => setDismissed(true), 2200);
                  }}
                  className="min-h-[36px] flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs shadow-sm active:scale-95 transition-all cursor-pointer touch-manipulation whitespace-nowrap"
                  title={tx('Download/update native Android APK directly', 'সরাসরি নেটিভ অ্যান্ড্রয়েড APK আপডেট/ডাউনলোড করুন')}
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{tx(`APK Update v${liveVersion}`, `APK আপডেট v${liveVersion}`)}</span>
                </a>
              )}

              <button
                type="button"
                onClick={handleInstallClick}
                className="min-h-[36px] flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-semibold text-xs shadow-sm active:scale-95 transition-all cursor-pointer touch-manipulation whitespace-nowrap"
                title={tx('Install PWA app directly from browser', 'ব্রাউজার থেকে সরাসরি PWA অ্যাপ ইনস্টল করুন')}
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span className="sm:hidden">PWA</span>
                <span className="hidden sm:inline">{tx('Install PWA', 'PWA ইনস্টল')}</span>
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => {
              localStorage.setItem(DISMISSED_VERSION_KEY, liveVersion);
              setDismissed(true);
            }}
            className="min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 rounded-lg hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer touch-manipulation"
            title={tx('Dismiss', 'বন্ধ করুন')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Guide dropdown when deferredPrompt is not available (e.g. iOS Safari or manual instruction) */}
      {showGuide && (
        <div className="px-3.5 py-2.5 bg-white/95 dark:bg-slate-900/95 [.omarvio-oled_&]:bg-neutral-950 border-t border-slate-200 dark:border-cyan-500/20 text-[11px] text-slate-700 dark:text-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="space-y-0.5">
            {deviceType === 'ios' ? (
              <p className="flex items-center gap-1.5 text-cyan-700 dark:text-cyan-200">
                <Share className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400 shrink-0" />
                <span>
                  {tx(
                    'iPhone / iPad Safari: Tap the Share button below and choose "Add to Home Screen (+)".',
                    'iPhone / iPad Safari: নিচের Share বাটন (⎋) ট্যাপ করে "Add to Home Screen (+)" নির্বাচন করুন।'
                  )}
                </span>
              </p>
            ) : deviceType === 'android' ? (
              <p className="flex items-center gap-1.5 text-cyan-700 dark:text-cyan-200">
                <Compass className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400 shrink-0" />
                <span>
                  {tx(
                    'Android Browser: Tap the top-right 3-dot menu (⋮) and choose "Install app" or "Add to Home Screen".',
                    'Android ব্রাউজার: ওপরের ডানদিকের ৩-ডট মেনু (⋮) ট্যাপ করে "Install app" বা "Add to Home Screen" ট্যাপ করুন।'
                  )}
                </span>
              </p>
            ) : (
              <p className="flex items-center gap-1.5 text-cyan-700 dark:text-cyan-200">
                <Laptop className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400 shrink-0" />
                <span>
                  {tx(
                    'Desktop / Laptop: Click the install icon on the right side of the address bar or select "Install OMARVIO" from the menu.',
                    'ল্যাপটপ / কম্পিউটার: ব্রাউজার অ্যাড্রেস বারের ডানপাশের ইনস্টল আইকনে ক্লিক করুন অথবা মেনু থেকে "Install OMARVIO" চাপুন।'
                  )}
                </span>
              </p>
            )}
            <p className="text-[10px] text-slate-500 dark:text-slate-400 flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-cyan-600 dark:text-cyan-400 shrink-0" />
              <span>
                {tx(
                  'Once installed, OMARVIO launches standalone like a native app without browser bars.',
                  'ইনস্টল করার পর ওমারভিও কোনো ব্রাউজার ফ্রেম বা অ্যাড্রেস বার ছাড়া সরাসরি আসল অ্যাপের মতো ওপেন হবে।'
                )}
              </span>
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowGuide(false)}
            className="self-end sm:self-center px-2.5 py-1 rounded bg-cyan-50 dark:bg-cyan-950 border border-cyan-300 dark:border-cyan-500/40 text-cyan-700 dark:text-cyan-300 hover:bg-cyan-100 dark:hover:text-white text-[10px] uppercase font-bold shrink-0 transition-colors cursor-pointer"
          >
            {tx('Got it', 'বুঝেছি')}
          </button>
        </div>
      )}
    </div>
  );
};
