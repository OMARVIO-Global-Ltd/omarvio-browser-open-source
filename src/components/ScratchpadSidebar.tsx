/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * OMARVIO BROWSER — Quick Scratchpad Sidebar
 * Docked beside the viewport on desktop and slides cleanly over mobile screens
 * for instant, zero-telemetry note-taking while browsing any webpage.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  Download,
  Eraser,
  Link2,
  NotebookPen,
  Pin,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  ScratchpadNote,
  createScratchpadNote,
  deleteScratchpadNote,
  deriveScratchpadLabel,
  exportScratchpadNoteFile,
  formatScratchpadSavedTime,
  getActiveScratchpadNoteId,
  getScratchpadNotes,
  getScratchpadStats,
  setActiveScratchpadNoteId,
  subscribeScratchpad,
  updateScratchpadNote,
} from '../engine/scratchpad';
import { useLanguage } from '../engine/i18n';

interface ScratchpadSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  currentUrl?: string;
  currentTitle?: string;
  onToast?: (message: string) => void;
}

export const ScratchpadSidebar: React.FC<ScratchpadSidebarProps> = ({
  isOpen,
  onClose,
  currentUrl = '',
  currentTitle = '',
  onToast,
}) => {
  const { tx } = useLanguage();
  const [notes, setNotes] = useState<ScratchpadNote[]>(() => getScratchpadNotes());
  const [activeNoteId, setActiveNoteId] = useState<string>(() => getActiveScratchpadNoteId());
  const [noteFilter, setNoteFilter] = useState('');
  const [copiedJustNow, setCopiedJustNow] = useState(false);
  const [undoSnapshot, setUndoSnapshot] = useState<{
    noteId: string;
    title: string;
    content: string;
  } | null>(null);
  const [clockTick, setClockTick] = useState(0);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const syncState = () => {
      const nextNotes = getScratchpadNotes();
      setNotes(nextNotes);
      setActiveNoteId(getActiveScratchpadNoteId(nextNotes));
    };
    syncState();
    return subscribeScratchpad(syncState);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const interval = window.setInterval(() => {
      setClockTick((t) => t + 1);
    }, 15000);
    const focusTimer = window.setTimeout(() => {
      textareaRef.current?.focus();
    }, 80);
    return () => {
      window.clearInterval(interval);
      window.clearTimeout(focusTimer);
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const activeNote = useMemo(
    () => notes.find((n) => n.id === activeNoteId) || notes[0],
    [notes, activeNoteId]
  );

  const filteredNotes = useMemo(() => {
    const q = noteFilter.trim().toLowerCase();
    if (!q) return notes;
    return notes.filter(
      (n) =>
        n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q)
    );
  }, [notes, noteFilter]);

  const stats = useMemo(
    () => getScratchpadStats(activeNote?.content || ''),
    [activeNote?.content]
  );

  const savedLabel = useMemo(() => {
    void clockTick;
    return activeNote
      ? formatScratchpadSavedTime(activeNote.updatedAt, tx)
      : tx('Saved locally', 'ডিভাইসে সংরক্ষিত');
  }, [activeNote, clockTick, tx]);

  if (!isOpen || !activeNote) return null;

  const insertTextAtCursor = (snippet: string) => {
    const el = textareaRef.current;
    const prev = activeNote.content;
    if (!el) {
      const separator = prev && !prev.endsWith('\n') ? '\n' : '';
      updateScratchpadNote(activeNote.id, { content: `${prev}${separator}${snippet}` });
      return;
    }

    const start = el.selectionStart ?? prev.length;
    const end = el.selectionEnd ?? prev.length;
    const before = prev.slice(0, start);
    const after = prev.slice(end);
    const needsLeadingSpace =
      before.length > 0 && !before.endsWith('\n') && !before.endsWith(' ') && !snippet.startsWith('\n');
    const insertion = `${needsLeadingSpace ? ' ' : ''}${snippet}`;
    const nextContent = `${before}${insertion}${after}`;

    updateScratchpadNote(activeNote.id, { content: nextContent });
    window.requestAnimationFrame(() => {
      if (!textareaRef.current) return;
      const cursor = before.length + insertion.length;
      textareaRef.current.focus();
      textareaRef.current.setSelectionRange(cursor, cursor);
    });
  };

  const handleInsertPageLink = () => {
    const cleanUrl = currentUrl.trim();
    if (!cleanUrl) return;
    const cleanTitle = (currentTitle || '').trim();
    const formatted =
      cleanTitle && cleanTitle !== cleanUrl
        ? `${cleanTitle} — ${cleanUrl}`
        : cleanUrl;
    const prefix = activeNote.content && !activeNote.content.endsWith('\n') ? '\n' : '';
    insertTextAtCursor(`${prefix}${formatted}\n`);
  };

  const handleInsertTimestamp = () => {
    const stamp = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
    insertTextAtCursor(`[${stamp}] `);
  };

  const handleCreateNote = () => {
    setUndoSnapshot(null);
    const { created } = createScratchpadNote();
    setActiveNoteId(created.id);
    window.requestAnimationFrame(() => {
      textareaRef.current?.focus();
    });
  };

  const handleSelectNote = (id: string) => {
    setUndoSnapshot(null);
    setActiveScratchpadNoteId(id);
    setActiveNoteId(id);
  };

  const handleDeleteNote = (id: string) => {
    setUndoSnapshot(null);
    const result = deleteScratchpadNote(id);
    setNotes(result.notes);
    setActiveNoteId(result.activeId);
    onToast?.(tx('Note deleted', 'নোট মুছে ফেলা হয়েছে'));
  };

  const handleCopyNote = async () => {
    const text = activeNote.title.trim()
      ? `${activeNote.title.trim()}\n\n${activeNote.content}`
      : activeNote.content;
    if (!text.trim()) {
      onToast?.(tx('Note is empty', 'নোট খালি রয়েছে'));
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      setCopiedJustNow(true);
      window.setTimeout(() => setCopiedJustNow(false), 1800);
      onToast?.(tx('Note copied to clipboard', 'নোট ক্লিপবোর্ডে কপি হয়েছে'));
    } catch {
      onToast?.(tx('Clipboard permission unavailable', 'ক্লিপবোর্ড কপি ব্যর্থ হয়েছে'));
    }
  };

  const handleExportNote = () => {
    if (!activeNote.content.trim() && !activeNote.title.trim()) {
      onToast?.(tx('Write a note before exporting', 'এক্সপোর্ট করার আগে কিছু লিখুন'));
      return;
    }
    const ok = exportScratchpadNoteFile(activeNote, 'txt');
    if (ok) {
      onToast?.(tx('Note exported to device', 'নোট .txt ফাইলে সেভ হয়েছে'));
    }
  };

  const handleClearContent = () => {
    if (!activeNote.content && !activeNote.title) return;
    setUndoSnapshot({
      noteId: activeNote.id,
      title: activeNote.title,
      content: activeNote.content,
    });
    updateScratchpadNote(activeNote.id, { content: '', title: '' });
  };

  const handleUndoClear = () => {
    if (!undoSnapshot) return;
    updateScratchpadNote(undoSnapshot.noteId, {
      title: undoSnapshot.title,
      content: undoSnapshot.content,
    });
    setActiveScratchpadNoteId(undoSnapshot.noteId);
    setUndoSnapshot(null);
    textareaRef.current?.focus();
  };

  return (
    <>
      {/* Mobile / Tablet backdrop (< lg) */}
      <div
        className="fixed inset-0 z-40 bg-black/45 backdrop-blur-[2px] lg:hidden"
        onClick={onClose}
        aria-hidden="true"
      />

      <aside
        aria-label={tx('Quick Scratchpad sidebar', 'কুইক স্ক্র্যাচপ্যাড সাইডবার')}
        className="fixed inset-y-0 right-0 z-50 w-full max-w-[360px] lg:static lg:z-20 lg:w-[340px] xl:w-[368px] lg:h-full shrink-0 flex flex-col bg-white dark:bg-[#0f1526] [.omarvio-oled_&]:bg-black text-slate-900 dark:text-slate-100 border-l border-slate-200 dark:border-slate-800 [.omarvio-oled_&]:border-neutral-800 shadow-2xl lg:shadow-none safe-top safe-bottom"
      >
        {/* Top Sidebar Header */}
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 [.omarvio-oled_&]:border-neutral-800 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-cyan-50 dark:bg-cyan-950/60 border border-cyan-200 dark:border-cyan-500/30 flex items-center justify-center text-cyan-700 dark:text-cyan-300 shrink-0">
              <NotebookPen className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white tracking-tight truncate">
                {tx('Quick Scratchpad', 'কুইক স্ক্র্যাচপ্যাড')}
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate tabular-nums">
                {savedLabel} · {notes.length}{' '}
                {notes.length === 1 ? tx('note', 'নোট') : tx('notes', 'নোট')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={handleCreateNote}
              title={tx('New scratchpad note', 'নতুন নোট তৈরি করুন')}
              aria-label={tx('New note', 'নতুন নোট')}
              className="min-w-[36px] min-h-[36px] px-2.5 rounded-lg bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" aria-hidden="true" />
              <span>{tx('New', 'নতুন')}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              title={tx('Close scratchpad sidebar', 'স্ক্র্যাচপ্যাড বন্ধ করুন')}
              aria-label={tx('Close scratchpad sidebar', 'স্ক্র্যাচপ্যাড বন্ধ করুন')}
              className="w-9 h-9 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Multi-note Switcher & Search (when multiple notes exist) */}
        {notes.length > 1 && (
          <div className="px-3 py-2 border-b border-slate-200 dark:border-slate-800/80 [.omarvio-oled_&]:border-neutral-900 space-y-2 shrink-0 bg-slate-50/70 dark:bg-slate-900/40 [.omarvio-oled_&]:bg-neutral-950/60">
            {notes.length >= 3 && (
              <div className="flex items-center gap-2 px-2.5 h-8 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                <input
                  type="text"
                  value={noteFilter}
                  onChange={(e) => setNoteFilter(e.target.value)}
                  placeholder={tx('Filter notes...', 'নোট খুঁজুন...')}
                  className="w-full bg-transparent text-xs text-slate-800 dark:text-slate-200 placeholder-slate-400 focus:outline-none"
                />
                {noteFilter && (
                  <button
                    type="button"
                    onClick={() => setNoteFilter('')}
                    aria-label={tx('Clear filter', 'ফিল্টার মুছুন')}
                    className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                  >
                    <X className="w-3 h-3" aria-hidden="true" />
                  </button>
                )}
              </div>
            )}

            <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-0.5">
              {filteredNotes.length === 0 ? (
                <p className="text-[11px] text-slate-500 dark:text-slate-400 px-1 py-1">
                  {tx('No matching notes', 'কোনো নোট পাওয়া যায়নি')}
                </p>
              ) : (
                filteredNotes.map((note) => {
                  const isActive = note.id === activeNote.id;
                  const label = deriveScratchpadLabel(note, tx('Untitled', 'শিরোনামহীন'));
                  return (
                    <button
                      key={note.id}
                      type="button"
                      onClick={() => handleSelectNote(note.id)}
                      className={`min-h-[34px] max-w-[160px] px-2.5 py-1 rounded-lg text-xs font-medium flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer border ${
                        isActive
                          ? 'bg-cyan-600 text-white border-cyan-600'
                          : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-cyan-500/40'
                      }`}
                    >
                      {note.pinned && (
                        <Pin className="w-3 h-3 shrink-0" aria-hidden="true" />
                      )}
                      <span className="truncate">{label}</span>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* Active Note Title & Action Bar */}
        <div className="px-4 pt-3 pb-2 border-b border-slate-200/80 dark:border-slate-800/70 [.omarvio-oled_&]:border-neutral-900 space-y-2.5 shrink-0">
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={activeNote.title}
              onChange={(e) => updateScratchpadNote(activeNote.id, { title: e.target.value })}
              placeholder={tx('Note title (optional)...', 'নোটের শিরোনাম (ঐচ্ছিক)...')}
              maxLength={120}
              className="flex-1 min-w-0 bg-transparent text-sm font-semibold text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => updateScratchpadNote(activeNote.id, { pinned: !activeNote.pinned })}
              title={activeNote.pinned ? tx('Unpin note', 'পিন সরান') : tx('Pin note to top', 'নোট পিন করুন')}
              aria-pressed={activeNote.pinned}
              className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                activeNote.pinned
                  ? 'bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-400'
                  : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Pin className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => handleDeleteNote(activeNote.id)}
              title={tx('Delete this note', 'এই নোটটি মুছুন')}
              aria-label={tx('Delete this note', 'এই নোটটি মুছুন')}
              className="w-8 h-8 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          {/* Quick Capture & Note Actions */}
          <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-0.5">
            {Boolean(currentUrl) && (
              <button
                type="button"
                onClick={handleInsertPageLink}
                title={tx('Insert current page title and URL', 'বর্তমান পেজের লিংক যোগ করুন')}
                className="min-h-[34px] px-2.5 py-1 rounded-lg bg-cyan-50 dark:bg-cyan-950/60 hover:bg-cyan-100 dark:hover:bg-cyan-900/60 border border-cyan-200 dark:border-cyan-500/30 text-cyan-800 dark:text-cyan-200 text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{tx('Page URL', 'পেজ লিংক')}</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleInsertTimestamp}
              title={tx('Insert current time', 'সময় যোগ করুন')}
              className="min-h-[34px] px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Clock className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{tx('Time', 'সময়')}</span>
            </button>

            <button
              type="button"
              onClick={handleCopyNote}
              title={tx('Copy note', 'নোট কপি করুন')}
              className="min-h-[34px] px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              {copiedJustNow ? (
                <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              ) : (
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{copiedJustNow ? tx('Copied', 'কপি হয়েছে') : tx('Copy', 'কপি')}</span>
            </button>

            <button
              type="button"
              onClick={handleExportNote}
              title={tx('Download as .txt file', '.txt হিসেবে ডাউনলোড করুন')}
              className="min-h-[34px] px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{tx('Export', 'সেভ')}</span>
            </button>

            {(activeNote.content || activeNote.title) && (
              <button
                type="button"
                onClick={handleClearContent}
                title={tx('Clear note text', 'নোট পরিষ্কার করুন')}
                className="min-h-[34px] px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-slate-600 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-300 text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Eraser className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{tx('Clear', 'মুছুন')}</span>
              </button>
            )}
          </div>
        </div>

        {/* Undo Clear Banner */}
        {undoSnapshot && (
          <div className="px-4 py-2 bg-amber-50 dark:bg-amber-950/35 border-b border-amber-200 dark:border-amber-500/30 flex items-center justify-between gap-2 text-xs shrink-0">
            <span className="text-amber-800 dark:text-amber-200 truncate">
              {tx('Note cleared.', 'নোট মুছে ফেলা হয়েছে।')}
            </span>
            <button
              type="button"
              onClick={handleUndoClear}
              className="px-2.5 py-1 rounded-md bg-amber-600 hover:bg-amber-500 text-white font-semibold flex items-center gap-1 cursor-pointer shrink-0 whitespace-nowrap"
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              <span>{tx('Undo', 'ফিরিয়ে আনুন')}</span>
            </button>
          </div>
        )}

        {/* Main Editor Area */}
        <div className="flex-1 min-h-0 flex flex-col p-4">
          <textarea
            ref={textareaRef}
            value={activeNote.content}
            onChange={(e) => {
              if (undoSnapshot) setUndoSnapshot(null);
              updateScratchpadNote(activeNote.id, { content: e.target.value });
            }}
            placeholder={tx(
              'Jot down thoughts, links, reminders, or snippets as you browse...\nEverything stays privately on your device.',
              'ব্রাউজ করার সময় প্রয়োজনীয় নোট, লিংক বা তথ্য এখানে লিখে রাখুন...\nসবকিছু কেবল আপনার ডিভাইসেই নিরাপদ থাকবে।'
            )}
            className="w-full h-full flex-1 resize-none bg-transparent text-sm leading-relaxed text-slate-800 dark:text-slate-100 placeholder-slate-400 dark:placeholder-slate-500 focus:outline-none select-text"
          />
        </div>

        {/* Quiet Unboxed Footer Metadata */}
        <div className="px-4 py-2.5 border-t border-slate-200 dark:border-slate-800 [.omarvio-oled_&]:border-neutral-900 flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 shrink-0 tabular-nums">
          <span>
            {stats.words} {stats.words === 1 ? tx('word', 'শব্দ') : tx('words', 'শব্দ')} ·{' '}
            {stats.chars} {tx('chars', 'অক্ষর')}
          </span>
          <span>{tx('Local device only', 'কেবল এই ডিভাইসে সংরক্ষিত')}</span>
        </div>
      </aside>
    </>
  );
};
