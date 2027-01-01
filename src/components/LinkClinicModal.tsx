/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { ShieldAlert, ArrowLeft, ArrowRight } from 'lucide-react';
import { SecurityAuditResult } from '../engine/security';
import { useLanguage } from '../engine/i18n';

interface LinkClinicModalProps {
  auditResult: SecurityAuditResult | null;
  onProceed: () => void;
  onCancel: () => void;
}

export const LinkClinicModal: React.FC<LinkClinicModalProps> = ({
  auditResult,
  onProceed,
  onCancel,
}) => {
  const { tx } = useLanguage();

  if (!auditResult || auditResult.isSafe) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/55 dark:bg-black/90 backdrop-blur-md flex items-center justify-center p-4 animate-fadeIn select-none">
      <div className="w-full max-w-md bg-white dark:bg-gradient-to-b dark:from-slate-900 dark:via-rose-950/40 dark:to-slate-950 [.omarvio-oled_&]:bg-none [.omarvio-oled_&]:bg-black border-2 border-rose-500 dark:border-rose-500/80 rounded-3xl p-6 shadow-2xl dark:shadow-rose-950/60 text-center">
        {/* Warning Icon */}
        <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-rose-50 dark:bg-rose-950/80 border border-rose-200 dark:border-rose-500/50 flex items-center justify-center text-rose-600 dark:text-rose-400 shadow-lg dark:shadow-rose-900/40">
          <ShieldAlert className="w-9 h-9" />
        </div>

        {/* Threat Header */}
        <span className="text-[10px] font-black tracking-widest text-rose-700 dark:text-rose-400 px-3 py-1 rounded-xl bg-rose-50 dark:bg-rose-950 border border-rose-200 dark:border-rose-500/30 uppercase inline-block">
          {tx('OMARVIO Link Clinic Security Alert', 'OMARVIO লিংক ক্লিনিক নিরাপত্তা সতর্কতা')}
        </span>
        <h3 className="text-xl font-black text-slate-900 dark:text-rose-100 tracking-tight mt-3 mb-2">
          {auditResult.threatTitle ||
            tx('High-Risk Malicious Threat Detected', 'উচ্চ-ঝুঁকিপূর্ণ ক্ষতিকর থ্রেট শনাক্ত হয়েছে')}
        </h3>

        {/* Threat Description */}
        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed mb-4">
          {auditResult.threatDescription ||
            tx(
              'This link exhibits deceptive phishing patterns designed to capture sensitive personal or financial credentials.',
              'এই লিংকটিতে প্রতারণামূলক ফিশিং প্যাটার্ন রয়েছে যা আপনার ব্যক্তিগত বা আর্থিক তথ্য হাতিয়ে নিতে পারে।'
            )}
        </p>

        {/* Flagged URL Box */}
        <div className="p-3 rounded-xl bg-rose-50 dark:bg-slate-950/90 [.omarvio-oled_&]:bg-neutral-950 border border-rose-200 dark:border-rose-900/50 text-[11px] text-rose-700 dark:text-rose-300 font-mono truncate mb-6 text-left">
          <span className="text-[10px] text-slate-500 block mb-0.5">
            {tx('Target Destination:', 'গন্তব্য ঠিকানা:')}
          </span>
          {auditResult.url}
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="w-full min-h-[44px] py-3 px-4 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-sm tracking-wide shadow-lg shadow-teal-950/25 dark:shadow-teal-950/40 active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{tx('Return to Safety (Recommended)', 'নিরাপদ পেজে ফিরে যান (প্রস্তাবিত)')}</span>
          </button>

          <button
            type="button"
            onClick={onProceed}
            className="w-full min-h-[40px] py-2 px-4 rounded-xl text-slate-600 dark:text-slate-400 hover:text-rose-700 dark:hover:text-rose-300 text-xs font-semibold hover:bg-rose-50 dark:hover:bg-slate-900 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <span>{tx('Ignore Warning & Proceed at Own Risk', 'সতর্কতা উপেক্ষা করে নিজ ঝুঁকিতে এগিয়ে যান')}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
