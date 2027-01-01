/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * OMARVIO GLOBAL LTD. — Single Source of Truth Company, Brand, Legal & Social Profile
 * Update any company link, ID, slogan, or policy point here and it updates across Settings,
 * Privacy, User Guide, Terms, Feedback, and About views automatically.
 */

import {
  OMARVIO_OPENSOURCE_REPO,
  OMARVIO_PUBLIC_APK_REPO,
  OMARVIO_PUBLIC_DESKTOP_REPO,
  OMARVIO_WEB_DOMAIN,
} from '../engine/version';

export interface OfficialLinkItem {
  id: string;
  label: string;
  handle: string;
  url: string;
  category: 'store' | 'social' | 'developer' | 'support';
}

export const OMARVIO_COMPANY = {
  companyName: 'OMARVIO GLOBAL LTD.',
  productName: 'OMARVIO BROWSER',
  storeName: 'OMARVIO App Store',
  slogan: 'My Phone, My Data – Why Surrender It To Others!',
  developerName: 'MR OMAR',
  officialHandle: 'omarvio.official',
  ids: {
    oid: '01',
    odr: '025-80',
    oma: '01',
  },
  email: 'omarvio@cc.cc',
  secondaryEmail: 'omarvio.official@gmail.com',
  orcidUrl: 'https://orcid.org/0009-0000-4326-3343',
  images: {
    logo: './assets/omarvio-browser-profile.png',
    companyLogo: './assets/omarvio-search-logo.png',
    companyBanner: './assets/omarvio-company-banner.jpg',
    productPoster: './assets/omarvio-og-preview.jpg',
  },
  websites: {
    officialWebsite: 'https://omarvio.pages.dev',
    browserPwa: OMARVIO_WEB_DOMAIN,
    appStore: 'https://omarvio-app.pages.dev',
    hybridStore: 'https://com-omarvio-hybridstore.pages.dev/',
    webPortal: 'https://omarvio.cc.cc',
    globalHub: 'https://omarvio-global-ltd.pages.dev',
  },
  github: {
    officialOrg: 'https://github.com/omarvio-official',
    openSourceAudit: `https://github.com/${OMARVIO_OPENSOURCE_REPO}`,
    apkReleases: `https://github.com/${OMARVIO_PUBLIC_APK_REPO}`,
    desktopReleases: `https://github.com/${OMARVIO_PUBLIC_DESKTOP_REPO}`,
  },
  socialLinks: [
    {
      id: 'official-website',
      label: 'OMARVIO GLOBAL LTD. (Official Website)',
      handle: 'omarvio.pages.dev',
      url: 'https://omarvio.pages.dev',
      category: 'store',
    },
    {
      id: 'app-store',
      label: 'OMARVIO App Store',
      handle: 'omarvio-app.pages.dev',
      url: 'https://omarvio-app.pages.dev',
      category: 'store',
    },
    {
      id: 'hybrid-store',
      label: 'OMARVIO Hybrid Store',
      handle: 'com-omarvio-hybridstore',
      url: 'https://com-omarvio-hybridstore.pages.dev/',
      category: 'store',
    },
    {
      id: 'web-portal',
      label: 'Web: OMARVIO',
      handle: 'omarvio.cc.cc',
      url: 'https://omarvio.cc.cc',
      category: 'store',
    },
    {
      id: 'company-hub',
      label: 'OMARVIO GLOBAL LTD. Hub',
      handle: 'omarvio-global-ltd.pages.dev',
      url: 'https://omarvio-global-ltd.pages.dev',
      category: 'store',
    },
    {
      id: 'github-official',
      label: 'GitHub Official',
      handle: '@omarvio-official',
      url: 'https://github.com/omarvio-official',
      category: 'developer',
    },
    {
      id: 'github-apk',
      label: 'Android APK Releases',
      handle: OMARVIO_PUBLIC_APK_REPO.split('/').pop() || 'omarvio.browser.apk',
      url: `https://github.com/${OMARVIO_PUBLIC_APK_REPO}`,
      category: 'developer',
    },
    {
      id: 'github-opensource',
      label: 'Open-Source Audit Repo',
      handle: OMARVIO_OPENSOURCE_REPO,
      url: `https://github.com/${OMARVIO_OPENSOURCE_REPO}`,
      category: 'developer',
    },
    {
      id: 'github-desktop',
      label: 'Windows & Linux Releases',
      handle: OMARVIO_PUBLIC_DESKTOP_REPO.split('/').pop() || 'omarvio.browser.desktop',
      url: `https://github.com/${OMARVIO_PUBLIC_DESKTOP_REPO}`,
      category: 'developer',
    },
    {
      id: 'orcid',
      label: 'ORCID Research ID',
      handle: '0009-0000-4326-3343',
      url: 'https://orcid.org/0009-0000-4326-3343',
      category: 'developer',
    },
    {
      id: 'telegram',
      label: 'Telegram',
      handle: '@omarvio_app',
      url: 'https://t.me/omarvio_app',
      category: 'social',
    },
    {
      id: 'facebook',
      label: 'Facebook',
      handle: '@omarvio.official',
      url: 'https://www.facebook.com/omarvio.official',
      category: 'social',
    },
    {
      id: 'instagram',
      label: 'Instagram',
      handle: '@omarvio.official',
      url: 'https://www.instagram.com/omarvio.official',
      category: 'social',
    },
    {
      id: 'threads',
      label: 'Threads',
      handle: '@omarvio.official',
      url: 'https://www.threads.com/@omarvio.official',
      category: 'social',
    },
    {
      id: 'youtube',
      label: 'YouTube',
      handle: '@omarvio',
      url: 'https://youtube.com/@omarvio',
      category: 'social',
    },
    {
      id: 'x',
      label: 'X (Twitter)',
      handle: '@omarvio_app',
      url: 'https://x.com/omarvio_app',
      category: 'social',
    },
    {
      id: 'linkedin',
      label: 'LinkedIn',
      handle: 'in/omarvio',
      url: 'https://www.linkedin.com/in/omarvio',
      category: 'social',
    },
  ] as OfficialLinkItem[],
};

export interface BilingualGuidePoint {
  titleEn: string;
  bodyEn: string;
  titleBn: string;
  bodyBn: string;
}

export const SIMPLE_USER_GUIDE_POINTS: BilingualGuidePoint[] = [
  {
    titleEn: 'No Account Required — Open & Browse Instantly',
    bodyEn:
      'You never need to sign up, share a phone number, or create an account. Everything works immediately on your device.',
    titleBn: 'কোনো অ্যাকাউন্ট বা সাইন-আপ লাগবে না',
    bodyBn:
      'ফোন নম্বর, ইমেইল বা লগইন ছাড়াই ইনস্টল করার সাথে সাথেই নিরাপদে ব্রাউজিং শুরু করতে পারবেন।',
  },
  {
    titleEn: 'Ads & Trackers Blocked Before Pages Load',
    bodyEn:
      'Annoying pop-ups, hidden trackers, and scam links are stopped automatically so pages open faster and save mobile data.',
    titleBn: 'বিজ্ঞাপন ও ট্র্যাকার লোড হওয়ার আগেই বন্ধ',
    bodyBn:
      'বিরক্তিকর বিজ্ঞাপন, পপ-আপ ও ফিশিং লিংক স্বয়ংক্রিয়ভাবে আটকে যায়, ফলে ইন্টারনেট ডেটা ও ব্যাটারি দুটোই বাঁচে।',
  },
  {
    titleEn: 'One Clean Search Bar + World AI',
    bodyEn:
      'Search cleanly with OMARVIO Search or pick Google, Brave, DuckDuckGo, or Bing anytime, plus reach top AI tools in one tap.',
    titleBn: 'এক সার্চ বারেই নিরাপদ সার্চ ও জনপ্রিয় AI',
    bodyBn:
      'ইচ্ছেমতো OMARVIO Search, Google, DuckDuckGo বা Brave বেছে নিন এবং ১-ট্যাপেই বিশ্বের সেরা AI টুল ব্যবহার করুন।',
  },
  {
    titleEn: 'Listen to Any Article & Read Without Clutter',
    bodyEn:
      'Turn on Reading Mode on any news or blog page to strip ads and press Listen to hear the article hands-free.',
    titleBn: 'বিজ্ঞাপন ছাড়া পড়ুন ও অডিওতে শুনুন',
    bodyBn:
      'যেকোনো নিউজ বা আর্টিকেলে Reader Mode চালু করে পরিষ্কারভাবে পড়ুন এবং Listen বাটনে চাপ দিয়ে শুনে নিন।',
  },
  {
    titleEn: '1-Tap Panic Wipe & Encrypted Local Vault',
    bodyEn:
      'Lock private bookmarks behind a PIN on your own device and clear all open tabs and memory in one tap whenever needed.',
    titleBn: '১-ট্যাপে সব মুছুন ও ভল্টে নিরাপদ রাখুন',
    bodyBn:
      'আপনার ব্যক্তিগত বুকমার্ক PIN দিয়ে নিজের ফোনেই লক রাখুন এবং চাইলে প্যানিক বাটনে ১-ট্যাপে সব ট্যাব ও মেমোরি মুছে ফেলুন।',
  },
];

export const STRONG_PRIVACY_PROMISES: BilingualGuidePoint[] = [
  {
    titleEn: 'Zero Tracking, Zero Selling, Zero Hidden Servers',
    bodyEn:
      'OMARVIO GLOBAL LTD. never collects, stores, sells, or shares your browsing history, searches, scratchpad notes, passwords, or location with anyone.',
    titleBn: 'জিরো ট্র্যাকিং ও জিরো ডেটা বিক্রি',
    bodyBn:
      'আপনার সার্চ, দেখা ওয়েবসাইট, নোটস, বুকমার্ক বা ব্যক্তিগত তথ্য কখনোই কোনো সার্ভারে জমা রাখা হয় না বা কারও কাছে বিক্রি করা হয় না।',
  },
  {
    titleEn: '100% On-Device Storage & AES-256 Encrypted Vault',
    bodyEn:
      'Bookmarks, history, downloads, and Vault PIN stay locked inside your own device memory using Web Crypto AES-GCM-256 and Android Keystore/Biometrics.',
    titleBn: 'সব তথ্য ১০০% আপনার ডিভাইসেই এনক্রিপ্টেড থাকে',
    bodyBn:
      'ইতিহাস, বুকমার্ক, ভল্ট PIN ও সেটিংস শুধু আপনার ফোন বা কম্পিউটারেই AES-256/Biometric সুরক্ষায় থাকে—কোনো গোপন ডেটাবেস নেই।',
  },
  {
    titleEn: '38-Layer Privacy Shields (Core L1–L28 + Advanced L29–L38 — Web/PWA Sandbox Limits)',
    bodyEn:
      'Due to browser sandbox limitations, the Web/PWA version cannot perform network-level privacy protections such as ad/tracker blocking, fingerprinting protection, redirect/bounce tracking blocking, script-level blocking, third-party storage isolation, mixed-content blocking, or live tracking detection. These shields run natively on Android, Windows, and Linux (with ETag eviction L31 on Desktop, TLS cert-change warning L35 on Android, and ML-KEM-768 PQC in Web/Desktop JS Vault vs. Android Keystore AES-256-GCM + Hybrid Envelope).',
    titleBn: '৩৮-লেয়ার প্রাইভেসি শিল্ড (Core L1–L28 + Advanced L29–L38 — Web/PWA সীমাবদ্ধতা)',
    bodyBn:
      'ব্রাউজার স্যান্ডবক্স সীমাবদ্ধতার কারণে Web/PWA ভার্সনে নেটওয়ার্ক অ্যাড/ট্র্যাকার ব্লকিং, ফিঙ্গারপ্রিন্টিং সুরক্ষা, রিডাইরেক্ট/বাউন্স ট্র্যাকিং ব্লকিং, স্ক্রিপ্ট ব্লকিং, থার্ড-পার্টি স্টোরেজ আইসোলেশন, মিক্সড-কনটেন্ট ব্লকিং এবং লাইভ ট্র্যাকিং ডিটেকশন কাজ করে না—এগুলো Android, Windows এবং Linux ভার্সনে কার্যকর (ETag L31 Desktop-এ, TLS পরিবর্তন সতর্কতা L35 Android-এ, এবং ML-KEM-768 Web/Desktop JS ভল্টে ও Android-এ Keystore AES-256-GCM ব্যবহৃত হয়)।',
  },
  {
    titleEn: 'Zero-Residue Tracker Reset & 1-Tap Panic Wipe',
    bodyEn:
      'Blocked tracker counts and logs reset cleanly to 0 immediately when closing tabs, returning Home, wiping data, or tapping Reset—never lingering until restart.',
    titleBn: 'জিরো-রেসিডিউ ট্র্যাকার রিসেট ও ১-ট্যাপ Panic Wipe',
    bodyBn:
      'ট্যাব বন্ধ, হোমে ফেরা, Clear Data, Panic Wipe বা রিসেট চাপার সাথে সাথেই ট্র্যাকার কাউন্টার ও লগ তাৎক্ষণিকভাবে ০ হয়ে যায়।',
  },
  {
    titleEn: 'Selective HTTPS Permissions (Location, Camera & Mic)',
    bodyEn:
      'Sites may request Geolocation, Camera, or Microphone only over HTTPS and only after your explicit per-origin confirmation—with zero background polling.',
    titleBn: 'নিরাপদ HTTPS-অনলি সিলেক্টিভ পারমিশন (লোকেশন ও মিডিয়া)',
    bodyBn:
      'শুধুমাত্র নিরাপদ HTTPS সাইটে আপনি অনুমতি দিলেই লোকেশন, ক্যামেরা বা মাইক্রোফোন চালু হয়—ব্যাকগ্রাউন্ডে কোনো লোকেশন নেওয়া হয় না।',
  },
  {
    titleEn: 'Built for Worldwide Privacy Rights (GDPR / CCPA)',
    bodyEn:
      'Every user globally holds total ownership: inspect live Tracker Radar logs, manage HTTPS exceptions, export Vault backups, or wipe everything at any second.',
    titleBn: 'সারা বিশ্বের ব্যবহারকারীর পূর্ণ অধিকার',
    bodyBn:
      'পৃথিবীর যেকোনো প্রান্ত থেকেই আপনি যেকোনো সময় আপনার ডিভাইসের সব ডেটা দেখতে, ব্যাকআপ নিতে বা সম্পূর্ণ মুছে ফেলতে পারবেন।',
  },
];

export interface PrivacyShieldDocItem {
  id: string;
  nameEn: string;
  nameBn: string;
  descEn: string;
  descBn: string;
}

export const OMARVIO_28_PRIVACY_SHIELDS: PrivacyShieldDocItem[] = [
  {
    id: 'easylist',
    nameEn: '1. EasyList Ad Blocker',
    nameBn: '১. EasyList অ্যাড ব্লকার',
    descEn: 'Stops intrusive display banners, pop-ups, and ad network frames locally.',
    descBn: 'বিরক্তিকর ব্যানার, পপ-আপ ও অ্যাড-ফ্রেম লোড হওয়ার আগেই আটকায়।',
  },
  {
    id: 'easyprivacy',
    nameEn: '2. EasyPrivacy Tracker Shield',
    nameBn: '২. EasyPrivacy ট্র্যাকার শিল্ড',
    descEn: 'Blocks analytics scripts, session-replay recorders, and tracking beacons.',
    descBn: 'অ্যানালিটিক্স স্ক্রিপ্ট, সেশন-রিপ্লে ও ট্র্যাকিং বীকন বন্ধ করে।',
  },
  {
    id: 'privacy-badger',
    nameEn: '3. Privacy Badger Heuristics',
    nameBn: '৩. Privacy Badger অ্যালগরিদম',
    descEn: 'Neutralizes third-party domains performing covert cross-site tracking.',
    descBn: 'গোপনে ক্রস-সাইট ট্র্যাকিং করা থার্ড-পার্টি ডোমেইন ব্লক করে।',
  },
  {
    id: 'peter-lowe',
    nameEn: '4. Peter Lowe Host List',
    nameBn: '৪. Peter Lowe হোস্ট লিস্ট',
    descEn: 'High-speed local host-level blocking for verified ad & tracker servers.',
    descBn: 'তালিকাভুক্ত বিজ্ঞাপন ও ট্র্যাকিং সার্ভারের সংযোগ তাৎক্ষণিক আটকায়।',
  },
  {
    id: 'adguard',
    nameEn: '5. AdGuard Base & Mobile Rules',
    nameBn: '৫. AdGuard বেস ও মোবাইল রুলস',
    descEn: 'Blocks mobile in-app ads, telemetry pixels, and regional ad overlays.',
    descBn: 'মোবাইল ওয়েব ও ভিডিও প্লেয়ারের বাড়তি অ্যাড নেটওয়ার্ক ব্লক করে।',
  },
  {
    id: 'regional',
    nameEn: '6. Regional & Bangla Filter List',
    nameBn: '৬. আঞ্চলিক ও বাংলা ফিল্টার লিস্ট',
    descEn: 'Targets South-Asian push pop-ups, affiliate redirects, and news portal trackers.',
    descBn: 'বাংলা ও দক্ষিণ এশীয় সাইটের অযাচিত পপ-আপ ও রিডাইরেক্ট অ্যাড আটকায়।',
  },
  {
    id: 'malware',
    nameEn: '7. Malware & Crypto-Miner Defense',
    nameBn: '৭. ম্যালওয়্যার ও মাইনার সুরক্ষা',
    descEn: 'Stops known malicious payloads and unauthorized browser cryptomining scripts.',
    descBn: 'ক্ষতিকর ম্যালওয়্যার পে-লোড ও ক্রিপ্টো-মাইনার স্ক্রিপ্ট বন্ধ করে।',
  },
  {
    id: 'phishing',
    nameEn: '8. Semantic Anti-Phishing Shield',
    nameBn: '৮. সেমান্টিক অ্যান্টি-ফিশিং শিল্ড',
    descEn: 'Detects spoofed banking/login clones while safeguarding genuine regional Google & Microsoft portals.',
    descBn: 'নকল লগইন পেজ ধরলে সতর্ক করে এবং আসল Google/Microsoft পোর্টাল সচল রাখে।',
  },
  {
    id: 'annoyances',
    nameEn: '9. Smart Cookie Auto-Rejector',
    nameBn: '৯. স্মার্ট কুকি অটো-রিজেক্টর',
    descEn: 'Dismisses tracking cookie popups cleanly without hiding real forms or OAuth modals.',
    descBn: 'অরিজিনাল ফর্ম বা লগইন না ঢেকে বিরক্তিকর কুকি পপ-আপ প্রত্যাখ্যান করে।',
  },
  {
    id: 'anti-adblock-defuser',
    nameEn: '10. Anti-Adblock Scriptlet Defuser',
    nameBn: '১০. অ্যান্টি-অ্যাডব্লক ডিফিউজার',
    descEn: 'Neutralizes adblock-detector traps and "disable adblocker" overlays via safe Abort-on-Property guards.',
    descBn: 'বিজ্ঞাপন ব্লকার শনাক্তকারী স্ক্রিপ্ট ও সাইট ব্লক পপ-আপ অকেজো করে দেয়।',
  },
  {
    id: 'ubo-syntax-parser',
    nameEn: '11. uBO Network Rule & Third-Party Engine',
    nameBn: '১১. uBO নেটওয়ার্ক রুল ও থার্ড-পার্টি ইঞ্জিন',
    descEn: 'Evaluates ||domain^, @@ exceptions, $third-party, $script, and $subdocument filters.',
    descBn: '||domain^, @@ ব্যতিক্রম ও $third-party রুল সরাসরি ব্রাউজারে যাচাই করে।',
  },
  {
    id: 'doh',
    nameEn: '12. Encrypted Private DNS (DoH / DoT)',
    nameBn: '১২. এনক্রিপ্টেড Private DNS (DoH/DoT)',
    descEn: 'Routes DNS lookups via Cloudflare, Quad9, AdGuard, or your custom DoH host.',
    descBn: 'Cloudflare, Quad9, AdGuard বা কাস্টম DoH দিয়ে DNS এনক্রিপ্ট করে।',
  },
  {
    id: 'cname',
    nameEn: '13. CNAME Cloaking Defense',
    nameBn: '১৩. CNAME ক্লোকিং সুরক্ষা',
    descEn: 'Uncovers trackers disguised under first-party subdomains via DNS CNAME checks.',
    descBn: 'ফার্স্ট-পার্টি সাবডোমেইনের আড়ালে লুকানো ট্র্যাকার DNS চেক করে ধরে।',
  },
  {
    id: 'bounce-eviction',
    nameEn: '14. Bounce-Tracking Cookie Eviction',
    nameBn: '১৪. বাউন্স-ট্র্যাকিং কুকি ইভিকশন',
    descEn: 'Strips cookies and storage set by intermediate redirect/bounce tracking domains.',
    descBn: 'লিংক রিডাইরেক্টের মাঝে লুকিয়ে বসানো ট্র্যাকিং কুকি স্বয়ংক্রিয়ভাবে মুছে দেয়।',
  },
  {
    id: 'webrtc',
    nameEn: '15. WebRTC IP Leak Shield',
    nameBn: '১৫. WebRTC IP লিক শিল্ড',
    descEn: 'Prevents local LAN and VPN IP addresses from leaking via WebRTC candidates.',
    descBn: 'WebRTC সংযোগে আসল লোকাল বা VPN IP ফাঁস হওয়া আটকায়।',
  },
  {
    id: 'referrer-params',
    nameEn: '16. SSO-Safe Referrer & Link Cleaner',
    nameBn: '১৬. SSO-সেফ রেফারার ও লিংক ক্লিনার',
    descEn: 'Strips fbclid/gclid/utm_* parameters and trims cross-origin referrers safely.',
    descBn: 'fbclid/gclid/utm_* প্যারামিটার ছাঁটাই করে এবং সাইন-ইন ঠিক রাখে।',
  },
  {
    id: 'dnt-gpc',
    nameEn: '17. DNT & Global Privacy Control',
    nameBn: '১৭. DNT ও Global Privacy Control',
    descEn: 'Broadcasts DNT: 1 and Sec-GPC: 1 headers across network requests.',
    descBn: 'প্রতিটি রিকোয়েস্টে DNT: 1 ও Sec-GPC: 1 হেডার পাঠায়।',
  },
  {
    id: 'chameleon',
    nameEn: '18. Chameleon Canvas, Audio & DOMRect Shield',
    nameBn: '১৮. ক্যামেলিয়ন ক্যানভাস, অডিও ও DOMRect শিল্ড',
    descEn: 'Randomizes Canvas readback, AudioBuffer/AnalyserNode, and font DOMRect geometry.',
    descBn: 'Canvas, অডিও ও DOMRect টেক্সট মেজারমেন্ট ফিঙ্গারপ্রিন্ট ব্লক করে।',
  },
  {
    id: 'offscreen-webgl',
    nameEn: '19. OffscreenCanvas & WebGL Guard',
    nameBn: '১৯. OffscreenCanvas ও WebGL সুরক্ষা',
    descEn: 'Extends anti-fingerprinting to background WebWorker OffscreenCanvas & WebGL shaders.',
    descBn: 'WebGL ও ব্যাকগ্রাউন্ড OffscreenCanvas দিয়ে হার্ডওয়্যার শনাক্তকরণ ঠেকায়।',
  },
  {
    id: 'hardware-screen-norm',
    nameEn: '20. Hardware & Screen Normalization',
    nameBn: '২০. হার্ডওয়্যার ও স্ক্রিন নরমালাইজেশন',
    descEn: 'Masks distinctive deviceMemory, hardwareConcurrency, and colorDepth vectors.',
    descBn: 'CPU কোর, RAM ও স্ক্রিন মেট্রিক্স ব্যবহার করে ট্র্যাকিং করা কঠিন করে।',
  },
  {
    id: 'document-start-injection',
    nameEn: '21. Document-Start Early Subframe Injection',
    nameBn: '২১. ডকুমেন্ট-স্টার্ট আর্লি ইনজেকশন',
    descEn: 'Injects privacy hooks via Android WebViewCompat / Electron frame hooks before page scripts run.',
    descBn: 'ওয়েবপেজের মূল স্ক্রিপ্ট চালুর আগেই মূল ফ্রেম ও সাব-ফ্রেমে সুরক্ষা বসায়।',
  },
  {
    id: 'local-net',
    nameEn: '22. Local Network Port-Scan Shield',
    nameBn: '২২. লোকাল নেটওয়ার্ক পোর্ট-স্ক্যান শিল্ড',
    descEn: 'Blocks public pages from probing localhost or 192.168.x.x router ports.',
    descBn: 'পাবলিক সাইট থেকে localhost বা রাউটার IP পোর্ট স্ক্যান আটকায়।',
  },
  {
    id: 'sensor-battery',
    nameEn: '23. Sensor & Battery API Spoofing',
    nameBn: '২৩. সেন্সর ও ব্যাটারি স্পুফিং',
    descEn: 'Protects battery charge state and accelerometer/gyroscope motion signatures.',
    descBn: 'ব্যাটারি ও মোশন সেন্সরের মাধ্যমে গোপন প্রোফাইলিং বন্ধ করে।',
  },
  {
    id: 'ultrasonic',
    nameEn: '24. Ultrasonic Cross-Device Blocker',
    nameBn: '২৪. আল্ট্রাসনিক ক্রস-ডিভাইস ব্লকার',
    descEn: 'Silences 17.5–22 kHz audio tracking beacons inside WebAudio streams.',
    descBn: '১৮-২২ kHz অদৃশ্য শব্দতরঙ্গের মাধ্যমে ডিভাইস লিংকিং বন্ধ করে।',
  },
  {
    id: 'exif',
    nameEn: '25. Lossless Binary JPEG/PNG EXIF Stripper',
    nameBn: '২৫. লসলেস বাইনারি ছবি EXIF ক্লিনার',
    descEn: 'Losslessly strips APP1 EXIF/GPS/XMP and PNG eXIf/tEXt binary chunks without quality loss.',
    descBn: 'ছবির মান নষ্ট না করেই সরাসরি বাইনারি থেকে GPS/EXIF মেটাডেটা মুছে ফেলে।',
  },
  {
    id: 'prompt-pixel-sanitizer',
    nameEn: '26. AI Prompt & 1×1 Pixel Sanitizer',
    nameBn: '২৬. AI প্রম্পট ও ১×১ পিক্সেল স্যানিটাইজার',
    descEn: 'Removes hidden 1×1 tracking pixels and concealed prompt-injection instructions.',
    descBn: 'অদৃশ্য ১×১ ট্র্যাকিং পিক্সেল এবং লুকানো AI Prompt Injection সরায়।',
  },
  {
    id: 'active-deception',
    nameEn: '27. Honey-Token Active Deception',
    nameBn: '২৭. অ্যাক্টিভ ডিসেপশন (Honey-Token)',
    descEn: 'Feeds synthetic 200 OK tokens to blocked analytics requests so sites never break.',
    descBn: 'ব্লকড ট্র্যাকারে ভুয়া 200 OK পাঠায় যাতে অ্যানালিটিক্স অকেজো হয় ও সাইট ঠিক থাকে।',
  },
  {
    id: 'behavioral-decoy',
    nameEn: '28. Behavioral Timing Jitter & Decoy Chaff',
    nameBn: '২৮. টাইমিং জিটর ও ডিকয় ট্র্যাফিক',
    descEn: 'Adds keystroke/pointer timing jitter (bypassed on CAPTCHAs) plus optional decoy chaff.',
    descBn: 'টাইপিং/মাউস প্যাটার্নে জিটর যোগ করে আচরণগত বায়োমেট্রিক ট্র্যাকিং আটকায়।',
  },
  {
    id: 'storage-partitioning',
    nameEn: '29. Persona Storage Partitioning',
    nameBn: '২৯. পারসোনা স্টোরেজ পার্টিশনিং',
    descEn: 'Separates Default, Work, Research & Ephemeral sessions (Chromium partitions on Desktop; cookie/storage flush on Android).',
    descBn: 'ডিফল্ট, ওয়ার্ক, রিসার্চ ও এফেমেরাল সেশনের কুকি ও স্টোরেজ আলাদা রাখে।',
  },
  {
    id: 'supercookie-guard',
    nameEn: '30. Favicon & Supercookie Guard',
    nameBn: '৩০. ফেভিকন ও সুপারকুকি গার্ড',
    descEn: 'Strips tracking query parameters from favicon <link> tags to prevent cache-based supercookies.',
    descBn: 'ফেভিকন লিংকের ট্র্যাকিং প্যারামিটার মুছে ক্যাশ-ভিত্তিক সুপারকুকি আটকায়।',
  },
  {
    id: 'etag-eviction',
    nameEn: '31. Third-Party ETag Cache Eviction (Desktop)',
    nameBn: '৩১. থার্ড-পার্টি ETag ক্যাশ ইভিকশন (Desktop)',
    descEn: 'Strips If-None-Match / ETag headers on cross-site subresources inside the Desktop Electron engine.',
    descBn: 'ডেস্কটপ Electron ইঞ্জিনে থার্ড-পার্টি সাবরিসোর্সের ETag/If-None-Match হেডার বাদ দেয়।',
  },
  {
    id: 'download-origin-guard',
    nameEn: '32. Double-Extension Download Guard',
    nameBn: '৩২. ডাবল-এক্সটেনশন ডাউনলোড গার্ড',
    descEn: 'Blocks disguised executable downloads (e.g. .pdf.exe, .jpg.apk) before saving to disk.',
    descBn: 'ছদ্মবেশী ডাবল-এক্সটেনশন ফাইল (.pdf.exe, .jpg.apk ইত্যাদি) ডাউনলোডের আগেই আটকায়।',
  },
  {
    id: 'clipboard-auto-clear',
    nameEn: '33. Clipboard Read-Guard & Auto-Clear',
    nameBn: '৩৩. ক্লিপবোর্ড রিড-গার্ড ও অটো-ক্লিয়ার',
    descEn: 'Blocks silent clipboard.readText() outside a 2.5s user paste gesture and supports auto-clear.',
    descBn: 'ব্যবহারকারীর পেস্ট ছাড়া নীরবে ক্লিপবোর্ড পড়া আটকায়।',
  },
  {
    id: 'permission-firewall',
    nameEn: '34. Silent Permission Firewall',
    nameBn: '৩৪. সাইলেন্ট পারমিশন ফায়ারওয়াল',
    descEn: 'Denies background clipboard-read, notification spam, and untrusted HTTP hardware requests.',
    descBn: 'ব্যাকগ্রাউন্ড ক্লিপবোর্ড, নোটিফিকেশন স্প্যাম ও অনিরাপদ HTTP হার্ডওয়্যার অনুরোধ আটকায়।',
  },
  {
    id: 'tls-change-warning',
    nameEn: '35. TLS Certificate-Change Warning (Android)',
    nameBn: '৩৫. TLS সার্টিফিকেট পরিবর্তন সতর্কতা (Android)',
    descEn: 'Pins leaf certificate hashes per host on Android WebView; Desktop uses Chromium native TLS checks.',
    descBn: 'Android WebView-এ প্রতি হোস্টের TLS সার্টিফিকেট পরিবর্তন শনাক্ত করে সতর্ক করে; Desktop Chromium TLS ব্যবহার করে।',
  },
  {
    id: 'anti-llm-emotion',
    nameEn: '36. Anti-AI Replay & TDM Reservation',
    nameBn: '৩৬. অ্যান্টি-AI রিপ্লে ও TDM রিজার্ভেশন',
    descEn: 'Blocks 16 session-replay trackers and sets tdm-reservation=1 opt-out metadata.',
    descBn: '১৬টি সেশন-রিপ্লে ট্র্যাকার আটকায় ও AI স্ক্র্যাপিং অপ্ট-আউট সিগন্যাল (tdm-reservation=1) পাঠায়।',
  },
  {
    id: 'strict-blind-mode',
    nameEn: '37. Strict Blind Mode & Timer Quantizer',
    nameBn: '৩৭. স্ট্রিক্ট ব্লাইন্ড মোড ও টাইমার কোয়ান্টাইজার',
    descEn: 'Optional extra hardening that coarsens high-res timers and disables motion/orientation APIs.',
    descBn: 'ঐচ্ছিক অতিরিক্ত সুরক্ষা: হাই-রেজোলিউশন টাইমার ও মোশন/ওরিয়েন্টেশন API সীমিত করে।',
  },
  {
    id: 'pqc-hybrid-vault',
    nameEn: '38. Post-Quantum Hybrid Vault Envelope',
    nameBn: '৩৮. পোস্ট-কোয়ান্টাম হাইব্রিড ভল্ট',
    descEn: 'Uses FIPS 203 ML-KEM-768 + AES-GCM-256 in Web/Desktop JS Vault; Android uses Hardware Keystore AES-256-GCM + Hybrid Envelope.',
    descBn: 'Web/Desktop JS ভল্টে ML-KEM-768 + AES-GCM-256 এবং Android-এ Hardware Keystore AES-256-GCM হাইব্রিড এনভেলপ।',
  },
];

export const OMARVIO_38_PRIVACY_SHIELDS = OMARVIO_28_PRIVACY_SHIELDS;
export const OMARVIO_18_PRIVACY_SHIELDS = OMARVIO_28_PRIVACY_SHIELDS;

export const DETAILED_TERMS_POINTS: BilingualGuidePoint[] = [
  {
    titleEn: '1. Worldwide Free Access & Zero Mandatory Accounts',
    bodyEn:
      'OMARVIO BROWSER is provided completely free of charge by OMARVIO GLOBAL LTD. for lawful personal, academic, research, and professional browsing across Web PWA, Android APK, Windows PC, and Linux Desktop—with zero account registration or subscription walls.',
    titleBn: '১. বিশ্বব্যাপী সম্পূর্ণ ফ্রি ব্যবহার ও অ্যাকাউন্টবিহীন স্বাধীনতা',
    bodyBn:
      'OMARVIO GLOBAL LTD. কর্তৃক নির্মিত OMARVIO BROWSER Web PWA, Android APK, Windows এবং Linux ডেস্কটপের জন্য ব্যক্তিগত, শিক্ষামূলক ও পেশাদার কাজে সম্পূর্ণ বিনামূল্যে উন্মুক্ত—কোনো বাধ্যতামূলক অ্যাকাউন্ট বা সাবস্ক্রিপশন ছাড়াই।',
  },
  {
    titleEn: '2. 100% On-Device Data Ownership & Zero-Server Guarantee',
    bodyEn:
      'Your browsing history, tabs, bookmarks, downloads, Quick Scratchpad notes, Vault secrets, and per-site permissions stay strictly on your own device. OMARVIO has zero central server, zero database, and zero admin panel. The Web/PWA version is hosted strictly as static files—no user data is ever sent to us. For 100% engine-level privacy shields, use our Android APK or Windows/Linux app.',
    titleBn: '২. আপনার ডেটার ১০০% মালিকানা ও জিরো-সার্ভার নিশ্চয়তা',
    bodyBn:
      'আপনার ব্রাউজিং ইতিহাস, ট্যাব, বুকমার্ক, ডাউনলোড, নোটস, ভল্ট ও সাইট পারমিশন শুধু আপনার নিজের ডিভাইসেই থাকে। ওমারভিও-র কোনো সেন্ট্রাল সার্ভার, ডেটাবেস বা মাস্টার অ্যাডমিন প্যানেল নেই। Web/PWA ভার্সন শুধু স্ট্যাটিক ফাইল হিসেবে চলে—আমাদের কাছে কোনো ব্যক্তিগত ডেটা যায় না। ১০০% পূর্ণাঙ্গ প্রাইভেসি শিল্ডের জন্য Android APK বা Windows/Linux অ্যাপ ব্যবহার করুন।',
  },
  {
    titleEn: '3. User Responsibilities & Lawful Conduct',
    bodyEn:
      'You remain solely responsible for the websites you visit, files or media you save offline, and compliance with applicable local and international laws. Using the browser or its tools for malware distribution, automated denial-of-service abuse, or unlawful infringement is strictly prohibited.',
    titleBn: '৩. ব্যবহারকারীর দায়িত্ব ও আইনসম্মত ব্যবহার',
    bodyBn:
      'আপনি কোন ওয়েবসাইটে ভিজিট করবেন বা কোন ফাইল সেভ করবেন তার পূর্ণ দায়িত্ব ব্যবহারকারীর নিজের, এবং তা প্রযোজ্য স্থানীয় ও আন্তর্জাতিক আইন অনুযায়ী হতে হবে। ম্যালওয়্যার ছড়ানো, অটোমেটেড অপব্যবহার বা বেআইনি কাজে ব্রাউজার ব্যবহার করা নিষিদ্ধ।',
  },
  {
    titleEn: '4. Third-Party Websites, Search Engines & AI Platforms',
    bodyEn:
      'External websites, search providers (Google, DuckDuckGo, Brave, Bing, Wikipedia, GitHub), and third-party AI platforms operate independently under their own terms and privacy policies. OMARVIO filters ads, trackers, and phishing threats locally on-device without monitoring your private sessions.',
    titleBn: '৪. তৃতীয় পক্ষের ওয়েবসাইট, সার্চ ও AI প্ল্যাটফর্ম',
    bodyBn:
      'বাইরের ওয়েবসাইট, সার্চ ইঞ্জিন (Google, DuckDuckGo, Brave, Bing, Wikipedia, GitHub) ও তৃতীয় পক্ষের AI সেবাগুলো তাদের নিজস্ব শর্ত অনুযায়ী চলে। ওমারভিও কেবল আপনার ডিভাইসে বিজ্ঞাপন, ট্র্যাকার ও ফিশিং ঝুঁকি ফিল্টার করে।',
  },
  {
    id: '5-open-audit',
    titleEn: '5. Public Zero-Stub Open-Audit Source Scope (Apache-2.0)',
    bodyEn:
      'Client UI components, genuine multi-source search core (smartSearchCore.ts), 38-Layer privacy shield engines (Core L1–L28 + Advanced L29–L38), lossless binary EXIF stripper, Electron Chromium shell, Android Kotlin wrapper, and permissive third-party NOTICE attributions published in our official open-source audit repository are licensed under Apache-2.0 with unblocked external builds so anyone worldwide can inspect and compile safely.',
    titleBn: '৫. পাবলিক স্টাব-মুক্ত ওপেন-অডিট সোর্স কোড (Apache-2.0)',
    bodyBn:
      'আমাদের ওপেন-সোর্স অডিট রিপোজিটরিতে প্রকাশিত ক্লায়েন্ট UI, আসল সার্চ কোর (smartSearchCore.ts), ৩৮-লেয়ার শিল্ড ইঞ্জিন, লসলেস বাইনারি EXIF ক্লিনার, Desktop/Android শেল এবং NOTICE অ্যাট্রিবিউশন Apache-2.0 লাইসেন্সে সবার জন্য স্টাব-মুক্ত ও অডিটযোগ্য।',
  } as any,
  {
    titleEn: '6. Strict Prohibition on Reverse Engineering & Binary Tampering',
    bodyEn:
      'To protect global users from tampered malware clones, decompiling, disassembling, extracting bytecode, modifying, patching, repackaging, or re-signing compiled official Android (.apk / .aab), Windows (.exe), or Linux (.AppImage / .deb) binaries is strictly prohibited.',
    titleBn: '৬. রিভার্স ইঞ্জিনিয়ারিং ও বাইনারি টেম্পারিং কঠোরভাবে নিষিদ্ধ',
    bodyBn:
      'ব্যবহারকারীদের ভুয়া বা ম্যালওয়্যার-যুক্ত ক্লোন অ্যাপ থেকে বাঁচাতে অফিসিয়াল Android APK/AAB, Windows (.exe) বা Linux (.AppImage/.deb) ফাইল ডি-কম্পাইল, পরিবর্তন (Patch), রিপ্যাকেজ বা পুনরায় সাইনিং করা সম্পূর্ণ নিষিদ্ধ।',
  },
  {
    titleEn: '7. Trademark, Logo, Store & Package Identity Lock',
    bodyEn:
      'The trademarks "OMARVIO", "OMARVIO BROWSER", "OMARVIO App Store", official artwork/logos, and package identifiers (com.omarvio.browser, com.omarvio.browser.desktop) belong exclusively to OMARVIO GLOBAL LTD. Any lawful source fork must remove all OMARVIO branding and use distinct identifiers.',
    titleBn: '৭. ব্র্যান্ড, লোগো, স্টোর ও প্যাকেজ আইডি সুরক্ষা',
    bodyBn:
      '"OMARVIO", "OMARVIO BROWSER", "OMARVIO App Store" নাম, লোগো/ব্যানার এবং com.omarvio.browser প্যাকেজ আইডি একচেটিয়াভাবে OMARVIO GLOBAL LTD.-এর সম্পত্তি। ওপেন-সোর্স কোড ফর্ক করলে অবশ্যই আমাদের নাম, লোগো ও প্যাকেজ আইডি সম্পূর্ণ বদলে নিজস্ব পরিচয়ে প্রকাশ করতে হবে।',
  },
  {
    titleEn: '8. Official Releases, SHA-256 Verification & Warranty Disclaimer',
    bodyEn:
      'Install official builds solely from verified OMARVIO websites, OMARVIO App Store, Hybrid Store, or official GitHub releases and verify SHA-256 digests and Android signing fingerprint (42:DD:22:7A:...:03:AB:41). Software is provided "as is" with full user export and 1-tap Panic Wipe control.',
    titleBn: '৮. অফিসিয়াল ডাউনলোড যাচাই ও ওয়ারেন্টি সীমাবদ্ধতা',
    bodyBn:
      'সর্বদা শুধুমাত্র অফিসিয়াল ওয়েবসাইট, OMARVIO App Store ও GitHub রিলিজ থেকে অ্যাপ নিন এবং SHA-256 ও Android সার্টিফিকেট ফিঙ্গারপ্রিন্ট মিলিয়ে নিন। সফটওয়্যারটি "যেমন আছে" ভিত্তিতে প্রদত্ত এবং আপনার ডেটার এক্সপোর্ট ও ১-ট্যাপ Panic Wipe অধিকার সর্বদা সুরক্ষিত।',
  },
];

export interface OpenSourceAuditModule {
  id: string;
  labelEn: string;
  labelBn: string;
  scopeEn: string;
  scopeBn: string;
  repoPath: string;
  kind: 'blob' | 'tree';
}

export const OPEN_SOURCE_AUDIT_MODULES: OpenSourceAuditModule[] = [
  {
    id: 'readme',
    labelEn: 'A-to-Z Features & Architecture',
    labelBn: 'এ-টু-জেড ফিচার ও আর্কিটেকচার',
    scopeEn: 'Complete plain-language overview across all platforms',
    scopeBn: 'সব প্ল্যাটফর্মের পূর্ণাঙ্গ সহজ পরিচিতি ও গাইড',
    repoPath: 'README.md',
    kind: 'blob',
  },
  {
    id: 'shields',
    labelEn: '38-Layer Privacy Shields & Adblocker',
    labelBn: '৩৮-লেয়ার প্রাইভেসি শিল্ড ও অ্যাডব্লকার',
    scopeEn: '8 filter lists, uBO rule parser, CNAME, lossless EXIF stripper, L29–L38 shields & 13-probe self-test',
    scopeBn: '৮টি ফিল্টার লিস্ট, uBO রুল ইঞ্জিন, CNAME, লসলেস EXIF, L29–L38 শিল্ড ও ১৩টি লাইভ টেস্ট',
    repoPath: 'src/engine/adblocker.ts',
    kind: 'blob',
  },
  {
    id: 'search-core',
    labelEn: 'Zero-Stub Smart Search Core',
    labelBn: 'স্টাব-মুক্ত স্মার্ট সার্চ কোর',
    scopeEn: 'Full genuine multi-source client search ranking & UTM/redirect stripper',
    scopeBn: 'সম্পূর্ণ আসল মাল্টি-সোর্স সার্চ কোর ও ট্র্যাকিং প্যারামিটার ক্লিনার',
    repoPath: 'src/engine/search/smartSearchCore.ts',
    kind: 'blob',
  },
  {
    id: 'site-controls',
    labelEn: 'Per-Site Isolation & Link Clinic',
    labelBn: 'প্রতি-সাইট নিয়ন্ত্রণ ও নিরাপত্তা অডিট',
    scopeEn: 'Domain JS/Popup/Tracker/Cookie/Fingerprint rules & URL security check',
    scopeBn: 'ডোমেইন-ভিত্তিক JS, পপ-আপ, কুকি ও লিংক ক্লিনিক নিরাপত্তা যাচাই',
    repoPath: 'src/engine/siteControls.ts',
    kind: 'blob',
  },
  {
    id: 'vault-offline',
    labelEn: 'Encrypted Vault & Offline Storage',
    labelBn: 'এনক্রিপ্টেড ভল্ট ও অফলাইন স্টোরেজ',
    scopeEn: 'AES-GCM-256 local vault & persistent IndexedDB offline downloads',
    scopeBn: 'ডিভাইসের ভেতরে AES-256 ভল্ট ও স্থায়ী অফলাইন ডাউনলোড স্টোর',
    repoPath: 'src/engine/vault.ts',
    kind: 'blob',
  },
  {
    id: 'android-shell',
    labelEn: 'Android Native Kotlin Shell',
    labelBn: 'অ্যান্ড্রয়েড নেটিভ Kotlin সোর্স',
    scopeEn: 'WebView shields, unblocked audit Gradle build, native Find & GPU bridge',
    scopeBn: 'WebView শিল্ড, অডিট-বান্ধব Gradle বিল্ড, নেটিভ সার্চ ও GPU ব্রিজ',
    repoPath: 'android/app/src/main/java/com/omarvio/browser',
    kind: 'tree',
  },
  {
    id: 'desktop-shell',
    labelEn: 'Desktop Chromium Shell (Win/Linux)',
    labelBn: 'ডেস্কটপ Electron শেল (Windows/Linux)',
    scopeEn: 'WebContentsView isolation, DoH, CSP-safe translator & hardware acceleration',
    scopeBn: 'WebContentsView আইসোলেশন, DoH, ট্রান্সলেটর ও GPU নিয়ন্ত্রণ',
    repoPath: 'desktop/main.cjs',
    kind: 'blob',
  },
  {
    id: 'permissive-notice',
    labelEn: 'Permissive License & NOTICE',
    labelBn: 'ওপেন লাইসেন্স ও কপিরাইট (NOTICE)',
    scopeEn: 'Apache-2.0 / MIT / ISC / BSD-2-Clause attributions (zero GPL/AGPL)',
    scopeBn: 'GPL/AGPL-মুক্ত অনুমতিযোগ্য ওপেন-সোর্স লাইসেন্স ও ব্র্যান্ড স্বত্ব',
    repoPath: 'NOTICE',
    kind: 'blob',
  },
  {
    id: 'legal-privacy',
    labelEn: 'Privacy Policy & Honest Platform Scope',
    labelBn: 'প্রাইভেসি নীতি ও সৎ প্ল্যাটফর্ম বিবরণ',
    scopeEn: 'A-to-Z Privacy guarantees, Web vs. Native clarity & GDPR/CCPA rights',
    scopeBn: 'পূর্ণাঙ্গ প্রাইভেসি প্রতিশ্রুতি, ওয়েব বনাম নেটিভ অ্যাপের সৎ বিবরণ',
    repoPath: 'PRIVACY.md',
    kind: 'blob',
  },
  {
    id: 'legal-terms',
    labelEn: 'Terms, Limitations & Distribution Channels',
    labelBn: 'টার্মস, সীমাবদ্ধতা ও অফিসিয়াল শর্তাবলি',
    scopeEn: 'Worldwide free license, Web/PWA vs. Native limitations, and official distribution verification',
    scopeBn: 'বিশ্বব্যাপী ফ্রি লাইসেন্স, Web/PWA সীমাবদ্ধতা ও অফিসিয়াল শর্তাবলি',
    repoPath: 'TERMS.md',
    kind: 'blob',
  },
  {
    id: 'user-guide-scope',
    labelEn: 'User Guide & Platform Capabilities',
    labelBn: 'ব্যবহার নির্দেশিকা ও প্ল্যাটফর্ম বিবরণ',
    scopeEn: 'Clear everyday setup, 38-Layer native privacy shields vs. Web/PWA sandbox boundaries',
    scopeBn: 'সহজ নির্দেশিকা, ৩৮-লেয়ার নেটিভ শিল্ড ও Web/PWA সীমাবদ্ধতা বিবরণ',
    repoPath: 'GUIDE.md',
    kind: 'blob',
  },
];

