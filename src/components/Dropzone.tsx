import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  FileImage,
  ImagePlus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  UploadCloud,
  X,
} from 'lucide-react';
import { UploadedArtwork } from '../types/artwork';
import { readImageDpi } from '../utils/dpi';
import { formatBytes, sanitizeBaseName } from '../utils/exportImage';
import { assessArtworkResolution, ResolutionTarget } from '../utils/resolution';

interface DropzoneProps {
  artwork: UploadedArtwork | null;
  onArtworkLoad: (artwork: UploadedArtwork) => void;
  onArtworkClear: () => void;
  compact?: boolean;
  resolutionTarget?: ResolutionTarget;
}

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

const MAX_PREVIEW_EDGE = 1600;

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

async function decodeArtworkFile(file: File): Promise<UploadedArtwork> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please upload a valid image file (PNG, JPEG, or WebP).');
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
    const [detectedDpi, proxy] = await Promise.all([
      readImageDpi(file),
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
    };
  } catch (err) {
    URL.revokeObjectURL(objectUrl);
    throw err;
  }
}

/**
 * Generates a clean high-resolution sample art print locally in the browser
 * so sellers can test Mode 1 and Mode 2 immediately with zero uploads.
 */
async function createSampleArtworkFile(): Promise<File> {
  const canvas = document.createElement('canvas');
  canvas.width = 2400;
  canvas.height = 3600;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  // Warm archival paper background
  ctx.fillStyle = '#F6F1E7';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle paper border frame
  ctx.strokeStyle = '#DDD2C0';
  ctx.lineWidth = 18;
  ctx.strokeRect(110, 110, canvas.width - 220, canvas.height - 220);

  // Mid-century terracotta arch
  ctx.fillStyle = '#D96B43';
  ctx.beginPath();
  ctx.arc(1200, 1420, 740, Math.PI, 0, false);
  ctx.lineTo(1940, 2720);
  ctx.lineTo(460, 2720);
  ctx.closePath();
  ctx.fill();

  // Warm ochre sun
  ctx.fillStyle = '#F2C14E';
  ctx.beginPath();
  ctx.arc(1460, 1160, 250, 0, Math.PI * 2);
  ctx.fill();

  // Deep sage geometric hills
  ctx.fillStyle = '#2E5348';
  ctx.beginPath();
  ctx.moveTo(460, 2720);
  ctx.quadraticCurveTo(960, 1860, 1520, 2460);
  ctx.quadraticCurveTo(1740, 2690, 1940, 2320);
  ctx.lineTo(1940, 2720);
  ctx.closePath();
  ctx.fill();

  // Minimalist cream foreground wave
  ctx.fillStyle = '#1E293B';
  ctx.beginPath();
  ctx.moveTo(460, 2720);
  ctx.quadraticCurveTo(1200, 2240, 1940, 2720);
  ctx.closePath();
  ctx.fill();

  // Fine line accent
  ctx.strokeStyle = '#F6F1E7';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(1200, 1780, 420, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();

  // Gallery typography footer
  ctx.fillStyle = '#262626';
  ctx.font = '600 92px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('SOLSTICE ARCH', 1200, 3040);

  ctx.fillStyle = '#6B6257';
  ctx.font = '500 42px system-ui, sans-serif';
  ctx.fillText('BOTANICAL STUDIO EDITION  •  NO. 04', 1200, 3145);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Failed to create sample artwork'))),
      'image/png'
    );
  });

  return new File([blob], 'Solstice_Arch_Art_Print.png', { type: 'image/png' });
}

export const Dropzone: React.FC<DropzoneProps> = ({
  artwork,
  onArtworkLoad,
  onArtworkClear,
  compact = false,
  resolutionTarget,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFile = useCallback(
    async (file: File) => {
      setError(null);
      setIsLoading(true);
      try {
        const loaded = await decodeArtworkFile(file);
        onArtworkLoad(loaded);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load image.');
      } finally {
        setIsLoading(false);
      }
    },
    [onArtworkLoad]
  );

  // Support Ctrl+V paste anywhere when no text input is focused
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            void handleFile(file);
            break;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [handleFile]);

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void handleFile(file);
  };

  const onInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) void handleFile(file);
    e.target.value = '';
  };

  const handleLoadSample = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setError(null);
    setIsLoading(true);
    try {
      const sampleFile = await createSampleArtworkFile();
      await handleFile(sampleFile);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create sample.');
      setIsLoading(false);
    }
  };

  const targetDpi = resolutionTarget?.targetDpi ?? 300;
  const targetLabel = resolutionTarget?.label ?? '24×36"';
  const targetShortPx = resolutionTarget?.shortPx ?? 7200;
  const targetLongPx = resolutionTarget?.longPx ?? 10800;

  const resolution = artwork
    ? assessArtworkResolution(artwork.width, artwork.height, resolutionTarget)
    : null;

  if (compact && artwork && resolution) {
    return (
      <div className="space-y-2.5">
        <div className="rounded-xl border border-zinc-200 bg-white/90 px-4 py-3 shadow-xs dark:border-zinc-800 dark:bg-zinc-900/90">
          <input
            ref={inputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            onChange={onInputChange}
            className="hidden"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <img
                src={artwork.previewUrl}
                alt={artwork.name}
                className="h-11 w-11 shrink-0 rounded-lg border border-zinc-200 object-cover dark:border-zinc-700"
              />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    {artwork.name}
                  </p>
                  <span
                    className={`inline-flex items-center rounded-md px-2 py-0.5 text-xs font-medium ${
                      resolution.severity === 'critical'
                        ? 'bg-red-500/15 text-red-700 dark:text-red-400'
                        : resolution.severity === 'warning'
                          ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                          : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                    }`}
                  >
                    {artwork.width.toLocaleString()} × {artwork.height.toLocaleString()} px
                  </span>
                  <span className="inline-flex items-center rounded-md bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                    {artwork.detectedDpi
                      ? `${artwork.detectedDpi} DPI source`
                      : `No DPI tag (exports ${targetDpi} DPI)`}
                  </span>
                  <span className="inline-flex items-center rounded-md bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
                    {formatBytes(artwork.sizeBytes)}
                  </span>
                </div>

                {resolution.severity === 'good' && (
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-emerald-700 dark:text-emerald-400">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                    <span>{resolution.detail}</span>
                  </p>
                )}
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Replace Artwork
              </button>
              <button
                type="button"
                onClick={onArtworkClear}
                title="Remove artwork"
                className="inline-flex items-center justify-center rounded-lg border border-zinc-200 p-1.5 text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-800 dark:border-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>

        {/* High-Visibility Low-Resolution Alert Banner */}
        {resolution.severity !== 'good' && (
          <div
            role="alert"
            className={`flex flex-wrap items-start justify-between gap-3 rounded-xl border px-4 py-3 ${
              resolution.severity === 'critical'
                ? 'border-red-300 bg-red-50 text-red-900 dark:border-red-500/40 dark:bg-red-950/50 dark:text-red-200'
                : 'border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-500/40 dark:bg-amber-950/40 dark:text-amber-200'
            }`}
          >
            <div className="flex min-w-0 items-start gap-2.5">
              {resolution.severity === 'critical' ? (
                <AlertOctagon className="mt-0.5 h-5 w-5 shrink-0 text-red-600 dark:text-red-400" />
              ) : (
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" />
              )}
              <div className="min-w-0 text-xs leading-relaxed">
                <p className="font-semibold">{resolution.headline}</p>
                <p className="mt-0.5 opacity-90">{resolution.detail}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                resolution.severity === 'critical'
                  ? 'bg-red-600 text-white hover:bg-red-500'
                  : 'border border-amber-400/70 bg-white/80 text-amber-900 hover:bg-white dark:border-amber-500/40 dark:bg-amber-900/40 dark:text-amber-100 dark:hover:bg-amber-900/70'
              }`}
            >
              Upload Higher-Res File
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl">
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        onChange={onInputChange}
        className="hidden"
      />

      <div
        role="button"
        tabIndex={0}
        onClick={() => inputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={onDrop}
        className={`group relative flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-10 text-center transition-all sm:p-14 ${
          isDragging
            ? 'border-orange-500 bg-orange-50/70 dark:bg-orange-500/10'
            : 'border-zinc-300 bg-white hover:border-orange-400 hover:bg-zinc-50/80 dark:border-zinc-700 dark:bg-zinc-900/70 dark:hover:border-orange-500/70 dark:hover:bg-zinc-900'
        }`}
      >
        <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-orange-500/10 text-orange-600 transition group-hover:scale-105 dark:bg-orange-500/15 dark:text-orange-400">
          {isLoading ? (
            <RefreshCw className="h-8 w-8 animate-spin" />
          ) : (
            <UploadCloud className="h-8 w-8" />
          )}
        </div>

        <h2 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
          {isLoading ? 'Reading image metadata...' : 'Drop your master artwork here'}
        </h2>
        <p className="mt-2 max-w-md text-sm text-zinc-600 dark:text-zinc-400">
          Drag & drop a PNG, JPEG, or WebP file, click to browse, or paste from clipboard. Load once
          and use across both <strong>{targetDpi} DPI Print Packager</strong> and{' '}
          <strong>Listing Image Generator</strong>.
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <span className="inline-flex items-center gap-2 rounded-lg bg-orange-600 px-4 py-2 text-sm font-medium text-white shadow-xs transition group-hover:bg-orange-500">
            <ImagePlus className="h-4 w-4" />
            Choose Artwork
          </span>

          <button
            type="button"
            onClick={handleLoadSample}
            disabled={isLoading}
            className="inline-flex items-center gap-2 rounded-lg border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-700 transition hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
          >
            <Sparkles className="h-4 w-4 text-orange-500" />
            Try Sample Print
          </button>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 border-t border-zinc-200 pt-5 text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
            100% Client-Side — Zero Server Uploads
          </span>
          <span className="inline-flex items-center gap-1.5">
            <FileImage className="h-3.5 w-3.5 text-orange-500" />
            Target {targetLabel} @ {targetDpi} DPI: {targetShortPx.toLocaleString()}×
            {targetLongPx.toLocaleString()} px
          </span>
        </div>

        {error && (
          <div className="mt-4 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs font-medium text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300">
            {error}
          </div>
        )}
      </div>
    </div>
  );
};
