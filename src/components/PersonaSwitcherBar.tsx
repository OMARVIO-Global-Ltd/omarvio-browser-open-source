/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * OMARVIO BROWSER — Compact Persona Switcher Bar (Web / Desktop / Android)
 */

import React, { useState } from 'react';
import { Layers, Trash2 } from 'lucide-react';
import {
  BROWSER_PERSONAS,
  PersonaId,
  clearEphemeralContainer,
  getActivePersonaId,
  setActivePersonaId,
} from '../engine/personas';
import { getV247LocaleLabels } from '../engine/v247ShieldsI18n';

interface PersonaSwitcherBarProps {
  lang?: string;
}

export const PersonaSwitcherBar: React.FC<PersonaSwitcherBarProps> = ({ lang = 'en' }) => {
  const [active, setActive] = useState<PersonaId>(() => getActivePersonaId());
  const [wiped, setWiped] = useState(false);
  const labels = getV247LocaleLabels(lang);
  const isBn = String(lang).startsWith('bn');

  const handleSelect = (id: PersonaId) => {
    const next = setActivePersonaId(id);
    setActive(next.id);
    setWiped(false);
  };

  const handleWipe = () => {
    clearEphemeralContainer();
    setWiped(true);
    setTimeout(() => setWiped(false), 1800);
  };

  return (
    <div className="rounded-xl border border-slate-700/70 bg-slate-900/70 p-2.5 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[11px] font-bold text-cyan-300">
          <Layers className="w-3.5 h-3.5" />
          <span>{labels.personaTitle}</span>
        </div>
        <button
          type="button"
          onClick={handleWipe}
          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold border border-rose-500/40 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20 transition"
        >
          <Trash2 className="w-3 h-3" />
          <span>{wiped ? '✓' : labels.wipeEphemeral}</span>
        </button>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
        {BROWSER_PERSONAS.map((p) => {
          const isSelected = active === p.id;
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => handleSelect(p.id)}
              className={`px-2 py-1.5 rounded-lg text-[10.5px] font-semibold border transition truncate ${
                isSelected
                  ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-200'
                  : 'border-slate-700 bg-slate-800/70 text-slate-300 hover:border-slate-600'
              }`}
            >
              {isBn ? p.labelBn : p.labelEn}
            </button>
          );
        })}
      </div>
    </div>
  );
};
