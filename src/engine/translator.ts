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

/**
 * Self-contained DOM translation script executable directly inside Desktop WebContentsView,
 * Android WebView, or same-origin frames without relying on external React context.
 */
export function buildStandaloneTranslateScript(targetLanguage: string): string {
  const safeLang = String(targetLanguage || 'original').trim().toLowerCase();
  return `(async function() {
    var targetLang = ${JSON.stringify(safeLang)};
    function showBanner(msg) {
      try {
        var prev = document.getElementById('omarvio-translator-badge');
        if (prev && prev.parentNode) prev.parentNode.removeChild(prev);
        var notice = document.createElement('div');
        notice.id = 'omarvio-translator-badge';
        notice.style.cssText = 'position:fixed;top:12px;left:50%;transform:translateX(-50%);background:#0b1329;color:#38bdf8;padding:8px 16px;border-radius:16px;border:1px solid #0284c7;font-family:sans-serif;font-size:12px;font-weight:bold;box-shadow:0 10px 25px rgba(0,0,0,0.45);z-index:2147483647;';
        notice.textContent = msg;
        (document.body || document.documentElement).appendChild(notice);
        setTimeout(function() { if (notice && notice.parentNode) notice.parentNode.removeChild(notice); }, 2600);
      } catch(e) {}
    }

    if (!window.__omarvioOrigTextMap) window.__omarvioOrigTextMap = new WeakMap();
    if (!document.body) return 0;

    var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode: function(node) {
        var p = node.parentElement;
        if (!p) return NodeFilter.FILTER_REJECT;
        var t = p.tagName;
        if (t === 'SCRIPT' || t === 'STYLE' || t === 'NOSCRIPT' || t === 'CODE' || t === 'PRE' || t === 'TEXTAREA' || t === 'INPUT' || t === 'SVG') {
          return NodeFilter.FILTER_REJECT;
        }
        return (node.nodeValue || '').trim().length >= 2 ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP;
      }
    });

    var nodes = [];
    var cur = walker.nextNode();
    while (cur && nodes.length < 260) {
      nodes.push(cur);
      cur = walker.nextNode();
    }

    if (targetLang === 'original') {
      var restored = 0;
      for (var r = 0; r < nodes.length; r++) {
        var orig = window.__omarvioOrigTextMap.get(nodes[r]);
        if (orig !== undefined) {
          nodes[r].nodeValue = orig;
          restored++;
        }
      }
      showBanner('OMARVIO: Original language restored (' + restored + ')');
      return restored;
    }

    showBanner('OMARVIO: Translating to ' + targetLang.toUpperCase() + '...');
    var sep = '\\n[[OMARVIO_SEG]]\\n';
    var originals = [];
    for (var i = 0; i < nodes.length; i++) {
      if (!window.__omarvioOrigTextMap.has(nodes[i])) {
        window.__omarvioOrigTextMap.set(nodes[i], nodes[i].nodeValue || '');
      }
      originals.push(window.__omarvioOrigTextMap.get(nodes[i]) || nodes[i].nodeValue || '');
    }

    async function trBatch(text) {
      try {
        var u = 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=' + encodeURIComponent(targetLang) + '&dt=t&q=' + encodeURIComponent(text.slice(0, 4500));
        var res = await fetch(u);
        if (res.ok) {
          var data = await res.json();
          if (Array.isArray(data) && Array.isArray(data[0])) {
            var out = data[0].map(function(s) { return Array.isArray(s) && typeof s[0] === 'string' ? s[0] : ''; }).join('');
            if (out.trim()) return out;
          }
        }
      } catch(e) {}
      try {
        var mm = 'https://api.mymemory.translated.net/get?q=' + encodeURIComponent(text.slice(0, 500)) + '&langpair=en|' + encodeURIComponent(targetLang);
        var r2 = await fetch(mm);
        if (r2.ok) {
          var d2 = await r2.json();
          if (d2 && d2.responseData && d2.responseData.translatedText) return d2.responseData.translatedText;
        }
      } catch(e2) {}
      return text;
    }

    var idx = 0;
    var changed = 0;
    while (idx < nodes.length) {
      var batch = [];
      var charCount = 0;
      while (idx < nodes.length && batch.length < 8 && charCount < 2600) {
        batch.push(idx);
        charCount += originals[idx].length + sep.length;
        idx++;
      }
      var joined = batch.map(function(k) { return originals[k]; }).join(sep);
      var translated = await trBatch(joined);
      var parts = translated.split(/\\s*\\[\\[OMARVIO_SEG\\]\\]\\s*/);
      if (parts.length === batch.length) {
        for (var b = 0; b < batch.length; b++) {
          var nodeIdx = batch[b];
          if (parts[b] && parts[b].trim() && parts[b].trim() !== nodes[nodeIdx].nodeValue) {
            nodes[nodeIdx].nodeValue = parts[b].trim();
            changed++;
          }
        }
      }
    }
    showBanner('OMARVIO: Translated ' + changed + ' sections (' + targetLang.toUpperCase() + ')');
    return changed;
  })();`;
}

export const getTranslateScript = (targetLanguage: LanguageCode): string =>
  buildStandaloneTranslateScript(targetLanguage);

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
