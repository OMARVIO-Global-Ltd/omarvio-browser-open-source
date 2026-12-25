/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * OMARVIO BROWSER — Multi-Persona & Ephemeral Container Manager (v2.0.47+)
 * Desktop Electron uses isolated `session.fromPartition('persist:omarvio-persona-<id>')`
 * or ephemeral in-memory sessions; Android uses WebView ProfileStore where supported
 * with safe storage-wipe fallback for ephemeral sessions.
 */

export type PersonaId = 'default' | 'work' | 'research' | 'ephemeral';

export interface BrowserPersona {
  id: PersonaId;
  labelEn: string;
  labelBn: string;
  ephemeral: boolean;
  partition: string;
}

export const BROWSER_PERSONAS: BrowserPersona[] = [
  { id: 'default', labelEn: 'Personal', labelBn: 'ব্যক্তিগত', ephemeral: false, partition: 'persist:omarvio-default' },
  { id: 'work', labelEn: 'Work', labelBn: 'অফিস/কাজ', ephemeral: false, partition: 'persist:omarvio-persona-work' },
  { id: 'research', labelEn: 'Research', labelBn: 'গবেষণা', ephemeral: false, partition: 'persist:omarvio-persona-research' },
  { id: 'ephemeral', labelEn: 'Ephemeral (Auto-Wipe)', labelBn: 'ইফেমেরাল (অটো-মুছে)', ephemeral: true, partition: 'omarvio-ephemeral-session' },
];

const PERSONA_STORAGE_KEY = 'omarvio_active_persona_v247';

export function getActivePersonaId(): PersonaId {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return 'default';
  try {
    const raw = String(localStorage.getItem(PERSONA_STORAGE_KEY) || 'default');
    if (raw === 'work' || raw === 'research' || raw === 'ephemeral' || raw === 'default') return raw;
  } catch {}
  return 'default';
}

export function setActivePersonaId(id: PersonaId): BrowserPersona {
  const persona = BROWSER_PERSONAS.find((p) => p.id === id) || BROWSER_PERSONAS[0];
  if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(PERSONA_STORAGE_KEY, persona.id);
    } catch {}
  }
  try {
    (window as any)?.OmarvioDesktop?.setPersona?.(persona.id);
  } catch {}
  try {
    (window as any)?.OmarvioAndroid?.setPersona?.(persona.id);
  } catch {}
  return persona;
}

export function clearEphemeralContainer(): void {
  try {
    (window as any)?.OmarvioDesktop?.clearEphemeralSession?.();
  } catch {}
  try {
    (window as any)?.OmarvioAndroid?.clearEphemeralSession?.();
  } catch {}
}
