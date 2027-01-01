/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * OMARVIO BROWSER — Zero-Server Live Currency Exchange Client
 * Caches live USD cross-rates in localStorage for 24 hours via CORS-open public FX feeds.
 */

const FX_STORAGE_KEY = 'omarvio_fx_rates_v1';
const FX_TTL_MS = 24 * 60 * 60 * 1000;

export interface CurrencyRatesCache {
  base: 'USD';
  rates: Record<string, number>;
  updatedAt: string;
  fetchedAt: number;
  fallbackUsed: boolean;
}

const DEFAULT_FALLBACK_RATES: Record<string, number> = {
  USD: 1,
  BDT: 121.5,
  EUR: 0.92,
  GBP: 0.79,
  INR: 84.5,
  PKR: 278.0,
  SAR: 3.75,
  AED: 3.6725,
  MYR: 4.42,
  SGD: 1.34,
  JPY: 152.0,
  CNY: 7.24,
  CAD: 1.4,
  AUD: 1.54,
  TRY: 34.5,
  QAR: 3.64,
  KWD: 0.307,
  OMR: 0.385,
  BHD: 0.376,
  THB: 34.2,
  IDR: 15850,
};

const CURRENCY_ALIASES: Record<string, string> = {
  usd: 'USD',
  dollar: 'USD',
  dollars: 'USD',
  us: 'USD',
  bdt: 'BDT',
  tk: 'BDT',
  taka: 'BDT',
  takas: 'BDT',
  eur: 'EUR',
  euro: 'EUR',
  euros: 'EUR',
  gbp: 'GBP',
  pound: 'GBP',
  pounds: 'GBP',
  inr: 'INR',
  rupee: 'INR',
  rupees: 'INR',
  rs: 'INR',
  pkr: 'PKR',
  sar: 'SAR',
  riyal: 'SAR',
  riyals: 'SAR',
  aed: 'AED',
  dirham: 'AED',
  dirhams: 'AED',
  myr: 'MYR',
  ringgit: 'MYR',
  sgd: 'SGD',
  jpy: 'JPY',
  yen: 'JPY',
  cny: 'CNY',
  rmb: 'CNY',
  yuan: 'CNY',
  cad: 'CAD',
  aud: 'AUD',
  try: 'TRY',
  lira: 'TRY',
  qar: 'QAR',
  kwd: 'KWD',
  omr: 'OMR',
  bhd: 'BHD',
  thb: 'THB',
  baht: 'THB',
  idr: 'IDR',
  rupiah: 'IDR',
};

let memoryCache: CurrencyRatesCache | null = null;
let inflightPromise: Promise<CurrencyRatesCache> | null = null;

export function normalizeCurrencyCode(raw: string): string | null {
  const clean = (raw || '').trim().toLowerCase().replace(/[^a-z]/g, '');
  if (!clean) return null;
  if (CURRENCY_ALIASES[clean]) return CURRENCY_ALIASES[clean];
  const upper = clean.toUpperCase();
  const active = getCachedCurrencyRatesSync();
  if (upper.length === 3 && Number.isFinite(active.rates[upper])) {
    return upper;
  }
  return null;
}

export function getCachedCurrencyRatesSync(): CurrencyRatesCache {
  if (memoryCache) return memoryCache;
  if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
    try {
      const raw = localStorage.getItem(FX_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as CurrencyRatesCache;
        if (parsed && parsed.rates && typeof parsed.rates.USD === 'number') {
          memoryCache = parsed;
          return parsed;
        }
      }
    } catch {}
  }
  return {
    base: 'USD',
    rates: DEFAULT_FALLBACK_RATES,
    updatedAt: '',
    fetchedAt: 0,
    fallbackUsed: true,
  };
}

export async function ensureLiveCurrencyRates(forceRefresh = false): Promise<CurrencyRatesCache> {
  const current = getCachedCurrencyRatesSync();
  if (
    !forceRefresh &&
    !current.fallbackUsed &&
    current.fetchedAt > 0 &&
    Date.now() - current.fetchedAt < FX_TTL_MS
  ) {
    return current;
  }
  if (inflightPromise && !forceRefresh) {
    return inflightPromise;
  }

  inflightPromise = (async () => {
    try {
      let data: any = null;
      if (typeof fetch === 'function') {
        try {
          const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
          const timer = ctrl ? window.setTimeout(() => ctrl.abort(), 4500) : null;
          const res = await fetch('https://open.er-api.com/v6/latest/USD', { signal: ctrl?.signal });
          if (timer !== null) window.clearTimeout(timer);
          if (res.ok) {
            const raw = await res.json();
            if (raw?.rates) {
              data = {
                base: 'USD',
                rates: raw.rates,
                updatedAt: raw.time_last_update_utc || new Date().toUTCString(),
                fallbackUsed: false,
              };
            }
          }
        } catch {}

        if (!data?.rates) {
          try {
            const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
            const timer = ctrl ? window.setTimeout(() => ctrl.abort(), 4500) : null;
            const res = await fetch('https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json', {
              signal: ctrl?.signal,
            });
            if (timer !== null) window.clearTimeout(timer);
            if (res.ok) {
              const raw = await res.json();
              if (raw?.usd && typeof raw.usd === 'object') {
                const normalizedRates: Record<string, number> = {};
                for (const [k, v] of Object.entries(raw.usd)) {
                  if (typeof v === 'number' && Number.isFinite(v)) {
                    normalizedRates[k.toUpperCase()] = v;
                  }
                }
                if (Object.keys(normalizedRates).length > 10) {
                  data = {
                    base: 'USD',
                    rates: normalizedRates,
                    updatedAt: String(raw.date || new Date().toUTCString()),
                    fallbackUsed: false,
                  };
                }
              }
            }
          } catch {}
        }
      }

      if (data?.rates && typeof data.rates === 'object') {
        const next: CurrencyRatesCache = {
          base: 'USD',
          rates: { ...DEFAULT_FALLBACK_RATES, ...data.rates, USD: 1 },
          updatedAt: String(data.updatedAt || new Date().toUTCString()),
          fetchedAt: Date.now(),
          fallbackUsed: Boolean(data.fallbackUsed),
        };
        memoryCache = next;
        if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
          try {
            localStorage.setItem(FX_STORAGE_KEY, JSON.stringify(next));
          } catch {}
        }
        return next;
      }
    } finally {
      inflightPromise = null;
    }
    return current;
  })();

  return inflightPromise;
}

export function convertCurrencySync(
  amount: number,
  rawFrom: string,
  rawTo: string
): {
  value: number;
  fromCode: string;
  toCode: string;
  isLive: boolean;
  updatedLabel: string;
} | null {
  if (!Number.isFinite(amount)) return null;
  const fromCode = normalizeCurrencyCode(rawFrom);
  const toCode = normalizeCurrencyCode(rawTo);
  if (!fromCode || !toCode || fromCode === toCode) return null;

  const cache = getCachedCurrencyRatesSync();
  const fromRate = cache.rates[fromCode];
  const toRate = cache.rates[toCode];
  if (!Number.isFinite(fromRate) || !Number.isFinite(toRate) || fromRate <= 0) {
    return null;
  }

  // Trigger non-blocking refresh if stale or fallback
  if (cache.fallbackUsed || !cache.fetchedAt || Date.now() - cache.fetchedAt > FX_TTL_MS) {
    void ensureLiveCurrencyRates(false);
  }

  const value = (amount / fromRate) * toRate;
  const dateTag = cache.updatedAt
    ? cache.updatedAt.replace(/\s+\+0000$/, '').slice(0, 16)
    : 'cached';
  return {
    value,
    fromCode,
    toCode,
    isLive: !cache.fallbackUsed && cache.fetchedAt > 0,
    updatedLabel: cache.fallbackUsed ? 'cached FX' : `live ${dateTag}`,
  };
}
