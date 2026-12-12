import { UploadedArtwork } from '../types/artwork';
import { readImageDpi } from './dpi';
import { sanitizeBaseName } from './exportImage';
import { readImageMetadata } from './imageMetadata';

const MAX_PREVIEW_EDGE = 1600;

function detectAlphaCandidate(mimeType: string, filename: string): boolean {
  const lower = filename.toLowerCase();
  return (
    mimeType === 'image/png' ||
    mimeType === 'image/webp' ||
    mimeType === 'image/gif' ||
    lower.endsWith('.png') ||
    lower.endsWith('.webp')
  );
}

/**
 * Inspects decoded pixels on a lightweight canvas to verify whether an alpha-capable
 * image (PNG/WebP/GIF) actually contains any transparent or semi-transparent pixels.
 */
function detectActualTransparency(image: HTMLImageElement): boolean {
  const natW = image.naturalWidth || image.width;
  const natH = image.naturalHeight || image.height;
  if (!natW || !natH) return false;

  const maxEdge = 1024;
  const scale = Math.min(1, maxEdge / Math.max(natW, natH));
  const cw = Math.max(1, Math.round(natW * scale));
  const ch = Math.max(1, Math.round(natH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return false;

  ctx.clearRect(0, 0, cw, ch);
  ctx.drawImage(image, 0, 0, cw, ch);

  try {
    const { data } = ctx.getImageData(0, 0, cw, ch);
    for (let i = 3; i < data.length; i += 4) {
      if (data[i] < 255) return true;
    }
    return false;
  } catch {
    return false;
  }
}

async function createPreviewProxy(
  image: HTMLImageElement,
  objectUrl: string,
  hasAlphaChannel: boolean
): Promise<{ previewUrl: string; previewImage: HTMLImageElement; previewScale: number }> {
  const maxDim = Math.max(image.naturalWidth, image.naturalHeight);
  if (maxDim <= MAX_PREVIEW_EDGE) {
    return {
      previewUrl: objectUrl,
      previewImage: image,
      previewScale: 1,
    };
  }

  const previewScale = MAX_PREVIEW_EDGE / maxDim;
  const previewW = Math.max(1, Math.round(image.naturalWidth * previewScale));
  const previewH = Math.max(1, Math.round(image.naturalHeight * previewScale));

  const canvas = document.createElement('canvas');
  canvas.width = previewW;
  canvas.height = previewH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { previewUrl: objectUrl, previewImage: image, previewScale: 1 };
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'medium';
  ctx.drawImage(image, 0, 0, previewW, previewH);

  const mime = hasAlphaChannel ? 'image/png' : 'image/jpeg';
  const quality = hasAlphaChannel ? undefined : 0.88;
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), mime, quality)
  );
  if (!blob) {
    return { previewUrl: objectUrl, previewImage: image, previewScale: 1 };
  }

  const previewUrl = URL.createObjectURL(blob);
  try {
    const previewImage = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Failed to load preview proxy'));
      img.src = previewUrl;
    });
    return {
      previewUrl,
      previewImage,
      previewScale: previewImage.naturalWidth / image.naturalWidth,
    };
  } catch {
    URL.revokeObjectURL(previewUrl);
    return { previewUrl: objectUrl, previewImage: image, previewScale: 1 };
  }
}

export async function decodeArtworkFile(file: File): Promise<UploadedArtwork> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please upload a valid image file (JPEG, PNG, or WebP).');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Could not decode this image file.'));
      img.src = objectUrl;
    });

    const isAlphaCandidate = detectAlphaCandidate(file.type, file.name);
    const hasAlphaChannel = isAlphaCandidate && detectActualTransparency(image);
    const [detectedDpi, metadata, proxy] = await Promise.all([
      readImageDpi(file),
      readImageMetadata(file),
      createPreviewProxy(image, objectUrl, hasAlphaChannel),
    ]);

    return {
      file,
      name: file.name,
      baseName: sanitizeBaseName(file.name),
      objectUrl,
      image,
      previewUrl: proxy.previewUrl,
      previewImage: proxy.previewImage,
      previewScale: proxy.previewScale,
      width: image.naturalWidth,
      height: image.naturalHeight,
      sizeBytes: file.size,
      mimeType: file.type,
      detectedDpi,
      hasAlphaChannel,
      metadata,
    };
  } catch (err) {
    URL.revokeObjectURL(objectUrl);
    throw err;
  }
}
