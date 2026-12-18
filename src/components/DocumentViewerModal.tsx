/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { DownloadedItem } from './DownloadsModal';
import {
  FileText,
  ZoomIn,
  ZoomOut,
  BookOpen,
  X,
  ArrowLeft,
  RotateCw,
  PenTool,
  Volume2,
  Square,
  Edit3,
  Eraser,
} from 'lucide-react';
import { ModernDownloadIcon } from './icons/ModernIcons';
import { generateSignedDocumentPdfBlob, savePdfBlobPersistent } from '../engine/pdfGenerator';
import { getOfflineBlob } from '../engine/offlineBlobDb';
import { getThemeMode } from '../engine/darkMode';

const DOC_ANNOTATIONS_KEY = 'omarvio_doc_annotations_v1';

interface SavedDocAnnotation {
  text?: string;
  signatureDataUrl?: string;
  updatedAt: number;
}

function loadSavedDocAnnotation(docId: string): SavedDocAnnotation | null {
  try {
    const raw = localStorage.getItem(DOC_ANNOTATIONS_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, SavedDocAnnotation>;
    return map?.[docId] || null;
  } catch {
    return null;
  }
}

function saveDocAnnotation(docId: string, patch: Partial<SavedDocAnnotation>): void {
  if (!docId) return;
  try {
    const raw = localStorage.getItem(DOC_ANNOTATIONS_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, SavedDocAnnotation>) : {};
    const nextEntry: SavedDocAnnotation = {
      ...(map[docId] || { updatedAt: Date.now() }),
      ...patch,
      updatedAt: Date.now(),
    };
    if (!nextEntry.text && !nextEntry.signatureDataUrl) {
      delete map[docId];
    } else {
      map[docId] = nextEntry;
    }
    localStorage.setItem(DOC_ANNOTATIONS_KEY, JSON.stringify(map));
  } catch {}
}

function extractCanvasInkDataUrl(canvas: HTMLCanvasElement | null): string | undefined {
  if (!canvas) return undefined;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return undefined;
  try {
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    for (let i = 3; i < data.length; i += 16) {
      if (data[i] > 10) {
        return canvas.toDataURL('image/png');
      }
    }
  } catch {}
  return undefined;
}

interface DocumentViewerModalProps {
  documentItem: DownloadedItem | null;
  onClose: () => void;
  onToast: (msg: string) => void;
}

export const DocumentViewerModal: React.FC<DocumentViewerModalProps> = ({
  documentItem,
  onClose,
  onToast,
}) => {
  const [zoomLevel, setZoomLevel] = useState(100);
  const [rotateDeg, setRotateDeg] = useState(0);
  const [theme, setTheme] = useState<'dark' | 'sepia' | 'light'>(() =>
    getThemeMode() === 'light' ? 'light' : 'dark'
  );
  const [loadedText, setLoadedText] = useState<string>('');
  const [pdfObjectUrl, setPdfObjectUrl] = useState<string | null>(null);
  const [isDocLoading, setIsDocLoading] = useState(false);
  const [docLoadError, setDocLoadError] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [signMode, setSignMode] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [drawColor, setDrawColor] = useState<'#ef4444' | '#eab308' | '#2563eb'>('#2563eb');
  const sigCanvasRef = useRef<HTMLCanvasElement>(null);
  const isDrawingRef = useRef(false);

  useEffect(() => {
    setRotateDeg(0);
    setIsEditing(false);
    setSignMode(false);
    setPdfObjectUrl(null);
    setDocLoadError(null);
    setIsDocLoading(false);
    if (!documentItem) {
      setLoadedText('');
      return;
    }

    let cancelled = false;
    let createdBlobUrl: string | null = null;
    const rawUrl = documentItem.url || '';
    const cleanPath = rawUrl.split('?')[0].split('#')[0].toLowerCase();
    const isBinaryPdf =
      !documentItem.content &&
      Boolean(rawUrl) &&
      (documentItem.type === 'pdf' ||
        rawUrl.startsWith('data:application/pdf') ||
        cleanPath.endsWith('.pdf'));

    const savedAnnotation = loadSavedDocAnnotation(documentItem.id);
    if (sigCanvasRef.current) {
      const ctx = sigCanvasRef.current.getContext('2d');
      ctx?.clearRect(0, 0, sigCanvasRef.current.width, sigCanvasRef.current.height);
      if (savedAnnotation?.signatureDataUrl) {
        const img = new Image();
        img.onload = () => {
          if (!cancelled && sigCanvasRef.current) {
            sigCanvasRef.current.getContext('2d')?.drawImage(img, 0, 0, sigCanvasRef.current.width, sigCanvasRef.current.height);
          }
        };
        img.src = savedAnnotation.signatureDataUrl;
      }
    }

    const loadRemoteBlobOrText = async () => {
      if (rawUrl.startsWith('idb://')) {
        setIsDocLoading(true);
        try {
          const blob = await getOfflineBlob(rawUrl);
          if (cancelled) return;
          if (!blob) {
            setDocLoadError('Offline file blob was not found in local IndexedDB storage.');
            return;
          }
          const isPdfBlob =
            documentItem.type === 'pdf' || blob.type === 'application/pdf';
          if (isPdfBlob) {
            createdBlobUrl = URL.createObjectURL(blob);
            setPdfObjectUrl(createdBlobUrl);
          } else {
            const txt = await blob.text();
            if (!cancelled) setLoadedText(savedAnnotation?.text ?? txt);
          }
        } catch {
          if (!cancelled) {
            setDocLoadError('Failed to decode saved IndexedDB document.');
          }
        } finally {
          if (!cancelled) setIsDocLoading(false);
        }
        return;
      }

      if (isBinaryPdf) {
        if (rawUrl.startsWith('data:application/pdf')) {
          try {
            const b64 = rawUrl.split(',')[1] || '';
            const raw = window.atob(b64);
            const bytes = new Uint8Array(raw.length);
            for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
            createdBlobUrl = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
            if (!cancelled) setPdfObjectUrl(createdBlobUrl);
          } catch {
            if (!cancelled) setPdfObjectUrl(rawUrl);
          }
          return;
        }
        if (rawUrl.startsWith('blob:')) {
          if (!cancelled) setPdfObjectUrl(rawUrl);
          return;
        }
        if (rawUrl.startsWith('http://') || rawUrl.startsWith('https://')) {
          setIsDocLoading(true);
          try {
            const res = await fetch(rawUrl, { mode: 'cors' });
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const ab = await res.arrayBuffer();
            if (cancelled) return;
            createdBlobUrl = URL.createObjectURL(new Blob([ab], { type: 'application/pdf' }));
            setPdfObjectUrl(createdBlobUrl);
          } catch {
            if (!cancelled) {
              setDocLoadError('Could not stream remote PDF inline. Try direct Download or Read on Web.');
            }
          } finally {
            if (!cancelled) setIsDocLoading(false);
          }
          return;
        }
        if (!cancelled) setPdfObjectUrl(rawUrl);
        return;
      }

      if (savedAnnotation?.text) {
        setLoadedText(savedAnnotation.text);
        return;
      }

      if (documentItem.content) {
        setLoadedText(documentItem.content);
        return;
      }

      if (rawUrl.startsWith('blob:')) {
        try {
          const r = await fetch(rawUrl);
          const txt = await r.text();
          if (!cancelled) setLoadedText(txt);
        } catch {
          if (!cancelled) setLoadedText('');
        }
        return;
      }

      if (rawUrl.startsWith('http://') || rawUrl.startsWith('https://')) {
        setIsDocLoading(true);
        try {
          const res = await fetch(rawUrl, { mode: 'cors' });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const txt = await res.text();
          if (!cancelled) setLoadedText(txt);
        } catch {
          if (!cancelled) {
            setDocLoadError('Could not load remote text document inline.');
            setLoadedText('');
          }
        } finally {
          if (!cancelled) setIsDocLoading(false);
        }
        return;
      }

      setLoadedText(savedAnnotation?.text || '');
    };

    void loadRemoteBlobOrText();

    return () => {
      cancelled = true;
      if (createdBlobUrl) {
        try {
          URL.revokeObjectURL(createdBlobUrl);
        } catch {}
      }
      try {
        window.speechSynthesis?.cancel();
      } catch {}
    };
  }, [documentItem]);

  if (!documentItem) return null;

  const fallbackBody = [
    '"My Phone, My Data – Why Surrender It To Others!" — OMARVIO Offline Reader.',
    'This document is rendered locally inside OMARVIO BROWSER with zero external cloud upload.',
    'You can zoom, rotate, highlight/sign freehand, edit plain text, listen hands-free, and export a clean offline PDF.',
  ].join('\n\n');

  const activeBody = loadedText || fallbackBody;
  const paragraphs = activeBody
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  const handleToggleTts = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      onToast('Speech synthesis unavailable on this device.');
      return;
    }
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const utt = new SpeechSynthesisUtterance(activeBody.slice(0, 6000));
    utt.onend = () => setIsSpeaking(false);
    utt.onerror = () => setIsSpeaking(false);
    setIsSpeaking(true);
    window.speechSynthesis.speak(utt);
  };

  const handleExportPdf = async () => {
    const sigDataUrl = extractCanvasInkDataUrl(sigCanvasRef.current);
    const blob = await generateSignedDocumentPdfBlob({
      title: documentItem.title.replace(/\.[^/.]+$/, '').replace(/_/g, ' '),
      text: activeBody,
      signatureDataUrl: sigDataUrl,
    });
    const saved = await savePdfBlobPersistent(blob, `${documentItem.title}_signed`, documentItem.sourceUrl);
    onToast(
      sigDataUrl
        ? `Saved Signed Offline PDF (${saved.size}): ${saved.title}`
        : `Saved Clean Offline PDF (${saved.size}): ${saved.title}`
    );
  };

  const getPointerPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = sigCanvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handleCanvasDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!signMode) return;
    const ctx = sigCanvasRef.current?.getContext('2d');
    if (!ctx) return;
    isDrawingRef.current = true;
    const { x, y } = getPointerPos(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.strokeStyle = drawColor;
    ctx.lineWidth = drawColor === '#eab308' ? 12 : 3;
    ctx.globalAlpha = drawColor === '#eab308' ? 0.45 : 0.95;
    ctx.lineCap = 'round';
  };

  const handleCanvasMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !signMode) return;
    const ctx = sigCanvasRef.current?.getContext('2d');
    if (!ctx) return;
    const { x, y } = getPointerPos(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const handleCanvasUp = () => {
    if (isDrawingRef.current && sigCanvasRef.current) {
      const inkData = extractCanvasInkDataUrl(sigCanvasRef.current);
      saveDocAnnotation(documentItem.id, { signatureDataUrl: inkData });
    }
    isDrawingRef.current = false;
  };

  const clearSignatureOverlay = () => {
    const c = sigCanvasRef.current;
    const ctx = c?.getContext('2d');
    if (c && ctx) ctx.clearRect(0, 0, c.width, c.height);
    saveDocAnnotation(documentItem.id, { signatureDataUrl: undefined });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 dark:bg-black/90 [.omarvio-oled_&]:bg-black backdrop-blur-md flex flex-col animate-fadeIn select-none">
      {/* Top Reading Bar */}
      <div className="bg-white dark:bg-slate-900 [.omarvio-oled_&]:bg-black border-b border-slate-200 dark:border-slate-800 [.omarvio-oled_&]:border-neutral-800 px-3 sm:px-4 py-2.5 flex items-center justify-between z-10 gap-2 overflow-x-auto scrollbar-none">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 [.omarvio-oled_&]:bg-neutral-900 hover:bg-slate-200 dark:hover:bg-slate-700 text-cyan-700 dark:text-cyan-300 hover:text-slate-900 dark:hover:text-white text-xs font-bold transition-all border border-slate-300 dark:border-slate-700 shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
            <span>Back</span>
          </button>

          <FileText className="w-4 h-4 text-cyan-600 dark:text-cyan-400 shrink-0 hidden sm:block" />
          <div className="truncate max-w-[140px] sm:max-w-[240px]">
            <h3 className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">{documentItem.title}</h3>
            <span className="text-[10px] text-emerald-700 dark:text-emerald-400 font-medium">100% Offline Reader &amp; PDF Lab</span>
          </div>
        </div>

        {/* Reader & Annotation Controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          <div className="hidden md:flex items-center gap-1 bg-slate-100 dark:bg-slate-800/80 [.omarvio-oled_&]:bg-neutral-900 rounded-xl px-2 py-1 text-xs text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-transparent">
            <button type="button" onClick={() => setZoomLevel((z) => Math.max(70, z - 15))} className="p-1 hover:text-slate-950 dark:hover:text-white cursor-pointer">
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="font-mono text-[11px] px-1">{zoomLevel}%</span>
            <button type="button" onClick={() => setZoomLevel((z) => Math.min(160, z + 15))} className="p-1 hover:text-slate-950 dark:hover:text-white cursor-pointer">
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setRotateDeg((r) => (r + 90) % 360)}
            title="Rotate 90°"
            className="p-2 text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white rounded-xl bg-slate-100 dark:bg-slate-800 [.omarvio-oled_&]:bg-neutral-900 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-transparent transition-colors cursor-pointer"
          >
            <RotateCw className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              setSignMode((s) => !s);
              if (!signMode) setIsEditing(false);
            }}
            title="Highlight / Freehand Signature Overlay"
            className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer ${
              signMode ? 'bg-blue-600 text-white' : 'bg-slate-100 dark:bg-slate-800 [.omarvio-oled_&]:bg-neutral-900 text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white border border-slate-200 dark:border-transparent'
            }`}
          >
            <PenTool className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Sign</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setIsEditing((e) => !e);
              if (!isEditing) setSignMode(false);
            }}
            title="Quick Edit Document Text"
            className={`p-2 rounded-xl transition-colors cursor-pointer ${
              isEditing ? 'bg-amber-600 text-white' : 'bg-slate-100 dark:bg-slate-800 [.omarvio-oled_&]:bg-neutral-900 text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white border border-slate-200 dark:border-transparent'
            }`}
          >
            <Edit3 className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={handleToggleTts}
            title={isSpeaking ? 'Stop Reading Aloud' : 'Read Aloud (Offline TTS)'}
            className={`p-2 rounded-xl transition-colors cursor-pointer ${
              isSpeaking ? 'bg-emerald-600 text-white' : 'bg-slate-100 dark:bg-slate-800 [.omarvio-oled_&]:bg-neutral-900 text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white border border-slate-200 dark:border-transparent'
            }`}
          >
            {isSpeaking ? <Square className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => setTheme((prev) => (prev === 'dark' ? 'sepia' : prev === 'sepia' ? 'light' : 'dark'))}
            title="Toggle Reader Theme"
            className="p-2 text-slate-700 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white rounded-xl bg-slate-100 dark:bg-slate-800 [.omarvio-oled_&]:bg-neutral-900 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-transparent transition-colors cursor-pointer"
          >
            <BookOpen className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={handleExportPdf}
            title="Export Clean Offline PDF"
            className="px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
          >
            <ModernDownloadIcon className="w-3.5 h-3.5" />
            <span>PDF</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {signMode && (
        <div className="bg-slate-100 dark:bg-slate-900/95 [.omarvio-oled_&]:bg-black border-b border-slate-200 dark:border-slate-800 px-4 py-1.5 flex items-center justify-center gap-3 text-xs">
          <span className="text-slate-700 dark:text-slate-300 font-medium">Ink Color:</span>
          {(['#2563eb', '#eab308', '#ef4444'] as const).map((col) => (
            <button
              key={col}
              type="button"
              onClick={() => setDrawColor(col)}
              className={`w-5 h-5 rounded-full border-2 cursor-pointer ${drawColor === col ? 'border-slate-900 dark:border-white scale-110' : 'border-transparent'}`}
              style={{ backgroundColor: col }}
            />
          ))}
          <button
            type="button"
            onClick={clearSignatureOverlay}
            className="px-2 py-0.5 rounded bg-white dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 flex items-center gap-1 cursor-pointer"
          >
            <Eraser className="w-3 h-3" /> Clear Ink
          </button>
        </div>
      )}

      {/* Reader Page Viewport */}
      <div
        className={`flex-1 overflow-y-auto p-4 sm:p-8 flex justify-center transition-colors duration-200 ${
          theme === 'dark'
            ? 'bg-slate-950 [.omarvio-oled_&]:bg-black text-slate-200'
            : theme === 'sepia'
            ? 'bg-[#fbf0d9] text-[#433422]'
            : 'bg-slate-100 text-slate-900'
        }`}
      >
        <div
          style={{
            transform: `scale(${zoomLevel / 100}) rotate(${rotateDeg}deg)`,
            transformOrigin: 'top center',
          }}
          className={`relative w-full max-w-2xl p-6 sm:p-10 rounded-2xl shadow-2xl transition-all border ${
            theme === 'dark'
              ? 'bg-slate-900/90 [.omarvio-oled_&]:bg-neutral-950 border-slate-800 [.omarvio-oled_&]:border-neutral-800'
              : theme === 'sepia'
              ? 'bg-[#f4ecd8] border-[#e2d5ba]'
              : 'bg-white border-slate-200'
          }`}
        >
          {/* Document Header */}
          <div className="border-b pb-4 mb-6 text-center border-inherit">
            <span className="text-[10px] font-bold uppercase tracking-widest text-cyan-500">
              Omarvio Universal Document Hub
            </span>
            <h1 className="text-xl sm:text-2xl font-black mt-1 mb-2 tracking-tight">
              {documentItem.title.replace(/\.[^/.]+$/, '').replace(/_/g, ' ')}
            </h1>
            <p className="text-xs opacity-75">Verified Clean Document · Rendered Locally Offline</p>
            {documentItem.sourceUrl && (
              <p className="text-[10px] font-mono text-cyan-400 truncate mt-1">{documentItem.sourceUrl}</p>
            )}
          </div>

          {isDocLoading ? (
            <div className="py-16 flex flex-col items-center justify-center gap-3 text-center">
              <div className="w-9 h-9 rounded-full border-2 border-cyan-500 border-t-transparent animate-spin" />
              <p className="text-xs font-semibold opacity-80">
                Loading document safely inside OMARVIO Viewer...
              </p>
            </div>
          ) : docLoadError && !pdfObjectUrl ? (
            <div className="p-4 rounded-xl bg-amber-500/15 border border-amber-500/35 text-xs space-y-2 mb-4">
              <p className="font-bold text-amber-500">{docLoadError}</p>
              {documentItem.url && (
                <a
                  href={documentItem.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-600 text-white font-semibold"
                >
                  Open Direct File
                </a>
              )}
            </div>
          ) : pdfObjectUrl && !isEditing ? (
            <div className="w-full">
              <iframe
                src={pdfObjectUrl}
                title={documentItem.title}
                className="w-full h-[74vh] rounded-xl bg-white border border-slate-300 dark:border-slate-700"
              />
            </div>
          ) : isEditing ? (
            <textarea
              value={activeBody}
              onChange={(e) => {
                const next = e.target.value;
                setLoadedText(next);
                saveDocAnnotation(documentItem.id, { text: next });
              }}
              rows={18}
              className="w-full p-3 rounded-xl bg-black/10 dark:bg-black/20 border border-cyan-500/40 font-mono text-xs sm:text-sm focus:outline-none select-text"
            />
          ) : (
            <div className="space-y-4 text-xs sm:text-sm leading-relaxed font-serif select-text">
              {paragraphs.map((para, index) => (
                <p key={index} className="whitespace-pre-wrap">
                  {para}
                </p>
              ))}
            </div>
          )}

          {/* Freehand Signature / Highlight Canvas Overlay */}
          <canvas
            ref={sigCanvasRef}
            width={700}
            height={900}
            onPointerDown={handleCanvasDown}
            onPointerMove={handleCanvasMove}
            onPointerUp={handleCanvasUp}
            onPointerLeave={handleCanvasUp}
            className={`absolute inset-0 w-full h-full rounded-2xl ${
              signMode ? 'pointer-events-auto cursor-crosshair touch-none' : 'pointer-events-none'
            }`}
          />
        </div>
      </div>
    </div>
  );
};
