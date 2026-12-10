import React, { useEffect, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  Archive,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  FileDown,
  FolderCog,
  Loader2,
  Sparkles,
  X,
} from 'lucide-react';
import {
  BG_COLOR_SWATCHES,
  ETSY_DIGITAL_MAX_MB,
  getOrientedPrintPreset,
  Orientation,
  PrintPreset,
} from '../config/presets';
import { SharedPrintState, UploadedArtwork } from '../types/artwork';
import { formatBytes } from '../utils/exportImage';
import { formatPrintFilename, NamingConfig } from '../utils/fileNaming';
import { SizeGuideConfig } from '../utils/sizeGuideGenerator';
import { FileNamingPanel } from './FileNamingPanel';
import { SizeGuideStudio } from './SizeGuideStudio';

export type PrintExportFormat = 'jpeg' | 'png';

export interface PrintExportSummary {
  mode: 'zip' | 'individual' | 'single';
  totalZipBytes?: number;
  folderName?: string;
  files: Array<{
    presetId: string;
    label: string;
    filename: string;
    width: number;
    height: number;
    sizeBytes: number;
    underLimit: boolean;
  }>;
}

type ExportModalTab = 'naming' | 'export' | 'size-guide';

interface PrintExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  suspendEscape?: boolean;
  artwork: UploadedArtwork;
  printState: SharedPrintState;
  onOrientationChange: (orientation: Orientation) => void;
  sizeGuideConfig: SizeGuideConfig;
  onSizeGuideConfigChange: (next: SizeGuideConfig) => void;
  defaultAutoCompress1MB: boolean;
  ratioCount: number;
  orientation: Orientation;
  targetDpi: number;
  namingConfig: NamingConfig;
  onNamingChange: (next: NamingConfig) => void;
  activePresetId: PrintPreset['id'];
  printPresets: PrintPreset[];
  onOpenCropPreview: (presetId?: string) => void;
  exportFormat: PrintExportFormat;
  onExportFormatChange: (format: PrintExportFormat) => void;
  keepUnder20MB: boolean;
  onKeepUnder20MBChange: (checked: boolean) => void;
  hasAlphaChannel: boolean;
  flattenTransparency: boolean;
  onFlattenTransparencyChange: (checked: boolean) => void;
  bgColor: string;
  onBgColorChange: (hex: string) => void;
  lowResShortLabels: string[];
  isExporting: boolean;
  exportingPresetId?: PrintPreset['id'] | null;
  downloadedSizes?: Partial<Record<PrintPreset['id'], number>>;
  progress: { current: number; total: number; label: string } | null;
  exportError: string | null;
  lastExportSummary: PrintExportSummary | null;
  onDownloadZip: () => void;
  onDownloadIndividual: () => void;
  onDownloadSingle: (preset: PrintPreset) => void;
}

export const PrintExportModal: React.FC<PrintExportModalProps> = ({
  isOpen,
  onClose,
  suspendEscape = false,
  artwork,
  printState,
  onOrientationChange,
  sizeGuideConfig,
  onSizeGuideConfigChange,
  defaultAutoCompress1MB,
  ratioCount,
  orientation,
  targetDpi,
  namingConfig,
  onNamingChange,
  activePresetId,
  printPresets,
  onOpenCropPreview,
  exportFormat,
  onExportFormatChange,
  keepUnder20MB,
  onKeepUnder20MBChange,
  hasAlphaChannel,
  flattenTransparency,
  onFlattenTransparencyChange,
  bgColor,
  onBgColorChange,
  lowResShortLabels,
  isExporting,
  exportingPresetId = null,
  downloadedSizes = {},
  progress,
  exportError,
  lastExportSummary,
  onDownloadZip,
  onDownloadIndividual,
  onDownloadSingle,
}) => {
  const [activeTab, setActiveTab] = useState<ExportModalTab>('naming');
  const [showIndividualFiles, setShowIndividualFiles] = useState(false);

  // Always start on the File Naming & Organization tab each time the modal opens
  useEffect(() => {
    if (isOpen) {
      setActiveTab('naming');
      setShowIndividualFiles(false);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || suspendEscape) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isExporting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, suspendEscape, isExporting, onClose]);

  if (!isOpen) return null;

  const progressPercent = progress
    ? Math.round((progress.current / Math.max(1, progress.total)) * 100)
    : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
      onClick={() => {
        if (!isExporting) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="print-export-modal-title"
    >
      <div
        className={`flex max-h-[92vh] w-full flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white text-zinc-900 shadow-2xl transition-[max-width] duration-200 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 ${
          activeTab === 'export' ? 'max-w-2xl' : 'max-w-5xl'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-zinc-200 px-6 py-4 dark:border-zinc-800">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-500/15 text-orange-600 dark:text-orange-400">
              <Download className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="print-export-modal-title"
                className="text-base font-semibold text-zinc-900 dark:text-white"
              >
                Export Print Package
              </h2>
              <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                {ratioCount} {ratioCount === 1 ? 'ratio' : 'ratios'} •{' '}
                <span className="capitalize">{orientation}</span> • {targetDpi} DPI
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={isExporting}
            onClick={onClose}
            aria-label="Close export modal"
            className="rounded-lg p-1.5 text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-900 disabled:cursor-not-allowed disabled:opacity-40 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="border-b border-zinc-200 bg-zinc-50/80 px-6 py-3 dark:border-zinc-800 dark:bg-zinc-900/40">
          <div
            role="tablist"
            aria-label="Export workflow tabs"
            className="grid grid-cols-1 gap-1.5 rounded-xl border border-zinc-200 bg-zinc-100 p-1 sm:grid-cols-3 dark:border-zinc-800 dark:bg-zinc-950"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'naming'}
              disabled={isExporting}
              onClick={() => setActiveTab('naming')}
              className={`flex items-center justify-center gap-2 whitespace-nowrap rounded-lg border px-3 py-2 text-xs font-semibold transition disabled:opacity-50 ${
                activeTab === 'naming'
                  ? 'border-orange-500/40 bg-white text-zinc-900 shadow-xs ring-1 ring-orange-500/20 dark:border-orange-500/40 dark:bg-zinc-800 dark:text-white'
                  : 'border-transparent text-zinc-600 hover:bg-white/60 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              <span
                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                  activeTab === 'naming'
                    ? 'bg-orange-500 text-white'
                    : 'bg-zinc-200 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400'
                }`}
              >
                1
              </span>
              <FolderCog
                className={`h-3.5 w-3.5 shrink-0 ${
                  activeTab === 'naming' ? 'text-orange-500' : 'text-zinc-400'
                }`}
              />
              <span>File Naming</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'export'}
              disabled={isExporting}
              onClick={() => setActiveTab('export')}
              className={`flex items-center justify-center gap-2 whitespace-nowrap rounded-lg border px-3 py-2 text-xs font-semibold transition disabled:opacity-50 ${
                activeTab === 'export'
                  ? 'border-orange-500/40 bg-white text-zinc-900 shadow-xs ring-1 ring-orange-500/20 dark:border-orange-500/40 dark:bg-zinc-800 dark:text-white'
                  : 'border-transparent text-zinc-600 hover:bg-white/60 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              <span
                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                  activeTab === 'export'
                    ? 'bg-orange-500 text-white'
                    : 'bg-zinc-200 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400'
                }`}
              >
                2
              </span>
              <Download
                className={`h-3.5 w-3.5 shrink-0 ${
                  activeTab === 'export' ? 'text-orange-500' : 'text-zinc-400'
                }`}
              />
              <span>Export &amp; Download</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'size-guide'}
              disabled={isExporting}
              onClick={() => setActiveTab('size-guide')}
              className={`flex items-center justify-center gap-2 whitespace-nowrap rounded-lg border px-3 py-2 text-xs font-semibold transition disabled:opacity-50 ${
                activeTab === 'size-guide'
                  ? 'border-orange-500/40 bg-white text-zinc-900 shadow-xs ring-1 ring-orange-500/20 dark:border-orange-500/40 dark:bg-zinc-800 dark:text-white'
                  : 'border-transparent text-zinc-600 hover:bg-white/60 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              <span
                className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
                  activeTab === 'size-guide'
                    ? 'bg-orange-500 text-white'
                    : 'bg-zinc-200 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400'
                }`}
              >
                3
              </span>
              <Sparkles
                className={`h-3.5 w-3.5 shrink-0 ${
                  activeTab === 'size-guide' ? 'text-orange-500' : 'text-zinc-400'
                }`}
              />
              <span>Listing Size Guide</span>
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
          {activeTab === 'naming' && (
            <FileNamingPanel
              mode="print"
              layout="two-column"
              config={namingConfig}
              onChange={onNamingChange}
              orientation={orientation}
              printExt={exportFormat === 'png' ? 'png' : 'jpg'}
              activePresetId={activePresetId}
              printPresets={printPresets}
              targetDpi={targetDpi}
              onOpenCropPreview={onOpenCropPreview}
            />
          )}

          {activeTab === 'export' && (
            <>
              {/* Output Format */}
              <div>
                <span className="block text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                  File Format ({targetDpi} DPI)
                </span>
                <div className="mt-1.5 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={isExporting}
                    onClick={() => onExportFormatChange('jpeg')}
                    className={`rounded-xl border px-3 py-2.5 text-left text-xs transition disabled:opacity-60 ${
                      exportFormat === 'jpeg'
                        ? 'border-orange-500 bg-orange-50/70 text-orange-700 ring-1 ring-orange-500/30 dark:bg-orange-500/10 dark:text-orange-300'
                        : 'border-zinc-200 text-zinc-600 hover:bg-zinc-50 dark:border-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-900'
                    }`}
                  >
                    <div className="font-semibold">JPEG ({targetDpi} DPI)</div>
                    <div className="mt-0.5 text-[10px] opacity-80">Best for Etsy 20 MB cap</div>
                  </button>
                  <button
                    type="button"
                    disabled={isExporting}
                    onClick={() => onExportFormatChange('png')}
                    className={`rounded-xl border px-3 py-2.5 text-left text-xs transition disabled:opacity-60 ${
                      exportFormat === 'png'
                        ? 'border-orange-500 bg-orange-50/70 text-orange-700 ring-1 ring-orange-500/30 dark:bg-orange-500/10 dark:text-orange-300'
                        : 'border-zinc-200 text-zinc-600 hover:bg-zinc-50 dark:border-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-900'
                    }`}
                  >
                    <div className="font-semibold">PNG ({targetDpi} DPI)</div>
                    <div className="mt-0.5 text-[10px] opacity-80">Lossless (larger files)</div>
                  </button>
                </div>
              </div>

              {/* Etsy 20 MB Cap Toggle */}
              <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-3.5 dark:border-zinc-800 dark:bg-zinc-900/60">
                <label className="flex cursor-pointer items-start gap-2.5">
                  <input
                    type="checkbox"
                    checked={exportFormat === 'jpeg' && keepUnder20MB}
                    disabled={exportFormat === 'png' || isExporting}
                    onChange={(e) => onKeepUnder20MBChange(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-zinc-300 accent-orange-600 disabled:opacity-50"
                  />
                  <div>
                    <span className="block text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                      Keep each file under 20 MB (Etsy Limit)
                    </span>
                    <span className="mt-0.5 block text-[11px] text-zinc-500 dark:text-zinc-400">
                      {exportFormat === 'png'
                        ? 'Lossless PNG ignores JPEG compression cap. Switch to JPEG to enforce < 20 MB.'
                        : `Automatically binary-searches JPEG quality so every ${targetDpi} DPI print stays safely under 20 MB.`}
                    </span>
                  </div>
                </label>
              </div>

              {/* Optional Transparency Flatten Color (only shown when image actually has transparent pixels) */}
              {hasAlphaChannel && (
                <div className="rounded-xl border border-zinc-200 bg-zinc-50/70 p-3.5 dark:border-zinc-800 dark:bg-zinc-900/50">
                  <label className="flex cursor-pointer items-start gap-2.5">
                    <input
                      type="checkbox"
                      checked={flattenTransparency}
                      disabled={isExporting}
                      onChange={(e) => onFlattenTransparencyChange(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-zinc-300 accent-orange-600 disabled:opacity-50"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                          Fill Transparent Areas (Optional)
                        </span>
                        {flattenTransparency && (
                          <span className="font-mono text-[11px] uppercase text-zinc-500 dark:text-zinc-400">
                            {bgColor}
                          </span>
                        )}
                      </div>
                      <span className="mt-0.5 block text-[11px] text-zinc-500 dark:text-zinc-400">
                        {flattenTransparency
                          ? 'Transparent pixels will be flattened onto the selected background color.'
                          : exportFormat === 'png'
                            ? 'Transparency will be preserved in exported PNG files.'
                            : 'JPEG cannot store transparency — unfilled transparent pixels will export as black unless you enable fill or switch to PNG.'}
                      </span>
                    </div>
                  </label>

                  {flattenTransparency && (
                    <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-zinc-200/80 pt-3 dark:border-zinc-800">
                      {BG_COLOR_SWATCHES.map((swatch) => (
                        <button
                          key={swatch.hex}
                          type="button"
                          disabled={isExporting}
                          title={swatch.name}
                          onClick={() => onBgColorChange(swatch.hex)}
                          className={`h-7 w-7 rounded-lg border transition disabled:opacity-60 ${
                            bgColor.toUpperCase() === swatch.hex
                              ? 'scale-110 border-orange-500 ring-2 ring-orange-500/30'
                              : 'border-zinc-300 dark:border-zinc-600'
                          }`}
                          style={{ backgroundColor: swatch.hex }}
                        />
                      ))}
                      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-2 py-1 text-xs text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300">
                        <input
                          type="color"
                          disabled={isExporting}
                          value={bgColor}
                          onChange={(e) => onBgColorChange(e.target.value)}
                          className="h-5 w-6 cursor-pointer border-0 bg-transparent p-0"
                        />
                        Custom
                      </label>
                    </div>
                  )}
                </div>
              )}

              {/* Low-Resolution Export Quality Warning */}
              {lowResShortLabels.length > 0 && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-300 bg-red-50 p-3 text-xs text-red-900 dark:border-red-500/40 dark:bg-red-950/40 dark:text-red-200"
                >
                  <div className="flex items-start gap-2">
                    <AlertOctagon className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
                    <div>
                      <p className="font-semibold">
                        {lowResShortLabels.length === ratioCount
                          ? `All ${ratioCount} print ${ratioCount === 1 ? 'ratio requires' : 'ratios require'} heavy upscaling (>2×)`
                          : `${lowResShortLabels.length} of ${ratioCount} print ratios require heavy upscaling (>2×)`}
                      </p>
                      <p className="mt-0.5 text-[11px] opacity-90">
                        Affected: {lowResShortLabels.join(', ')}. Effective print sharpness drops
                        below {Math.round(targetDpi / 2)} DPI and may look blurry when printed
                        large.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Export Progress Bar */}
              {progress && (
                <div className="rounded-xl border border-orange-500/30 bg-orange-50/70 p-3 dark:bg-orange-500/10">
                  <div className="flex items-center justify-between text-xs font-medium text-orange-800 dark:text-orange-300">
                    <span className="flex items-center gap-1.5 truncate">
                      <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
                      {progress.label}
                    </span>
                    <span className="ml-2 shrink-0">{progressPercent}%</span>
                  </div>
                  <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-orange-200 dark:bg-orange-950">
                    <div
                      className="h-full rounded-full bg-orange-500 transition-all duration-200"
                      style={{ width: `${progressPercent}%` }}
                    />
                  </div>
                </div>
              )}

              {exportError && (
                <div className="rounded-xl border border-red-300 bg-red-50 p-3 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300">
                  {exportError}
                </div>
              )}

              {/* Primary Download Buttons */}
              <div className="space-y-2.5 pt-1">
                <button
                  type="button"
                  disabled={isExporting}
                  onClick={onDownloadZip}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-orange-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-orange-500 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <Archive className="h-4 w-4" />
                  {ratioCount === 1
                    ? 'Download Active Ratio as ZIP'
                    : `Download All ${ratioCount} Ratios as ZIP`}
                </button>

                <button
                  type="button"
                  disabled={isExporting}
                  onClick={() => setShowIndividualFiles((prev) => !prev)}
                  aria-expanded={showIndividualFiles}
                  className={`flex w-full items-center justify-between gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 ${
                    showIndividualFiles
                      ? 'border-orange-500/50 bg-orange-50/60 text-orange-800 dark:bg-orange-500/10 dark:text-orange-200'
                      : 'border-zinc-300 bg-white text-zinc-800 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700'
                  }`}
                >
                  <span className="w-4" aria-hidden="true" />
                  <span className="inline-flex items-center gap-2">
                    <FileDown className="h-4 w-4 text-orange-500" />
                    Download Individual Files
                  </span>
                  {showIndividualFiles ? (
                    <ChevronUp className="h-4 w-4 shrink-0 opacity-70" />
                  ) : (
                    <ChevronDown className="h-4 w-4 shrink-0 opacity-70" />
                  )}
                </button>

                {/* Staged Individual Files List */}
                {showIndividualFiles && (
                  <div className="overflow-hidden rounded-xl border border-zinc-200 bg-zinc-50/70 dark:border-zinc-800 dark:bg-zinc-900/60">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 bg-zinc-100/80 px-3.5 py-2.5 dark:border-zinc-800 dark:bg-zinc-900">
                      <span className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                        Staged Files ({printPresets.length})
                      </span>
                      <button
                        type="button"
                        disabled={isExporting}
                        onClick={onDownloadIndividual}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-orange-600 px-3 py-1 text-xs font-semibold text-white shadow-2xs transition hover:bg-orange-500 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        <FileDown className="h-3.5 w-3.5" />
                        Download All ({printPresets.length})
                      </button>
                    </div>

                    <div className="divide-y divide-zinc-200/80 dark:divide-zinc-800">
                      {printPresets.map((preset, index) => {
                        const oriented = getOrientedPrintPreset(preset, orientation);
                        const ext = exportFormat === 'png' ? 'png' : 'jpg';
                        const filename = formatPrintFilename(
                          namingConfig,
                          preset,
                          orientation,
                          ext,
                          index
                        );
                        const isThisExporting = isExporting && exportingPresetId === preset.id;
                        const savedBytes = downloadedSizes[preset.id];

                        return (
                          <div
                            key={preset.id}
                            className="flex items-center justify-between gap-3 bg-white px-3.5 py-2.5 dark:bg-zinc-950/60"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="inline-flex shrink-0 items-center rounded bg-zinc-100 px-1.5 py-0.5 text-[10px] font-semibold text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                                  {oriented.shortLabel}
                                </span>
                                <span className="break-all font-mono text-xs text-zinc-900 dark:text-zinc-100">
                                  {filename}
                                </span>
                              </div>
                              <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] text-zinc-500 dark:text-zinc-400">
                                <span>
                                  {oriented.width.toLocaleString()} ×{' '}
                                  {oriented.height.toLocaleString()} px @ {targetDpi} DPI
                                </span>
                                <span>• {oriented.sizesSummary}</span>
                                {savedBytes !== undefined && (
                                  <span className="inline-flex items-center gap-1 font-medium text-emerald-600 dark:text-emerald-400">
                                    • <CheckCircle2 className="h-3 w-3" />
                                    {formatBytes(savedBytes)}
                                  </span>
                                )}
                              </div>
                            </div>

                            <button
                              type="button"
                              disabled={isExporting}
                              onClick={() => onDownloadSingle(preset)}
                              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-zinc-700 transition hover:border-orange-500/60 hover:bg-orange-50/50 hover:text-orange-700 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-orange-500/50 dark:hover:bg-orange-500/10 dark:hover:text-orange-300"
                            >
                              {isThisExporting ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin text-orange-500" />
                              ) : (
                                <Download className="h-3.5 w-3.5 text-orange-500" />
                              )}
                              <span>Download</span>
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Export Confirmation */}
              {lastExportSummary && (
                <div className="rounded-xl border border-emerald-500/30 bg-emerald-50/70 p-3 text-xs text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300">
                  <div className="flex items-center gap-1.5 font-semibold">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      {lastExportSummary.mode === 'zip'
                        ? `ZIP Saved (${formatBytes(lastExportSummary.totalZipBytes ?? 0)})`
                        : lastExportSummary.folderName
                          ? `Saved ${lastExportSummary.files.length} file${lastExportSummary.files.length > 1 ? 's' : ''} to "${lastExportSummary.folderName}" @ ${targetDpi} DPI`
                          : `Saved ${lastExportSummary.files.length} file${lastExportSummary.files.length > 1 ? 's' : ''} @ ${targetDpi} DPI`}
                    </span>
                  </div>
                  {lastExportSummary.mode === 'zip' &&
                    (lastExportSummary.totalZipBytes ?? 0) > ETSY_DIGITAL_MAX_MB * 1024 * 1024 && (
                      <p className="mt-1 flex items-start gap-1.5 text-[11px] text-amber-700 dark:text-amber-300">
                        <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                        <span>
                          Combined ZIP is over 20 MB. Upload using &ldquo;Download {ratioCount}{' '}
                          Individual {ratioCount === 1 ? 'File' : 'Files'}&rdquo; instead — Etsy
                          allows up to 5 separate 20 MB files per digital listing!
                        </span>
                      </p>
                    )}
                </div>
              )}
            </>
          )}
          {activeTab === 'size-guide' && (
            <SizeGuideStudio
              artwork={artwork}
              printState={printState}
              onOrientationChange={onOrientationChange}
              namingConfig={namingConfig}
              config={sizeGuideConfig}
              onConfigChange={onSizeGuideConfigChange}
              printPresets={printPresets}
              targetDpi={targetDpi}
              defaultAutoCompress1MB={defaultAutoCompress1MB}
              variant="inline"
            />
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-zinc-200 bg-zinc-50 px-6 py-3 dark:border-zinc-800 dark:bg-zinc-900/50">
          {activeTab === 'naming' && (
            <>
              <button
                type="button"
                disabled={isExporting}
                onClick={onClose}
                className="rounded-lg border border-zinc-300 bg-white px-4 py-1.5 text-xs font-semibold text-zinc-700 transition hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('export')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-orange-600 px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-orange-500"
              >
                <span>Continue to Export</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </>
          )}

          {activeTab === 'export' && (
            <>
              <button
                type="button"
                disabled={isExporting}
                onClick={() => setActiveTab('naming')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-zinc-700 transition hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>File Naming</span>
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isExporting}
                  onClick={() => setActiveTab('size-guide')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-orange-500/40 bg-orange-500/10 px-3.5 py-1.5 text-xs font-semibold text-orange-700 transition hover:bg-orange-500/20 disabled:cursor-not-allowed disabled:opacity-50 dark:text-orange-300"
                >
                  <span>Listing Size Guide</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  disabled={isExporting}
                  onClick={onClose}
                  className="rounded-lg border border-zinc-300 bg-white px-4 py-1.5 text-xs font-semibold text-zinc-700 transition hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
                >
                  Close
                </button>
              </div>
            </>
          )}

          {activeTab === 'size-guide' && (
            <>
              <button
                type="button"
                disabled={isExporting}
                onClick={() => setActiveTab('export')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-zinc-700 transition hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Export &amp; Download</span>
              </button>
              <button
                type="button"
                disabled={isExporting}
                onClick={onClose}
                className="rounded-lg border border-zinc-300 bg-white px-4 py-1.5 text-xs font-semibold text-zinc-700 transition hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
              >
                Close
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
