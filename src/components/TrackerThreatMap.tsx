/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * OMARVIO BROWSER — Offline Global Tracker Threat Map & Reputation Card (v2.0.47+)
 * Zero external map tiles, zero network calls — pure inline SVG world contours
 * plotting live blocked tracker origin countries, parent owners, and risk scores.
 */

import React from 'react';
import { Globe, ShieldAlert } from 'lucide-react';
import { aggregateThreatMap, lookupTrackerReputation } from '../engine/trackerReputation';
import { useLanguage } from '../engine/i18n';

interface TrackerThreatMapProps {
  entries: Array<{ host: string; company: string; count: number }>;
}

export const TrackerThreatMap: React.FC<TrackerThreatMapProps> = ({ entries }) => {
  const { tx } = useLanguage();
  const points = aggregateThreatMap(entries);

  if (entries.length === 0) {
    return null;
  }

  const topRep = entries
    .map((e) => ({ ...e, rep: lookupTrackerReputation(e.host || e.company) }))
    .sort((a, b) => b.rep.riskScore - a.rep.riskScore)
    .slice(0, 4);

  return (
    <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/90 [.omarvio-oled_&]:bg-neutral-950 border border-slate-200 dark:border-slate-800 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Globe className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
            {tx('Global Threat Origin Map', 'গ্লোবাল থ্রেট উৎস ম্যাপ')}
          </span>
        </div>
        <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
          {points.length} {tx('regions', 'অঞ্চল')}
        </span>
      </div>

      {/* Zero-network inline SVG world landmass silhouette */}
      <svg
        viewBox="0 0 100 46"
        className="w-full h-24 rounded-xl bg-slate-100 dark:bg-[#090f1d] border border-slate-200/80 dark:border-slate-800/80"
        role="img"
        aria-label="Offline global tracker origin map"
      >
        <g fill="currentColor" className="text-slate-300/80 dark:text-slate-700/70">
          {/* North America */}
          <path d="M8,10 L29,9 L33,16 L26,24 L20,28 L15,24 L10,18 Z" />
          {/* South America */}
          <path d="M23,29 L31,30 L34,37 L28,44 L24,39 Z" />
          {/* Europe */}
          <path d="M44,10 L58,9 L60,18 L51,21 L44,18 Z" />
          {/* Africa */}
          <path d="M46,22 L58,22 L61,32 L54,42 L47,36 Z" />
          {/* Asia */}
          <path d="M59,9 L88,11 L90,22 L81,30 L68,28 L61,21 Z" />
          {/* Oceania */}
          <path d="M78,34 L90,34 L92,41 L82,42 Z" />
        </g>

        {points.map((pt) => {
          const r = Math.min(4.8, 1.9 + Math.log2(pt.hits + 1) * 0.8);
          const color =
            pt.maxRisk >= 80 ? '#f43f5e' : pt.maxRisk >= 60 ? '#f59e0b' : '#06b6d4';
          return (
            <g key={pt.countryCode}>
              <circle cx={pt.mapX} cy={pt.mapY} r={r + 1.8} fill={color} opacity={0.18} />
              <circle cx={pt.mapX} cy={pt.mapY} r={r} fill={color} />
              <title>
                {pt.countryName}: {pt.hits}x ({pt.companies.slice(0, 3).join(', ')}) · Risk {pt.maxRisk}/100
              </title>
            </g>
          );
        })}
      </svg>

      {/* Top company reputation risk rows */}
      <div className="space-y-1.5">
        {topRep.map((item) => {
          const tone =
            item.rep.riskScore >= 80
              ? 'text-rose-600 dark:text-rose-400 bg-rose-500/10 border-rose-500/30'
              : item.rep.riskScore >= 60
              ? 'text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-500/30'
              : 'text-cyan-600 dark:text-cyan-400 bg-cyan-500/10 border-cyan-500/30';
          return (
            <div
              key={`${item.host}-${item.rep.company}`}
              className="flex items-center justify-between gap-2 text-[10px]"
            >
              <div className="min-w-0 flex items-center gap-1.5">
                <ShieldAlert className="w-3 h-3 text-slate-400 shrink-0" />
                <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                  {item.rep.parent}
                </span>
                <span className="text-slate-400 shrink-0">({item.rep.countryCode})</span>
              </div>
              <span className={`px-1.5 py-0.5 rounded font-mono font-bold border shrink-0 ${tone}`}>
                {item.rep.riskScore}/100
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};
