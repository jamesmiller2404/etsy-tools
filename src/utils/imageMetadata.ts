import { ArtworkMetadata } from '../types/artwork';

interface ExifInfo {
  make?: string;
  model?: string;
  software?: string;
  artist?: string;
  copyright?: string;
  dateTime?: string;
  dateTimeOriginal?: string;
  colorSpace?: string;
  hasDpi?: boolean;
}

function cleanAscii(str: string): string {
  return str.replace(/\0+$/g, '').replace(/[\x00-\x1f]/g, ' ').trim();
}

function readAsciiString(bytes: Uint8Array, start: number, len: number): string {
  const end = Math.min(bytes.length, start + len);
  let out = '';
  for (let i = start; i < end; i++) {
    const c = bytes[i];
    if (c === 0) break;
    out += String.fromCharCode(c);
  }
  return cleanAscii(out);
}

/**
 * Extracts the human-readable description ('desc' tag) from a raw ICC profile buffer.
 * Supports both ICC v2 ('desc' ASCII) and ICC v4 ('mluc' UTF-16BE).
 */
function parseIccProfileName(iccBytes: Uint8Array): string | null {
  if (iccBytes.length < 132) return null;
  const view = new DataView(iccBytes.buffer, iccBytes.byteOffset, iccBytes.byteLength);
  const tagCount = view.getUint32(128, false);
  if (tagCount <= 0 || tagCount > 256) return null;

  for (let i = 0; i < tagCount; i++) {
    const entryOffset = 132 + i * 12;
    if (entryOffset + 12 > iccBytes.length) break;
    const sig = String.fromCharCode(
      iccBytes[entryOffset],
      iccBytes[entryOffset + 1],
      iccBytes[entryOffset + 2],
      iccBytes[entryOffset + 3]
    );
    if (sig !== 'desc') continue;

    const offset = view.getUint32(entryOffset + 4, false);
    const size = view.getUint32(entryOffset + 8, false);
    if (offset + 12 > iccBytes.length || size < 12) return null;

    const typeSig = String.fromCharCode(
      iccBytes[offset],
      iccBytes[offset + 1],
      iccBytes[offset + 2],
      iccBytes[offset + 3]
    );

    // ICC v2 'desc': 4-byte sig, 4-byte reserved, 4-byte ASCII length, ASCII string
    if (typeSig === 'desc' && offset + 12 <= iccBytes.length) {
      const asciiLen = view.getUint32(offset + 8, false);
      if (asciiLen > 0 && asciiLen < 256 && offset + 12 + asciiLen <= iccBytes.length) {
        const name = readAsciiString(iccBytes, offset + 12, asciiLen);
        if (name) return name;
      }
    }

    // ICC v4 'mluc': multi-localized Unicode (UTF-16BE)
    if (typeSig === 'mluc' && offset + 28 <= iccBytes.length) {
      const recordCount = view.getUint32(offset + 8, false);
      if (recordCount > 0) {
        const strLen = view.getUint32(offset + 20, false);
        const strOff = view.getUint32(offset + 24, false);
        const absStart = offset + strOff;
        if (strLen >= 2 && strLen < 512 && absStart + strLen <= iccBytes.length) {
          let decoded = '';
          for (let j = 0; j + 1 < strLen; j += 2) {
            const code = view.getUint16(absStart + j, false);
            if (code === 0) break;
            decoded += String.fromCharCode(code);
          }
          const clean = cleanAscii(decoded);
          if (clean) return clean;
        }
      }
    }
  }
  return null;
}

/**
 * Parses basic EXIF/TIFF IFD0 + ExifSubIFD fields from a raw TIFF buffer starting at tiffStart.
 */
function parseTiffExifInfo(bytes: Uint8Array, tiffStart: number, maxLength: number): ExifInfo {
  const info: ExifInfo = {};
  const end = Math.min(bytes.length, tiffStart + maxLength);
  if (end - tiffStart < 8) return info;

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const b0 = bytes[tiffStart];
  const b1 = bytes[tiffStart + 1];
  let littleEndian: boolean;
  if (b0 === 0x49 && b1 === 0x49) littleEndian = true;
  else if (b0 === 0x4d && b1 === 0x4d) littleEndian = false;
  else return info;

  if (view.getUint16(tiffStart + 2, littleEndian) !== 42) return info;

  const readIfdAscii = (entryOffset: number, count: number): string | null => {
    if (count <= 0 || count > 512) return null;
    if (count <= 4) {
      return readAsciiString(bytes, entryOffset + 8, count) || null;
    }
    const rel = view.getUint32(entryOffset + 8, littleEndian);
    const abs = tiffStart + rel;
    if (abs < tiffStart || abs + count > end) return null;
    return readAsciiString(bytes, abs, count) || null;
  };

  const firstIfdRel = view.getUint32(tiffStart + 4, littleEndian);
  const ifd0Start = tiffStart + firstIfdRel;
  if (ifd0Start + 2 > end) return info;

  const entryCount = view.getUint16(ifd0Start, littleEndian);
  let exifSubIfdRel: number | null = null;

  for (let i = 0; i < entryCount; i++) {
    const entryOffset = ifd0Start + 2 + i * 12;
    if (entryOffset + 12 > end) break;
    const tag = view.getUint16(entryOffset, littleEndian);
    const type = view.getUint16(entryOffset + 2, littleEndian);
    const count = view.getUint32(entryOffset + 4, littleEndian);

    if (tag === 0x011a || tag === 0x011b) {
      info.hasDpi = true;
    } else if (type === 2) {
      // ASCII
      if (tag === 0x010f) info.make = readIfdAscii(entryOffset, count) ?? undefined;
      else if (tag === 0x0110) info.model = readIfdAscii(entryOffset, count) ?? undefined;
      else if (tag === 0x0131) info.software = readIfdAscii(entryOffset, count) ?? undefined;
      else if (tag === 0x0132) info.dateTime = readIfdAscii(entryOffset, count) ?? undefined;
      else if (tag === 0x013b) info.artist = readIfdAscii(entryOffset, count) ?? undefined;
      else if (tag === 0x8298) info.copyright = readIfdAscii(entryOffset, count) ?? undefined;
    } else if (tag === 0x8769 && type === 4 && count >= 1) {
      exifSubIfdRel = view.getUint32(entryOffset + 8, littleEndian);
    }
  }

  if (exifSubIfdRel !== null) {
    const subStart = tiffStart + exifSubIfdRel;
    if (subStart + 2 <= end) {
      const subCount = view.getUint16(subStart, littleEndian);
      for (let i = 0; i < subCount; i++) {
        const entryOffset = subStart + 2 + i * 12;
        if (entryOffset + 12 > end) break;
        const tag = view.getUint16(entryOffset, littleEndian);
        const type = view.getUint16(entryOffset + 2, littleEndian);
        const count = view.getUint32(entryOffset + 4, littleEndian);

        if (tag === 0x9003 && type === 2) {
          info.dateTimeOriginal = readIfdAscii(entryOffset, count) ?? undefined;
        } else if (tag === 0xa001 && type === 3 && count >= 1) {
          const cs = view.getUint16(entryOffset + 8, littleEndian);
          if (cs === 1) info.colorSpace = 'sRGB';
          else if (cs === 2) info.colorSpace = 'Adobe RGB';
          else if (cs === 65535) info.colorSpace = 'Uncalibrated';
        }
      }
    }
  }

  return info;
}

function formatCameraName(make?: string, model?: string): string | null {
  const m1 = make?.trim() ?? '';
  const m2 = model?.trim() ?? '';
  if (!m1 && !m2) return null;
  if (!m1) return m2;
  if (!m2) return m1;
  if (m2.toLowerCase().startsWith(m1.toLowerCase())) return m2;
  return `${m1} ${m2}`;
}

function formatExifDate(raw?: string): string | null {
  if (!raw) return null;
  // Standard EXIF format: "YYYY:MM:DD HH:MM:SS"
  const m = raw.match(/^(\d{4}):(\d{2}):(\d{2})(?:\s+(\d{2}:\d{2}(?::\d{2})?))?/);
  if (m) {
    return m[4] ? `${m[1]}-${m[2]}-${m[3]} ${m[4]}` : `${m[1]}-${m[2]}-${m[3]}`;
  }
  return raw;
}

async function inspectJpegMetadata(file: File, base: ArtworkMetadata): Promise<ArtworkMetadata> {
  const buf = await file.slice(0, Math.min(file.size, 4 * 1024 * 1024)).arrayBuffer();
  const bytes = new Uint8Array(buf);
  const view = new DataView(buf);

  let exif: ExifInfo = {};
  let hasJfifDpi = false;
  let hasApp13 = false;
  let hasXmpDpi = false;
  const iccChunks: Map<number, Uint8Array> = new Map();
  let iccTotalChunks = 0;

  let offset = 2;
  while (offset + 4 <= bytes.length) {
    if (bytes[offset] !== 0xff) break;
    while (offset < bytes.length && bytes[offset] === 0xff) offset++;
    if (offset >= bytes.length) break;

    const marker = bytes[offset];
    offset++;
    if (marker === 0xda || marker === 0xd9) break;
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) continue;

    if (offset + 2 > bytes.length) break;
    const segmentLen = view.getUint16(offset, false);
    if (segmentLen < 2) break;

    const dataStart = offset + 2;
    const segEnd = Math.min(bytes.length, offset + segmentLen);

    // SOF0 (Baseline), SOF1 (Extended), SOF2 (Progressive)
    if ((marker === 0xc0 || marker === 0xc1 || marker === 0xc2) && dataStart + 6 <= segEnd) {
      base.bitDepth = bytes[dataStart];
      const comps = bytes[dataStart + 5];
      base.encoding = marker === 0xc2 ? 'Progressive JPEG' : 'Baseline JPEG';
      if (comps === 1) base.colorMode = 'Grayscale';
      else if (comps === 3) base.colorMode = 'RGB';
      else if (comps === 4) {
        base.colorMode = 'CMYK';
        base.isCmyk = true;
      }
    }

    // APP0 JFIF
    if (
      marker === 0xe0 &&
      dataStart + 14 <= segEnd &&
      bytes[dataStart] === 0x4a &&
      bytes[dataStart + 1] === 0x46 &&
      bytes[dataStart + 2] === 0x49 &&
      bytes[dataStart + 3] === 0x46 &&
      bytes[dataStart + 4] === 0x00
    ) {
      const units = bytes[dataStart + 7];
      const xDensity = view.getUint16(dataStart + 8, false);
      if ((units === 1 || units === 2) && xDensity > 0) hasJfifDpi = true;
    }

    // APP1 EXIF or XMP
    if (marker === 0xe1 && dataStart + 6 <= segEnd) {
      const isExif =
        bytes[dataStart] === 0x45 &&
        bytes[dataStart + 1] === 0x78 &&
        bytes[dataStart + 2] === 0x69 &&
        bytes[dataStart + 3] === 0x66 &&
        bytes[dataStart + 4] === 0x00 &&
        bytes[dataStart + 5] === 0x00;
      if (isExif) {
        exif = parseTiffExifInfo(bytes, dataStart + 6, segEnd - (dataStart + 6));
      } else if (segEnd - dataStart > 29) {
        const hdr = readAsciiString(bytes, dataStart, 29);
        if (hdr.startsWith('http://ns.adobe.com/xap/1.0/')) {
          const text = new TextDecoder('utf-8', { fatal: false }).decode(
            bytes.subarray(dataStart + 29, segEnd)
          );
          if (text.includes('XResolution')) hasXmpDpi = true;
        }
      }
    }

    // APP2 ICC_PROFILE
    if (marker === 0xe2 && dataStart + 14 <= segEnd) {
      const sig = readAsciiString(bytes, dataStart, 12);
      if (sig === 'ICC_PROFILE') {
        const seqNo = bytes[dataStart + 12];
        const total = bytes[dataStart + 13];
        if (seqNo >= 1 && total >= 1 && total <= 32) {
          iccTotalChunks = total;
          iccChunks.set(seqNo, bytes.subarray(dataStart + 14, segEnd));
        }
      }
    }

    // APP13 Photoshop
    if (marker === 0xed && dataStart + 14 <= segEnd) {
      const sig = readAsciiString(bytes, dataStart, 14);
      if (sig.startsWith('Photoshop 3.0')) hasApp13 = true;
    }

    offset += segmentLen;
  }

  // Reassemble ICC profile if chunks are present
  let iccName: string | null = null;
  if (iccTotalChunks > 0 && iccChunks.size > 0) {
    let totalLen = 0;
    for (let i = 1; i <= iccTotalChunks; i++) {
      const chunk = iccChunks.get(i);
      if (!chunk) break;
      totalLen += chunk.length;
    }
    if (totalLen >= 132) {
      const merged = new Uint8Array(totalLen);
      let pos = 0;
      for (let i = 1; i <= iccTotalChunks; i++) {
        const chunk = iccChunks.get(i);
        if (!chunk) break;
        merged.set(chunk, pos);
        pos += chunk.length;
      }
      iccName = parseIccProfileName(merged);
    }
  }

  base.colorProfile = iccName ?? exif.colorSpace ?? null;
  if (exif.hasDpi) base.dpiSource = 'EXIF';
  else if (hasApp13) base.dpiSource = 'Photoshop APP13';
  else if (hasJfifDpi) base.dpiSource = 'JFIF';
  else if (hasXmpDpi) base.dpiSource = 'XMP';

  base.software = exif.software ?? null;
  base.camera = formatCameraName(exif.make, exif.model);
  base.dateTaken = formatExifDate(exif.dateTimeOriginal ?? exif.dateTime);
  base.artist = exif.artist ?? null;
  base.copyright = exif.copyright ?? null;

  return base;
}

async function inspectPngMetadata(file: File, base: ArtworkMetadata): Promise<ArtworkMetadata> {
  let exif: ExifInfo = {};
  let hasPhys = false;
  let hasSrgb = false;
  let iccName: string | null = null;
  const textMeta: Record<string, string> = {};

  let offset = 8;
  while (offset + 8 <= file.size) {
    const headerBuf = await file.slice(offset, offset + 8).arrayBuffer();
    if (headerBuf.byteLength < 8) break;
    const headerView = new DataView(headerBuf);
    const headerBytes = new Uint8Array(headerBuf);
    const length = headerView.getUint32(0, false);
    const type = String.fromCharCode(
      headerBytes[4],
      headerBytes[5],
      headerBytes[6],
      headerBytes[7]
    );
    const dataStart = offset + 8;
    const nextOffset = dataStart + length + 4;
    if (nextOffset > file.size) break;

    if (type === 'IHDR' && length >= 13) {
      const ihdr = new Uint8Array(await file.slice(dataStart, dataStart + 13).arrayBuffer());
      base.bitDepth = ihdr[8];
      const colorType = ihdr[9];
      const interlace = ihdr[12];
      base.encoding = interlace === 1 ? 'Interlaced PNG (Lossless)' : 'Lossless PNG';
      const colorTypeMap: Record<number, string> = {
        0: 'Grayscale',
        2: 'RGB',
        3: 'Indexed Palette',
        4: 'Grayscale + Alpha',
        6: 'RGBA',
      };
      base.colorMode = colorTypeMap[colorType] ?? null;
    } else if (type === 'pHYs' && length === 9) {
      const phys = new Uint8Array(await file.slice(dataStart, dataStart + 9).arrayBuffer());
      const physView = new DataView(phys.buffer);
      if (phys[8] === 1 && physView.getUint32(0, false) > 0) hasPhys = true;
    } else if (type === 'sRGB') {
      hasSrgb = true;
    } else if (type === 'iCCP' && length > 2 && length <= 2 * 1024 * 1024) {
      const chunk = new Uint8Array(
        await file.slice(dataStart, dataStart + Math.min(length, 128)).arrayBuffer()
      );
      const name = readAsciiString(chunk, 0, Math.min(chunk.length, 80));
      if (name) iccName = name;
    } else if (type === 'eXIf' && length >= 8 && length <= 2 * 1024 * 1024) {
      const chunk = new Uint8Array(await file.slice(dataStart, dataStart + length).arrayBuffer());
      const tiffStart =
        chunk[0] === 0x45 && chunk[1] === 0x78 && chunk[2] === 0x69 && chunk[3] === 0x66 ? 6 : 0;
      exif = parseTiffExifInfo(chunk, tiffStart, chunk.length - tiffStart);
    } else if (type === 'tEXt' && length > 2 && length <= 64 * 1024) {
      const chunk = new Uint8Array(await file.slice(dataStart, dataStart + length).arrayBuffer());
      const nullIdx = chunk.indexOf(0);
      if (nullIdx > 0 && nullIdx < 80) {
        const key = readAsciiString(chunk, 0, nullIdx).toLowerCase();
        const val = cleanAscii(
          new TextDecoder('latin1').decode(chunk.subarray(nullIdx + 1))
        ).slice(0, 120);
        if (val && !textMeta[key]) textMeta[key] = val;
      }
    } else if (type === 'iTXt' && length > 5 && length <= 64 * 1024) {
      const chunk = new Uint8Array(await file.slice(dataStart, dataStart + length).arrayBuffer());
      const nullIdx = chunk.indexOf(0);
      if (nullIdx > 0 && nullIdx < 80 && chunk[nullIdx + 1] === 0) {
        // Uncompressed iTXt: key\0 compressionFlag(0) compressionMethod(0) lang\0 translatedKey\0 text
        const key = readAsciiString(chunk, 0, nullIdx).toLowerCase();
        const langEnd = chunk.indexOf(0, nullIdx + 3);
        const transEnd = langEnd >= 0 ? chunk.indexOf(0, langEnd + 1) : -1;
        if (transEnd >= 0 && transEnd + 1 < chunk.length) {
          const val = cleanAscii(
            new TextDecoder('utf-8', { fatal: false }).decode(chunk.subarray(transEnd + 1))
          ).slice(0, 120);
          if (val && !textMeta[key]) textMeta[key] = val;
        }
      }
    } else if (type === 'IEND') {
      break;
    }

    offset = nextOffset;
  }

  base.colorProfile = iccName ?? (hasSrgb ? 'sRGB' : exif.colorSpace ?? null);
  if (hasPhys) base.dpiSource = 'PNG pHYs';
  else if (exif.hasDpi) base.dpiSource = 'PNG eXIf';

  base.software = exif.software ?? textMeta['software'] ?? textMeta['source'] ?? null;
  base.camera = formatCameraName(exif.make, exif.model);
  base.dateTaken = formatExifDate(exif.dateTimeOriginal ?? exif.dateTime) ?? textMeta['creation time'] ?? null;
  base.artist = exif.artist ?? textMeta['author'] ?? null;
  base.copyright = exif.copyright ?? textMeta['copyright'] ?? null;

  return base;
}

async function inspectWebpMetadata(file: File, base: ArtworkMetadata): Promise<ArtworkMetadata> {
  let exif: ExifInfo = {};
  let iccName: string | null = null;
  let offset = 12;

  while (offset + 8 <= file.size) {
    const headerBuf = await file.slice(offset, offset + 8).arrayBuffer();
    if (headerBuf.byteLength < 8) break;
    const headerView = new DataView(headerBuf);
    const headerBytes = new Uint8Array(headerBuf);
    const fourcc = String.fromCharCode(
      headerBytes[0],
      headerBytes[1],
      headerBytes[2],
      headerBytes[3]
    );
    const size = headerView.getUint32(4, true);
    const dataStart = offset + 8;

    if (fourcc === 'VP8 ') {
      base.encoding = 'Lossy WebP';
      base.bitDepth = 8;
      base.colorMode = 'RGB';
    } else if (fourcc === 'VP8L') {
      base.encoding = 'Lossless WebP';
      base.bitDepth = 8;
      base.colorMode = 'RGBA';
    } else if (fourcc === 'VP8X' && size >= 4) {
      const flags = new Uint8Array(await file.slice(dataStart, dataStart + 1).arrayBuffer())[0];
      const hasAlpha = Boolean(flags & 0x10);
      base.bitDepth = 8;
      base.colorMode = hasAlpha ? 'RGBA' : 'RGB';
    } else if (fourcc === 'ICCP' && size >= 132 && size <= 2 * 1024 * 1024) {
      const chunk = new Uint8Array(
        await file.slice(dataStart, Math.min(file.size, dataStart + size)).arrayBuffer()
      );
      iccName = parseIccProfileName(chunk);
    } else if (fourcc === 'EXIF' && size >= 8 && size <= 2 * 1024 * 1024) {
      const chunk = new Uint8Array(
        await file.slice(dataStart, Math.min(file.size, dataStart + size)).arrayBuffer()
      );
      const tiffStart =
        chunk[0] === 0x45 && chunk[1] === 0x78 && chunk[2] === 0x69 && chunk[3] === 0x66 ? 6 : 0;
      exif = parseTiffExifInfo(chunk, tiffStart, chunk.length - tiffStart);
    }

    offset = dataStart + size + (size % 2);
  }

  base.colorProfile = iccName ?? exif.colorSpace ?? null;
  if (exif.hasDpi) base.dpiSource = 'WebP EXIF';
  base.software = exif.software ?? null;
  base.camera = formatCameraName(exif.make, exif.model);
  base.dateTaken = formatExifDate(exif.dateTimeOriginal ?? exif.dateTime);
  base.artist = exif.artist ?? null;
  base.copyright = exif.copyright ?? null;

  return base;
}

/**
 * Inspects an uploaded image's binary headers (JPEG, PNG, WebP, GIF) to extract
 * format, encoding, bit depth, color mode, ICC color profile, DPI source, and EXIF tags.
 */
export async function readImageMetadata(file: File): Promise<ArtworkMetadata> {
  const mime = file.type.toLowerCase();
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';

  const formatLabel =
    mime === 'image/jpeg' || ext === 'jpg' || ext === 'jpeg'
      ? 'JPEG'
      : mime === 'image/png' || ext === 'png'
        ? 'PNG'
        : mime === 'image/webp' || ext === 'webp'
          ? 'WebP'
          : mime === 'image/gif' || ext === 'gif'
            ? 'GIF'
            : ext ? ext.toUpperCase() : 'Image';

  const base: ArtworkMetadata = {
    formatLabel,
    encoding: formatLabel === 'GIF' ? 'Indexed GIF' : null,
    bitDepth: formatLabel === 'GIF' ? 8 : null,
    colorMode: formatLabel === 'GIF' ? 'Indexed' : null,
    colorProfile: null,
    isCmyk: false,
    dpiSource: null,
    lastModified: file.lastModified > 0 ? file.lastModified : null,
    software: null,
    camera: null,
    dateTaken: null,
    artist: null,
    copyright: null,
  };

  try {
    if (file.size < 12) return base;
    const magic = new Uint8Array(await file.slice(0, 12).arrayBuffer());

    // JPEG: FF D8
    if (magic[0] === 0xff && magic[1] === 0xd8) {
      base.formatLabel = 'JPEG';
      return await inspectJpegMetadata(file, base);
    }

    // PNG: 89 50 4E 47
    if (magic[0] === 0x89 && magic[1] === 0x50 && magic[2] === 0x4e && magic[3] === 0x47) {
      base.formatLabel = 'PNG';
      return await inspectPngMetadata(file, base);
    }

    // WebP: RIFF....WEBP
    if (
      magic[0] === 0x52 &&
      magic[1] === 0x49 &&
      magic[2] === 0x46 &&
      magic[3] === 0x46 &&
      magic[8] === 0x57 &&
      magic[9] === 0x45 &&
      magic[10] === 0x42 &&
      magic[11] === 0x50
    ) {
      base.formatLabel = 'WebP';
      return await inspectWebpMetadata(file, base);
    }
  } catch {
    // Fallback cleanly to basic file metadata if binary parsing fails
  }

  return base;
}

function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

const KNOWN_RATIOS: ReadonlyArray<{ label: string; value: number }> = [
  { label: '1:1', value: 1 },
  { label: '2:3', value: 2 / 3 },
  { label: '3:2', value: 3 / 2 },
  { label: '3:4', value: 3 / 4 },
  { label: '4:3', value: 4 / 3 },
  { label: '4:5', value: 4 / 5 },
  { label: '5:4', value: 5 / 4 },
  { label: '5:7', value: 5 / 7 },
  { label: '7:5', value: 7 / 5 },
  { label: '11:14', value: 11 / 14 },
  { label: '14:11', value: 14 / 11 },
  { label: 'ISO A', value: 1 / Math.SQRT2 },
  { label: 'ISO A', value: Math.SQRT2 },
  { label: '16:9', value: 16 / 9 },
  { label: '9:16', value: 9 / 16 },
];

/** Formats an image's aspect ratio cleanly (e.g. "2:3", "4:5", "ISO A (0.71:1)", or "1.62:1"). */
export function formatAspectRatioSummary(width: number, height: number): string {
  if (!width || !height) return '—';
  const ratio = width / height;

  // Exact simplified integer ratio if small and clean (e.g. 2:3, 4:5, 16:9)
  const d = gcd(width, height);
  const rw = Math.round(width / d);
  const rh = Math.round(height / d);
  if (rw <= 20 && rh <= 20) {
    return `${rw}:${rh}`;
  }

  // Otherwise match closest standard print/screen ratio within 1.5%
  for (const known of KNOWN_RATIOS) {
    if (Math.abs(ratio - known.value) / known.value <= 0.015) {
      return `~${known.label}`;
    }
  }

  return ratio >= 1 ? `${ratio.toFixed(2)}:1` : `1:${(1 / ratio).toFixed(2)}`;
}
