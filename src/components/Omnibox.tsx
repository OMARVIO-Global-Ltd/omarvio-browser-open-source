/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  Search,
  Lock,
  Camera,
  ArrowRight,
  X,
  Globe,
  ExternalLink,
  Mic,
  MicOff,
  Bookmark,
  History as HistoryIcon,
  TrendingUp,
  ArrowUpLeft,
  Calculator,
} from 'lucide-react';
import {
  getSanitizedSearchUrl,
  getPrivacyFilterSettings,
  getAdblockStats,
} from '../engine/adblocker';
import { getLanguage, tx as moduleTx, useLanguage } from '../engine/i18n';
import { useBrowserEvent } from '../engine/eventBus';
import { useBackLayer } from '../engine/browserHistory';
import {
  UnifiedSuggestion,
  getInstantLocalSuggestions,
  fetchLiveWebSuggestions,
  mergeLocalAndLiveSuggestions,
} from '../engine/search/suggestions';
import { ensureLiveCurrencyRates } from '../engine/currency';

interface OmniboxProps {
  currentUrl: string;
  isLoading: boolean;
  onNavigate: (targetUrl: string) => void;
  onGoHome?: () => void;
  onNewTab?: () => void;
  onOpenLens?: () => void;
  onOpenSearchOverlay?: () => void;
  onOpenSiteControls?: () => void;
  onSwipeTab?: (direction: 'prev' | 'next') => void;
  onOpenTabSwitcher?: () => void;
}

const SPEECH_LOCALE_MAP: Record<string, string> = {
  en: 'en-US',
  bn: 'bn-BD',
  hi: 'hi-IN',
  ar: 'ar-SA',
  es: 'es-ES',
  fr: 'fr-FR',
  pt: 'pt-BR',
  de: 'de-DE',
  zh: 'zh-CN',
  ja: 'ja-JP',
  ko: 'ko-KR',
  ru: 'ru-RU',
  tr: 'tr-TR',
  id: 'id-ID',
  ur: 'ur-PK',
  it: 'it-IT',
  vi: 'vi-VN',
  th: 'th-TH',
  nl: 'nl-NL',
  pl: 'pl-PL',
};

export const Omnibox: React.FC<OmniboxProps> = ({
  currentUrl,
  isLoading,
  onNavigate,
  onGoHome,
  onNewTab,
  onOpenLens,
  onOpenSearchOverlay,
  onOpenSiteControls,
  onSwipeTab,
  onOpenTabSwitcher,
}) => {
  const { t, tx } = useLanguage();
  const [inputValue, setInputValue] = useState(currentUrl);
  const [isFocused, setIsFocused] = useState(false);
  const [suggestions, setSuggestions] = useState<UnifiedSuggestion[]>([]);
  const [isListening, setIsListening] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState<string | null>(null);
  const [httpsOnlyActive, setHttpsOnlyActive] = useState<boolean>(
    () => getPrivacyFilterSettings().httpsOnlyMode
  );
  const [shieldActive, setShieldActive] = useState<boolean>(() => {
    const s = getPrivacyFilterSettings();
    return s.aggressiveTrackerBlocking || s.adsFiltering;
  });
  const [blockedTotal, setBlockedTotal] = useState<number>(() => {
    const st = getAdblockStats();
    return st.trackersBlocked + st.adsDestroyed;
  });
  const inputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<any>(null);
  const statusTimerRef = useRef<number | null>(null);
  const suggestAbortRef = useRef<AbortController | null>(null);
  const suggestSeqRef = useRef(0);
  const touchGestureRef = useRef<{ x: number; y: number; ts: number } | null>(null);

  useBackLayer(
    isFocused && suggestions.length > 0,
    () => {
      setIsFocused(false);
      setSuggestions([]);
      inputRef.current?.blur();
    },
    'omnibox-suggestions'
  );

  useBrowserEvent(
    'PRIVACY_SETTINGS_UPDATED',
    React.useCallback((settings) => {
      setHttpsOnlyActive(settings.httpsOnlyMode);
      setShieldActive(settings.aggressiveTrackerBlocking || settings.adsFiltering);
    }, [])
  );

  useBrowserEvent(
    'BLOCKED_STAT_UPDATED',
    React.useCallback((st) => {
      setBlockedTotal(st.trackersBlocked + st.adsDestroyed);
    }, [])
  );

  useEffect(() => {
    if (!isFocused && !isListening) {
      setInputValue(currentUrl);
    }
  }, [currentUrl, isFocused, isListening]);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.abort?.();
      } catch {}
      if (statusTimerRef.current) {
        window.clearTimeout(statusTimerRef.current);
      }
    };
  }, []);

  const showTemporaryVoiceStatus = (msg: string, duration = 2600) => {
    if (statusTimerRef.current) {
      window.clearTimeout(statusTimerRef.current);
    }
    setVoiceStatus(msg);
    statusTimerRef.current = window.setTimeout(() => {
      setVoiceStatus(null);
    }, duration);
  };

  const navigateFromQuery = (rawQuery: string) => {
    const query = rawQuery.trim();
    if (!query) return;

    let target = query;
    const lowered = query.toLowerCase();
    if (lowered === 'google' || lowered === 'google.com') {
      target = 'https://google.com';
    } else if (!query.includes('.') || query.includes(' ')) {
      target = getSanitizedSearchUrl(query);
    } else {
      if (!query.startsWith('http://') && !query.startsWith('https://')) {
        target = `https://${query}`;
      }
      try {
        const parsed = new URL(target);
        target = `${parsed.protocol}//${parsed.hostname.toLowerCase()}${
          parsed.pathname === '/' && !query.endsWith('/') ? '' : parsed.pathname
        }${parsed.search}${parsed.hash}`;
      } catch {}
    }
    onNavigate(target);
  };

  const handleToggleVoiceSearch = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (isListening && recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}
      setIsListening(false);
      setVoiceStatus(null);
      return;
    }

    const SpeechRecognitionCtor =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognitionCtor) {
      showTemporaryVoiceStatus(
        moduleTx('Voice search unavailable on this browser', 'এই ব্রাউজারে ভয়েস সার্চ সমর্থিত নয়')
      );
      return;
    }

    try {
      const recognition = new SpeechRecognitionCtor();
      const activeLang = getLanguage();
      recognition.lang = SPEECH_LOCALE_MAP[activeLang] || 'en-US';
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;
      recognition.continuous = false;

      recognition.onstart = () => {
        setIsListening(true);
        setVoiceStatus(moduleTx('Listening... Speak now', 'শুনছি... কথা বলুন'));
      };

      recognition.onresult = (event: any) => {
        let interim = '';
        let finalTranscript = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const piece = event.results[i]?.[0]?.transcript || '';
          if (event.results[i].isFinal) {
            finalTranscript += piece;
          } else {
            interim += piece;
          }
        }

        const displayTranscript = (finalTranscript || interim).trim();
        const normalizedCmd = displayTranscript.toLowerCase().replace(/[.,!?।]+$/g, '').trim();

        // Hands-free wake phrases: 'Stop', 'Go home', 'New tab'
        if (normalizedCmd === 'stop' || normalizedCmd === 'থামো' || normalizedCmd === 'বন্ধ করো') {
          try {
            recognition.stop();
          } catch {}
          setIsListening(false);
          setSuggestions([]);
          showTemporaryVoiceStatus(
            moduleTx('Voice listening stopped', 'ভয়েস কমান্ড বন্ধ করা হয়েছে')
          );
          return;
        }

        if (displayTranscript) {
          setInputValue(displayTranscript);
          setVoiceStatus(displayTranscript);
        }

        if (finalTranscript.trim()) {
          setIsListening(false);
          setSuggestions([]);
          setVoiceStatus(null);

          if (
            normalizedCmd === 'go home' ||
            normalizedCmd === 'home' ||
            normalizedCmd === 'হোম' ||
            normalizedCmd === 'হোমে যাও'
          ) {
            setInputValue('');
            onGoHome?.();
            showTemporaryVoiceStatus(
              moduleTx('Going home', 'হোম পেজে যাওয়া হচ্ছে')
            );
            return;
          }

          if (
            normalizedCmd === 'new tab' ||
            normalizedCmd === 'open new tab' ||
            normalizedCmd === 'নতুন ট্যাব'
          ) {
            setInputValue('');
            onNewTab?.();
            showTemporaryVoiceStatus(
              moduleTx('New tab opened', 'নতুন ট্যাব খোলা হয়েছে')
            );
            return;
          }

          navigateFromQuery(finalTranscript.trim());
        }
      };

      recognition.onerror = (event: any) => {
        setIsListening(false);
        const errCode = event?.error || '';
        if (errCode === 'not-allowed' || errCode === 'service-not-allowed') {
          showTemporaryVoiceStatus(
            moduleTx('Microphone permission denied', 'মাইক্রোফোন অনুমতি দিন')
          );
        } else if (errCode === 'no-speech') {
          showTemporaryVoiceStatus(
            moduleTx('No speech detected', 'কোনো কথা শোনা যায়নি')
          );
        } else {
          showTemporaryVoiceStatus(
            moduleTx('Voice search error', 'ভয়েস সার্চ ব্যর্থ হয়েছে')
          );
        }
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setIsListening(false);
      showTemporaryVoiceStatus(moduleTx('Microphone unavailable', 'মাইক্রোফোন পাওয়া যায়নি'));
    }
  };

  useEffect(() => {
    if (!isFocused) return;
    const raw = inputValue === currentUrl ? '' : inputValue;
    const trimmed = raw.trim();
    const local = getInstantLocalSuggestions(trimmed, {
      includeDirectQuery: trimmed.length > 0,
      includeEmptyTrending: trimmed.length === 0,
      maxItems: 6,
    });
    setSuggestions(local);

    if (trimmed.length < 1) {
      suggestAbortRef.current?.abort();
      return;
    }

    if (
      /\b[a-z]{3}\b/i.test(trimmed) ||
      /\b(?:to|in|tk|taka|dollar|usd|bdt|eur|inr|sar|aed|gbp|pkr|myr|sgd|jpy|cny|cad|aud|try|qar|kwd|omr|bhd|thb|idr)\b/i.test(trimmed)
    ) {
      void ensureLiveCurrencyRates(false).then((fx) => {
        if (fx && !fx.fallbackUsed) {
          const refreshedLocal = getInstantLocalSuggestions(trimmed, {
            includeDirectQuery: trimmed.length > 0,
            includeEmptyTrending: trimmed.length === 0,
            maxItems: 6,
          });
          setSuggestions((prev) =>
            mergeLocalAndLiveSuggestions(
              refreshedLocal,
              prev.filter((s) => s.source === 'web').map((s) => s.text),
              8
            )
          );
        }
      });
    }

    const seq = ++suggestSeqRef.current;
    const timer = window.setTimeout(() => {
      suggestAbortRef.current?.abort();
      const ctrl = new AbortController();
      suggestAbortRef.current = ctrl;

      fetchLiveWebSuggestions(trimmed, ctrl.signal).then((liveList) => {
        if (ctrl.signal.aborted || seq !== suggestSeqRef.current) return;
        setSuggestions(mergeLocalAndLiveSuggestions(local, liveList, 8));
      });
    }, 120);

    return () => {
      window.clearTimeout(timer);
      suggestAbortRef.current?.abort();
    };
  }, [inputValue, isFocused, currentUrl]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setInputValue(e.target.value);
  };

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const query = inputValue.trim();
    if (!query) return;

    setIsFocused(false);
    setSuggestions([]);
    if (inputRef.current) inputRef.current.blur();
    navigateFromQuery(query);
  };

  const handleSelectSuggestion = (item: UnifiedSuggestion) => {
    setIsFocused(false);
    setSuggestions([]);
    if (item.source === 'instant' && item.copyValue) {
      try {
        void navigator.clipboard?.writeText(item.copyValue);
        showTemporaryVoiceStatus(`${tx('Copied', 'কপি হয়েছে')}: ${item.copyValue}`, 2000);
      } catch {}
      setInputValue(item.copyValue);
      return;
    }
    if (item.url) {
      setInputValue(item.url);
      onNavigate(item.url);
    } else {
      setInputValue(item.text);
      navigateFromQuery(item.text);
    }
  };

  return (
    <div
      className="relative w-full z-30"
      onTouchStart={(e) => {
        const t0 = e.touches[0];
        if (t0) {
          touchGestureRef.current = { x: t0.clientX, y: t0.clientY, ts: Date.now() };
        }
      }}
      onTouchEnd={(e) => {
        const start = touchGestureRef.current;
        touchGestureRef.current = null;
        if (!start || isFocused) return;
        const t1 = e.changedTouches[0];
        if (!t1 || Date.now() - start.ts > 450) return;
        const dx = t1.clientX - start.x;
        const dy = t1.clientY - start.y;
        if (Math.abs(dx) >= 60 && Math.abs(dx) > Math.abs(dy) * 1.4) {
          onSwipeTab?.(dx < 0 ? 'next' : 'prev');
        } else if (dy >= 48 && Math.abs(dy) > Math.abs(dx) * 1.4) {
          onOpenTabSwitcher?.();
        }
      }}
    >
      <form
        role="search"
        aria-label={t('omniboxPlaceholder')}
        onSubmit={handleSubmit}
        className={`w-full flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-2xl transition-all duration-200 border ${
          isListening
            ? 'bg-rose-50 dark:bg-slate-900 border-rose-500/80 shadow-lg shadow-rose-950/20 dark:shadow-rose-950/40 ring-1 ring-rose-500/40'
            : isFocused
            ? 'bg-white dark:bg-slate-900/95 border-cyan-500 dark:border-cyan-400/80 shadow-lg shadow-cyan-950/15 dark:shadow-cyan-950/40 ring-1 ring-cyan-400/30'
            : 'bg-slate-100 dark:bg-slate-900/80 hover:bg-slate-50 dark:hover:bg-slate-900 border-slate-200 dark:border-slate-700/60 hover:border-slate-300 dark:hover:border-slate-600'
        }`}
      >
        {/* Security Indicator (Interactive Site Controls with Real-Time Event Bus State) */}
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onOpenSiteControls?.();
          }}
          aria-label={
            currentUrl.startsWith('http://')
              ? tx('Connection not encrypted, open site security controls', 'অনিরাপদ সংযোগ, সাইট নিরাপত্তা কন্ট্রোল খুলুন')
              : shieldActive
              ? tx(`Site security and shields active, ${blockedTotal} blocked`, `সাইট সুরক্ষা ও শিল্ড সক্রিয়, ${blockedTotal}টি ব্লকড`)
              : tx('Open site security controls', 'সাইট নিরাপত্তা কন্ট্রোল খুলুন')
          }
          title={
            shieldActive
              ? tx(
                  `Site security & shields active (${blockedTotal} blocked · ${httpsOnlyActive ? 'HTTPS-Only' : 'Standard'})`,
                  `সাইট সুরক্ষা ও শিল্ড সক্রিয় (${blockedTotal}টি ব্লকড · ${httpsOnlyActive ? 'শুধুমাত্র HTTPS' : 'স্ট্যান্ডার্ড'})`
                )
              : tx('Site security controls (Shields paused)', 'সাইট সুরক্ষা কন্ট্রোল (শিল্ড বিরতিতে)')
          }
          className={`flex items-center gap-1 pl-1.5 pr-2 py-1 rounded-xl transition-colors cursor-pointer shrink-0 ${
            currentUrl.startsWith('http://')
              ? 'text-amber-600 dark:text-amber-400 hover:bg-amber-100/70 dark:hover:bg-amber-950/50'
              : shieldActive
              ? 'text-cyan-700 dark:text-cyan-400 hover:bg-cyan-100/70 dark:hover:bg-cyan-950/50'
              : 'text-slate-500 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800'
          }`}
        >
          <Lock
            aria-hidden="true"
            className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${
              currentUrl.startsWith('http://')
                ? 'text-amber-600 dark:text-amber-400'
                : shieldActive
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          />
          <span className="hidden md:inline-block text-[10px] font-semibold tracking-wider">
            {currentUrl.startsWith('http://') ? 'HTTP' : httpsOnlyActive ? 'HTTPS' : 'SECURE'}
          </span>
        </button>

        {/* Omnibox Input */}
        <div
          onClick={() => {
            if (onOpenSearchOverlay && !isListening) {
              onOpenSearchOverlay();
            }
          }}
          className="relative flex-1 flex items-center min-w-0 cursor-pointer touch-manipulation"
        >
          <input
            ref={inputRef}
            type="text"
            readOnly={Boolean(onOpenSearchOverlay && !isListening)}
            aria-label={t('searchPlaceholder')}
            value={inputValue}
            onChange={handleInputChange}
            onFocus={() => {
              if (onOpenSearchOverlay && !isListening) {
                onOpenSearchOverlay();
                return;
              }
              setIsFocused(true);
              if (inputValue === currentUrl) {
                inputRef.current?.select();
              }
            }}
            onBlur={() => {
              setTimeout(() => {
                setIsFocused(false);
                setSuggestions([]);
              }, 200);
            }}
            placeholder={
              isListening
                ? tx('Listening for voice search...', 'ভয়েস সার্চের জন্য শুনছি...')
                : t('searchPlaceholder')
            }
            className="w-full bg-transparent text-xs sm:text-sm text-slate-900 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none px-1 py-0.5 font-sans selection:bg-cyan-500/30 truncate touch-manipulation"
          />
        </div>

        {/* Clear Button */}
        {inputValue && isFocused && (
          <button
            type="button"
            aria-label={tx('Clear address input', 'ঠিকানা মুছুন')}
            onClick={() => {
              setInputValue('');
              inputRef.current?.focus();
            }}
            className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-xl transition-colors touch-manipulation shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        )}

        {/* Hands-Free Voice-to-Text Search Button (Web Speech API) */}
        <button
          type="button"
          onClick={handleToggleVoiceSearch}
          title={isListening ? tx('Stop voice search', 'ভয়েস সার্চ থামান') : tx('Voice search (Hands-free)', 'ভয়েস সার্চ (হ্যান্ডস-ফ্রি)')}
          aria-label={isListening ? tx('Stop voice search', 'ভয়েস সার্চ থামান') : tx('Start voice search', 'ভয়েস সার্চ শুরু করুন')}
          aria-pressed={isListening}
          className={`w-8 h-8 flex items-center justify-center rounded-xl transition-colors shrink-0 touch-manipulation cursor-pointer ${
            isListening
              ? 'bg-rose-600 text-white animate-pulse shadow-md shadow-rose-600/40'
              : 'text-cyan-600 dark:text-cyan-400 hover:text-cyan-700 dark:hover:text-cyan-300 hover:bg-cyan-100/70 dark:hover:bg-cyan-950/40'
          }`}
        >
          {isListening ? <MicOff className="w-4 h-4" aria-hidden="true" /> : <Mic className="w-4 h-4" aria-hidden="true" />}
        </button>

        {/* Camera Lens Icon - hidden when typing */}
        {onOpenLens && !inputValue && !isListening && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenLens();
            }}
            aria-label={t('lensScan')}
            title={t('lensScan')}
            className="hidden xs:flex p-1.5 text-cyan-600 dark:text-cyan-400 hover:text-cyan-700 dark:hover:text-cyan-300 hover:bg-cyan-100/70 dark:hover:bg-cyan-950/40 rounded-xl transition-colors shrink-0 touch-manipulation cursor-pointer"
          >
            <Camera className="w-4 h-4" aria-hidden="true" />
          </button>
        )}

        {/* Quick In-App Search Navigate */}
        <button
          type="button"
          onClick={() => {
            const q = inputValue.trim();
            const target = q ? getSanitizedSearchUrl(q) : 'https://www.google.com';
            onNavigate(target);
          }}
          aria-label={tx('Search directly in app', 'অ্যাপের ভেতরে সরাসরি সার্চ করুন')}
          className="hidden sm:flex p-1.5 text-cyan-600 dark:text-cyan-400 hover:text-cyan-700 dark:hover:text-white hover:bg-cyan-100/70 dark:hover:bg-cyan-950/40 rounded-xl transition-colors shrink-0 touch-manipulation cursor-pointer"
          title={tx('In-App Search Navigation', 'ইন-অ্যাপ সার্চ নেভিগেশন')}
        >
          <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
        </button>

        {/* Secure In-App Frame Navigate / Submit button */}
        <button
          type="submit"
          aria-label={tx('Go to URL or search', 'ওয়েবসাইট বা সার্চে যান')}
          className="w-8 h-8 flex items-center justify-center text-white bg-blue-600 hover:bg-blue-500 rounded-xl transition-colors shadow-sm shrink-0 touch-manipulation active:scale-95 cursor-pointer"
          title={t('searchBtn')}
        >
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </form>

      {/* Voice Recognition Live Status Pill */}
      {voiceStatus && (
        <div
          role="status"
          aria-live="polite"
          aria-atomic="true"
          className="absolute top-full left-0 right-0 mt-1.5 px-3 py-2 rounded-xl bg-white/95 dark:bg-slate-900/95 border border-cyan-300 dark:border-cyan-500/40 shadow-xl flex items-center justify-between gap-2 z-50 backdrop-blur-md"
        >
          <div className="flex items-center gap-2 min-w-0">
            <span
              aria-hidden="true"
              className={`w-2 h-2 rounded-full shrink-0 ${
                isListening ? 'bg-rose-500 animate-ping' : 'bg-cyan-500 dark:bg-cyan-400'
              }`}
            />
            <span className="text-xs text-slate-900 dark:text-slate-100 truncate">{voiceStatus}</span>
          </div>
          {isListening && (
            <button
              type="button"
              onClick={handleToggleVoiceSearch}
              aria-label={tx('Stop voice listening', 'ভয়েস শোনা বন্ধ করুন')}
              className="text-[11px] font-semibold text-rose-600 dark:text-rose-300 hover:text-rose-700 dark:hover:text-rose-200 px-2 py-0.5 rounded-lg bg-rose-100 dark:bg-rose-950/60 shrink-0 cursor-pointer"
            >
              {tx('Stop', 'থামুন')}
            </button>
          )}
        </div>
      )}

      {/* Progress Bar */}
      {isLoading && (
        <div
          role="progressbar"
          aria-label={tx('Loading active address', 'সক্রিয় ঠিকানা লোড হচ্ছে')}
          aria-busy="true"
          className="absolute -bottom-1 left-3 right-3 h-0.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden"
        >
          <div className="h-full bg-gradient-to-r from-blue-500 via-cyan-400 to-emerald-400 w-1/3 animate-pulse rounded-full" />
        </div>
      )}

      {/* Instant Live Suggestions Dropdown */}
      {isFocused && suggestions.length > 0 && (
        <div className="absolute top-full left-0 right-0 mt-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700/80 rounded-2xl shadow-2xl overflow-hidden py-1 z-50 backdrop-blur-md divide-y divide-slate-100 dark:divide-slate-800/60 max-h-72 overflow-y-auto">
          {suggestions.map((item) => (
            <div
              key={item.id}
              role="button"
              tabIndex={0}
              onPointerDown={(e) => {
                e.preventDefault();
              }}
              onClick={() => {
                handleSelectSuggestion(item);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleSelectSuggestion(item);
                }
              }}
              className="min-h-[44px] px-3.5 py-2 hover:bg-slate-100 dark:hover:bg-cyan-950/40 text-sm text-slate-800 dark:text-slate-200 hover:text-cyan-700 dark:hover:text-cyan-300 flex items-center justify-between cursor-pointer transition-colors touch-manipulation"
            >
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                {item.source === 'instant' ? (
                  <Calculator className="w-4 h-4 text-emerald-500 dark:text-emerald-400 shrink-0" />
                ) : item.source === 'history' ? (
                  <HistoryIcon className="w-4 h-4 text-slate-400 shrink-0" />
                ) : item.source === 'bookmark' ? (
                  <Bookmark className="w-4 h-4 text-amber-500 dark:text-amber-400 shrink-0" />
                ) : item.source === 'url' ? (
                  <Globe className="w-4 h-4 text-cyan-600 dark:text-cyan-400 shrink-0" />
                ) : item.source === 'trending' ? (
                  <TrendingUp className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                ) : (
                  <Search className="w-4 h-4 text-cyan-600 dark:text-cyan-400 shrink-0" />
                )}
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs sm:text-sm font-medium">{item.text}</div>
                  {item.subtext && (
                    <div className="truncate text-[10px] text-slate-500 dark:text-slate-400">{item.subtext}</div>
                  )}
                </div>
              </div>
              <button
                type="button"
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  setInputValue(item.url || item.text);
                  inputRef.current?.focus();
                }}
                title={tx('Insert into search', 'সার্চ বক্সে বসান')}
                className="p-2 text-slate-400 hover:text-cyan-600 dark:hover:text-cyan-300 rounded-xl shrink-0 ml-1 cursor-pointer touch-manipulation"
              >
                <ArrowUpLeft className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
