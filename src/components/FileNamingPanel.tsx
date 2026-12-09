import React, { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  FileText,
  FolderCog,
  Info,
  Maximize2,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { LISTING_PRESETS, Orientation, PRINT_PRESETS } from '../config/presets';
import {
  CasingStyle,
  getListingNamingPreview,
  getPrintNamingPreview,
  MAX_PREFIX_LENGTH,
  NAMING_PRESETS,
  NamingConfig,
  NamingPresetId,
  SeparatorStyle,
} from '../utils/fileNaming';

interface FileNamingPanelProps {
  mode: 'print' | 'listing';
  config: NamingConfig;
  onChange: (next: NamingConfig) => void;
  orientation?: Orientation;
  printExt?: 'jpg' | 'png';
  activePresetId?: string;
}

const SEPARATOR_OPTIONS: Array<{ value: SeparatorStyle; label: string }> = [
  { value: '_', label: 'Underscore (_)' },
  { value: '-', label: 'Hyphen (-)' },
  { value: ' ', label: 'Space' },
];

const CASING_OPTIONS: Array<{ value: CasingStyle; label: string }> = [
  { value: 'keep', label: 'Keep' },
  { value: 'title', label: 'Title' },
  { value: 'lower', label: 'lower' },
];

/**
 * Splits a filename into stem + extension so the extension stands out cleanly
 * even when wrapped across two lines in narrow containers.
 */
const StyledFilename: React.FC<{ filename: string; className?: string }> = ({
  filename,
  className = '',
}) => {
  const dotIdx = filename.lastIndexOf('.');
  if (dotIdx <= 0) {
    return <span className={`break-all ${className}`}>{filename}</span>;
  }
  const stem = filename.slice(0, dotIdx);
  const ext = filename.slice(dotIdx);
  return (
    <span className={`break-all ${className}`}>
      <span>{stem}</span>
      <span className="font-semibold text-orange-600 dark:text-orange-400">{ext}</span>
    </span>
  );
};

export const FileNamingPanel: React.FC<FileNamingPanelProps> = ({
  mode,
  config,
  onChange,
  orientation = 'portrait',
  printExt = 'jpg',
  activePresetId,
}) => {
  const [showFormatOptions, setShowFormatOptions] = useState(false);
  const [isManifestOpen, setIsManifestOpen] = useState(false);
  const [copiedTarget, setCopiedTarget] = useState<'zip' | 'all' | null>(null);

  const preview = useMemo(() => {
    if (mode === 'print') {
      return getPrintNamingPreview(config, PRINT_PRESETS, orientation, printExt);
    }
    return getListingNamingPreview(config, LISTING_PRESETS);
  }, [mode, config, orientation, printExt]);

  useEffect(() => {
    if (!isManifestOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsManifestOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isManifestOpen]);

  const handlePresetSelect = (presetId: NamingPresetId) => {
    const meta = NAMING_PRESETS.find((p) => p.id === presetId);
    onChange({
      ...config,
      preset: presetId,
      separator: meta?.defaultSeparator ?? config.separator,
      casing: meta?.defaultCasing ?? config.casing,
    });
  };

  const handleCopy = async (text: string, target: 'zip' | 'all') => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedTarget(target);
      window.setTimeout(() => {
        setCopiedTarget((curr) => (curr === target ? null : curr));
      }, 1500);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const highlightedFile =
    preview.files.find((f) => f.id === activePresetId) ?? preview.files[0];

  return (
    <div className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-3.5 dark:border-zinc-800 dark:bg-zinc-950/60">
      {/* Header */}
      <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
        <FolderCog className="h-3.5 w-3.5 text-orange-500" />
        <span>File Naming &amp; Organization</span>
      </div>

      {/* Artwork Name + Optional SKU / Prefix */}
      <div className="mt-3 grid grid-cols-12 gap-2">
        <div className="col-span-8">
          <label
            htmlFor={`naming-base-${mode}`}
            className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400"
          >
            Artwork / Listing Name
          </label>
          <input
            id={`naming-base-${mode}`}
            type="text"
            value={config.baseName}
            onChange={(e) => onChange({ ...config, baseName: e.target.value })}
            placeholder="e.g. Solstice Arch"
            className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs text-zinc-900 outline-none transition focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
          />
        </div>

        <div className="col-span-4">
          <label
            htmlFor={`naming-prefix-${mode}`}
            className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400"
          >
            Prefix / SKU
          </label>
          <input
            id={`naming-prefix-${mode}`}
            type="text"
            maxLength={MAX_PREFIX_LENGTH}
            value={config.prefix}
            onChange={(e) => onChange({ ...config, prefix: e.target.value })}
            placeholder="BOT04"
            className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs text-zinc-900 outline-none transition focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
          />
        </div>
      </div>

      {/* Naming Style Preset + Customize Toggle */}
      <div className="mt-2.5 flex items-end gap-2">
        <div className="min-w-0 flex-1">
          <label
            htmlFor={`naming-preset-${mode}`}
            className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400"
          >
            Naming Style
          </label>
          <select
            id={`naming-preset-${mode}`}
            value={config.preset}
            onChange={(e) => handlePresetSelect(e.target.value as NamingPresetId)}
            className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs text-zinc-900 outline-none transition focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
          >
            {NAMING_PRESETS.map((preset) => (
              <option key={preset.id} value={preset.id}>
                {preset.label}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={() => setShowFormatOptions((prev) => !prev)}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
        >
          <SlidersHorizontal className="h-3.5 w-3.5 text-orange-500" />
          <span>Format</span>
          {showFormatOptions ? (
            <ChevronUp className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )}
        </button>
      </div>

      {/* Expandable Format Customizer */}
      {showFormatOptions && (
        <div className="mt-2.5 space-y-2.5 rounded-lg border border-zinc-200 bg-white p-2.5 dark:border-zinc-800 dark:bg-zinc-900">
          {/* Separator */}
          <div>
            <span className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Separator
            </span>
            <div className="mt-1 grid grid-cols-3 gap-1">
              {SEPARATOR_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onChange({ ...config, separator: opt.value })}
                  className={`rounded-md border px-2 py-1 text-[11px] font-medium transition ${
                    config.separator === opt.value
                      ? 'border-orange-500 bg-orange-50 text-orange-700 dark:bg-orange-500/15 dark:text-orange-300'
                      : 'border-zinc-200 text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-400 dark:hover:bg-zinc-800'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Casing */}
          <div>
            <span className="block text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Casing
            </span>
            <div className="mt-1 grid grid-cols-3 gap-1">
              {CASING_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onChange({ ...config, casing: opt.value })}
                  className={`rounded-md border px-2 py-1 text-[11px] font-medium transition ${
                    config.casing === opt.value
                      ? 'border-orange-500 bg-orange-50 text-orange-700 dark:bg-orange-500/15 dark:text-orange-300'
                      : 'border-zinc-200 text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-400 dark:hover:bg-zinc-800'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Print-specific tags */}
          {mode === 'print' && (
            <div className="flex flex-wrap items-center gap-4 pt-0.5 text-[11px] text-zinc-700 dark:text-zinc-300">
              <label className="inline-flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={config.includeOrientation}
                  onChange={(e) =>
                    onChange({ ...config, includeOrientation: e.target.checked })
                  }
                  className="h-3.5 w-3.5 rounded accent-orange-600"
                />
                Include P/L tag
              </label>
              <label className="inline-flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={config.includeDpi}
                  onChange={(e) => onChange({ ...config, includeDpi: e.target.checked })}
                  className="h-3.5 w-3.5 rounded accent-orange-600"
                />
                Include 300dpi tag
              </label>
            </div>
          )}
        </div>
      )}

      {/* Compact Inline Live Output Preview (Zero Truncation) */}
      <div className="mt-2.5 rounded-lg border border-zinc-200/80 bg-white px-3 py-2.5 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Live Output Preview
          </span>
          <button
            type="button"
            onClick={() => setIsManifestOpen(true)}
            className="inline-flex items-center gap-1 text-[11px] font-medium text-orange-600 transition hover:text-orange-500 hover:underline dark:text-orange-400"
          >
            <Maximize2 className="h-3 w-3" />
            <span>View all {preview.files.length} files</span>
          </button>
        </div>

        <div className="mt-2 space-y-2 text-[11px] leading-snug">
          {/* ZIP Archive Row */}
          <div className="flex items-start gap-2">
            <span className="mt-0.5 inline-flex shrink-0 items-center gap-1 rounded bg-orange-500/12 px-1.5 py-0.5 text-[10px] font-semibold text-orange-700 dark:text-orange-300">
              <Archive className="h-2.5 w-2.5" />
              ZIP
            </span>
            <StyledFilename
              filename={preview.zipName}
              className="font-mono text-zinc-800 dark:text-zinc-200"
            />
          </div>

          {/* Active File Row */}
          {highlightedFile && (
            <div className="flex items-start gap-2 border-t border-zinc-100 pt-2 dark:border-zinc-800/80">
              <span className="mt-0.5 inline-flex shrink-0 items-center gap-1 rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                <FileText className="h-2.5 w-2.5 text-zinc-400" />
                {highlightedFile.label}
              </span>
              <StyledFilename
                filename={highlightedFile.filename}
                className="font-mono text-zinc-700 dark:text-zinc-300"
              />
            </div>
          )}
        </div>

        {preview.safety.wasTruncated && (
          <p className="mt-2 flex items-start gap-1 border-t border-zinc-100 pt-1.5 text-[10px] text-amber-700 dark:border-zinc-800 dark:text-amber-400">
            <Info className="mt-0.5 h-3 w-3 shrink-0" />
            <span>
              Long title auto-shortened for compatibility while keeping every file tag unique.
            </span>
          </p>
        )}
      </div>

      {/* Spacious Pop-Out Modal for Full Export File Manifest */}
      {isManifestOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
          onClick={() => setIsManifestOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby={`manifest-title-${mode}`}
        >
          <div
            className="flex max-h-[85vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white text-zinc-900 shadow-2xl dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-4 dark:border-zinc-800">
              <div>
                <h3
                  id={`manifest-title-${mode}`}
                  className="text-base font-semibold text-zinc-900 dark:text-white"
                >
                  {mode === 'print'
                    ? `All ${preview.files.length} Print Output Files (300 DPI)`
                    : `All ${preview.files.length} Listing & Shop Output Files`}
                </h3>
                <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                  Exact filenames generated by your current naming style
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsManifestOpen(false)}
                aria-label="Close output file list"
                className="rounded-lg p-1.5 text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
              {/* ZIP Archive Box */}
              <div className="rounded-xl border border-orange-500/30 bg-orange-50/60 p-3 dark:bg-orange-500/10">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-orange-700 dark:text-orange-300">
                    <Archive className="h-3.5 w-3.5" />
                    ZIP Archive Name
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy(preview.zipName, 'zip')}
                    className="inline-flex items-center gap-1 rounded-md border border-orange-500/30 bg-white/80 px-2 py-0.5 text-[11px] font-medium text-orange-700 transition hover:bg-white dark:bg-zinc-900/70 dark:text-orange-300 dark:hover:bg-zinc-900"
                  >
                    {copiedTarget === 'zip' ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-500" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        Copy
                      </>
                    )}
                  </button>
                </div>
                <p className="mt-1.5 font-mono text-xs text-zinc-900 dark:text-zinc-100">
                  <StyledFilename filename={preview.zipName} />
                </p>
              </div>

              {/* Full File List */}
              <div className="overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-800">
                <div className="divide-y divide-zinc-200 dark:divide-zinc-800">
                  {preview.files.map((file) => {
                    const isActive = file.id === activePresetId;
                    return (
                      <div
                        key={file.id}
                        className={`flex flex-col gap-1 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between ${
                          isActive
                            ? 'bg-orange-50/50 dark:bg-orange-500/10'
                            : 'bg-white dark:bg-zinc-950'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`inline-flex shrink-0 items-center rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                                isActive
                                  ? 'bg-orange-500 text-white'
                                  : 'bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300'
                              }`}
                            >
                              {file.label}
                            </span>
                            <span className="font-mono text-xs text-zinc-900 dark:text-zinc-100">
                              <StyledFilename filename={file.filename} />
                            </span>
                          </div>
                          <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                            {file.subtitle} • {file.width.toLocaleString()} ×{' '}
                            {file.height.toLocaleString()} px
                            {file.dpi ? ` • ${file.dpi} DPI` : ''}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-between gap-2 border-t border-zinc-200 bg-zinc-50 px-5 py-3 dark:border-zinc-800 dark:bg-zinc-900/50">
              <button
                type="button"
                onClick={() =>
                  handleCopy(
                    [preview.zipName, ...preview.files.map((f) => f.filename)].join('\n'),
                    'all'
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
              >
                {copiedTarget === 'all' ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-500" />
                    Copied All Names
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy File List
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setIsManifestOpen(false)}
                className="rounded-lg bg-orange-600 px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-orange-500"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
