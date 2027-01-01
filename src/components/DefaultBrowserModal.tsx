/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import {
  X,
  ShieldCheck,
  Smartphone,
  ExternalLink,
  CheckCircle2,
  Zap,
  ArrowRight,
  Share2,
  Copy,
  Check,
  Sparkles,
  Link as LinkIcon,
  HelpCircle,
  Cpu,
  EyeOff,
} from 'lucide-react';
import {
  detectPlatform,
  registerProtocolHandler,
  launchAndroidDefaultAppsIntent,
  unwrapAndSanitizeExternalUrl,
  CleanedExternalLinkResult,
} from '../engine/linkInterceptor';
import { useLanguage } from '../engine/i18n';

interface DefaultBrowserModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenCleanUrl?: (url: string) => void;
}

export const DefaultBrowserModal: React.FC<DefaultBrowserModalProps> = ({
  isOpen,
  onClose,
  onOpenCleanUrl,
}) => {
  const { t, tx } = useLanguage();
  const [protocolStatus, setProtocolStatus] = useState<'idle' | 'registered' | 'error'>('idle');
  const [testInput, setTestInput] = useState(
    'https://l.facebook.com/l.php?u=https%3A%2F%2Fbdnews24.com%2Fbangladesh%2Fnews&h=AT1m_&fbclid=IwAR3aXk_938102948293'
  );
  const [testResult, setTestResult] = useState<CleanedExternalLinkResult | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [activeStepTab, setActiveStepTab] = useState<'samsung' | 'xiaomi' | 'pixel' | 'ios' | 'pc'>(() => {
    const platform = detectPlatform();
    if (platform.brand === 'samsung') return 'samsung';
    if (platform.brand === 'xiaomi') return 'xiaomi';
    if (platform.os === 'ios') return 'ios';
    if (platform.os === 'windows' || platform.os === 'mac') return 'pc';
    return 'pixel';
  });

  if (!isOpen) return null;

  const currentPlatform = detectPlatform();

  const handleRegisterProtocol = async () => {
    const res = await registerProtocolHandler();
    if (res.success) {
      setProtocolStatus('registered');
    } else {
      setProtocolStatus('error');
    }
  };

  const handleRunSimulation = (sampleType?: 'facebook' | 'whatsapp') => {
    let raw = testInput;
    if (sampleType === 'facebook') {
      raw = 'https://l.facebook.com/l.php?u=https%3A%2F%2Fprothomalo.com%2Fbangladesh%2Farticle&fbclid=IwAR999_fake_tracker_token';
      setTestInput(raw);
    } else if (sampleType === 'whatsapp') {
      raw = 'https://youtube.com/watch?v=dQw4w9WgXcQ?si=secret_wa_token&utm_source=whatsapp&wa_click_id=98721';
      setTestInput(raw);
    }

    const cleaned = unwrapAndSanitizeExternalUrl(raw);
    setTestResult(cleaned);
  };

  const handleOpenSimulated = () => {
    if (testResult && onOpenCleanUrl) {
      onOpenCleanUrl(testResult.cleanedUrl);
      onClose();
    }
  };

  const handleCopyLink = () => {
    if (testResult) {
      navigator.clipboard.writeText(testResult.cleanedUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/50 dark:bg-black/85 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-2xl max-h-[92vh] flex flex-col bg-white dark:bg-[#0b1329] [.omarvio-oled_&]:bg-black border border-slate-200 dark:border-cyan-500/30 [.omarvio-oled_&]:border-neutral-800 rounded-2xl shadow-2xl dark:shadow-cyan-950/60 overflow-hidden text-slate-900 dark:text-slate-100">
        {/* Header with branding */}
        <div className="flex items-center justify-between gap-2 px-5 py-4 border-b border-slate-200 dark:border-cyan-500/20 [.omarvio-oled_&]:border-neutral-800 bg-slate-50 dark:bg-gradient-to-r dark:from-[#0d1b3e] dark:via-[#09152e] dark:to-[#0d1b3e] [.omarvio-oled_&]:bg-none [.omarvio-oled_&]:bg-neutral-950">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-cyan-500 to-blue-600 flex items-center justify-center shadow-md shadow-cyan-500/25 shrink-0">
              <Zap className="w-5 h-5 text-white" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="font-bold text-base sm:text-lg text-slate-900 dark:text-white">
                  {tx('Default Browser & Link Suggestion Optimizer', 'ডিফল্ট ব্রাউজার ও লিংক সাজেশন অপ্টিমাইজার')}
                </h3>
                <span className="text-[10px] uppercase font-bold bg-cyan-50 dark:bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-500/40 px-2 py-0.5 rounded-lg shrink-0">
                  {tx('Rank #1 Engine', 'র‍্যাংক #১ ইঞ্জিন')}
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                {tx(
                  'OMARVIO prioritizes top placement when clicking links in WhatsApp, Messenger & SMS',
                  'WhatsApp, Messenger ও SMS লিংকে ক্লিক করলেই সবার উপরে OMARVIO সাজেস্ট হবে'
                )}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6 text-sm">
          {/* Device & Status Banner */}
          <div className="p-4 rounded-xl bg-cyan-50/70 dark:bg-gradient-to-br dark:from-cyan-950/40 dark:to-blue-950/30 [.omarvio-oled_&]:bg-none [.omarvio-oled_&]:bg-neutral-950 border border-cyan-200 dark:border-cyan-500/30 [.omarvio-oled_&]:border-neutral-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2 mb-1 flex-wrap">
                <Smartphone className="w-4 h-4 text-cyan-600 dark:text-cyan-400 shrink-0" />
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                  {tx('Detected Device:', 'শনাক্তকৃত ডিভাইস:')}
                </span>
                <span className="text-xs font-bold text-cyan-700 dark:text-cyan-300 bg-cyan-100 dark:bg-cyan-900/50 px-2 py-0.5 rounded">
                  {currentPlatform.name} ({currentPlatform.os.toUpperCase()})
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {tx(
                  'Setting OMARVIO as your default browser opens links from any app instantly without ads or trackers.',
                  'ওমারভিও-কে ডিফল্ট ব্রাউজার সেট করলে যেকোনো অ্যাপ থেকে লিংক ক্লিক করা মাত্রই বিজ্ঞাপন ও ট্র্যাকার ছাড়া তাৎক্ষণিক নিরাপদ ব্রাউজিং শুরু হবে।'
                )}
              </p>
            </div>

            {currentPlatform.os === 'android' && (
              <button
                type="button"
                onClick={launchAndroidDefaultAppsIntent}
                className="shrink-0 flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-gradient-to-r from-cyan-600 to-blue-600 dark:from-cyan-500 dark:to-blue-600 hover:from-cyan-500 hover:to-blue-500 active:scale-95 text-white font-semibold text-xs shadow-lg shadow-cyan-500/25 transition-all cursor-pointer"
              >
                <Zap className="w-4 h-4" />
                <span>{tx('Open Android Settings in 1-Click', '১-ক্লিকে অ্যান্ড্রয়েড সেটিংসে যান')}</span>
              </button>
            )}
          </div>

          {/* 4-Layer System Hook Architecture */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3 flex items-center gap-1.5">
              <Cpu className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
              {tx('System Integration & Ranking Architecture', 'সিস্টেম ইন্টিগ্রেশন ও র্যাঙ্কিং অ্যালগরিদম আর্কিটেকচার')}
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-900/70 [.omarvio-oled_&]:bg-neutral-950 border border-slate-200 dark:border-slate-800 flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <div className="font-semibold text-xs text-slate-900 dark:text-white">
                    {tx('1. WebAPK Native Intent Hook', '১. WebAPK নেটিভ ইন্টেন্ট হুক')}
                  </div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                    {tx(
                      'Browser category and http/https intent filters active on Android OS.',
                      'অ্যান্ড্রয়েড OS-এ ব্রাউজার ক্যাটাগরি ও http/https ইন্টেন্ট ফিল্টার সক্রিয়।'
                    )}
                  </div>
                </div>
              </div>

              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-900/70 [.omarvio-oled_&]:bg-neutral-950 border border-slate-200 dark:border-slate-800 flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <div className="font-semibold text-xs text-slate-900 dark:text-white">
                    {tx('2. Share Target API', '২. শেয়ার টার্গেট API')}
                  </div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                    {tx(
                      'Prioritizes OMARVIO in WhatsApp and Messenger "Share to..." menus.',
                      'WhatsApp ও Messenger-এ "Share to..." অপশনে ওমারভিও সবার আগে দৃশ্যমান হয়।'
                    )}
                  </div>
                </div>
              </div>

              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-900/70 [.omarvio-oled_&]:bg-neutral-950 border border-slate-200 dark:border-slate-800 flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <div className="font-semibold text-xs text-slate-900 dark:text-white">
                    {tx('3. Protocol Handlers (web+omarvio)', '৩. প্রোটোকল হ্যান্ডলার (web+omarvio)')}
                  </div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                    {tx(
                      'Connects with web protocols so external links can invoke OMARVIO directly.',
                      'ওয়েব প্রোটোকলের সাথে সরাসরি সংযুক্ত যা যেকোনো বহিরাগত লিংক ওমারভিওতে কল করতে পারে।'
                    )}
                  </div>
                </div>
              </div>

              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-900/70 [.omarvio-oled_&]:bg-neutral-950 border border-slate-200 dark:border-slate-800 flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <div className="font-semibold text-xs text-slate-900 dark:text-white">
                    {tx('4. Redirect & Tracker Unwrapper', '৪. রিডাইরেক্ট ও ট্র্যাকার আনর‍্যাপার')}
                  </div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                    {tx(
                      'Unwraps Facebook & Google redirect bridges and strips fbclid tokens in 0.05s.',
                      'Facebook & Google রিডাইরেক্ট ব্রিজ ও ট্র্যাকিং কোড (fbclid) ০.০৫ সেকেন্ডে ডিকোড করে।'
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Protocol register action button */}
            <div className="mt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-lg bg-slate-50 dark:bg-slate-950/80 [.omarvio-oled_&]:bg-neutral-950 border border-slate-200 dark:border-cyan-500/20">
              <span className="text-xs text-slate-700 dark:text-slate-300">
                {tx(
                  'Register OMARVIO as a protocol handler in this browser:',
                  'ব্রাউজারে ওমারভিও প্রোটোকল হ্যান্ডলার হিসেবে রেজিস্টার করুন:'
                )}
              </span>
              <button
                type="button"
                onClick={handleRegisterProtocol}
                className="min-h-[40px] px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer shrink-0"
              >
                {protocolStatus === 'registered' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-200" />
                    <span>{tx('Registered!', 'রেজিস্টার্ড হয়েছে!')}</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{tx('Register Protocol', 'প্রোটোকল রেজিস্টার করুন')}</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Device-Specific Step-by-Step Setup Guide */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3 flex items-center gap-1.5">
              <Smartphone className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
              {tx('3-Step Setup Guide for Your Device', 'আপনার ব্র্যান্ড অনুযায়ী ৩-স্টেপ গাইড')}
            </h4>

            {/* Brand tabs */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-2 border-b border-slate-200 dark:border-slate-800 text-xs">
              <button
                type="button"
                onClick={() => setActiveStepTab('samsung')}
                className={`px-3 py-1.5 rounded-lg whitespace-nowrap font-medium transition-colors cursor-pointer ${
                  activeStepTab === 'samsung'
                    ? 'bg-cyan-50 dark:bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 border border-cyan-300 dark:border-cyan-500/40'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Samsung Galaxy
              </button>
              <button
                type="button"
                onClick={() => setActiveStepTab('xiaomi')}
                className={`px-3 py-1.5 rounded-lg whitespace-nowrap font-medium transition-colors cursor-pointer ${
                  activeStepTab === 'xiaomi'
                    ? 'bg-cyan-50 dark:bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 border border-cyan-300 dark:border-cyan-500/40'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Xiaomi / Redmi
              </button>
              <button
                type="button"
                onClick={() => setActiveStepTab('pixel')}
                className={`px-3 py-1.5 rounded-lg whitespace-nowrap font-medium transition-colors cursor-pointer ${
                  activeStepTab === 'pixel'
                    ? 'bg-cyan-50 dark:bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 border border-cyan-300 dark:border-cyan-500/40'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Pixel / Realme / Vivo
              </button>
              <button
                type="button"
                onClick={() => setActiveStepTab('ios')}
                className={`px-3 py-1.5 rounded-lg whitespace-nowrap font-medium transition-colors cursor-pointer ${
                  activeStepTab === 'ios'
                    ? 'bg-cyan-50 dark:bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 border border-cyan-300 dark:border-cyan-500/40'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Apple iOS (iPhone)
              </button>
              <button
                type="button"
                onClick={() => setActiveStepTab('pc')}
                className={`px-3 py-1.5 rounded-lg whitespace-nowrap font-medium transition-colors cursor-pointer ${
                  activeStepTab === 'pc'
                    ? 'bg-cyan-50 dark:bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 border border-cyan-300 dark:border-cyan-500/40'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Windows / Mac PC
              </button>
            </div>

            {/* Steps Content */}
            <div className="mt-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 [.omarvio-oled_&]:bg-neutral-950 border border-slate-200 dark:border-slate-800/80 text-xs text-slate-700 dark:text-slate-300 space-y-2.5">
              {activeStepTab === 'samsung' && (
                <>
                  <div className="flex items-start gap-2">
                    <span className="w-5 h-5 rounded-lg bg-cyan-100 dark:bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 font-bold flex items-center justify-center shrink-0">1</span>
                    <span>{tx('Open Settings on your phone and tap Apps.', 'ফোনের Settings (সেটিংস) এ গিয়ে Apps (অ্যাপস) এ ট্যাপ করুন।')}</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="w-5 h-5 rounded-lg bg-cyan-100 dark:bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 font-bold flex items-center justify-center shrink-0">2</span>
                    <span>{tx('Tap "Choose default apps" at the top.', 'উপরে থাকা Choose default apps (ডিফল্ট অ্যাপস নির্বাচন করুন) অপশনে ট্যাপ করুন।')}</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="w-5 h-5 rounded-lg bg-cyan-100 dark:bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 font-bold flex items-center justify-center shrink-0">3</span>
                    <span>{tx('Tap "Browser app" and select OMARVIO BROWSER so links from WhatsApp and Messenger open cleanly here.', 'Browser app এ ট্যাপ করে তালিকা থেকে OMARVIO BROWSER সিলেক্ট করুন। ব্যাস, হোয়াটসঅ্যাপ বা মেসেঞ্জারের প্রতিটা লিংক সরাসরি ওমারভিও-তে ওপেন হবে!')}</span>
                  </div>
                </>
              )}

              {activeStepTab === 'xiaomi' && (
                <>
                  <div className="flex items-start gap-2">
                    <span className="w-5 h-5 rounded-lg bg-cyan-100 dark:bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 font-bold flex items-center justify-center shrink-0">1</span>
                    <span>{tx('Go to Settings > Apps > Manage apps.', 'Settings > Apps > Manage apps এ যান।')}</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="w-5 h-5 rounded-lg bg-cyan-100 dark:bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 font-bold flex items-center justify-center shrink-0">2</span>
                    <span>{tx('Tap the top-right 3-dot menu (⋮) and choose Default apps.', 'উপরে ডানদিকের তিনটি বিন্দু (⋮) মেনু থেকে Default apps নির্বাচন করুন।')}</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="w-5 h-5 rounded-lg bg-cyan-100 dark:bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 font-bold flex items-center justify-center shrink-0">3</span>
                    <span>{tx('Select OMARVIO BROWSER under Browser.', 'Browser অপশন থেকে OMARVIO BROWSER নির্বাচন করে ডিফল্ট হিসেবে সেট করুন।')}</span>
                  </div>
                </>
              )}

              {activeStepTab === 'pixel' && (
                <>
                  <div className="flex items-start gap-2">
                    <span className="w-5 h-5 rounded-lg bg-cyan-100 dark:bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 font-bold flex items-center justify-center shrink-0">1</span>
                    <span>{tx('Open Settings and enter Apps.', 'Settings এ গিয়ে Apps এ প্রবেশ করুন।')}</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="w-5 h-5 rounded-lg bg-cyan-100 dark:bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 font-bold flex items-center justify-center shrink-0">2</span>
                    <span>{tx('Tap Default apps and select Browser app.', 'Default apps এ ট্যাপ করে Browser app সিলেক্ট করুন।')}</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="w-5 h-5 rounded-lg bg-cyan-100 dark:bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 font-bold flex items-center justify-center shrink-0">3</span>
                    <span>{tx('Choose OMARVIO BROWSER so it stays #1 on every link chooser dialog.', 'তালিকা থেকে OMARVIO BROWSER নির্বাচন করুন। এর ফলে যেকোনো লিংক সাজেশন ডায়লগে ওমারভিও সর্বদা ১ নম্বরে থাকবে।')}</span>
                  </div>
                </>
              )}

              {activeStepTab === 'ios' && (
                <>
                  <div className="flex items-start gap-2">
                    <span className="w-5 h-5 rounded-lg bg-cyan-100 dark:bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 font-bold flex items-center justify-center shrink-0">1</span>
                    <span>{tx('While OMARVIO is open in Safari, tap the Share Sheet icon.', 'Safari-তে ওমারভিও ওপেন থাকা অবস্থায় শেয়ার আইকন (Share Sheet) ট্যাপ করুন।')}</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="w-5 h-5 rounded-lg bg-cyan-100 dark:bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 font-bold flex items-center justify-center shrink-0">2</span>
                    <span>{tx('Tap "Add to Home Screen" to install it.', '"Add to Home Screen" ট্যাপ করে হোম স্ক্রিনে ইনস্টল করুন।')}</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="w-5 h-5 rounded-lg bg-cyan-100 dark:bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 font-bold flex items-center justify-center shrink-0">3</span>
                    <span>{tx('Long-press any link in WhatsApp/apps, tap "Share..." and pick OMARVIO.', 'হোয়াটসঅ্যাপ বা যেকোনো অ্যাপের লিংক লং-প্রেস করে "Share..." দিলে সাজেশনে ওমারভিও সিলেক্ট করুন।')}</span>
                  </div>
                </>
              )}

              {activeStepTab === 'pc' && (
                <>
                  <div className="flex items-start gap-2">
                    <span className="w-5 h-5 rounded-lg bg-cyan-100 dark:bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 font-bold flex items-center justify-center shrink-0">1</span>
                    <span>{tx('Open Windows Settings (Win + I) > Apps > Default apps.', 'Windows Settings (Win + I) > Apps > Default apps এ যান।')}</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="w-5 h-5 rounded-lg bg-cyan-100 dark:bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 font-bold flex items-center justify-center shrink-0">2</span>
                    <span>{tx('Select OMARVIO BROWSER or installed PWA under Web browser.', 'ওয়েব ব্রাউজার সেকশনে OMARVIO BROWSER বা Chrome PWA নির্বাচন করুন।')}</span>
                  </div>
                  <div className="flex items-start gap-2">
                    <span className="w-5 h-5 rounded-lg bg-cyan-100 dark:bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 font-bold flex items-center justify-center shrink-0">3</span>
                    <span>{tx('Web links in Messenger, Telegram, or documents will launch directly in OMARVIO.', 'পিসির যেকোনো মেসেঞ্জার, টেলিগ্রাম বা ডকুমেন্টের ওয়েব লিংকে ক্লিক করলেই ওমারভিওতে চালু হবে।')}</span>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Live Link Interceptor Simulator */}
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950/70 [.omarvio-oled_&]:bg-neutral-950 border border-slate-200 dark:border-cyan-500/30 [.omarvio-oled_&]:border-neutral-800 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <LinkIcon className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                  {tx('Live Link Interceptor Test Simulator', 'লাইভ লিংক ইন্টারসেপ্টর টেস্ট সিমুলেটর')}
                </h4>
              </div>
              <span className="text-[10px] text-cyan-700 dark:text-cyan-300 bg-cyan-50 dark:bg-cyan-950 px-2 py-0.5 rounded border border-cyan-200 dark:border-cyan-800">
                {tx('Live Simulator', 'লাইভ সিমুলেটর')}
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              {tx(
                'Verify how OMARVIO unwraps redirect bridges and strips tracking tokens from WhatsApp or Messenger links:',
                'WhatsApp বা Messenger থেকে আসা যেকোনো ট্র্যাকিং যুক্ত বা রিডাইরেক্ট লিংক কীভাবে ওমারভিও নিখুঁতভাবে পরিষ্কার করে তা সরাসরি যাচাই করুন:'
              )}
            </p>

            {/* Quick sample chips */}
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[11px] text-slate-600 dark:text-slate-400">{tx('Try sample:', 'স্যাম্পল টেস্ট করুন:')}</span>
              <button
                type="button"
                onClick={() => handleRunSimulation('facebook')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-blue-50 dark:bg-blue-950/80 hover:bg-blue-100 dark:hover:bg-blue-900 border border-blue-200 dark:border-blue-700/50 text-[11px] text-blue-700 dark:text-blue-300 transition-colors cursor-pointer"
              >
                <span className="w-2 h-2 rounded-full bg-blue-500 dark:bg-blue-400 shrink-0" />
                <span>{tx('Messenger / Facebook Redirect Link', 'Messenger / Facebook রিডাইরেক্ট লিংক')}</span>
              </button>
              <button
                type="button"
                onClick={() => handleRunSimulation('whatsapp')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-emerald-50 dark:bg-emerald-950/80 hover:bg-emerald-100 dark:hover:bg-emerald-900 border border-emerald-200 dark:border-emerald-700/50 text-[11px] text-emerald-700 dark:text-emerald-300 transition-colors cursor-pointer"
              >
                <span className="w-2 h-2 rounded-full bg-emerald-500 dark:bg-emerald-400 shrink-0" />
                <span>{tx('WhatsApp Tracking Link (si / wa_click)', 'WhatsApp ট্র্যাকিং লিংক (si / wa_click)')}</span>
              </button>
            </div>

            {/* Input & Run */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <input
                type="text"
                value={testInput}
                onChange={(e) => setTestInput(e.target.value)}
                placeholder={tx('Paste https://... link', 'https://... লিংক পেস্ট করুন')}
                className="flex-1 bg-white dark:bg-slate-900 [.omarvio-oled_&]:bg-black border border-slate-300 dark:border-slate-700 focus:border-cyan-500 dark:focus:border-cyan-400 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none min-w-0"
              />
              <button
                type="button"
                onClick={() => handleRunSimulation()}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 active:scale-95 text-white font-semibold text-xs transition-all cursor-pointer shrink-0"
              >
                {tx('Unwrap Test', 'আনর‍্যাপ টেস্ট')}
              </button>
            </div>

            {/* Test result display */}
            {testResult && (
              <div className="mt-3 p-3.5 rounded-xl bg-white dark:bg-[#070d1e] [.omarvio-oled_&]:bg-black border border-cyan-300 dark:border-cyan-500/40 space-y-2 text-xs">
                <div className="flex items-center justify-between text-emerald-700 dark:text-emerald-400 font-semibold flex-wrap gap-1">
                  <span className="flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4" />
                    {tx('Link unwrapped & sanitized cleanly!', 'লিংক সফলভাবে আনর‍্যাপ ও স্যানিটাইজ করা হয়েছে!')}
                  </span>
                  <span className="text-[10px] bg-emerald-50 dark:bg-emerald-900/40 px-2 py-0.5 rounded text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-600/30">
                    {testResult.sourceApp.toUpperCase()} {tx('DETECTED', 'শনাক্ত')}
                  </span>
                </div>

                <div className="space-y-1.5 font-mono text-[11px]">
                  <div>
                    <span className="text-slate-500 dark:text-slate-400 block text-[10px]">
                      {tx('Original Incoming Link (with trackers & spy tokens):', 'মূল ইনকামিং লিংক (ট্র্যাকার ও স্পাই টোকেন সহ):')}
                    </span>
                    <span className="text-red-600 dark:text-red-400 break-all line-through opacity-75">{testResult.originalUrl}</span>
                  </div>
                  <div>
                    <span className="text-cyan-700 dark:text-cyan-400 block text-[10px]">
                      {tx('OMARVIO Clean Destination Link:', 'ওমারভিও ক্লিন ডেসটিনেশন লিংক:')}
                    </span>
                    <span className="text-emerald-800 dark:text-emerald-300 font-bold break-all bg-emerald-50 dark:bg-emerald-950/40 p-1.5 rounded block border border-emerald-200 dark:border-emerald-800/40">
                      {testResult.cleanedUrl}
                    </span>
                  </div>
                </div>

                {testResult.trackersRemoved.length > 0 && (
                  <div className="text-[11px] text-slate-700 dark:text-slate-300 flex items-center gap-1.5 flex-wrap">
                    <EyeOff className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                    <span>{tx('Removed tracker tokens:', 'মুছে ফেলা ট্র্যাকার টোকেনসমূহ:')}</span>
                    <div className="flex gap-1 flex-wrap">
                      {testResult.trackersRemoved.map((trk) => (
                        <span key={trk} className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 font-mono text-[10px]">
                          {trk}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="pt-2 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleOpenSimulated}
                    className="flex-1 min-h-[40px] flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs shadow-md shadow-emerald-900/20 transition-all cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>{tx('Open Clean Link in OMARVIO Tab', 'এই পরিষ্কার লিংকে ওমারভিও ট্যাবে যান')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className="min-h-[40px] px-3 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs flex items-center gap-1 transition-colors cursor-pointer"
                  >
                    {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedLink ? tx('Copied', 'কপি হয়েছে') : tx('Copy', 'কপি')}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-slate-200 dark:border-cyan-500/20 [.omarvio-oled_&]:border-neutral-800 bg-slate-50 dark:bg-slate-950 [.omarvio-oled_&]:bg-black flex items-center justify-between gap-2 flex-wrap">
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            OMARVIO GLOBAL LTD. &bull; Privacy-First Link Suggestion Engine
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[38px] px-4 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-900 dark:text-white text-xs font-medium transition-colors cursor-pointer"
          >
            {t('close')}
          </button>
        </div>
      </div>
    </div>
  );
};
