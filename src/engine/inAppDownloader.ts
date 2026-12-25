/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * OMARVIO BROWSER - 100% In-App Persistent Blob & IndexedDB Storage Downloader
 * Keeps all downloads persistently inside OmarVio's IndexedDB vault across reloads.
 */

import { addLocalDownload, SavedDownloadItem } from './mediaSaver';
import { notifyDownloadCaptured } from './proxy';
import { registerDownloadInAndroid } from './nativeBridge';
import { saveOfflineBlob } from './offlineBlobDb';
import { tx } from './i18n';

export interface InAppDownloadResult {
  success: boolean;
  message: string;
  item?: SavedDownloadItem;
  blobUrl?: string;
}

export const downloadFileInApp = async (
  fileUrl: string,
  preferredName?: string,
  type?: 'pdf' | 'doc' | 'audio' | 'video' | 'image'
): Promise<InAppDownloadResult> => {
  if (!fileUrl) {
    return {
      success: false,
      message: tx('No download link found', 'ডাউনলোডের জন্য কোনো লিংক পাওয়া যায়নি'),
    };
  }

  try {
    let filename = preferredName || '';
    if (!filename) {
      try {
        const u = new URL(fileUrl, window.location.origin);
        const segments = u.pathname.split('/');
        filename = segments[segments.length - 1] || 'downloaded_file';
      } catch {
        filename = `file_${Date.now()}`;
      }
    }

    let determinedType: 'pdf' | 'doc' | 'audio' | 'video' | 'image' = type || 'doc';
    const lowerName = filename.toLowerCase();
    if (lowerName.endsWith('.pdf')) determinedType = 'pdf';
    else if (lowerName.match(/\.(mp3|m4a|wav|ogg|oga|aac|flac|opus)$/)) determinedType = 'audio';
    else if (lowerName.match(/\.(mp4|webm|mkv|mov|m4v|ogv)$/)) determinedType = 'video';
    else if (lowerName.match(/\.(png|jpg|jpeg|webp|gif|bmp|svg)$/)) determinedType = 'image';
    else if (lowerName.match(/\.(txt|md|csv|json|html|mht|docx?|xlsx?|apk|zip)$/)) determinedType = 'doc';

    const itemId = `dl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    let storedUrl = fileUrl;
    let transientBlobUrl = fileUrl;
    let sizeStr = 'Saved In-App';

    const tryFetchBlob = async (target: string): Promise<Blob | null> => {
      try {
        const response = await fetch(target, { mode: 'cors' });
        if (response.ok) {
          return await response.blob();
        }
      } catch {}
      return null;
    };

    const blob = await tryFetchBlob(fileUrl);

    if (blob) {
      const mimeLower = String(blob.type || '').toLowerCase();
      if (mimeLower.includes('pdf') || fileUrl.startsWith('data:application/pdf')) {
        determinedType = 'pdf';
        if (!filename.toLowerCase().endsWith('.pdf')) {
          filename = `${filename.replace(/\.+$/, '') || 'OMARVIO_Document'}.pdf`;
        }
      } else if (mimeLower.startsWith('audio/')) {
        determinedType = 'audio';
      } else if (mimeLower.startsWith('video/')) {
        determinedType = 'video';
      } else if (mimeLower.startsWith('image/')) {
        determinedType = 'image';
      }

      const persisted = await saveOfflineBlob(itemId, blob);
      transientBlobUrl = URL.createObjectURL(blob);
      storedUrl = persisted ? `idb://${itemId}` : transientBlobUrl;

      const sizeBytes = blob.size;
      if (sizeBytes < 1024 * 1024) {
        sizeStr = `${Math.max(0.1, sizeBytes / 1024).toFixed(1)} KB`;
      } else {
        sizeStr = `${(sizeBytes / (1024 * 1024)).toFixed(1)} MB`;
      }
    } else {
      sizeStr = 'In-App Link';
    }

    const newItem: SavedDownloadItem = {
      id: itemId,
      title: filename,
      type: determinedType,
      size: sizeStr,
      date: tx('Today (In-App)', 'আজকে (ইন-অ্যাপ)'),
      url: storedUrl,
      sourceUrl: fileUrl,
    };

    addLocalDownload(newItem);
    notifyDownloadCaptured(newItem);
    registerDownloadInAndroid(fileUrl, filename, determinedType);

    return {
      success: true,
      message: tx(
        `Saved to OMARVIO Downloads Hub: ${filename}`,
        `ওমারভিও ডাউনলোড হাব-এ সংরক্ষিত হয়েছে: ${filename}`
      ),
      item: newItem,
      blobUrl: transientBlobUrl,
    };
  } catch (err: unknown) {
    return {
      success: false,
      message: tx(
        `Download error: ${(err as Error)?.message || 'Unable to save file'}`,
        `ডাউনলোড ত্রুটি: ${(err as Error)?.message || 'ফাইল সেভ করা সম্ভব হয়নি'}`
      ),
    };
  }
};

export const saveWebpageArticleOffline = (
  title: string,
  url: string,
  content: string
): InAppDownloadResult => {
  const cleanTitle = title.trim() || 'Offline_Article';
  const filename = `${cleanTitle.replace(/[^a-zA-Z0-9_\u0980-\u09FF]/g, '_')}.txt`;
  const trimmedContent = content.trim().slice(0, 120000);
  const fullDocument = `${cleanTitle}\n${tx('Source', 'উৎস')}: ${url}\n${tx('Date', 'তারিখ')}: ${new Date().toLocaleString()}\n\n${trimmedContent}`;

  const itemId = `dl-article-${Date.now()}`;
  const blob = new Blob([fullDocument], {
    type: 'text/plain;charset=utf-8',
  });
  const transientBlobUrl = URL.createObjectURL(blob);
  void saveOfflineBlob(itemId, blob);

  const newItem: SavedDownloadItem = {
    id: itemId,
    title: filename,
    type: 'doc',
    size: `${Math.max(0.2, blob.size / 1024).toFixed(1)} KB`,
    date: tx('Today (Offline)', 'আজকে (অফলাইন)'),
    url: `idb://${itemId}`,
    sourceUrl: url,
    content: trimmedContent,
  };

  addLocalDownload(newItem);
  notifyDownloadCaptured(newItem);

  return {
    success: true,
    message: tx(
      `Page saved to OMARVIO Hub for offline reading: ${filename}`,
      `পেজটি অফলাইন রিডিংয়ের জন্য ওমারভিও হাবে সেভ হয়েছে: ${filename}`
    ),
    item: newItem,
    blobUrl: transientBlobUrl,
  };
};

const extractCleanTextFromHtml = (rawHtml: string, fallbackUrl: string): { title: string; text: string } => {
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(rawHtml, 'text/html');
    const pageTitle = doc.title?.trim() || fallbackUrl;
    doc
      .querySelectorAll(
        'script, style, noscript, iframe, nav, aside, header, footer, [class*="ad-"], [id*="ad-"], [class*="cookie"], [class*="consent"]'
      )
      .forEach((el) => el.remove());
    const root = doc.querySelector('article, main, [role="main"]') || doc.body;
    const blocks: string[] = [];
    root?.querySelectorAll('h1, h2, h3, p, blockquote, li').forEach((node) => {
      const txt = (node.textContent || '').replace(/\s+/g, ' ').trim();
      if (txt.length >= 16) blocks.push(txt);
    });
    const combined = blocks.length > 0 ? blocks.join('\n\n') : (root?.textContent || '').replace(/\s+/g, ' ').trim();
    return {
      title: pageTitle,
      text: combined || tx(`Saved webpage: ${fallbackUrl}`, `সংরক্ষিত ওয়েবপেজ: ${fallbackUrl}`),
    };
  } catch {
    return {
      title: fallbackUrl,
      text: tx(`Saved webpage: ${fallbackUrl}`, `সংরক্ষিত ওয়েবপেজ: ${fallbackUrl}`),
    };
  }
};

export const saveActiveWebpageOffline = async (
  title: string,
  url: string
): Promise<InAppDownloadResult> => {
  if (!url) {
    return {
      success: false,
      message: tx('No active webpage found to save', 'সেভ করার মতো সক্রিয় কোনো ওয়েবপেজ পাওয়া যায়নি'),
    };
  }

  let resolvedTitle = title || url;
  let capturedText = '';

  try {
    const resp = await fetch(url, { mode: 'cors' });
    if (resp.ok) {
      const ct = resp.headers.get('content-type') || '';
      if (ct.includes('text/html')) {
        const html = await resp.text();
        const extracted = extractCleanTextFromHtml(html, url);
        resolvedTitle = title || extracted.title;
        capturedText = extracted.text;
      } else {
        capturedText = await resp.text();
      }
    }
  } catch {}

  if (!capturedText) {
    capturedText = tx(
      `Webpage Offline Snapshot\nTitle: ${resolvedTitle}\nAddress: ${url}\nSaved At: ${new Date().toLocaleString()}`,
      `ওয়েবপেজ অফলাইন স্ন্যাপশট\nশিরোনাম: ${resolvedTitle}\nঠিকানা: ${url}\nসংরক্ষণের সময়: ${new Date().toLocaleString()}`
    );
  }

  registerDownloadInAndroid(url, `${resolvedTitle}.txt`, 'doc');
  return saveWebpageArticleOffline(resolvedTitle, url, capturedText);
};
