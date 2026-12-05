/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * OMARVIO BROWSER — Pure Zero-Dependency Offline PDF Generator (%PDF-1.4)
 * Generates genuine binary PDF files locally on-device from Clean Reader articles,
 * annotated/signed Canvas documents, or scanned gallery images (zero cloud uploads).
 */

import { addLocalDownload, type SavedDownloadItem } from './mediaSaver';
import { registerDownloadInAndroid } from './nativeBridge';

function sanitizePdfAscii(input: string): string {
  return (input || '')
    .replace(/[\r\n]+/g, ' ')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function wrapLines(text: string, maxCharsPerLine = 84): string[] {
  const words = (text || '').split(/\s+/);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    if (!cur) {
      cur = w;
    } else if (cur.length + 1 + w.length <= maxCharsPerLine) {
      cur += ` ${w}`;
    } else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

function assemblePdfFromStreams(pageStreams: string[]): Blob {
  const objects: string[] = [];
  const pageObjNums: number[] = [];

  // 1: Catalog, 2: Pages, 3: Helvetica Font, 4: Helvetica-Bold Font
  objects.push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
  objects.push('2 0 obj\n<< /Type /Pages /Kids [__KIDS__] /Count __COUNT__ >>\nendobj\n');
  objects.push('3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n');
  objects.push('4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n');

  let nextObjId = 5;
  for (const stream of pageStreams) {
    const contentId = nextObjId++;
    const pageId = nextObjId++;
    pageObjNums.push(pageId);

    objects.push(
      `${contentId} 0 obj\n<< /Length ${stream.length} >>\nstream\n${stream}\nendstream\nendobj\n`
    );
    objects.push(
      `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentId} 0 R >>\nendobj\n`
    );
  }

  objects[1] = objects[1]
    .replace('__KIDS__', pageObjNums.map((n) => `${n} 0 R`).join(' '))
    .replace('__COUNT__', String(pageObjNums.length));

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj;
  }

  const xrefStart = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;

  return new Blob([pdf], { type: 'application/pdf' });
}

export function generateTextPdfBlob(options: {
  title: string;
  sourceUrl?: string;
  paragraphs: string[];
}): Blob {
  const safeTitle = sanitizePdfAscii(options.title || 'OMARVIO Clean Document');
  const safeSource = sanitizePdfAscii(options.sourceUrl || 'OMARVIO Offline Export');
  const allLines: Array<{ text: string; bold?: boolean; size?: number; gap?: number }> = [
    { text: safeTitle.slice(0, 72), bold: true, size: 16, gap: 22 },
    { text: `Source: ${safeSource.slice(0, 76)}`, size: 9, gap: 18 },
    { text: `Exported: ${new Date().toISOString().slice(0, 10)} | OMARVIO Zero-Knowledge PDF`, size: 9, gap: 22 },
  ];

  for (const para of options.paragraphs) {
    const clean = sanitizePdfAscii(para);
    if (!clean.trim()) continue;
    for (const line of wrapLines(clean, 82)) {
      allLines.push({ text: line, size: 11, gap: 15 });
    }
    allLines.push({ text: '', size: 11, gap: 8 });
  }

  const pages: string[] = [];
  let y = 748;
  let stream = 'BT\n';

  const flushPage = () => {
    stream += 'ET\n';
    pages.push(stream);
    y = 748;
    stream = 'BT\n';
  };

  for (const entry of allLines) {
    const gap = entry.gap || 15;
    if (y - gap < 56) {
      flushPage();
    }
    if (entry.text) {
      const font = entry.bold ? '/F2' : '/F1';
      const sz = entry.size || 11;
      stream += `${font} ${sz} Tf 1 0 0 1 48 ${y} Tm (${entry.text}) Tj\n`;
    }
    y -= gap;
  }

  stream += 'ET\n';
  pages.push(stream);
  return assemblePdfFromStreams(pages);
}

/**
 * Converts a JPEG data-URL (from Canvas markup/signature or compressed photo)
 * into a multi-page or single-page real binary %PDF-1.4 Blob.
 */
export function generateJpegPdfBlob(jpegDataUrls: string[], widthPx = 595, heightPx = 842): Blob {
  const objects: string[] = [];
  const pageObjNums: number[] = [];

  objects.push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
  objects.push('2 0 obj\n<< /Type /Pages /Kids [__KIDS__] /Count __COUNT__ >>\nendobj\n');

  const binaryChunks: Array<Uint8Array | string> = [];
  const rawObjects: Array<Uint8Array> = [];
  const encoder = new TextEncoder();

  const pushTextObj = (str: string) => {
    rawObjects.push(encoder.encode(str));
  };

  pushTextObj(objects[0]);
  pushTextObj(objects[1]); // placeholder updated after knowing page ids

  let nextId = 3;
  for (const dataUrl of jpegDataUrls) {
    const b64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
    const binStr = atob(b64);
    const jpegBytes = new Uint8Array(binStr.length);
    for (let i = 0; i < binStr.length; i++) {
      jpegBytes[i] = binStr.charCodeAt(i);
    }

    const imgId = nextId++;
    const contentId = nextId++;
    const pageId = nextId++;
    pageObjNums.push(pageId);

    const imgHeader = encoder.encode(
      `${imgId} 0 obj\n<< /Type /XObject /Subtype /Image /Width ${widthPx} /Height ${heightPx} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`
    );
    const imgFooter = encoder.encode('\nendstream\nendobj\n');
    const imgObj = new Uint8Array(imgHeader.length + jpegBytes.length + imgFooter.length);
    imgObj.set(imgHeader, 0);
    imgObj.set(jpegBytes, imgHeader.length);
    imgObj.set(imgFooter, imgHeader.length + jpegBytes.length);
    rawObjects.push(imgObj);

    const contentStream = `q\n595 0 0 842 0 0 cm\n/Im0 Do\nQ\n`;
    pushTextObj(`${contentId} 0 obj\n<< /Length ${contentStream.length} >>\nstream\n${contentStream}endstream\nendobj\n`);
    pushTextObj(
      `${pageId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Im0 ${imgId} 0 R >> >> /Contents ${contentId} 0 R >>\nendobj\n`
    );
  }

  rawObjects[1] = encoder.encode(
    `2 0 obj\n<< /Type /Pages /Kids [${pageObjNums.map((n) => `${n} 0 R`).join(' ')}] /Count ${pageObjNums.length} >>\nendobj\n`
  );

  const header = encoder.encode('%PDF-1.4\n');
  binaryChunks.push(header);
  const offsets: number[] = [0];
  let cursor = header.length;

  for (const objBytes of rawObjects) {
    offsets.push(cursor);
    binaryChunks.push(objBytes);
    cursor += objBytes.length;
  }

  const xrefStart = cursor;
  let xrefStr = `xref\n0 ${rawObjects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= rawObjects.length; i++) {
    xrefStr += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  xrefStr += `trailer\n<< /Size ${rawObjects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;
  binaryChunks.push(encoder.encode(xrefStr));

  return new Blob(binaryChunks as BlobPart[], { type: 'application/pdf' });
}

export function triggerLocalPdfSave(
  blob: Blob,
  filenameBase: string,
  sourceUrl?: string
): SavedDownloadItem {
  const cleanName = `${(filenameBase || 'Omarvio_Document').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 48)}.pdf`;
  const blobUrl = URL.createObjectURL(blob);
  const sizeLabel = blob.size >= 1024 * 1024
    ? `${(blob.size / (1024 * 1024)).toFixed(2)} MB`
    : `${Math.max(1, Math.round(blob.size / 1024))} KB`;

  const savedItem: SavedDownloadItem = {
    id: `dl-pdf-${Date.now()}`,
    title: cleanName,
    type: 'pdf',
    size: sizeLabel,
    date: new Date().toLocaleTimeString(),
    url: blobUrl,
    sourceUrl,
  };

  addLocalDownload(savedItem);
  registerDownloadInAndroid(sourceUrl || blobUrl, cleanName, 'pdf');

  try {
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = cleanName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  } catch {}

  return savedItem;
}
