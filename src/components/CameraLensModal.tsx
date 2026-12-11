/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef, useEffect, useCallback } from 'react';
import jsQR from 'jsqr';
import { Camera, QrCode, Search, Image as ImageIcon, X, ShieldCheck, ArrowLeft, FileText, Copy, Check } from 'lucide-react';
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
  const [activeMode, setActiveMode] = useState<'qr' | 'ocr' | 'visual'>('qr');
  const [cameraActive, setCameraActive] = useState(false);
  const [scannedResult, setScannedResult] = useState<string | null>(null);
  const [ocrText, setOcrText] = useState('');
  const [ocrStatus, setOcrStatus] = useState<string | null>(null);
  const [isOcrRunning, setIsOcrRunning] = useState(false);
  const [ocrCopied, setOcrCopied] = useState(false);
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
        }, 380);
      }
    },
    [onClose, onFlagSecurityThreat, onNavigate]
  );

  const runOnDeviceOcr = useCallback(
    async (sourceCanvas: HTMLCanvasElement) => {
      setIsOcrRunning(true);
      setOcrStatus(tx('Reading text locally on device...', 'ডিভাইসেই ছবির লেখা পড়া হচ্ছে...'));
      setErrorMessage(null);
      try {
        const TextDet = (window as any).TextDetector;
        if (TextDet) {
          try {
            const det = new TextDet();
            const blocks = await det.detect(sourceCanvas);
            const joined = Array.isArray(blocks)
              ? blocks
                  .map((b: any) => String(b?.rawValue || '').trim())
                  .filter(Boolean)
                  .join('\n')
              : '';
            if (joined) {
              setOcrText(joined);
              setOcrStatus(null);
              setIsOcrRunning(false);
              return;
            }
          } catch {}
        }

        const { createWorker } = await import('tesseract.js');
        const worker = await createWorker('eng', 1, {
          logger: (m: any) => {
            if (m?.status === 'recognizing text' && typeof m.progress === 'number') {
              const pct = Math.round(m.progress * 100);
              setOcrStatus(tx(`Recognizing text (${pct}%)...`, `লেখা শনাক্ত হচ্ছে (${pct}%)...`));
            }
          },
        });
        try {
          const {
            data: { text },
          } = await worker.recognize(sourceCanvas);
          const clean = (text || '').trim();
          if (clean) {
            setOcrText(clean);
            setOcrStatus(null);
          } else {
            setOcrStatus(tx('No readable text detected in this frame.', 'এই ছবিতে পঠনযোগ্য কোনো লেখা পাওয়া যায়নি।'));
          }
        } finally {
          await worker.terminate();
        }
      } catch {
        setOcrStatus(tx('OCR could not process this image.', 'ছবিটি OCR প্রসেস করতে পারেনি।'));
      } finally {
        setIsOcrRunning(false);
      }
    },
    [tx]
  );

  const captureCameraForOcr = useCallback(async () => {
    const vid = videoRef.current;
    if (!vid || vid.readyState < 2 || !vid.videoWidth || !vid.videoHeight) {
      setErrorMessage(tx('Camera frame not ready yet. Try uploading a photo.', 'ক্যামেরা প্রস্তুত নয়। ছবি আপলোড করে চেষ্টা করুন।'));
      return;
    }
    const maxSide = 1280;
    const scale = Math.min(1, maxSide / Math.max(vid.videoWidth, vid.videoHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(64, Math.round(vid.videoWidth * scale));
    canvas.height = Math.max(64, Math.round(vid.videoHeight * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(vid, 0, 0, canvas.width, canvas.height);
    await runOnDeviceOcr(canvas);
  }, [runOnDeviceOcr, tx]);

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
      setOcrText('');
      setOcrStatus(null);
      setIsOcrRunning(false);
      setErrorMessage(null);
      setVisualQuery('');
    }
    return () => stopCamera();
  }, [isOpen, startCamera, stopCamera]);

  useEffect(() => {
    if (cameraActive && streamRef.current && videoRef.current && videoRef.current.srcObject !== streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.play().catch(() => {});
    }
  }, [cameraActive]);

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
      const maxSide = 1280;
      const scale = Math.min(1, maxSide / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
      const w = Math.max(32, Math.round((img.naturalWidth || 1) * scale));
      const h = Math.max(32, Math.round((img.naturalHeight || 1) * scale));
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const ctx = c.getContext('2d', { willReadFrequently: true });

      if (activeMode === 'ocr' && ctx) {
        ctx.drawImage(img, 0, 0, w, h);
        await runOnDeviceOcr(c);
        return;
      }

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

      if (ctx) {
        ctx.drawImage(img, 0, 0, w, h);
        const imgData = ctx.getImageData(0, 0, w, h);
        const decoded = jsQR(imgData.data, w, h, { inversionAttempts: 'attemptBoth' });
        if (decoded?.data) {
          handleDetectedValue(decoded.data);
          return;
        }
        // If no QR found, automatically extract text via OCR on the uploaded photo
        setActiveMode('ocr');
        await runOnDeviceOcr(c);
        return;
      }
    } catch {}
  };

  if (!isOpen) return null;

  const extractedFirstUrl = ocrText.match(/https?:\/\/[^\s"'<>]+/i)?.[0] || null;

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
                'Zero cloud uploads · On-device QR/Barcode & Image Text OCR',
                'ক্লাউডে কোনো ছবি আপলোড হয় না · ডিভাইসেই QR/বারকোড ও ছবির লেখা পড়া (OCR)'
              )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-cyan-700 dark:text-cyan-300 text-xs font-bold transition-all border border-slate-300 dark:border-slate-700 shadow-sm cursor-pointer"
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
          className={`min-h-[40px] flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeMode === 'qr'
              ? 'bg-cyan-600 text-white shadow-md'
              : 'bg-white dark:bg-slate-900 [.omarvio-oled_&]:bg-neutral-950 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
          }`}
        >
          <QrCode className="w-3.5 h-3.5" />
          <span>{tx('QR & Barcode', 'QR ও বারকোড')}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveMode('ocr')}
          className={`min-h-[40px] flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeMode === 'ocr'
              ? 'bg-cyan-600 text-white shadow-md'
              : 'bg-white dark:bg-slate-900 [.omarvio-oled_&]:bg-neutral-950 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          <span>{tx('Read Image Text (OCR)', 'ছবির লেখা (OCR)')}</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveMode('visual')}
          className={`min-h-[40px] flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeMode === 'visual'
              ? 'bg-cyan-600 text-white shadow-md'
              : 'bg-white dark:bg-slate-900 [.omarvio-oled_&]:bg-neutral-950 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
          }`}
        >
          <Search className="w-3.5 h-3.5" />
          <span>{tx('Text Search', 'টেক্সট সার্চ')}</span>
        </button>

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="min-h-[40px] flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold bg-white dark:bg-slate-900 [.omarvio-oled_&]:bg-neutral-950 text-cyan-700 dark:text-cyan-300 border border-slate-300 dark:border-slate-800 transition-all cursor-pointer"
        >
          <ImageIcon className="w-3.5 h-3.5" />
          <span>{tx('Gallery Photo', 'গ্যালারি ছবি')}</span>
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
              {activeMode === 'qr' ? (
                <QrCode className="w-8 h-8" />
              ) : activeMode === 'ocr' ? (
                <FileText className="w-8 h-8" />
              ) : (
                <Search className="w-8 h-8" />
              )}
            </div>
            <p className="text-sm font-bold text-slate-900 dark:text-slate-200 mb-1">
              {activeMode === 'qr'
                ? tx('Point at any QR code, Barcode, or Web Link', 'যেকোনো QR কোড, বারকোড বা ওয়েব লিংকের দিকে ধরুন')
                : activeMode === 'ocr'
                ? tx('Upload a photo or capture camera to read text', 'গ্যালারি থেকে ছবি দিন বা ক্যামেরায় লেখা ক্যাপচার করুন')
                : tx('Describe an object, product, or topic to search', 'কোনো বস্তু, পণ্য বা বিষয় লিখে খুঁজুন')}
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-400 mb-3 leading-relaxed">
              {errorMessage ||
                tx(
                  'Omarvio scans codes and extracts text locally in device memory and runs Link Clinic safety checks before opening.',
                  'ওমারভিও ডিভাইসের মেমোরিতেই কোড স্ক্যান ও ছবির লেখা পড়ে এবং লিংক খোলার আগে Link Clinic দিয়ে নিরাপত্তা যাচাই করে।'
                )}
            </p>
          </div>
        )}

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

        {activeMode === 'ocr' && cameraActive && !ocrText && (
          <div className="absolute bottom-5 inset-x-4 flex justify-center">
            <button
              type="button"
              disabled={isOcrRunning}
              onClick={captureCameraForOcr}
              className="px-5 py-2.5 rounded-2xl bg-cyan-600 hover:bg-cyan-500 disabled:opacity-60 text-white text-xs font-bold shadow-xl cursor-pointer flex items-center gap-2"
            >
              <FileText className="w-4 h-4" />
              <span>{isOcrRunning ? ocrStatus : tx('Capture & Read Text (OCR)', 'ক্যাপচার ও লেখা পড়ুন (OCR)')}</span>
            </button>
          </div>
        )}

        {activeMode === 'ocr' && ocrStatus && !cameraActive && (
          <div className="mt-3 px-4 py-2 rounded-xl bg-cyan-500/15 border border-cyan-500/30 text-xs font-semibold text-cyan-700 dark:text-cyan-300">
            {ocrStatus}
          </div>
        )}

        {activeMode === 'ocr' && ocrText && (
          <div className="absolute inset-x-4 bottom-4 max-w-xl mx-auto bg-white/95 dark:bg-slate-900/95 [.omarvio-oled_&]:bg-black border border-cyan-500/40 rounded-2xl p-3.5 shadow-2xl space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-cyan-600 dark:text-cyan-300">
                {tx('Extracted Text (On-Device OCR)', 'শনাক্তকৃত লেখা (অন-ডিভাইস OCR)')}
              </span>
              <button
                type="button"
                onClick={() => setOcrText('')}
                className="text-[11px] font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
              >
                {tx('Clear', 'মুছুন')}
              </button>
            </div>
            <div className="max-h-36 overflow-y-auto rounded-xl bg-slate-100 dark:bg-slate-950 p-2.5 text-xs text-slate-900 dark:text-slate-100 whitespace-pre-wrap select-text">
              {ocrText}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(ocrText);
                  setOcrCopied(true);
                  setTimeout(() => setOcrCopied(false), 1800);
                }}
                className="px-3 py-1.5 rounded-xl bg-slate-200 dark:bg-slate-800 text-xs font-bold flex items-center gap-1 cursor-pointer"
              >
                {ocrCopied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{ocrCopied ? tx('Copied', 'কপিড') : tx('Copy', 'কপি')}</span>
              </button>
              <button
                type="button"
                onClick={() => handleDetectedValue(ocrText.replace(/\s+/g, ' ').slice(0, 180))}
                className="px-3 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold cursor-pointer"
              >
                {tx('Search Extracted Text', 'এই লেখা সার্চ করুন')}
              </button>
              {extractedFirstUrl && (
                <button
                  type="button"
                  onClick={() => handleDetectedValue(extractedFirstUrl)}
                  className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
                >
                  {tx('Open Cleaned URL', 'নিরাপদ লিংক খুলুন')}
                </button>
              )}
            </div>
          </div>
        )}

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
    </div>
  );
};
