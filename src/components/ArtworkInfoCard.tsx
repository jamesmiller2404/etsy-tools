import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileImage,
  Info,
  RefreshCw,
  X,
} from 'lucide-react';
import { UploadedArtwork } from '../types/artwork';
import { decodeArtworkFile } from '../utils/artworkLoader';
import { formatBytes } from '../utils/exportImage';
import { formatAspectRatioSummary } from '../utils/imageMetadata';
import { assessArtworkResolution, ResolutionTarget } from '../utils/resolution';

interface ArtworkInfoCardProps {
  artwork: UploadedArtwork;
  onArtworkLoad: (next: UploadedArtwork) => void;
  onArtworkClear: () => void;
  resolutionTarget?: ResolutionTarget;
}

function formatDateTime(timestamp: number): string {
  try {
    return new Date(timestamp).toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return new Date(timestamp).toISOString().slice(0, 16).replace('T', ' ');
  }
}

export const ArtworkInfoCard: React.FC<ArtworkInfoCardProps> = ({
  artwork,
  onArtworkLoad,
  onArtworkClear,
  resolutionTarget,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showExtended, setShowExtended] = useState(false);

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

  // Keep Ctrl+V clipboard paste active when an artwork is loaded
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

  const onInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) void handleFile(file);
    e.target.value = '';
  };

  const targetDpi = resolutionTarget?.targetDpi ?? 300;
  const resolution = assessArtworkResolution(artwork.width, artwork.height, resolutionTarget);
  const megapixels = (artwork.width * artwork.height) / 1_000_000;
  const aspectSummary = formatAspectRatioSummary(artwork.width, artwork.height);
  const orientationLabel =
    artwork.width === artwork.height
      ? 'Square'
      : artwork.width > artwork.height
        ? 'Landscape'
        : 'Portrait';

  const nativeWIn = resolution.nativePrintInchesW;
  const nativeHIn = resolution.nativePrintInchesH;
  const nativeWCm = nativeWIn * 2.54;
  const nativeHCm = nativeHIn * 2.54;

  const { metadata } = artwork;
  const colorSummary = [
    metadata.bitDepth ? `${metadata.bitDepth}-bit` : null,
    metadata.colorMode,
  ]
    .filter(Boolean)
    .join(' ') || 'Standard';

  const exifRows: Array<{ label: string; value: string }> = [
    metadata.software ? { label: 'Software', value: metadata.software } : null,
    metadata.camera ? { label: 'Camera / Device', value: metadata.camera } : null,
    metadata.dateTaken ? { label: 'Date Taken', value: metadata.dateTaken } : null,
    metadata.artist ? { label: 'Artist', value: metadata.artist } : null,
    metadata.copyright ? { label: 'Copyright', value: metadata.copyright } : null,
  ].filter((row): row is { label: string; value: string } => row !== null);

  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-4 shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/gif"
        onChange={onInputChange}
        className="hidden"
      />

      {/* Header: Thumbnail, Filename & Actions */}
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <img
            src={artwork.previewUrl}
            alt={artwork.name}
            className="h-11 w-11 shrink-0 rounded-lg border border-zinc-200 object-cover dark:border-zinc-700"
          />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              <FileImage className="h-3 w-3 text-orange-500" />
              <span>Master Image</span>
            </div>
            <p
              title={artwork.name}
              className="mt-0.5 truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100"
            >
              {artwork.name}
            </p>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
              {metadata.formatLabel} • {formatBytes(artwork.sizeBytes)}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            disabled={isLoading}
            onClick={() => inputRef.current?.click()}
            title="Replace master artwork"
            className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-zinc-50 px-2 py-1 text-[11px] font-medium text-zinc-700 transition hover:bg-zinc-100 disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
          >
            <RefreshCw className={`h-3 w-3 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Replace</span>
          </button>
          <button
            type="button"
            onClick={onArtworkClear}
            title="Remove artwork"
            aria-label="Remove artwork"
            className="inline-flex items-center justify-center rounded-lg border border-zinc-200 p-1 text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-800 dark:border-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {error && (
        <div className="mt-3 rounded-lg border border-red-300 bg-red-50 px-2.5 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300">
          {error}
        </div>
      )}

      {/* Print Readiness Status Banner */}
      <div
        role={resolution.severity !== 'good' ? 'alert' : undefined}
        className={`mt-3 rounded-lg border p-2.5 text-xs ${
          resolution.severity === 'critical'
            ? 'border-red-300 bg-red-50 text-red-900 dark:border-red-500/40 dark:bg-red-950/50 dark:text-red-200'
            : resolution.severity === 'warning'
              ? 'border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-500/40 dark:bg-amber-950/40 dark:text-amber-200'
              : 'border-emerald-500/30 bg-emerald-50/70 text-emerald-900 dark:bg-emerald-500/10 dark:text-emerald-300'
        }`}
      >
        <div className="flex items-start gap-2">
          {resolution.severity === 'critical' ? (
            <AlertOctagon className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
          ) : resolution.severity === 'warning' ? (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          ) : (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
          )}
          <div className="min-w-0 flex-1">
            <p className="font-semibold leading-snug">{resolution.headline}</p>
            <p className="mt-0.5 text-[11px] leading-relaxed opacity-90">{resolution.detail}</p>
            {resolution.severity !== 'good' && (
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className={`mt-2 inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                  resolution.severity === 'critical'
                    ? 'bg-red-600 text-white hover:bg-red-500'
                    : 'border border-amber-400/70 bg-white/80 text-amber-900 hover:bg-white dark:border-amber-500/40 dark:bg-amber-900/40 dark:text-amber-100 dark:hover:bg-amber-900/70'
                }`}
              >
                Upload Higher-Res File
              </button>
            )}
          </div>
        </div>
      </div>

      {/* CMYK Color Space Advisory */}
      {metadata.isCmyk && (
        <div className="mt-2.5 flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50/80 px-2.5 py-2 text-[11px] text-amber-900 dark:border-amber-500/40 dark:bg-amber-950/40 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
          <span>
            CMYK source detected. Browser canvas exports in sRGB — check colors closely in Proof
            View.
          </span>
        </div>
      )}

      {/* Core Technical Specs Grid */}
      <dl className="mt-3 grid grid-cols-2 gap-2 text-xs">
        <div className="rounded-lg border border-zinc-200/80 bg-zinc-50/70 px-2.5 py-2 dark:border-zinc-800 dark:bg-zinc-950/60">
          <dt className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Dimensions
          </dt>
          <dd className="mt-0.5 font-mono text-xs font-semibold text-zinc-900 dark:text-zinc-100">
            {artwork.width.toLocaleString()} × {artwork.height.toLocaleString()}
          </dd>
          <dd className="text-[10px] text-zinc-500 dark:text-zinc-400">
            {megapixels >= 1 ? `${megapixels.toFixed(1)} MP` : `${(megapixels * 1000).toFixed(0)} KP`}
          </dd>
        </div>

        <div className="rounded-lg border border-zinc-200/80 bg-zinc-50/70 px-2.5 py-2 dark:border-zinc-800 dark:bg-zinc-950/60">
          <dt className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Native @ {targetDpi} DPI
          </dt>
          <dd className="mt-0.5 font-mono text-xs font-semibold text-zinc-900 dark:text-zinc-100">
            {nativeWIn.toFixed(1)}&quot; × {nativeHIn.toFixed(1)}&quot;
          </dd>
          <dd className="text-[10px] text-zinc-500 dark:text-zinc-400">
            {nativeWCm.toFixed(1)} × {nativeHCm.toFixed(1)} cm
          </dd>
        </div>

        <div className="rounded-lg border border-zinc-200/80 bg-zinc-50/70 px-2.5 py-2 dark:border-zinc-800 dark:bg-zinc-950/60">
          <dt className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Aspect &amp; Shape
          </dt>
          <dd className="mt-0.5 font-semibold text-zinc-900 dark:text-zinc-100">
            {aspectSummary}
          </dd>
          <dd className="text-[10px] text-zinc-500 dark:text-zinc-400">{orientationLabel}</dd>
        </div>

        <div className="rounded-lg border border-zinc-200/80 bg-zinc-50/70 px-2.5 py-2 dark:border-zinc-800 dark:bg-zinc-950/60">
          <dt className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Source DPI
          </dt>
          <dd className="mt-0.5 font-semibold text-zinc-900 dark:text-zinc-100">
            {artwork.detectedDpi ? `${artwork.detectedDpi} DPI` : 'Untagged'}
          </dd>
          <dd className="truncate text-[10px] text-zinc-500 dark:text-zinc-400">
            {metadata.dpiSource
              ? `${metadata.dpiSource} header`
              : `Exports at ${targetDpi} DPI`}
          </dd>
        </div>

        <div className="rounded-lg border border-zinc-200/80 bg-zinc-50/70 px-2.5 py-2 dark:border-zinc-800 dark:bg-zinc-950/60">
          <dt className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Color &amp; Depth
          </dt>
          <dd className="mt-0.5 truncate font-semibold text-zinc-900 dark:text-zinc-100">
            {colorSummary}
          </dd>
          <dd
            title={metadata.colorProfile ?? 'Untagged (assumed sRGB)'}
            className="truncate text-[10px] text-zinc-500 dark:text-zinc-400"
          >
            {metadata.colorProfile ?? 'Untagged (sRGB)'}
          </dd>
        </div>

        <div className="rounded-lg border border-zinc-200/80 bg-zinc-50/70 px-2.5 py-2 dark:border-zinc-800 dark:bg-zinc-950/60">
          <dt className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Transparency
          </dt>
          <dd className="mt-0.5 font-semibold text-zinc-900 dark:text-zinc-100">
            {artwork.hasAlphaChannel ? 'Transparent' : 'Opaque'}
          </dd>
          <dd className="text-[10px] text-zinc-500 dark:text-zinc-400">
            {artwork.hasAlphaChannel ? 'Alpha pixels found' : 'No alpha pixels'}
          </dd>
        </div>
      </dl>

      {/* Collapsible Extended File & EXIF Metadata */}
      <div className="mt-3 border-t border-zinc-200/80 pt-2.5 dark:border-zinc-800">
        <button
          type="button"
          onClick={() => setShowExtended((prev) => !prev)}
          aria-expanded={showExtended}
          className="flex w-full items-center justify-between gap-2 text-[11px] font-semibold text-zinc-600 transition hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200"
        >
          <span className="inline-flex items-center gap-1.5">
            <Info className="h-3.5 w-3.5 text-orange-500" />
            <span>
              File &amp; EXIF Metadata
              {exifRows.length > 0 ? ` (${exifRows.length} tag${exifRows.length === 1 ? '' : 's'})` : ''}
            </span>
          </span>
          {showExtended ? (
            <ChevronUp className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )}
        </button>

        {showExtended && (
          <dl className="mt-2.5 space-y-1.5 rounded-lg border border-zinc-200/80 bg-zinc-50/70 p-2.5 text-[11px] dark:border-zinc-800 dark:bg-zinc-950/60">
            <div className="flex items-start justify-between gap-2">
              <dt className="shrink-0 text-zinc-500 dark:text-zinc-400">Format / MIME</dt>
              <dd className="text-right font-mono text-zinc-800 dark:text-zinc-200">
                {metadata.formatLabel} ({artwork.mimeType || 'unknown'})
              </dd>
            </div>
            {metadata.encoding && (
              <div className="flex items-start justify-between gap-2">
                <dt className="shrink-0 text-zinc-500 dark:text-zinc-400">Encoding</dt>
                <dd className="text-right text-zinc-800 dark:text-zinc-200">{metadata.encoding}</dd>
              </div>
            )}
            <div className="flex items-start justify-between gap-2">
              <dt className="shrink-0 text-zinc-500 dark:text-zinc-400">File Size</dt>
              <dd className="text-right font-mono text-zinc-800 dark:text-zinc-200">
                {formatBytes(artwork.sizeBytes)} ({artwork.sizeBytes.toLocaleString()} B)
              </dd>
            </div>
            <div className="flex items-start justify-between gap-2">
              <dt className="shrink-0 text-zinc-500 dark:text-zinc-400">Color Profile</dt>
              <dd className="text-right text-zinc-800 dark:text-zinc-200">
                {metadata.colorProfile ?? 'Untagged (assumed sRGB)'}
              </dd>
            </div>
            <div className="flex items-start justify-between gap-2">
              <dt className="shrink-0 text-zinc-500 dark:text-zinc-400">DPI Tag Source</dt>
              <dd className="text-right text-zinc-800 dark:text-zinc-200">
                {metadata.dpiSource ?? 'None embedded'}
              </dd>
            </div>
            {metadata.lastModified && (
              <div className="flex items-start justify-between gap-2">
                <dt className="shrink-0 text-zinc-500 dark:text-zinc-400">Last Modified</dt>
                <dd className="text-right text-zinc-800 dark:text-zinc-200">
                  {formatDateTime(metadata.lastModified)}
                </dd>
              </div>
            )}

            {exifRows.length > 0 ? (
              <div className="space-y-1.5 border-t border-zinc-200/80 pt-1.5 dark:border-zinc-800">
                {exifRows.map((row) => (
                  <div key={row.label} className="flex items-start justify-between gap-2">
                    <dt className="shrink-0 text-zinc-500 dark:text-zinc-400">{row.label}</dt>
                    <dd className="break-words text-right text-zinc-800 dark:text-zinc-200">
                      {row.value}
                    </dd>
                  </div>
                ))}
              </div>
            ) : (
              <p className="border-t border-zinc-200/80 pt-1.5 text-[10px] text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                No embedded EXIF camera/author tags found in this file.
              </p>
            )}
          </dl>
        )}
      </div>
    </div>
  );
};
