/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * OMARVIO BROWSER — Read-Only Privacy Policy, User Guidelines & Terms View
 * Displays official OMARVIO GLOBAL LTD. branding, verification IDs, stores,
 * and social media links inside a clean read-only document component.
 */

import React, { useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ExternalLink,
  FileText,
  Globe,
  Mail,
  Send,
  Shield,
  ShieldCheck,
  Store,
  Code2,
} from 'lucide-react';
import {
  OMARVIO_COMPANY,
  SIMPLE_USER_GUIDE_POINTS,
  STRONG_PRIVACY_PROMISES,
  OMARVIO_38_PRIVACY_SHIELDS,
  DETAILED_TERMS_POINTS,
  OPEN_SOURCE_AUDIT_MODULES,
} from '../config/companyProfile';
import { useLanguage } from '../engine/i18n';
import { OMARVIO_APP_VERSION, OMARVIO_OPENSOURCE_REPO } from '../engine/version';

export type PolicySectionFilter = 'all' | 'guidelines' | 'terms' | 'data-protection';

interface PrivacyPolicyViewProps {
  liveVersion?: string;
}

export const PrivacyPolicyView: React.FC<PrivacyPolicyViewProps> = ({
  liveVersion = OMARVIO_APP_VERSION,
}) => {
  const { lang, t } = useLanguage();
  const [activeSection, setActiveSection] = useState<PolicySectionFilter>('all');

  const isBn = lang === 'bn';

  const storeLinks = OMARVIO_COMPANY.socialLinks.filter((l) => l.category === 'store');
  const developerLinks = OMARVIO_COMPANY.socialLinks.filter((l) => l.category === 'developer');
  const socialLinks = OMARVIO_COMPANY.socialLinks.filter((l) => l.category === 'social');

  const showGuidelines = activeSection === 'all' || activeSection === 'guidelines';
  const showTerms = activeSection === 'all' || activeSection === 'terms';
  const showDataProtection = activeSection === 'all' || activeSection === 'data-protection';

  return (
    <article
      aria-label="OMARVIO BROWSER Official Policy Document"
      className="space-y-4 text-left select-text animate-fadeIn"
    >
      {/* 1. OMARVIO BRANDING HERO CARD */}
      <section className="rounded-2xl bg-white dark:bg-slate-900/95 border border-slate-200 dark:border-cyan-500/35 overflow-hidden shadow-sm dark:shadow-xl">
        <div className="relative">
          <img
            src={OMARVIO_COMPANY.images.companyBanner}
            alt={`${OMARVIO_COMPANY.companyName} Official Banner`}
            className="w-full h-36 object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-transparent" />
          <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-md bg-slate-950/85 border border-cyan-500/40 text-[10px] font-mono font-bold text-cyan-300">
            READ-ONLY · v{liveVersion}
          </span>
        </div>

        <div className="p-3.5 space-y-3">
          <div className="flex items-center gap-3">
            <img
              src={OMARVIO_COMPANY.images.logo}
              alt={OMARVIO_COMPANY.productName}
              className="w-12 h-12 rounded-xl object-contain bg-black border border-slate-300 dark:border-slate-700/80 shrink-0"
            />
            <div className="min-w-0">
              <h3 className="text-sm font-black text-slate-900 dark:text-white tracking-tight">
                {OMARVIO_COMPANY.productName}
              </h3>
              <p className="text-xs font-bold text-cyan-700 dark:text-cyan-400">
                {OMARVIO_COMPANY.companyName} · {OMARVIO_COMPANY.storeName}
              </p>
              <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 leading-snug mt-0.5">
                “{OMARVIO_COMPANY.slogan}”
              </p>
            </div>
          </div>

          <div className="rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950">
            <img
              src={OMARVIO_COMPANY.images.productPoster}
              alt="OMARVIO BROWSER Worldwide Privacy Poster"
              className="w-full h-36 object-cover"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[10.5px]">
            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/90 border border-slate-200 dark:border-slate-800">
              <span className="text-slate-500 dark:text-slate-400 block text-[9.5px] uppercase tracking-wider">
                Developer &amp; Handle
              </span>
              <span className="font-bold text-slate-900 dark:text-slate-100">
                {OMARVIO_COMPANY.developerName} · @{OMARVIO_COMPANY.officialHandle}
              </span>
            </div>
            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/90 border border-slate-200 dark:border-slate-800">
              <span className="text-slate-500 dark:text-slate-400 block text-[9.5px] uppercase tracking-wider">
                Official Verification IDs
              </span>
              <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300">
                OID: {OMARVIO_COMPANY.ids.oid} · ODR: {OMARVIO_COMPANY.ids.odr} · OMA:{' '}
                {OMARVIO_COMPANY.ids.oma}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 2. READ-ONLY SECTION FILTER BAR */}
      <nav
        aria-label="Document Sections"
        className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800"
      >
        {(
          [
            { id: 'all', label: isBn ? 'সব দেখুন' : 'All' },
            { id: 'guidelines', label: isBn ? 'নির্দেশিকা' : 'Guidelines' },
            { id: 'terms', label: isBn ? 'শর্তাবলী' : 'Terms' },
            { id: 'data-protection', label: isBn ? 'ডেটা সুরক্ষা' : 'Protection' },
          ] as { id: PolicySectionFilter; label: string }[]
        ).map((item) => {
          const active = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveSection(item.id)}
              className={`min-h-[38px] py-1.5 px-2 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                active
                  ? 'bg-cyan-600 dark:bg-cyan-500 text-white dark:text-slate-950 shadow-sm'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </nav>

      {/* 3. USER GUIDELINES */}
      {showGuidelines && (
        <section
          id="policy-user-guidelines"
          className="rounded-2xl bg-white dark:bg-slate-900/85 border border-slate-200 dark:border-slate-800 p-3.5 space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800/90">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-700 dark:text-cyan-300 shrink-0">
                <BookOpen className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-xs font-extrabold text-cyan-800 dark:text-cyan-300 uppercase tracking-wide">
                  User Guidelines
                </h4>
                <p className="text-[10px] text-slate-500 dark:text-slate-400">
                  {isBn
                    ? 'ব্যবহারকারীদের জন্য সহজ ও নিরাপদ নির্দেশিকা'
                    : 'Clear everyday steps for safe, ad-free browsing'}
                </p>
              </div>
            </div>
            <a
              href="/guide.html"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-[10px] font-semibold text-cyan-700 dark:text-cyan-400 hover:underline shrink-0"
            >
              <span>{t('userGuideLink')}</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          <div className="space-y-2 text-[11.5px] leading-relaxed">
            {SIMPLE_USER_GUIDE_POINTS.map((point, idx) => (
              <div
                key={idx}
                className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/75 border border-slate-200/80 dark:border-slate-800/80 space-y-0.5"
              >
                <p className="font-bold text-slate-900 dark:text-slate-100 flex items-start gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400 shrink-0 mt-0.5" />
                  <span>
                    {idx + 1}. {isBn ? point.titleBn : point.titleEn}
                  </span>
                </p>
                <p className="text-slate-600 dark:text-slate-300 pl-5">
                  {isBn ? point.bodyBn : point.bodyEn}
                </p>
              </div>
            ))}
            <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/75 border border-slate-200/80 dark:border-slate-800/80 space-y-0.5">
              <p className="font-bold text-slate-900 dark:text-slate-100 flex items-start gap-1.5">
                <Globe className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400 shrink-0 mt-0.5" />
                <span>
                  6.{' '}
                  {isBn
                    ? 'যেকোনো সময় ২০টি বিশ্বভাষায় পরিবর্তন'
                    : '20 Global Languages Instantly'}
                </span>
              </p>
              <p className="text-slate-600 dark:text-slate-300 pl-5">
                {isBn
                  ? 'সেটিংস থেকে ইংরেজি, বাংলা, হিন্দি, আরবিসহ যেকোনো ভাষায় মুহূর্তেই পুরো ব্রাউজার পরিবর্তন করতে পারবেন।'
                  : 'Switch the browser interface anytime from Settings between English (default), Bengali, Hindi, Arabic, Spanish, and 15+ worldwide languages.'}
              </p>
            </div>
          </div>
        </section>
      )}

      {/* 4. TERMS & CONDITIONS */}
      {showTerms && (
        <section
          id="policy-terms-conditions"
          className="rounded-2xl bg-white dark:bg-slate-900/85 border border-slate-200 dark:border-slate-800 p-3.5 space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800/90">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-700 dark:text-amber-300 shrink-0">
                <FileText className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-xs font-extrabold text-amber-700 dark:text-amber-300 uppercase tracking-wide">
                  Terms &amp; Conditions
                </h4>
                <p className="text-[10px] text-slate-500 dark:text-slate-400">
                  {isBn
                    ? 'বিশ্বব্যাপী স্বচ্ছ ব্যবহারের শর্তাবলী'
                    : 'Transparent worldwide service & license terms'}
                </p>
              </div>
            </div>
            <a
              href="/terms.html"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-700 dark:text-amber-300 hover:underline shrink-0"
            >
              <span>{t('termsLink')}</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          <div className="space-y-2 text-[11.5px] leading-relaxed text-slate-600 dark:text-slate-300">
            {DETAILED_TERMS_POINTS.map((term, idx) => (
              <div
                key={idx}
                className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/75 border border-slate-200/80 dark:border-slate-800/80"
              >
                <p className="font-bold text-slate-900 dark:text-slate-100">
                  {isBn ? term.titleBn : term.titleEn}
                </p>
                <p className="mt-0.5">{isBn ? term.bodyBn : term.bodyEn}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 5. DATA PROTECTION */}
      {showDataProtection && (
        <section
          id="policy-data-protection"
          className="rounded-2xl bg-white dark:bg-slate-900/85 border border-emerald-200 dark:border-emerald-500/30 p-3.5 space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800/90">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-700 dark:text-emerald-300 shrink-0">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-xs font-extrabold text-emerald-700 dark:text-emerald-300 uppercase tracking-wide">
                  Data Protection
                </h4>
                <p className="text-[10px] text-slate-500 dark:text-slate-400">
                  {isBn
                    ? 'জিরো টেলিমেট্রি ও ১০০% অন-ডিভাইস ডেটা সুরক্ষা'
                    : 'Zero telemetry · 100% on-device storage · GDPR & CCPA aligned'}
                </p>
              </div>
            </div>
            <a
              href="/privacy.html"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400 hover:underline shrink-0"
            >
              <span>{t('privacyLink')}</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          <div className="space-y-2 text-[11.5px] leading-relaxed">
            {STRONG_PRIVACY_PROMISES.map((promise, idx) => (
              <div
                key={idx}
                className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/75 border border-slate-200/80 dark:border-slate-800/80 space-y-0.5"
              >
                <p className="font-bold text-slate-900 dark:text-slate-100 flex items-start gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <span>{isBn ? promise.titleBn : promise.titleEn}</span>
                </p>
                <p className="text-slate-600 dark:text-slate-300 pl-5">
                  {isBn ? promise.bodyBn : promise.bodyEn}
                </p>
              </div>
            ))}
          </div>

          <div className="pt-2 space-y-2 border-t border-slate-200 dark:border-slate-800/90">
            <p className="text-[11px] font-extrabold text-emerald-700 dark:text-emerald-300 uppercase tracking-wide">
              {isBn
                ? 'প্ল্যাটফর্ম প্রাইভেসি স্কোপ ও সীমাবদ্ধতা (১০০% অন-ডিভাইস)'
                : 'Platform Privacy Scope & Sandbox Limitations'}
            </p>
            <div className="rounded-xl bg-slate-50 dark:bg-slate-950/85 border border-slate-200 dark:border-slate-800 p-3 space-y-2 text-[10.5px]">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 space-y-1">
                  <p className="font-bold text-emerald-800 dark:text-emerald-300">
                    {isBn ? '১. Android, Windows ও Linux (নেটিভ ইঞ্জিন)' : '1. Android, Windows & Linux (Native Engine)'}
                  </p>
                  <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                    {isBn
                      ? 'Desktop WebContentsView ও Android WebView -> ৩৮-লেয়ার প্রাইভেসি শিল্ড (Core L1–L28 + Advanced L29–L38; ETag L31 Desktop-এ, TLS পরিবর্তন সতর্কতা L35 Android-এ, allowBackup=false) -> Vault (Web/Desktop: ML-KEM-768 + AES-GCM-256; Android: Keystore AES-256-GCM)।'
                      : 'Desktop WebContentsView & Android WebView -> 38-Layer Privacy Shields (Core L1–L28 + Advanced L29–L38; ETag L31 Desktop, TLS cert-change L35 Android, allowBackup=false) -> Vault (Web/Desktop: ML-KEM-768 + AES-GCM-256; Android: Keystore AES-256-GCM).'}
                  </p>
                </div>
                <div className="p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 space-y-1">
                  <p className="font-bold text-amber-800 dark:text-amber-300">
                    {isBn ? '২. Web/PWA স্যান্ডবক্স সীমাবদ্ধতা (Zero-Server)' : '2. Web/PWA Sandbox Limitations (Zero-Server)'}
                  </p>
                  <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                    {isBn
                      ? 'প্রচলিত ব্রাউজার স্যান্ডবক্সের কারণে Web/PWA ভার্সনে নেটওয়ার্ক অ্যাড/ট্র্যাকার ব্লকিং, ফিঙ্গারপ্রিন্টিং সুরক্ষা, রিডাইরেক্ট/বাউন্স ব্লকিং, স্ক্রিপ্ট ব্লকিং, 3P স্টোরেজ আইসোলেশন, মিক্সড-কনটেন্ট ব্লকিং বা লাইভ ট্র্যাকিং ডিটেকশন সম্ভব নয়। এগুলো কেবল Android, Windows ও Linux ভার্সনে কার্যকর।'
                      : 'Due to browser sandbox limitations, the Web/PWA version cannot perform network-level privacy protections such as ad/tracker blocking, fingerprinting protection, or redirect tracking prevention. These shields are fully functional only on Android, Windows, and Linux versions.'}
                  </p>
                </div>
              </div>
              <pre className="overflow-x-auto rounded-lg bg-slate-900 text-cyan-300 p-2.5 text-[9.5px] font-mono leading-snug">
{`[Android APK / Windows / Linux] -> Direct Connection (Zero Proxy) + 38-Layer Native Shields
[Web / PWA (Host Browser)]      -> Zero-Server Preview, Link Clinic & Local Tools ONLY (No Network/FP Shields)`}
              </pre>
            </div>
          </div>

          <div className="pt-2 space-y-2 border-t border-slate-200 dark:border-slate-800/90">
            <p className="text-[11px] font-extrabold text-cyan-700 dark:text-cyan-300 uppercase tracking-wide">
              {isBn
                ? '৩৮-লেয়ার অন-ডিভাইস প্রাইভেসি শিল্ড (Core L1–L28 + Advanced L29–L38)'
                : '38-Layer On-Device Privacy Shields (Core L1–L28 + Advanced L29–L38)'}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[10.5px] leading-relaxed">
              {OMARVIO_38_PRIVACY_SHIELDS.map((shield) => (
                <div
                  key={shield.id}
                  className="p-2 rounded-xl bg-slate-50 dark:bg-slate-950/80 border border-slate-200/80 dark:border-slate-800/80"
                >
                  <p className="font-bold text-slate-900 dark:text-slate-100">
                    {isBn ? shield.nameBn : shield.nameEn}
                  </p>
                  <p className="text-slate-600 dark:text-slate-400 mt-0.5">
                    {isBn ? shield.descBn : shield.descEn}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-2 space-y-2 border-t border-slate-200 dark:border-slate-800/90">
            <p className="text-[11px] font-extrabold text-cyan-700 dark:text-cyan-300 uppercase tracking-wide">
              {isBn
                ? 'স্টাব-মুক্ত ওপেন-সোর্স অডিট ডিরেক্টরি (Apache-2.0 · NOTICE)'
                : 'Zero-Stub Open-Source Code Audit Table (Apache-2.0 · NOTICE)'}
            </p>
            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
              <table className="w-full text-left border-collapse text-[10.5px]">
                <thead>
                  <tr className="bg-slate-100 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                    <th className="px-2.5 py-2 font-bold">{isBn ? 'মডিউল' : 'Module'}</th>
                    <th className="px-2.5 py-2 font-bold">{isBn ? 'সোর্স পাথ' : 'Source Path'}</th>
                    <th className="px-2.5 py-2 font-bold text-right">{isBn ? 'অডিট' : 'Audit'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {OPEN_SOURCE_AUDIT_MODULES.map((mod) => (
                    <tr key={mod.id} className="bg-slate-50/70 dark:bg-slate-950/60">
                      <td className="px-2.5 py-2 font-semibold text-slate-900 dark:text-slate-100">
                        {isBn ? mod.labelBn : mod.labelEn}
                      </td>
                      <td className="px-2.5 py-2 font-mono text-[10px] text-cyan-700 dark:text-cyan-300 break-all">
                        {mod.repoPath}
                      </td>
                      <td className="px-2.5 py-2 text-right whitespace-nowrap">
                        <a
                          href={`https://github.com/${OMARVIO_OPENSOURCE_REPO}/${mod.kind}/main/${mod.repoPath}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-cyan-700 dark:text-cyan-300 font-bold hover:underline"
                        >
                          <span>{isBn ? 'দেখুন' : 'Open'}</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* 6. OFFICIAL STORES, DEVELOPER CHANNELS & SOCIAL MEDIA LINKS */}
      <section
        aria-label="Official Stores, Developer Channels and Social Media Links"
        className="rounded-2xl bg-white dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 p-3.5 space-y-3"
      >
        <h4 className="text-xs font-extrabold text-slate-900 dark:text-slate-100 uppercase tracking-wider">
          {t('socialHubTitle')}
        </h4>

        {/* Official Stores & Web */}
        <div className="space-y-1.5">
          <p className="text-[10px] font-bold text-cyan-700 dark:text-cyan-300 uppercase tracking-wider flex items-center gap-1.5">
            <Store className="w-3.5 h-3.5" />
            <span>Official Stores &amp; Portal</span>
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {storeLinks.map((link) => (
              <a
                key={link.id}
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-950/90 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 hover:border-cyan-500/40 transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-[11px] font-bold text-slate-900 dark:text-slate-100 truncate">{link.label}</p>
                  <p className="text-[10px] font-mono text-cyan-700 dark:text-cyan-300/90 truncate">{link.handle}</p>
                </div>
                <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              </a>
            ))}
          </div>
        </div>

        {/* Social Media Channels */}
        <div className="space-y-1.5">
          <p className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 uppercase tracking-wider flex items-center gap-1.5">
            <Send className="w-3.5 h-3.5" />
            <span>Official Social Media</span>
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {socialLinks.map((link) => (
              <a
                key={link.id}
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-950/90 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 hover:border-emerald-500/40 transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-[11px] font-bold text-slate-900 dark:text-slate-100 truncate">{link.label}</p>
                  <p className="text-[10px] font-mono text-emerald-700 dark:text-emerald-300/90 truncate">{link.handle}</p>
                </div>
                <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              </a>
            ))}
          </div>
        </div>

        {/* Developer & Research Channels */}
        <div className="space-y-1.5">
          <p className="text-[10px] font-bold text-amber-700 dark:text-amber-300 uppercase tracking-wider flex items-center gap-1.5">
            <Code2 className="w-3.5 h-3.5" />
            <span>Developer &amp; Research Verification</span>
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
            {developerLinks.map((link) => (
              <a
                key={link.id}
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl bg-slate-50 dark:bg-slate-950/90 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 hover:border-amber-500/40 transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-[11px] font-bold text-slate-900 dark:text-slate-100 truncate">{link.label}</p>
                  <p className="text-[10px] font-mono text-amber-700 dark:text-amber-300/90 truncate">{link.handle}</p>
                </div>
                <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              </a>
            ))}
          </div>
        </div>

        {/* Official Helpline Email */}
        <div className="pt-2 border-t border-slate-200 dark:border-slate-800/90 flex items-center justify-between gap-2 text-xs">
          <span className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400 font-semibold">
            <Mail className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
            <span>Helpline Email:</span>
          </span>
          <a
            href={`mailto:${OMARVIO_COMPANY.email}`}
            className="font-mono text-cyan-700 dark:text-cyan-300 hover:underline truncate"
          >
            {OMARVIO_COMPANY.email}
          </a>
        </div>
      </section>

      <p className="text-center text-[10px] text-slate-500">
        Read-Only Official Document · &copy; {new Date().getFullYear()}{' '}
        {OMARVIO_COMPANY.companyName} · @{OMARVIO_COMPANY.officialHandle}
      </p>
    </article>
  );
};
