/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { X, Sliders, RefreshCw } from 'lucide-react';
import { syncThirdPartyCookieBlockWithAndroid, syncPrivacyConfigWithAndroid } from '../engine/nativeBridge';
import {
  getPrivacyFilterSettings,
  setPrivacyFilterSettings,
  getExtendedPrivacyShields,
  setExtendedPrivacyShields,
} from '../engine/adblocker';
import { useLanguage } from '../engine/i18n';

interface SiteControlConfig {
  blockThirdPartyCookies: boolean;
  blockTrackers: boolean;
  allowJavaScript: boolean;
  blockPopups: boolean;
  fingerprintResist: boolean;
}

const DEFAULT_SITE_CONTROL: SiteControlConfig = {
  blockThirdPartyCookies: true,
  blockTrackers: true,
  allowJavaScript: true,
  blockPopups: true,
  fingerprintResist: true,
};

const STORAGE_KEY = 'omarvio_site_controls_v1';

function loadSiteControlsMap(): Record<string, SiteControlConfig> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {}
  return {};
}

function saveSiteControlForHost(host: string, cfg: SiteControlConfig): void {
  if (typeof window === 'undefined') return;
  try {
    const map = loadSiteControlsMap();
    map[host] = cfg;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch {}
}

interface SiteControlsModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUrl: string;
  onToast: (msg: string) => void;
}

export const SiteControlsModal: React.FC<SiteControlsModalProps> = ({
  isOpen,
  onClose,
  currentUrl,
  onToast,
}) => {
  const { t, tx } = useLanguage();
  const hostname = (() => {
    try {
      return currentUrl ? new URL(currentUrl.startsWith('http') ? currentUrl : `https://${currentUrl}`).hostname : 'default-shield';
    } catch {
      return 'default-shield';
    }
  })();

  const [config, setConfig] = useState<SiteControlConfig>(DEFAULT_SITE_CONTROL);

  useEffect(() => {
    if (!isOpen) return;
    const saved = loadSiteControlsMap()[hostname];
    const globalFilters = getPrivacyFilterSettings();
    const globalShields = getExtendedPrivacyShields();
    setConfig({
      blockThirdPartyCookies: saved?.blockThirdPartyCookies ?? DEFAULT_SITE_CONTROL.blockThirdPartyCookies,
      blockTrackers: saved?.blockTrackers ?? globalFilters.aggressiveTrackerBlocking,
      allowJavaScript: saved?.allowJavaScript ?? DEFAULT_SITE_CONTROL.allowJavaScript,
      blockPopups: saved?.blockPopups ?? DEFAULT_SITE_CONTROL.blockPopups,
      fingerprintResist: saved?.fingerprintResist ?? globalShields.fingerprintShield,
    });
  }, [isOpen, hostname]);

  if (!isOpen) return null;

  const updateKey = (key: keyof SiteControlConfig, nextVal: boolean) => {
    const nextConfig = { ...config, [key]: nextVal };
    setConfig(nextConfig);
    saveSiteControlForHost(hostname, nextConfig);

    if (key === 'blockThirdPartyCookies') {
      syncThirdPartyCookieBlockWithAndroid(nextVal);
      syncPrivacyConfigWithAndroid(getPrivacyFilterSettings());
    } else if (key === 'blockTrackers') {
      const updated = setPrivacyFilterSettings({ aggressiveTrackerBlocking: nextVal });
      syncPrivacyConfigWithAndroid(updated);
    } else if (key === 'fingerprintResist') {
      setExtendedPrivacyShields({ fingerprintShield: nextVal });
      syncPrivacyConfigWithAndroid(getPrivacyFilterSettings());
    }
  };

  const handleReset = () => {
    setConfig(DEFAULT_SITE_CONTROL);
    saveSiteControlForHost(hostname, DEFAULT_SITE_CONTROL);
    syncThirdPartyCookieBlockWithAndroid(true);
    setExtendedPrivacyShields({ fingerprintShield: true });
    const updated = setPrivacyFilterSettings({ aggressiveTrackerBlocking: true });
    syncPrivacyConfigWithAndroid(updated);
    onToast(
      tx(
        `Site controls reset to Omarvio Shield defaults for ${hostname}`,
        `${hostname}-এর জন্য ওমারভিও শিল্ড ডিফল্ট সেটিংস রিসেট করা হয়েছে`
      )
    );
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 dark:bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-2 sm:p-4 select-none animate-fadeIn">
      <div className="w-full max-w-md bg-white dark:bg-[#28292c] [.omarvio-oled_&]:bg-black text-slate-900 dark:text-[#e3e3e3] border border-slate-200 dark:border-[#3c4043] [.omarvio-oled_&]:border-neutral-800 rounded-3xl p-5 shadow-2xl flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-[#3c4043] [.omarvio-oled_&]:border-neutral-800 gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-cyan-50 dark:bg-cyan-950/80 border border-cyan-200 dark:border-cyan-400/40 flex items-center justify-center text-cyan-700 dark:text-cyan-400 shrink-0">
              <Sliders className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">{tx('Site controls', 'সাইট কন্ট্রোলস')}</h3>
              <p className="text-[11px] text-cyan-700 dark:text-cyan-400 truncate max-w-[220px]">{hostname}</p>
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

        {/* Toggles list */}
        <div className="py-4 space-y-4">
          {/* Block Third-Party Cookies */}
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-900 dark:text-[#e3e3e3]">{tx('Third-party cookies', 'থার্ড-পার্টি কুকিজ')}</p>
              <p className="text-[10px] text-slate-500 dark:text-[#9aa0a6]">{tx('Blocked across cross-site domains', 'ক্রস-সাইট ডোমেইনে সম্পূর্ণ ব্লক করা')}</p>
            </div>
            <button
              type="button"
              onClick={() => updateKey('blockThirdPartyCookies', !config.blockThirdPartyCookies)}
              className={`w-11 h-6 rounded-full transition-colors relative cursor-pointer shrink-0 ${
                config.blockThirdPartyCookies ? 'bg-cyan-600 dark:bg-cyan-500' : 'bg-slate-300 dark:bg-[#5f6368]'
              }`}
            >
              <div
                className={`w-5 h-5 rounded-full bg-white shadow transition-transform transform ${
                  config.blockThirdPartyCookies ? 'translate-x-5' : 'translate-x-0.5'
                }`}
              />
            </button>
          </div>

          {/* Omarvio Privacy & Tracker Shield */}
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-900 dark:text-[#e3e3e3]">{tx('Tracker & Ad Isolation', 'ট্র্যাকার ও বিজ্ঞাপন সুরক্ষা')}</p>
              <p className="text-[10px] text-slate-500 dark:text-[#9aa0a6]">{tx('14,000+ telemetry lists filtered', '১৪,০০০+ টেলিমেট্রি তালিকা ফিল্টার করা')}</p>
            </div>
            <button
              type="button"
              onClick={() => updateKey('blockTrackers', !config.blockTrackers)}
              className={`w-11 h-6 rounded-full transition-colors relative cursor-pointer shrink-0 ${
                config.blockTrackers ? 'bg-cyan-600 dark:bg-cyan-500' : 'bg-slate-300 dark:bg-[#5f6368]'
              }`}
            >
              <div
                className={`w-5 h-5 rounded-full bg-white shadow transition-transform transform ${
                  config.blockTrackers ? 'translate-x-5' : 'translate-x-0.5'
                }`}
              />
            </button>
          </div>

          {/* JavaScript Execution */}
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-900 dark:text-[#e3e3e3]">{tx('JavaScript', 'জাভাস্ক্রিপ্ট')}</p>
              <p className="text-[10px] text-slate-500 dark:text-[#9aa0a6]">{tx('Allowed for web compatibility', 'ওয়েব সাইট সচল রাখতে অনুমোদিত')}</p>
            </div>
            <button
              type="button"
              onClick={() => updateKey('allowJavaScript', !config.allowJavaScript)}
              className={`w-11 h-6 rounded-full transition-colors relative cursor-pointer shrink-0 ${
                config.allowJavaScript ? 'bg-cyan-600 dark:bg-cyan-500' : 'bg-slate-300 dark:bg-[#5f6368]'
              }`}
            >
              <div
                className={`w-5 h-5 rounded-full bg-white shadow transition-transform transform ${
                  config.allowJavaScript ? 'translate-x-5' : 'translate-x-0.5'
                }`}
              />
            </button>
          </div>

          {/* Pop-ups & Redirects */}
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-900 dark:text-[#e3e3e3]">{tx('Block pop-ups and redirects', 'পপ-আপ ও রিডাইরেক্ট ব্লক')}</p>
              <p className="text-[10px] text-slate-500 dark:text-[#9aa0a6]">{tx('Prevent aggressive tab hijacks', 'অনাকাঙ্ক্ষিত ট্যাব রিডাইরেক্ট প্রতিরোধ করুন')}</p>
            </div>
            <button
              type="button"
              onClick={() => updateKey('blockPopups', !config.blockPopups)}
              className={`w-11 h-6 rounded-full transition-colors relative cursor-pointer shrink-0 ${
                config.blockPopups ? 'bg-cyan-600 dark:bg-cyan-500' : 'bg-slate-300 dark:bg-[#5f6368]'
              }`}
            >
              <div
                className={`w-5 h-5 rounded-full bg-white shadow transition-transform transform ${
                  config.blockPopups ? 'translate-x-5' : 'translate-x-0.5'
                }`}
              />
            </button>
          </div>

          {/* Anti-Fingerprinting */}
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-900 dark:text-[#e3e3e3]">{tx('Canvas & WebGL spoofing', 'ক্যানভাস ও WebGL স্পুফিং')}</p>
              <p className="text-[10px] text-slate-500 dark:text-[#9aa0a6]">{tx('Masks hardware IDs & canvas hashes', 'হার্ডওয়্যার আইডি ও ডিভাইস ফিঙ্গারপ্রিন্ট আড়াল করে')}</p>
            </div>
            <button
              type="button"
              onClick={() => updateKey('fingerprintResist', !config.fingerprintResist)}
              className={`w-11 h-6 rounded-full transition-colors relative cursor-pointer shrink-0 ${
                config.fingerprintResist ? 'bg-cyan-600 dark:bg-cyan-500' : 'bg-slate-300 dark:bg-[#5f6368]'
              }`}
            >
              <div
                className={`w-5 h-5 rounded-full bg-white shadow transition-transform transform ${
                  config.fingerprintResist ? 'translate-x-5' : 'translate-x-0.5'
                }`}
              />
            </button>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between pt-3 border-t border-slate-200 dark:border-[#3c4043] [.omarvio-oled_&]:border-neutral-800 gap-2 flex-wrap">
          <button
            type="button"
            onClick={handleReset}
            className="min-h-[40px] flex items-center gap-1.5 text-xs text-slate-600 dark:text-[#9aa0a6] hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" /> {tx('Reset permissions', 'পারমিশন রিসেট')}
          </button>
          <button
            type="button"
            onClick={() => {
              saveSiteControlForHost(hostname, config);
              onToast(
                tx(
                  `Site controls saved & applied for ${hostname}`,
                  `${hostname}-এর জন্য সাইট কন্ট্রোলস সংরক্ষণ ও প্রয়োগ হয়েছে`
                )
              );
              onClose();
            }}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold text-xs shadow-md transition-colors cursor-pointer"
          >
            {t('done')}
          </button>
        </div>
      </div>
    </div>
  );
};
