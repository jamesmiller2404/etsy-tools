import React, { useMemo, useState } from 'react';
import {
  Archive,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileText,
  FolderCog,
  Info,
  SlidersHorizontal,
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

export const FileNamingPanel: React.FC<FileNamingPanelProps> = ({
  mode,
  config,
  onChange,
  orientation = 'portrait',
  printExt = 'jpg',
  activePresetId,
}) => {
  const [showFormatOptions, setShowFormatOptions] = useState(false);
  const [showAllPreviewFiles, setShowAllPreviewFiles] = useState(false);

  const preview = useMemo(() => {
    if (mode === 'print') {
      return getPrintNamingPreview(config, PRINT_PRESETS, orientation, printExt);
    }
    return getListingNamingPreview(config, LISTING_PRESETS);
  }, [mode, config, orientation, printExt]);

  const handlePresetSelect = (presetId: NamingPresetId) => {
    const meta = NAMING_PRESETS.find((p) => p.id === presetId);
    onChange({
      ...config,
      preset: presetId,
      separator: meta?.defaultSeparator ?? config.separator,
      casing: meta?.defaultCasing ?? config.casing,
    });
  };

  const highlightedFile =
    preview.files.find((f) => f.id === activePresetId) ?? preview.files[0];

  return (
    <div className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-3.5 dark:border-zinc-800 dark:bg-zinc-950/60">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
          <FolderCog className="h-3.5 w-3.5 text-orange-500" />
          <span>File Naming &amp; Organization</span>
        </div>
        <span
          title={`ZIP (${preview.safety.zipNameLength} chars) + longest file (${preview.safety.maxInnerLength} chars) = ${preview.safety.combinedZipPathLength} chars`}
          className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400"
        >
          <CheckCircle2 className="h-3 w-3" />
          Max {preview.safety.maxInnerLength} chars • ZIP-Safe
        </span>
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

      {/* Live Filename Preview */}
      <div className="mt-2.5 rounded-lg border border-zinc-200/80 bg-white px-2.5 py-2 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Live Output Preview
          </span>
          <button
            type="button"
            onClick={() => setShowAllPreviewFiles((prev) => !prev)}
            className="text-[11px] font-medium text-orange-600 hover:underline dark:text-orange-400"
          >
            {showAllPreviewFiles ? 'Hide list' : `Show all ${preview.files.length} files`}
          </button>
        </div>

        <div className="mt-1.5 space-y-1 font-mono text-[11px]">
          <div className="flex items-center justify-between gap-2 text-zinc-700 dark:text-zinc-300">
            <span className="flex min-w-0 items-center gap-1.5 truncate">
              <Archive className="h-3 w-3 shrink-0 text-orange-500" />
              <span className="truncate">{preview.zipName}</span>
            </span>
            <span className="shrink-0 text-[10px] text-zinc-400">
              {preview.zipName.length}c
            </span>
          </div>

          {!showAllPreviewFiles && highlightedFile && (
            <div className="flex items-center justify-between gap-2 text-zinc-600 dark:text-zinc-400">
              <span className="flex min-w-0 items-center gap-1.5 truncate">
                <FileText className="h-3 w-3 shrink-0 text-zinc-400" />
                <span className="truncate">{highlightedFile.filename}</span>
              </span>
              <span className="shrink-0 text-[10px] text-zinc-400">
                {highlightedFile.filename.length}c
              </span>
            </div>
          )}

          {showAllPreviewFiles &&
            preview.files.map((file) => (
              <div
                key={file.id}
                className={`flex items-center justify-between gap-2 ${
                  file.id === activePresetId
                    ? 'font-semibold text-orange-700 dark:text-orange-300'
                    : 'text-zinc-600 dark:text-zinc-400'
                }`}
              >
                <span className="flex min-w-0 items-center gap-1.5 truncate">
                  <FileText className="h-3 w-3 shrink-0 opacity-70" />
                  <span className="truncate">{file.filename}</span>
                </span>
                <span className="shrink-0 text-[10px] opacity-70">{file.filename.length}c</span>
              </div>
            ))}
        </div>

        {preview.safety.wasTruncated && (
          <p className="mt-1.5 flex items-start gap-1 border-t border-zinc-100 pt-1.5 text-[10px] text-amber-700 dark:border-zinc-800 dark:text-amber-400">
            <Info className="mt-0.5 h-3 w-3 shrink-0" />
            <span>
              Name auto-shortened to keep Windows ZIP extraction safe while preserving unique file
              tags.
            </span>
          </p>
        )}
      </div>
    </div>
  );
};
