/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import {
  FileText,
  Music,
  Video,
  Image as ImageIcon,
  FolderOpen,
  ArrowLeft,
  Play,
  Pause,
} from 'lucide-react';
import { ModernDownloadIcon, ModernTrashIcon } from './icons/ModernIcons';
import { getLocalDownloads, removeLocalDownload, SavedDownloadItem } from '../engine/mediaSaver';
import { getOfflineBlob } from '../engine/offlineBlobDb';
import { subscribeDownloadObserver } from '../engine/proxy';
import { useLanguage } from '../engine/i18n';

export type DownloadedItem = SavedDownloadItem;

interface DownloadsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenDocument: (item: DownloadedItem) => void;
  onToast: (msg: string) => void;
}

export const DownloadsModal: React.FC<DownloadsModalProps> = ({
  isOpen,
  onClose,
  onOpenDocument,
  onToast,
}) => {
  const { t, tx } = useLanguage();
  const [items, setItems] = useState<DownloadedItem[]>([]);
  const [resolvedBlobUrls, setResolvedBlobUrls] = useState<Record<string, string>>({});
  const [filter, setFilter] = useState<'all' | 'audio' | 'video' | 'doc' | 'image'>('all');
  const [playingId, setPlayingId] = useState<string | null>(null);

  // Load saved items on open
  useEffect(() => {
    if (isOpen) {
      setItems(getLocalDownloads());
    } else {
      setPlayingId(null);
    }
  }, [isOpen]);

  // Resolve persistent idb:// blobs into active Object URLs when DownloadsModal is open
  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    const createdUrls: string[] = [];

    (async () => {
      const nextMap: Record<string, string> = {};
      for (const item of items) {
        if (item.url && item.url.startsWith('idb://')) {
          const blob = await getOfflineBlob(item.url);
          if (cancelled) break;
          if (blob) {
            const objUrl = URL.createObjectURL(blob);
            createdUrls.push(objUrl);
            nextMap[item.id] = objUrl;
          }
        }
      }
      if (!cancelled) {
        setResolvedBlobUrls(nextMap);
      } else {
        createdUrls.forEach((u) => URL.revokeObjectURL(u));
      }
    })();

    return () => {
      cancelled = true;
      createdUrls.forEach((u) => {
        try {
          URL.revokeObjectURL(u);
        } catch {}
      });
      setResolvedBlobUrls({});
    };
  }, [isOpen, items]);

  // Hook directly into browser's native download observer
  useEffect(() => {
    const unsubscribe = subscribeDownloadObserver((capturedItem) => {
      setItems((prev) => [capturedItem, ...prev.filter((i) => i.id !== capturedItem.id)]);
      if (isOpen) {
        onToast(
          tx(
            `Saved to OMARVIO download history: ${capturedItem.title}`,
            `ওমারভিও ডাউনলোড হিস্ট্রিতে সংরক্ষিত হয়েছে: ${capturedItem.title}`
          )
        );
      }
    });
    return unsubscribe;
  }, [isOpen, onToast, tx]);

  if (!isOpen) return null;

  const filtered = items.filter((item) => {
    if (filter === 'all') return true;
    if (filter === 'video') return item.type === 'video';
    if (filter === 'audio') return item.type === 'audio';
    if (filter === 'image') return item.type === 'image';
    if (filter === 'doc') return item.type === 'pdf' || item.type === 'doc';
    return true;
  });

  const handleDelete = (id: string) => {
    const updated = removeLocalDownload(id);
    setItems(updated);
    if (playingId === id) setPlayingId(null);
    onToast(tx('File removed from offline storage', 'ফাইলটি অফলাইন স্টোরেজ থেকে মুছে ফেলা হয়েছে'));
  };

  const handlePlayToggle = (item: DownloadedItem) => {
    if (playingId === item.id) {
      setPlayingId(null);
    } else {
      setPlayingId(item.id);
      onToast(tx(`Playing: ${item.title}`, `প্লে হচ্ছে: ${item.title}`));
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-50 dark:bg-slate-950/95 [.omarvio-oled_&]:bg-black backdrop-blur-md flex flex-col p-4 animate-fadeIn select-none text-slate-900 dark:text-slate-100">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800 gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-950 border border-blue-200 dark:border-blue-500/40 flex items-center justify-center text-cyan-600 dark:text-cyan-400 shrink-0">
            <ModernDownloadIcon className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5 flex-wrap">
              <span>{tx('Downloads & Offline Hub', 'ডাউনলোড ও অফলাইন হাব')}</span>
              <span className="text-[10px] text-cyan-700 dark:text-cyan-400 font-medium px-1.5 py-0.5 rounded bg-cyan-50 dark:bg-cyan-950 border border-cyan-200 dark:border-cyan-500/30">
                {items.length} {tx('Files', 'ফাইল')}
              </span>
              <span className="hidden sm:inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/80 border border-emerald-200 dark:border-emerald-500/40 text-[9px] font-bold text-emerald-700 dark:text-emerald-300">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400" />
                {tx('Native observer active', 'নেটিভ অবজারভার সক্রিয়')}
              </span>
            </h3>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
              {tx(
                'Single unified folder: Downloads/OMARVIO (PDF, docs, songs, video, images & APKs)',
                'একই ফোল্ডার: Downloads/OMARVIO (PDF, ডক, গান, ভিডিও, ছবি ও APK)'
              )}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="min-h-[40px] flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-cyan-700 dark:text-cyan-300 hover:text-slate-900 dark:hover:text-white text-xs font-bold transition-all border border-slate-300 dark:border-slate-700 shadow-sm active:scale-95 cursor-pointer shrink-0"
        >
          <ArrowLeft className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
          <span>{t('back')}</span>
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-1.5 py-3 border-b border-slate-200 dark:border-slate-800/60 overflow-x-auto no-scrollbar">
        {(['all', 'audio', 'video', 'doc', 'image'] as const).map((type) => (
          <button
            key={type}
            type="button"
            onClick={() => setFilter(type)}
            className={`min-h-[36px] px-3 py-1 rounded-xl text-xs font-semibold tracking-wide transition-all cursor-pointer shrink-0 ${
              filter === type
                ? 'bg-cyan-600 dark:bg-cyan-500 text-white dark:text-slate-950 font-bold shadow-sm'
                : 'bg-white dark:bg-slate-900 [.omarvio-oled_&]:bg-neutral-950 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {type === 'all' && tx('All', 'সব')}
            {type === 'audio' && tx('Audio / Songs', 'গান / অডিও')}
            {type === 'video' && tx('Videos', 'ভিডিও')}
            {type === 'doc' && tx('PDF & Docs', 'PDF ও ডক')}
            {type === 'image' && tx('Images', 'ছবি')}
          </button>
        ))}
      </div>

      {/* Files List */}
      <div className="flex-1 overflow-y-auto py-3 space-y-2">
        {filtered.length === 0 ? (
          <div className="text-center py-12 text-slate-500 text-xs">
            {tx('No downloaded files in this category.', 'এই ক্যাটাগরিতে কোনো ডাউনলোড করা ফাইল নেই।')}
          </div>
        ) : (
          filtered.map((file) => {
            const isPlaying = playingId === file.id;
            const isApk = file.title.toLowerCase().endsWith('.apk');
            const resolvedUrl = resolvedBlobUrls[file.id] || file.url;
            return (
              <div
                key={file.id}
                className="flex flex-col p-3 rounded-2xl bg-white dark:bg-slate-900/80 [.omarvio-oled_&]:bg-neutral-950 border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 transition-colors gap-2 shadow-sm dark:shadow-none"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-3 min-w-0 pr-2">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${isApk ? 'bg-emerald-50 dark:bg-emerald-950/80 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-500/30' : 'bg-slate-100 dark:bg-slate-800 text-cyan-600 dark:text-cyan-400'}`}>
                      {file.type === 'video' && <Video className="w-5 h-5" />}
                      {file.type === 'audio' && <Music className="w-5 h-5" />}
                      {file.type === 'image' && <ImageIcon className="w-5 h-5" />}
                      {(file.type === 'pdf' || file.type === 'doc') && (
                        isApk ? <ModernDownloadIcon className="w-5 h-5" /> : <FileText className="w-5 h-5" />
                      )}
                    </div>

                    <div className="truncate">
                      <div className="flex items-center gap-1.5">
                        <p className="text-xs font-bold text-slate-900 dark:text-slate-200 truncate">{file.title}</p>
                        {isApk && (
                          <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/40 shrink-0">
                            APK
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400">
                        {file.size} · {file.date}
                      </p>
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    {isApk ? (
                      <a
                        href={resolvedUrl}
                        download={file.title}
                        onClick={() =>
                          onToast(tx(`Opening installer: ${file.title}`, `ইনস্টলার খোলা হচ্ছে: ${file.title}`))
                        }
                        className="min-h-[36px] flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors cursor-pointer"
                      >
                        <ModernDownloadIcon className="w-3.5 h-3.5" /> {tx('Install APK', 'APK ইনস্টল')}
                      </a>
                    ) : file.type === 'pdf' || file.type === 'doc' ? (
                      <button
                        type="button"
                        onClick={() => {
                          onOpenDocument({ ...file, url: resolvedUrl });
                          onClose();
                        }}
                        className="min-h-[36px] flex items-center gap-1 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition-colors cursor-pointer"
                      >
                        <FolderOpen className="w-3.5 h-3.5" /> {tx('Read', 'পড়ুন')}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handlePlayToggle(file)}
                        className={`min-h-[36px] flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                          isPlaying
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200'
                        }`}
                      >
                        {isPlaying ? (
                          <>
                            <Pause className="w-3.5 h-3.5" /> {file.type === 'image' ? tx('Hide', 'লুকান') : tx('Pause', 'থামুন')}
                          </>
                        ) : (
                          <>
                            {file.type === 'image' ? <ImageIcon className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}{' '}
                            {file.type === 'image' ? tx('View', 'দেখুন') : tx('Play', 'চালান')}
                          </>
                        )}
                      </button>
                    )}

                    <a
                      href={resolvedUrl}
                      download={file.title}
                      className="min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-cyan-600 dark:hover:text-cyan-400 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      title={tx('Save to device storage', 'ডিভাইস স্টোরেজে সেভ করুন')}
                    >
                      <ModernDownloadIcon className="w-3.5 h-3.5" />
                    </a>

                    <button
                      type="button"
                      onClick={() => handleDelete(file.id)}
                      className="min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                      title={t('delete')}
                    >
                      <ModernTrashIcon className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Inline Player / Image preview if active */}
                {isPlaying && (
                  <div className="w-full pt-2 border-t border-slate-200 dark:border-slate-800/80">
                    {file.type === 'video' ? (
                      <video
                        src={resolvedUrl}
                        controls
                        autoPlay
                        className="w-full rounded-xl max-h-48 bg-black object-contain"
                      />
                    ) : file.type === 'image' ? (
                      <img
                        src={resolvedUrl}
                        alt={file.title}
                        className="w-full rounded-xl max-h-64 object-contain bg-slate-100 dark:bg-slate-950"
                      />
                    ) : (
                      <audio src={resolvedUrl} controls autoPlay className="w-full h-8" />
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Sticky Bottom Back Button */}
      <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[44px] flex items-center justify-center gap-2 p-2.5 rounded-xl bg-white dark:bg-slate-900 [.omarvio-oled_&]:bg-neutral-950 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white border border-slate-300 dark:border-slate-700/80 text-xs font-bold transition-all shadow-sm active:scale-98 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
          <span>{t('backToBrowser')}</span>
        </button>
      </div>
    </div>
  );
};
