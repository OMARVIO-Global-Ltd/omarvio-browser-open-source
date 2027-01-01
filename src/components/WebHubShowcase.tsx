/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * OMARVIO BROWSER — Web-Only Brand Trust, Honest Comparison & SEO FAQ Section (v2.0.47+)
 * STRICTLY gated by isWebHubTarget(): never renders inside Android WebView or Desktop Electron apps.
 */

import React from 'react';
import { ShieldCheck, Globe, Smartphone, Laptop, CheckCircle2, XCircle, Mail } from 'lucide-react';
import { isWebHubTarget } from '../engine/buildTarget';
import { useLanguage } from '../engine/i18n';
import { OMARVIO_APP_VERSION } from '../engine/version';

// Sentinel verified by scripts/verify-distribution.mjs so this block stays strictly web-only
export const WEB_ONLY_SENTINEL = 'OMARVIO_WEB_ONLY_HUB_SECTION_V247';

export const WebHubShowcase: React.FC = () => {
  const { tx } = useLanguage();
  if (!isWebHubTarget()) return null;

  const rows = [
    {
      featureEn: 'Fast Multi-Source Search & Discovery',
      featureBn: 'দ্রুত মাল্টি-সোর্স সার্চ ও তথ্য খোঁজা',
      web: true,
      native: true,
    },
    {
      featureEn: '38-Layer Ad, Tracker & Session-Replay Blocking',
      featureBn: '৩৮-স্তরের অ্যাড, ট্র্যাকার ও সেশন-রিপ্লে ব্লক',
      web: false,
      native: true,
    },
    {
      featureEn: 'Fingerprint, WebRTC, ETag & CNAME Cloaking Defense',
      featureBn: 'ফিঙ্গারপ্রিন্ট, WebRTC, ETag ও CNAME সুরক্ষা',
      web: false,
      native: true,
    },
    {
      featureEn: 'Lossless EXIF Stripper, PQC Vault & Download Guard',
      featureBn: 'EXIF ক্লিনার, PQC ভল্ট ও ডাউনলোড গার্ড',
      web: false,
      native: true,
    },
  ];

  const faqs = [
    {
      qEn: 'Why do privacy shields work only on Android, Windows, and Linux?',
      qBn: 'কেন প্রাইভেসি শিল্ড শুধু Android, Windows ও Linux-এ কাজ করে?',
      aEn: 'Host browser sandboxes block web pages from filtering third-party network traffic. This website serves as our fast Search Hub, transparent verification center, and official download portal.',
      aBn: 'ওয়েব ব্রাউজারের স্যান্ডবক্স সীমাবদ্ধতার কারণে কোনো ওয়েবসাইট অন্য সাইটের নেটওয়ার্ক ট্রাফিক ব্লক করতে পারে না। এই ওয়েবসাইটটি দ্রুত সার্চ হাব, যাচাইকেন্দ্র এবং অফিসিয়াল ডাউনলোড পোর্টাল হিসেবে কাজ করে।',
    },
    {
      qEn: 'How can I verify that an OMARVIO installer is genuine?',
      qBn: 'OMARVIO অ্যাপটি আসল কিনা কীভাবে যাচাই করবেন?',
      aEn: 'Compare the file SHA-256 checksum against public/apk-release.json or public/desktop-release.json published from our open-audit GitHub releases.',
      aBn: 'আমাদের অফিসিয়াল রিলিজের SHA-256 হ্যাশ public/apk-release.json অথবা public/desktop-release.json-এর সাথে মিলিয়ে নিন।',
    },
  ];

  return (
    <section
      data-web-only="true"
      data-sentinel={WEB_ONLY_SENTINEL}
      className="w-full max-w-4xl mx-auto mt-8 px-2 space-y-4 text-left"
    >
      <div className="p-4 sm:p-5 rounded-3xl bg-white/85 dark:bg-slate-900/75 border border-slate-200 dark:border-slate-800 shadow-sm space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-cyan-600 dark:text-cyan-400" />
            <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
              {tx(
                'OMARVIO Global Ltd. — Search Hub & Native Privacy Ecosystem',
                'OMARVIO Global Ltd. — সার্চ হাব ও নেটিভ প্রাইভেসি ইকোসিস্টেম'
              )}
            </h2>
          </div>
          <span className="text-[11px] font-mono px-2 py-0.5 rounded-lg bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 border border-cyan-500/25">
            v{OMARVIO_APP_VERSION} · Zero-Server
          </span>
        </div>

        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
          {tx(
            'Search the web quickly from here. For real engine-level 38-layer ad, tracker, fingerprinting, and post-quantum vault protection, install our native Android, Windows, or Linux app.',
            'এখান থেকে দ্রুত ওয়েবে তথ্য খুঁজুন। আর আসল ইঞ্জিন-লেভেল ৩৮-স্তরের অ্যাড, ট্র্যাকার, ফিঙ্গারপ্রিন্টিং ও কোয়ান্টাম-প্রতিরোধী ভল্ট সুরক্ষার জন্য আমাদের Android, Windows বা Linux অ্যাপ ব্যবহার করুন।'
          )}
        </p>

        {/* Honest Web vs Native Comparison Table */}
        <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800">
          <table className="w-full text-[11px] border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/70 text-slate-700 dark:text-slate-200">
                <th className="py-2 px-3 text-left font-bold">{tx('Capability', 'সুবিধা')}</th>
                <th className="py-2 px-3 text-center font-bold">
                  <span className="inline-flex items-center gap-1"><Globe className="w-3.5 h-3.5" /> Web</span>
                </th>
                <th className="py-2 px-3 text-center font-bold">
                  <span className="inline-flex items-center gap-1"><Smartphone className="w-3.5 h-3.5" /><Laptop className="w-3.5 h-3.5" /> Native</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800">
              {rows.map((r) => (
                <tr key={r.featureEn} className="text-slate-700 dark:text-slate-300">
                  <td className="py-2 px-3">{tx(r.featureEn, r.featureBn)}</td>
                  <td className="py-2 px-3 text-center">
                    {r.web ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-500 mx-auto" />
                    ) : (
                      <XCircle className="w-4 h-4 text-slate-400 mx-auto" />
                    )}
                  </td>
                  <td className="py-2 px-3 text-center">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 mx-auto" />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* FAQ for Users & Search Engines */}
        <div className="grid sm:grid-cols-2 gap-3 pt-1">
          {faqs.map((f) => (
            <div
              key={f.qEn}
              className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/80 dark:border-slate-800 space-y-1"
            >
              <h3 className="text-[11px] font-bold text-slate-900 dark:text-slate-100">
                {tx(f.qEn, f.qBn)}
              </h3>
              <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
                {tx(f.aEn, f.aBn)}
              </p>
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between flex-wrap gap-2 pt-1 text-[11px] text-slate-500 dark:text-slate-400">
          <span>© OMARVIO Global Ltd. · Zero Central Tracking Servers</span>
          <a
            href="mailto:omarvio@cc.cc"
            className="inline-flex items-center gap-1 font-semibold text-cyan-700 dark:text-cyan-400 hover:underline"
          >
            <Mail className="w-3.5 h-3.5" />
            omarvio@cc.cc
          </a>
        </div>
      </div>
    </section>
  );
};
