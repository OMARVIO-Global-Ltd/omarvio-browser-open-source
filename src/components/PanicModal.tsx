/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Ghost } from 'lucide-react';
import { useLanguage } from '../engine/i18n';

interface PanicModalProps {
  isOpen: boolean;
  onConfirmWipe: () => void;
  onCancel: () => void;
}

export const PanicModal: React.FC<PanicModalProps> = ({
  isOpen,
  onConfirmWipe,
  onCancel,
}) => {
  const { t } = useLanguage();
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/55 dark:bg-black/85 backdrop-blur-md flex items-center justify-center p-4 animate-fadeIn select-none">
      <div className="w-full max-w-sm bg-white dark:bg-gradient-to-b dark:from-slate-900 dark:to-slate-950 [.omarvio-oled_&]:bg-none [.omarvio-oled_&]:bg-black border border-rose-300 dark:border-rose-500/40 rounded-3xl p-6 shadow-2xl dark:shadow-rose-950/40 text-center">
        <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-500/40 flex items-center justify-center text-rose-600 dark:text-rose-400 shadow-lg dark:shadow-rose-900/30">
          <Ghost className="w-9 h-9" />
        </div>

        <h3 className="text-xl font-black text-slate-900 dark:text-rose-100 tracking-tight mb-2">
          {t('panicTitle')}
        </h3>
        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed mb-6">
          {t('panicDescription')}
          <span className="block font-bold text-rose-600 dark:text-rose-400 mt-1">
            {t('panicZeroFootprint')}
          </span>
        </p>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onConfirmWipe}
            className="w-full min-h-[44px] py-3 px-4 rounded-2xl bg-gradient-to-r from-rose-600 to-red-700 hover:from-rose-500 hover:to-red-600 text-white font-black text-sm tracking-wide shadow-lg shadow-rose-950/25 dark:shadow-rose-950/50 active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <Ghost className="w-4 h-4" />
            <span>{t('panicConfirm')}</span>
          </button>

          <button
            type="button"
            onClick={onCancel}
            className="w-full min-h-[42px] py-2.5 px-4 rounded-2xl bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-xs transition-colors cursor-pointer"
          >
            {t('panicCancelBtn')}
          </button>
        </div>
      </div>
    </div>
  );
};
