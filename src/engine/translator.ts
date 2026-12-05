/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { LanguageCode, tx } from './i18n';

export interface TranslateLanguageOption {
  code: string;
  label: string;
  nativeLabel: string;
}

export const TRANSLATE_LANGUAGES: TranslateLanguageOption[] = [
  { code: 'original', label: 'Original', nativeLabel: 'Original' },
  { code: 'bn', label: 'Bengali', nativeLabel: 'বাংলা' },
  { code: 'en', label: 'English', nativeLabel: 'English' },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी' },
  { code: 'ar', label: 'Arabic', nativeLabel: 'العربية' },
  { code: 'ur', label: 'Urdu', nativeLabel: 'اردو' },
  { code: 'es', label: 'Spanish', nativeLabel: 'Español' },
  { code: 'fr', label: 'French', nativeLabel: 'Français' },
];

const originalNodeTextMap = new WeakMap<Text, string>();

export async function translateTextSnippet(
  text: string,
  targetLang: string
): Promise<string> {
  const clean = text.trim();
  if (!clean || targetLang === 'original') return text;

  try {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(
      targetLang
    )}&dt=t&q=${encodeURIComponent(clean.slice(0, 4500))}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (Array.isArray(data) && Array.isArray(data[0])) {
      const joined = data[0]
        .map((seg: unknown) => (Array.isArray(seg) && typeof seg[0] === 'string' ? seg[0] : ''))
        .join('');
      if (joined.trim()) return joined;
    }
  } catch {
    // Fallback to MyMemory free public API
    try {
      const mmUrl = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(
        clean.slice(0, 500)
      )}&langpair=en|${encodeURIComponent(targetLang)}`;
      const r2 = await fetch(mmUrl);
      if (r2.ok) {
        const d2 = await r2.json();
        const t = d2?.responseData?.translatedText;
        if (typeof t === 'string' && t.trim()) return t;
      }
    } catch {}
  }
  return text;
}

export async function translateTextBlocks(
  blocks: string[],
  targetLang: string
): Promise<string[]> {
  if (targetLang === 'original') return blocks;
  const results = [...blocks];
  const sep = '\n[[OMARVIO_SEG]]\n';

  let i = 0;
  while (i < blocks.length) {
    const batch: number[] = [];
    let charLen = 0;
    while (i < blocks.length && batch.length < 8 && charLen < 2800) {
      batch.push(i);
      charLen += blocks[i].length + sep.length;
      i++;
    }
    const combined = batch.map((idx) => blocks[idx]).join(sep);
    const translated = await translateTextSnippet(combined, targetLang);
    const parts = translated.split(/\s*\[\[OMARVIO_SEG\]\]\s*/);
    if (parts.length === batch.length) {
      batch.forEach((idx, pos) => {
        if (parts[pos]?.trim()) results[idx] = parts[pos].trim();
      });
    } else {
      for (const idx of batch) {
        results[idx] = await translateTextSnippet(blocks[idx], targetLang);
      }
    }
  }
  return results;
}

export async function translateDocumentInPlace(
  doc: Document,
  targetLang: string
): Promise<number> {
  if (!doc || !doc.body) return 0;

  const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const parent = node.parentElement;
      if (!parent) return NodeFilter.FILTER_REJECT;
      const tag = parent.tagName;
      if (
        tag === 'SCRIPT' ||
        tag === 'STYLE' ||
        tag === 'NOSCRIPT' ||
        tag === 'CODE' ||
        tag === 'PRE' ||
        tag === 'TEXTAREA' ||
        tag === 'INPUT' ||
        tag === 'SVG'
      ) {
        return NodeFilter.FILTER_REJECT;
      }
      const val = node.nodeValue || '';
      if (val.trim().length < 2) return NodeFilter.FILTER_SKIP;
      return NodeFilter.FILTER_ACCEPT;
    },
  });

  const nodes: Text[] = [];
  let current: Node | null = walker.nextNode();
  while (current && nodes.length < 260) {
    nodes.push(current as Text);
    current = walker.nextNode();
  }

  if (targetLang === 'original') {
    let restored = 0;
    for (const n of nodes) {
      const orig = originalNodeTextMap.get(n);
      if (orig !== undefined) {
        n.nodeValue = orig;
        restored++;
      }
    }
    return restored;
  }

  for (const n of nodes) {
    if (!originalNodeTextMap.has(n)) {
      originalNodeTextMap.set(n, n.nodeValue || '');
    }
  }

  const originals = nodes.map((n) => originalNodeTextMap.get(n) || n.nodeValue || '');
  const translated = await translateTextBlocks(originals, targetLang);

  let changed = 0;
  nodes.forEach((n, idx) => {
    if (translated[idx] && translated[idx] !== n.nodeValue) {
      n.nodeValue = translated[idx];
      changed++;
    }
  });
  return changed;
}

// Client-Side in-browser DOM translation engine script injected into the viewport
export const getTranslateScript = (targetLanguage: LanguageCode): string => {
  return `
    (function() {
      var targetLang = "${targetLanguage}";
      var notice = document.createElement('div');
      notice.style.position = 'fixed';
      notice.style.top = '10px';
      notice.style.left = '50%';
      notice.style.transform = 'translateX(-50%)';
      notice.style.backgroundColor = '#0b1329';
      notice.style.color = '#38bdf8';
      notice.style.padding = '8px 16px';
      notice.style.borderRadius = '16px';
      notice.style.border = '1px solid #0284c7';
      notice.style.fontFamily = 'sans-serif';
      notice.style.fontSize = '12px';
      notice.style.fontWeight = 'bold';
      notice.style.boxShadow = '0 10px 25px rgba(0,0,0,0.5)';
      notice.style.zIndex = '999999';
      notice.innerText = 'OMARVIO Translator: ' + targetLang.toUpperCase();
      document.body.appendChild(notice);
      setTimeout(function() {
        if (notice && notice.parentNode) notice.parentNode.removeChild(notice);
      }, 2500);
    })();
  `;
};

export const translateCurrentPage = (
  targetLang: LanguageCode | string
): { success: boolean; message: string } => {
  const code = String(targetLang).toUpperCase();
  return {
    success: true,
    message:
      targetLang === 'original'
        ? tx('Restored to original language', 'মূল ভাষায় ফিরিয়ে আনা হয়েছে')
        : tx(`Translating page to ${code}...`, `পেজ ${code} ভাষায় অনুবাদ করা হচ্ছে...`),
  };
};
