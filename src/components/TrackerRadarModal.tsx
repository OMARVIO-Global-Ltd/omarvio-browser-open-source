/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * OMARVIO BROWSER — Live Privacy Score & Tracker Radar Modal
 * Shows deterministic A+..F grade, real blocked request log grouped by company,
 * real data saved, per-host Strict/Allow override, and 1-tap Site Sandbox launch.
 */

import React, { useState, useEffect } from 'react';
import {
  X,
  ShieldCheck,
  ShieldAlert,
  Lock,
  Unlock,
  Box,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import {
  getTabTrackerReport,
  mergeNativeTabTrackerReport,
  getHostTrackerOverride,
  setHostTrackerOverride,
  clearTabTrackerRecords,
  clearAllTabTrackerRecords,
  type TabTrackerReport,
} from '../engine/trackerRadar';
import { resetAdblockStats } from '../engine/adblocker';
import { OmarvioPlatformBridge } from '../engine/platformBridge';
import { useLanguage } from '../engine/i18n';
import { TrackerThreatMap } from './TrackerThreatMap';
import { lookupTrackerReputation } from '../engine/trackerReputation';
import {
  V247_SHIELD_CATALOG,
  getV247ShieldSettings,
  setV247ShieldSettings,
  type V247ShieldSettings,
} from '../engine/advancedShields';
import { PersonaSwitcherBar } from './PersonaSwitcherBar';
import { getV247LocaleLabels, getLocalizedV247ShieldTitle } from '../engine/v247ShieldsI18n';
import { isCompatibilityModeEnabled, setCompatibilityMode } from '../engine/siteControls';

interface TrackerRadarModalProps {
  isOpen: boolean;
  onClose: () => void;
  tabId: string;
  currentUrl: string;
  thirdPartyCookiesBlocked: boolean;
  onOpenInSandbox: (url: string) => void;
}

export const TrackerRadarModal: React.FC<TrackerRadarModalProps> = ({
  isOpen,
  onClose,
  tabId,
  currentUrl,
  thirdPartyCookiesBlocked,
  onOpenInSandbox,
}) => {
  const { tx, lang } = useLanguage();
  const v247Labels = getV247LocaleLabels(lang);
  const [report, setReport] = useState<TabTrackerReport>(() =>
    getTabTrackerReport(tabId, currentUrl, thirdPartyCookiesBlocked)
  );
  const [refreshTick, setRefreshTick] = useState(0);
  const [v247Shields, setV247Shields] = useState<V247ShieldSettings>(() => getV247ShieldSettings());
  const [compatMode, setCompatMode] = useState<boolean>(() => isCompatibilityModeEnabled(currentUrl));
  const isWebSandbox = OmarvioPlatformBridge.getPlatform() === 'web';

  useEffect(() => {
    setCompatMode(isCompatibilityModeEnabled(currentUrl));
  }, [currentUrl, refreshTick, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    const syncReport = async () => {
      const nativeReport = await OmarvioPlatformBridge.getTabTrackerReport(tabId);
      if (nativeReport) {
        mergeNativeTabTrackerReport(tabId, nativeReport);
      }
      if (active) {
        setReport(getTabTrackerReport(tabId, currentUrl, thirdPartyCookiesBlocked));
      }
    };
    void syncReport();
    return () => {
      active = false;
    };
  }, [isOpen, tabId, currentUrl, thirdPartyCookiesBlocked, refreshTick]);

  if (!isOpen) return null;

  const kbSaved = (report.totalBytesSaved / 1024).toFixed(1);
  const gradeTone =
    report.grade === 'A+' || report.grade === 'A'
      ? 'from-emerald-500 to-teal-600 text-white'
      : report.grade === 'B'
      ? 'from-cyan-500 to-blue-600 text-white'
      : report.grade === 'C'
      ? 'from-amber-500 to-orange-600 text-white'
      : 'from-rose-600 to-red-700 text-white';

  const handleToggleHostOverride = (host: string) => {
    const cur = getHostTrackerOverride(host);
    const next = cur === 'allow' ? 'strict' : 'allow';
    setHostTrackerOverride(host, next);
    setRefreshTick((t) => t + 1);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 dark:bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 animate-fadeIn"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white dark:bg-[#111728] [.omarvio-oled_&]:bg-black border border-slate-200 dark:border-slate-700/80 [.omarvio-oled_&]:border-neutral-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh] animate-scaleUp text-slate-900 dark:text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 bg-slate-50 dark:bg-slate-900 [.omarvio-oled_&]:bg-neutral-950 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                {tx('Tracker Radar & Privacy Score', 'ট্র্যাকার রাডার ও প্রাইভেসি স্কোর')}
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[230px]">
                {report.pageHost}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => {
                clearTabTrackerRecords(tabId);
                clearAllTabTrackerRecords();
                resetAdblockStats();
                OmarvioPlatformBridge.resetTrackerStats();
                setRefreshTick((t) => t + 1);
              }}
              className="min-h-[38px] px-2.5 flex items-center gap-1 rounded-xl text-[11px] font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 cursor-pointer"
              title={tx('Reset All Tracker Counts & Logs to 0', 'সব ট্র্যাকার কাউন্ট ও লগ ০-তে রিসেট করুন')}
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{tx('Reset', 'রিসেট')}</span>
            </button>
            <button
              type="button"
              onClick={() => setRefreshTick((t) => t + 1)}
              className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
              title={tx('Refresh Live Report', 'লাইভ রিপোর্ট রিফ্রেশ করুন')}
            >
              <RefreshCw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-4 space-y-4 overflow-y-auto scrollbar-none">
          {/* Live Grade Card */}
          <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-900/90 [.omarvio-oled_&]:bg-neutral-950 border border-slate-200 dark:border-slate-800 flex items-center gap-4">
            <div
              className={`w-16 h-16 rounded-2xl bg-gradient-to-br ${gradeTone} flex flex-col items-center justify-center shadow-lg shrink-0`}
            >
              <span className="text-2xl font-black leading-none">{report.grade}</span>
              <span className="text-[10px] opacity-85 font-mono">{report.score}/100</span>
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-white">
                {report.isHttps ? (
                  <Lock className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                ) : (
                  <ShieldAlert className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                )}
                <span>
                  {report.isHttps
                    ? tx('Encrypted HTTPS Connection', 'এনক্রিপ্টেড HTTPS সংযোগ')
                    : tx('Unencrypted HTTP Warning', 'অনিরাপদ HTTP সতর্কতা')}
                </span>
              </div>
              <p className="text-[11px] text-slate-600 dark:text-slate-300">
                {tx(
                  `${report.blockedCount} real tracker/ad calls stopped · ${kbSaved} KB saved`,
                  `${report.blockedCount}টি বাস্তব ট্র্যাকার/বিজ্ঞাপন ব্লক · ${kbSaved} KB সাশ্রয়`
                )}
              </p>
              <p className="text-[10px] text-slate-500 dark:text-slate-400">
                {report.thirdPartyCookieBlocked
                  ? tx('3rd-Party Cookies: Blocked', 'থার্ড-পার্টি কুকি: ব্লকড')
                  : tx('3rd-Party Cookies: Allowed', 'থার্ড-পার্টি কুকি: অনুমোদিত')}
              </p>
            </div>
          </div>

          {/* 1-Tap Compatibility Mode (Relax shields for Google/Microsoft/Maps/problematic sites) */}
          {currentUrl && !currentUrl.startsWith('search:') && currentUrl !== 'about:blank' && (
            <button
              type="button"
              onClick={() => {
                const next = !compatMode;
                setCompatMode(next);
                const updatedMap = setCompatibilityMode(currentUrl, next);
                OmarvioPlatformBridge.setSiteControls(JSON.stringify(updatedMap));
                setRefreshTick((t) => t + 1);
              }}
              className={`w-full min-h-[44px] py-2.5 px-4 rounded-xl border text-xs font-bold flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                compatMode
                  ? 'bg-emerald-50 dark:bg-emerald-500/20 border-emerald-400/60 text-emerald-900 dark:text-emerald-200'
                  : 'bg-slate-50 dark:bg-slate-900/80 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <span className="truncate">
                {compatMode
                  ? tx('Compatibility Mode: ON (Shields Relaxed)', 'কম্প্যাটিবিলিটি মোড: চালু (সাইট শিল্ড হালকা)')
                  : tx('Site Broken? Enable Compatibility Mode', 'সাইট সমস্যা করছে? কম্প্যাটিবিলিটি মোড চালু করুন')}
              </span>
              <span className="text-[10px] font-extrabold uppercase px-2 py-0.5 rounded bg-black/10 dark:bg-white/10 shrink-0">
                {compatMode ? tx('ON', 'চালু') : tx('OFF', 'বন্ধ')}
              </span>
            </button>
          )}

          {/* Launch current site inside Isolated Sandbox */}
          {currentUrl && !currentUrl.startsWith('search:') && currentUrl !== 'about:blank' && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenInSandbox(currentUrl);
              }}
              className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-violet-50 dark:bg-violet-600/20 hover:bg-violet-100 dark:hover:bg-violet-600/30 border border-violet-200 dark:border-violet-500/40 text-violet-800 dark:text-violet-200 text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Box className="w-4 h-4 text-violet-600 dark:text-violet-300 shrink-0" />
              <span>{tx('Open Site in Strict Sandbox (Zero Persistent State)', 'সাইট স্যান্ডবক্সে খুলুন (কোনো ডেটা সেভ হবে না)')}</span>
            </button>
          )}

          {isWebSandbox && (
            <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/35 text-[11px] text-amber-900 dark:text-amber-200 leading-relaxed">
              <strong>{tx('Web/PWA Sandbox Notice:', 'Web/PWA স্যান্ডবক্স বিজ্ঞপ্তি:')}</strong>{' '}
              {tx(
                'Due to browser sandbox limitations, the Web/PWA version cannot perform network-level ad/tracker blocking, fingerprinting protection, redirect blocking, script blocking, 3P storage isolation, or live tracking detection. These shields are fully functional only on Android, Windows, and Linux versions.',
                'ব্রাউজার স্যান্ডবক্স সীমাবদ্ধতার কারণে Web/PWA ভার্সনে নেটওয়ার্ক অ্যাড/ট্র্যাকার ব্লকিং, ফিঙ্গারপ্রিন্টিং সুরক্ষা, রিডাইরেক্ট ব্লকিং, স্ক্রিপ্ট ব্লকিং ও লাইভ ট্র্যাকিং ডিটেকশন কাজ করে না—এগুলো কেবল Android, Windows এবং Linux ভার্সনেই কার্যকর।'
              )}
            </div>
          )}

          {/* Offline Global Threat Origin Map & Company Reputation */}
          {report.byCompany.length > 0 && (
            <TrackerThreatMap
              entries={report.byCompany.map((c) => {
                const sample = report.records.find((r) => r.company === c.company);
                return { host: sample?.host || c.company, company: c.company, count: c.count };
              })}
            />
          )}

          {/* Corporate Attribution List */}
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
              {tx('Blocked Trackers by Company (This Tab)', 'কোম্পানি অনুযায়ী ব্লককৃত ট্র্যাকার')}
            </p>
            {report.byCompany.length === 0 ? (
              <div className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-900/60 [.omarvio-oled_&]:bg-neutral-950 border border-slate-200 dark:border-slate-800 text-center text-xs text-slate-600 dark:text-slate-400">
                {tx(
                  'No external trackers recorded on this tab yet. Real requests blocked on sites appear here live.',
                  'এই ট্যাবে এখনো কোনো বহিরাগত ট্র্যাকার শনাক্ত হয়নি। কোনো ওয়েবসাইটে ট্র্যাকার ধরা পড়লে এখানে সরাসরি দেখতে পাবেন।'
                )}
              </div>
            ) : (
              <div className="space-y-2">
                {report.byCompany.map((comp) => {
                  const sampleRecord = report.records.find((r) => r.company === comp.company);
                  const host = sampleRecord?.host || comp.company;
                  const rep = lookupTrackerReputation(host);
                  const override = getHostTrackerOverride(host);
                  return (
                    <div
                      key={comp.company}
                      className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/80 [.omarvio-oled_&]:bg-neutral-950 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">{comp.company}</span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-cyan-50 dark:bg-slate-800 text-cyan-700 dark:text-cyan-300 font-semibold border border-cyan-200 dark:border-transparent">
                            {comp.category}
                          </span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-200/70 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-mono">
                            {rep.countryCode} · Risk {rep.riskScore}
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          {rep.parent} · {host} · {comp.count}x · {(comp.bytesSaved / 1024).toFixed(1)} KB
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleToggleHostOverride(host)}
                        className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[10px] font-bold flex items-center gap-1 shrink-0 cursor-pointer ${
                          override === 'allow'
                            ? 'bg-amber-50 dark:bg-amber-600/20 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-500/40'
                            : 'bg-emerald-50 dark:bg-emerald-600/20 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-500/40'
                        }`}
                      >
                        {override === 'allow' ? <Unlock className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                        <span>{override === 'allow' ? tx('Allowed', 'অনুমোদিত') : tx('Strict', 'কঠোর ব্লক')}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* v2.0.48 Multi-Persona / Ephemeral Container Switcher (L29) */}
          <PersonaSwitcherBar lang={lang} />

          {/* v2.0.48 Advanced Privacy Shields (Layers 29–38) in 20 languages with Protects & When-to-turn-OFF */}
          <div className="space-y-2 pt-1">
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              {v247Labels.sectionTitle}
            </p>
            <div className="space-y-1.5">
              {V247_SHIELD_CATALOG.map((meta) => {
                const enabled = v247Shields[meta.id];
                const localizedTitle = getLocalizedV247ShieldTitle(meta.id, lang, meta.titleEn, meta.titleBn);
                return (
                  <div
                    key={meta.id}
                    className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/75 border border-slate-200 dark:border-slate-800 flex items-start justify-between gap-2.5"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 border border-cyan-500/25">
                          {meta.layer}
                        </span>
                        <span className="text-[11px] font-bold text-slate-900 dark:text-slate-100 leading-tight">
                          {localizedTitle}
                        </span>
                      </div>
                      <p className="text-[10px] text-emerald-700 dark:text-emerald-400 leading-snug">
                        {v247Labels.protects}: {tx(meta.whyOnEn, meta.whyOnBn)}
                      </p>
                      <p className="text-[10px] text-amber-700 dark:text-amber-300/90 leading-snug">
                        {v247Labels.whenOff}: {tx(meta.whenOffEn, meta.whenOffBn)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const next = setV247ShieldSettings({ [meta.id]: !enabled });
                        setV247Shields(next);
                      }}
                      className={`min-w-[46px] min-h-[30px] px-2 rounded-lg text-[10px] font-bold shrink-0 cursor-pointer border ${
                        enabled
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/40'
                          : 'bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-300 dark:border-slate-700'
                      }`}
                    >
                      {enabled ? v247Labels.on : v247Labels.off}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
