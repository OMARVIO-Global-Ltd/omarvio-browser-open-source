/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * OMARVIO BROWSER - Urgent Emergency Broadcast Banner (জরুরী বার্তা)
 * Controlled directly by Master Admin.
 */

import React, { useState, useEffect } from 'react';
import { AlertTriangle, Info, Bell, X } from 'lucide-react';
import { getAppCustomization, AppCustomization, subscribeAdminStore } from '../engine/adminStore';
import { useLanguage } from '../engine/i18n';

export const UrgentMessageBanner: React.FC = () => {
  const { tx } = useLanguage();
  const [customization, setCustomization] = useState<AppCustomization>(getAppCustomization);
  const [isDismissed, setIsDismissed] = useState(false);

  useEffect(() => {
    const unsub = subscribeAdminStore(() => {
      setCustomization(getAppCustomization());
      setIsDismissed(false);
    });
    return unsub;
  }, []);

  if (!customization.urgentMessageActive || !customization.urgentMessage || isDismissed) {
    return null;
  }

  const typeStyles = {
    info: 'bg-cyan-50 dark:bg-cyan-950/90 [.omarvio-oled_&]:bg-neutral-950 border-cyan-200 dark:border-cyan-500/40 text-cyan-900 dark:text-cyan-200',
    warning: 'bg-amber-50 dark:bg-amber-950/90 [.omarvio-oled_&]:bg-neutral-950 border-amber-200 dark:border-amber-500/40 text-amber-900 dark:text-amber-200',
    alert: 'bg-rose-50 dark:bg-rose-950/90 [.omarvio-oled_&]:bg-neutral-950 border-rose-200 dark:border-rose-500/50 text-rose-900 dark:text-rose-200',
  };

  return (
    <aside
      aria-label={tx('Urgent notice', 'জরুরি নোটিশ')}
      className={`w-full px-3 py-1.5 border-b text-xs flex items-center justify-between gap-2 z-40 backdrop-blur-md animate-fadeIn select-none shadow-md ${
        typeStyles[customization.urgentMessageType] || typeStyles.info
      }`}
    >
      <div className="flex items-center gap-2 min-w-0">
        <span className="p-1 rounded-full bg-black/5 dark:bg-white/10 shrink-0">
          <Bell className="w-3.5 h-3.5" />
        </span>
        <span className="font-bold text-[11px] truncate leading-tight">
          {customization.urgentMessage}
        </span>
      </div>

      <button
        type="button"
        onClick={() => setIsDismissed(true)}
        className="p-1 rounded-md hover:bg-black/5 dark:hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
        title={tx('Dismiss', 'বাতিল করুন')}
        aria-label={tx('Close urgent notice', 'জরুরি নোটিশ বন্ধ করুন')}
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </aside>
  );
};
