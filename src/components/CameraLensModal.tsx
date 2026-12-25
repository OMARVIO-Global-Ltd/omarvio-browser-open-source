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
  const [ocrLang, setOcrLang] = useState<'eng' | 'ben' | 'eng+ben'>('eng+ben');
  const [ocrStatus, setOcrStatus] = useState<string | null>(null);
  const [isOcrRunning, setIsOcrRunning] = useState(false);
  const [ocrCopied, setOcrCopied] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [visualQuery, setVisualQuery] = useState('');
  const [isVisualAnalyzing, setIsVisualAnalyzing] = useState(false);
  const [visualAnalysis, setVisualAnalysis] = useState<{
    colors: Array<{ hex: string; nameEn: string; nameBn: string; pct: number }>;
    tokens: string[];
    qrValue: string | null;
  } | null>(null);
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
    async (sourceCanvas: HTMLCanvasElement, returnOnly = false): Promise<string> => {
      if (!returnOnly) {
        setIsOcrRunning(true);
        setOcrStatus(tx('Reading text locally on device...', 'ডিভাইসেই ছবির লেখা পড়া হচ্ছে...'));
        setErrorMessage(null);
      }
      try {
        // Chromium TextDetector reliably handles Latin only; use Tesseract for Bengali or mixed scripts
        if (ocrLang === 'eng') {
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
                if (!returnOnly) {
                  setOcrText(joined);
                  setOcrStatus(null);
                  setIsOcrRunning(false);
                }
                return joined;
              }
            } catch {}
          }
        }

        const { createWorker } = await import('tesseract.js');
        const worker = await createWorker(ocrLang, 1, {
          logger: (m: any) => {
            if (!returnOnly && m?.status === 'recognizing text' && typeof m.progress === 'number') {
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
          if (!returnOnly) {
            if (clean) {
              setOcrText(clean);
              setOcrStatus(null);
            } else {
              setOcrStatus(tx('No readable text detected in this frame.', 'এই ছবিতে পঠনযোগ্য কোনো লেখা পাওয়া যায়নি।'));
            }
          }
          return clean;
        } finally {
          await worker.terminate();
        }
      } catch {
        if (!returnOnly) {
          setOcrStatus(tx('OCR could not process this image.', 'ছবিটি OCR প্রসেস করতে পারেনি।'));
        }
        return '';
      } finally {
        if (!returnOnly) {
          setIsOcrRunning(false);
        }
      }
    },
    [ocrLang, tx]
  );

  const analyzeVisualCanvas = useCallback(
    async (sourceCanvas: HTMLCanvasElement) => {
      setIsVisualAnalyzing(true);
      setErrorMessage(null);
      try {
        // 1. Sample pixel colors to find top 3 dominant swatches
        const ctx = sourceCanvas.getContext('2d', { willReadFrequently: true });
        const colors: Array<{ hex: string; nameEn: string; nameBn: string; pct: number }> = [];
        if (ctx) {
          const w = sourceCanvas.width;
          const h = sourceCanvas.height;
          const imgData = ctx.getImageData(0, 0, w, h).data;
          const classifyRgb = (r: number, g: number, b: number) => {
            const max = Math.max(r, g, b);
            const min = Math.min(r, g, b);
            const d = max - min;
            if (max < 48) return { key: 'black', en: 'Black', bn: 'কালো' };
            if (min > 205 && d < 28) return { key: 'white', en: 'White', bn: 'সাদা' };
            if (d < 26) return { key: 'gray', en: 'Gray', bn: 'ধূসর' };
            let hue = 0;
            if (max === r) hue = ((g - b) / d) % 6;
            else if (max === g) hue = (b - r) / d + 2;
            else hue = (r - g) / d + 4;
            hue = Math.round(hue * 60);
            if (hue < 0) hue += 360;
            if (hue < 18 || hue >= 342) return { key: 'red', en: 'Red', bn: 'লাল' };
            if (hue < 45) return max < 140 ? { key: 'brown', en: 'Brown', bn: 'বাদামি' } : { key: 'orange', en: 'Orange', bn: 'কমলা' };
            if (hue < 72) return { key: 'yellow', en: 'Yellow', bn: 'হলুদ' };
            if (hue < 165) return { key: 'green', en: 'Green', bn: 'সবুজ' };
            if (hue < 200) return { key: 'cyan', en: 'Cyan', bn: 'আকাশি' };
            if (hue < 258) return { key: 'blue', en: 'Blue', bn: 'নীল' };
            if (hue < 305) return { key: 'purple', en: 'Purple', bn: 'বেগুনি' };
            return { key: 'pink', en: 'Pink', bn: 'গোলাপি' };
          };
          const buckets = new Map<string, { rSum: number; gSum: number; bSum: number; count: number; nameEn: string; nameBn: string }>();
          let totalSampled = 0;
          const stride = Math.max(4, Math.floor((w * h) / 2400)) * 4;
          for (let i = 0; i < imgData.length; i += stride) {
            if (imgData[i + 3] < 120) continue;
            const r = imgData[i];
            const g = imgData[i + 1];
            const b = imgData[i + 2];
            const cls = classifyRgb(r, g, b);
            totalSampled++;
            const cur = buckets.get(cls.key) || { rSum: 0, gSum: 0, bSum: 0, count: 0, nameEn: cls.en, nameBn: cls.bn };
            cur.rSum += r;
            cur.gSum += g;
            cur.bSum += b;
            cur.count++;
            buckets.set(cls.key, cur);
          }
          const toHex = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
          const sorted = Array.from(buckets.values()).sort((a, b) => b.count - a.count).slice(0, 3);
          for (const item of sorted) {
            const hex = `#${toHex(item.rSum / item.count)}${toHex(item.gSum / item.count)}${toHex(item.bSum / item.count)}`;
            colors.push({
              hex,
              nameEn: item.nameEn,
              nameBn: item.nameBn,
              pct: totalSampled > 0 ? Math.round((item.count / totalSampled) * 100) : 0,
            });
          }
        }

        // 2. Check QR / Barcode in visual frame
        let qrValue: string | null = null;
        try {
          if (ctx) {
            const imgData = ctx.getImageData(0, 0, sourceCanvas.width, sourceCanvas.height);
            const code = jsQR(imgData.data, sourceCanvas.width, sourceCanvas.height, { inversionAttempts: 'attemptBoth' });
            if (code?.data) qrValue = code.data.trim();
          }
        } catch {}

        // 3. Extract readable object/product labels via on-device OCR
        const rawOcr = await runOnDeviceOcr(sourceCanvas, true);
        const tokens = Array.from(
          new Set(
            rawOcr
              .split(/[\s,;|/]+/)
              .map((t) => t.replace(/^[^a-zA-Z0-9\u0980-\u09FF]+|[^a-zA-Z0-9\u0980-\u09FF-]+$/g, ''))
              .filter((t) => t.length >= 2)
          )
        ).slice(0, 8);

        setVisualAnalysis({ colors, tokens, qrValue });
        const suggestedQuery = qrValue || tokens.slice(0, 4).join(' ') || (colors[0] ? `${colors[0].nameEn} ${colors[0].hex}` : '');
        if (suggestedQuery) {
          setVisualQuery(suggestedQuery);
        }
      } finally {
        setIsVisualAnalyzing(false);
      }
    },
    [runOnDeviceOcr]
  );

  const captureCameraFrame = useCallback((): HTMLCanvasElement | null => {
    const vid = videoRef.current;
    if (!vid || vid.readyState < 2 || !vid.videoWidth || !vid.videoHeight) {
      setErrorMessage(tx('Camera frame not ready yet. Try uploading a photo.', 'ক্যামেরা প্রস্তুত নয়। ছবি আপলোড করে চেষ্টা করুন।'));
      return null;
    }
    const maxSide = 1280;
    const scale = Math.min(1, maxSide / Math.max(vid.videoWidth, vid.videoHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(64, Math.round(vid.videoWidth * scale));
    canvas.height = Math.max(64, Math.round(vid.videoHeight * scale));
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(vid, 0, 0, canvas.width, canvas.height);
    return canvas;
  }, [tx]);

  const captureCameraForOcr = useCallback(async () => {
    const canvas = captureCameraFrame();
    if (canvas) await runOnDeviceOcr(canvas);
  }, [captureCameraFrame, runOnDeviceOcr]);

  const captureCameraForVisual = useCallback(async () => {
    const canvas = captureCameraFrame();
    if (canvas) await analyzeVisualCanvas(canvas);
  }, [captureCameraFrame, analyzeVisualCanvas]);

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
      setVisualAnalysis(null);
      setIsVisualAnalyzing(false);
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

      if (activeMode === 'visual' && ctx) {
        ctx.drawImage(img, 0, 0, w, h);
        await analyzeVisualCanvas(c);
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
          <span>{tx('Visual Frame', 'ভিজ্যুয়াল ফ্রেম')}</span>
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

      {(activeMode === 'ocr' || activeMode === 'visual') && (
        <div className="flex items-center justify-center gap-1.5 pb-2.5 text-[11px]">
          <span className="text-slate-500 dark:text-slate-400 font-semibold">
            {tx('OCR Language:', 'OCR ভাষা:')}
          </span>
          {(
            [
              { id: 'eng', label: 'English' },
              { id: 'ben', label: 'বাংলা' },
              { id: 'eng+ben', label: 'Eng + বাংলা' },
            ] as const
          ).map((lOpt) => (
            <button
              key={lOpt.id}
              type="button"
              onClick={() => setOcrLang(lOpt.id)}
              className={`min-h-[32px] px-2.5 py-1 rounded-lg font-bold transition-colors cursor-pointer border ${
                ocrLang === lOpt.id
                  ? 'bg-cyan-600 border-cyan-600 text-white'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
              }`}
            >
              {lOpt.label}
            </button>
          ))}
        </div>
      )}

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
                : tx('Analyze frame colors, text tokens & codes locally', 'ছবির রং, দৃশ্যমান লেখা ও কোড অন-ডিভাইসেই বিশ্লেষণ করুন')}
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
          <div className="absolute bottom-3 left-3 right-3 max-w-xl mx-auto space-y-2">
            {visualAnalysis && (
              <div className="bg-white/95 dark:bg-slate-900/95 [.omarvio-oled_&]:bg-black border border-cyan-400/50 dark:border-cyan-500/40 rounded-2xl p-3 shadow-2xl space-y-2 text-xs">
                {visualAnalysis.colors.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-slate-600 dark:text-slate-400">
                      {tx('Colors:', 'রং:')}
                    </span>
                    {visualAnalysis.colors.map((c) => (
                      <button
                        key={c.hex}
                        type="button"
                        onClick={() => setVisualQuery((q) => (q ? `${q} ${c.nameEn}` : c.nameEn))}
                        className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                      >
                        <span
                          className="w-3.5 h-3.5 rounded-sm border border-black/20 shrink-0"
                          style={{ backgroundColor: c.hex }}
                        />
                        <span className="font-semibold text-slate-800 dark:text-slate-100 tabular-nums">
                          {tx(c.nameEn, c.nameBn)} · {c.pct}%
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {visualAnalysis.tokens.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-bold text-slate-600 dark:text-slate-400">
                      {tx('Detected:', 'শনাক্ত:')}
                    </span>
                    {visualAnalysis.tokens.map((tok) => (
                      <button
                        key={tok}
                        type="button"
                        onClick={() => handleDetectedValue(tok)}
                        className="px-2 py-1 rounded-lg bg-cyan-50 dark:bg-cyan-950/70 border border-cyan-200 dark:border-cyan-500/35 text-cyan-800 dark:text-cyan-200 font-semibold hover:bg-cyan-100 dark:hover:bg-cyan-900 cursor-pointer"
                      >
                        {tok}
                      </button>
                    ))}
                  </div>
                )}

                {visualAnalysis.qrValue && (
                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-200 dark:border-slate-800">
                    <span className="font-mono text-[11px] text-emerald-700 dark:text-emerald-300 truncate">
                      {visualAnalysis.qrValue}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDetectedValue(visualAnalysis.qrValue!)}
                      className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold shrink-0 cursor-pointer"
                    >
                      {tx('Open', 'খুলুন')}
                    </button>
                  </div>
                )}
              </div>
            )}

            <div className="flex items-center gap-2">
              {cameraActive ? (
                <button
                  type="button"
                  disabled={isVisualAnalyzing}
                  onClick={captureCameraForVisual}
                  className="min-h-[42px] px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-bold shadow-lg cursor-pointer shrink-0"
                >
                  {isVisualAnalyzing
                    ? tx('Analyzing...', 'বিশ্লেষণ হচ্ছে...')
                    : tx('Analyze Frame', 'ফ্রেম বিশ্লেষণ')}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={isVisualAnalyzing}
                  onClick={() => fileInputRef.current?.click()}
                  className="min-h-[42px] px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-bold shadow-lg cursor-pointer shrink-0"
                >
                  {isVisualAnalyzing
                    ? tx('Analyzing...', 'বিশ্লেষণ হচ্ছে...')
                    : tx('Upload & Analyze', 'ছবি বিশ্লেষণ')}
                </button>
              )}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (visualQuery.trim()) handleDetectedValue(visualQuery);
                }}
                className="flex-1 min-w-0 flex items-center gap-2 bg-white/95 dark:bg-slate-900/95 [.omarvio-oled_&]:bg-black border border-cyan-300 dark:border-cyan-500/40 rounded-2xl p-1.5 shadow-2xl"
              >
                <input
                  type="text"
                  value={visualQuery}
                  onChange={(e) => setVisualQuery(e.target.value)}
                  placeholder={tx('Visual keywords, colors or code...', 'ছবির কীওয়ার্ড, রং বা কোড লিখুন...')}
                  className="flex-1 bg-transparent text-xs sm:text-sm text-slate-900 dark:text-white placeholder-slate-400 px-2 focus:outline-none min-w-0"
                />
                <button
                  type="submit"
                  className="min-h-[38px] px-3.5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-bold cursor-pointer shrink-0"
                >
                  {t('searchBtn')}
                </button>
              </form>
            </div>
          </div>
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
