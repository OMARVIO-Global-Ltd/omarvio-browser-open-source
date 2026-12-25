/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * OMARVIO BROWSER — Offline Tracker Company Reputation Engine (v2.0.47+)
 * Zero-server static registry mapping tracker domains to corporate parent,
 * headquarters country origin, risk score (0–100), category, and geo coordinates
 * for the on-device Global Threat Map inside Tracker Radar.
 */

export interface TrackerCompanyReputation {
  company: string;
  parent: string;
  countryCode: string;
  countryName: string;
  riskScore: number; // 0 (low) .. 100 (critical)
  riskLabel: 'Critical' | 'High' | 'Medium' | 'Low';
  category: string;
  // Normalized map coords in SVG viewBox (0..100 x 0..50)
  mapX: number;
  mapY: number;
}

interface ReputationRule extends TrackerCompanyReputation {
  suffixes: string[];
}

const REGION_COORDS: Record<string, { name: string; x: number; y: number }> = {
  US: { name: 'United States', x: 22, y: 19 },
  CA: { name: 'Canada', x: 21, y: 13 },
  GB: { name: 'United Kingdom', x: 48, y: 14 },
  DE: { name: 'Germany', x: 52, y: 15 },
  FR: { name: 'France', x: 49, y: 17 },
  IE: { name: 'Ireland', x: 46, y: 15 },
  CH: { name: 'Switzerland', x: 51, y: 17 },
  IL: { name: 'Israel', x: 59, y: 22 },
  RU: { name: 'Russia', x: 69, y: 12 },
  CN: { name: 'China', x: 77, y: 20 },
  SG: { name: 'Singapore', x: 78, y: 31 },
  JP: { name: 'Japan', x: 86, y: 19 },
  IN: { name: 'India', x: 70, y: 25 },
  BD: { name: 'Bangladesh', x: 74, y: 25 },
  CY: { name: 'Cyprus', x: 58, y: 21 },
  CZ: { name: 'Czechia', x: 54, y: 16 },
  MT: { name: 'Malta', x: 53, y: 21 },
  BZ: { name: 'Belize', x: 23, y: 27 },
  GLOBAL: { name: 'Unknown / Global CDN', x: 50, y: 38 },
};

const mk = (
  suffixes: string[],
  company: string,
  parent: string,
  countryCode: string,
  riskScore: number,
  category: string
): ReputationRule => {
  const geo = REGION_COORDS[countryCode] || REGION_COORDS.GLOBAL;
  const riskLabel: TrackerCompanyReputation['riskLabel'] =
    riskScore >= 80 ? 'Critical' : riskScore >= 60 ? 'High' : riskScore >= 35 ? 'Medium' : 'Low';
  return {
    suffixes,
    company,
    parent,
    countryCode,
    countryName: geo.name,
    riskScore,
    riskLabel,
    category,
    mapX: geo.x,
    mapY: geo.y,
  };
};

const REPUTATION_RULES: ReputationRule[] = [
  mk(['doubleclick.net', 'googlesyndication.com', 'googleadservices.com', 'googletagservices.com', 'adservice.google.com', '2mdn.net', 'admob.com'], 'Google Ads', 'Alphabet Inc.', 'US', 82, 'Ads'),
  mk(['google-analytics.com', 'googletagmanager.com'], 'Google Analytics', 'Alphabet Inc.', 'US', 74, 'Analytics'),
  mk(['connect.facebook.net', 'analytics.facebook.com', 'facebook.com', 'l.facebook.com', 'lm.facebook.com', 'l.instagram.com'], 'Meta / Facebook', 'Meta Platforms', 'US', 88, 'Social'),
  mk(['clarity.ms'], 'Microsoft Clarity', 'Microsoft Corp.', 'US', 78, 'SessionReplay'),
  mk(['bat.bing.com', 'ads.linkedin.com', 'px.ads.linkedin.com', 'adnxs.com'], 'Microsoft / Xandr', 'Microsoft Corp.', 'US', 76, 'Ads'),
  mk(['analytics.tiktok.com', 'bytedance.com'], 'ByteDance / TikTok', 'ByteDance Ltd.', 'SG', 86, 'Analytics'),
  mk(['amazon-adsystem.com'], 'Amazon Ads', 'Amazon Inc.', 'US', 72, 'Ads'),
  mk(['criteo.com', 'criteo.net'], 'Criteo', 'Criteo S.A.', 'FR', 79, 'Ads'),
  mk(['taboola.com'], 'Taboola', 'Taboola.com Ltd.', 'IL', 75, 'Ads'),
  mk(['outbrain.com', 'zemanta.com'], 'Outbrain', 'Outbrain Inc.', 'US', 73, 'Ads'),
  mk(['hotjar.com'], 'Hotjar', 'Contentsquare', 'MT', 80, 'SessionReplay'),
  mk(['fullstory.com'], 'FullStory', 'FullStory Inc.', 'US', 84, 'SessionReplay'),
  mk(['mouseflow.com'], 'Mouseflow', 'Mouseflow ApS', 'DE', 80, 'SessionReplay'),
  mk(['smartlook.com'], 'Smartlook', 'Cisco Systems', 'CZ', 77, 'SessionReplay'),
  mk(['heapanalytics.com'], 'Heap Analytics', 'Contentsquare', 'US', 76, 'SessionReplay'),
  mk(['logrocket.com', 'logrocket.io'], 'LogRocket', 'LogRocket Inc.', 'US', 81, 'SessionReplay'),
  mk(['omtrdc.net', 'demdex.net'], 'Adobe Audience', 'Adobe Inc.', 'US', 79, 'Fingerprinting'),
  mk(['mc.yandex.ru', 'an.yandex.ru', 'appmetrica.yandex.com', 'metrica.yandex.com', 'yandexadexchange.net'], 'Yandex Tracking', 'Yandex N.V.', 'RU', 84, 'Analytics'),
  mk(['ads-twitter.com', 'analytics.twitter.com'], 'X / Twitter Ads', 'X Corp.', 'US', 74, 'Social'),
  mk(['quantserve.com'], 'Quantcast', 'Quantcast Corp.', 'US', 70, 'Analytics'),
  mk(['scorecardresearch.com'], 'Comscore', 'Comscore Inc.', 'US', 72, 'Analytics'),
  mk(['appsflyer.com'], 'AppsFlyer', 'AppsFlyer Ltd.', 'IL', 81, 'Analytics'),
  mk(['adjust.com'], 'Adjust', 'AppLovin Corp.', 'DE', 79, 'Analytics'),
  mk(['branch.io'], 'Branch Metrics', 'Branch Inc.', 'US', 75, 'Analytics'),
  mk(['fpjs.io', 'fingerprint.com'], 'FingerprintJS', 'FingerprintJS Inc.', 'US', 94, 'Fingerprinting'),
  mk(['id5-sync.com'], 'ID5 Identity', 'ID5 Technology', 'GB', 85, 'Fingerprinting'),
  mk(['liveramp.com', 'rlcdn.com'], 'LiveRamp', 'LiveRamp Holdings', 'US', 86, 'Fingerprinting'),
  mk(['bluekai.com'], 'Oracle BlueKai', 'Oracle Corp.', 'US', 89, 'Fingerprinting'),
  mk(['krxd.net'], 'Salesforce DMP', 'Salesforce Inc.', 'US', 82, 'Fingerprinting'),
  mk(['mixpanel.com'], 'Mixpanel', 'Mixpanel Inc.', 'US', 65, 'Analytics'),
  mk(['segment.io', 'segment.com'], 'Twilio Segment', 'Twilio Inc.', 'US', 68, 'Analytics'),
  mk(['amplitude.com'], 'Amplitude', 'Amplitude Inc.', 'US', 64, 'Analytics'),
  mk(['pubmatic.com'], 'PubMatic', 'PubMatic Inc.', 'US', 73, 'Ads'),
  mk(['openx.net'], 'OpenX', 'OpenX Technologies', 'US', 71, 'Ads'),
  mk(['rubiconproject.com'], 'Magnite / Rubicon', 'Magnite Inc.', 'US', 72, 'Ads'),
  mk(['popads.net', 'popcash.net'], 'PopAds / PopCash', 'Ad Network Broker', 'CY', 87, 'Ads'),
  mk(['propellerads.com', 'monetag.com'], 'PropellerAds', 'PropellerAds Ltd.', 'CY', 86, 'Ads'),
  mk(['adsterra.com', 'effectivegatecpm.com'], 'Adsterra', 'Adsterra Network', 'CY', 88, 'Ads'),
  mk(['coinhive.com', 'coin-hive.com', 'cryptoloot.pro', 'jsecoin.com', 'minero.cc', 'adsco.re', 'malware-traffic.net'], 'Malware / Miner', 'Threat Actor', 'GLOBAL', 98, 'Malware'),
  mk(['eskimi.com'], 'Eskimi', 'Eskimi DSP', 'GB', 69, 'Ads'),
  mk(['inmobi.com', 'adgebra.co.in', 'forkmedia.in'], 'South-Asia Ad Broker', 'Regional Ad Network', 'IN', 71, 'Ads'),
  mk(['purplepatch.online', 'green-red.com'], 'Regional Ad Broker', 'Local Ad Network', 'BD', 66, 'Ads'),
  mk(['openai.com', 'anthropic.com', 'bytespider', 'ccbot'], 'AI Crawler / Scraper', 'LLM Scraping Bot', 'US', 62, 'AI_Scraper'),
];

export function lookupTrackerReputation(hostOrCompany: string): TrackerCompanyReputation {
  const clean = String(hostOrCompany || '').trim().toLowerCase().replace(/^www\./, '');
  for (const rule of REPUTATION_RULES) {
    if (
      clean === rule.company.toLowerCase() ||
      rule.suffixes.some((s) => clean === s || clean.endsWith(`.${s}`))
    ) {
      return {
        company: rule.company,
        parent: rule.parent,
        countryCode: rule.countryCode,
        countryName: rule.countryName,
        riskScore: rule.riskScore,
        riskLabel: rule.riskLabel,
        category: rule.category,
        mapX: rule.mapX,
        mapY: rule.mapY,
      };
    }
  }
  const geo = REGION_COORDS.GLOBAL;
  const fallbackScore = clean.includes('miner') || clean.includes('phish')
    ? 95
    : clean.includes('fingerprint') || clean.includes('replay')
    ? 85
    : clean.includes('ad') || clean.includes('pixel')
    ? 68
    : 52;
  return {
    company: hostOrCompany || 'Third-Party Tracker',
    parent: 'Independent / Unverified',
    countryCode: 'GLOBAL',
    countryName: geo.name,
    riskScore: fallbackScore,
    riskLabel: fallbackScore >= 80 ? 'Critical' : fallbackScore >= 60 ? 'High' : 'Medium',
    category: 'Analytics',
    mapX: geo.x,
    mapY: geo.y,
  };
}

export interface ThreatMapPoint {
  countryCode: string;
  countryName: string;
  mapX: number;
  mapY: number;
  hits: number;
  maxRisk: number;
  companies: string[];
}

export function aggregateThreatMap(
  entries: Array<{ host: string; company: string; count: number }>
): ThreatMapPoint[] {
  const byCountry = new Map<string, ThreatMapPoint>();
  for (const item of entries) {
    const rep = lookupTrackerReputation(item.host || item.company);
    const prev = byCountry.get(rep.countryCode);
    if (prev) {
      prev.hits += Math.max(1, item.count);
      prev.maxRisk = Math.max(prev.maxRisk, rep.riskScore);
      if (!prev.companies.includes(rep.company)) {
        prev.companies.push(rep.company);
      }
    } else {
      byCountry.set(rep.countryCode, {
        countryCode: rep.countryCode,
        countryName: rep.countryName,
        mapX: rep.mapX,
        mapY: rep.mapY,
        hits: Math.max(1, item.count),
        maxRisk: rep.riskScore,
        companies: [rep.company],
      });
    }
  }
  return Array.from(byCountry.values()).sort((a, b) => b.hits - a.hits);
}
