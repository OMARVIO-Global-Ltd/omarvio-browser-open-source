/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * OMARVIO BROWSER - Smart Distraction-Free Reader Mode Engine
 * Strips sidebars, ads, navigation chrome, and footers for text-focused reading.
 * Includes live Translation, Read Aloud (TTS), Tap-to-Read Paragraph, and Selection Speak.
 * Copyright (c) OMARVIO GLOBAL LTD.
 */

import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import {
  BookOpen,
  ArrowLeft,
  Download,
  Share2,
  Globe,
  Clock,
  ShieldCheck,
  Check,
  Sun,
  Moon,
  Coffee,
  Loader2,
  Volume2,
  Pause,
  Play,
  Square,
  Languages,
  MousePointerClick,
  X,
} from 'lucide-react';
import { saveWebpageArticleOffline } from '../engine/inAppDownloader';
import {
  TRANSLATE_LANGUAGES,
  translateTextBlocks,
  translateTextSnippet,
} from '../engine/translator';
import { tx as moduleTx, useLanguage } from '../engine/i18n';
import { getThemeMode, subscribeThemeMode } from '../engine/darkMode';

interface SmartReaderViewProps {
  title: string;
  url: string;
  content: string;
  isLoading?: boolean;
  autoStartListen?: boolean;
  initialTranslateLang?: string;
  onBackToOriginal: () => void;
  onShare?: (title: string, url: string) => void;
  onToast: (msg: string) => void;
}

const SPEECH_RATES = [0.85, 1.0, 1.25, 1.5] as const;

function splitIntoSpeechChunks(text: string, maxLen = 220): string[] {
  const normalized = text
    .replace(/^#{1,6}\s+|^>\s+/gm, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!normalized) return [];
  if (normalized.length <= maxLen) return [normalized];

  const chunks: string[] = [];
  const sentences = normalized.split(/(?<=[।.!?|;:])\s+/);
  let current = '';

  const pushOversized = (part: string) => {
    let remaining = part.trim();
    while (remaining.length > maxLen) {
      let cut = remaining.lastIndexOf(', ', maxLen);
      if (cut < 40) cut = remaining.lastIndexOf(' ', maxLen);
      if (cut < 25) cut = maxLen;
      chunks.push(remaining.slice(0, cut).trim());
      remaining = remaining.slice(cut).replace(/^,\s*/, '').trim();
    }
    if (remaining) chunks.push(remaining);
  };

  for (const s of sentences) {
    const trimmed = s.trim();
    if (!trimmed) continue;
    if (trimmed.length > maxLen) {
      if (current) {
        chunks.push(current.trim());
        current = '';
      }
      pushOversized(trimmed);
    } else if ((current ? current.length + 1 : 0) + trimmed.length <= maxLen) {
      current = current ? `${current} ${trimmed}` : trimmed;
    } else {
      if (current) chunks.push(current.trim());
      current = trimmed;
    }
  }
  if (current) chunks.push(current.trim());
  return chunks.filter(Boolean);
}

function pickBestVoice(
  voices: SpeechSynthesisVoice[],
  targetLang: string
): SpeechSynthesisVoice | null {
  if (!voices.length) return null;
  const normalized = targetLang.toLowerCase();
  const base = normalized.split('-')[0];
  return (
    voices.find((v) => v.lang.toLowerCase() === normalized) ||
    voices.find((v) => v.lang.toLowerCase().startsWith(base)) ||
    null
  );
}

export const SmartReaderView: React.FC<SmartReaderViewProps> = ({
  title,
  url,
  content,
  isLoading = false,
  autoStartListen = false,
  initialTranslateLang = 'original',
  onBackToOriginal,
  onShare,
  onToast,
}) => {
  const { lang: appLang, t, tx } = useLanguage();
  const [fontSize, setFontSize] = useState<number>(17);
  const [readerTheme, setReaderTheme] = useState<'oled' | 'sepia' | 'light'>(() =>
    getThemeMode() === 'light' ? 'light' : 'oled'
  );
  useEffect(() => {
    return subscribeThemeMode((m) => {
      setReaderTheme((prev) => (prev === 'sepia' ? 'sepia' : m === 'light' ? 'light' : 'oled'));
    });
  }, []);
  const [isSavedOffline, setIsSavedOffline] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const blockRefs = useRef<Record<number, HTMLElement | null>>({});

  // Translation state
  const [selectedLang, setSelectedLang] = useState<string>(initialTranslateLang || 'original');
  const [showTranslatePicker, setShowTranslatePicker] = useState(false);
  const [isTranslating, setIsTranslating] = useState(false);
  const [translatedTitle, setTranslatedTitle] = useState<string | null>(null);
  const [translatedBlocks, setTranslatedBlocks] = useState<string[] | null>(null);

  // Voice Read Aloud + Tap-to-Read + Selection Speak state (Browser Native SpeechSynthesis API)
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [activeBlockIdx, setActiveBlockIdx] = useState<number | null>(null);
  const [tapToReadMode, setTapToReadMode] = useState(false);
  const [speechRate, setSpeechRate] = useState<number>(1.0);
  const [selectedSnippet, setSelectedSnippet] = useState('');
  const [translatedSelection, setTranslatedSelection] = useState<string | null>(null);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);

  const isPlayingAllRef = useRef(false);
  const isPausedRef = useRef(false);
  const speechSessionRef = useRef(0);
  const autoStartedUrlRef = useRef<string>('');

  const originalBlocks = useMemo(
    () =>
      content
        ? content
            .split(/\n{2,}/)
            .map((b) => b.trim())
            .filter(Boolean)
        : [],
    [content]
  );

  const displayTitle = translatedTitle || title;
  const blocks = translatedBlocks || originalBlocks;

  const blocksRef = useRef<string[]>(blocks);
  const displayTitleRef = useRef<string>(displayTitle);
  const speechRateRef = useRef<number>(speechRate);
  const selectedLangRef = useRef<string>(selectedLang);
  const voicesRef = useRef<SpeechSynthesisVoice[]>(voices);

  useEffect(() => {
    blocksRef.current = blocks;
  }, [blocks]);

  useEffect(() => {
    displayTitleRef.current = displayTitle;
  }, [displayTitle]);

  useEffect(() => {
    speechRateRef.current = speechRate;
  }, [speechRate]);

  useEffect(() => {
    selectedLangRef.current = selectedLang;
  }, [selectedLang]);

  useEffect(() => {
    voicesRef.current = voices;
  }, [voices]);

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const synth = window.speechSynthesis;
    const syncVoices = () => {
      try {
        const list = synth.getVoices();
        if (list && list.length > 0) setVoices(list);
      } catch {}
    };
    syncVoices();
    synth.addEventListener?.('voiceschanged', syncVoices);
    return () => {
      synth.removeEventListener?.('voiceschanged', syncVoices);
    };
  }, []);

  const wordsCount = content ? content.split(/\s+/).filter(Boolean).length : 0;
  const readMinutes = Math.max(1, Math.round(wordsCount / 180));

  let domain = 'webpage';
  try {
    domain = new URL(url.startsWith('http') ? url : `https://${url}`).hostname.replace(/^www\./i, '');
  } catch {}

  const stopSpeech = useCallback(() => {
    speechSessionRef.current += 1;
    isPlayingAllRef.current = false;
    isPausedRef.current = false;
    setIsSpeaking(false);
    setIsPaused(false);
    setActiveBlockIdx(null);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {}
    }
  }, []);

  useEffect(() => {
    return () => {
      stopSpeech();
    };
  }, [stopSpeech]);

  const speakChunksSequentially = useCallback(
    (
      rawText: string,
      blockIdx: number | null,
      continueAfter: boolean,
      sessionId: number,
      onCompleteCustom?: () => void
    ) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        onToast(moduleTx('Native speech synthesis is unsupported in this browser', 'এই ব্রাউজারে নেটিভ SpeechSynthesis ভয়েস সমর্থিত নয়'));
        return;
      }
      const chunks = splitIntoSpeechChunks(rawText);
      if (chunks.length === 0) {
        if (onCompleteCustom) {
          onCompleteCustom();
        } else if (continueAfter && isPlayingAllRef.current && blockIdx !== null) {
          const nextIdx = blockIdx + 1;
          if (nextIdx < blocksRef.current.length) {
            speakChunksSequentially(blocksRef.current[nextIdx], nextIdx, true, sessionId);
          } else {
            stopSpeech();
          }
        }
        return;
      }

      if (blockIdx !== null) {
        setActiveBlockIdx(blockIdx);
        const targetEl = blockRefs.current[blockIdx];
        if (targetEl) {
          try {
            targetEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
          } catch {}
        }
      }

      const synth = window.speechSynthesis;
      let chunkPos = 0;

      const speakNextChunk = () => {
        if (speechSessionRef.current !== sessionId) return;
        if (chunkPos >= chunks.length) {
          if (onCompleteCustom) {
            onCompleteCustom();
            return;
          }
          if (continueAfter && isPlayingAllRef.current && blockIdx !== null) {
            const nextIdx = blockIdx + 1;
            if (nextIdx < blocksRef.current.length) {
              speakChunksSequentially(blocksRef.current[nextIdx], nextIdx, true, sessionId);
            } else {
              stopSpeech();
              onToast(moduleTx('Finished reading the entire article aloud', 'পুরো আর্টিকেল শোনা সম্পন্ন হয়েছে'));
            }
          } else {
            setIsSpeaking(false);
            setIsPaused(false);
            isPausedRef.current = false;
            if (!continueAfter) setActiveBlockIdx(null);
          }
          return;
        }

        const chunkText = chunks[chunkPos++];
        const utter = new SpeechSynthesisUtterance(chunkText);
        const hasBn = /[\u0980-\u09FF]/.test(chunkText);
        const targetLang = hasBn
          ? 'bn-BD'
          : selectedLangRef.current !== 'original'
            ? selectedLangRef.current
            : 'en-US';
        utter.lang = targetLang;
        utter.rate = speechRateRef.current;

        const bestVoice = pickBestVoice(voicesRef.current, targetLang);
        if (bestVoice) utter.voice = bestVoice;

        utter.onstart = () => {
          if (speechSessionRef.current !== sessionId) return;
          setIsSpeaking(true);
          setIsPaused(false);
          isPausedRef.current = false;
        };

        utter.onend = () => {
          if (speechSessionRef.current !== sessionId) return;
          speakNextChunk();
        };

        utter.onerror = (ev: SpeechSynthesisErrorEvent) => {
          if (speechSessionRef.current !== sessionId) return;
          if (ev?.error === 'interrupted' || ev?.error === 'canceled') return;
          // Skip faulty chunk gracefully and continue if playing article
          if (chunkPos < chunks.length) {
            speakNextChunk();
          } else if (continueAfter && isPlayingAllRef.current && blockIdx !== null) {
            const nextIdx = blockIdx + 1;
            if (nextIdx < blocksRef.current.length) {
              speakChunksSequentially(blocksRef.current[nextIdx], nextIdx, true, sessionId);
            } else {
              stopSpeech();
            }
          } else {
            setIsSpeaking(false);
            setIsPaused(false);
            isPlayingAllRef.current = false;
          }
        };

        try {
          synth.speak(utter);
        } catch {
          setIsSpeaking(false);
          isPlayingAllRef.current = false;
        }
      };

      setIsSpeaking(true);
      setIsPaused(false);
      isPausedRef.current = false;
      speakNextChunk();
    },
    [onToast, stopSpeech]
  );

  const startArticlePlayback = useCallback(
    (startIdx = 0, includeTitle = startIdx === 0) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
        onToast(moduleTx('Speech playback is not supported in this browser', 'এই ব্রাউজারে ভয়েস স্পিচ সমর্থিত নয়'));
        return;
      }
      const list = blocksRef.current;
      if (list.length === 0) {
        onToast(moduleTx('No readable text found', 'পড়ার মতো টেক্সট পাওয়া যায়নি'));
        return;
      }
      try {
        window.speechSynthesis.cancel();
      } catch {}

      const sessionId = ++speechSessionRef.current;
      isPlayingAllRef.current = true;
      isPausedRef.current = false;
      setIsSpeaking(true);
      setIsPaused(false);

      const safeIdx = Math.max(0, Math.min(startIdx, list.length - 1));
      const cleanTitle = (displayTitleRef.current || '').trim();
      if (includeTitle && cleanTitle && !list[0].startsWith(cleanTitle)) {
        speakChunksSequentially(cleanTitle, null, false, sessionId, () => {
          if (speechSessionRef.current !== sessionId || !isPlayingAllRef.current) return;
          speakChunksSequentially(list[safeIdx], safeIdx, true, sessionId);
        });
      } else {
        speakChunksSequentially(list[safeIdx], safeIdx, true, sessionId);
      }
    },
    [onToast, speakChunksSequentially]
  );

  const handleTogglePlayPause = useCallback(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      onToast(moduleTx('Speech playback is not supported in this browser', 'এই ব্রাউজারে ভয়েস স্পিচ সমর্থিত নয়'));
      return;
    }
    const synth = window.speechSynthesis;
    if (isSpeaking && !isPaused) {
      try {
        synth.pause();
        isPausedRef.current = true;
        setIsPaused(true);
      } catch {
        stopSpeech();
      }
      return;
    }
    if (isSpeaking && isPaused) {
      try {
        synth.resume();
        isPausedRef.current = false;
        setIsPaused(false);
      } catch {
        startArticlePlayback(activeBlockIdx ?? 0, false);
      }
      return;
    }
    startArticlePlayback(activeBlockIdx ?? 0, activeBlockIdx === null || activeBlockIdx === 0);
  }, [activeBlockIdx, isPaused, isSpeaking, onToast, startArticlePlayback, stopSpeech]);

  const handleRateChange = useCallback(
    (nextRate: number) => {
      setSpeechRate(nextRate);
      speechRateRef.current = nextRate;
      if (isSpeaking && !isPaused) {
        const resumeIdx = activeBlockIdx ?? 0;
        if (isPlayingAllRef.current) {
          startArticlePlayback(resumeIdx, false);
        }
      }
    },
    [activeBlockIdx, isPaused, isSpeaking, startArticlePlayback]
  );

  useEffect(() => {
    if (!autoStartListen) {
      autoStartedUrlRef.current = '';
      return;
    }
    if (!isLoading && blocks.length > 0 && !isSpeaking && autoStartedUrlRef.current !== url) {
      autoStartedUrlRef.current = url;
      startArticlePlayback(0, true);
    }
  }, [autoStartListen, blocks.length, isLoading, isSpeaking, startArticlePlayback, url]);

  const handleApplyTranslate = useCallback(
    async (langCode: string) => {
      stopSpeech();
      setSelectedLang(langCode);
      setShowTranslatePicker(false);
      if (langCode === 'original') {
        setTranslatedTitle(null);
        setTranslatedBlocks(null);
        onToast(moduleTx('Restored original language', 'মূল ভাষায় ফিরিয়ে আনা হয়েছে'));
        return;
      }
      if (originalBlocks.length === 0) return;
      setIsTranslating(true);
      try {
        const [newTitle, newBlocks] = await Promise.all([
          translateTextSnippet(title, langCode),
          translateTextBlocks(originalBlocks.slice(0, 60), langCode),
        ]);
        setTranslatedTitle(newTitle);
        setTranslatedBlocks(newBlocks);
        onToast(
          moduleTx(
            `Page translated to ${langCode.toUpperCase()}`,
            `পেজ সফলভাবে ${langCode.toUpperCase()} ভাষায় অনুবাদ হয়েছে`
          )
        );
      } catch {
        onToast(moduleTx('Translation failed, please try again', 'অনুবাদ করতে সমস্যা হয়েছে, আবার চেষ্টা করুন'));
      } finally {
        setIsTranslating(false);
      }
    },
    [onToast, originalBlocks, stopSpeech, title]
  );

  useEffect(() => {
    if (initialTranslateLang && initialTranslateLang !== 'original' && !isLoading && originalBlocks.length > 0) {
      handleApplyTranslate(initialTranslateLang);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoading]);

  const handleTextSelectionCheck = () => {
    if (typeof window === 'undefined') return;
    const sel = window.getSelection()?.toString().trim() || '';
    if (sel.length >= 2) {
      setSelectedSnippet(sel.slice(0, 1200));
      setTranslatedSelection(null);
    } else if (selectedSnippet) {
      setSelectedSnippet('');
      setTranslatedSelection(null);
    }
  };

  const handleScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const maxScroll = el.scrollHeight - el.clientHeight;
    if (maxScroll <= 0) {
      setScrollProgress(0);
      return;
    }
    setScrollProgress(Math.min(100, Math.round((el.scrollTop / maxScroll) * 100)));
  };

  const handleSaveOffline = () => {
    const res = saveWebpageArticleOffline(displayTitle, url, blocks.join('\n\n'));
    if (res.success) {
      setIsSavedOffline(true);
      onToast(res.message);
    }
  };

  const themeConfig = {
    oled: {
      wrapper: 'bg-[#070911] text-slate-200',
      topbar: 'bg-[#0c101c]/95 border-slate-800/90 text-slate-100',
      subtext: 'text-slate-400',
      heading: 'text-white',
      blockquote: 'border-slate-700 bg-slate-900/60 text-slate-300',
      divider: 'border-slate-800/80',
      controlBg: 'bg-slate-800/80 hover:bg-slate-700/80',
    },
    sepia: {
      wrapper: 'bg-[#1c1813] text-[#e6dac3]',
      topbar: 'bg-[#241e17]/95 border-[#3a3025] text-[#f3ead8]',
      subtext: 'text-[#b5a68e]',
      heading: 'text-[#fbf5e9]',
      blockquote: 'border-[#4b3e30] bg-[#262018] text-[#dfd1b8]',
      divider: 'border-[#3a3025]',
      controlBg: 'bg-[#332a20] hover:bg-[#41362a]',
    },
    light: {
      wrapper: 'bg-[#faf8f5] text-slate-800',
      topbar: 'bg-white/95 border-slate-200 text-slate-900',
      subtext: 'text-slate-500',
      heading: 'text-slate-950',
      blockquote: 'border-slate-300 bg-slate-100/80 text-slate-700',
      divider: 'border-slate-200',
      controlBg: 'bg-slate-100 hover:bg-slate-200 text-slate-800',
    },
  }[readerTheme];

  return (
    <div
      className={`relative w-full h-full flex flex-col overflow-hidden ${themeConfig.wrapper} transition-colors duration-200`}
    >
      {/* Reading Mode Top Control Bar */}
      <div
        className={`px-2.5 sm:px-5 py-2 border-b backdrop-blur-md flex items-center justify-between shrink-0 gap-2 z-20 ${themeConfig.topbar}`}
      >
        <button
          type="button"
          onClick={() => {
            stopSpeech();
            onBackToOriginal();
          }}
          className={`min-h-[38px] flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-all active:scale-95 cursor-pointer shrink-0 whitespace-nowrap ${themeConfig.controlBg}`}
        >
          <ArrowLeft className="w-4 h-4 text-cyan-400" />
          <span className="hidden xs:inline">{tx('Website', 'ওয়েবসাইট')}</span>
        </button>

        {/* Reader Voice, Translate, Typography & Theme Controls */}
        <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none">
          {/* Listen to Article (Play / Pause) + Stop */}
          <button
            type="button"
            onClick={handleTogglePlayPause}
            disabled={isLoading || blocks.length === 0}
            className={`min-h-[34px] flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-semibold transition-all cursor-pointer shrink-0 disabled:opacity-50 ${
              isSpeaking && !isPaused
                ? 'bg-amber-500 text-slate-950 font-bold'
                : isPaused
                  ? 'bg-cyan-500 text-slate-950 font-bold'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white'
            }`}
            title={tx('Listen to full article', 'পুরো আর্টিকেল ভয়েস দিয়ে শুনুন')}
          >
            {isSpeaking && !isPaused ? (
              <>
                <Pause className="w-3.5 h-3.5" />
                <span>{tx('Pause', 'বিরতি')}</span>
              </>
            ) : isPaused ? (
              <>
                <Play className="w-3.5 h-3.5" />
                <span>{tx('Resume', 'চালু')}</span>
              </>
            ) : (
              <>
                <Volume2 className="w-3.5 h-3.5" />
                <span>{tx('Listen', 'শুনুন')}</span>
              </>
            )}
          </button>
          {isSpeaking && (
            <button
              type="button"
              onClick={stopSpeech}
              className="min-h-[34px] flex items-center gap-1 px-2 py-1 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold transition-all cursor-pointer shrink-0"
              title={tx('Stop voice reading', 'ভয়েস রিডিং থামান')}
            >
              <Square className="w-3.5 h-3.5" />
            </button>
          )}

          {/* Tap Any Paragraph to Speak Toggle */}
          <button
            type="button"
            onClick={() => {
              const next = !tapToReadMode;
              setTapToReadMode(next);
              if (next) {
                onToast(
                  moduleTx(
                    'Tap any paragraph to hear that section read aloud',
                    'যেকোনো প্যারাগ্রাফে টাচ করলেই শুধু ওই অংশ পড়ে শোনাবে'
                  )
                );
              }
            }}
            className={`min-h-[34px] flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-semibold transition-colors cursor-pointer shrink-0 ${
              tapToReadMode ? 'bg-cyan-500 text-slate-950 font-bold' : themeConfig.controlBg
            }`}
            title={tx('Tap any paragraph to listen', 'যেকোনো প্যারাগ্রাফে টাচ করে পড়ুন')}
          >
            <MousePointerClick className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{tx('Tap-Read', 'টাচ-রিড')}</span>
          </button>

          {/* Translate Picker Toggle */}
          <button
            type="button"
            onClick={() => setShowTranslatePicker((p) => !p)}
            className={`min-h-[34px] flex items-center gap-1 px-2.5 py-1 rounded-xl text-xs font-semibold transition-colors cursor-pointer shrink-0 ${
              selectedLang !== 'original' ? 'bg-blue-600 text-white' : themeConfig.controlBg
            }`}
            title={t('translatePage')}
          >
            <Languages className="w-3.5 h-3.5" />
            <span>{selectedLang === 'original' ? tx('Translate', 'অনুবাদ') : selectedLang.toUpperCase()}</span>
          </button>

          {/* Font Size A- / A+ */}
          <div className={`flex items-center rounded-xl p-0.5 gap-0.5 shrink-0 ${themeConfig.controlBg}`}>
            <button
              type="button"
              onClick={() => setFontSize((s) => Math.max(14, s - 1))}
              className="w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold hover:bg-black/15 cursor-pointer"
              title={tx('Decrease text size', 'লেখা ছোট করুন')}
            >
              A-
            </button>
            <button
              type="button"
              onClick={() => setFontSize((s) => Math.min(24, s + 1))}
              className="w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold hover:bg-black/15 cursor-pointer"
              title={tx('Increase text size', 'লেখা বড় করুন')}
            >
              A+
            </button>
          </div>

          {/* Theme Palette Switcher */}
          <div className={`flex items-center rounded-xl p-0.5 gap-0.5 shrink-0 ${themeConfig.controlBg}`}>
            <button
              type="button"
              onClick={() => setReaderTheme('oled')}
              className={`w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer ${
                readerTheme === 'oled' ? 'bg-cyan-500 text-slate-950 font-bold' : 'opacity-75'
              }`}
              title="Dark Reading"
            >
              <Moon className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setReaderTheme('sepia')}
              className={`w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer ${
                readerTheme === 'sepia' ? 'bg-amber-500 text-slate-950 font-bold' : 'opacity-75'
              }`}
              title="Warm Sepia"
            >
              <Coffee className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setReaderTheme('light')}
              className={`w-7 h-7 rounded-lg flex items-center justify-center cursor-pointer ${
                readerTheme === 'light' ? 'bg-slate-900 text-white font-bold' : 'opacity-75'
              }`}
              title="Light Paper"
            >
              <Sun className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Save Offline */}
          <button
            type="button"
            onClick={handleSaveOffline}
            disabled={isLoading || !content}
            className="min-h-[34px] flex items-center gap-1 px-2.5 py-1 rounded-xl bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer shrink-0"
            title={tx('Save article offline', 'অফলাইনে সেভ করুন')}
          >
            {isSavedOffline ? <Check className="w-3.5 h-3.5" /> : <Download className="w-3.5 h-3.5" />}
          </button>

          {onShare && (
            <button
              type="button"
              onClick={() => onShare(displayTitle, url)}
              className={`w-8 h-8 rounded-xl flex items-center justify-center cursor-pointer shrink-0 ${themeConfig.controlBg}`}
              title={t('shareQr')}
            >
              <Share2 className="w-4 h-4 text-cyan-400" />
            </button>
          )}
        </div>
      </div>

      {/* Inline Translate Language Bar */}
      {showTranslatePicker && (
        <div
          className={`px-3 py-2 border-b flex items-center gap-1.5 overflow-x-auto shrink-0 z-20 ${
            readerTheme === 'light'
              ? 'bg-slate-100 border-slate-200'
              : readerTheme === 'sepia'
              ? 'bg-[#2a231b] border-[#3a3025]'
              : 'bg-[#111827] dark:bg-[#111827] border-slate-800'
          }`}
        >
          <span
            className={`text-[11px] font-semibold shrink-0 mr-1 ${
              readerTheme === 'light' ? 'text-cyan-700' : 'text-cyan-300'
            }`}
          >
            {tx('Choose language:', 'ভাষা বেছে নিন:')}
          </span>
          {TRANSLATE_LANGUAGES.map((l) => (
            <button
              key={l.code}
              type="button"
              onClick={() => handleApplyTranslate(l.code)}
              className={`px-2.5 py-1 rounded-lg text-xs font-semibold shrink-0 cursor-pointer transition-colors ${
                selectedLang === l.code
                  ? 'bg-cyan-500 text-slate-950'
                  : readerTheme === 'light'
                  ? 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-200'
                  : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
              }`}
            >
              {l.nativeLabel}
            </button>
          ))}
        </div>
      )}

      {/* Subtle Scroll Reading Progress Line */}
      <div className="w-full h-0.5 bg-transparent shrink-0">
        <div
          className="h-full bg-cyan-500 transition-[width] duration-150"
          style={{ width: `${scrollProgress}%` }}
        />
      </div>

      {/* Reader Article Viewport (Text-Focused Single Column) */}
      <div
        ref={scrollContainerRef}
        onScroll={handleScroll}
        onMouseUp={handleTextSelectionCheck}
        onTouchEnd={handleTextSelectionCheck}
        className="flex-1 overflow-y-auto px-5 py-7 sm:px-10 select-text"
      >
        <article className="max-w-[68ch] mx-auto w-full space-y-6 pb-20">
          {/* Article Meta Header */}
          <header className={`space-y-3 pb-5 border-b ${themeConfig.divider}`}>
            <div className={`flex items-center gap-2 flex-wrap text-xs ${themeConfig.subtext}`}>
              <span className="flex items-center gap-1 font-mono text-cyan-500">
                <Globe className="w-3.5 h-3.5 shrink-0" />
                {domain}
              </span>
              <span aria-hidden="true">·</span>
              <span className="flex items-center gap-1 tabular-nums">
                <Clock className="w-3.5 h-3.5 shrink-0" />
                {tx(`~${readMinutes} min read`, `~${readMinutes} মিনিট পাঠ`)}
              </span>
              {isTranslating && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-cyan-400 font-semibold">{tx('Translating...', 'অনুবাদ হচ্ছে...')}</span>
                </>
              )}
            </div>

            <h1 className={`text-xl sm:text-3xl font-bold leading-snug tracking-tight text-balance ${themeConfig.heading}`}>
              {displayTitle}
            </h1>

            {/* Always-Accessible Listen to Article Strip (Native SpeechSynthesis API) */}
            {!isLoading && blocks.length > 0 && (
              <div
                className={`px-3 py-2 rounded-xl border text-xs flex flex-wrap items-center justify-between gap-2 ${
                  isSpeaking
                    ? readerTheme === 'light'
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                      : 'bg-emerald-950/45 border-emerald-500/45 text-emerald-100'
                    : readerTheme === 'light'
                    ? `${themeConfig.divider} bg-slate-100 ${themeConfig.subtext}`
                    : `${themeConfig.divider} bg-slate-900/35 ${themeConfig.subtext}`
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <button
                    type="button"
                    onClick={handleTogglePlayPause}
                    className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    {isSpeaking && !isPaused ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    <span>
                      {isSpeaking && !isPaused
                        ? tx('Pause', 'বিরতি')
                        : isPaused
                          ? tx('Resume', 'চালিয়ে যান')
                          : tx('Listen to Article', 'আর্টিকেল শুনুন')}
                    </span>
                  </button>
                  {isSpeaking && (
                    <button
                      type="button"
                      onClick={stopSpeech}
                      className="px-2 py-1 rounded-lg bg-rose-600/90 hover:bg-rose-500 text-white font-semibold flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      <Square className="w-3 h-3" />
                      <span>{tx('Stop', 'বন্ধ')}</span>
                    </button>
                  )}
                  <span className="truncate tabular-nums">
                    {isSpeaking
                      ? activeBlockIdx !== null
                        ? tx(
                            `${isPaused ? 'Paused' : 'Playing'}: Paragraph ${activeBlockIdx + 1}/${blocks.length}`,
                            `${isPaused ? 'বিরতি' : 'চলছে'}: অনুচ্ছেদ ${activeBlockIdx + 1}/${blocks.length}`
                          )
                        : tx('Reading headline...', 'শিরোনাম পড়া হচ্ছে...')
                      : tapToReadMode
                        ? tx('Tap any paragraph to listen', 'যেকোনো অনুচ্ছেদে টাচ করে শুনুন')
                        : tx('Native browser voice ready', 'নেটিভ ব্রাউজার ভয়েস রেডি')}
                  </span>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {SPEECH_RATES.map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => handleRateChange(r)}
                      className={`px-1.5 py-0.5 rounded text-[11px] font-bold cursor-pointer tabular-nums ${
                        speechRate === r
                          ? 'bg-cyan-500 text-slate-950'
                          : readerTheme === 'light'
                          ? 'bg-white border border-slate-300 text-slate-700 hover:bg-slate-200'
                          : 'bg-slate-800/80 text-slate-300 hover:bg-slate-700'
                      }`}
                    >
                      {r}x
                    </button>
                  ))}
                </div>
              </div>
            )}
          </header>

          {/* Clean Extracted Article Body */}
          {isLoading ? (
            <div className="py-16 flex flex-col items-center justify-center text-center gap-3">
              <Loader2 className="w-7 h-7 text-cyan-400 animate-spin" />
              <p className={`text-sm font-medium ${themeConfig.subtext}`}>
                {tx(
                  'Removing sidebars & ads to prepare distraction-free reading...',
                  'সাইডবার ও বিজ্ঞাপন সরিয়ে মূল লেখা প্রস্তুত করা হচ্ছে...'
                )}
              </p>
            </div>
          ) : blocks.length > 0 ? (
            <div className="space-y-4 leading-[1.8]" style={{ fontSize: `${fontSize}px` }}>
              {blocks.map((block, idx) => {
                const isActiveBlock = activeBlockIdx === idx;
                const commonInteractiveClass = tapToReadMode
                  ? 'cursor-pointer rounded-xl px-2.5 py-1.5 transition-colors hover:bg-cyan-500/10'
                  : '';
                const activeClass = isActiveBlock
                  ? 'bg-cyan-500/15 ring-1 ring-cyan-400/50 rounded-xl px-2.5 py-1.5'
                  : '';
                const onBlockTap = () => {
                  if (!tapToReadMode) return;
                  try {
                    window.speechSynthesis.cancel();
                  } catch {}
                  const sessionId = ++speechSessionRef.current;
                  isPlayingAllRef.current = false;
                  speakChunksSequentially(block, idx, false, sessionId);
                };
                const setBlockRef = (el: HTMLElement | null) => {
                  blockRefs.current[idx] = el;
                };

                if (block.startsWith('## ')) {
                  return (
                    <h2
                      key={idx}
                      ref={setBlockRef}
                      onClick={onBlockTap}
                      className={`text-lg sm:text-xl font-bold pt-3 leading-snug ${themeConfig.heading} ${commonInteractiveClass} ${activeClass}`}
                    >
                      {block.slice(3)}
                    </h2>
                  );
                }
                if (block.startsWith('### ')) {
                  return (
                    <h3
                      key={idx}
                      ref={setBlockRef}
                      onClick={onBlockTap}
                      className={`text-base sm:text-lg font-semibold pt-2 leading-snug ${themeConfig.heading} ${commonInteractiveClass} ${activeClass}`}
                    >
                      {block.slice(4)}
                    </h3>
                  );
                }
                if (block.startsWith('> ')) {
                  return (
                    <blockquote
                      key={idx}
                      ref={setBlockRef}
                      onClick={onBlockTap}
                      className={`p-4 rounded-xl border italic leading-relaxed ${themeConfig.blockquote} ${commonInteractiveClass} ${activeClass}`}
                    >
                      {block.slice(2)}
                    </blockquote>
                  );
                }
                return (
                  <p
                    key={idx}
                    ref={setBlockRef}
                    onClick={onBlockTap}
                    className={`leading-[1.8] ${commonInteractiveClass} ${activeClass}`}
                  >
                    {block}
                  </p>
                );
              })}
            </div>
          ) : (
            <div className={`p-6 rounded-2xl border text-center text-sm space-y-2.5 ${themeConfig.divider}`}>
              <BookOpen className="w-8 h-8 text-cyan-400 mx-auto" />
              <p className={`font-semibold ${themeConfig.heading}`}>
                {tx('No standalone article text detected on this page', 'এই পেজ থেকে আলাদা আর্টিকেল টেক্সট পাওয়া যায়নি')}
              </p>
              <p className={`text-xs ${themeConfig.subtext}`}>
                {tx(
                  'This may be a dynamic web app or media view. Return to the original webpage to view it completely.',
                  'এটি সম্ভবত ডায়নামিক অ্যাপ বা মিডিয়া পেজ। মূল ওয়েবসাইট ভিউতে ফিরে সম্পূর্ণ পেজ দেখুন।'
                )}
              </p>
            </div>
          )}

          {/* Clean End-of-Article Action Strip */}
          <div className={`pt-6 border-t flex items-center justify-between gap-3 text-xs ${themeConfig.divider} ${themeConfig.subtext}`}>
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
              OMARVIO Reader Mode
            </span>
            <button
              type="button"
              onClick={() => {
                stopSpeech();
                onBackToOriginal();
              }}
              className="text-cyan-500 hover:underline font-medium cursor-pointer"
            >
              {tx('Return to Original Website →', 'মূল ওয়েবসাইটে ফিরুন →')}
            </button>
          </div>
        </article>
      </div>

      {/* Floating Action Bar when User Selects ANY Specific Text */}
      {selectedSnippet && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-30 max-w-[92%] w-max rounded-2xl bg-white/95 dark:bg-[#0f172a]/95 [.omarvio-oled_&]:bg-black/95 border border-cyan-500/40 shadow-2xl px-3 py-2 flex flex-col gap-1.5 backdrop-blur-md">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                try {
                  window.speechSynthesis.cancel();
                } catch {}
                const sessionId = ++speechSessionRef.current;
                isPlayingAllRef.current = false;
                speakChunksSequentially(selectedSnippet, null, false, sessionId);
              }}
              className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5" />
              <span>{tx('Listen to Selection', 'নির্বাচিত অংশ শুনুন')}</span>
            </button>
            <button
              type="button"
              onClick={async () => {
                const targetLang = appLang === 'bn' ? 'bn' : appLang !== 'en' ? appLang : 'en';
                const tr = await translateTextSnippet(selectedSnippet, targetLang);
                setTranslatedSelection(tr);
              }}
              className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Languages className="w-3.5 h-3.5" />
              <span>{tx('Translate', 'বাংলা অনুবাদ')}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setSelectedSnippet('');
                setTranslatedSelection(null);
              }}
              aria-label={t('close')}
              className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          {translatedSelection && (
            <p className="text-xs text-slate-800 dark:text-cyan-100 bg-slate-100 dark:bg-slate-900/90 rounded-lg p-2 max-w-xs leading-relaxed">
              {translatedSelection}
            </p>
          )}
        </div>
      )}
    </div>
  );
};
