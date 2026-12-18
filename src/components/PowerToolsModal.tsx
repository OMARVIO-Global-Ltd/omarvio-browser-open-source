/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * OMARVIO BROWSER — Zero-Cost Power Tools Lab Modal
 * Houses inside the 9-Dot Suite Launcher:
 * 1. Focus Mode, Chameleon Anti-Fingerprint & Night Eye-Shield & Auto-Scroll
 * 2. Page-Diff Watcher (line-by-line real diff)
 * 3. Listen-Later Offline Audio Queue (TTS)
 * 4. Bookmark Doctor + Chrome/Edge/Brave bookmarks.html Importer
 * 5. Smart Form Image Compressor (300x300 / <100KB) + Image-to-PDF
 * 6. Ghost Form-Fill Disposable Identity Generator
 */

import React, { useState } from 'react';
import {
  X,
  EyeOff,
  GitCompare,
  Headphones,
  BookmarkCheck,
  Image as ImageIcon,
  UserCheck,
  Play,
  Square,
  Upload,
  Copy,
  FileDown,
  ScrollText,
} from 'lucide-react';
import { ModernTrashIcon } from './icons/ModernIcons';
import {
  getFocusConfig,
  setFocusConfig,
  isChameleonEnabled,
  setChameleonEnabled,
  getNightShieldConfig,
  setNightShieldConfig,
  getAutoScrollSpeed,
  setAutoScrollSpeed,
  type FocusModeConfig,
} from '../engine/contentScripts';
import {
  getSavedDiffBaselines,
  saveDiffBaseline,
  computeLineDiff,
  getListenQueue,
  addToListenQueue,
  removeFromListenQueue,
  compressImageOnDevice,
  generateGhostFormProfile,
  getGhostRelayPreset,
  setGhostRelayPreset,
  getCustomGhostRelayDomain,
  setCustomGhostRelayDomain,
  type GhostRelayPresetId,
  type DiffLineResult,
} from '../engine/microTools';
import {
  importNetscapeBookmarksHtml,
  diagnoseBookmarks,
  healBookmarks,
} from '../engine/bookmarks';
import { generateJpegPdfBlob, triggerLocalPdfSave } from '../engine/pdfGenerator';
import { OmarvioPlatformBridge } from '../engine/platformBridge';
import { useLanguage } from '../engine/i18n';

export type PowerToolsTab = 'focus' | 'diff' | 'audio' | 'bookmarks' | 'image' | 'ghost';

interface PowerToolsModalProps {
  isOpen: boolean;
  initialTab?: PowerToolsTab;
  currentUrl: string;
  currentTitle: string;
  onClose: () => void;
  onToast: (msg: string) => void;
  onNightShieldChange?: (enabled: boolean, warmth: number) => void;
}

export const PowerToolsModal: React.FC<PowerToolsModalProps> = ({
  isOpen,
  initialTab = 'focus',
  currentUrl,
  currentTitle,
  onClose,
  onToast,
  onNightShieldChange,
}) => {
  const { lang, tx } = useLanguage();
  const [activeTab, setActiveTab] = useState<PowerToolsTab>(initialTab);

  // Focus & Shields State
  const [focusCfg, setFocusCfg] = useState<FocusModeConfig>(getFocusConfig);
  const [chameleonOn, setChameleonOn] = useState<boolean>(isChameleonEnabled);
  const [nightCfg, setNightCfg] = useState(getNightShieldConfig);
  const [autoScrollSpeed, setAutoScrollSpeedState] = useState<number>(getAutoScrollSpeed);

  // Page-Diff Watcher State
  const [diffTextInput, setDiffTextInput] = useState('');
  const [diffLines, setDiffLines] = useState<DiffLineResult[] | null>(null);
  const [baselines, setBaselines] = useState(getSavedDiffBaselines);
  const [isCapturingDiff, setIsCapturingDiff] = useState(false);

  // Listen-Later Queue
  const [audioQueue, setAudioQueue] = useState(getListenQueue);
  const [quickSpeechTitle, setQuickSpeechTitle] = useState(currentTitle || '');
  const [quickSpeechText, setQuickSpeechText] = useState('');
  const [playingId, setPlayingId] = useState<string | null>(null);

  // Bookmark Doctor
  const [bmReport, setBmReport] = useState(diagnoseBookmarks);

  // Image Compressor & PDF Converter
  const [compressedImg, setCompressedImg] = useState<{
    dataUrl: string;
    sizeKb: number;
    width: number;
    height: number;
  } | null>(null);

  // Ghost Fill
  const [relayPreset, setRelayPresetState] = useState<GhostRelayPresetId>(getGhostRelayPreset);
  const [customRelayInput, setCustomRelayInput] = useState<string>(getCustomGhostRelayDomain);
  const [isFillingGhost, setIsFillingGhost] = useState(false);
  const [ghostProfile, setGhostProfile] = useState(() =>
    generateGhostFormProfile(lang === 'bn' ? 'bn' : 'en', getGhostRelayPreset(), getCustomGhostRelayDomain())
  );

  const captureActivePageForDiff = React.useCallback(async (autoCompare = false) => {
    setIsCapturingDiff(true);
    try {
      const txt = await OmarvioPlatformBridge.getActivePageText();
      if (txt && txt.trim()) {
        setDiffTextInput(txt.trim());
        if (autoCompare) {
          const key = currentUrl || 'local-page';
          const existing = getSavedDiffBaselines()[key];
          if (existing) {
            setDiffLines(computeLineDiff(existing.lines, txt.trim()));
          }
        }
      }
    } finally {
      setIsCapturingDiff(false);
    }
  }, [currentUrl]);

  React.useEffect(() => {
    if (isOpen && initialTab) setActiveTab(initialTab);
  }, [isOpen, initialTab]);

  React.useEffect(() => {
    if (isOpen && activeTab === 'diff' && currentUrl && !diffTextInput.trim()) {
      void captureActivePageForDiff(true);
    }
  }, [isOpen, activeTab, currentUrl, diffTextInput, captureActivePageForDiff]);

  if (!isOpen) return null;

  const updateFocus = (patch: Partial<FocusModeConfig>) => {
    const next = setFocusConfig({ ...focusCfg, ...patch });
    setFocusCfg(next);
    OmarvioPlatformBridge.setFocusConfig(next);
  };

  const toggleChameleon = () => {
    const next = setChameleonEnabled(!chameleonOn);
    setChameleonOn(next);
    OmarvioPlatformBridge.setChameleonEnabled(next);
  };

  const updateNight = (enabled: boolean, warmth: number) => {
    const next = setNightShieldConfig(enabled, warmth);
    setNightCfg(next);
    OmarvioPlatformBridge.setNightFilter(next.enabled, next.warmth);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('omarvio-powertools-updated'));
    }
    onNightShieldChange?.(next.enabled, next.warmth);
  };

  const handleApplyAutoScroll = (speed: number) => {
    const saved = setAutoScrollSpeed(speed);
    setAutoScrollSpeedState(saved);
    OmarvioPlatformBridge.setAutoScrollSpeed(saved);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('omarvio-powertools-updated', { detail: { autoScrollSpeed: saved } }));
    }
    try {
      if (typeof window === 'undefined') return;
      const win = window as unknown as { __omarvioAutoScrollTimer?: number | null };
      if (win.__omarvioAutoScrollTimer) {
        window.clearInterval(win.__omarvioAutoScrollTimer);
        win.__omarvioAutoScrollTimer = null;
      }
      if (saved > 0) {
        const step = Math.max(1, Math.round(saved / 30));
        win.__omarvioAutoScrollTimer = window.setInterval(() => {
          if (!document.hidden) window.scrollBy(0, step);
        }, 33);
      }
    } catch {}
    onToast(saved > 0 ? tx(`Auto-Scroll active (${saved}px/s)`, `অটো-স্ক্রল চালু (${saved}px/s)`) : tx('Auto-Scroll paused', 'অটো-স্ক্রল বন্ধ'));
  };

  const handleSaveBaseline = () => {
    const key = currentUrl || 'local-page';
    saveDiffBaseline(key, currentTitle || key, diffTextInput);
    setBaselines(getSavedDiffBaselines());
    setDiffLines(null);
    onToast(tx('Baseline snapshot saved!', 'মূল স্ন্যাপশট সেভ হয়েছে!'));
  };

  const handleCompareDiff = () => {
    const key = currentUrl || 'local-page';
    const base = baselines[key];
    if (!base) {
      onToast(tx('Save a baseline snapshot first.', 'প্রথমে একটি মূল স্ন্যাপশট সেভ করুন।'));
      return;
    }
    setDiffLines(computeLineDiff(base.lines, diffTextInput));
  };

  const handlePlayQueueItem = (id: string, text: string) => {
    if (!('speechSynthesis' in window)) {
      onToast(tx('Text-to-speech unavailable.', 'স্পিচ ইঞ্জিন পাওয়া যায়নি।'));
      return;
    }
    if (playingId === id) {
      window.speechSynthesis.cancel();
      setPlayingId(null);
      return;
    }
    window.speechSynthesis.cancel();
    const utt = new SpeechSynthesisUtterance(text.slice(0, 6000));
    utt.onend = () => setPlayingId(null);
    utt.onerror = () => setPlayingId(null);
    setPlayingId(id);
    window.speechSynthesis.speak(utt);
  };

  const handleBookmarksFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const html = await file.text();
    const res = importNetscapeBookmarksHtml(html);
    setBmReport(diagnoseBookmarks());
    onToast(
      tx(
        `Imported ${res.importedCount} bookmarks (${res.skippedCount} skipped)`,
        `${res.importedCount}টি বুকমার্ক ইমপোর্ট হয়েছে (${res.skippedCount}টি স্কিপড)`
      )
    );
  };

  const handleImageSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const out = await compressImageOnDevice(file, {
        targetWidth: 300,
        targetHeight: 300,
        maxSizeKb: 100,
      });
      setCompressedImg(out);
      onToast(tx(`Compressed to ${out.sizeKb} KB (${out.width}x${out.height})`, `সংকুচিত: ${out.sizeKb} KB`));
    } catch {
      onToast(tx('Image compression failed.', 'ছবি প্রসেস করা যায়নি।'));
    }
  };

  const handleImageToPdf = () => {
    if (!compressedImg) return;
    const pdfBlob = generateJpegPdfBlob([compressedImg.dataUrl], compressedImg.width, compressedImg.height);
    const saved = triggerLocalPdfSave(pdfBlob, `Omarvio_Scan_${Date.now()}`);
    onToast(tx(`PDF Saved: ${saved.title}`, `PDF সেভ হয়েছে: ${saved.title}`));
  };

  const tabs: Array<{ id: PowerToolsTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'focus', label: tx('Shields', 'শিল্ড'), icon: EyeOff },
    { id: 'diff', label: tx('Page Diff', 'ডিফ ওয়াচার'), icon: GitCompare },
    { id: 'audio', label: tx('Audio Q', 'অডিও কিউ'), icon: Headphones },
    { id: 'bookmarks', label: tx('Doctor', 'ডক্টর'), icon: BookmarkCheck },
    { id: 'image', label: tx('300px Img', 'ইমেজ/PDF'), icon: ImageIcon },
    { id: 'ghost', label: tx('Ghost Fill', 'ঘোস্ট ফিল'), icon: UserCheck },
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 dark:bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 animate-fadeIn"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-white dark:bg-[#111728] [.omarvio-oled_&]:bg-black border border-slate-200 dark:border-slate-700/80 [.omarvio-oled_&]:border-neutral-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[88vh] animate-scaleUp text-slate-900 dark:text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-4 py-3.5 bg-slate-50 dark:bg-slate-900 [.omarvio-oled_&]:bg-neutral-950 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white truncate">
            {tx('OMARVIO Zero-Cost Power Lab', 'ওমারভিও জিরো-কস্ট পাওয়ার ল্যাব')}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Sub-Tabs */}
        <div className="px-3 py-2 bg-slate-100/70 dark:bg-slate-900/70 [.omarvio-oled_&]:bg-neutral-950 border-b border-slate-200 dark:border-slate-800 flex items-center gap-1 overflow-x-auto scrollbar-none">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-cyan-600 text-white shadow-sm'
                    : 'bg-white dark:bg-slate-800/80 border border-slate-200 dark:border-transparent text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div className="p-4 overflow-y-auto space-y-4 scrollbar-none text-xs text-slate-700 dark:text-slate-200">
          {activeTab === 'focus' && (
            <div className="space-y-3">
              <p className="text-slate-600 dark:text-slate-400">
                {tx(
                  'Distraction-Free Focus filters, Anti-Fingerprint Chameleon noise & Night Eye-Shield.',
                  'ডিস্ট্র্যাকশন-মুক্ত ফোকাস মোড, অ্যান্টি-ফিঙ্গারপ্রিন্ট ও নাইট আই-শিল্ড।'
                )}
              </p>
              {[
                { key: 'hideShorts', label: tx('Hide YouTube Shorts Shelves', 'YouTube Shorts লুকিয়ে রাখুন') },
                { key: 'hideReels', label: tx('Hide Facebook / IG Reels', 'Facebook / IG Reels লুকিয়ে রাখুন') },
                { key: 'hideCookieBanners', label: tx('Auto-Hide Cookie Popups', 'কুকি পপআপ লুকিয়ে রাখুন') },
                { key: 'hideLoginWalls', label: tx('Hide Aggressive Login Walls', 'অপ্রয়োজনীয় লগইন পপআপ বন্ধ করুন') },
              ].map((item) => (
                <label
                  key={item.key}
                  className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 [.omarvio-oled_&]:bg-neutral-950 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 cursor-pointer"
                >
                  <span className="font-semibold text-slate-800 dark:text-slate-100">{item.label}</span>
                  <input
                    type="checkbox"
                    checked={(focusCfg as any)[item.key]}
                    onChange={(e) => updateFocus({ [item.key]: e.target.checked })}
                    className="w-4 h-4 accent-cyan-600 dark:accent-cyan-500 shrink-0"
                  />
                </label>
              ))}

              <label className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 [.omarvio-oled_&]:bg-neutral-950 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 cursor-pointer">
                <div className="min-w-0">
                  <div className="font-semibold text-cyan-700 dark:text-cyan-300">
                    {tx('Chameleon Anti-Fingerprint Randomizer', 'ক্যামেলিয়ন ফিঙ্গারপ্রিন্ট সুরক্ষা')}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {tx('Adds per-session micro-noise to Canvas, WebGL & AudioContext.', 'প্রতি সেশনে Canvas ও Audio ফিঙ্গারপ্রিন্ট ছদ্মবেশী রাখে।')}
                  </div>
                </div>
                <input type="checkbox" checked={chameleonOn} onChange={toggleChameleon} className="w-4 h-4 accent-cyan-600 dark:accent-cyan-500 shrink-0" />
              </label>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 [.omarvio-oled_&]:bg-neutral-950 border border-slate-200 dark:border-slate-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-amber-700 dark:text-amber-300">
                    {tx('Warm Amber Night Eye-Shield', 'নাইট আই-শিল্ড ওয়ার্ম ফিল্টার')}
                  </span>
                  <input
                    type="checkbox"
                    checked={nightCfg.enabled}
                    onChange={(e) => updateNight(e.target.checked, nightCfg.warmth)}
                    className="w-4 h-4 accent-amber-600 dark:accent-amber-500"
                  />
                </div>
                <input
                  type="range"
                  min={15}
                  max={75}
                  value={nightCfg.warmth}
                  onChange={(e) => updateNight(true, Number(e.target.value))}
                  className="w-full accent-amber-500 dark:accent-amber-400"
                />
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 [.omarvio-oled_&]:bg-neutral-950 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2">
                  <ScrollText className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
                  <span className="font-semibold text-slate-800 dark:text-slate-100">{tx('Hands-Free Auto-Scroll', 'অটো-স্ক্রল গতি')}</span>
                </div>
                <div className="flex gap-1">
                  {[0, 30, 60, 120].map((sp) => (
                    <button
                      key={sp}
                      type="button"
                      onClick={() => handleApplyAutoScroll(sp)}
                      className={`min-h-[34px] px-2.5 py-1 rounded-lg font-bold cursor-pointer ${
                        autoScrollSpeed === sp
                          ? 'bg-cyan-600 text-white'
                          : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {sp === 0 ? 'Off' : `${sp}px`}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'diff' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <p className="text-slate-600 dark:text-slate-400 flex-1 min-w-0">
                  {tx(
                    'Capture active webpage text or paste content, save a baseline snapshot, and inspect exact line changes.',
                    'চলমান পেজের লেখা স্বয়ংক্রিয়ভাবে নিন বা পেস্ট করে বেসলাইন সেভ ও পরিবর্তন যাচাই করুন।'
                  )}
                </p>
                {currentUrl && (
                  <button
                    type="button"
                    disabled={isCapturingDiff}
                    onClick={() => void captureActivePageForDiff(true)}
                    className="min-h-[34px] px-3 py-1 rounded-xl bg-cyan-600 hover:bg-cyan-500 disabled:opacity-60 text-white font-bold cursor-pointer shrink-0"
                  >
                    {isCapturingDiff
                      ? tx('Capturing...', 'সংগ্রহ হচ্ছে...')
                      : tx('Capture Active Page', 'পেজ ক্যাপচার')}
                  </button>
                )}
              </div>
              <textarea
                value={diffTextInput}
                onChange={(e) => setDiffTextInput(e.target.value)}
                rows={6}
                placeholder={tx('Paste notice, pricing table, or capture current page above...', 'এখানে নোটিশ বা প্রাইস তালিকা পেস্ট করুন অথবা উপর থেকে পেজ ক্যাপচার করুন...')}
                className="w-full p-3 rounded-xl bg-slate-50 dark:bg-slate-950 [.omarvio-oled_&]:bg-black border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none focus:border-cyan-500 dark:focus:border-cyan-400"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleSaveBaseline}
                  className="flex-1 min-h-[40px] py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold cursor-pointer"
                >
                  {tx('Save Baseline', 'বেসলাইন সেভ')}
                </button>
                <button
                  type="button"
                  onClick={handleCompareDiff}
                  className="flex-1 min-h-[40px] py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer"
                >
                  {tx('Compare Changes', 'পরিবর্তন খুঁজুন')}
                </button>
              </div>
              {diffLines && (
                <div className="max-h-48 overflow-y-auto rounded-xl bg-slate-50 dark:bg-slate-950 [.omarvio-oled_&]:bg-black border border-slate-200 dark:border-slate-800 p-2 space-y-1 font-mono text-[11px]">
                  {diffLines.map((ln, idx) => (
                    <div
                      key={idx}
                      className={`px-2 py-0.5 rounded ${
                        ln.type === 'added'
                          ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300'
                          : ln.type === 'removed'
                          ? 'bg-rose-100 dark:bg-rose-950/70 text-rose-800 dark:text-rose-300 line-through'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {ln.type === 'added' ? '+ ' : ln.type === 'removed' ? '- ' : '  '}
                      {ln.text}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'audio' && (
            <div className="space-y-3">
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 [.omarvio-oled_&]:bg-neutral-950 border border-slate-200 dark:border-slate-800 space-y-2">
                <input
                  type="text"
                  value={quickSpeechTitle}
                  onChange={(e) => setQuickSpeechTitle(e.target.value)}
                  placeholder={tx('Article or Note Title', 'আর্টিকেলের শিরোনাম')}
                  className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-950 [.omarvio-oled_&]:bg-black border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400"
                />
                <textarea
                  value={quickSpeechText}
                  onChange={(e) => setQuickSpeechText(e.target.value)}
                  rows={3}
                  placeholder={tx('Paste text to listen later...', 'শোনার জন্য লেখা পেস্ট করুন...')}
                  className="w-full px-3 py-2 rounded-lg bg-white dark:bg-slate-950 [.omarvio-oled_&]:bg-black border border-slate-300 dark:border-slate-700 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!quickSpeechText.trim()) return;
                    const next = addToListenQueue({
                      title: quickSpeechTitle || 'Saved Audio Note',
                      url: currentUrl || `note://${Date.now()}`,
                      text: quickSpeechText.trim(),
                    });
                    setAudioQueue(next);
                    setQuickSpeechText('');
                  }}
                  className="w-full min-h-[40px] py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-bold cursor-pointer"
                >
                  {tx('Add to Listen-Later Queue', 'অডিও কিউতে যোগ করুন')}
                </button>
              </div>
              <div className="space-y-2">
                {audioQueue.map((item) => (
                  <div
                    key={item.id}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 [.omarvio-oled_&]:bg-neutral-950 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 dark:text-slate-100 truncate">{item.title}</p>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">{item.text}</p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handlePlayQueueItem(item.id, item.text)}
                        className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg bg-blue-600 hover:bg-blue-500 text-white cursor-pointer"
                      >
                        {playingId === item.id ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => setAudioQueue(removeFromListenQueue(item.id))}
                        className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg bg-slate-200 dark:bg-slate-800 text-rose-600 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-950 cursor-pointer"
                      >
                        <ModernTrashIcon className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'bookmarks' && (
            <div className="space-y-3">
              <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900 [.omarvio-oled_&]:bg-neutral-950 border border-slate-200 dark:border-slate-800 space-y-2">
                <div className="flex justify-between">
                  <span>{tx('Total Bookmarks', 'মোট বুকমার্ক')}</span>
                  <span className="font-bold text-cyan-700 dark:text-cyan-300">{bmReport.total}</span>
                </div>
                <div className="flex justify-between">
                  <span>{tx('Duplicates Found', 'ডুপ্লিকেট লিংক')}</span>
                  <span className="font-bold text-amber-600 dark:text-amber-400">{bmReport.duplicates.length}</span>
                </div>
                <div className="flex justify-between">
                  <span>{tx('Upgradable HTTP Links', 'HTTP থেকে HTTPS আপগ্রেডযোগ্য')}</span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400">{bmReport.httpOnlyUrls.length}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const res = healBookmarks({ removeDuplicates: true, upgradeHttps: true });
                    setBmReport(diagnoseBookmarks());
                    onToast(
                      tx(
                        `Healed: ${res.removedCount} duplicates removed, ${res.upgradedCount} HTTPS upgraded`,
                        `${res.removedCount}টি ডুপ্লিকেট মুছে ফেলা হয়েছে ও ${res.upgradedCount}টি HTTPS করা হয়েছে`
                      )
                    );
                  }}
                  className="w-full min-h-[40px] py-2 mt-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer"
                >
                  {tx('Auto-Clean Duplicates & Upgrade HTTPS', '১-ট্যাপে ডুপ্লিকেট ক্লিন ও HTTPS করুন')}
                </button>
              </div>

              <label className="p-4 rounded-xl border-2 border-dashed border-cyan-500/40 bg-cyan-50 dark:bg-cyan-950/20 flex flex-col items-center gap-2 cursor-pointer hover:bg-cyan-100/70 dark:hover:bg-cyan-950/30">
                <Upload className="w-5 h-5 text-cyan-600 dark:text-cyan-400" />
                <span className="font-bold text-cyan-800 dark:text-cyan-200 text-center">
                  {tx('Import Chrome / Edge bookmarks.html', 'Chrome / Edge bookmarks.html ইমপোর্ট করুন')}
                </span>
                <input type="file" accept=".html,.htm" onChange={handleBookmarksFileUpload} className="hidden" />
              </label>
            </div>
          )}

          {activeTab === 'image' && (
            <div className="space-y-3">
              <p className="text-slate-600 dark:text-slate-400">
                {tx(
                  'Offline Form Photo Tool: Auto-resize to 300×300px under 100 KB for govt/job portals, or convert to PDF.',
                  'অফলাইন ফর্ম ছবি টুল: সরকারি/চাকরির ফর্মের জন্য ৩০০×৩০০ পিক্সেল ও ১০০ KB-এর নিচে আনুন।'
                )}
              </p>
              <label className="p-4 rounded-xl border-2 border-dashed border-blue-500/40 bg-blue-50 dark:bg-blue-950/20 flex flex-col items-center gap-2 cursor-pointer hover:bg-blue-100/70 dark:hover:bg-blue-950/30">
                <ImageIcon className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                <span className="font-bold text-blue-800 dark:text-blue-200 text-center">
                  {tx('Pick Photo from Device', 'ডিভাইস থেকে ছবি নির্বাচন করুন')}
                </span>
                <input type="file" accept="image/*" onChange={handleImageSelect} className="hidden" />
              </label>

              {compressedImg && (
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 [.omarvio-oled_&]:bg-neutral-950 border border-slate-200 dark:border-slate-800 flex items-center gap-3">
                  <img
                    src={compressedImg.dataUrl}
                    alt="Compressed 300x300 preview"
                    className="w-16 h-16 rounded-lg object-cover border border-slate-300 dark:border-slate-700"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-emerald-700 dark:text-emerald-400">
                      {compressedImg.width}×{compressedImg.height} · {compressedImg.sizeKb} KB
                    </p>
                    <div className="flex gap-2 mt-2">
                      <a
                        href={compressedImg.dataUrl}
                        download={`omarvio_form_${compressedImg.sizeKb}kb.jpg`}
                        className="px-3 py-1.5 rounded-lg bg-blue-600 text-white font-bold flex items-center gap-1"
                      >
                        <FileDown className="w-3.5 h-3.5" /> JPG
                      </a>
                      <button
                        type="button"
                        onClick={handleImageToPdf}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-bold cursor-pointer"
                      >
                        PDF
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'ghost' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <p className="text-slate-600 dark:text-slate-400">
                  {tx('Generate disposable details & relay email for web forms.', 'অবিশ্বস্ত ফর্ম পূরণের জন্য ডিসপোজেবল পরিচয় ও রিলে ইমেইল।')}
                </p>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={isFillingGhost || !currentUrl}
                    onClick={async () => {
                      setIsFillingGhost(true);
                      try {
                        const count = await OmarvioPlatformBridge.autofillGhostProfile(ghostProfile);
                        onToast(
                          count > 0
                            ? tx(`Auto-filled ${count} form fields on active page!`, `চলমান পেজের ${count}টি ফর্ম ফিল্ড পূরণ হয়েছে!`)
                            : tx('No compatible form fields found on active page (copied manually below).', 'পেজে সরাসরি ফর্ম পাওয়া যায়নি—নিচ থেকে কপি করুন।')
                        );
                      } finally {
                        setIsFillingGhost(false);
                      }
                    }}
                    className="min-h-[36px] px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold cursor-pointer"
                  >
                    {isFillingGhost
                      ? tx('Filling...', 'পূরণ হচ্ছে...')
                      : tx('1-Tap Auto-Fill Page', '১-ট্যাপে অটো-ফিল')}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setGhostProfile(
                        generateGhostFormProfile(lang === 'bn' ? 'bn' : 'en', relayPreset, customRelayInput)
                      )
                    }
                    className="min-h-[36px] px-3 py-1 rounded-lg bg-cyan-600 text-white font-bold cursor-pointer"
                  >
                    {tx('Regenerate', 'নতুন তৈরি')}
                  </button>
                </div>
              </div>

              {/* Relay Email Domain Presets */}
              <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 [.omarvio-oled_&]:bg-neutral-950 border border-slate-200 dark:border-slate-800 space-y-2">
                <div className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
                  {tx('Email Relay Domain:', 'ইমেইল রিলে ডোমেইন:')}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  {(['duck.com', 'addy.io', 'simplelogin.com', 'custom'] as const).map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        setGhostRelayPreset(preset);
                        setRelayPresetState(preset);
                        setGhostProfile(
                          generateGhostFormProfile(lang === 'bn' ? 'bn' : 'en', preset, customRelayInput)
                        );
                      }}
                      className={`min-h-[32px] px-2 py-1 rounded-lg font-bold text-[11px] border cursor-pointer ${
                        relayPreset === preset
                          ? 'bg-cyan-600 border-cyan-600 text-white'
                          : 'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {preset === 'custom' ? tx('Custom', 'কাস্টম') : `@${preset}`}
                    </button>
                  ))}
                </div>
                {relayPreset === 'custom' && (
                  <input
                    type="text"
                    value={customRelayInput}
                    onChange={(e) => {
                      const clean = setCustomGhostRelayDomain(e.target.value);
                      setCustomRelayInput(e.target.value);
                      setGhostProfile(
                        generateGhostFormProfile(lang === 'bn' ? 'bn' : 'en', 'custom', clean)
                      );
                    }}
                    placeholder={tx('Enter custom relay domain (e.g. mail.mydomain.com)', 'কাস্টম রিলে ডোমেইন লিখুন')}
                    className="w-full px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-[11px] font-mono text-slate-900 dark:text-slate-100"
                  />
                )}
              </div>

              {(
                [
                  ['Name', ghostProfile.fullName],
                  ['Username', ghostProfile.username],
                  ['Relay Email', ghostProfile.email],
                  ['Phone', ghostProfile.phone],
                  ['City', ghostProfile.city],
                ] as const
              ).map(([label, val]) => (
                <div
                  key={label}
                  className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 [.omarvio-oled_&]:bg-neutral-950 border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">{label}</div>
                    <div className="font-mono text-slate-900 dark:text-slate-100 break-all">{val}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard?.writeText(val);
                      onToast(`${label} copied`);
                    }}
                    className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-cyan-700 dark:text-cyan-300 cursor-pointer shrink-0"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
