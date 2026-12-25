/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface SecurityAuditResult {
  isSafe: boolean;
  riskLevel: 'safe' | 'suspicious' | 'dangerous';
  threatTitle?: string;
  threatDescription?: string;
  url: string;
}

// Known phishing, scam patterns, and dangerous financial fraud keywords
const SCAM_PATTERNS = [
  /bkash.*(?:login|verify|free|money|gift|offer)/i,
  /nagad.*(?:login|verify|bonus|claim)/i,
  /rocket.*(?:pin|verify|bonus|claim)/i,
  /paypal.*(?:account-security|re-verify|unusual)/i,
  /free-giftcard/i,
  /claim-reward/i,
  /crypto-double/i,
  /binary-invest/i,
  /login-secure-auth.*\.top/i,
  /\.xyz.*login/i,
  /banking.*update-info/i,
  /lottery-winner/i,
];

const OFFICIAL_FINANCIAL_DOMAINS = [
  'paypal.com',
  'paypal.me',
  'paypalobjects.com',
  'braintreepayments.com',
  'stripe.com',
  'bkash.com',
  'bka.sh',
  'nagad.com.bd',
  'mynagad.com',
  'dutchbanglabank.com',
  'dbbl.com.bd',
  'bb.org.bd',
  'bracbank.com',
  'thecitybank.com',
  'ebl.com.bd',
  'islamibankbd.com',
  'sonalibank.com.bd',
];

const isHostMatchingDomain = (host: string, domain: string): boolean =>
  host === domain || host.endsWith(`.${domain}`);

const isOfficialPayPalDomain = (host: string): boolean =>
  isHostMatchingDomain(host, 'paypal.com') ||
  isHostMatchingDomain(host, 'paypal.me') ||
  isHostMatchingDomain(host, 'paypalobjects.com') ||
  isHostMatchingDomain(host, 'braintreepayments.com') ||
  /(?:^|\.)paypal\.[a-z]{2,3}(?:\.[a-z]{2})?$/i.test(host);

const isOfficialFinancialDomain = (host: string): boolean =>
  isOfficialPayPalDomain(host) ||
  OFFICIAL_FINANCIAL_DOMAINS.some((d) => isHostMatchingDomain(host, d));

const SUSPICIOUS_TLDS = ['.xyz', '.top', '.buzz', '.work', '.click', '.loan', '.gq', '.cf', '.tk', '.ml'];

// Common typosquatted brand impersonation regexes (character substitutions like 0->o, 1->l/i, rn->m)
const TYPOSQUAT_IMPERSONATIONS: Array<{
  regex: RegExp;
  officialLabel: string;
  officialDomains: string[];
  officialRegex?: RegExp;
}> = [
  {
    regex: /(?:^|[.-])paypa[1il](?<!paypal)(?![a-z])|paypa1|paypai|p[a4]yp[a4][1l](?<!paypal)/i,
    officialLabel: 'paypal.com',
    officialDomains: ['paypal.com', 'paypal.me', 'paypalobjects.com', 'braintreepayments.com'],
    officialRegex: /(?:^|\.)paypal\.[a-z]{2,3}(?:\.[a-z]{2})?$/i,
  },
  {
    regex: /g[0o]{2}g[1l]e(?<!google)|go0gle|g0ogle|gooogle/i,
    officialLabel: 'google.com',
    officialDomains: ['google.com', 'googleapis.com', 'gstatic.com', 'googleusercontent.com'],
    officialRegex: /(?:^|\.)google\.[a-z.]{2,6}$/i,
  },
  {
    regex: /faceb[0o]{2}k(?<!facebook)|facebo0k|faceb0ok|rnacebook/i,
    officialLabel: 'facebook.com',
    officialDomains: ['facebook.com', 'fb.com', 'messenger.com'],
  },
  {
    regex: /amaz[0o]n(?<!amazon)|arnazon/i,
    officialLabel: 'amazon.com',
    officialDomains: ['amazon.com', 'amazon.in', 'amazon.co.uk', 'amazon.de', 'amazon.ca'],
    officialRegex: /(?:^|\.)amazon\.[a-z.]{2,6}$/i,
  },
  {
    regex: /app[1l]e(?<!apple)|app1e/i,
    officialLabel: 'apple.com',
    officialDomains: ['apple.com', 'icloud.com'],
  },
  {
    regex: /micr[0o]s[0o]ft(?<!microsoft)|micros0ft|mircosoft/i,
    officialLabel: 'microsoft.com',
    officialDomains: ['microsoft.com', 'microsoftonline.com', 'live.com', 'office.com', 'outlook.com'],
  },
  {
    regex: /wh[a4]ts[a4]pp(?<!whatsapp)|whatsap(?!p)/i,
    officialLabel: 'whatsapp.com',
    officialDomains: ['whatsapp.com', 'whatsapp.net'],
  },
  {
    regex: /[1l]nstagram(?<!instagram)|lnstagram/i,
    officialLabel: 'instagram.com',
    officialDomains: ['instagram.com', 'cdninstagram.com'],
  },
  {
    regex: /bk[a4]sh(?<!bkash)|bkaash|b-kash/i,
    officialLabel: 'bkash.com',
    officialDomains: ['bkash.com', 'bka.sh'],
  },
  {
    regex: /n[a4]g[a4]d(?<!nagad)|nagaad/i,
    officialLabel: 'nagad.com.bd',
    officialDomains: ['nagad.com.bd', 'mynagad.com'],
  },
];

const DECEPTIVE_BINARY_TRAP = /\.(exe|scr|bat|cmd|msi|vbs|ps1)(\?|#|&|$)/i;
const TRUSTED_APK_HOSTS = ['omarvio-app.pages.dev', 'omarvio-browser.pages.dev', 'f-droid.org'];

const isTrustedApkSource = (host: string, pathname: string): boolean => {
  if (TRUSTED_APK_HOSTS.some((h) => host === h || host.endsWith(`.${h}`))) {
    return true;
  }
  // Only allow official OMARVIO GitHub releases instead of all arbitrary GitHub repos
  if (host === 'github.com' && /^\/omarvio-live\/omarvio\.browser\.apk\/releases\//i.test(pathname)) {
    return true;
  }
  return false;
};

// Omarvio Link Clinic: Pre-flight security scanner
export const auditUrlSecurity = (targetUrl: string): SecurityAuditResult => {
  if (!targetUrl || targetUrl === 'about:blank') {
    return { isSafe: true, riskLevel: 'safe', url: targetUrl };
  }
  try {
    if (
      typeof window !== 'undefined' &&
      typeof localStorage !== 'undefined' &&
      localStorage.getItem('omarvio_link_clinic') === 'false'
    ) {
      return { isSafe: true, riskLevel: 'safe', url: targetUrl };
    }
  } catch {}

  try {
    const urlObj = new URL(targetUrl.startsWith('http') ? targetUrl : `https://${targetUrl}`);
    const host = urlObj.hostname.toLowerCase();
    const pathname = urlObj.pathname.toLowerCase();
    const search = urlObj.search.toLowerCase();
    const full = `${host}${pathname}${search}`;

    // 0. IDN Punycode / Homograph Spoof Guard (xn-- domains or mixed non-ASCII Latin confusables)
    if (host.includes('xn--') || /[^\x00-\x7F]/.test(host)) {
      return {
        isSafe: false,
        riskLevel: 'dangerous',
        threatTitle: 'Homograph / IDN Spoof Guard (xn--)',
        threatDescription:
          'This domain uses Punycode (xn--) or non-standard lookalike characters designed to visually impersonate a trusted brand.',
        url: targetUrl,
      };
    }

    // 0.5 Brand Typosquatting Detection (skip any legitimate multi-domain official host)
    for (const brand of TYPOSQUAT_IMPERSONATIONS) {
      const isOfficial =
        Boolean(brand.officialRegex && brand.officialRegex.test(host)) ||
        brand.officialDomains.some((d) => isHostMatchingDomain(host, d));
      if (!isOfficial && brand.regex.test(host)) {
        return {
          isSafe: false,
          riskLevel: 'dangerous',
          threatTitle: `Lookalike Typosquatting (${brand.officialLabel})`,
          threatDescription: `This domain closely mimics "${brand.officialLabel}" using deceptive character swaps (e.g. 0/O or 1/l).`,
          url: targetUrl,
        };
      }
    }

    // 1. Direct Scam & Phishing pattern match (never false-positive on official financial domains)
    if (!isOfficialFinancialDomain(host)) {
      for (const pattern of SCAM_PATTERNS) {
        if (pattern.test(full)) {
          return {
            isSafe: false,
            riskLevel: 'dangerous',
            threatTitle: 'Financial Phishing & Scam Detected',
            threatDescription:
              'This link attempts to impersonate a financial institution or money service to steal credentials or wallet data. Do not enter passwords or PINs.',
            url: targetUrl,
          };
        }
      }
    }

    // 2. Suspicious TLD combined with login/security/wallet words
    const hasSuspiciousTld = SUSPICIOUS_TLDS.some((tld) => host.endsWith(tld));
    if (
      hasSuspiciousTld &&
      (full.includes('login') || full.includes('bank') || full.includes('verify') || full.includes('wallet'))
    ) {
      return {
        isSafe: false,
        riskLevel: 'dangerous',
        threatTitle: 'Suspicious High-Risk Domain',
        threatDescription:
          'This domain uses a high-risk registry often associated with disposable malware campaigns and credential harvesting.',
        url: targetUrl,
      };
    }

    // 3. Deceptive executable or unverified side-load APK link (check both pathname and decoded query string)
    let decodedSearch = search;
    try {
      decodedSearch = decodeURIComponent(search).toLowerCase();
    } catch {}
    const pathAndQueryCheck = `${pathname}${decodedSearch}`;
    if (DECEPTIVE_BINARY_TRAP.test(pathAndQueryCheck)) {
      return {
        isSafe: false,
        riskLevel: 'dangerous',
        threatTitle: 'Executable Payload Warning',
        threatDescription:
          'This link points directly to an executable script/binary (.exe/.bat/.scr/.msi). Only proceed if you trust the publisher.',
        url: targetUrl,
      };
    }
    if (/\.apk(\?|#|&|$)/i.test(pathAndQueryCheck) && !isTrustedApkSource(host, pathname)) {
      return {
        isSafe: false,
        riskLevel: 'suspicious',
        threatTitle: 'Unverified APK Download Source',
        threatDescription:
          'Direct .apk download from an unverified host. Verify the app checksum before installing.',
        url: targetUrl,
      };
    }

    // 4. IP-based direct access (e.g. http://192.168... or http://45.33...)
    if (/^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(host)) {
      return {
        isSafe: false,
        riskLevel: 'suspicious',
        threatTitle: 'Raw IP Host Access',
        threatDescription:
          'This site is hosted directly on a numeric IP without an SSL certificate or registered domain identity.',
        url: targetUrl,
      };
    }

    return { isSafe: true, riskLevel: 'safe', url: targetUrl };
  } catch {
    return {
      isSafe: false,
      riskLevel: 'suspicious',
      threatTitle: 'Malformed or Unparseable URL',
      threatDescription:
        'This link could not be parsed safely for phishing and malware screening. Proceed with caution.',
      url: targetUrl,
    };
  }
};

export interface BrandOfficialDefinition {
  brand: string;
  keywordRegex: RegExp;
  officialDomains: string[];
  officialHostRegex?: RegExp;
}

export const BRAND_OFFICIAL_DOMAINS: BrandOfficialDefinition[] = [
  {
    brand: 'bKash',
    keywordRegex: /\b(?:bkash\s*(?:account|login|pin|otp|verify|wallet)|বিকাশ\s*(?:একাউন্ট|পিন|লগইন|ভেরিফাই))\b/i,
    officialDomains: ['bkash.com', 'bka.sh'],
  },
  {
    brand: 'Nagad',
    keywordRegex: /\b(?:nagad\s*(?:account|login|pin|otp|verify|wallet)|নগদ\s*(?:একাউন্ট|পিন|লগইন|ভেরিফাই))\b/i,
    officialDomains: ['nagad.com.bd', 'mynagad.com'],
  },
  {
    brand: 'Rocket',
    keywordRegex: /\b(?:dutch-bangla.*(?:pin|login)|dbbl\s*rocket\s*(?:pin|login)|রকেট\s*(?:পিন|একাউন্ট))\b/i,
    officialDomains: ['dutchbanglabank.com', 'dbbl.com.bd'],
  },
  {
    brand: 'PayPal',
    keywordRegex: /\b(?:log\s*in\s*(?:to|with)\s*paypal|paypal\s*(?:login|sign\s*in|account|security|verify|wallet|re-?verify|পাসওয়ার্ড))\b/i,
    officialDomains: ['paypal.com', 'paypal.me', 'paypalobjects.com', 'braintreepayments.com'],
    officialHostRegex: /(?:^|\.)paypal\.[a-z]{2,3}(?:\.[a-z]{2})?$/i,
  },
  {
    brand: 'Google',
    keywordRegex: /\b(?:google\s*(?:account|sign\s*in|password)|gmail\s*login)\b/i,
    officialDomains: ['google.com', 'googleapis.com', 'gstatic.com', 'youtube.com', 'accounts.google.com'],
    officialHostRegex: /(?:^|\.)google\.[a-z.]{2,6}$/i,
  },
  {
    brand: 'Facebook',
    keywordRegex: /\b(?:log\s*in\s*to\s*facebook|facebook\s*(?:login|account|security)|meta\s*account)\b/i,
    officialDomains: ['facebook.com', 'fb.com', 'messenger.com', 'meta.com'],
  },
  {
    brand: 'Instagram',
    keywordRegex: /\binstagram\s*(?:login|sign\s*in|account|verify)\b/i,
    officialDomains: ['instagram.com', 'cdninstagram.com'],
  },
  {
    brand: 'Apple',
    keywordRegex: /\b(?:apple\s*id\s*(?:sign\s*in|login|locked|verify)|icloud\s*sign\s*in)\b/i,
    officialDomains: ['apple.com', 'icloud.com'],
  },
  {
    brand: 'Microsoft',
    keywordRegex: /\b(?:microsoft\s*(?:account|365)\s*(?:sign\s*in|login)|outlook\s*sign\s*in|office\s*365\s*login)\b/i,
    officialDomains: ['microsoft.com', 'live.com', 'office.com', 'office365.com', 'outlook.com', 'microsoftonline.com'],
  },
  {
    brand: 'Amazon',
    keywordRegex: /\bamazon\s*(?:sign[\s-]*in|account|prime\s*verify)\b/i,
    officialDomains: ['amazon.com', 'amazon.in', 'amazon.co.uk', 'amazon.de', 'amazon.ca'],
    officialHostRegex: /(?:^|\.)amazon\.[a-z.]{2,6}$/i,
  },
  {
    brand: 'Binance',
    keywordRegex: /\bbinance\s*(?:login|account|verify|wallet)\b/i,
    officialDomains: ['binance.com', 'binance.us'],
  },
];

export interface SemanticBrandAuditResult {
  suspicious: boolean;
  brand?: string;
  officialDomains?: string[];
  reason?: string;
}

export const detectSemanticBrandMismatch = (
  hostname: string,
  pageText: string,
  hasSensitiveInput = true
): SemanticBrandAuditResult => {
  if (!hasSensitiveInput || !hostname || !pageText) {
    return { suspicious: false };
  }
  const host = hostname.toLowerCase().trim().replace(/:\d+$/, '');
  if (!host || host === 'localhost' || host.endsWith('.local')) {
    return { suspicious: false };
  }
  const sample = pageText.slice(0, 24000);
  for (const entry of BRAND_OFFICIAL_DOMAINS) {
    const isOfficial =
      Boolean(entry.officialHostRegex && entry.officialHostRegex.test(host)) ||
      entry.officialDomains.some((official) => isHostMatchingDomain(host, official));
    if (isOfficial) continue;
    if (entry.keywordRegex.test(sample)) {
      return {
        suspicious: true,
        brand: entry.brand,
        officialDomains: entry.officialDomains,
        reason: `Page asks for credentials while referencing "${entry.brand}", but domain "${host}" does not match official ${entry.officialDomains[0]}.`,
      };
    }
  }
  return { suspicious: false };
};

