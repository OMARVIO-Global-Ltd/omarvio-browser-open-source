/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect, useCallback } from 'react';
import jsQR from 'jsqr';
import { Camera, QrCode, Search, Image as ImageIcon, X, ShieldCheck, ArrowLeft, ExternalLink } from 'lucide-react';
import { auditUrlSecurity } from '../engine/security';
import { getSanitizedSearchUrl } from '../engine/adblocker';
import { getEnergySaverEnabled } from '../engine/energySaver';
import { useLanguage } from '../engine/i18n';

interface CameraLensModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigate: (url: string) => void;
  onFlagSecurityThreat: (result: any) => void;
}

export const CameraLensModal: React.FC<CameraLensModalProps> = ({
  isOpen,
  onClose,
  onNavigate,
  onFlagSecurityThreat,
}) => {
  const { t, tx } = useLanguage();
  const [activeMode, setActiveMode] = useState<'qr' | 'visual'>('qr');
  const [cameraActive, setCameraActive] = useState(false);
  const [scannedResult, setScannedResult] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [visualQuery, setVisualQuery] = useState('');
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDetectedValue = useCallback(
    (rawValue: string) => {
      const value = (rawValue || '').trim();
      if (!value) return;
      setScannedResult(value);
      const isUrlLike = /^https?:\/\//i.test(value) || (value.includes('.') && !value.includes(' '));
      const targetUrl = isUrlLike
        ? value.startsWith('http')
          ? value
          : `https://${value}`
        : getSanitizedSearchUrl(value);

      const audit = auditUrlSecurity(targetUrl);
      if (!audit.isSafe) {
        onClose();
        onFlagSecurityThreat(audit);
      } else {
        setTimeout(() => {
          onClose();
          onNavigate(targetUrl);
        }, 420);
      }
    },
    [onClose, onFlagSecurityThreat, onNavigate]
  );

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      try {
        videoRef.current.srcObject = null;
      } catch {}
    }
    setCameraActive(false);
  }, []);

  const startCamera = useCallback(async () => {
    setErrorMessage(null);
    try {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        let stream: MediaStream | null = null;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
            audio: false,
          });
        } catch {
          stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        }
        streamRef.current = stream;
        setCameraActive(true);
        window.requestAnimationFrame(() => {
          if (videoRef.current && stream) {
            videoRef.current.srcObject = stream;
            videoRef.current.play().catch(() => {});
          }
        });
      } else {
        setErrorMessage(
          tx(
            'Camera unavailable here. Upload an image or type a search below.',
            'এখানে ক্যামেরা পাওয়া যাচ্ছে না। ছবি আপলোড করুন অথবা নিচে লিখে খুঁজুন।'
          )
        );
      }
    } catch {
      setErrorMessage(
        tx(
          'Camera permission denied or unavailable. Upload an image or use instant scanner below.',
          'ক্যামেরা অনুমতি পাওয়া যায়নি বা চালু করা যায়নি। ছবি আপলোড করুন অথবা নিচের স্ক্যানার ব্যবহার করুন।'
        )
      );
      setCameraActive(false);
    }
  }, [tx]);

  useEffect(() => {
    if (isOpen) {
      startCamera();
    } else {
      stopCamera();
      setScannedResult(null);
      setErrorMessage(null);
      setVisualQuery('');
    }
    return () => stopCamera();
  }, [isOpen, startCamera, stopCamera]);

  // Attach stream to video element once mounted
  useEffect(() => {
    if (cameraActive && streamRef.current && videoRef.current && videoRef.current.srcObject !== streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.play().catch(() => {});
    }
  }, [cameraActive]);

  // Universal live frame QR/Barcode scan loop (BarcodeDetector + jsQR fallback for all WebViews/Desktop/iOS/Firefox)
  useEffect(() => {
    if (!isOpen || !cameraActive || activeMode !== 'qr') return;
    const Detector = (window as any).BarcodeDetector;
    let detector: any = null;
    if (Detector) {
      try {
        detector = new Detector({
          formats: ['qr_code', 'ean_13', 'ean_8', 'code_128', 'upc_a'],
        });
      } catch {
        detector = null;
      }
    }

    let cancelled = false;
    const scanIntervalMs = getEnergySaverEnabled() ? 800 : 280;
    const timer = window.setInterval(async () => {
      if (cancelled || !videoRef.current || videoRef.current.readyState < 2) return;
      const vid = videoRef.current;
      if (detector) {
        try {
          const codes = await detector.detect(vid);
          if (!cancelled && Array.isArray(codes) && codes.length > 0 && codes[0]?.rawValue) {
            handleDetectedValue(codes[0].rawValue);
            return;
          }
        } catch {}
      }
      // Universal jsQR fallback (works everywhere: Windows, Linux, Android WebView, Firefox, Safari)
      try {
        const vw = vid.videoWidth || 0;
        const vh = vid.videoHeight || 0;
        if (vw > 0 && vh > 0) {
          const scale = Math.min(1, 640 / Math.max(vw, vh));
          const cw = Math.max(64, Math.round(vw * scale));
          const ch = Math.max(64, Math.round(vh * scale));
          if (!scanCanvasRef.current) {
            scanCanvasRef.current = document.createElement('canvas');
          }
          const canvas = scanCanvasRef.current;
          if (canvas.width !== cw || canvas.height !== ch) {
            canvas.width = cw;
            canvas.height = ch;
          }
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          if (ctx) {
            ctx.drawImage(vid, 0, 0, cw, ch);
            const imageData = ctx.getImageData(0, 0, cw, ch);
            const code = jsQR(imageData.data, cw, ch, { inversionAttempts: 'attemptBoth' });
            if (!cancelled && code?.data) {
              handleDetectedValue(code.data);
            }
          }
        }
      } catch {}
    }, scanIntervalMs);

    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [isOpen, cameraActive, activeMode, handleDetectedValue]);

  const handleUploadImageScan = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const Detector = (window as any).BarcodeDetector;
    if (Detector) {
      try {
        const bitmap = await createImageBitmap(file);
        const detector = new Detector();
        const codes = await detector.detect(bitmap);
        if (codes?.[0]?.rawValue) {
          handleDetectedValue(codes[0].rawValue);
          return;
        }
      } catch {}
    }
    // Universal jsQR fallback for gallery/uploaded photos
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('read_failed'));
        reader.readAsDataURL(file);
      });
      const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const el = new Image();
        el.onload = () => resolve(el);
        el.onerror = () => reject(new Error('img_failed'));
        el.src = dataUrl;
      });
      const maxSide = 960;
      const scale = Math.min(1, maxSide / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
      const w = Math.max(32, Math.round((img.naturalWidth || 1) * scale));
      const h = Math.max(32, Math.round((img.naturalHeight || 1) * scale));
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d', { willReadFrequently: true });
      if (ctx) {
        ctx.drawImage(img, 0, 0, w, h);
        const imgData = ctx.getImageData(0, 0, w, h);
        const decoded = jsQR(imgData.data, w, h, { inversionAttempts: 'attemptBoth' });
        if (decoded?.data) {
          handleDetectedValue(decoded.data);
          return;
        }
      }
    } catch {}
    const cleanName = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
    if (cleanName) {
      setVisualQuery(cleanName);
      setActiveMode('visual');
      setErrorMessage(
        tx(
          'No QR code found in image — visual search prepared from filename',
          'ছবিতে কোনো QR কোড পাওয়া যায়নি—নামের ভিত্তিতে ভিজ্যুয়াল সার্চ প্রস্তুত'
        )
      );
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-50 dark:bg-black/95 [.omarvio-oled_&]:bg-black backdrop-blur-md flex flex-col p-4 animate-fadeIn select-none text-slate-900 dark:text-slate-100">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800 gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-cyan-50 dark:bg-cyan-950 border border-cyan-200 dark:border-cyan-500/40 flex items-center justify-center text-cyan-600 dark:text-cyan-400 shrink-0">
            <Camera className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5 flex-wrap">
              <span>{tx('Omarvio Privacy Lens', 'ওমারভিও প্রাইভেসি লেন্স')}</span>
              <span className="text-[10px] text-emerald-700 dark:text-emerald-400 font-medium px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950 border border-emerald-200 dark:border-emerald-500/30">
                {tx('100% On-Device', '১০০% অন-ডিভাইস')}
              </span>
            </h3>
            <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
              {tx(
                'Zero cloud photo storage · On-device QR/Barcode & Visual lookup',
                'ক্লাউডে কোনো ছবি সেভ হয় না · ডিভাইসেই QR/বারকোড ও ভিজ্যুয়াল সার্চ'
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-cyan-700 dark:text-cyan-300 hover:text-slate-900 dark:hover:text-white text-xs font-bold transition-all border border-slate-300 dark:border-slate-700 shadow-sm active:scale-95 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />
            <span>{t('back')}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white rounded-xl hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Mode Switcher */}
      <div className="flex items-center justify-center gap-2 py-3 flex-wrap">
        <button
          type="button"
          onClick={() => setActiveMode('qr')}
          className={`min-h-[40px] flex items-center gap-1.5 px-4 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeMode === 'qr'
              ? 'bg-cyan-600 text-white shadow-md dark:shadow-cyan-950'
              : 'bg-white dark:bg-slate-900 [.omarvio-oled_&]:bg-neutral-950 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <QrCode className="w-3.5 h-3.5" />
          <span>{tx('QR & Barcode Scanner', 'QR ও বারকোড স্ক্যানার')}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveMode('visual')}
          className={`min-h-[40px] flex items-center gap-1.5 px-4 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeMode === 'visual'
              ? 'bg-cyan-600 text-white shadow-md dark:shadow-cyan-950'
              : 'bg-white dark:bg-slate-900 [.omarvio-oled_&]:bg-neutral-950 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          <Search className="w-3.5 h-3.5" />
          <span>{tx('Private Visual Search', 'প্রাইভেট ভিজ্যুয়াল সার্চ')}</span>
        </button>

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="min-h-[40px] flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold bg-white dark:bg-slate-900 [.omarvio-oled_&]:bg-neutral-950 text-cyan-700 dark:text-cyan-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-800 transition-all cursor-pointer"
        >
          <ImageIcon className="w-3.5 h-3.5" />
          <span>{tx('Gallery QR', 'গ্যালারি QR')}</span>
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleUploadImageScan}
          className="hidden"
        />
      </div>

      {/* Main Scanner Viewport */}
      <div className="flex-1 relative rounded-3xl overflow-hidden bg-slate-100 dark:bg-slate-950 [.omarvio-oled_&]:bg-neutral-950 border border-slate-200 dark:border-slate-800 flex flex-col items-center justify-center p-4">
        {cameraActive ? (
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="w-full h-full object-cover rounded-2xl"
          />
        ) : (
          <div className="flex flex-col items-center text-center p-6 max-w-sm">
            <div className="w-16 h-16 rounded-2xl bg-white dark:bg-slate-900 [.omarvio-oled_&]:bg-black border border-cyan-300 dark:border-cyan-500/30 flex items-center justify-center text-cyan-600 dark:text-cyan-400 mb-4 shadow-sm">
              {activeMode === 'qr' ? <QrCode className="w-8 h-8" /> : <Search className="w-8 h-8" />}
            </div>
            <p className="text-sm font-bold text-slate-900 dark:text-slate-200 mb-1">
              {activeMode === 'qr'
                ? tx('Point at any QR code, Barcode, or Web Link', 'যেকোনো QR কোড, বারকোড বা ওয়েব লিংকের দিকে ধরুন')
                : tx('Describe an object, product, or topic to search', 'কোনো বস্তু, পণ্য বা বিষয় লিখে খুঁজুন')}
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-400 mb-3 leading-relaxed">
              {errorMessage ||
                tx(
                  'Omarvio scans codes locally in device memory and runs Link Clinic pre-audit before opening.',
                  'ওমারভিও ডিভাইসের মেমোরিতেই কোড স্ক্যান করে এবং ওপেন করার আগে লিংক ক্লিনিক দিয়ে যাচাই করে।'
                )}
            </p>
          </div>
        )}

        {/* Viewfinder Target Graphic */}
        {activeMode === 'qr' && (
          <div className="absolute inset-x-8 inset-y-16 pointer-events-none flex items-center justify-center">
            <div className="w-48 h-48 sm:w-64 sm:h-64 border-2 border-cyan-500/70 dark:border-cyan-400/70 rounded-3xl relative shadow-[0_0_50px_rgba(34,211,238,0.18)]">
              <div className="absolute top-0 left-0 w-6 h-6 border-t-4 border-l-4 border-cyan-500 dark:border-cyan-400 -mt-1 -ml-1 rounded-tl-xl" />
              <div className="absolute top-0 right-0 w-6 h-6 border-t-4 border-r-4 border-cyan-500 dark:border-cyan-400 -mt-1 -mr-1 rounded-tr-xl" />
              <div className="absolute bottom-0 left-0 w-6 h-6 border-b-4 border-l-4 border-cyan-500 dark:border-cyan-400 -mb-1 -ml-1 rounded-bl-xl" />
              <div className="absolute bottom-0 right-0 w-6 h-6 border-b-4 border-r-4 border-cyan-500 dark:border-cyan-400 -mb-1 -mr-1 rounded-br-xl" />
            </div>
          </div>
        )}

        {/* Visual Search Bar Overlay */}
        {activeMode === 'visual' && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (visualQuery.trim()) handleDetectedValue(visualQuery);
            }}
            className="absolute bottom-4 left-4 right-4 max-w-md mx-auto flex items-center gap-2 bg-white/95 dark:bg-slate-900/95 [.omarvio-oled_&]:bg-black border border-cyan-300 dark:border-cyan-500/40 rounded-2xl p-2 shadow-2xl"
          >
            <input
              type="text"
              value={visualQuery}
              onChange={(e) => setVisualQuery(e.target.value)}
              placeholder={tx('Type visual or code search...', 'ভিজ্যুয়াল বা কোড সার্চ লিখুন...')}
              className="flex-1 bg-transparent text-xs sm:text-sm text-slate-900 dark:text-white placeholder-slate-400 px-2 focus:outline-none min-w-0"
            />
            <button
              type="submit"
              className="min-h-[38px] px-3.5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold cursor-pointer shrink-0"
            >
              {t('searchBtn')}
            </button>
          </form>
        )}

        {scannedResult && (
          <div className="absolute bottom-6 bg-white/95 dark:bg-slate-900/95 [.omarvio-oled_&]:bg-black border border-cyan-500 dark:border-cyan-400 px-4 py-2.5 rounded-2xl shadow-2xl flex items-center gap-2 text-cyan-800 dark:text-cyan-300 text-xs font-mono">
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>{tx('Detected:', 'শনাক্তকৃত:')} {scannedResult}</span>
          </div>
        )}
      </div>

      {/* Quick Scanner & Link Clinic Pre-Audit Actions */}
      <div className="pt-3">
        <p className="text-center text-[11px] text-slate-500 dark:text-slate-400 font-medium mb-2">
          {tx('Instant QR / Link Clinic Pre-Audit Check:', 'তাৎক্ষণিক QR / লিংক ক্লিনিক নিরাপত্তা পরীক্ষা:')}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => handleDetectedValue('https://wikipedia.org')}
            className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 [.omarvio-oled_&]:bg-neutral-950 hover:bg-slate-100 dark:hover:bg-slate-800 text-cyan-700 dark:text-cyan-300 border border-slate-300 dark:border-slate-800 hover:border-cyan-500/40 text-xs font-semibold cursor-pointer"
          >
            {tx('Open Safe Site (Wikipedia)', 'নিরাপদ সাইট খুলুন (Wikipedia)')}
          </button>
          <button
            type="button"
            onClick={() => handleDetectedValue('http://bkash-verify-login-bonus.xyz')}
            className="min-h-[38px] px-3 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-100 dark:hover:bg-rose-900/80 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-500/40 text-xs font-semibold cursor-pointer"
          >
            {tx('Test Phishing Trap (Link Clinic)', 'ফিশিং ট্র্যাপ পরীক্ষা করুন (Link Clinic)')}
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onNavigate('https://lens.google.com/');
            }}
            className="min-h-[38px] px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 [.omarvio-oled_&]:bg-neutral-950 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-800 text-xs font-semibold cursor-pointer flex items-center gap-1"
          >
            <ExternalLink className="w-3.5 h-3.5 text-cyan-500" />
            <span>{tx('Google Lens', 'গুগল লেন্স')}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
