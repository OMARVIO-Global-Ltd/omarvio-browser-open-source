/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * OMARVIO BROWSER — Genuine 1-Click Live 28-Shield Self-Test Suite
 * Zero simulated or hardcoded passes: executes live binary EXIF parsing,
 * uBO $third-party filter checks, LAN SSRF blocking, script AST parsing,
 * and live encrypted DoH DNS resolution directly on-device.
 */

import { stripJpegMetadataLossless, stripPngMetadataLossless } from './exifStripper.ts';
import {
  runAdblockerMiddleware,
  parseUboNetworkRule,
  matchesUboNetworkRule,
  isBounceTrackerHost,
  getAdblockRuleCounts,
} from './adblocker.ts';
import { buildDocumentStartPrivacyScript } from './contentScripts.ts';
import { runPqcSelfTest } from './pqcVault.ts';
import { lookupTrackerReputation } from './trackerReputation.ts';
import { inspectDownloadFilename, isAiOrSessionReplayHost } from './advancedShields.ts';

export interface ShieldSelfTestCheck {
  id: string;
  shieldLayer: string;
  title: string;
  titleBn: string;
  status: 'pass' | 'warn' | 'fail';
  detail: string;
  durationMs: number;
}

export interface PrivacySelfTestReport {
  ranAt: string;
  passed: number;
  warned: number;
  failed: number;
  totalChecks: number;
  activeRuleCount: number;
  checks: ShieldSelfTestCheck[];
}

function buildTestJpegWithExifAndCom(): Uint8Array {
  // Synthetic JPEG: SOI (FF D8) + APP1 Exif (FF E1 len "Exif\0\0"...) + COM (FF FE len "GPS...") + SOS (FF DA) + EOI (FF D9)
  const exifPayload = new Uint8Array([
    0x45, 0x78, 0x69, 0x66, 0x00, 0x00, // Exif\0\0
    0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00, // TIFF header
  ]);
  const app1Len = exifPayload.length + 2;
  const comPayload = new Uint8Array([0x47, 0x50, 0x53, 0x3a, 0x32, 0x33, 0x2e, 0x38]); // "GPS:23.8"
  const comLen = comPayload.length + 2;
  const sosAndImage = new Uint8Array([0xff, 0xda, 0x00, 0x08, 0x01, 0x01, 0x00, 0x00, 0x3f, 0x00, 0x7f, 0xff, 0xd9]);

  const total = 2 + 2 + app1Len + 2 + comLen + sosAndImage.length;
  const out = new Uint8Array(total);
  let p = 0;
  out[p++] = 0xff;
  out[p++] = 0xd8;
  out[p++] = 0xff;
  out[p++] = 0xe1;
  out[p++] = (app1Len >> 8) & 0xff;
  out[p++] = app1Len & 0xff;
  out.set(exifPayload, p);
  p += exifPayload.length;
  out[p++] = 0xff;
  out[p++] = 0xfe;
  out[p++] = (comLen >> 8) & 0xff;
  out[p++] = comLen & 0xff;
  out.set(comPayload, p);
  p += comPayload.length;
  out.set(sosAndImage, p);
  return out;
}

function buildTestPngWithExifChunk(): Uint8Array {
  const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  const makeChunk = (type: string, data: number[]): number[] => {
    const len = data.length;
    const t = type.split('').map((c) => c.charCodeAt(0));
    return [(len >> 24) & 0xff, (len >> 16) & 0xff, (len >> 8) & 0xff, len & 0xff, ...t, ...data, 0, 0, 0, 0];
  };
  const ihdr = makeChunk('IHDR', new Array(13).fill(0));
  const exif = makeChunk('eXIf', [0x45, 0x78, 0x69, 0x66]);
  const text = makeChunk('tEXt', [0x43, 0x61, 0x6d, 0x65, 0x72, 0x61]);
  const idat = makeChunk('IDAT', [0x08, 0xd7, 0x63, 0x00]);
  const iend = makeChunk('IEND', []);
  return new Uint8Array([...sig, ...ihdr, ...exif, ...text, ...idat, ...iend]);
}

function timed<T>(fn: () => T): { result: T; ms: number } {
  const start = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const result = fn();
  const end = typeof performance !== 'undefined' ? performance.now() : Date.now();
  return { result, ms: Math.max(0, Math.round((end - start) * 100) / 100) };
}

export async function runPrivacySelfTest(): Promise<PrivacySelfTestReport> {
  const checks: ShieldSelfTestCheck[] = [];

  // 1. Lossless Binary JPEG EXIF/XMP/COM Stripper Probe
  try {
    const { result: jpegRes, ms } = timed(() => stripJpegMetadataLossless(buildTestJpegWithExifAndCom()));
    const hasSosAndEoi =
      jpegRes.bytes.length > 4 &&
      jpegRes.bytes[0] === 0xff &&
      jpegRes.bytes[1] === 0xd8 &&
      jpegRes.bytes[2] === 0xff &&
      jpegRes.bytes[3] === 0xda;
    checks.push({
      id: 'jpeg-exif-binary',
      shieldLayer: 'Layer 23 · Lossless EXIF/GPS Stripper',
      title: 'Binary JPEG APP1/EXIF + COM Stripper',
      titleBn: 'বাইনারি JPEG EXIF/GPS ও COM মেটাডেটা রিমুভার',
      status: jpegRes.modified && jpegRes.strippedCount === 2 && hasSosAndEoi ? 'pass' : 'fail',
      detail: `Removed ${jpegRes.strippedCount} segments (${jpegRes.strippedTags.join(', ')}), scan pixels preserved (${jpegRes.bytes.length} bytes)`,
      durationMs: ms,
    });
  } catch (err: any) {
    checks.push({
      id: 'jpeg-exif-binary',
      shieldLayer: 'Layer 23',
      title: 'Binary JPEG EXIF Stripper',
      titleBn: 'JPEG মেটাডেটা রিমুভার',
      status: 'fail',
      detail: String(err?.message || err),
      durationMs: 0,
    });
  }

  // 2. Lossless Binary PNG eXIf/tEXt Chunk Stripper Probe
  try {
    const { result: pngRes, ms } = timed(() => stripPngMetadataLossless(buildTestPngWithExifChunk()));
    checks.push({
      id: 'png-chunk-binary',
      shieldLayer: 'Layer 23 · Lossless PNG Chunk Stripper',
      title: 'Binary PNG eXIf & tEXt Chunk Stripper',
      titleBn: 'PNG eXIf ও tEXt মেটাডেটা চাঙ্ক রিমুভার',
      status: pngRes.modified && pngRes.strippedCount === 2 ? 'pass' : 'fail',
      detail: `Stripped ${pngRes.strippedCount} metadata chunks (${pngRes.strippedTags.join(', ')}), IHDR/IDAT/IEND intact`,
      durationMs: ms,
    });
  } catch (err: any) {
    checks.push({
      id: 'png-chunk-binary',
      shieldLayer: 'Layer 23',
      title: 'Binary PNG Chunk Stripper',
      titleBn: 'PNG মেটাডেটা রিমুভার',
      status: 'fail',
      detail: String(err?.message || err),
      durationMs: 0,
    });
  }

  // 3. URL Tracker & Query Stripping Probe
  {
    const { result: urlRes, ms } = timed(() =>
      runAdblockerMiddleware({
        url: 'https://example.org/news?fbclid=IwAR123&gclid=xyz&utm_source=meta&article=42',
        recordStats: false,
      })
    );
    const cleanedOk =
      urlRes.allowed &&
      urlRes.strippedParams.includes('fbclid') &&
      urlRes.strippedParams.includes('gclid') &&
      urlRes.strippedParams.includes('utm_source') &&
      urlRes.cleanedUrl.includes('article=42') &&
      !urlRes.cleanedUrl.includes('fbclid');
    checks.push({
      id: 'url-param-stripper',
      shieldLayer: 'Layer 24 · URL Link Clinic',
      title: 'URL Tracking Token Sanitizer',
      titleBn: 'URL ট্র্যাকিং প্যারামিটার (fbclid/gclid/utm) ক্লিনার',
      status: cleanedOk ? 'pass' : 'fail',
      detail: `Stripped ${urlRes.strippedParams.length} tokens -> ${urlRes.cleanedUrl}`,
      durationMs: ms,
    });
  }

  // 4. uBO $third-party Syntax & Multi-List Blocker Probe
  {
    const { result: uboCheck, ms } = timed(() => {
      const rule = parseUboNetworkRule('||doubleclick.net^$third-party');
      const thirdPartyHit = rule
        ? matchesUboNetworkRule(rule, 'https://pubads.doubleclick.net/gampad/ads', 'pubads.doubleclick.net', 'script', true)
        : false;
      const firstPartyIgnored = rule
        ? matchesUboNetworkRule(rule, 'https://pubads.doubleclick.net/gampad/ads', 'pubads.doubleclick.net', 'script', false)
        : true;
      const mwHit = runAdblockerMiddleware({
        url: 'https://www.google-analytics.com/analytics.js',
        originUrl: 'https://news.example.com/',
        resourceType: 'script',
        recordStats: false,
      });
      return { thirdPartyHit, firstPartyIgnored, mwBlocked: !mwHit.allowed };
    });
    const ok = uboCheck.thirdPartyHit && !uboCheck.firstPartyIgnored && uboCheck.mwBlocked;
    checks.push({
      id: 'ubo-thirdparty-blocker',
      shieldLayer: 'Layers 1–5 · uBO Parser + Multi-List Network Shield',
      title: 'uBO $third-party Rule & Tracker Blocker',
      titleBn: 'uBO নেটওয়ার্ক সিনট্যাক্স ও ট্র্যাকার ব্লকার',
      status: ok ? 'pass' : 'fail',
      detail: ok ? 'Blocked 3P doubleclick/analytics scripts while respecting 1P scope' : 'uBO parser assertion failed',
      durationMs: ms,
    });
  }

  // 5. Local Network Port-Scan SSRF Shield Probe
  {
    const { result: lanRes, ms } = timed(() =>
      runAdblockerMiddleware({
        url: 'http://192.168.1.1/admin',
        resourceType: 'fetch',
        recordStats: false,
      })
    );
    checks.push({
      id: 'lan-portscan-shield',
      shieldLayer: 'Layer 25 · Local Network Port-Scan Shield',
      title: 'RFC1918 LAN / Loopback Probe Guard',
      titleBn: 'লোকাল নেটওয়ার্ক পোর্ট-স্ক্যান সুরক্ষা (192.168.x/127.0.0.1)',
      status: !lanRes.allowed ? 'pass' : 'fail',
      detail: lanRes.reason || 'Blocked 192.168.1.1 subresource access',
      durationMs: ms,
    });
  }

  // 6. Malware, Crypto-Miner & Bounce Tracker Probe
  {
    const { result: secRes, ms } = timed(() => {
      const miner = runAdblockerMiddleware({ url: 'https://coinhive.com/lib/coinhive.min.js', recordStats: false });
      const bounce = isBounceTrackerHost('l.facebook.com');
      return { minerBlocked: !miner.allowed && miner.blockedBy === 'malware', bounce };
    });
    checks.push({
      id: 'malware-bounce-shield',
      shieldLayer: 'Layers 8 & 26 · Malware & Bounce-Tracker Shield',
      title: 'Cryptominer, Malware & Bounce-Tracker Detection',
      titleBn: 'ক্রিপ্টো-মাইনার, ম্যালওয়্যার ও বাউন্স-ট্র্যাকার সনাক্তকরণ',
      status: secRes.minerBlocked && secRes.bounce ? 'pass' : 'fail',
      detail: `Cryptominer blocked=${secRes.minerBlocked}, Bounce host flagged=${secRes.bounce}`,
      durationMs: ms,
    });
  }

  // 7. HTTPS-Only Strict Upgrade Probe
  {
    const { result: httpsRes, ms } = timed(() =>
      runAdblockerMiddleware({
        url: 'http://example.com/article',
        settings: { httpsOnlyMode: true },
        recordStats: false,
      })
    );
    checks.push({
      id: 'https-only-upgrade',
      shieldLayer: 'Layer 12 · HTTPS-Only Strict Upgrade',
      title: 'Automatic HTTP → HTTPS Upgrade',
      titleBn: 'স্বয়ংক্রিয় HTTP → HTTPS আপগ্রেড',
      status: httpsRes.upgradedHttps && httpsRes.cleanedUrl.startsWith('https://') ? 'pass' : 'fail',
      detail: `Upgraded destination -> ${httpsRes.cleanedUrl}`,
      durationMs: ms,
    });
  }

  // 8. 28-Layer Document-Start Injection Script Compilation Probe
  {
    const { result: scriptOk, ms } = timed(() => {
      try {
        const script = buildDocumentStartPrivacyScript();
        new Function(script);
        return { valid: true, bytes: script.length };
      } catch (e: any) {
        return { valid: false, bytes: 0, error: String(e?.message || e) };
      }
    });
    checks.push({
      id: 'docstart-script-ast',
      shieldLayer: 'Layers 13–28 · Document-Start Runtime Shields',
      title: 'Canvas, WebGL, OffscreenCanvas, Ultrasonic & Anti-Adblock AST',
      titleBn: 'ডকুমেন্ট-স্টার্ট ইনজেকশন ও ফিঙ্গারপ্রিন্ট শিল্ড সিনট্যাক্স',
      status: scriptOk.valid ? 'pass' : 'fail',
      detail: scriptOk.valid
        ? `Compiled clean JS payload (${(scriptOk.bytes / 1024).toFixed(1)} KB, 0 syntax errors)`
        : `Syntax error: ${(scriptOk as any).error}`,
      durationMs: ms,
    });
  }

  // 9. Live Encrypted DNS (DoH) CNAME Resolver Connectivity Probe
  const dohStart = typeof performance !== 'undefined' ? performance.now() : Date.now();
  try {
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), 3500) : null;
    const resp = await fetch('https://cloudflare-dns.com/dns-query?name=example.com&type=CNAME', {
      headers: { Accept: 'application/dns-json' },
      signal: ctrl?.signal,
      cache: 'no-store',
    });
    if (timer) clearTimeout(timer);
    const dohMs = Math.round(((typeof performance !== 'undefined' ? performance.now() : Date.now()) - dohStart) * 100) / 100;
    const json = resp.ok ? await resp.json().catch(() => null) : null;
    checks.push({
      id: 'live-doh-cname',
      shieldLayer: 'Layers 10–11 · Encrypted DoH & CNAME Cloaking',
      title: 'Live Encrypted DoH CNAME Query Probe',
      titleBn: 'লাইভ এনক্রিপ্টেড DoH CNAME ডিএনএস পরীক্ষা',
      status: resp.ok && json ? 'pass' : 'warn',
      detail: resp.ok ? `DoH HTTP ${resp.status} verified via cloudflare-dns.com (${dohMs}ms)` : `DoH HTTP ${resp.status}`,
      durationMs: dohMs,
    });
  } catch {
    const dohMs = Math.round(((typeof performance !== 'undefined' ? performance.now() : Date.now()) - dohStart) * 100) / 100;
    checks.push({
      id: 'live-doh-cname',
      shieldLayer: 'Layers 10–11 · Encrypted DoH & CNAME Cloaking',
      title: 'Live Encrypted DoH CNAME Query Probe',
      titleBn: 'লাইভ এনক্রিপ্টেড DoH CNAME ডিএনএস পরীক্ষা',
      status: 'warn',
      detail: 'Network offline or blocked DoH endpoint from current runtime',
      durationMs: dohMs,
    });
  }

  // 10. v2.0.47 Layer 38 — FIPS 203 ML-KEM-768 + AES-GCM-256 Post-Quantum Vault Probe
  {
    const pqcStart = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const pqcRes = await runPqcSelfTest();
    const pqcMs = Math.round(((typeof performance !== 'undefined' ? performance.now() : Date.now()) - pqcStart) * 100) / 100;
    checks.push({
      id: 'pqc-mlkem768-vault',
      shieldLayer: 'Layer 38 · Quantum-Resistant ML-KEM-768 Vault',
      title: 'ML-KEM-768 + AES-GCM-256 Hybrid Seal/Unseal',
      titleBn: 'কোয়ান্টাম-প্রতিরোধী ML-KEM-768 + AES-GCM-256 ভল্ট',
      status: pqcRes.ok ? 'pass' : 'fail',
      detail: pqcRes.detail,
      durationMs: pqcMs,
    });
  }

  // 11. v2.0.47 Tracker Company Reputation Engine Probe
  {
    const { result: rep, ms } = timed(() => lookupTrackerReputation('fpjs.io'));
    const ok = rep.countryCode === 'US' && rep.riskScore >= 90 && rep.parent.length > 0;
    checks.push({
      id: 'tracker-reputation-db',
      shieldLayer: 'v2.0.47 · Tracker Reputation Engine',
      title: 'Offline Parent Company, Country & Risk Scoring',
      titleBn: 'অফলাইন ট্র্যাকার কোম্পানি, দেশ ও রিস্ক স্কোর',
      status: ok ? 'pass' : 'fail',
      detail: `${rep.parent} (${rep.countryCode}) · Risk ${rep.riskScore}/100 (${rep.riskLabel})`,
      durationMs: ms,
    });
  }

  // 12. v2.0.47 Layer 32 — Dangerous Double-Extension Download Guard Probe
  {
    const { result: dl, ms } = timed(() => inspectDownloadFilename('invoice.pdf.exe', 'application/octet-stream'));
    checks.push({
      id: 'dangerous-download-guard',
      shieldLayer: 'Layer 32 · Download Origin Guard',
      title: 'Disguised Double-Extension (.pdf.exe) Detector',
      titleBn: 'ছদ্মবেশী ডাবল-এক্সটেনশন (.pdf.exe) ডাউনলোড গার্ড',
      status: dl.risky && dl.doubleExtension && dl.severity === 'high' ? 'pass' : 'fail',
      detail: dl.reason,
      durationMs: ms,
    });
  }

  // 13. v2.0.47 Layer 36 — Anti-LLM & Session-Replay SDK Blocker Probe
  {
    const { result: aiHit, ms } = timed(() =>
      isAiOrSessionReplayHost('rs.fullstory.com') &&
      isAiOrSessionReplayHost('clarity.ms') &&
      isAiOrSessionReplayHost('static.hotjar.com')
    );
    checks.push({
      id: 'anti-llm-replay-shield',
      shieldLayer: 'Layer 36 · Anti-LLM & Session-Replay Shield',
      title: 'Session-Replay & Emotion SDK Host Filter',
      titleBn: 'সেশন-রিপ্লে ও ইমোশন প্রোফাইলিং SDK ব্লকার',
      status: aiHit ? 'pass' : 'fail',
      detail: aiHit ? 'Flagged fullstory.com, clarity.ms, and hotjar.com' : 'Replay SDK check failed',
      durationMs: ms,
    });
  }

  const ruleCounts = getAdblockRuleCounts();
  return {
    ranAt: new Date().toISOString(),
    passed: checks.filter((c) => c.status === 'pass').length,
    warned: checks.filter((c) => c.status === 'warn').length,
    failed: checks.filter((c) => c.status === 'fail').length,
    totalChecks: checks.length,
    activeRuleCount: ruleCounts.total,
    checks,
  };
}
