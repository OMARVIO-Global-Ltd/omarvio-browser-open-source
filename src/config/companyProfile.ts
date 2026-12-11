/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * OMARVIO GLOBAL LTD. — Single Source of Truth Company, Brand, Legal & Social Profile
 * Update any company link, ID, slogan, or policy point here and it updates across Settings,
 * Privacy, User Guide, Terms, Feedback, and About views automatically.
 */

import {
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
  developerName: '0MR OMAR',
  officialHandle: 'omarvio.official',
  ids: {
    oid: '01',
    odr: '025-80',
    oma: '01',
  },
  email: 'omarvio.official@gmail.com',
  orcidUrl: 'https://orcid.org/0009-0000-4326-3343',
  images: {
    logo: './assets/omarvio-logo-256.webp',
    companyBanner: './assets/omarvio-company-banner.jpg',
    productPoster: './assets/omarvio-og-preview.jpg',
  },
  websites: {
    browserPwa: OMARVIO_WEB_DOMAIN,
    appStore: 'https://omarvio-app.pages.dev',
    hybridStore: 'https://com-omarvio-hybridstore.pages.dev/',
    webPortal: 'https://omarvio.cc.cc',
    globalHub: 'https://omarvio-global-ltd.pages.dev',
  },
  github: {
    officialOrg: 'https://github.com/omarvio-official',
    apkReleases: `https://github.com/${OMARVIO_PUBLIC_APK_REPO}`,
    desktopReleases: `https://github.com/${OMARVIO_PUBLIC_DESKTOP_REPO}`,
  },
  socialLinks: [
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
      'OMARVIO GLOBAL LTD. never collects, stores, sells, or shares your browsing history, searches, passwords, or location with anyone.',
    titleBn: 'জিরো ট্র্যাকিং ও জিরো ডেটা বিক্রি',
    bodyBn:
      'আপনার সার্চ, দেখা ওয়েবসাইট, বুকমার্ক বা ব্যক্তিগত তথ্য কখনোই কোনো সার্ভারে জমা রাখা হয় না বা কারও কাছে বিক্রি করা হয় না।',
  },
  {
    titleEn: 'Your Data Stays 100% Inside Your Phone or PC',
    bodyEn:
      'Bookmarks, history, downloads, and Vault PIN stay locked inside your own device memory—never uploaded to any company database.',
    titleBn: 'সব তথ্য ১০০% আপনার ডিভাইসেই থাকে',
    bodyBn:
      'ইতিহাস, বুকমার্ক, ভল্ট PIN ও সেটিংস শুধু আপনার ফোন বা কম্পিউটারেই থাকে—কোম্পানির কোনো গোপন ডেটাবেস নেই।',
  },
  {
    titleEn: 'Automatic Link Cleaning & Safe Encrypted Connections',
    bodyEn:
      'Hidden tracking codes (utm, fbclid, gclid) are stripped from links automatically, and websites are upgraded to encrypted HTTPS.',
    titleBn: 'লিংক পরিষ্কার ও নিরাপদ সংযোগ',
    bodyBn:
      'লিংকের পেছনের ট্র্যাকিং কোড স্বয়ংক্রিয়ভাবে মুছে ফেলা হয় এবং নিরাপদ HTTPS সংযোগ নিশ্চিত করা হয়।',
  },
  {
    titleEn: 'Built for Worldwide Privacy Rights (GDPR / CCPA)',
    bodyEn:
      'Every user globally holds total ownership: inspect, export, or permanently wipe everything on your device at any second.',
    titleBn: 'সারা বিশ্বের ব্যবহারকারীর পূর্ণ অধিকার',
    bodyBn:
      'পৃথিবীর যেকোনো প্রান্ত থেকেই আপনি যেকোনো সময় আপনার ডিভাইসের সব ডেটা দেখতে, এক্সপোর্ট করতে বা সম্পূর্ণ মুছে ফেলতে পারবেন।',
  },
];
