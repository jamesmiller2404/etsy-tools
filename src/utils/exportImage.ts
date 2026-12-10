import { setJpegDpi, setPngDpi } from './dpi';

export interface CropBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface FocalPoint {
  /** Normalized horizontal focus [0..1] */
  x: number;
  /** Normalized vertical focus [0..1] */
  y: number;
}

export interface ExportJpegOptions {
  dpi?: number;
  maxSizeMB?: number;
  bgColor?: string | null;
}

export interface ExportUnderLimitOptions extends ExportJpegOptions {
  enforceLimit?: boolean;
  format?: 'jpeg' | 'png';
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  type: string,
  quality?: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Canvas export failed'))),
      type,
      quality
    );
  });
}

/**
 * Computes a crop box matching `targetAspect` inside `imgWidth x imgHeight`,
 * scaled by `cropFraction` (1 = largest fit, <1 = zoomed in), centered on `focal`
 * (default 0.5, 0.5) and clamped cleanly within the source image bounds.
 */
export function computeSyncedCropBox(
  imgWidth: number,
  imgHeight: number,
  targetAspect: number,
  focal: FocalPoint = { x: 0.5, y: 0.5 },
  cropFraction = 1
): CropBox {
  const imgAspect = imgWidth / imgHeight;
  let maxWidth: number;
  let maxHeight: number;

  if (imgAspect > targetAspect) {
    maxHeight = imgHeight;
    maxWidth = maxHeight * targetAspect;
  } else {
    maxWidth = imgWidth;
    maxHeight = maxWidth / targetAspect;
  }

  const clampedFraction = Math.max(0.05, Math.min(1, cropFraction));
  const width = maxWidth * clampedFraction;
  const height = maxHeight * clampedFraction;

  const centerX = focal.x * imgWidth;
  const centerY = focal.y * imgHeight;

  const x = Math.max(0, Math.min(imgWidth - width, centerX - width / 2));
  const y = Math.max(0, Math.min(imgHeight - height, centerY - height / 2));

  return { x, y, width, height };
}

/**
 * Extracts a normalized focal point [0..1, 0..1] from a CropBox relative to the source image.
 */
export function extractFocalPoint(
  crop: CropBox,
  imgWidth: number,
  imgHeight: number
): FocalPoint {
  const cx = (crop.x + crop.width / 2) / imgWidth;
  const cy = (crop.y + crop.height / 2) / imgHeight;
  return {
    x: Math.max(0, Math.min(1, cx)),
    y: Math.max(0, Math.min(1, cy)),
  };
}

/**
 * Renders `crop` onto a canvas of `targetWidth x targetHeight` with `bgColor` flattening.
 * Safely handles crops that extend beyond source image boundaries (e.g. zoomed-out banners).
 */
export function renderCropToCanvas(
  img: HTMLImageElement,
  crop: CropBox,
  targetWidth: number,
  targetHeight: number,
  bgColor: string | null = '#FFFFFF'
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D context unavailable');

  // Optionally flatten transparent pixels onto bgColor (pass null to preserve PNG transparency)
  if (bgColor) {
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, targetWidth, targetHeight);
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  const natW = img.naturalWidth || img.width;
  const natH = img.naturalHeight || img.height;

  // Compute safe intersection with source image bounds so zoomed-out crops pad cleanly
  const srcLeft = Math.max(0, crop.x);
  const srcTop = Math.max(0, crop.y);
  const srcRight = Math.min(natW, crop.x + crop.width);
  const srcBottom = Math.min(natH, crop.y + crop.height);

  const srcW = srcRight - srcLeft;
  const srcH = srcBottom - srcTop;

  if (srcW > 0 && srcH > 0 && crop.width > 0 && crop.height > 0) {
    const scaleX = targetWidth / crop.width;
    const scaleY = targetHeight / crop.height;
    const dstX = (srcLeft - crop.x) * scaleX;
    const dstY = (srcTop - crop.y) * scaleY;
    const dstW = srcW * scaleX;
    const dstH = srcH * scaleY;

    ctx.drawImage(img, srcLeft, srcTop, srcW, srcH, dstX, dstY, dstW, dstH);
  }

  return canvas;
}

/**
 * Renders a crop to exact pixel dimensions, flattens transparency onto bgColor,
 * injects DPI metadata, and binary-searches JPEG quality to stay under maxSizeMB.
 */
export async function exportEtsyJpeg(
  img: HTMLImageElement,
  crop: CropBox,
  targetWidth: number,
  targetHeight: number,
  options: ExportJpegOptions = {}
): Promise<Blob> {
  const { dpi = 300, maxSizeMB = 20, bgColor = '#FFFFFF' } = options;

  const canvas = renderCropToCanvas(img, crop, targetWidth, targetHeight, bgColor);
  const maxBytes = maxSizeMB * 1024 * 1024 * 0.96; // 4% safety margin

  // Fast path: try high quality first
  let bestBlob = await canvasToBlob(canvas, 'image/jpeg', 0.94);
  if (bestBlob.size <= maxBytes) {
    return setJpegDpi(bestBlob, dpi);
  }

  // Binary search quality between 0.45 and 0.92
  let low = 0.45;
  let high = 0.92;
  let foundUnderLimit = false;
  for (let i = 0; i < 6; i++) {
    const mid = (low + high) / 2;
    const candidate = await canvasToBlob(canvas, 'image/jpeg', mid);
    if (candidate.size <= maxBytes) {
      bestBlob = candidate;
      foundUnderLimit = true;
      low = mid;
    } else {
      high = mid;
    }
  }

  // Safety fallback for extremely noisy/detailed images that exceed maxBytes even at 0.45
  if (!foundUnderLimit) {
    for (const q of [0.42, 0.35, 0.28, 0.2]) {
      const candidate = await canvasToBlob(canvas, 'image/jpeg', q);
      bestBlob = candidate;
      if (candidate.size <= maxBytes) break;
    }
  }

  return setJpegDpi(bestBlob, dpi);
}

/**
 * Exports a crop respecting the Etsy size-limit toggle (or lossless PNG / high-quality JPEG).
 */
export async function exportUnderSizeLimit(
  img: HTMLImageElement,
  crop: CropBox,
  targetWidth: number,
  targetHeight: number,
  options: ExportUnderLimitOptions = {}
): Promise<Blob> {
  const {
    dpi = 300,
    maxSizeMB = 20,
    bgColor = '#FFFFFF',
    enforceLimit = true,
    format = 'jpeg',
  } = options;

  if (format === 'png') {
    const canvas = renderCropToCanvas(img, crop, targetWidth, targetHeight, bgColor);
    const pngBlob = await canvasToBlob(canvas, 'image/png');
    return setPngDpi(pngBlob, dpi);
  }

  if (!enforceLimit) {
    const canvas = renderCropToCanvas(img, crop, targetWidth, targetHeight, bgColor);
    const jpegBlob = await canvasToBlob(canvas, 'image/jpeg', 0.95);
    return setJpegDpi(jpegBlob, dpi);
  }

  return exportEtsyJpeg(img, crop, targetWidth, targetHeight, { dpi, maxSizeMB, bgColor });
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export const MAX_BASE_FILENAME_LENGTH = 36;

export function sanitizeBaseName(
  filename: string,
  maxLength = MAX_BASE_FILENAME_LENGTH
): string {
  const withoutExt = filename.replace(/\.[^/.]+$/, '');
  const cleaned = withoutExt
    .trim()
    .replace(/[^a-zA-Z0-9-_]+/g, '_')
    .replace(/_+/g, '_')
    .replace(/^[-_]+|[-_]+$/g, '');
  const truncated = cleaned.slice(0, maxLength).replace(/[-_]+$/g, '');
  return truncated || 'artwork';
}

export function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
