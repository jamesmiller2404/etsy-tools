import React, { useMemo, useState } from 'react';
import {
  Archive,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Eye,
  FileText,
  FolderCog,
  Info,
  SlidersHorizontal,
} from 'lucide-react';
import { LISTING_PRESETS, Orientation, PRINT_PRESETS, PrintPreset } from '../config/presets';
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
  printPresets?: PrintPreset[];
  targetDpi?: number;
  onOpenCropPreview?: (presetId?: string) => void;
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
  printPresets = PRINT_PRESETS,
  targetDpi = printPresets[0]?.dpi ?? 300,
  onOpenCropPreview,
}) => {
  const [showFormatOptions, setShowFormatOptions] = useState(false);
  const [copiedAll, setCopiedAll] = useState(false);

  const preview = useMemo(() => {
    if (mode === 'print') {
      return getPrintNamingPreview(config, printPresets, orientation, printExt, targetDpi);
    }
    return getListingNamingPreview(config, LISTING_PRESETS);
  }, [mode, config, printPresets, orientation, printExt, targetDpi]);

  const handlePresetSelect = (presetId: NamingPresetId) => {
    const meta = NAMING_PRESETS.find((p) => p.id === presetId);
    onChange({
      ...config,
      preset: presetId,
      separator: meta?.defaultSeparator ?? config.separator,
      casing: meta?.defaultCasing ?? config.casing,
    });
  };

  const handleCopyAll = async () => {
    try {
      const text = [preview.zipName, ...preview.files.map((f) => f.filename)].join('\n');
      await navigator.clipboard.writeText(text);
      setCopiedAll(true);
      window.setTimeout(() => setCopiedAll(false), 1500);
    } catch {
      // Ignore clipboard permission errors
    }
  };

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
                Include {targetDpi}dpi tag
              </label>
            </div>
          )}
        </div>
      )}

      {/* Full Inline Live Output Preview (All Files + Magnified Proof View Trigger) */}
      <div className="mt-2.5 rounded-lg border border-zinc-200/80 bg-white px-3 py-2.5 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Live Output Preview ({preview.files.length} {preview.files.length === 1 ? 'file' : 'files'})
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleCopyAll}
              title="Copy all output filenames"
              className="inline-flex items-center gap-1 rounded-md border border-zinc-200 px-1.5 py-0.5 text-[10px] font-medium text-zinc-600 transition hover:bg-zinc-100 hover:text-zinc-900 dark:border-zinc-700 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
            >
              {copiedAll ? (
                <>
                  <Check className="h-3 w-3 text-emerald-500" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" />
                  <span>Copy</span>
                </>
              )}
            </button>
            {onOpenCropPreview && (
              <button
                type="button"
                onClick={() => onOpenCropPreview(activePresetId)}
                title="Open magnified full-screen proof view of every cropped image"
                className="inline-flex items-center gap-1 rounded-md border border-orange-500/40 bg-orange-500/10 px-2 py-0.5 text-[11px] font-semibold text-orange-700 transition hover:bg-orange-500/20 dark:text-orange-300"
              >
                <Eye className="h-3 w-3" />
                <span>Proof View</span>
              </button>
            )}
          </div>
        </div>

        <div className="mt-2 space-y-1.5 text-[11px] leading-snug">
          {/* ZIP Archive Row */}
          <div className="flex items-start gap-2 pb-1">
            <span className="mt-0.5 inline-flex shrink-0 items-center gap-1 rounded bg-orange-500/12 px-1.5 py-0.5 text-[10px] font-semibold text-orange-700 dark:text-orange-300">
              <Archive className="h-2.5 w-2.5" />
              ZIP
            </span>
            <StyledFilename
              filename={preview.zipName}
              className="font-mono text-zinc-800 dark:text-zinc-200"
            />
          </div>

          {/* All Output Files */}
          <div className="divide-y divide-zinc-100 border-t border-zinc-100 pt-1 dark:divide-zinc-800/70 dark:border-zinc-800/80">
            {preview.files.map((file) => {
              const isActive = file.id === activePresetId;
              return (
                <button
                  key={file.id}
                  type="button"
                  onClick={() => onOpenCropPreview?.(file.id)}
                  disabled={!onOpenCropPreview}
                  title={
                    onOpenCropPreview
                      ? `Inspect magnified ${file.label} crop in Proof View`
                      : undefined
                  }
                  className={`flex w-full items-start gap-2 rounded-md px-1 py-1.5 text-left transition ${
                    isActive
                      ? 'bg-orange-50/70 dark:bg-orange-500/10'
                      : onOpenCropPreview
                        ? 'hover:bg-zinc-50 dark:hover:bg-zinc-800/60'
                        : ''
                  } ${onOpenCropPreview ? 'cursor-pointer' : 'cursor-default'}`}
                >
                  <span
                    className={`mt-0.5 inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                      isActive
                        ? 'bg-orange-500 text-white'
                        : 'bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300'
                    }`}
                  >
                    <FileText className={`h-2.5 w-2.5 ${isActive ? 'text-white/90' : 'text-zinc-400'}`} />
                    {file.label}
                  </span>
                  <StyledFilename
                    filename={file.filename}
                    className="font-mono text-zinc-700 dark:text-zinc-300"
                  />
                </button>
              );
            })}
          </div>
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
    </div>
  );
};
