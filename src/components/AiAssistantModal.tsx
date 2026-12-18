/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * OMARVIO BROWSER - Instant AI Mode, Local On-Device AI & Complete World AI Hub
 * Includes:
 * 1. Built-in Zero-Cloudflare Instant AI & Local On-Device AI (Gemini Nano, Local Ollama, Offline Knowledge)
 * 2. Complete Directory of 12 World AI Platforms (ChatGPT, Gemini, Duck.ai, Claude, DeepSeek, Grok, Perplexity, Copilot, Meta AI, Mistral, Qwen, HuggingChat)
 * 3. Native shell opens via WebView/WebContentsView directly; Web PWA opens via real <a target="_blank"> links (no proxy errors)
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  Sparkles,
  X,
  Mic,
  MicOff,
  BookOpen,
  Volume2,
  Square,
  Copy,
  Loader2,
  AlertCircle,
  ExternalLink,
  Cpu,
  Globe,
} from 'lucide-react';
import { ModernSendIcon } from './icons/ModernIcons';
import {
  ActiveAiModelId,
  AiRoutingPreference,
  BUILTIN_AND_LOCAL_AI_MODELS,
  DIRECT_AI_WEB_ENGINES,
  detectLocalAiCapabilities,
  getSavedAiSettings,
  normalizeActiveAiModelId,
  runOmarvioAiChat,
  speakTextOutLoud,
  stopSpeakingOutLoud,
} from '../engine/aiClient';
import { getLanguage, tx as moduleTx, useLanguage } from '../engine/i18n';
import { isAndroidNativeShell, isDesktopNativeShell } from '../engine/nativeBridge';

interface AiAssistantModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUrl?: string;
  onNavigate: (url: string) => void;
  onToast: (msg: string) => void;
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

export const AiAssistantModal: React.FC<AiAssistantModalProps> = ({
  isOpen,
  onClose,
  currentUrl = '',
  onNavigate,
  onToast,
}) => {
  const { lang, t, tx } = useLanguage();
  const [prompt, setPrompt] = useState('');
  const [selectedModel, setSelectedModel] = useState<ActiveAiModelId>(() => getSavedAiSettings().model);
  const [routingPref, setRoutingPref] = useState<AiRoutingPreference>(
    () => getSavedAiSettings().routingPreference
  );
  const [ollamaUrl, setOllamaUrl] = useState<string>(() => getSavedAiSettings().ollamaUrl);
  const [ollamaModel, setOllamaModel] = useState<string>(() => getSavedAiSettings().ollamaModel);
  const [localCaps, setLocalCaps] = useState<{
    browserNanoSupported: boolean;
    ollamaAvailable: boolean;
    ollamaModels: string[];
  }>({ browserNanoSupported: false, ollamaAvailable: false, ollamaModels: [] });

  const [aiCategoryFilter, setAiCategoryFilter] = useState<'all' | 'flagship' | 'private' | 'search' | 'open'>('all');
  const [isLoading, setIsLoading] = useState(false);
  const [responseText, setResponseText] = useState('');
  const [responseMeta, setResponseMeta] = useState('');
  const [responseEngineSource, setResponseEngineSource] = useState('');
  const [errorText, setErrorText] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);

  const recognitionRef = useRef<any>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const isNativeContainer = isAndroidNativeShell() || isDesktopNativeShell();

  useEffect(() => {
    if (isOpen) {
      const saved = getSavedAiSettings();
      setSelectedModel(saved.model);
      setRoutingPref(saved.routingPreference);
      setOllamaUrl(saved.ollamaUrl);
      setOllamaModel(saved.ollamaModel);
      detectLocalAiCapabilities().then((caps) => {
        setLocalCaps(caps);
        if (!saved.ollamaModel && caps.ollamaModels.length > 0) {
          setOllamaModel(caps.ollamaModels[0]);
        }
      });
    } else {
      try {
        recognitionRef.current?.stop?.();
      } catch {}
      stopSpeakingOutLoud();
      setIsListening(false);
      setIsSpeaking(false);
    }
  }, [isOpen]);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.abort?.();
      } catch {}
      abortControllerRef.current?.abort();
      stopSpeakingOutLoud();
    };
  }, []);

  if (!isOpen) return null;

  const handleSelectModel = (modelId: ActiveAiModelId) => {
    const normalized = normalizeActiveAiModelId(modelId);
    setSelectedModel(normalized);
    try {
      localStorage.setItem('omarvio_ai_model', normalized);
    } catch {}
  };

  const handleToggleRouting = () => {
    const next: AiRoutingPreference =
      routingPref === 'direct-first' ? 'edge-first' : 'direct-first';
    setRoutingPref(next);
    try {
      localStorage.setItem('omarvio_ai_routing', next);
    } catch {}
    onToast(
      next === 'direct-first'
        ? moduleTx('Direct AI Engine active (Zero Cloudflare Limit)', 'Direct AI Engine সক্রিয় (Zero Cloudflare Limit)')
        : moduleTx('Edge AI Fallback mode active', 'Edge AI Fallback মোড সক্রিয়')
    );
  };

  const handleSaveOllamaConfig = (nextUrl: string, nextModel: string) => {
    setOllamaUrl(nextUrl);
    setOllamaModel(nextModel);
    try {
      localStorage.setItem('omarvio_ollama_url', nextUrl.trim() || 'http://127.0.0.1:11434');
      localStorage.setItem('omarvio_ollama_model', nextModel.trim());
    } catch {}
  };

  const handleAsk = async (customPrompt?: string, pageContext?: string) => {
    const q = (customPrompt ?? prompt).trim();
    if (!q || isLoading) return;
    stopSpeakingOutLoud();
    setIsSpeaking(false);
    setIsLoading(true);
    setErrorText(null);

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const saved = getSavedAiSettings();
      const res = await runOmarvioAiChat({
        prompt: q,
        model: selectedModel,
        reasoningLevel: saved.reasoningLevel,
        autoTranslateBn: saved.autoTranslateBn,
        sanitizePrompt: saved.sanitizePrompt,
        routingPreference: routingPref,
        ollamaModel: ollamaModel || saved.ollamaModel,
        pageUrl: pageContext ? currentUrl : undefined,
        pageContext,
        signal: controller.signal,
      });
      setResponseText(res.text);
      setResponseMeta(res.modelUsed);
      setResponseEngineSource(res.engineSource);
    } catch (err) {
      setResponseText('');
      setErrorText(
        err instanceof Error
          ? err.message
          : moduleTx('Failed to fetch AI response.', 'AI উত্তর আনতে সমস্যা হয়েছে।')
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleSummarizePage = async () => {
    if (!currentUrl || isLoading) return;
    const summaryPrompt =
      prompt.trim() ||
      moduleTx(
        'Summarize the key points of this webpage clearly and concisely.',
        'এই ওয়েবপেজটির মূল বিষয়বস্তু সহজ বাংলায় সংক্ষেপে বুঝিয়ে দাও।'
      );
    setPrompt(summaryPrompt);
    let extractedContext = '';
    try {
      const textRes = await fetch(currentUrl, { mode: 'cors' }).catch(() => null);
      if (textRes && textRes.ok) {
        const html = await textRes.text();
        extractedContext = html
          .replace(/<script[\s\S]*?<\/script>/gi, ' ')
          .replace(/<style[\s\S]*?<\/style>/gi, ' ')
          .replace(/<[^>]+>/g, ' ')
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 7000);
      }
    } catch {}
    await handleAsk(summaryPrompt, extractedContext || currentUrl);
  };

  const handleVoicePrompt = () => {
    if (isListening) {
      try {
        recognitionRef.current?.stop?.();
      } catch {}
      setIsListening(false);
      return;
    }
    const SpeechCtor =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechCtor) {
      onToast(moduleTx('Voice input is not supported on this browser', 'এই ব্রাউজারে ভয়েস ইনপুট সমর্থিত নয়'));
      return;
    }
    try {
      const rec = new SpeechCtor();
      rec.continuous = false;
      rec.interimResults = false;
      rec.lang = SPEECH_LOCALE_MAP[getLanguage()] || 'en-US';
      rec.onstart = () => setIsListening(true);
      rec.onresult = (event: any) => {
        const spoken = String(event?.results?.[0]?.[0]?.transcript || '').trim();
        if (spoken) setPrompt(spoken);
        setIsListening(false);
      };
      rec.onerror = () => {
        setIsListening(false);
        onToast(moduleTx('Speech not detected, please try again', 'ভয়েস শনাক্ত হয়নি, আবার চেষ্টা করুন'));
      };
      rec.onend = () => setIsListening(false);
      recognitionRef.current = rec;
      rec.start();
    } catch {
      setIsListening(false);
    }
  };

  const handleToggleSpeak = () => {
    if (isSpeaking) {
      stopSpeakingOutLoud();
      setIsSpeaking(false);
      return;
    }
    if (!responseText.trim()) return;
    const ok = speakTextOutLoud(responseText, () => setIsSpeaking(false));
    if (ok) {
      setIsSpeaking(true);
    } else {
      onToast(moduleTx('Text-to-Speech output unavailable on this device', 'এই ডিভাইসে ভয়েস আউটপুট (TTS) পাওয়া যায়নি'));
    }
  };

  const handleCloseModal = () => {
    stopSpeakingOutLoud();
    setIsSpeaking(false);
    onClose();
  };

  const formatEngineSourceLabel = (src: string) => {
    switch (src) {
      case 'direct':
        return 'Direct Free Engine';
      case 'edge':
        return 'Workers AI Edge';
      case 'local-nano':
        return 'Device Nano AI';
      case 'local-ollama':
        return 'Local Ollama';
      case 'knowledge':
        return 'Offline Knowledge';
      default:
        return '';
    }
  };

  const visibleWorldAis =
    aiCategoryFilter === 'all'
      ? DIRECT_AI_WEB_ENGINES
      : DIRECT_AI_WEB_ENGINES.filter((e) => e.category === aiCategoryFilter);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/50 dark:bg-black/75 backdrop-blur-sm animate-fadeIn touch-manipulation"
      onClick={handleCloseModal}
    >
      <div
        className="w-full max-w-lg max-h-[92vh] flex flex-col rounded-3xl bg-white dark:bg-[#141824] [.omarvio-oled_&]:bg-black border border-slate-200 dark:border-[#1e3a5f] [.omarvio-oled_&]:border-neutral-800 shadow-2xl overflow-hidden text-slate-900 dark:text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800/80 [.omarvio-oled_&]:border-neutral-800 bg-slate-50 dark:bg-[#0f1420] [.omarvio-oled_&]:bg-neutral-950 gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-cyan-50 dark:bg-cyan-500/15 border border-cyan-200 dark:border-cyan-400/35 flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5 text-cyan-600 dark:text-cyan-300" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white truncate">OMARVIO Universal AI &amp; Local AI</h2>
              <button
                type="button"
                onClick={handleToggleRouting}
                className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:text-emerald-800 dark:hover:text-emerald-300 text-left cursor-pointer"
              >
                {routingPref === 'direct-first'
                  ? 'Direct + Local AI (Zero Cloudflare Limit)'
                  : 'Cloudflare Edge Fallback Mode'}
              </button>
            </div>
          </div>
          <button
            type="button"
            onClick={handleCloseModal}
            aria-label={t('close')}
            className="min-w-[44px] min-h-[44px] -mr-2 rounded-xl flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3.5">
          {/* Built-in & Local On-Device AI Models */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-400 font-semibold gap-2 flex-wrap">
              <span className="flex items-center gap-1">
                <Cpu className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
                <span>{tx('Built-in & Local AI Engines:', 'বিল্ট-ইন ও লোকাল AI ইঞ্জিন:')}</span>
              </span>
              <span className="text-[10px] text-emerald-700 dark:text-emerald-300">
                {localCaps.ollamaAvailable
                  ? tx(`Ollama Active (${localCaps.ollamaModels.length})`, `Ollama চালু (${localCaps.ollamaModels.length})`)
                  : localCaps.browserNanoSupported
                  ? tx('Device Nano Ready', 'Device Nano প্রস্তুত')
                  : tx('Direct + Wiki Ready', 'Direct + Wiki প্রস্তুত')}
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {BUILTIN_AND_LOCAL_AI_MODELS.map((m) => {
                const selected = selectedModel === m.id;
                const isLocal = m.group === 'local';
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => handleSelectModel(m.id)}
                    title={lang === 'bn' ? m.descriptionBn : m.descriptionEn}
                    className={`min-h-[34px] px-2.5 py-1 rounded-xl text-[11px] font-bold transition-colors cursor-pointer flex items-center gap-1 ${
                      selected
                        ? 'bg-cyan-600 dark:bg-cyan-400 text-white dark:text-slate-950 shadow-sm'
                        : isLocal
                        ? 'bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-200 hover:bg-emerald-100 dark:hover:bg-emerald-900/60'
                        : 'bg-slate-100 dark:bg-slate-800/90 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    <span>{lang === 'bn' ? (m.nameBn || m.name) : m.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Local Ollama Endpoint Configuration when Local Ollama is selected */}
          {selectedModel === 'local-ollama' && (
            <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-500/30 space-y-2 text-[11px]">
              <div className="flex items-center justify-between text-emerald-800 dark:text-emerald-200 font-semibold">
                <span>{tx('Offline PC Ollama Server Setup', 'অফলাইন PC Ollama সার্ভার সেটআপ')}</span>
                <span className="inline-flex items-center gap-1.5 font-mono text-[10px] text-emerald-700 dark:text-emerald-400">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      localCaps.ollamaAvailable ? 'bg-emerald-500 dark:bg-emerald-400' : 'bg-slate-400 dark:bg-slate-500'
                    }`}
                  />
                  <span>
                    {localCaps.ollamaAvailable
                      ? tx('Connected', 'সংযুক্ত')
                      : tx('Offline local', 'লোকাল চলমান নয়')}
                  </span>
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                <input
                  type="text"
                  value={ollamaUrl}
                  onChange={(e) => handleSaveOllamaConfig(e.target.value, ollamaModel)}
                  placeholder="http://127.0.0.1:11434"
                  className="bg-white dark:bg-[#090d18] [.omarvio-oled_&]:bg-black border border-slate-300 dark:border-slate-700 rounded-lg px-2 py-1.5 text-[11px] text-slate-900 dark:text-slate-100 outline-none focus:border-emerald-500 dark:focus:border-emerald-400"
                />
                {localCaps.ollamaModels.length > 0 ? (
                  <select
                    value={ollamaModel}
                    onChange={(e) => handleSaveOllamaConfig(ollamaUrl, e.target.value)}
                    className="bg-white dark:bg-[#090d18] [.omarvio-oled_&]:bg-black border border-slate-300 dark:border-slate-700 rounded-lg px-2 py-1.5 text-[11px] text-slate-900 dark:text-slate-100 outline-none focus:border-emerald-500 dark:focus:border-emerald-400"
                  >
                    {localCaps.ollamaModels.map((om) => (
                      <option key={om} value={om}>
                        {om}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    value={ollamaModel}
                    onChange={(e) => handleSaveOllamaConfig(ollamaUrl, e.target.value)}
                    placeholder={tx('Model (e.g. llama3.2, qwen2.5)', 'মডেল (যেমন: llama3.2, qwen2.5)')}
                    className="bg-white dark:bg-[#090d18] [.omarvio-oled_&]:bg-black border border-slate-300 dark:border-slate-700 rounded-lg px-2 py-1.5 text-[11px] text-slate-900 dark:text-slate-100 outline-none focus:border-emerald-500 dark:focus:border-emerald-400"
                  />
                )}
              </div>
            </div>
          )}

          {/* Summarize Active Webpage (when browsing) */}
          {currentUrl && (
            <button
              type="button"
              disabled={isLoading}
              onClick={handleSummarizePage}
              className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-cyan-50 dark:bg-[#0c2338] hover:bg-cyan-100 dark:hover:bg-[#10304d] disabled:opacity-50 border border-cyan-200 dark:border-cyan-500/40 flex items-center gap-2 text-xs font-semibold text-cyan-800 dark:text-cyan-200 cursor-pointer transition-colors"
            >
              <BookOpen className="w-4 h-4 text-cyan-600 dark:text-cyan-400 shrink-0" />
              <span className="truncate">
                {tx('Summarize current page (AI Read)', 'বর্তমান পেজ সারসংক্ষেপ করুন (AI Read)')}
              </span>
            </button>
          )}

          {/* Prompt Input Form + Voice Mic */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleAsk();
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-2xl bg-slate-100 dark:bg-[#0b0f1a] [.omarvio-oled_&]:bg-neutral-950 border border-slate-300 dark:border-slate-700 focus-within:border-cyan-500 dark:focus-within:border-cyan-400"
          >
            <input
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder={
                isListening
                  ? tx('Listening... Speak now', 'কথা বলুন (শুনছি...)')
                  : tx('Ask any question or use voice...', 'যেকোনো প্রশ্ন লিখুন বা মুখে বলুন...')
              }
              className="flex-1 min-w-0 bg-transparent text-xs sm:text-sm text-slate-900 dark:text-white placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none py-2"
            />
            <button
              type="button"
              onClick={handleVoicePrompt}
              aria-label={tx('Voice prompt', 'ভয়েস ইনপুট')}
              className={`min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                isListening
                  ? 'bg-rose-600 text-white animate-pulse'
                  : 'text-cyan-600 dark:text-cyan-400 hover:bg-slate-200 dark:hover:bg-slate-800'
              }`}
            >
              {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>
            <button
              type="submit"
              disabled={isLoading || !prompt.trim()}
              aria-label={tx('Send prompt', 'প্রশ্ন পাঠান')}
              className="min-w-[40px] min-h-[40px] rounded-xl bg-cyan-600 dark:bg-cyan-500 hover:bg-cyan-500 dark:hover:bg-cyan-400 disabled:bg-slate-300 dark:disabled:bg-slate-700 text-white dark:text-slate-950 flex items-center justify-center transition-all active:scale-95 cursor-pointer shrink-0"
            >
              {isLoading ? (
                <Loader2 className="w-4 h-4 animate-spin text-white dark:text-slate-200" />
              ) : (
                <ModernSendIcon className="w-4 h-4" />
              )}
            </button>
          </form>

          {/* Loading Bar */}
          {isLoading && (
            <div className="flex items-center gap-2 text-xs text-cyan-700 dark:text-cyan-300 px-1">
              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
              <span>{tx('Generating AI response...', 'AI উত্তর তৈরি করছে...')}</span>
            </div>
          )}

          {/* Error Box */}
          {!isLoading && errorText && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-500/40 text-xs text-rose-700 dark:text-rose-200 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
              <span className="leading-relaxed">{errorText}</span>
            </div>
          )}

          {/* AI Response Card with Voice Readout + Copy */}
          {!isLoading && !errorText && responseText && (
            <div className="p-3 rounded-2xl bg-slate-50 dark:bg-[#0f172a] [.omarvio-oled_&]:bg-neutral-950 border border-slate-200 dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-200 dark:border-slate-800/80">
                <span className="text-[10px] font-bold text-cyan-700 dark:text-cyan-400 truncate">
                  {responseMeta || selectedModel}
                  {responseEngineSource ? ` · ${formatEngineSourceLabel(responseEngineSource)}` : ''}
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={handleToggleSpeak}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                      isSpeaking
                        ? 'bg-rose-100 dark:bg-rose-900 text-rose-700 dark:text-rose-200'
                        : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-transparent hover:bg-slate-100 dark:hover:bg-slate-700 text-emerald-700 dark:text-emerald-300'
                    }`}
                  >
                    {isSpeaking ? (
                      <>
                        <Square className="w-3 h-3" />
                        <span>{tx('Stop', 'থামান')}</span>
                      </>
                    ) : (
                      <>
                        <Volume2 className="w-3.5 h-3.5" />
                        <span>{tx('Listen', 'শুনুন')}</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(responseText);
                      onToast(t('copiedLabel'));
                    }}
                    title={t('copyLinkBtn')}
                    className="p-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-transparent hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div className="text-xs sm:text-sm text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-wrap select-text max-h-56 overflow-y-auto">
                {responseText}
              </div>
            </div>
          )}

          {/* Complete World AI Platforms Directory (12 Platforms — 0 Cloudflare Quota, 100% Working) */}
          <div className="pt-2.5 border-t border-slate-200 dark:border-slate-800/80 space-y-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <p className="text-[11px] font-bold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
                <span>
                  {tx(
                    `Global AI Platforms (${DIRECT_AI_WEB_ENGINES.length})`,
                    `বিশ্বের সব AI প্ল্যাটফর্ম (${DIRECT_AI_WEB_ENGINES.length}টি)`
                  )}
                </span>
              </p>
              <div className="flex items-center gap-1 text-[10px] flex-wrap">
                {[
                  { id: 'all', label: t('catAll') },
                  { id: 'flagship', label: tx('Flagship', 'শীর্ষ') },
                  { id: 'private', label: tx('Private', 'প্রাইভেট') },
                  { id: 'search', label: t('searchBtn') },
                  { id: 'open', label: tx('Open', 'ওপেন') },
                ].map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setAiCategoryFilter(cat.id as any)}
                    className={`px-2 py-0.5 rounded-lg font-semibold cursor-pointer transition-colors ${
                      aiCategoryFilter === cat.id
                        ? 'bg-cyan-50 dark:bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 border border-cyan-300 dark:border-cyan-500/40'
                        : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
              {visibleWorldAis.map((eng) => {
                const targetUrl = eng.buildUrl(prompt.trim());
                const desc = lang === 'bn' ? eng.descriptionBn : eng.descriptionEn;
                if (isNativeContainer) {
                  return (
                    <button
                      key={eng.id}
                      type="button"
                      onClick={() => {
                        handleCloseModal();
                        onNavigate(targetUrl);
                      }}
                      title={desc}
                      className="min-h-[42px] px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 [.omarvio-oled_&]:bg-neutral-950 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700/80 text-left flex items-center justify-between gap-1.5 cursor-pointer transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-cyan-800 dark:text-cyan-200 truncate">{eng.name}</div>
                        <div className="text-[9px] text-slate-500 dark:text-slate-400 truncate">{eng.badge}</div>
                      </div>
                      <ExternalLink className="w-3 h-3 text-slate-400 shrink-0" />
                    </button>
                  );
                }
                return (
                  <a
                    key={eng.id}
                    href={targetUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={desc}
                    className="min-h-[42px] px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-900 [.omarvio-oled_&]:bg-neutral-950 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700/80 text-left flex items-center justify-between gap-1.5 cursor-pointer transition-colors no-underline"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-cyan-800 dark:text-cyan-200 truncate">{eng.name}</div>
                      <div className="text-[9px] text-slate-500 dark:text-slate-400 truncate">{eng.badge}</div>
                    </div>
                    <ExternalLink className="w-3 h-3 text-slate-400 shrink-0" />
                  </a>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
