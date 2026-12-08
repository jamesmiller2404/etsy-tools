/**
 * True 300 DPI binary header patching for JPEG (JFIF APP0) and PNG (pHYs),
 * plus DPI inspection for uploaded files.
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
 * Inspects uploaded JPEG (JFIF APP0) or PNG (pHYs) binary headers to read embedded DPI.
 * Returns null if the image does not embed DPI metadata (e.g. WebP or stripped JPEG/PNG).
 */
export async function readImageDpi(file: File): Promise<number | null> {
  try {
    // Only need the first 64 KB to inspect headers/chunks
    const slice = file.slice(0, 65536);
    const buf = await slice.arrayBuffer();
    const bytes = new Uint8Array(buf);
    const view = new DataView(buf);

    // JPEG check: FF D8
    if (bytes.length > 20 && bytes[0] === 0xff && bytes[1] === 0xd8) {
      let offset = 2;
      while (offset + 4 < bytes.length) {
        if (bytes[offset] !== 0xff) break;
        const marker = bytes[offset + 1];
        if (marker === 0xda || marker === 0xd9) break; // SOS / EOI
        const segmentLen = view.getUint16(offset + 2, false);
        // APP0 JFIF
        if (
          marker === 0xe0 &&
          offset + 18 <= bytes.length &&
          bytes[offset + 4] === 0x4a && // J
          bytes[offset + 5] === 0x46 && // F
          bytes[offset + 6] === 0x49 && // I
          bytes[offset + 7] === 0x46    // F
        ) {
          const units = bytes[offset + 11];
          const xDensity = view.getUint16(offset + 12, false);
          if (units === 1 && xDensity > 0) return xDensity;
          if (units === 2 && xDensity > 0) return Math.round(xDensity * 2.54);
        }
        if (segmentLen < 2) break;
        offset += 2 + segmentLen;
      }
      return null;
    }

    // PNG check: 89 50 4E 47 0D 0A 1A 0A
    if (
      bytes.length > 33 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47
    ) {
      let offset = 8;
      while (offset + 12 <= bytes.length) {
        const length = view.getUint32(offset, false);
        const type = String.fromCharCode(
          bytes[offset + 4],
          bytes[offset + 5],
          bytes[offset + 6],
          bytes[offset + 7]
        );
        if (type === 'pHYs' && length === 9 && offset + 17 <= bytes.length) {
          const xPpm = view.getUint32(offset + 8, false);
          const unit = bytes[offset + 16];
          if (unit === 1 && xPpm > 0) {
            return Math.round(xPpm * 0.0254);
          }
          return null;
        }
        if (type === 'IDAT' || type === 'IEND') break;
        offset += 12 + length;
      }
      return null;
    }

    return null;
  } catch {
    return null;
  }
}
