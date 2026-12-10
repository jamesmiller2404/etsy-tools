import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  Loader2,
  Palette,
  RectangleHorizontal,
  RectangleVertical,
  Ruler,
  Sparkles,
  Type,
  X,
  Zap,
} from 'lucide-react';
import { Orientation, PRINT_PRESETS, PrintPreset } from '../config/presets';
import { getDefaultSizeGuideFooter } from '../config/settings';
import { SharedPrintState, UploadedArtwork } from '../types/artwork';
import { formatBytes } from '../utils/exportImage';
import { formatSizeGuideFilename, NamingConfig } from '../utils/fileNaming';
import { pickSaveFileTarget, writeToSaveFileTarget } from '../utils/fileSave';
import {
  exportSizeGuideJpeg,
  getSizeGuideExportDimensions,
  renderSizeGuideToCanvas,
  SIZE_GUIDE_THEMES,
  SizeGuideAspect,
  SizeGuideConfig,
  SizeGuideThemeId,
  SizeGuideUnits,
} from '../utils/sizeGuideGenerator';
import { SafeZoneOverlay } from './SafeZoneOverlay';

interface SizeGuideStudioProps {
  artwork: UploadedArtwork;
  printState: SharedPrintState;
  onOrientationChange?: (orientation: Orientation) => void;
  namingConfig: NamingConfig;
  config: SizeGuideConfig;
  onConfigChange: (next: SizeGuideConfig) => void;
  printPresets?: PrintPreset[];
  targetDpi?: number;
  defaultAutoCompress1MB?: boolean;
  variant?: 'inline' | 'modal';
  onClose?: () => void;
}

const ASPECT_OPTIONS: Array<{ id: SizeGuideAspect; label: string; dims: string }> = [
  { id: '4:3', label: '4:3 Landscape', dims: '3000×2250' },
  { id: '1:1', label: '1:1 Square', dims: '2000×2000' },
];

const UNIT_OPTIONS: Array<{ id: SizeGuideUnits; label: string }> = [
  { id: 'in', label: 'Inches' },
  { id: 'both', label: 'In + cm' },
  { id: 'cm', label: 'Metric (cm)' },
];

export const SizeGuideStudio: React.FC<SizeGuideStudioProps> = ({
  artwork,
  printState,
  onOrientationChange,
  namingConfig,
  config,
  onConfigChange,
  printPresets = PRINT_PRESETS,
  targetDpi = printPresets[0]?.dpi ?? 300,
  defaultAutoCompress1MB = true,
  variant = 'inline',
  onClose,
}) => {
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [showSafeZones, setShowSafeZones] = useState(false);
  const [autoCompress1MB, setAutoCompress1MB] = useState(defaultAutoCompress1MB);
  const [isExporting, setIsExporting] = useState(false);
  const [lastExport, setLastExport] = useState<{ filename: string; sizeBytes: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setAutoCompress1MB(defaultAutoCompress1MB);
  }, [defaultAutoCompress1MB]);

  // Close modal on Escape
  useEffect(() => {
    if (variant !== 'modal' || !onClose) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [variant, onClose]);

  // Live preview render using lightweight proxy artwork
  useEffect(() => {
    const canvas = previewCanvasRef.current;
    if (!canvas) return;
    renderSizeGuideToCanvas(canvas, artwork, printState, config, false, printPresets);
  }, [artwork, printState, config, printPresets]);

  const exportDims = getSizeGuideExportDimensions(config.aspect);
  const previewFilename = formatSizeGuideFilename(namingConfig, config.aspect);

  const handleDownload = async () => {
    if (isExporting) return;
    setError(null);

    const saveTarget = await pickSaveFileTarget(previewFilename, 'image/jpeg');
    if (saveTarget === 'cancelled') return;

    setIsExporting(true);
    try {
      await new Promise((r) => setTimeout(r, 25));
      const blob = await exportSizeGuideJpeg(artwork, printState, config, {
        autoCompress1MB,
        printPresets,
      });
      await writeToSaveFileTarget(saveTarget, blob);
      setLastExport({ filename: saveTarget.filename, sizeBytes: blob.size });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to export Size Guide graphic.');
    } finally {
      setIsExporting(false);
    }
  };

  const studioBody = (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* Left: Live Rendered Size Guide Graphic */}
      <div className="space-y-3 lg:col-span-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-md bg-orange-500/15 px-2 py-0.5 text-xs font-semibold text-orange-600 dark:text-orange-400">
              <Sparkles className="h-3 w-3" />
              Consumer Print Size Guide
            </span>
            <span className="text-xs text-zinc-600 dark:text-zinc-400">
              {exportDims.width} × {exportDims.height} px • Synced with your Mode 1{' '}
              {printState.orientation} crops
            </span>
          </div>

          {config.aspect === '4:3' && (
            <button
              type="button"
              onClick={() => setShowSafeZones((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                showSafeZones
                  ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                  : 'border-zinc-300 bg-white text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300'
              }`}
            >
              {showSafeZones ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
              {showSafeZones ? 'Safe Zones On' : 'Safe Zones Off'}
            </button>
          )}
        </div>

        <div className="flex items-center justify-center rounded-xl border border-zinc-200 bg-zinc-100/80 p-3 sm:p-4 dark:border-zinc-800 dark:bg-zinc-950">
          <div
            className="relative w-full overflow-hidden rounded-lg shadow-md"
            style={{
              aspectRatio: config.aspect === '4:3' ? '4 / 3' : '1 / 1',
              maxWidth: config.aspect === '1:1' ? '520px' : '100%',
            }}
          >
            <canvas ref={previewCanvasRef} className="block h-full w-full" />
            <SafeZoneOverlay visible={config.aspect === '4:3' && showSafeZones} />
          </div>
        </div>

        <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
          Each of the {printPresets.length} {printPresets.length === 1 ? 'card' : 'cards'} displays
          your actual cropped artwork from Mode 1 along with its proportional step-down frame sizes.
          Adjust any ratio crop in Mode 1 to update this graphic automatically.
        </p>
      </div>

      {/* Right: Customization & Export Controls */}
      <div className="space-y-4 lg:col-span-5">
        <div className="rounded-xl border border-zinc-200 bg-white p-4 shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
          {/* Print Orientation Switcher (Synced with Mode 1 Portrait & Landscape Crops) */}
          {onOrientationChange && (
            <div className="mb-4">
              <span className="block text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                Print Orientation (Uses Mode 1 Crops)
              </span>
              <div className="mt-1.5 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onOrientationChange('portrait')}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                    printState.orientation === 'portrait'
                      ? 'border-orange-500 bg-orange-50/70 text-orange-700 dark:bg-orange-500/10 dark:text-orange-300'
                      : 'border-zinc-200 text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-400 dark:hover:bg-zinc-800'
                  }`}
                >
                  <RectangleVertical className="h-3.5 w-3.5" />
                  Portrait
                </button>
                <button
                  type="button"
                  onClick={() => onOrientationChange('landscape')}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                    printState.orientation === 'landscape'
                      ? 'border-orange-500 bg-orange-50/70 text-orange-700 dark:bg-orange-500/10 dark:text-orange-300'
                      : 'border-zinc-200 text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-400 dark:hover:bg-zinc-800'
                  }`}
                >
                  <RectangleHorizontal className="h-3.5 w-3.5" />
                  Landscape
                </button>
              </div>
            </div>
          )}

          {/* Output Aspect Ratio */}
          <div>
            <span className="block text-xs font-semibold text-zinc-800 dark:text-zinc-200">
              Listing Image Format
            </span>
            <div className="mt-1.5 grid grid-cols-2 gap-2">
              {ASPECT_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onConfigChange({ ...config, aspect: opt.id })}
                  className={`rounded-lg border px-3 py-2 text-left text-xs transition ${
                    config.aspect === opt.id
                      ? 'border-orange-500 bg-orange-50/70 text-orange-700 dark:bg-orange-500/10 dark:text-orange-300'
                      : 'border-zinc-200 text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-400 dark:hover:bg-zinc-800'
                  }`}
                >
                  <div className="font-semibold">{opt.label}</div>
                  <div className="mt-0.5 text-[10px] opacity-80">{opt.dims} px</div>
                </button>
              ))}
            </div>
          </div>

          {/* Visual Theme */}
          <div className="mt-4">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-zinc-800 dark:text-zinc-200">
              <Palette className="h-3.5 w-3.5 text-orange-500" />
              Card Theme
            </span>
            <div className="mt-1.5 grid grid-cols-3 gap-1.5">
              {(Object.keys(SIZE_GUIDE_THEMES) as SizeGuideThemeId[]).map((themeId) => {
                const theme = SIZE_GUIDE_THEMES[themeId];
                const isActive = config.theme === themeId;
                return (
                  <button
                    key={themeId}
                    type="button"
                    onClick={() => onConfigChange({ ...config, theme: themeId })}
                    className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                      isActive
                        ? 'border-orange-500 bg-orange-50/70 text-orange-700 dark:bg-orange-500/10 dark:text-orange-300'
                        : 'border-zinc-200 text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-400 dark:hover:bg-zinc-800'
                    }`}
                  >
                    <span
                      className="h-3.5 w-3.5 shrink-0 rounded-full border border-zinc-300 dark:border-zinc-600"
                      style={{ backgroundColor: theme.palette.bg }}
                    />
                    <span className="truncate">{theme.name.split(' ')[0]}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Units */}
          <div className="mt-4">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-zinc-800 dark:text-zinc-200">
              <Ruler className="h-3.5 w-3.5 text-orange-500" />
              Measurement Units
            </span>
            <div className="mt-1.5 grid grid-cols-3 gap-1.5">
              {UNIT_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onConfigChange({ ...config, units: opt.id })}
                  className={`rounded-lg border px-2 py-1.5 text-xs font-medium transition ${
                    config.units === opt.id
                      ? 'border-orange-500 bg-orange-50/70 text-orange-700 dark:bg-orange-500/10 dark:text-orange-300'
                      : 'border-zinc-200 text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-400 dark:hover:bg-zinc-800'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Custom Copy & Shop Branding */}
          <div className="mt-4 space-y-2.5 border-t border-zinc-200 pt-3.5 dark:border-zinc-800">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-zinc-800 dark:text-zinc-200">
              <Type className="h-3.5 w-3.5 text-orange-500" />
              Text &amp; Branding
            </span>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
                  Headline
                </label>
                <input
                  type="text"
                  maxLength={40}
                  value={config.headline}
                  onChange={(e) => onConfigChange({ ...config, headline: e.target.value })}
                  placeholder="Print Size Guide"
                  className="mt-1 w-full rounded-lg border border-zinc-300 bg-zinc-50 px-2.5 py-1.5 text-xs text-zinc-900 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                />
              </div>

              <div>
                <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
                  Shop Name (Optional)
                </label>
                <input
                  type="text"
                  maxLength={32}
                  value={config.shopName}
                  onChange={(e) => onConfigChange({ ...config, shopName: e.target.value })}
                  placeholder="Your Etsy Shop"
                  className="mt-1 w-full rounded-lg border border-zinc-300 bg-zinc-50 px-2.5 py-1.5 text-xs text-zinc-900 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
                Footer Note
              </label>
              <input
                type="text"
                maxLength={100}
                value={config.footerText}
                onChange={(e) => onConfigChange({ ...config, footerText: e.target.value })}
                placeholder={getDefaultSizeGuideFooter(targetDpi)}
                className="mt-1 w-full rounded-lg border border-zinc-300 bg-zinc-50 px-2.5 py-1.5 text-xs text-zinc-900 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              />
            </div>
          </div>

          {/* Auto-Compress < 1 MB */}
          <div className="mt-4 rounded-lg border border-zinc-200 bg-zinc-50 p-2.5 dark:border-zinc-800 dark:bg-zinc-950/70">
            <label className="flex cursor-pointer items-start gap-2">
              <input
                type="checkbox"
                checked={autoCompress1MB}
                onChange={(e) => setAutoCompress1MB(e.target.checked)}
                className="mt-0.5 h-3.5 w-3.5 rounded accent-orange-600"
              />
              <span className="text-xs text-zinc-800 dark:text-zinc-200">
                <strong className="inline-flex items-center gap-1">
                  <Zap className="h-3 w-3 text-orange-500" />
                  Auto-Compress &lt; 1 MB
                </strong>{' '}
                <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  for crisp, fast Etsy listing uploads
                </span>
              </span>
            </label>
          </div>

          {error && (
            <div className="mt-3 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300">
              {error}
            </div>
          )}

          {/* Export Button */}
          <div className="mt-4 space-y-2">
            <button
              type="button"
              disabled={isExporting}
              onClick={handleDownload}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-orange-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-orange-500 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isExporting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Generating {exportDims.width}×{exportDims.height} JPEG...
                </>
              ) : (
                <>
                  <Download className="h-4 w-4" />
                  Download Size Guide ({exportDims.width}×{exportDims.height})
                </>
              )}
            </button>
            <p className="break-all text-center font-mono text-[10px] text-zinc-500 dark:text-zinc-400">
              {previewFilename}
            </p>
          </div>

          {lastExport && (
            <div className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-emerald-500/30 bg-emerald-50/70 px-3 py-2 text-xs text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-300">
              <div className="flex min-w-0 items-center gap-1.5">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate font-medium">{lastExport.filename}</span>
              </div>
              <span className="shrink-0 font-semibold">{formatBytes(lastExport.sizeBytes)}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  if (variant === 'modal') {
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
        onClick={onClose}
        role="dialog"
        aria-modal="true"
        aria-labelledby="size-guide-modal-title"
      >
        <div
          className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-zinc-50 text-zinc-900 shadow-2xl dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between border-b border-zinc-200 bg-white px-5 py-3.5 dark:border-zinc-800 dark:bg-zinc-900">
            <div>
              <h2
                id="size-guide-modal-title"
                className="text-base font-semibold text-zinc-900 dark:text-white"
              >
                Listing Print Size Guide Generator
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Create a buyer-facing graphic showcasing your {printPresets.length} cropped print{' '}
                {printPresets.length === 1 ? 'ratio' : 'ratios'} &amp; step-down sizes ({targetDpi}{' '}
                DPI)
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Size Guide Generator"
              className="rounded-lg p-1.5 text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-5">{studioBody}</div>
        </div>
      </div>
    );
  }

  return studioBody;
};
