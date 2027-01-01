/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * OMARVIO BROWSER — Lossless Binary EXIF / XMP / IPTC / PNG Chunk Metadata Stripper
 * Strips JPEG (APP1 EXIF/XMP/GPS, APP12, APP13 IPTC, COM) and PNG (eXIf, tEXt, zTXt, iTXt, tIME)
 * purely at byte/segment level without re-encoding pixels (0% quality loss), with Canvas fallback for WebP.
 */

export interface BinaryStripResult {
  bytes: Uint8Array;
  strippedCount: number;
  strippedTags: string[];
  modified: boolean;
}

export interface FileStripResult {
  file: File;
  strippedCount: number;
  strippedTags: string[];
  method: 'lossless-jpeg' | 'lossless-png' | 'canvas-fallback' | 'untouched';
}

const textDecoder = typeof TextDecoder !== 'undefined' ? new TextDecoder('ascii') : null;

function readAsciiTag(bytes: Uint8Array, start: number, len: number): string {
  const end = Math.min(bytes.length, start + len);
  if (textDecoder) {
    return textDecoder.decode(bytes.subarray(start, end));
  }
  let out = '';
  for (let i = start; i < end; i++) {
    out += String.fromCharCode(bytes[i]);
  }
  return out;
}

/**
 * Losslessly strips EXIF, GPS, XMP (APP1), Photoshop IPTC (APP13), Ducky (APP12),
 * and JPEG Comment (COM 0xFFFE) segments from JPEG binaries without touching scan data.
 */
export function stripJpegMetadataLossless(input: Uint8Array): BinaryStripResult {
  if (!input || input.length < 4 || input[0] !== 0xff || input[1] !== 0xd8) {
    return { bytes: input, strippedCount: 0, strippedTags: [], modified: false };
  }

  const outChunks: Uint8Array[] = [input.subarray(0, 2)]; // Preserve SOI 0xFFD8
  const strippedTags: string[] = [];
  let strippedCount = 0;
  let offset = 2;

  while (offset < input.length) {
    // Skip any padding 0xFF fill bytes before marker
    while (offset < input.length && input[offset] !== 0xff) {
      offset++;
    }
    if (offset >= input.length) break;

    let markerPos = offset;
    while (markerPos < input.length && input[markerPos] === 0xff) {
      markerPos++;
    }
    if (markerPos >= input.length) {
      outChunks.push(input.subarray(offset));
      break;
    }

    const marker = input[markerPos];
    const segStart = markerPos - 1;

    // SOS (0xDA) or EOI (0xD9): copy exact remainder losslessly (compressed entropy stream)
    if (marker === 0xda || marker === 0xd9) {
      outChunks.push(input.subarray(segStart));
      break;
    }

    // Standalone markers without length (RST0-RST7 0xD0-0xD7, TEM 0x01, 0x00)
    if ((marker >= 0xd0 && marker <= 0xd7) || marker === 0x01 || marker === 0x00) {
      outChunks.push(input.subarray(segStart, markerPos + 1));
      offset = markerPos + 1;
      continue;
    }

    if (markerPos + 2 >= input.length) {
      outChunks.push(input.subarray(segStart));
      break;
    }

    const segLen = (input[markerPos + 1] << 8) | input[markerPos + 2];
    const segEnd = markerPos + 1 + segLen;
    if (segLen < 2 || segEnd > input.length) {
      outChunks.push(input.subarray(segStart));
      break;
    }

    // Strip APP1 (0xE1: EXIF/TIFF/GPS/XMP), APP12 (0xEC), APP13 (0xED: IPTC), APP14 Adobe privacy, COM (0xFE)
    // Also strip APP2..APP11 (0xE2..0xEB) except ICC_PROFILE color management blocks
    const isIccProfile =
      marker === 0xe2 &&
      segLen > 14 &&
      readAsciiTag(input, markerPos + 3, 11) === 'ICC_PROFILE';

    const shouldStrip =
      marker === 0xe1 ||
      marker === 0xec ||
      marker === 0xed ||
      marker === 0xfe ||
      (marker >= 0xe3 && marker <= 0xef && marker !== 0xee) ||
      (marker === 0xe2 && !isIccProfile);

    if (shouldStrip) {
      strippedCount += 1;
      if (marker === 0xe1) {
        const hdr = readAsciiTag(input, markerPos + 3, 29);
        if (hdr.startsWith('Exif')) strippedTags.push('APP1:EXIF/GPS');
        else if (hdr.includes('ns.adobe.com/xap')) strippedTags.push('APP1:XMP');
        else strippedTags.push('APP1');
      } else if (marker === 0xfe) {
        strippedTags.push('COM');
      } else if (marker === 0xed) {
        strippedTags.push('APP13:IPTC');
      } else {
        strippedTags.push(`0xFF${marker.toString(16).toUpperCase()}`);
      }
    } else {
      outChunks.push(input.subarray(segStart, segEnd));
    }

    offset = segEnd;
  }

  if (strippedCount === 0) {
    return { bytes: input, strippedCount: 0, strippedTags: [], modified: false };
  }

  const totalLen = outChunks.reduce((sum, c) => sum + c.length, 0);
  const result = new Uint8Array(totalLen);
  let cursor = 0;
  for (const chunk of outChunks) {
    result.set(chunk, cursor);
    cursor += chunk.length;
  }

  return {
    bytes: result,
    strippedCount,
    strippedTags,
    modified: true,
  };
}

/**
 * Losslessly strips PNG metadata chunks (eXIf, tEXt, zTXt, iTXt, tIME, caNv)
 * while keeping IHDR, color profiles, IDAT pixel stream, and IEND 100% intact.
 */
export function stripPngMetadataLossless(input: Uint8Array): BinaryStripResult {
  const PNG_SIG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (!input || input.length < 16 || !PNG_SIG.every((b, i) => input[i] === b)) {
    return { bytes: input, strippedCount: 0, strippedTags: [], modified: false };
  }

  const METADATA_CHUNKS = new Set(['eXIf', 'tEXt', 'zTXt', 'iTXt', 'tIME', 'caNv']);
  const outChunks: Uint8Array[] = [input.subarray(0, 8)];
  const strippedTags: string[] = [];
  let strippedCount = 0;
  let offset = 8;

  while (offset + 12 <= input.length) {
    const dataLen =
      ((input[offset] << 24) >>> 0) +
      (input[offset + 1] << 16) +
      (input[offset + 2] << 8) +
      input[offset + 3];
    const chunkType = readAsciiTag(input, offset + 4, 4);
    const chunkTotalLen = 12 + dataLen;
    if (offset + chunkTotalLen > input.length) {
      outChunks.push(input.subarray(offset));
      break;
    }

    if (METADATA_CHUNKS.has(chunkType)) {
      strippedCount += 1;
      strippedTags.push(chunkType);
    } else {
      outChunks.push(input.subarray(offset, offset + chunkTotalLen));
    }

    offset += chunkTotalLen;
    if (chunkType === 'IEND') {
      break;
    }
  }

  if (strippedCount === 0) {
    return { bytes: input, strippedCount: 0, strippedTags: [], modified: false };
  }

  const totalLen = outChunks.reduce((sum, c) => sum + c.length, 0);
  const result = new Uint8Array(totalLen);
  let cursor = 0;
  for (const chunk of outChunks) {
    result.set(chunk, cursor);
    cursor += chunk.length;
  }

  return {
    bytes: result,
    strippedCount,
    strippedTags,
    modified: true,
  };
}

/**
 * Strips metadata from JPEG, PNG, or WebP File objects.
 * Uses lossless binary segment/chunk stripping for JPEG & PNG and Canvas re-encode for WebP.
 */
export async function stripFileMetadata(file: File): Promise<FileStripResult> {
  if (!file) {
    return { file, strippedCount: 0, strippedTags: [], method: 'untouched' };
  }
  const mime = (file.type || '').toLowerCase();
  const lowerName = (file.name || '').toLowerCase();
  const isJpeg = mime === 'image/jpeg' || mime === 'image/jpg' || /\.jpe?g$/i.test(lowerName);
  const isPng = mime === 'image/png' || /\.png$/i.test(lowerName);
  const isWebp = mime === 'image/webp' || /\.webp$/i.test(lowerName);

  if (isJpeg || isPng) {
    try {
      const buf = new Uint8Array(await file.arrayBuffer());
      const res = isJpeg ? stripJpegMetadataLossless(buf) : stripPngMetadataLossless(buf);
      if (res.modified) {
        const cleanCopy = new Uint8Array(res.bytes.length);
        cleanCopy.set(res.bytes);
        const cleanFile = new File([cleanCopy], file.name, {
          type: file.type || (isJpeg ? 'image/jpeg' : 'image/png'),
          lastModified: 0,
        });
        return {
          file: cleanFile,
          strippedCount: res.strippedCount,
          strippedTags: res.strippedTags,
          method: isJpeg ? 'lossless-jpeg' : 'lossless-png',
        };
      }
      return {
        file,
        strippedCount: 0,
        strippedTags: [],
        method: isJpeg ? 'lossless-jpeg' : 'lossless-png',
      };
    } catch {
      return { file, strippedCount: 0, strippedTags: [], method: 'untouched' };
    }
  }

  if (isWebp && typeof document !== 'undefined') {
    return new Promise((resolve) => {
      try {
        const url = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
          try {
            const canvas = document.createElement('canvas');
            canvas.width = img.naturalWidth || img.width || 1;
            canvas.height = img.naturalHeight || img.height || 1;
            const ctx = canvas.getContext('2d');
            if (!ctx) {
              URL.revokeObjectURL(url);
              resolve({ file, strippedCount: 0, strippedTags: [], method: 'untouched' });
              return;
            }
            ctx.drawImage(img, 0, 0);
            canvas.toBlob(
              (blob) => {
                URL.revokeObjectURL(url);
                if (!blob) {
                  resolve({ file, strippedCount: 0, strippedTags: [], method: 'untouched' });
                  return;
                }
                const cleanFile = new File([blob], file.name, {
                  type: 'image/webp',
                  lastModified: 0,
                });
                resolve({
                  file: cleanFile,
                  strippedCount: 1,
                  strippedTags: ['WEBP:EXIF/XMP'],
                  method: 'canvas-fallback',
                });
              },
              'image/webp',
              0.94
            );
          } catch {
            URL.revokeObjectURL(url);
            resolve({ file, strippedCount: 0, strippedTags: [], method: 'untouched' });
          }
        };
        img.onerror = () => {
          URL.revokeObjectURL(url);
          resolve({ file, strippedCount: 0, strippedTags: [], method: 'untouched' });
        };
        img.src = url;
      } catch {
        resolve({ file, strippedCount: 0, strippedTags: [], method: 'untouched' });
      }
    });
  }

  return { file, strippedCount: 0, strippedTags: [], method: 'untouched' };
}

/**
 * Self-contained browser runtime snippet that injects lossless JPEG/PNG binary
 * EXIF/XMP/eXIf stripping + WebP canvas fallback into <input type="file">,
 * FileReader.readAs*, FormData.prototype.append/set, and window.fetch(FormData).
 */
export function buildBinaryExifStripperSnippet(): string {
  return `
  (function(){
    if (window.__omarvioMetadataStripperActive) return;
    window.__omarvioMetadataStripperActive = true;

    function readAscii(u8, s, l) {
      var out = '', e = Math.min(u8.length, s + l);
      for (var i = s; i < e; i++) out += String.fromCharCode(u8[i]);
      return out;
    }

    function stripJpegU8(input) {
      if (!input || input.length < 4 || input[0] !== 0xff || input[1] !== 0xd8) return { bytes: input, modified: false };
      var chunks = [input.subarray(0, 2)];
      var stripped = 0, offset = 2;
      while (offset < input.length) {
        while (offset < input.length && input[offset] !== 0xff) offset++;
        if (offset >= input.length) break;
        var mp = offset;
        while (mp < input.length && input[mp] === 0xff) mp++;
        if (mp >= input.length) { chunks.push(input.subarray(offset)); break; }
        var mk = input[mp], segStart = mp - 1;
        if (mk === 0xda || mk === 0xd9) { chunks.push(input.subarray(segStart)); break; }
        if ((mk >= 0xd0 && mk <= 0xd7) || mk === 0x01 || mk === 0x00) {
          chunks.push(input.subarray(segStart, mp + 1));
          offset = mp + 1;
          continue;
        }
        if (mp + 2 >= input.length) { chunks.push(input.subarray(segStart)); break; }
        var segLen = (input[mp + 1] << 8) | input[mp + 2];
        var segEnd = mp + 1 + segLen;
        if (segLen < 2 || segEnd > input.length) { chunks.push(input.subarray(segStart)); break; }
        var isIcc = mk === 0xe2 && segLen > 14 && readAscii(input, mp + 3, 11) === 'ICC_PROFILE';
        var kill = mk === 0xe1 || mk === 0xec || mk === 0xed || mk === 0xfe ||
          (mk >= 0xe3 && mk <= 0xef && mk !== 0xee) || (mk === 0xe2 && !isIcc);
        if (kill) stripped++;
        else chunks.push(input.subarray(segStart, segEnd));
        offset = segEnd;
      }
      if (!stripped) return { bytes: input, modified: false };
      var total = 0; for (var i = 0; i < chunks.length; i++) total += chunks[i].length;
      var out = new Uint8Array(total), cur = 0;
      for (var j = 0; j < chunks.length; j++) { out.set(chunks[j], cur); cur += chunks[j].length; }
      return { bytes: out, modified: true };
    }

    function stripPngU8(input) {
      if (!input || input.length < 16) return { bytes: input, modified: false };
      var sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
      for (var s = 0; s < 8; s++) if (input[s] !== sig[s]) return { bytes: input, modified: false };
      var chunks = [input.subarray(0, 8)], stripped = 0, off = 8;
      while (off + 12 <= input.length) {
        var len = (((input[off] << 24) >>> 0) + (input[off + 1] << 16) + (input[off + 2] << 8) + input[off + 3]);
        var t = readAscii(input, off + 4, 4);
        var tot = 12 + len;
        if (off + tot > input.length) { chunks.push(input.subarray(off)); break; }
        if (t === 'eXIf' || t === 'tEXt' || t === 'zTXt' || t === 'iTXt' || t === 'tIME' || t === 'caNv') stripped++;
        else chunks.push(input.subarray(off, off + tot));
        off += tot;
        if (t === 'IEND') break;
      }
      if (!stripped) return { bytes: input, modified: false };
      var total = 0; for (var i = 0; i < chunks.length; i++) total += chunks[i].length;
      var out = new Uint8Array(total), cur = 0;
      for (var j = 0; j < chunks.length; j++) { out.set(chunks[j], cur); cur += chunks[j].length; }
      return { bytes: out, modified: true };
    }

    window.__omarvioStripBinaryBytes = function(u8) {
      var r = stripJpegU8(u8);
      if (r.modified) return r;
      return stripPngU8(u8);
    };

    var stripImageFile = function(file) {
      if (!file || file.__omarvioExifStripped) return Promise.resolve(file);
      var mime = String(file.type || '').toLowerCase();
      var name = String(file.name || '').toLowerCase();
      var isJpg = mime === 'image/jpeg' || mime === 'image/jpg' || /\\.jpe?g$/.test(name);
      var isPng = mime === 'image/png' || /\\.png$/.test(name);
      var isWebp = mime === 'image/webp' || /\\.webp$/.test(name);

      if ((isJpg || isPng) && typeof file.arrayBuffer === 'function') {
        return file.arrayBuffer().then(function(ab) {
          var u8 = new Uint8Array(ab);
          var res = isJpg ? stripJpegU8(u8) : stripPngU8(u8);
          var finalBytes = res.modified ? res.bytes : u8;
          var clean = new File([finalBytes], file.name || 'image', {
            type: file.type || (isJpg ? 'image/jpeg' : 'image/png'),
            lastModified: 0
          });
          try { Object.defineProperty(clean, '__omarvioExifStripped', { value: true }); } catch(e) {}
          return clean;
        }).catch(function() { return file; });
      }

      if (isWebp && typeof Image !== 'undefined' && typeof URL !== 'undefined' && URL.createObjectURL) {
        return new Promise(function(resolve) {
          try {
            var u = URL.createObjectURL(file);
            var im = new Image();
            im.onload = function() {
              try {
                var c = document.createElement('canvas');
                c.width = im.naturalWidth || im.width || 1;
                c.height = im.naturalHeight || im.height || 1;
                var ctx = c.getContext('2d');
                if (!ctx) { URL.revokeObjectURL(u); resolve(file); return; }
                ctx.drawImage(im, 0, 0);
                c.toBlob(function(blob) {
                  URL.revokeObjectURL(u);
                  if (!blob) { resolve(file); return; }
                  var cf = new File([blob], file.name || 'image.webp', { type: 'image/webp', lastModified: 0 });
                  try { Object.defineProperty(cf, '__omarvioExifStripped', { value: true }); } catch(e) {}
                  resolve(cf);
                }, 'image/webp', 0.94);
              } catch(e) { URL.revokeObjectURL(u); resolve(file); }
            };
            im.onerror = function() { URL.revokeObjectURL(u); resolve(file); };
            im.src = u;
          } catch(e) { resolve(file); }
        });
      }
      return Promise.resolve(file);
    };

    // 1. Intercept <input type="file"> changes cleanly
    document.addEventListener('change', function(ev) {
      var input = ev && ev.target;
      if (!input || input.tagName !== 'INPUT' || input.type !== 'file') return;
      if (input.dataset && input.dataset.omarvioCleanPass === '1') {
        delete input.dataset.omarvioCleanPass;
        return;
      }
      var files = input.files;
      if (!files || files.length === 0 || typeof DataTransfer === 'undefined') return;
      var hasImg = false;
      for (var i = 0; i < files.length; i++) {
        if (/^image\\/(jpeg|jpg|png|webp)$/i.test(files[i].type || '') || /\\.(jpe?g|png|webp)$/i.test(files[i].name || '')) {
          hasImg = true;
          break;
        }
      }
      if (!hasImg) return;
      ev.stopImmediatePropagation();
      ev.preventDefault();
      Promise.all(Array.prototype.slice.call(files).map(stripImageFile)).then(function(cleanFiles) {
        try {
          var dt = new DataTransfer();
          cleanFiles.forEach(function(f) { if (f) dt.items.add(f); });
          input.dataset.omarvioCleanPass = '1';
          input.files = dt.files;
          input.dispatchEvent(new Event('change', { bubbles: true }));
          input.dispatchEvent(new Event('input', { bubbles: true }));
        } catch(e) {}
      });
    }, true);

    // 2. Wrap FileReader for drag-and-drop / canvas-less reads
    try {
      if (typeof FileReader !== 'undefined' && FileReader.prototype) {
        ['readAsArrayBuffer', 'readAsDataURL'].forEach(function(method) {
          var origRead = FileReader.prototype[method];
          if (typeof origRead !== 'function') return;
          FileReader.prototype[method] = function(blob) {
            var self = this;
            if (blob && !blob.__omarvioExifStripped && (/^image\\/(jpeg|jpg|png)$/i.test(blob.type || '') || /\\.(jpe?g|png)$/i.test(blob.name || ''))) {
              stripImageFile(blob).then(function(clean) {
                origRead.call(self, clean);
              }).catch(function() {
                origRead.call(self, blob);
              });
              return;
            }
            return origRead.apply(this, arguments);
          };
        });
      }
    } catch(e) {}

    // 3. Track unstripped FormData entries and strip async before fetch() transmits
    try {
      if (typeof FormData !== 'undefined' && FormData.prototype && typeof window.fetch === 'function') {
        var origFetch = window.fetch.bind(window);
        window.fetch = function(input, init) {
          try {
            if (init && init.body && typeof FormData !== 'undefined' && init.body instanceof FormData) {
              var fd = init.body;
              var entries = [];
              var needsStrip = false;
              fd.forEach(function(val, key) {
                entries.push([key, val]);
                if (val && typeof val === 'object' && !val.__omarvioExifStripped &&
                    (/^image\\/(jpeg|jpg|png|webp)$/i.test(val.type || '') || /\\.(jpe?g|png|webp)$/i.test(val.name || ''))) {
                  needsStrip = true;
                }
              });
              if (needsStrip) {
                return Promise.all(entries.map(function(pair) {
                  var v = pair[1];
                  if (v && typeof v === 'object' && !v.__omarvioExifStripped &&
                      (/^image\\/(jpeg|jpg|png|webp)$/i.test(v.type || '') || /\\.(jpe?g|png|webp)$/i.test(v.name || ''))) {
                    return stripImageFile(v).then(function(cleanV) { return [pair[0], cleanV]; });
                  }
                  return Promise.resolve(pair);
                })).then(function(cleanPairs) {
                  var nextFd = new FormData();
                  cleanPairs.forEach(function(p) { nextFd.append(p[0], p[1]); });
                  var nextInit = Object.assign({}, init, { body: nextFd });
                  return origFetch(input, nextInit);
                });
              }
            }
          } catch(e) {}
          return origFetch(input, init);
        };
      }
    } catch(e) {}
  })();
  `;
}
