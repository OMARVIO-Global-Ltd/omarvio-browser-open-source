/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * OMARVIO BROWSER — Zero-Cost Speed & Convenience Engine
 * - Speculative <link rel="preconnect"> / dns-prefetch on pointer touch/hover
 * - 0.01s Local Instant Omnibox Evaluator (Math + Unit Converter + Notes)
 * - Form Auto-Draft Crash Recovery Store
 * - Time-Capsule Tab Expiry Helpers
 */

const FORM_DRAFT_KEY = 'omarvio_form_drafts_v1';
const preconnectedOrigins = new Set<string>();

/**
 * Fires dns-prefetch + preconnect hints on pointerenter / touchstart
 * so TCP + TLS handshake completes before finger release.
 */
export function preconnectOnIntent(rawUrl: string): void {
  if (typeof document === 'undefined' || !rawUrl) return;
  try {
    const parsed = new URL(rawUrl.startsWith('http') ? rawUrl : `https://${rawUrl}`);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return;
    const origin = parsed.origin;
    if (preconnectedOrigins.has(origin)) return;

    if (preconnectedOrigins.size > 40) {
      const oldest = preconnectedOrigins.values().next().value;
      if (oldest) preconnectedOrigins.delete(oldest);
    }
    preconnectedOrigins.add(origin);

    const dns = document.createElement('link');
    dns.rel = 'dns-prefetch';
    dns.href = origin;
    document.head.appendChild(dns);

    const pre = document.createElement('link');
    pre.rel = 'preconnect';
    pre.href = origin;
    pre.crossOrigin = 'anonymous';
    document.head.appendChild(pre);
  } catch {}
}

export interface InstantOmniboxResult {
  kind: 'math' | 'unit';
  label: string;
  answer: string;
  copyValue: string;
}

const SAFE_MATH_TOKENS = /^[\d+\-*/().%\s^]+$/;

function evaluateSafeArithmetic(expr: string): number | null {
  // Handle percentage shorthand like "2450 * 18%" -> "2450 * (18/100)"
  const normalized = expr
    .replace(/\s+/g, ' ')
    .replace(/(\d+(?:\.\d+)?)\s*%/g, '($1/100)')
    .replace(/\^/g, '**')
    .trim();

  if (!normalized || !SAFE_MATH_TOKENS.test(normalized.replace(/\*\*/g, '^'))) {
    return null;
  }

  // Recursive descent parser (safe, zero eval / zero Function constructor)
  let pos = 0;
  const str = normalized.replace(/\s+/g, '');

  const peek = () => str[pos] || '';
  const consume = () => str[pos++];

  const parseExpression = (): number => {
    let val = parseTerm();
    while (peek() === '+' || peek() === '-') {
      const op = consume();
      const rhs = parseTerm();
      val = op === '+' ? val + rhs : val - rhs;
    }
    return val;
  };

  const parseTerm = (): number => {
    let val = parsePower();
    while (peek() === '*' || peek() === '/') {
      const op = consume();
      const rhs = parsePower();
      if (op === '*') val *= rhs;
      else {
        if (rhs === 0) throw new Error('div0');
        val /= rhs;
      }
    }
    return val;
  };

  const parsePower = (): number => {
    const base = parseUnary();
    if (str.slice(pos, pos + 2) === '**') {
      pos += 2;
      const exp = parsePower();
      return Math.pow(base, exp);
    }
    return base;
  };

  const parseUnary = (): number => {
    if (peek() === '-') {
      consume();
      return -parseUnary();
    }
    if (peek() === '+') {
      consume();
      return parseUnary();
    }
    return parsePrimary();
  };

  const parsePrimary = (): number => {
    if (peek() === '(') {
      consume();
      const val = parseExpression();
      if (peek() !== ')') throw new Error('paren');
      consume();
      return val;
    }
    const start = pos;
    while (pos < str.length && /[\d.]/.test(str[pos])) {
      pos++;
    }
    if (pos === start) throw new Error('num');
    const num = Number(str.slice(start, pos));
    if (!Number.isFinite(num)) throw new Error('nan');
    return num;
  };

  try {
    const res = parseExpression();
    if (pos !== str.length || !Number.isFinite(res)) return null;
    return res;
  } catch {
    return null;
  }
}

import { convertCurrencySync } from './currency';

const UNIT_CONVERSIONS: Array<{
  from: string;
  to: string;
  fn: (v: number) => number;
  label: string;
}> = [
  { from: 'c', to: 'f', fn: (v) => (v * 9) / 5 + 32, label: '°F' },
  { from: 'f', to: 'c', fn: (v) => ((v - 32) * 5) / 9, label: '°C' },
  { from: 'km', to: 'mi', fn: (v) => v * 0.621371, label: 'mi' },
  { from: 'mi', to: 'km', fn: (v) => v * 1.60934, label: 'km' },
  { from: 'm', to: 'ft', fn: (v) => v * 3.28084, label: 'ft' },
  { from: 'ft', to: 'm', fn: (v) => v * 0.3048, label: 'm' },
  { from: 'cm', to: 'in', fn: (v) => v * 0.393701, label: 'in' },
  { from: 'in', to: 'cm', fn: (v) => v * 2.54, label: 'cm' },
  { from: 'kg', to: 'lb', fn: (v) => v * 2.20462, label: 'lb' },
  { from: 'lb', to: 'kg', fn: (v) => v * 0.453592, label: 'kg' },
  { from: 'gb', to: 'mb', fn: (v) => v * 1024, label: 'MB' },
  { from: 'mb', to: 'gb', fn: (v) => v / 1024, label: 'GB' },
  { from: 'mb', to: 'kb', fn: (v) => v * 1024, label: 'KB' },
  { from: 'tb', to: 'gb', fn: (v) => v * 1024, label: 'GB' },
];

export function evaluateInstantOmnibox(rawQuery: string): InstantOmniboxResult | null {
  const q = (rawQuery || '').trim();
  if (!q || q.length > 80) return null;

  // 1. Live Currency & Unit Conversion e.g. "10 km to mi", "100 USD in BDT", "37 c to f"
  const unitMatch = q.match(/^(-?\d+(?:\.\d+)?)\s*([a-zA-Z]+)\s+(?:to|in)\s+([a-zA-Z]+)$/i);
  if (unitMatch) {
    const val = Number(unitMatch[1]);
    const rawFrom = unitMatch[2];
    const rawTo = unitMatch[3];
    const fx = convertCurrencySync(val, rawFrom, rawTo);
    if (fx) {
      const formatted = Number.isInteger(fx.value)
        ? String(fx.value)
        : fx.value.toFixed(2).replace(/\.?0+$/, '');
      return {
        kind: 'unit',
        label: `${val} ${fx.fromCode} -> ${fx.toCode}`,
        answer: `${formatted} ${fx.toCode} (${fx.updatedLabel})`,
        copyValue: formatted,
      };
    }

    const from = rawFrom.toLowerCase().replace(/s$/, '');
    const to = rawTo.toLowerCase().replace(/s$/, '');
    const rule = UNIT_CONVERSIONS.find((r) => r.from === from && r.to === to);
    if (rule && Number.isFinite(val)) {
      const out = rule.fn(val);
      const formatted = Number.isInteger(out) ? String(out) : out.toFixed(4).replace(/\.?0+$/, '');
      return {
        kind: 'unit',
        label: `${val} ${unitMatch[2].toUpperCase()} -> ${rule.label}`,
        answer: `${formatted} ${rule.label}`,
        copyValue: formatted,
      };
    }
  }

  // 2. Arithmetic Calculator e.g. "2450 * 18%", "(150+320)/2"
  const cleanExpr = q.startsWith('=') ? q.slice(1).trim() : q;
  if (/[+\-*/%^]/.test(cleanExpr) && /\d/.test(cleanExpr)) {
    const result = evaluateSafeArithmetic(cleanExpr);
    if (result !== null) {
      const formatted = Number.isInteger(result)
        ? String(result)
        : Number(result.toFixed(6)).toString();
      return {
        kind: 'math',
        label: `${cleanExpr} =`,
        answer: formatted,
        copyValue: formatted,
      };
    }
  }

  return null;
}

// Local Form Auto-Draft Crash Recovery Store
export function saveFormDraft(urlOrHost: string, text: string): void {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined' || !urlOrHost) return;
  try {
    const key = getDraftHostKey(urlOrHost);
    const raw = localStorage.getItem(FORM_DRAFT_KEY);
    const map: Record<string, { text: string; updatedAt: number }> = raw ? JSON.parse(raw) : {};
    if (!text.trim()) {
      delete map[key];
    } else {
      map[key] = { text: text.slice(0, 12000), updatedAt: Date.now() };
    }
    localStorage.setItem(FORM_DRAFT_KEY, JSON.stringify(map));
  } catch {}
}

export function loadFormDraft(urlOrHost: string): string | null {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined' || !urlOrHost) return null;
  try {
    const key = getDraftHostKey(urlOrHost);
    const raw = localStorage.getItem(FORM_DRAFT_KEY);
    if (!raw) return null;
    const map: Record<string, { text: string; updatedAt: number }> = JSON.parse(raw);
    const rec = map[key];
    if (!rec) return null;
    // Expire drafts older than 14 days
    if (Date.now() - rec.updatedAt > 14 * 86400_000) return null;
    return rec.text;
  } catch {
    return null;
  }
}

function getDraftHostKey(raw: string): string {
  try {
    return new URL(raw.startsWith('http') ? raw : `https://${raw}`).hostname.toLowerCase();
  } catch {
    return raw.toLowerCase().trim();
  }
}
