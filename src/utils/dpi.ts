/**
 * True 300 DPI binary header patching for JPEG (JFIF APP0) and PNG (pHYs),
 * plus comprehensive DPI inspection for uploaded JPEG, PNG, and WebP files
 * (supports JFIF APP0, EXIF APP1, Photoshop APP13, PNG pHYs/eXIf/XMP, and WebP EXIF).
 */

export async function setJpegDpi(blob: Blob, dpi = 300): Promise<Blob> {
  const bytes = new Uint8Array(await blob.arrayBuffer());

  // Verify JPEG SOI (FF D8) and JFIF APP0 (FF E0)
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff && bytes[3] === 0xe0) {
    bytes[13] = 1; // 1 = dots per inch
    bytes[14] = (dpi >> 8) & 0xff;
    bytes[15] = dpi & 0xff;
    bytes[16] = (dpi >> 8) & 0xff;
    bytes[17] = dpi & 0xff;
    return new Blob([bytes], { type: 'image/jpeg' });
  }

  // Fallback: if browser produced a JPEG without a leading JFIF APP0 segment, insert one after SOI
  if (bytes[0] === 0xff && bytes[1] === 0xd8) {
    const jfif = new Uint8Array([
      0xff, 0xe0,             // APP0 marker
      0x00, 0x10,             // Length = 16
      0x4a, 0x46, 0x49, 0x46, 0x00, // "JFIF\0"
      0x01, 0x01,             // Version 1.1
      0x01,                   // Density units: 1 = dots per inch
      (dpi >> 8) & 0xff, dpi & 0xff, // Xdensity
      (dpi >> 8) & 0xff, dpi & 0xff, // Ydensity
      0x00, 0x00,             // No thumbnail
    ]);
    const out = new Uint8Array(bytes.length + jfif.length);
    out.set(bytes.subarray(0, 2), 0);
    out.set(jfif, 2);
    out.set(bytes.subarray(2), 2 + jfif.length);
    return new Blob([out], { type: 'image/jpeg' });
  }

  return new Blob([bytes], { type: 'image/jpeg' });
}

const crcTable = new Uint32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = crcTable[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export async function setPngDpi(blob: Blob, dpi = 300): Promise<Blob> {
  const ppm = Math.round(dpi / 0.0254); // 300 DPI -> 11811 px/m
  const orig = new Uint8Array(await blob.arrayBuffer());

  const phys = new Uint8Array(21);
  const view = new DataView(phys.buffer);
  view.setUint32(0, 9);
  phys.set([0x70, 0x48, 0x59, 0x73], 4); // "pHYs"
  view.setUint32(8, ppm);
  view.setUint32(12, ppm);
  phys[16] = 1; // meters
  view.setUint32(17, crc32(phys.subarray(4, 17)));

  const out = new Uint8Array(orig.length + phys.length);
  out.set(orig.subarray(0, 33), 0);
  out.set(phys, 33);
  out.set(orig.subarray(33), 33 + phys.length);

  return new Blob([out], { type: 'image/png' });
}

/**
 * Parses a raw TIFF/EXIF header (starting at "II" or "MM") to extract DPI
 * from IFD0 XResolution (0x011A), YResolution (0x011B), and ResolutionUnit (0x0128).
 */
function parseTiffDpi(bytes: Uint8Array, tiffStart: number, maxLength: number): number | null {
  const end = Math.min(bytes.length, tiffStart + maxLength);
  if (end - tiffStart < 8) return null;

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const b0 = bytes[tiffStart];
  const b1 = bytes[tiffStart + 1];
  let littleEndian: boolean;
  if (b0 === 0x49 && b1 === 0x49) {
    littleEndian = true; // "II" Intel
  } else if (b0 === 0x4d && b1 === 0x4d) {
    littleEndian = false; // "MM" Motorola
  } else {
    return null;
  }

  // Verify TIFF magic number 42 (0x002A)
  if (view.getUint16(tiffStart + 2, littleEndian) !== 42) return null;

  const firstIfdRel = view.getUint32(tiffStart + 4, littleEndian);
  const ifdStart = tiffStart + firstIfdRel;
  if (ifdStart + 2 > end) return null;

  const entryCount = view.getUint16(ifdStart, littleEndian);
  let xRes: number | null = null;
  let yRes: number | null = null;
  let unit = 2; // EXIF default: 2 = inches

  for (let i = 0; i < entryCount; i++) {
    const entryOffset = ifdStart + 2 + i * 12;
    if (entryOffset + 12 > end) break;

    const tag = view.getUint16(entryOffset, littleEndian);
    const type = view.getUint16(entryOffset + 2, littleEndian);
    const count = view.getUint32(entryOffset + 4, littleEndian);

    if ((tag === 0x011a || tag === 0x011b) && type === 5 && count >= 1) {
      // RATIONAL: two 32-bit unsigned ints at valueOffset
      const valueRel = view.getUint32(entryOffset + 8, littleEndian);
      const valOffset = tiffStart + valueRel;
      if (valOffset + 8 <= end) {
        const num = view.getUint32(valOffset, littleEndian);
        const den = view.getUint32(valOffset + 4, littleEndian);
        if (den > 0 && num > 0) {
          const val = num / den;
          if (tag === 0x011a) xRes = val;
          else yRes = val;
        }
      }
    } else if (tag === 0x0128 && (type === 3 || type === 4) && count >= 1) {
      // ResolutionUnit: 2 = inches, 3 = centimeters
      unit =
        type === 3
          ? view.getUint16(entryOffset + 8, littleEndian)
          : view.getUint32(entryOffset + 8, littleEndian);
    }
  }

  const res = xRes ?? yRes;
  if (res === null || res <= 0) return null;
  if (unit === 3) return Math.round(res * 2.54);
  if (unit === 2) return Math.round(res);
  return null;
}

/**
 * Parses Photoshop APP13 ("Photoshop 3.0\0") 8BIM resource 0x03ED (ResolutionInfo).
 */
function parsePhotoshopApp13Dpi(
  bytes: Uint8Array,
  segStart: number,
  segEnd: number
): number | null {
  const sig = 'Photoshop 3.0\0';
  if (segStart + sig.length > segEnd) return null;
  for (let i = 0; i < sig.length; i++) {
    if (bytes[segStart + i] !== sig.charCodeAt(i)) return null;
  }

  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let pos = segStart + sig.length;

  while (pos + 12 <= segEnd) {
    // Expect "8BIM"
    if (
      bytes[pos] !== 0x38 ||
      bytes[pos + 1] !== 0x42 ||
      bytes[pos + 2] !== 0x49 ||
      bytes[pos + 3] !== 0x4d
    ) {
      break;
    }
    const resourceId = view.getUint16(pos + 4, false);
    const nameLen = bytes[pos + 6];
    // Pascal string padded to even length (including length byte)
    const paddedNameLen = nameLen + 1 + ((nameLen + 1) % 2);
    const sizePos = pos + 6 + paddedNameLen;
    if (sizePos + 4 > segEnd) break;

    const dataSize = view.getUint32(sizePos, false);
    const dataPos = sizePos + 4;
    if (dataPos + dataSize > segEnd) break;

    if (resourceId === 0x03ed && dataSize >= 8) {
      // hRes is 16.16 fixed-point pixels/inch; hResUnit: 1 = px/in, 2 = px/cm
      const hResFixed = view.getUint32(dataPos, false);
      const hResUnit = view.getUint16(dataPos + 4, false);
      const dpi = hResFixed / 65536;
      if (dpi > 0 && (hResUnit === 1 || hResUnit === 2)) {
        return Math.round(dpi);
      }
    }

    pos = dataPos + dataSize + (dataSize % 2);
  }

  return null;
}

/**
 * Extracts DPI from embedded XMP XML text (e.g. tiff:XResolution="300/1" or "300").
 */
function parseXmpDpi(text: string): number | null {
  const resMatch =
    text.match(/tiff:XResolution=["']([^"']+)["']/i) ??
    text.match(/<tiff:XResolution>\s*([^<\s]+)\s*<\/tiff:XResolution>/i);
  if (!resMatch) return null;

  const rawVal = resMatch[1].trim();
  let res: number;
  if (rawVal.includes('/')) {
    const [nStr, dStr] = rawVal.split('/');
    const n = Number(nStr);
    const d = Number(dStr);
    if (!Number.isFinite(n) || !Number.isFinite(d) || d <= 0) return null;
    res = n / d;
  } else {
    res = Number(rawVal);
  }
  if (!Number.isFinite(res) || res <= 0) return null;

  const unitMatch =
    text.match(/tiff:ResolutionUnit=["'](\d+)["']/i) ??
    text.match(/<tiff:ResolutionUnit>\s*(\d+)\s*<\/tiff:ResolutionUnit>/i);
  const unit = unitMatch ? Number(unitMatch[1]) : 2;
  if (unit === 3) return Math.round(res * 2.54);
  return Math.round(res);
}

async function readJpegDpi(file: Blob): Promise<number | null> {
  // Scan up to first 4 MB (covers large ICC profiles / XMP packets before EXIF)
  const buf = await file.slice(0, Math.min(file.size, 4 * 1024 * 1024)).arrayBuffer();
  const bytes = new Uint8Array(buf);
  const view = new DataView(buf);

  let jfifDpi: number | null = null;
  let exifDpi: number | null = null;
  let app13Dpi: number | null = null;
  let xmpDpi: number | null = null;

  let offset = 2;
  while (offset + 4 <= bytes.length) {
    // Skip any 0xFF fill bytes
    if (bytes[offset] !== 0xff) break;
    while (offset < bytes.length && bytes[offset] === 0xff) offset++;
    if (offset >= bytes.length) break;

    const marker = bytes[offset];
    offset++;

    // Start of Scan (0xDA) or End of Image (0xD9) -> metadata headers finished
    if (marker === 0xda || marker === 0xd9) break;
    // Standalone markers without length
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) continue;

    if (offset + 2 > bytes.length) break;
    const segmentLen = view.getUint16(offset, false);
    if (segmentLen < 2) break;

    const dataStart = offset + 2;
    const segEnd = Math.min(bytes.length, offset + segmentLen);

    // APP0 JFIF
    if (
      marker === 0xe0 &&
      dataStart + 14 <= segEnd &&
      bytes[dataStart] === 0x4a && // J
      bytes[dataStart + 1] === 0x46 && // F
      bytes[dataStart + 2] === 0x49 && // I
      bytes[dataStart + 3] === 0x46 && // F
      bytes[dataStart + 4] === 0x00
    ) {
      const units = bytes[dataStart + 7];
      const xDensity = view.getUint16(dataStart + 8, false);
      if (units === 1 && xDensity > 0) jfifDpi = xDensity;
      else if (units === 2 && xDensity > 0) jfifDpi = Math.round(xDensity * 2.54);
    }

    // APP1 EXIF or XMP
    if (marker === 0xe1 && dataStart + 6 <= segEnd) {
      const isExif =
        bytes[dataStart] === 0x45 && // E
        bytes[dataStart + 1] === 0x78 && // x
        bytes[dataStart + 2] === 0x69 && // i
        bytes[dataStart + 3] === 0x66 && // f
        bytes[dataStart + 4] === 0x00 &&
        bytes[dataStart + 5] === 0x00;
      if (isExif) {
        const parsed = parseTiffDpi(bytes, dataStart + 6, segEnd - (dataStart + 6));
        if (parsed !== null) exifDpi = parsed;
      } else if (xmpDpi === null && segEnd - dataStart > 29) {
        // Check for XMP packet ("http://ns.adobe.com/xap/1.0/\0")
        const headerText = new TextDecoder('latin1').decode(
          bytes.subarray(dataStart, Math.min(segEnd, dataStart + 32))
        );
        if (headerText.startsWith('http://ns.adobe.com/xap/1.0/')) {
          const xmpText = new TextDecoder('utf-8', { fatal: false }).decode(
            bytes.subarray(dataStart + 29, segEnd)
          );
          xmpDpi = parseXmpDpi(xmpText);
        }
      }
    }

    // APP13 Photoshop ResolutionInfo
    if (marker === 0xed && app13Dpi === null) {
      app13Dpi = parsePhotoshopApp13Dpi(bytes, dataStart, segEnd);
    }

    offset += segmentLen;
  }

  // Prefer EXIF (authoritative in Photoshop/Windows/macOS), then Photoshop APP13, JFIF, XMP
  return exifDpi ?? app13Dpi ?? jfifDpi ?? xmpDpi;
}

async function readPngDpi(file: Blob): Promise<number | null> {
  let physDpi: number | null = null;
  let exifDpi: number | null = null;
  let xmpDpi: number | null = null;

  // Walk PNG chunk headers without loading huge IDAT pixel chunks into memory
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
    const nextOffset = dataStart + length + 4; // +4 for CRC
    if (nextOffset > file.size) break;

    if (type === 'pHYs' && length === 9) {
      const chunkBuf = await file.slice(dataStart, dataStart + 9).arrayBuffer();
      const chunkView = new DataView(chunkBuf);
      const chunkBytes = new Uint8Array(chunkBuf);
      const xPpm = chunkView.getUint32(0, false);
      const unit = chunkBytes[8];
      if (unit === 1 && xPpm > 0) {
        physDpi = Math.round(xPpm * 0.0254);
      }
    } else if (type === 'eXIf' && length >= 8 && length <= 2 * 1024 * 1024) {
      const chunkBuf = await file.slice(dataStart, dataStart + length).arrayBuffer();
      const chunkBytes = new Uint8Array(chunkBuf);
      // eXIf chunk starts directly with TIFF header ("II" or "MM"), or occasionally "Exif\0\0"
      const tiffStart =
        chunkBytes[0] === 0x45 &&
        chunkBytes[1] === 0x78 &&
        chunkBytes[2] === 0x69 &&
        chunkBytes[3] === 0x66
          ? 6
          : 0;
      exifDpi = parseTiffDpi(chunkBytes, tiffStart, chunkBytes.length - tiffStart);
    } else if (
      (type === 'iTXt' || type === 'tEXt') &&
      xmpDpi === null &&
      length > 20 &&
      length <= 512 * 1024
    ) {
      const chunkBuf = await file.slice(dataStart, dataStart + length).arrayBuffer();
      const text = new TextDecoder('utf-8', { fatal: false }).decode(chunkBuf);
      if (text.includes('XResolution')) {
        xmpDpi = parseXmpDpi(text);
      }
    } else if (type === 'IEND') {
      break;
    }

    // Stop early once we have pHYs (and no need to keep scanning past IDAT if pHYs already found)
    if (physDpi !== null && type === 'IDAT') break;

    offset = nextOffset;
  }

  return physDpi ?? exifDpi ?? xmpDpi;
}

async function readWebpDpi(file: Blob): Promise<number | null> {
  let offset = 12; // Skip "RIFF" + size + "WEBP"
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
    const size = headerView.getUint32(4, true); // RIFF chunk sizes are little-endian
    const dataStart = offset + 8;

    if (fourcc === 'EXIF' && size >= 8 && size <= 2 * 1024 * 1024) {
      const chunkBuf = await file.slice(dataStart, Math.min(file.size, dataStart + size)).arrayBuffer();
      const chunkBytes = new Uint8Array(chunkBuf);
      const tiffStart =
        chunkBytes[0] === 0x45 &&
        chunkBytes[1] === 0x78 &&
        chunkBytes[2] === 0x69 &&
        chunkBytes[3] === 0x66
          ? 6
          : 0;
      const dpi = parseTiffDpi(chunkBytes, tiffStart, chunkBytes.length - tiffStart);
      if (dpi !== null) return dpi;
    }

    if (fourcc === 'XMP ' && size > 20 && size <= 512 * 1024) {
      const chunkBuf = await file.slice(dataStart, Math.min(file.size, dataStart + size)).arrayBuffer();
      const text = new TextDecoder('utf-8', { fatal: false }).decode(chunkBuf);
      const dpi = parseXmpDpi(text);
      if (dpi !== null) return dpi;
    }

    offset = dataStart + size + (size % 2);
  }
  return null;
}

/**
 * Inspects uploaded JPEG, PNG, or WebP binary headers to read embedded DPI.
 * Supports JPEG (EXIF APP1, Photoshop APP13, JFIF APP0, XMP), PNG (pHYs, eXIf, XMP), and WebP (EXIF, XMP).
 */
export async function readImageDpi(file: Blob): Promise<number | null> {
  try {
    if (file.size < 12) return null;
    const magicBuf = await file.slice(0, 12).arrayBuffer();
    const magic = new Uint8Array(magicBuf);

    // JPEG: FF D8
    if (magic[0] === 0xff && magic[1] === 0xd8) {
      return await readJpegDpi(file);
    }

    // PNG: 89 50 4E 47 0D 0A 1A 0A
    if (
      magic[0] === 0x89 &&
      magic[1] === 0x50 &&
      magic[2] === 0x4e &&
      magic[3] === 0x47
    ) {
      return await readPngDpi(file);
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
      return await readWebpDpi(file);
    }

    return null;
  } catch {
    return null;
  }
}
