import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FileImage, ImagePlus, RefreshCw, UploadCloud } from 'lucide-react';
import { UploadedArtwork } from '../types/artwork';
import { decodeArtworkFile } from '../utils/artworkLoader';
import { ResolutionTarget } from '../utils/resolution';

interface DropzoneProps {
  onArtworkLoad: (artwork: UploadedArtwork) => void;
  resolutionTarget?: ResolutionTarget;
}

export const Dropzone: React.FC<DropzoneProps> = ({
  onArtworkLoad,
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

  const targetDpi = resolutionTarget?.targetDpi ?? 300;
  const targetLabel = resolutionTarget?.label ?? '24×36"';
  const targetShortPx = resolutionTarget?.shortPx ?? 7200;
  const targetLongPx = resolutionTarget?.longPx ?? 10800;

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
          {isLoading ? 'Reading image metadata...' : 'Upload your master file'}
        </h2>
        <p className="mt-2 max-w-md text-sm text-zinc-600 dark:text-zinc-400">
          Drop a JPEG, PNG, WebP or TIFF file, click to browse, or paste from clipboard.
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <span className="inline-flex items-center gap-2 rounded-lg bg-orange-600 px-4 py-2 text-sm font-medium text-white shadow-xs transition group-hover:bg-orange-500">
            <ImagePlus className="h-4 w-4" />
            Choose Artwork
          </span>
        </div>

        <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 border-t border-zinc-200 pt-5 text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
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
