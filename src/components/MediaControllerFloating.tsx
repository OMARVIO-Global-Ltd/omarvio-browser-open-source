/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Music,
  Video,
  X,
  Volume2,
  Timer,
  Gauge,
  BookOpen,
  Pause,
  Play,
  Square,
  Loader2,
  SkipBack,
  SkipForward,
} from 'lucide-react';
import { ModernDownloadIcon } from './icons/ModernIcons';
import { DetectedMedia, downloadMediaStream, probeMediaStreamMeta } from '../engine/mediaSaver';
import { OmarvioPlatformBridge } from '../engine/platformBridge';
import type { MediaControlOptions } from '../engine/contentScripts';
import { updateLockScreenMediaSession, clearLockScreenMediaSession } from '../engine/media';
import { extractReadableArticleFromDocument, extractReadableArticleFromHtml } from '../engine/readerExtractor';
import { useLanguage } from '../engine/i18n';

interface MediaControllerFloatingProps {
  media: DetectedMedia | null;
  pageUrl?: string;
  pageTitle?: string;
  onClose: () => void;
  onToast: (msg: string) => void;
  onSleepTimerExpire?: () => void;
}

type ReadAloudState = 'idle' | 'loading' | 'speaking' | 'paused';

const SPEED_OPTIONS = [0.5, 1, 1.5, 2, 3, 4];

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

function pickBestSpeechVoice(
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

function isElementVisibleInDom(el: Element | null): boolean {
  if (!el) return false;
  if (el.closest('[aria-hidden="true"]')) return false;
  let curr: HTMLElement | null = el as HTMLElement;
  while (curr) {
    if (curr.style?.display === 'none') return false;
    try {
      if (window.getComputedStyle(curr).display === 'none') return false;
    } catch {}
    curr = curr.parentElement;
  }
  return true;
}

async function extractCurrentWebpageNarration(
  pageUrl?: string,
  pageTitle?: string,
  mediaTitle?: string
): Promise<{ title: string; text: string }> {
  // 1. Desktop Electron WebContentsView extraction (on-device, zero network overhead)
  try {
    if (typeof window !== 'undefined' && typeof window.OmarvioDesktop?.getActivePageText === 'function') {
      const desktopPage = await window.OmarvioDesktop.getActivePageText();
      const desktopText = (desktopPage?.text || '').trim();
      if (desktopText.length >= 24) {
        return {
          title: (desktopPage.title || pageTitle || '').trim(),
          text: desktopText,
        };
      }
    }
  } catch {}

  // 2. Active visible same-origin iframe document in main viewport
  if (typeof document !== 'undefined') {
    const scope = document.querySelector('main[role="main"]') || document;
    const iframes = Array.from(scope.querySelectorAll('iframe'));
    for (const frame of iframes) {
      if (!isElementVisibleInDom(frame)) continue;
      try {
        const doc = frame.contentDocument;
        if (!doc || !doc.body) continue;
        const targetUrl = doc.URL || pageUrl || '';
        const extracted = extractReadableArticleFromDocument(doc, targetUrl);
        if (extracted && extracted.content.trim().length >= 40) {
          return {
            title: extracted.title || pageTitle || '',
            text: extracted.content.trim(),
          };
        }
        const rawText = (doc.body.innerText || '')
          .replace(/\n{3,}/g, '\n\n')
          .trim()
          .slice(0, 18000);
        if (rawText.length >= 24) {
          return {
            title: doc.title?.trim() || pageTitle || '',
            text: rawText,
          };
        }
      } catch {
        // Cross-origin frame — continue to next strategy
      }
    }

    // 3. Active visible non-iframe webpage/reader content in main viewport (excluding floating controller)
    const mainEl = document.querySelector('main[role="main"]');
    if (mainEl) {
      const clone = mainEl.cloneNode(true) as HTMLElement;
      clone
        .querySelectorAll(
          '[data-media-controller="true"], [aria-hidden="true"], nav, header, footer, script, style, noscript, iframe'
        )
        .forEach((node) => node.remove());
      const preferred =
        (clone.querySelector('article, [role="article"]') as HTMLElement | null) || clone;
      const domText = (preferred.innerText || preferred.textContent || '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 18000);
      if (domText.length >= 30) {
        return {
          title: pageTitle || '',
          text: domText,
        };
      }
    }
  }

  // 4. Web preview direct CORS fetch fallback when running on Web runtime (Zero-Server, no proxy)
  const isNativeShell =
    typeof window !== 'undefined' &&
    Boolean(window.OmarvioAndroid || window.OmarvioDesktop);
  if (!isNativeShell && pageUrl && /^https?:\/\//i.test(pageUrl)) {
    try {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 5000);
      const res = await fetch(pageUrl, { mode: 'cors', signal: controller.signal });
      window.clearTimeout(timeout);
      if (res.ok) {
        const html = await res.text();
        const extracted = extractReadableArticleFromHtml(html, pageUrl);
        if (extracted && extracted.content.trim().length >= 24) {
          return {
            title: (extracted.title || pageTitle || '').trim(),
            text: extracted.content.trim(),
          };
        }
      }
    } catch {}
  }

  // 5. Minimal fallback using page metadata if page body is sandboxed/unavailable
  const fallbackTitle = (pageTitle || mediaTitle || '').trim();
  return {
    title: fallbackTitle,
    text: fallbackTitle,
  };
}

export const MediaControllerFloating: React.FC<MediaControllerFloatingProps> = ({
  media,
  pageUrl,
  pageTitle,
  onClose,
  onToast,
  onSleepTimerExpire,
}) => {
  const { t, tx } = useLanguage();
  const [pureAudioMode, setPureAudioMode] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [showProBar, setShowProBar] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [volumeBoostPct, setVolumeBoostPct] = useState(100);
  const [sleepRemainingSec, setSleepRemainingSec] = useState<number>(0);
  const [readAloudState, setReadAloudState] = useState<ReadAloudState>('idle');
  const [liveStreams, setLiveStreams] = useState<DetectedMedia[]>([]);
  const [activeStreamIdx, setActiveStreamIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [probedMeta, setProbedMeta] = useState<{ sizeLabel: string; contentType: string; isDirectPlayable: boolean } | null>(null);

  const wakeLockRef = useRef<WakeLockSentinel | null>(null);
  const voicesRef = useRef<SpeechSynthesisVoice[]>([]);
  const speechSessionRef = useRef(0);

  const releaseWakeLock = useCallback(async () => {
    const sentinel = wakeLockRef.current;
    wakeLockRef.current = null;
    if (sentinel && !sentinel.released) {
      try {
        await sentinel.release();
      } catch {}
    }
  }, []);

  const stopReadAloud = useCallback(() => {
    speechSessionRef.current += 1;
    setReadAloudState('idle');
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {}
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const synth = window.speechSynthesis;
    const syncVoices = () => {
      try {
        const list = synth.getVoices();
        if (list && list.length > 0) {
          voicesRef.current = list;
        }
      } catch {}
    };
    syncVoices();
    synth.addEventListener?.('voiceschanged', syncVoices);
    return () => {
      synth.removeEventListener?.('voiceschanged', syncVoices);
    };
  }, []);

  const hasActiveMedia = Boolean(media);
  const mediaId = media?.id ?? '';
  const mediaSrc = media?.src ?? '';

  useEffect(() => {
    if (!hasActiveMedia) {
      void releaseWakeLock();
      stopReadAloud();
      return;
    }

    if (typeof navigator === 'undefined' || !('wakeLock' in navigator) || typeof navigator.wakeLock?.request !== 'function') {
      return;
    }

    let cancelled = false;

    const handleSentinelRelease = (event: Event) => {
      if (wakeLockRef.current === event.target) {
        wakeLockRef.current = null;
      }
    };

    const acquireWakeLock = async () => {
      if (cancelled || document.visibilityState !== 'visible') return;
      if (wakeLockRef.current && !wakeLockRef.current.released) return;

      try {
        const sentinel = await navigator.wakeLock.request('screen');
        if (cancelled) {
          if (!sentinel.released) {
            await sentinel.release().catch(() => {});
          }
          return;
        }
        wakeLockRef.current = sentinel;
        sentinel.addEventListener('release', handleSentinelRelease, { once: true });
      } catch {
        // Silently ignore if OS battery saver, permissions policy, or lifecycle rejects wake lock
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void acquireWakeLock();
      }
    };

    void acquireWakeLock();
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      void releaseWakeLock();
      stopReadAloud();
    };
  }, [hasActiveMedia, mediaId, mediaSrc, releaseWakeLock, stopReadAloud]);

  useEffect(() => {
    if (!hasActiveMedia) {
      setLiveStreams([]);
      setActiveStreamIdx(0);
      setProbedMeta(null);
      return;
    }
    let cancelled = false;
    void OmarvioPlatformBridge.getActiveMediaStreams().then((streams) => {
      if (cancelled) return;
      if (Array.isArray(streams) && streams.length > 0) {
        setLiveStreams(streams);
        setActiveStreamIdx(0);
      } else {
        setLiveStreams([]);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [hasActiveMedia, mediaId, mediaSrc, pageUrl]);

  const effectiveMedia = (liveStreams.length > 0 ? liveStreams[activeStreamIdx % liveStreams.length] : null) || media;
  const effectiveSrc = effectiveMedia?.src || '';

  useEffect(() => {
    if (!effectiveSrc || !/^https?:\/\//i.test(effectiveSrc)) {
      setProbedMeta(null);
      return;
    }
    let cancelled = false;
    void probeMediaStreamMeta(effectiveSrc).then((meta) => {
      if (!cancelled) {
        setProbedMeta({
          sizeLabel: meta.sizeLabel,
          contentType: meta.contentType,
          isDirectPlayable: meta.isDirectPlayable,
        });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [effectiveSrc]);

  const applyLocalDomMediaAdjustments = useCallback(
    (
      speed: number,
      boostPct: number,
      extraControl: Omit<MediaControlOptions, 'rate' | 'gain'> = {}
    ) => {
      const gainLevel = Math.max(1, Math.min(2.5, boostPct / 100));
      try {
        const els = document.querySelectorAll<HTMLMediaElement>('video, audio');
        els.forEach((el) => {
          el.playbackRate = speed;
          try {
            const AC = window.AudioContext || (window as any).webkitAudioContext;
            if (AC && !(el as any).__omarvioGainNode) {
              const ctx = new AC();
              const src = ctx.createMediaElementSource(el);
              const gain = ctx.createGain();
              src.connect(gain);
              gain.connect(ctx.destination);
              (el as any).__omarvioCtx = ctx;
              (el as any).__omarvioGainNode = gain;
            }
            if ((el as any).__omarvioGainNode) {
              if ((el as any).__omarvioCtx?.state === 'suspended' && extraControl.action !== 'stop') {
                void (el as any).__omarvioCtx.resume();
              }
              (el as any).__omarvioGainNode.gain.value = gainLevel;
            }
          } catch {}
          if (extraControl.action === 'play') {
            try {
              void el.play();
            } catch {}
          } else if (extraControl.action === 'pause' || extraControl.action === 'stop') {
            try {
              el.pause();
              if (extraControl.action === 'stop' && (el as any).__omarvioCtx?.state === 'running') {
                void (el as any).__omarvioCtx.suspend();
              }
            } catch {}
          } else if (extraControl.action === 'toggle') {
            try {
              if (el.paused) void el.play();
              else el.pause();
            } catch {}
          } else if (extraControl.action === 'seek' && extraControl.seekDeltaSec) {
            try {
              el.currentTime = Math.max(0, (el.currentTime || 0) + extraControl.seekDeltaSec);
            } catch {}
          }
        });
        if (typeof (window as any).__omarvioSetMediaControls === 'function') {
          (window as any).__omarvioSetMediaControls(speed, gainLevel, extraControl);
        }
      } catch {}
      OmarvioPlatformBridge.controlActiveMedia({
        rate: speed,
        gain: gainLevel,
        ...extraControl,
      });
    },
    []
  );

  const stopMediaPlayback = useCallback(
    (showFeedback = true) => {
      setIsPlaying(false);
      setSleepRemainingSec(0);
      applyLocalDomMediaAdjustments(playbackSpeed, volumeBoostPct, { action: 'stop' });
      clearLockScreenMediaSession();
      stopReadAloud();
      void releaseWakeLock();
      if (showFeedback) {
        onToast(tx('Media playback stopped.', 'মিডিয়া প্লেব্যাক বন্ধ করা হয়েছে।'));
      }
    },
    [
      applyLocalDomMediaAdjustments,
      playbackSpeed,
      volumeBoostPct,
      stopReadAloud,
      releaseWakeLock,
      onToast,
      tx,
    ]
  );

  useEffect(() => {
    if (!hasActiveMedia || !effectiveMedia) return;
    const checkDomPlaying = () => {
      try {
        const list = Array.from(document.querySelectorAll<HTMLMediaElement>('video, audio'));
        if (list.length > 0) {
          setIsPlaying(list.some((el) => !el.paused && !el.ended));
        }
      } catch {}
    };
    const onMediaPlay = () => setIsPlaying(true);
    const onMediaPauseOrEnd = () => {
      try {
        const list = Array.from(document.querySelectorAll<HTMLMediaElement>('video, audio'));
        if (list.length === 0 || !list.some((el) => !el.paused && !el.ended)) {
          setIsPlaying(false);
        }
      } catch {
        setIsPlaying(false);
      }
    };
    checkDomPlaying();
    document.addEventListener('play', onMediaPlay, true);
    document.addEventListener('playing', onMediaPlay, true);
    document.addEventListener('pause', onMediaPauseOrEnd, true);
    document.addEventListener('ended', onMediaPauseOrEnd, true);
    return () => {
      document.removeEventListener('play', onMediaPlay, true);
      document.removeEventListener('playing', onMediaPlay, true);
      document.removeEventListener('pause', onMediaPauseOrEnd, true);
      document.removeEventListener('ended', onMediaPauseOrEnd, true);
    };
  }, [hasActiveMedia, effectiveMedia?.id, effectiveMedia?.src]);

  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!hasActiveMedia || !effectiveMedia) return;
    updateLockScreenMediaSession({
      title: effectiveMedia.title,
      artist: 'OMARVIO Ad-Free Stream',
      album: pureAudioMode
        ? 'Pure Audio Mode · Background Playback'
        : 'My Phone, My Data',
      playbackState: isPlaying ? 'playing' : 'paused',
      onPlay: () => {
        setIsPlaying(true);
        applyLocalDomMediaAdjustments(playbackSpeed, volumeBoostPct, { action: 'play' });
      },
      onPause: () => {
        setIsPlaying(false);
        applyLocalDomMediaAdjustments(playbackSpeed, volumeBoostPct, { action: 'pause' });
      },
      onStop: () => {
        stopMediaPlayback(false);
        onCloseRef.current();
      },
      onSeekTo: (details) => {
        if (typeof details.seekTime !== 'number' || !Number.isFinite(details.seekTime)) return;
        try {
          const list = Array.from(document.querySelectorAll<HTMLMediaElement>('video, audio'));
          const active = list.find((el) => !el.paused && !el.ended) || list[0];
          if (active) {
            const delta = details.seekTime - (active.currentTime || 0);
            active.currentTime = Math.max(0, details.seekTime);
            OmarvioPlatformBridge.controlActiveMedia({
              action: 'seek',
              seekDeltaSec: delta,
            });
          }
        } catch {}
      },
    });
  }, [
    hasActiveMedia,
    effectiveMedia?.id,
    effectiveMedia?.title,
    pureAudioMode,
    isPlaying,
    playbackSpeed,
    volumeBoostPct,
    applyLocalDomMediaAdjustments,
    stopMediaPlayback,
  ]);

  useEffect(() => {
    if (sleepRemainingSec <= 0) return;
    const timer = window.setTimeout(() => {
      if (sleepRemainingSec <= 1) {
        stopMediaPlayback(false);
        onSleepTimerExpire?.();
        onToast(tx('Sleep Timer expired — media paused & tab put to sleep.', 'স্লিপ টাইমার শেষ — মিডিয়া বিরতিতে।'));
      } else {
        setSleepRemainingSec((prev) => Math.max(0, prev - 1));
      }
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [sleepRemainingSec, stopMediaPlayback, onSleepTimerExpire, onToast, tx]);

  if (!media || !effectiveMedia) return null;

  const handleSpeedCycle = () => {
    const idx = SPEED_OPTIONS.indexOf(playbackSpeed);
    const next = SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length];
    setPlaybackSpeed(next);
    applyLocalDomMediaAdjustments(next, volumeBoostPct);
    onToast(tx(`Playback speed: ${next}x`, `প্লেব্যাক গতি: ${next}x`));
  };

  const handleBoostChange = (pct: number) => {
    setVolumeBoostPct(pct);
    applyLocalDomMediaAdjustments(playbackSpeed, pct);
  };

  const handleTogglePlayback = () => {
    const next = !isPlaying;
    setIsPlaying(next);
    applyLocalDomMediaAdjustments(playbackSpeed, volumeBoostPct, {
      action: next ? 'play' : 'pause',
    });
  };

  const handleSeekDelta = (deltaSec: number) => {
    applyLocalDomMediaAdjustments(playbackSpeed, volumeBoostPct, {
      action: 'seek',
      seekDeltaSec: deltaSec,
    });
    onToast(deltaSec < 0 ? tx('Rewind 10s', '১০ সেকেন্ড পেছনে') : tx('Forward 10s', '১০ সেকেন্ড সামনে'));
  };

  const handleSleepToggle = () => {
    const presetsMin = [0, 15, 30, 60];
    const currentMin = Math.ceil(sleepRemainingSec / 60);
    const nextMin = presetsMin.find((m) => m > currentMin) ?? 0;
    setSleepRemainingSec(nextMin * 60);
    onToast(
      nextMin > 0
        ? tx(`Sleep Timer armed for ${nextMin}m`, `স্লিপ টাইমার ${nextMin} মিনিটের জন্য চালু`)
        : tx('Sleep Timer cancelled', 'স্লিপ টাইমার বাতিল')
    );
  };

  const handleDownloadVideo = async () => {
    setIsDownloading(true);
    const res = await downloadMediaStream(effectiveMedia, false);
    setIsDownloading(false);
    onToast(res.message);
  };

  const handleDownloadAudio = async () => {
    setIsDownloading(true);
    const res = await downloadMediaStream(effectiveMedia, true);
    setIsDownloading(false);
    onToast(res.message);
  };

  const handleTogglePureAudio = () => {
    const nextState = !pureAudioMode;
    setPureAudioMode(nextState);
    applyLocalDomMediaAdjustments(playbackSpeed, volumeBoostPct, { pureAudio: nextState });
    updateLockScreenMediaSession({
      title: effectiveMedia.title,
      artist: 'OMARVIO Ad-Free Stream',
      album: 'Pure Audio Mode · Background Playback',
    });
    onToast(
      nextState
        ? tx(
            'Pure Audio Mode Active: Video visuals hidden & background playback enabled.',
            'পিওর অডিও মোড চালু: ভিডিও ডিসপ্লে বন্ধ ও ব্যাকগ্রাউন্ড প্লেব্যাক সক্রিয় হয়েছে।'
          )
        : tx('Video display restored.', 'ভিডিও ডিসপ্লে পুনরায় চালু হয়েছে।')
    );
  };

  const handleReadAloud = async () => {
    if (
      typeof window === 'undefined' ||
      !('speechSynthesis' in window) ||
      typeof SpeechSynthesisUtterance === 'undefined'
    ) {
      onToast(
        tx(
          'Web Speech API is unavailable in this browser.',
          'এই ব্রাউজারে ওয়েব স্পিচ API পাওয়া যায়নি।'
        )
      );
      return;
    }

    const synth = window.speechSynthesis;

    if (readAloudState === 'loading') {
      stopReadAloud();
      return;
    }

    if (readAloudState === 'speaking') {
      try {
        synth.pause();
        setReadAloudState('paused');
      } catch {
        stopReadAloud();
      }
      return;
    }

    if (readAloudState === 'paused') {
      try {
        synth.resume();
        setReadAloudState('speaking');
      } catch {
        stopReadAloud();
      }
      return;
    }

    const sessionId = ++speechSessionRef.current;
    setReadAloudState('loading');

    const extracted = await extractCurrentWebpageNarration(pageUrl, pageTitle, media.title);
    if (speechSessionRef.current !== sessionId) return;

    const cleanTitle = extracted.title.trim();
    const cleanBody = extracted.text.trim();
    const fullNarration =
      cleanTitle && cleanBody && !cleanBody.startsWith(cleanTitle)
        ? `${cleanTitle}. ${cleanBody}`
        : cleanBody || cleanTitle;

    const chunks = splitIntoSpeechChunks(fullNarration);
    if (chunks.length === 0) {
      setReadAloudState('idle');
      onToast(
        tx(
          'No readable webpage text found to narrate.',
          'পড়ে শোনানোর মতো ওয়েবপেজ টেক্সট পাওয়া যায়নি।'
        )
      );
      return;
    }

    try {
      synth.cancel();
    } catch {}

    let chunkIndex = 0;
    const rate = Math.max(0.5, Math.min(2.5, playbackSpeed));

    const speakNext = () => {
      if (speechSessionRef.current !== sessionId) return;
      if (chunkIndex >= chunks.length) {
        setReadAloudState('idle');
        onToast(tx('Finished reading webpage aloud.', 'ওয়েবপেজ পড়া সম্পন্ন হয়েছে।'));
        return;
      }

      const chunkText = chunks[chunkIndex++];
      const utterance = new SpeechSynthesisUtterance(chunkText);
      const isBengali = /[\u0980-\u09FF]/.test(chunkText);
      const lang = isBengali ? 'bn-BD' : 'en-US';
      utterance.lang = lang;
      utterance.rate = rate;

      const bestVoice = pickBestSpeechVoice(voicesRef.current, lang);
      if (bestVoice) utterance.voice = bestVoice;

      utterance.onstart = () => {
        if (speechSessionRef.current !== sessionId) return;
        setReadAloudState('speaking');
      };

      utterance.onend = () => {
        if (speechSessionRef.current !== sessionId) return;
        speakNext();
      };

      utterance.onerror = (event: SpeechSynthesisErrorEvent) => {
        if (speechSessionRef.current !== sessionId) return;
        if (event?.error === 'interrupted' || event?.error === 'canceled') return;
        if (chunkIndex < chunks.length) {
          speakNext();
        } else {
          setReadAloudState('idle');
        }
      };

      try {
        synth.speak(utterance);
      } catch {
        setReadAloudState('idle');
      }
    };

    setReadAloudState('speaking');
    onToast(tx('Reading webpage aloud...', 'ওয়েবপেজ পড়ে শোনানো হচ্ছে...'));
    speakNext();
  };

  const handleCloseController = () => {
    stopReadAloud();
    void releaseWakeLock();
    onClose();
  };

  const sleepBadge =
    sleepRemainingSec > 0
      ? `${Math.floor(sleepRemainingSec / 60)}:${String(sleepRemainingSec % 60).padStart(2, '0')}`
      : 'Off';

  return (
    <div
      data-media-controller="true"
      className="absolute bottom-3 left-2 right-2 sm:left-auto sm:right-4 z-40 bg-white/95 dark:bg-slate-900/95 [.omarvio-oled_&]:bg-black/95 border border-slate-200 dark:border-cyan-500/40 [.omarvio-oled_&]:border-neutral-800 rounded-2xl p-2.5 shadow-2xl dark:shadow-cyan-950/40 backdrop-blur-md flex flex-col gap-2 select-none animate-fadeIn text-slate-900 dark:text-slate-100"
    >
      <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-blue-600 to-cyan-600 flex items-center justify-center text-white shrink-0 shadow-sm">
            {pureAudioMode ? <Music className="w-4 h-4" /> : <Video className="w-4 h-4" />}
          </div>

          <div className="flex flex-col min-w-0 pr-1 flex-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate max-w-[140px] sm:max-w-[180px]">
                {effectiveMedia.title}
              </span>
              {liveStreams.length > 1 && (
                <button
                  type="button"
                  onClick={() => setActiveStreamIdx((i) => (i + 1) % liveStreams.length)}
                  className="text-[10px] font-bold text-cyan-700 dark:text-cyan-300 hover:underline tabular-nums cursor-pointer shrink-0"
                  title={tx('Switch detected media stream', 'পরবর্তী মিডিয়া স্ট্রিমে যান')}
                >
                  {(activeStreamIdx % liveStreams.length) + 1}/{liveStreams.length}
                </button>
              )}
            </div>
            <span className="text-[10px] text-emerald-700 dark:text-emerald-400 font-medium truncate tabular-nums">
              {effectiveMedia.format}
              {probedMeta?.sizeLabel || effectiveMedia.sizeLabel
                ? ` · ${probedMeta?.sizeLabel || effectiveMedia.sizeLabel}`
                : ''}
              {effectiveMedia.isDRM ? ` · ${tx('DRM Protected', 'DRM সুরক্ষিত')}` : ''}
              {` · ${volumeBoostPct}% · ${playbackSpeed}x`}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1 shrink-0 sm:pl-1 sm:border-l border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => handleSeekDelta(-10)}
            title={tx('Rewind 10s', '১০ সেকেন্ড পেছনে')}
            aria-label={tx('Rewind 10 seconds', '১০ সেকেন্ড পেছনে যান')}
            className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <SkipBack className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={handleTogglePlayback}
            title={isPlaying ? tx('Pause media', 'বিরতি') : tx('Play media', 'চালান')}
            aria-label={isPlaying ? tx('Pause media', 'বিরতি') : tx('Play media', 'চালান')}
            className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white cursor-pointer"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            onClick={() => stopMediaPlayback(true)}
            title={tx('Stop media playback', 'মিডিয়া প্লেব্যাক বন্ধ করুন')}
            aria-label={tx('Stop media playback', 'মিডিয়া প্লেব্যাক বন্ধ করুন')}
            className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-xl bg-rose-600/90 hover:bg-rose-500 text-white cursor-pointer"
          >
            <Square className="w-3 h-3 fill-current" />
          </button>

          <button
            type="button"
            onClick={() => handleSeekDelta(10)}
            title={tx('Forward 10s', '১০ সেকেন্ড সামনে')}
            aria-label={tx('Forward 10 seconds', '১০ সেকেন্ড সামনে যান')}
            className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <SkipForward className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setShowProBar((p) => !p)}
            title={tx('Speed, 250% Boost & Sleep Timer', 'গতি, ২৫০% সাউন্ড ও স্লিপ টাইমার')}
            className={`min-h-[34px] px-2 py-1.5 rounded-xl font-bold text-[11px] flex items-center gap-1 cursor-pointer tabular-nums ${
              showProBar
                ? 'bg-cyan-600 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-cyan-700 dark:text-cyan-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            <Gauge className="w-3.5 h-3.5" />
            <span>{playbackSpeed}x</span>
          </button>

          <button
            type="button"
            onClick={() => void handleReadAloud()}
            aria-label={tx('Read Aloud', 'পড়ে শোনান')}
            aria-pressed={readAloudState === 'speaking' || readAloudState === 'paused'}
            title={tx('Read current webpage aloud (Web Speech API)', 'বর্তমান ওয়েবপেজ পড়ে শোনান')}
            className={`min-h-[34px] flex items-center gap-1 px-2.5 py-1.5 rounded-xl font-bold text-[11px] transition-all cursor-pointer ${
              readAloudState !== 'idle'
                ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-950/30'
                : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-indigo-700 dark:text-indigo-300 hover:text-indigo-900 dark:hover:text-white'
            }`}
          >
            {readAloudState === 'loading' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : readAloudState === 'speaking' ? (
              <Pause className="w-3.5 h-3.5" />
            ) : readAloudState === 'paused' ? (
              <Play className="w-3.5 h-3.5" />
            ) : (
              <BookOpen className="w-3.5 h-3.5" />
            )}
            <span>
              {readAloudState === 'loading'
                ? tx('Loading...', 'লোড হচ্ছে...')
                : readAloudState === 'speaking'
                  ? tx('Pause', 'বিরতি')
                  : readAloudState === 'paused'
                    ? tx('Resume', 'চালান')
                    : tx('Read Aloud', 'পড়ে শোনান')}
            </span>
          </button>

          {readAloudState !== 'idle' && (
            <button
              type="button"
              onClick={stopReadAloud}
              aria-label={tx('Stop Read Aloud', 'পড়ে শোনানো বন্ধ করুন')}
              title={tx('Stop Read Aloud', 'পড়ে শোনানো বন্ধ করুন')}
              className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-xl bg-rose-600 hover:bg-rose-500 text-white transition-colors cursor-pointer"
            >
              <Square className="w-3.5 h-3.5 fill-current" />
            </button>
          )}

          <button
            type="button"
            onClick={handleTogglePureAudio}
            title={tx('Toggle Pure Audio Mode (90% Data Saver)', 'পিওর অডিও মোড চালু/বন্ধ করুন (৯০% ডেটা সাশ্রয়)')}
            className={`min-h-[34px] flex items-center gap-1 px-2.5 py-1.5 rounded-xl font-bold text-[11px] transition-all cursor-pointer ${
              pureAudioMode
                ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-950/30'
                : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Music className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t('audioOnly')}</span>
          </button>

          <button
            type="button"
            onClick={pureAudioMode ? handleDownloadAudio : handleDownloadVideo}
            disabled={isDownloading}
            title={pureAudioMode ? tx('Save MP3 Audio', 'MP3 অডিও সংরক্ষণ করুন') : tx('Save MP4 Video', 'MP4 ভিডিও সংরক্ষণ করুন')}
            className="min-h-[34px] flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-[11px] transition-all shadow-sm active:scale-95 cursor-pointer"
          >
            <ModernDownloadIcon className="w-3.5 h-3.5" />
            <span>{t('save')}</span>
          </button>

          <button
            type="button"
            onClick={handleCloseController}
            className="min-w-[34px] min-h-[34px] flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            title={t('close')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {showProBar && (
        <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-700 dark:text-slate-300">
          <button
            type="button"
            onClick={handleSpeedCycle}
            className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-cyan-700 dark:text-cyan-300 font-semibold flex items-center gap-1 cursor-pointer"
          >
            <Gauge className="w-3.5 h-3.5" />
            <span>{tx('Speed', 'গতি')}: {playbackSpeed}x</span>
          </button>

          <label className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800/80 px-2 py-1 rounded-lg">
            <Volume2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <input
              type="range"
              min={100}
              max={250}
              step={10}
              value={volumeBoostPct}
              onChange={(e) => handleBoostChange(Number(e.target.value))}
              className="w-20 accent-cyan-600 dark:accent-cyan-400 cursor-pointer"
            />
            <span className="font-mono text-emerald-700 dark:text-emerald-300 w-10 tabular-nums">{volumeBoostPct}%</span>
          </label>

          <button
            type="button"
            onClick={handleSleepToggle}
            className={`px-2 py-1 rounded-lg font-semibold flex items-center gap-1 cursor-pointer ${
              sleepRemainingSec > 0
                ? 'bg-amber-50 dark:bg-amber-600/30 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-500/40'
                : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300'
            }`}
          >
            <Timer className="w-3.5 h-3.5" />
            <span>{tx('Sleep', 'স্লিপ')}: {sleepBadge}</span>
          </button>
        </div>
      )}
    </div>
  );
};
