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

const SUSPICIOUS_TLDS = ['.xyz', '.top', '.buzz', '.work', '.click', '.loan', '.gq', '.cf', '.tk', '.ml'];

// Common typosquatted brand impersonation regexes (character substitutions like 0->o, 1->l/i, rn->m)
const TYPOSQUAT_IMPERSONATIONS: Array<{ regex: RegExp; official: string }> = [
  { regex: /(?:^|\.)paypa[1l](?![a-z])|paypa1|paypai/i, official: 'paypal.com' },
  { regex: /g[0o]{2}g[1l]e(?<!google)|go0gle|g0ogle|gooogle/i, official: 'google.com' },
  { regex: /faceb[0o]{2}k(?<!facebook)|facebo0k|faceb0ok|rnacebook/i, official: 'facebook.com' },
  { regex: /amaz[0o]n(?<!amazon)|arnazon/i, official: 'amazon.com' },
  { regex: /app[1l]e(?<!apple)|app1e/i, official: 'apple.com' },
  { regex: /micr[0o]s[0o]ft(?<!microsoft)|micros0ft|mircosoft/i, official: 'microsoft.com' },
  { regex: /wh[a4]ts[a4]pp(?<!whatsapp)|whatsap(?!p)/i, official: 'whatsapp.com' },
  { regex: /[1l]nstagram(?<!instagram)|lnstagram/i, official: 'instagram.com' },
  { regex: /bk[a4]sh(?<!bkash)|bkaash|b-kash/i, official: 'bkash.com' },
  { regex: /n[a4]g[a4]d(?<!nagad)|nagaad/i, official: 'nagad.com.bd' },
];

const DECEPTIVE_BINARY_TRAP = /\.(exe|scr|bat|cmd|msi|vbs|ps1)(\?|#|$)/i;
const TRUSTED_APK_HOSTS = ['github.com', 'omarvio-app.pages.dev', 'omarvio-browser.pages.dev', 'f-droid.org'];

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

    // 0.5 Brand Typosquatting Detection
    for (const brand of TYPOSQUAT_IMPERSONATIONS) {
      if (brand.regex.test(host) && !host.endsWith(brand.official)) {
        return {
          isSafe: false,
          riskLevel: 'dangerous',
          threatTitle: `Lookalike Typosquatting (${brand.official})`,
          threatDescription: `This domain closely mimics "${brand.official}" using deceptive character swaps (e.g. 0/O or 1/l).`,
          url: targetUrl,
        };
      }
    }

    // 1. Direct Scam & Phishing pattern match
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

    // 3. Deceptive executable or unverified side-load APK link
    if (DECEPTIVE_BINARY_TRAP.test(pathname)) {
      return {
        isSafe: false,
        riskLevel: 'dangerous',
        threatTitle: 'Executable Payload Warning',
        threatDescription:
          'This link points directly to an executable script/binary (.exe/.bat/.scr/.msi). Only proceed if you trust the publisher.',
        url: targetUrl,
      };
    }
    if (/\.apk(\?|#|$)/i.test(pathname) && !TRUSTED_APK_HOSTS.some((h) => host === h || host.endsWith(`.${h}`))) {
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
    return { isSafe: true, riskLevel: 'safe', url: targetUrl };
  }
};
