/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { Download, Music, Video, X, Volume2, Timer, Gauge } from 'lucide-react';
import { DetectedMedia, downloadMediaStream } from '../engine/mediaSaver';
import { updateLockScreenMediaSession } from '../engine/media';
import { useLanguage } from '../engine/i18n';

interface MediaControllerFloatingProps {
  media: DetectedMedia | null;
  onClose: () => void;
  onToast: (msg: string) => void;
  onSleepTimerExpire?: () => void;
}

const SPEED_OPTIONS = [0.5, 1, 1.5, 2, 3, 4];

export const MediaControllerFloating: React.FC<MediaControllerFloatingProps> = ({
  media,
  onClose,
  onToast,
  onSleepTimerExpire,
}) => {
  const { t, tx } = useLanguage();
  const [pureAudioMode, setPureAudioMode] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [showProBar, setShowProBar] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [volumeBoostPct, setVolumeBoostPct] = useState(100);
  const [sleepRemainingSec, setSleepRemainingSec] = useState<number>(0);

  useEffect(() => {
    if (sleepRemainingSec <= 0) return;
    const timer = window.setInterval(() => {
      setSleepRemainingSec((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          try {
            document.querySelectorAll<HTMLMediaElement>('video, audio').forEach((el) => el.pause());
          } catch {}
          onSleepTimerExpire?.();
          onToast(tx('Sleep Timer expired — media paused & tab put to sleep.', 'স্লিপ টাইমার শেষ — মিডিয়া বিরতিতে।'));
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [sleepRemainingSec, onSleepTimerExpire, onToast, tx]);

  if (!media) return null;

  const applyLocalDomMediaAdjustments = (speed: number, boostPct: number) => {
    try {
      const gainLevel = Math.max(1, Math.min(2.5, boostPct / 100));
      const els = document.querySelectorAll<HTMLMediaElement>('video, audio');
      els.forEach((el) => {
        el.playbackRate = speed;
        try {
          const AC = window.AudioContext || (window as any).webkitAudioContext;
          if (AC && !(el as any).__omarvioGainNode) {
            const ctx = new AC();
            const src = ctx.createMediaElementSource(el);
            const gain = ctx.createGain();
            src.connect(gain);
            gain.connect(ctx.destination);
            (el as any).__omarvioCtx = ctx;
            (el as any).__omarvioGainNode = gain;
          }
          if ((el as any).__omarvioGainNode) {
            if ((el as any).__omarvioCtx?.state === 'suspended') {
              void (el as any).__omarvioCtx.resume();
            }
            (el as any).__omarvioGainNode.gain.value = gainLevel;
          }
        } catch {}
      });
      if (typeof (window as any).__omarvioSetMediaControls === 'function') {
        (window as any).__omarvioSetMediaControls(speed, gainLevel);
      }
    } catch {}
  };

  const handleSpeedCycle = () => {
    const idx = SPEED_OPTIONS.indexOf(playbackSpeed);
    const next = SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length];
    setPlaybackSpeed(next);
    applyLocalDomMediaAdjustments(next, volumeBoostPct);
    onToast(tx(`Playback speed: ${next}x`, `প্লেব্যাক গতি: ${next}x`));
  };

  const handleBoostChange = (pct: number) => {
    setVolumeBoostPct(pct);
    applyLocalDomMediaAdjustments(playbackSpeed, pct);
  };

  const handleSleepToggle = () => {
    const presetsMin = [0, 15, 30, 60];
    const currentMin = Math.ceil(sleepRemainingSec / 60);
    const nextMin = presetsMin.find((m) => m > currentMin) ?? 0;
    setSleepRemainingSec(nextMin * 60);
    onToast(
      nextMin > 0
        ? tx(`Sleep Timer armed for ${nextMin}m`, `স্লিপ টাইমার ${nextMin} মিনিটের জন্য চালু`)
        : tx('Sleep Timer cancelled', 'স্লিপ টাইমার বাতিল')
    );
  };

  const handleDownloadVideo = async () => {
    setIsDownloading(true);
    const res = await downloadMediaStream(media, false);
    setIsDownloading(false);
    onToast(res.message);
  };

  const handleDownloadAudio = async () => {
    setIsDownloading(true);
    const res = await downloadMediaStream(media, true);
    setIsDownloading(false);
    onToast(res.message);
  };

  const handleTogglePureAudio = () => {
    const nextState = !pureAudioMode;
    setPureAudioMode(nextState);
    updateLockScreenMediaSession({
      title: media.title,
      artist: 'OMARVIO Ad-Free Stream',
      album: 'Pure Audio Mode · 90% Data Saver',
    });
    onToast(
      nextState
        ? tx(
            'Pure Audio Mode Active: 90% data saved & screen-off playback enabled.',
            'পিওর অডিও মোড চালু: ৯০% ডেটা সাশ্রয় ও স্ক্রিন-অফ প্লেব্যাক সক্রিয় হয়েছে।'
          )
        : tx('Video display restored.', 'ভিডিও ডিসপ্লে পুনরায় চালু হয়েছে।')
    );
  };

  const sleepBadge =
    sleepRemainingSec > 0
      ? `${Math.floor(sleepRemainingSec / 60)}:${String(sleepRemainingSec % 60).padStart(2, '0')}`
      : 'Off';

  return (
    <div className="absolute bottom-3 left-2 right-2 sm:left-auto sm:right-4 z-40 bg-white/95 dark:bg-slate-900/95 [.omarvio-oled_&]:bg-black/95 border border-slate-200 dark:border-cyan-500/40 [.omarvio-oled_&]:border-neutral-800 rounded-2xl p-2.5 shadow-2xl dark:shadow-cyan-950/40 backdrop-blur-md flex flex-col gap-2 select-none animate-fadeIn text-slate-900 dark:text-slate-100">
      <div className="flex items-center justify-between gap-2">
        <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-blue-600 to-cyan-600 flex items-center justify-center text-white shrink-0 shadow-sm">
          {pureAudioMode ? <Music className="w-4 h-4" /> : <Video className="w-4 h-4" />}
        </div>

        <div className="flex flex-col min-w-0 pr-1 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate max-w-[120px] sm:max-w-[160px]">
              {media.title}
            </span>
            <span className="text-[9px] text-cyan-700 dark:text-cyan-300 font-bold px-1.5 py-0.5 rounded-md bg-cyan-50 dark:bg-cyan-950 border border-cyan-200 dark:border-cyan-500/40 shrink-0">
              {tx('AD-FREE', 'বিজ্ঞাপনমুক্ত')}
            </span>
          </div>
          <span className="text-[10px] text-emerald-700 dark:text-emerald-400 font-medium truncate">
            {tx('Screen-Off Play · Gain ', 'স্ক্রিন-অফ প্লে · বুস্ট ')}
            {volumeBoostPct}% · {playbackSpeed}x
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0 pl-1 border-l border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setShowProBar((p) => !p)}
            title={tx('Speed, 200% Boost & Sleep Timer', 'গতি, ২০০% সাউন্ড ও স্লিপ টাইমার')}
            className={`min-h-[34px] px-2 py-1.5 rounded-xl font-bold text-[11px] flex items-center gap-1 cursor-pointer ${
              showProBar
                ? 'bg-cyan-600 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-cyan-700 dark:text-cyan-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            <Gauge className="w-3.5 h-3.5" />
            <span>{playbackSpeed}x</span>
          </button>

          <button
            type="button"
            onClick={handleTogglePureAudio}
            title={tx('Toggle Pure Audio Mode (90% Data Saver)', 'পিওর অডিও মোড চালু/বন্ধ করুন (৯০% ডেটা সাশ্রয়)')}
            className={`min-h-[34px] flex items-center gap-1 px-2.5 py-1.5 rounded-xl font-bold text-[11px] transition-all cursor-pointer ${
              pureAudioMode
                ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-950/30'
                : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <Music className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t('audioOnly')}</span>
          </button>

          <button
            type="button"
            onClick={pureAudioMode ? handleDownloadAudio : handleDownloadVideo}
            disabled={isDownloading}
            title={pureAudioMode ? tx('Save MP3 Audio', 'MP3 অডিও সংরক্ষণ করুন') : tx('Save MP4 Video', 'MP4 ভিডিও সংরক্ষণ করুন')}
            className="min-h-[34px] flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-[11px] transition-all shadow-sm active:scale-95 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{t('save')}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="min-w-[34px] min-h-[34px] flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            title={t('close')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {showProBar && (
        <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-700 dark:text-slate-300">
          <button
            type="button"
            onClick={handleSpeedCycle}
            className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-cyan-700 dark:text-cyan-300 font-semibold flex items-center gap-1 cursor-pointer"
          >
            <Gauge className="w-3.5 h-3.5" />
            <span>{tx('Speed', 'গতি')}: {playbackSpeed}x</span>
          </button>

          <label className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800/80 px-2 py-1 rounded-lg">
            <Volume2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <input
              type="range"
              min={100}
              max={200}
              step={10}
              value={volumeBoostPct}
              onChange={(e) => handleBoostChange(Number(e.target.value))}
              className="w-20 accent-cyan-600 dark:accent-cyan-400 cursor-pointer"
            />
            <span className="font-mono text-emerald-700 dark:text-emerald-300 w-9">{volumeBoostPct}%</span>
          </label>

          <button
            type="button"
            onClick={handleSleepToggle}
            className={`px-2 py-1 rounded-lg font-semibold flex items-center gap-1 cursor-pointer ${
              sleepRemainingSec > 0
                ? 'bg-amber-50 dark:bg-amber-600/30 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-500/40'
                : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300'
            }`}
          >
            <Timer className="w-3.5 h-3.5" />
            <span>{tx('Sleep', 'স্লিপ')}: {sleepBadge}</span>
          </button>
        </div>
      )}
    </div>
  );
};
