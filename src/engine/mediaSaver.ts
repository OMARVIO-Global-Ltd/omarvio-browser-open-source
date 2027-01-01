/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * OMARVIO BROWSER - Real In-Browser Media Stream Inspector, Size Prober & Offline Vault Saver
 * Copyright (c) OMARVIO GLOBAL LTD.
 * Slogan: "My Phone, My Data – Why Surrender It To Others!"
 */

import { tx } from './i18n';
import { deleteOfflineBlob, saveOfflineBlob } from './offlineBlobDb';
import { notifyDownloadCaptured } from './proxy';
import { registerDownloadInAndroid } from './nativeBridge';

export interface DetectedMedia {
  id: string;
  type: 'video' | 'audio';
  title: string;
  src: string;
  duration?: number;
  format: string;
  sizeLabel?: string;
  contentType?: string;
  isDRM?: boolean;
  isDirectStream?: boolean;
}

export interface SavedDownloadItem {
  id: string;
  title: string;
  type: 'video' | 'audio' | 'pdf' | 'doc' | 'image';
  size: string;
  date: string;
  url: string;
  sourceUrl?: string;
  content?: string;
}

const STORAGE_KEY = 'omarvio_downloads_hub';

const DIRECT_AUDIO_RE = /\.(mp3|m4a|ogg|oga|wav|aac|flac|opus)($|\?)/i;
const DIRECT_VIDEO_RE = /\.(mp4|webm|m4v|mov|ogv)($|\?)/i;
const ADAPTIVE_STREAM_RE = /\.(m3u8|mpd)($|\?)/i;

export function formatBytes(bytes?: number | null): string {
  if (!bytes || !Number.isFinite(bytes) || bytes <= 0) return '';
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function isDirectPlayableMediaUrl(rawUrl: string): boolean {
  if (!rawUrl) return false;
  return DIRECT_AUDIO_RE.test(rawUrl) || DIRECT_VIDEO_RE.test(rawUrl);
}

// Detect strictly genuine direct media file URLs from the address bar (Zero fake platform URL heuristics)
export const detectRunningMedia = (currentUrl: string): DetectedMedia | null => {
  if (!currentUrl) return null;

  if (DIRECT_AUDIO_RE.test(currentUrl) || DIRECT_VIDEO_RE.test(currentUrl)) {
    const isAudio = DIRECT_AUDIO_RE.test(currentUrl);
    const ext =
      currentUrl
        .split('?')[0]
        .split('/')
        .pop()
        ?.split('.')
        .pop()
        ?.toUpperCase() || (isAudio ? 'AUDIO' : 'VIDEO');
    let cleanTitle = 'Media Stream';
    try {
      const seg = new URL(currentUrl).pathname.split('/').pop();
      if (seg) cleanTitle = decodeURIComponent(seg.replace(/\.[^.]+$/, '')).slice(0, 64) || cleanTitle;
    } catch {}
    return {
      id: `media-${Date.now()}`,
      type: isAudio ? 'audio' : 'video',
      title: cleanTitle,
      src: currentUrl,
      format: ext,
      isDRM: false,
      isDirectStream: true,
    };
  }

  if (ADAPTIVE_STREAM_RE.test(currentUrl)) {
    const isMpd = /\.mpd($|\?)/i.test(currentUrl);
    return {
      id: `stream-${Date.now()}`,
      type: 'video',
      title: isMpd ? 'DASH Adaptive Stream' : 'HLS Adaptive Stream',
      src: currentUrl,
      format: isMpd ? 'MPD (Adaptive)' : 'M3U8 (HLS)',
      isDRM: isMpd,
      isDirectStream: false,
    };
  }

  return null;
};

// Inspect real DOM <video>, <audio>, <source>, and og:video/og:audio metadata
export const inspectDomMediaStreams = (doc: Document, pageUrl: string): DetectedMedia[] => {
  const results: DetectedMedia[] = [];
  const seen = new Set<string>();
  const pageTitle = (doc.title || '').trim();

  const resolveUrl = (raw: string): string => {
    try {
      return new URL(raw, pageUrl).toString();
    } catch {
      return raw;
    }
  };

  const pushEntry = (item: DetectedMedia) => {
    if (!item.src || item.src.startsWith('blob:') || item.src.startsWith('data:')) return;
    if (seen.has(item.src)) return;
    seen.add(item.src);
    results.push(item);
  };

  try {
    doc.querySelectorAll('video, audio').forEach((el, idx) => {
      const mediaEl = el as HTMLMediaElement & { mediaKeys?: unknown };
      const isAudioEl = el.tagName.toLowerCase() === 'audio';
      const hasDrm = Boolean(mediaEl.mediaKeys);
      const sources: string[] = [];
      if (mediaEl.currentSrc) sources.push(mediaEl.currentSrc);
      if (el.getAttribute('src')) sources.push(el.getAttribute('src') || '');
      el.querySelectorAll('source[src]').forEach((s) => {
        const srcAttr = s.getAttribute('src');
        if (srcAttr) sources.push(srcAttr);
      });
      for (const rawSrc of sources) {
        const resolved = resolveUrl(rawSrc);
        const isDrmStream = hasDrm || /widevine|playready|clearkey|\.mpd($|\?)/i.test(resolved);
        const isDirect = isDirectPlayableMediaUrl(resolved);
        const extMatch = resolved.split('?')[0].match(/\.([a-z0-9]{2,5})$/i);
        const format = extMatch ? extMatch[1].toUpperCase() : isAudioEl ? 'AUDIO' : 'VIDEO';
        pushEntry({
          id: `dom-${idx}-${results.length}`,
          type: isAudioEl || DIRECT_AUDIO_RE.test(resolved) ? 'audio' : 'video',
          title: el.getAttribute('title') || el.getAttribute('aria-label') || pageTitle || `Media ${idx + 1}`,
          src: resolved,
          duration: Number.isFinite(mediaEl.duration) ? Math.round(mediaEl.duration) : undefined,
          format,
          isDRM: isDrmStream,
          isDirectStream: isDirect,
        });
      }
    });

    doc.querySelectorAll('meta[property="og:video"], meta[property="og:video:url"], meta[property="og:audio"]').forEach((m, idx) => {
      const content = m.getAttribute('content');
      if (!content) return;
      const resolved = resolveUrl(content);
      const isAudioMeta = (m.getAttribute('property') || '').includes('audio');
      const isDirect = isDirectPlayableMediaUrl(resolved);
      if (!isDirect && !ADAPTIVE_STREAM_RE.test(resolved)) return;
      pushEntry({
        id: `og-${idx}`,
        type: isAudioMeta ? 'audio' : 'video',
        title: pageTitle || 'Page Media Stream',
        src: resolved,
        format: resolved.split('?')[0].split('.').pop()?.toUpperCase() || 'STREAM',
        isDRM: /\.mpd($|\?)/i.test(resolved),
        isDirectStream: isDirect,
      });
    });
  } catch {}

  return results;
};

// Probe genuine Content-Length & Content-Type via HEAD request
export async function probeMediaStreamMeta(rawUrl: string): Promise<{
  bytes: number | null;
  sizeLabel: string;
  contentType: string;
  isDirectPlayable: boolean;
}> {
  if (!rawUrl || !/^https?:\/\//i.test(rawUrl)) {
    return { bytes: null, sizeLabel: '', contentType: '', isDirectPlayable: isDirectPlayableMediaUrl(rawUrl) };
  }

  const probe = async (target: string) => {
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const t = ctrl ? setTimeout(() => ctrl.abort(), 3500) : null;
    try {
      const res = await fetch(target, { method: 'HEAD', signal: ctrl?.signal });
      if (!res.ok) return null;
      const ct = (res.headers.get('content-type') || '').toLowerCase();
      const clRaw = res.headers.get('content-length');
      const bytes = clRaw ? parseInt(clRaw, 10) : NaN;
      return {
        bytes: Number.isFinite(bytes) && bytes > 0 ? bytes : null,
        contentType: ct,
      };
    } catch {
      return null;
    } finally {
      if (t) clearTimeout(t);
    }
  };

  const info = await probe(rawUrl);
  const ct = info?.contentType || '';
  const isMediaCt = ct.startsWith('video/') || ct.startsWith('audio/') || ct.includes('mpegurl');
  return {
    bytes: info?.bytes ?? null,
    sizeLabel: formatBytes(info?.bytes),
    contentType: ct,
    isDirectPlayable: isDirectPlayableMediaUrl(rawUrl) || (isMediaCt && !ct.includes('mpegurl')),
  };
}

// Retrieve saved downloads from local zero-knowledge storage
export const getLocalDownloads = (): SavedDownloadItem[] => {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      return Array.isArray(parsed) ? parsed : [];
    }
  } catch {}
  return [];
};

// Add item to local downloads hub
export const addLocalDownload = (item: SavedDownloadItem) => {
  const current = getLocalDownloads();
  const updated = [item, ...current.filter((i) => i.id !== item.id)];
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch {}
  return updated;
};

// Remove item from local downloads
export const removeLocalDownload = (id: string): SavedDownloadItem[] => {
  const current = getLocalDownloads();
  const target = current.find((i) => i.id === id);
  const updated = current.filter((i) => i.id !== id);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch {}
  void deleteOfflineBlob(target?.url?.startsWith('idb://') ? target.url : id);
  return updated;
};

// Save genuine audio/video stream into IndexedDB Vault + trigger device download
export const downloadMediaStream = async (
  media: DetectedMedia,
  audioOnly: boolean = false
): Promise<{ success: boolean; message: string; savedItem?: SavedDownloadItem }> => {
  if (media.isDRM || /\.mpd($|\?)/i.test(media.src)) {
    return {
      success: false,
      message: tx(
        'This media uses DRM / encrypted adaptive manifest and cannot be saved offline.',
        'এই মিডিয়াটি DRM / এনক্রিপ্টেড অ্যাডাপ্টিভ স্ট্রিম হওয়ায় অফলাইনে সংরক্ষণ করা সম্ভব নয়।'
      ),
    };
  }

  const isAdaptiveM3u8 = /\.m3u8($|\?)/i.test(media.src);
  if (isAdaptiveM3u8) {
    return {
      success: false,
      message: tx(
        'HLS (.m3u8) segmented streams must be opened directly in native player; single-file saving is available for direct MP4/WebM/MP3/M4A streams.',
        'HLS (.m3u8) সেগমেন্টেড স্ট্রিম একক ফাইলে সংরক্ষণযোগ্য নয়; সরাসরি MP4/WebM/MP3/M4A স্ট্রিম অফলাইনে সেভ করা যাবে।'
      ),
    };
  }

  if (audioOnly && media.type === 'video' && !DIRECT_AUDIO_RE.test(media.src)) {
    return {
      success: false,
      message: tx(
        'This source only exposes a direct video container without a separate audio track. Save as Video instead.',
        'এই সোর্সে আলাদা অডিও ট্র্যাক নেই—শুধুমাত্র ভিডিও স্ট্রিম রয়েছে। অনুগ্রহ করে ভিডিও হিসেবে সেভ করুন।'
      ),
    };
  }

  try {
    const extGuess =
      media.src
        .split('?')[0]
        .match(/\.([a-z0-9]{2,5})$/i)?.[1]
        ?.toLowerCase() || (audioOnly || media.type === 'audio' ? 'mp3' : 'mp4');
    const cleanBase = (media.title || 'Omarvio_Media').replace(/[^a-zA-Z0-9_\u0980-\u09FF-]+/g, '_').slice(0, 48);
    const filename = `${cleanBase}_${Date.now()}.${extGuess}`;

    const tryFetchMediaBlob = async (target: string): Promise<Blob | null> => {
      try {
        const res = await fetch(target, { mode: 'cors' });
        if (!res.ok) return null;
        const ct = (res.headers.get('content-type') || '').toLowerCase();
        if (ct.includes('text/html')) return null; // Never save HTML error/player pages as fake media!
        const blob = await res.blob();
        if (!blob || blob.size === 0 || (blob.type && blob.type.includes('text/html'))) return null;
        return blob;
      } catch {
        return null;
      }
    };

    const blob = await tryFetchMediaBlob(media.src);

    if (!blob) {
      return {
        success: false,
        message: tx(
          'Source stream is protected or unavailable for direct file fetch. Open direct media link to stream.',
          'সোর্স স্ট্রিমটি সরাসরি ফাইল ডাউনলোডের অনুমতি দিচ্ছে না অথবা HTML প্লেয়ার পেজ—সরাসরি মিডিয়া লিংক পাওয়া যায়নি।'
        ),
      };
    }

    const itemId = `dl-media-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const persisted = await saveOfflineBlob(itemId, blob);
    const objectUrl = URL.createObjectURL(blob);
    const storedUrl = persisted ? `idb://${itemId}` : objectUrl;
    const realSize = formatBytes(blob.size) || `${Math.max(1, Math.round(blob.size / 1024))} KB`;

    const savedItem: SavedDownloadItem = {
      id: itemId,
      title: filename,
      type: audioOnly || media.type === 'audio' || blob.type.startsWith('audio/') ? 'audio' : 'video',
      size: realSize,
      date: tx('Today (In-App)', 'আজকে (ইন-অ্যাপ)'),
      url: storedUrl,
      sourceUrl: media.src,
    };

    addLocalDownload(savedItem);
    notifyDownloadCaptured(savedItem);
    registerDownloadInAndroid(media.src, filename, savedItem.type);

    try {
      const a = document.createElement('a');
      a.href = objectUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch {}

    return {
      success: true,
      message: tx(
        `Saved (${realSize}) to OMARVIO Offline Vault: ${filename}`,
        `ওমারভিও অফলাইন ভল্টে সংরক্ষিত হয়েছে (${realSize}): ${filename}`
      ),
      savedItem,
    };
  } catch (err: any) {
    return {
      success: false,
      message: tx(
        `Media save failed: ${err?.message || 'Unable to fetch media stream'}`,
        `মিডিয়া সংরক্ষণ ব্যর্থ: ${err?.message || 'মিডিয়া স্ট্রিম ফেচ করা যায়নি'}`
      ),
    };
  }
};
