/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * OMARVIO BROWSER — On-Device Quick Scratchpad Engine
 * 100% local, zero-telemetry instant note persistence backed by localStorage
 * with synchronous cross-view sync across Browser Home and the Scratchpad Sidebar.
 */

import { emitBrowserEvent } from './eventBus';

export interface ScratchpadNote {
  id: string;
  title: string;
  content: string;
  pinned: boolean;
  createdAt: number;
  updatedAt: number;
}

const SCRATCHPAD_NOTES_KEY = 'omarvio_scratchpad_notes_v1';
const SCRATCHPAD_ACTIVE_ID_KEY = 'omarvio_scratchpad_active_id_v1';
const SCRATCHPAD_SIDEBAR_OPEN_KEY = 'omarvio_scratchpad_sidebar_open_v1';
const MAX_SCRATCHPAD_NOTES = 40;

const scratchpadListeners = new Set<() => void>();
let storageListenerBound = false;

function notifyScratchpadChanged(activeNoteId: string, noteCount: number, updatedAt: number): void {
  scratchpadListeners.forEach((listener) => {
    try {
      listener();
    } catch {}
  });
  emitBrowserEvent('SCRATCHPAD_UPDATED', {
    activeNoteId,
    noteCount,
    updatedAt,
  });
}

function ensureStorageSyncListener(): void {
  if (storageListenerBound || typeof window === 'undefined') return;
  storageListenerBound = true;
  window.addEventListener('storage', (ev) => {
    if (ev.key === SCRATCHPAD_NOTES_KEY || ev.key === SCRATCHPAD_ACTIVE_ID_KEY) {
      const notes = readNotesRaw();
      const activeId = getActiveScratchpadNoteId(notes);
      notifyScratchpadChanged(activeId, notes.length, Date.now());
    }
  });
}

function createBlankNote(title = ''): ScratchpadNote {
  const now = Date.now();
  return {
    id: `note-${now}-${Math.random().toString(36).slice(2, 6)}`,
    title,
    content: '',
    pinned: false,
    createdAt: now,
    updatedAt: now,
  };
}

function sanitizeNote(raw: any): ScratchpadNote | null {
  if (!raw || typeof raw !== 'object') return null;
  const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim() : null;
  if (!id) return null;
  const now = Date.now();
  return {
    id,
    title: typeof raw.title === 'string' ? raw.title.slice(0, 120) : '',
    content: typeof raw.content === 'string' ? raw.content : '',
    pinned: Boolean(raw.pinned),
    createdAt: typeof raw.createdAt === 'number' && Number.isFinite(raw.createdAt) ? raw.createdAt : now,
    updatedAt: typeof raw.updatedAt === 'number' && Number.isFinite(raw.updatedAt) ? raw.updatedAt : now,
  };
}

function sortNotes(notes: ScratchpadNote[]): ScratchpadNote[] {
  return [...notes].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return b.updatedAt - a.updatedAt;
  });
}

function readNotesRaw(): ScratchpadNote[] {
  if (typeof window === 'undefined') return [createBlankNote()];
  try {
    const raw = localStorage.getItem(SCRATCHPAD_NOTES_KEY);
    if (!raw) {
      const starter = [createBlankNote()];
      localStorage.setItem(SCRATCHPAD_NOTES_KEY, JSON.stringify(starter));
      localStorage.setItem(SCRATCHPAD_ACTIVE_ID_KEY, starter[0].id);
      return starter;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      const starter = [createBlankNote()];
      localStorage.setItem(SCRATCHPAD_NOTES_KEY, JSON.stringify(starter));
      localStorage.setItem(SCRATCHPAD_ACTIVE_ID_KEY, starter[0].id);
      return starter;
    }
    const sanitized = parsed.map(sanitizeNote).filter((n): n is ScratchpadNote => n !== null);
    if (sanitized.length === 0) {
      const starter = [createBlankNote()];
      localStorage.setItem(SCRATCHPAD_NOTES_KEY, JSON.stringify(starter));
      localStorage.setItem(SCRATCHPAD_ACTIVE_ID_KEY, starter[0].id);
      return starter;
    }
    return sortNotes(sanitized);
  } catch {
    return [createBlankNote()];
  }
}

function writeNotesRaw(notes: ScratchpadNote[], activeId?: string): ScratchpadNote[] {
  const sorted = sortNotes(notes).slice(0, MAX_SCRATCHPAD_NOTES);
  const ensured = sorted.length > 0 ? sorted : [createBlankNote()];
  const resolvedActiveId =
    activeId && ensured.some((n) => n.id === activeId)
      ? activeId
      : getActiveScratchpadNoteId(ensured);

  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(SCRATCHPAD_NOTES_KEY, JSON.stringify(ensured));
      localStorage.setItem(SCRATCHPAD_ACTIVE_ID_KEY, resolvedActiveId);
    } catch {}
  }

  notifyScratchpadChanged(resolvedActiveId, ensured.length, Date.now());
  return ensured;
}

export function getScratchpadNotes(): ScratchpadNote[] {
  ensureStorageSyncListener();
  return readNotesRaw();
}

export function getActiveScratchpadNoteId(existingNotes?: ScratchpadNote[]): string {
  const notes = existingNotes || readNotesRaw();
  if (typeof window !== 'undefined') {
    try {
      const stored = localStorage.getItem(SCRATCHPAD_ACTIVE_ID_KEY);
      if (stored && notes.some((n) => n.id === stored)) {
        return stored;
      }
    } catch {}
  }
  return notes[0]?.id || '';
}

export function setActiveScratchpadNoteId(noteId: string): void {
  const notes = readNotesRaw();
  if (!notes.some((n) => n.id === noteId)) return;
  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(SCRATCHPAD_ACTIVE_ID_KEY, noteId);
    } catch {}
  }
  notifyScratchpadChanged(noteId, notes.length, Date.now());
}

export function createScratchpadNote(initialContent = '', title = ''): {
  notes: ScratchpadNote[];
  created: ScratchpadNote;
} {
  const existing = readNotesRaw();
  const created = createBlankNote(title.trim());
  created.content = initialContent;
  const next = writeNotesRaw([created, ...existing], created.id);
  return { notes: next, created };
}

export function updateScratchpadNote(
  noteId: string,
  patch: Partial<Pick<ScratchpadNote, 'title' | 'content' | 'pinned'>>
): ScratchpadNote[] {
  const existing = readNotesRaw();
  const now = Date.now();
  let found = false;
  const updated = existing.map((note) => {
    if (note.id !== noteId) return note;
    found = true;
    return {
      ...note,
      title: typeof patch.title === 'string' ? patch.title.slice(0, 120) : note.title,
      content: typeof patch.content === 'string' ? patch.content : note.content,
      pinned: typeof patch.pinned === 'boolean' ? patch.pinned : note.pinned,
      updatedAt: now,
    };
  });

  if (!found) {
    const created = {
      ...createBlankNote(patch.title || ''),
      content: patch.content || '',
      pinned: Boolean(patch.pinned),
      id: noteId,
    };
    return writeNotesRaw([created, ...existing], created.id);
  }

  return writeNotesRaw(updated, noteId);
}

export function deleteScratchpadNote(noteId: string): {
  notes: ScratchpadNote[];
  activeId: string;
} {
  const existing = readNotesRaw();
  const remaining = existing.filter((n) => n.id !== noteId);
  if (remaining.length === 0) {
    const fresh = createBlankNote();
    const notes = writeNotesRaw([fresh], fresh.id);
    return { notes, activeId: fresh.id };
  }
  const currentActive = getActiveScratchpadNoteId(existing);
  const nextActive = currentActive === noteId ? remaining[0].id : currentActive;
  const notes = writeNotesRaw(remaining, nextActive);
  return { notes, activeId: nextActive };
}

export function clearAllScratchpadNotes(): ScratchpadNote[] {
  if (typeof window !== 'undefined') {
    try {
      localStorage.removeItem(SCRATCHPAD_NOTES_KEY);
      localStorage.removeItem(SCRATCHPAD_ACTIVE_ID_KEY);
    } catch {}
  }
  const fresh = createBlankNote();
  return writeNotesRaw([fresh], fresh.id);
}

export function subscribeScratchpad(listener: () => void): () => void {
  ensureStorageSyncListener();
  scratchpadListeners.add(listener);
  return () => {
    scratchpadListeners.delete(listener);
  };
}

export function getSavedSidebarOpenPreference(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return localStorage.getItem(SCRATCHPAD_SIDEBAR_OPEN_KEY) === '1';
  } catch {
    return false;
  }
}

export function setSavedSidebarOpenPreference(isOpen: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(SCRATCHPAD_SIDEBAR_OPEN_KEY, isOpen ? '1' : '0');
  } catch {}
}

export function deriveScratchpadLabel(
  note: ScratchpadNote,
  fallbackLabel = 'Quick Note'
): string {
  const explicitTitle = note.title.trim();
  if (explicitTitle) return explicitTitle;
  const firstNonEmptyLine = note.content
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find(Boolean);
  if (firstNonEmptyLine) {
    return firstNonEmptyLine.length > 36
      ? `${firstNonEmptyLine.slice(0, 36).trim()}…`
      : firstNonEmptyLine;
  }
  return fallbackLabel;
}

export function getScratchpadStats(content: string): {
  words: number;
  chars: number;
  lines: number;
} {
  const trimmed = content.trim();
  const words = trimmed ? trimmed.split(/\s+/).filter(Boolean).length : 0;
  const chars = content.length;
  const lines = content ? content.split(/\r?\n/).length : 0;
  return { words, chars, lines };
}

export function formatScratchpadSavedTime(
  timestamp: number,
  tx: (en: string, bn: string) => string
): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 10) return tx('Saved just now', 'এইমাত্র সেভ হয়েছে');
  if (diffSec < 60) return tx(`Saved ${diffSec}s ago`, `${diffSec} সেকেন্ড আগে সেভ`);
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return tx(`Saved ${diffMin}m ago`, `${diffMin} মিনিট আগে সেভ`);
  try {
    const formatted = new Date(timestamp).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
    return tx(`Saved ${formatted}`, `সেভ ${formatted}`);
  } catch {
    return tx('Saved locally', 'ডিভাইসে সংরক্ষিত');
  }
}

export function exportScratchpadNoteFile(
  note: ScratchpadNote,
  ext: 'txt' | 'md' = 'txt'
): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const label = deriveScratchpadLabel(note, 'omarvio-note')
      .toLowerCase()
      .replace(/[^a-z0-9\u0980-\u09ff_-]+/gi, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'omarvio-note';

    const header =
      ext === 'md' && note.title.trim()
        ? `# ${note.title.trim()}\n\n`
        : ext === 'txt' && note.title.trim()
        ? `${note.title.trim()}\n${'='.repeat(Math.min(40, note.title.trim().length))}\n\n`
        : '';

    const body = `${header}${note.content}`;
    const blob = new Blob([body], {
      type: ext === 'md' ? 'text/markdown;charset=utf-8' : 'text/plain;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${label}.${ext}`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  } catch {
    return false;
  }
}
