-- OMARVIO BROWSER — Cloudflare D1 Edge Database Schema (omarvio_browser)
-- Apply inside Cloudflare Dashboard -> D1 -> omarvio_browser -> Console
-- Safe public metadata schema (zero user telemetry, zero PII, zero secrets)

CREATE TABLE IF NOT EXISTS curated_search_index (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  url TEXT NOT NULL,
  display_url TEXT NOT NULL,
  snippet TEXT NOT NULL,
  keywords TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'all',
  lang TEXT NOT NULL DEFAULT 'all',
  priority INTEGER NOT NULL DEFAULT 100,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_curated_search_keywords ON curated_search_index (keywords);
CREATE INDEX IF NOT EXISTS idx_curated_search_category ON curated_search_index (category, priority DESC);

CREATE TABLE IF NOT EXISTS app_store_catalog (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  version TEXT NOT NULL,
  platform TEXT NOT NULL,
  download_url TEXT NOT NULL,
  official_site TEXT,
  description TEXT,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS dns_presets (
  host TEXT PRIMARY KEY,
  provider TEXT NOT NULL,
  doh_url TEXT,
  tier TEXT NOT NULL,
  description_bn TEXT NOT NULL,
  description_en TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 10
);

INSERT OR IGNORE INTO curated_search_index (slug, title, url, display_url, snippet, keywords, category, lang, priority, updated_at) VALUES
  ('omarvio-home', 'OMARVIO BROWSER — Official Privacy Browser & Web Hub (OMARVIO GLOBAL LTD.)', 'https://omarvio-browser.pages.dev/', 'omarvio-browser.pages.dev', 'Zero-telemetry privacy browser and OMARVIO Search for Android APK, Windows PC, Linux, and Web PWA.', 'omarvio omarvio browser omarvio search browser privacy adblock bangladesh apk', 'tech', 'all', 200, '2026-12-05'),
  ('omarvio-store', 'OMARVIO App Store — Official Verified Releases', 'https://omarvio-app.pages.dev/', 'omarvio-app.pages.dev', 'Official OMARVIO App Store and verified application downloads by OMARVIO GLOBAL LTD.', 'omarvio store app store apk download desktop', 'tech', 'all', 190, '2026-12-05'),
  ('omarvio-portal', 'OMARVIO Web Portal — omarvio.cc.cc', 'https://omarvio.cc.cc/', 'omarvio.cc.cc', 'Official web portal and Hybrid Store hub by OMARVIO GLOBAL LTD.', 'omarvio cc hybrid store portal', 'all', 'all', 185, '2026-12-05'),
  ('omarvio-github-apk', 'GitHub · omarvio-official/omarvio.browser.apk', 'https://github.com/omarvio-official/omarvio.browser.apk', 'github.com/omarvio-official/omarvio.browser.apk', 'Official Android APK builds for OMARVIO BROWSER.', 'omarvio apk android github release download', 'tech', 'all', 180, '2026-12-05'),
  ('omarvio-github-desktop', 'GitHub · omarvio-official/omarvio.browser.desktop', 'https://github.com/omarvio-official/omarvio.browser.desktop', 'github.com/omarvio-official/omarvio.browser.desktop', 'Official Windows (.exe) and Linux (.AppImage/.deb) releases for OMARVIO BROWSER.', 'omarvio windows linux desktop exe appimage deb', 'tech', 'all', 175, '2026-12-05'),
  ('bd-gov-portal', 'Bangladesh National Portal — বাংলাদেশ জাতীয় তথ্য বাতায়ন', 'https://bangladesh.gov.bd/', 'bangladesh.gov.bd', 'Official National Web Portal of the Government of the People''s Republic of Bangladesh (e-services, NID, passport, education, forms).', 'bangladesh gov portal nid passport e-service bd government বাংলাদেশ জাতীয় তথ্য বাতায়ন', 'all', 'bn', 165, '2026-12-05'),
  ('bd-nidw', 'NID Service Portal — বাংলাদেশ নির্বাচন কমিশন', 'https://services.nidw.gov.bd/', 'services.nidw.gov.bd', 'Official National Identity Card (NID) registration, correction, and smart card status portal in Bangladesh.', 'nid nidw smart card voter bangladesh এনআইডি ভোটার', 'all', 'bn', 160, '2026-12-05'),
  ('bd-epassport', 'Bangladesh e-Passport Online Portal', 'https://www.epassport.gov.bd/', 'epassport.gov.bd', 'Official e-Passport application, status check, and appointment portal for Bangladesh citizens.', 'passport epassport bd visa immigration পাসপোর্ট ইপাসপোর্ট', 'all', 'bn', 158, '2026-12-05'),
  ('mdn-web-docs', 'MDN Web Docs — Open Web Standards Reference', 'https://developer.mozilla.org/', 'developer.mozilla.org', 'Comprehensive documentation for HTML, CSS, JavaScript, Web APIs, and modern PWA development.', 'mdn web docs html css javascript pwa reference programming', 'tech', 'en', 150, '2026-12-05');

INSERT OR IGNORE INTO dns_presets (host, provider, doh_url, tier, description_bn, description_en, sort_order) VALUES
  ('one.one.one.one', 'Cloudflare Fast', 'https://cloudflare-dns.com/dns-query', 'fast', 'শূন্য লগ ও দ্রুতগতির ফ্রি প্রাইভেট DNS (স্লো নেটেও সুপার স্পিড)', 'Zero-log ultra-fast private DNS resolver', 1),
  ('security.cloudflare-dns.com', 'Cloudflare Malware Block', 'https://security.cloudflare-dns.com/dns-query', 'security', 'ম্যালওয়্যার ও ফিশিং ডোমেইন স্বয়ংক্রিয়ভাবে ব্লক করে', 'Automatically blocks malware and phishing domains', 2),
  ('family.cloudflare-dns.com', 'Cloudflare Family Safe', 'https://family.cloudflare-dns.com/dns-query', 'family', 'ম্যালওয়্যার ও অ্যাডাল্ট কনটেন্ট ব্লকিং প্রাইভেট DNS', 'Blocks malware and adult content cleanly', 3),
  ('dns.adguard-dns.com', 'AdGuard Ad-Block DNS', 'https://dns.adguard-dns.com/dns-query', 'adblock', 'বিজ্ঞাপন ও ট্র্যাকার ডোমেইন DNS লেভেলে ব্লক করে', 'Blocks ads and trackers at DNS level', 4),
  ('family.adguard-dns.com', 'AdGuard Family Shield', 'https://family.adguard-dns.com/dns-query', 'family', 'বিজ্ঞাপন + ফ্যামিলি সেফ সার্চ DNS', 'Ad-blocking plus family-safe browsing DNS', 5),
  ('dns.quad9.net', 'Quad9 Threat Shield', 'https://dns.quad9.net/dns-query', 'security', 'গ্লোবাল থ্রেট-ইন্টেলিজেন্স ভিত্তিক সিকিউরিটি DNS', 'Global threat-intelligence privacy DNS', 6);
