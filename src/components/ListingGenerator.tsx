import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import JSZip from 'jszip';
import {
  AlertOctagon,
  AlertTriangle,
  Archive,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Loader2,
  Palette,
  Sparkles,
  Store,
  Zap,
} from 'lucide-react';
import {
  BG_COLOR_SWATCHES,
  LISTING_PRESETS,
  ListingPreset,
  Orientation,
  PrintPreset,
} from '../config/presets';
import { SharedPrintState, UploadedArtwork } from '../types/artwork';
import {
  computeSyncedCropBox,
  CropBox,
  exportUnderSizeLimit,
  formatBytes,
  renderCropToCanvas,
} from '../utils/exportImage';
import { pickSaveFileTarget, writeToSaveFileTarget } from '../utils/fileSave';
import {
  formatListingFilename,
  formatListingZipName,
  formatSizeGuideFilename,
  NamingConfig,
} from '../utils/fileNaming';
import { assessCropQuality } from '../utils/resolution';
import {
  exportSizeGuideJpeg,
  SizeGuideConfig,
} from '../utils/sizeGuideGenerator';
import { CropLightboxModal, CropPreviewSlide } from './CropLightboxModal';
import { CropperEditor } from './CropperEditor';
import { FileNamingPanel } from './FileNamingPanel';
import { SafeZoneOverlay } from './SafeZoneOverlay';
import { SizeGuideStudio } from './SizeGuideStudio';

interface ListingGeneratorProps {
  artwork: UploadedArtwork;
  namingConfig: NamingConfig;
  onNamingChange: (next: NamingConfig) => void;
  printState: SharedPrintState;
  onPrintStateChange: React.Dispatch<React.SetStateAction<SharedPrintState>>;
  sizeGuideConfig: SizeGuideConfig;
  onSizeGuideConfigChange: (next: SizeGuideConfig) => void;
  printPresets: PrintPreset[];
  targetDpi: number;
  defaultBgColor: string;
  defaultAutoCompress1MB: boolean;
  defaultShowSafeZones: boolean;
}

type ListingSelectionId = ListingPreset['id'] | 'size-guide';

export const ListingGenerator: React.FC<ListingGeneratorProps> = ({
  artwork,
  namingConfig,
  onNamingChange,
  printState,
  onPrintStateChange,
  sizeGuideConfig,
  onSizeGuideConfigChange,
  printPresets,
  targetDpi,
  defaultBgColor,
  defaultAutoCompress1MB,
  defaultShowSafeZones,
}) => {
  const [selectedView, setSelectedView] = useState<ListingSelectionId>('listing-landscape');
  const activePresetId: ListingPreset['id'] =
    selectedView === 'size-guide' ? 'listing-landscape' : selectedView;
  const [crops, setCrops] = useState<Partial<Record<ListingPreset['id'], CropBox>>>({});
  const [showSafeZones, setShowSafeZones] = useState(defaultShowSafeZones);
  const [bgColor, setBgColor] = useState(defaultBgColor);
  const [autoCompress1MB, setAutoCompress1MB] = useState(defaultAutoCompress1MB);
  const [cropVersion, setCropVersion] = useState(0);
  const [lightboxPresetId, setLightboxPresetId] = useState<string | null>(null);

  useEffect(() => {
    setShowSafeZones(defaultShowSafeZones);
  }, [defaultShowSafeZones]);

  useEffect(() => {
    setBgColor(defaultBgColor);
  }, [defaultBgColor]);

  useEffect(() => {
    setAutoCompress1MB(defaultAutoCompress1MB);
  }, [defaultAutoCompress1MB]);

  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState<string | null>(null);
  const [lastExport, setLastExport] = useState<{
    label: string;
    filename: string;
    sizeBytes: number;
    width: number;
    height: number;
  } | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  const mainPreviewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const squareThumbCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const mobileThumbCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    setCrops({});
    setLastExport(null);
    setExportError(null);
    setCropVersion((v) => v + 1);
  }, [artwork]);

  const activePreset = useMemo(
    () => LISTING_PRESETS.find((p) => p.id === activePresetId) ?? LISTING_PRESETS[0],
    [activePresetId]
  );

  const activeAspect = activePreset.width / activePreset.height;

  const getCropForPreset = useCallback(
    (preset: ListingPreset): CropBox => {
      if (crops[preset.id]) return crops[preset.id]!;
      return computeSyncedCropBox(artwork.width, artwork.height, preset.width / preset.height);
    },
    [crops, artwork.width, artwork.height]
  );

  const activeCrop = useMemo(
    () => getCropForPreset(activePreset),
    [getCropForPreset, activePreset]
  );

  const activeInitialCrop = useMemo(
    () => getCropForPreset(activePreset),
    // Only feed initialCrop on preset switch / new artwork
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activePreset, cropVersion, artwork]
  );

  const handleCropChange = useCallback(
    (crop: CropBox) => {
      setCrops((prev) => ({ ...prev, [activePresetId]: crop }));
    },
    [activePresetId]
  );

  const activeCropX = Math.round(activeCrop.x);
  const activeCropY = Math.round(activeCrop.y);
  const activeCropW = Math.round(activeCrop.width);
  const activeCropH = Math.round(activeCrop.height);

  // Live canvas preview using lightweight <=1600px proxy image (exports still use full-res artwork.image)
  useEffect(() => {
    const canvas = mainPreviewCanvasRef.current;
    if (!canvas) return;

    const previewWidth = 560;
    const previewHeight = Math.max(70, Math.round(previewWidth / activeAspect));
    const s = artwork.previewScale;
    const rendered = renderCropToCanvas(
      artwork.previewImage,
      {
        x: activeCropX * s,
        y: activeCropY * s,
        width: activeCropW * s,
        height: activeCropH * s,
      },
      previewWidth,
      previewHeight,
      bgColor
    );

    canvas.width = previewWidth;
    canvas.height = previewHeight;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, previewWidth, previewHeight);
      ctx.drawImage(rendered, 0, 0);
    }

    // If 4:3 Listing Landscape is active, also draw live 1:1 and 5:4 center crops
    if (activePreset.supportsSafeZone) {
      // 1:1 Search Grid thumbnail (center 75% width of 4:3)
      const sqCanvas = squareThumbCanvasRef.current;
      if (sqCanvas) {
        const sqSize = 180;
        sqCanvas.width = sqSize;
        sqCanvas.height = sqSize;
        const sqCtx = sqCanvas.getContext('2d');
        if (sqCtx) {
          const srcW = rendered.width * 0.75;
          const srcX = (rendered.width - srcW) / 2;
          sqCtx.drawImage(rendered, srcX, 0, srcW, rendered.height, 0, 0, sqSize, sqSize);
        }
      }

      // 5:4 Mobile / Shop Grid thumbnail (center 93.75% width of 4:3)
      const mobCanvas = mobileThumbCanvasRef.current;
      if (mobCanvas) {
        const mobW = 200;
        const mobH = 160;
        mobCanvas.width = mobW;
        mobCanvas.height = mobH;
        const mobCtx = mobCanvas.getContext('2d');
        if (mobCtx) {
          const srcW = rendered.width * 0.9375;
          const srcX = (rendered.width - srcW) / 2;
          mobCtx.drawImage(rendered, srcX, 0, srcW, rendered.height, 0, 0, mobW, mobH);
        }
      }
    }
  }, [
    artwork,
    activeCropX,
    activeCropY,
    activeCropW,
    activeCropH,
    activeAspect,
    activePreset.supportsSafeZone,
    bgColor,
  ]);

  const buildFilename = (preset: ListingPreset, index?: number): string => {
    const resolvedIndex =
      index !== undefined
        ? index
        : Math.max(
            0,
            LISTING_PRESETS.findIndex((p) => p.id === preset.id)
          );
    return formatListingFilename(namingConfig, preset, resolvedIndex);
  };

  const handleDownloadPreset = async (preset: ListingPreset) => {
    if (isExporting) return;
    setExportError(null);

    const filename = buildFilename(preset);
    const saveTarget = await pickSaveFileTarget(filename, 'image/jpeg');
    if (saveTarget === 'cancelled') return;

    setIsExporting(true);
    setExportProgress(`Compressing ${preset.label}...`);

    try {
      await new Promise((r) => setTimeout(r, 25));
      const crop = getCropForPreset(preset);
      const blob = await exportUnderSizeLimit(
        artwork.image,
        crop,
        preset.width,
        preset.height,
        {
          dpi: 72,
          maxSizeMB: preset.defaultMaxSizeMB,
          bgColor,
          enforceLimit: autoCompress1MB,
          format: 'jpeg',
        }
      );

      await writeToSaveFileTarget(saveTarget, blob);
      setLastExport({
        label: preset.label,
        filename: saveTarget.filename,
        sizeBytes: blob.size,
        width: preset.width,
        height: preset.height,
      });
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Failed to export image.');
    } finally {
      setIsExporting(false);
      setExportProgress(null);
    }
  };

  const handleDownloadActive = () => handleDownloadPreset(activePreset);

  const handleDownloadAllZip = async () => {
    if (isExporting) return;
    setExportError(null);

    const zipFilename = formatListingZipName(namingConfig);
    const saveTarget = await pickSaveFileTarget(zipFilename, 'application/zip');
    if (saveTarget === 'cancelled') return;

    setIsExporting(true);

    try {
      const zip = new JSZip();

      for (let i = 0; i < LISTING_PRESETS.length; i++) {
        const preset = LISTING_PRESETS[i];
        setExportProgress(`Generating ${i + 1}/${LISTING_PRESETS.length}: ${preset.label}...`);
        await new Promise((r) => setTimeout(r, 25));

        const crop = getCropForPreset(preset);
        const blob = await exportUnderSizeLimit(
          artwork.image,
          crop,
          preset.width,
          preset.height,
          {
            dpi: 72,
            maxSizeMB: preset.defaultMaxSizeMB,
            bgColor,
            enforceLimit: autoCompress1MB,
            format: 'jpeg',
          }
        );
        zip.file(buildFilename(preset, i), blob, { compression: 'STORE' });
      }

      // Also include the buyer-facing Print Size Guide graphic synced with Mode 1 crops
      setExportProgress('Generating Print Size Guide Graphic...');
      await new Promise((r) => setTimeout(r, 25));
      const sizeGuideBlob = await exportSizeGuideJpeg(artwork, printState, sizeGuideConfig, {
        autoCompress1MB,
        printPresets,
      });
      zip.file(
        formatSizeGuideFilename(namingConfig, sizeGuideConfig.aspect),
        sizeGuideBlob,
        { compression: 'STORE' }
      );

      setExportProgress('Packaging Etsy Shop & Listing ZIP...');
      await new Promise((r) => setTimeout(r, 25));
      const zipBlob = await zip.generateAsync({ type: 'blob', compression: 'STORE' });

      await writeToSaveFileTarget(saveTarget, zipBlob);

      setLastExport({
        label: 'All Listing, Shop & Size Guide Assets (ZIP)',
        filename: saveTarget.filename,
        sizeBytes: zipBlob.size,
        width: 0,
        height: 0,
      });
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Failed to build ZIP bundle.');
    } finally {
      setIsExporting(false);
      setExportProgress(null);
    }
  };

  const listingPresets = LISTING_PRESETS.filter((p) => p.category === 'listing');
  const shopPresets = LISTING_PRESETS.filter((p) => p.category === 'shop');

  const activeCropQuality = useMemo(
    () =>
      assessCropQuality(
        activeCrop.width,
        activeCrop.height,
        activePreset.width,
        activePreset.height,
        72
      ),
    [activeCrop.width, activeCrop.height, activePreset.width, activePreset.height]
  );

  const previewSlides = useMemo<CropPreviewSlide[]>(() => {
    return LISTING_PRESETS.map((preset, index) => {
      const crop = getCropForPreset(preset);
      const quality = assessCropQuality(crop.width, crop.height, preset.width, preset.height, 72);
      return {
        id: preset.id,
        shortLabel: preset.shortLabel,
        label: preset.label,
        filename: formatListingFilename(namingConfig, preset, index),
        subtitle: preset.description,
        targetWidth: preset.width,
        targetHeight: preset.height,
        crop,
        bgColor,
        qualityLabel: quality.label,
        qualitySeverity: quality.severity,
        supportsSafeZone: preset.supportsSafeZone,
      };
    });
  }, [namingConfig, getCropForPreset, bgColor]);

  const presetSelectorCard = (
    <div className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <h3 className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            <ImageIcon className="h-3.5 w-3.5 text-orange-500" />
            Listing Photos (&lt; 1 MB)
          </h3>
          <div className="grid grid-cols-2 gap-2">
            {listingPresets.map((preset) => {
              const isActive = selectedView === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setSelectedView(preset.id)}
                  className={`rounded-lg border px-3 py-2 text-left transition ${
                    isActive
                      ? 'border-orange-500 bg-orange-50/70 ring-1 ring-orange-500/40 dark:bg-orange-500/10'
                      : 'border-zinc-200 bg-zinc-50/70 hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-950/60 dark:hover:border-zinc-700'
                  }`}
                >
                  <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                    {preset.shortLabel}
                  </div>
                  <div className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                    {preset.width}×{preset.height}
                  </div>
                </button>
              );
            })}

            {/* Print Size Guide Infographic Preset */}
            <button
              type="button"
              onClick={() => setSelectedView('size-guide')}
              className={`col-span-2 flex items-center justify-between rounded-lg border px-3 py-2 text-left transition ${
                selectedView === 'size-guide'
                  ? 'border-orange-500 bg-orange-50/70 ring-1 ring-orange-500/40 dark:bg-orange-500/10'
                  : 'border-orange-500/30 bg-orange-50/30 hover:border-orange-500/60 dark:border-orange-500/30 dark:bg-orange-500/5 dark:hover:border-orange-500/50'
              }`}
            >
              <div>
                <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                  <Sparkles className="h-3.5 w-3.5 text-orange-500" />
                  Print Size Guide Graphic
                </div>
                <div className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                  Shows {printPresets.length} cropped{' '}
                  {printPresets.length === 1 ? 'ratio' : 'ratios'} &amp; step-down sizes
                </div>
              </div>
              <span className="shrink-0 rounded-md bg-orange-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-orange-700 dark:text-orange-300">
                4:3 / 1:1
              </span>
            </button>
          </div>
        </div>

        <div>
          <h3 className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            <Store className="h-3.5 w-3.5 text-orange-500" />
            Shop Branding
          </h3>
          <div className="grid grid-cols-2 gap-2">
            {shopPresets.map((preset) => {
              const isActive = selectedView === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setSelectedView(preset.id)}
                  className={`rounded-lg border px-2.5 py-2 text-left transition ${
                    isActive
                      ? 'border-orange-500 bg-orange-50/70 ring-1 ring-orange-500/40 dark:bg-orange-500/10'
                      : 'border-zinc-200 bg-zinc-50/70 hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-950/60 dark:hover:border-zinc-700'
                  }`}
                >
                  <div className="truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                    {preset.shortLabel}
                  </div>
                  <div className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                    {preset.width}×{preset.height}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );

  const handleOrientationChange = useCallback(
    (next: Orientation) => {
      onPrintStateChange((prev) =>
        prev.orientation === next ? prev : { ...prev, orientation: next }
      );
    },
    [onPrintStateChange]
  );

  if (selectedView === 'size-guide') {
    return (
      <div className="space-y-5">
        {presetSelectorCard}
        <SizeGuideStudio
          artwork={artwork}
          printState={printState}
          onOrientationChange={handleOrientationChange}
          namingConfig={namingConfig}
          config={sizeGuideConfig}
          onConfigChange={onSizeGuideConfigChange}
          printPresets={printPresets}
          targetDpi={targetDpi}
          defaultAutoCompress1MB={defaultAutoCompress1MB}
          variant="inline"
        />
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Left Column: Preset Selector & Cropper */}
      <div className="space-y-4 lg:col-span-7">
        {/* Preset Selector Card */}
        {presetSelectorCard}

        {/* Active Preset Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-md bg-orange-500/15 px-2 py-0.5 text-xs font-semibold text-orange-600 dark:text-orange-400">
              {activePreset.label}
            </span>
            <span className="text-xs text-zinc-600 dark:text-zinc-400">
              {activePreset.width} × {activePreset.height} px
            </span>
          </div>
          <span className="text-xs text-zinc-500 dark:text-zinc-400">{activePreset.description}</span>
        </div>

        {/* Cropper Stage (viewMode=0 allows zooming out on wide banners with chosen bgColor padding) */}
        <CropperEditor
          imageUrl={artwork.previewUrl}
          coordScale={1 / artwork.previewScale}
          aspectRatio={activeAspect}
          presetKey={`${activePreset.id}-${cropVersion}`}
          initialCrop={activeInitialCrop}
          viewMode={0}
          bgColor={bgColor}
          onCropChange={handleCropChange}
          stageHeightClass="h-[380px] sm:h-[430px]"
        />
      </div>

      {/* Right Column: Safe-Zone Previewer + Background Flattening + Export */}
      <div className="space-y-4 lg:col-span-5">
        {/* Live Output & Safe-Zone Previewer */}
        <div className="rounded-xl border border-zinc-200 bg-white p-4 shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
              {activePreset.supportsSafeZone ? 'Etsy Safe-Zone Previewer' : 'Live Output Preview'}
            </h3>

            {activePreset.supportsSafeZone && (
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

          {/* Main Live Frame */}
          <div className="flex items-center justify-center rounded-lg border border-zinc-200 bg-zinc-100/80 p-3 dark:border-zinc-800 dark:bg-zinc-950">
            <div
              className="relative w-full overflow-hidden rounded-md shadow-sm"
              style={{
                aspectRatio: `${activePreset.width} / ${activePreset.height}`,
                backgroundColor: bgColor,
              }}
            >
              <canvas ref={mainPreviewCanvasRef} className="block h-full w-full" />
              <SafeZoneOverlay visible={activePreset.supportsSafeZone && showSafeZones} />
            </div>
          </div>

          {/* Live 1:1 Search & 5:4 Mobile Simulated Crops for 4:3 Listing */}
          {activePreset.supportsSafeZone && (
            <div className="mt-3 grid grid-cols-2 gap-3 rounded-lg border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-950/70">
              <div className="flex flex-col items-center">
                <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" />
                  1:1 Search Grid Crop
                </div>
                <canvas
                  ref={squareThumbCanvasRef}
                  className="h-24 w-24 rounded-md border border-emerald-500/50 object-cover shadow-2xs"
                />
              </div>
              <div className="flex flex-col items-center">
                <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium text-amber-700 dark:text-amber-400">
                  <span className="h-2 w-2 rounded-full bg-amber-500" />
                  5:4 Mobile / Shop Crop
                </div>
                <canvas
                  ref={mobileThumbCanvasRef}
                  className="h-24 w-[120px] rounded-md border border-amber-500/50 object-cover shadow-2xs"
                />
              </div>
            </div>
          )}
        </div>

        {/* Flattening, Compression & Export Controls */}
        <div className="rounded-xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
          {/* Background Flattening */}
          <div>
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                <Palette className="h-3.5 w-3.5 text-orange-500" />
                Background Flattening (PNG Transparency Fill)
              </label>
              <span className="font-mono text-[11px] uppercase text-zinc-500 dark:text-zinc-400">
                {bgColor}
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
              Fills transparent PNG areas & banner padding before JPEG export so Etsy never renders
              them black.
            </p>
            <div className="mt-2.5 flex flex-wrap items-center gap-2">
              {BG_COLOR_SWATCHES.map((swatch) => (
                <button
                  key={swatch.hex}
                  type="button"
                  title={swatch.name}
                  onClick={() => setBgColor(swatch.hex)}
                  className={`h-7 w-7 rounded-lg border transition ${
                    bgColor.toUpperCase() === swatch.hex
                      ? 'scale-110 border-orange-500 ring-2 ring-orange-500/30'
                      : 'border-zinc-300 dark:border-zinc-600'
                  }`}
                  style={{ backgroundColor: swatch.hex }}
                />
              ))}
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-300 bg-zinc-50 px-2 py-1 text-xs text-zinc-700 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300">
                <input
                  type="color"
                  value={bgColor}
                  onChange={(e) => setBgColor(e.target.value)}
                  className="h-5 w-6 cursor-pointer border-0 bg-transparent p-0"
                />
                Custom
              </label>
            </div>
          </div>

          {/* Shared File Naming & Organization Panel */}
          <div className="mt-4">
            <FileNamingPanel
              mode="listing"
              layout="stacked"
              config={namingConfig}
              onChange={onNamingChange}
              activePresetId={activePresetId}
              onOpenCropPreview={(id) => setLightboxPresetId(id ?? activePresetId)}
            />
          </div>

          {/* Auto-Compress < 1 MB */}
          <div className="mt-4 rounded-lg border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-950/70">
            <label className="flex cursor-pointer items-start gap-2.5">
              <input
                type="checkbox"
                checked={autoCompress1MB}
                onChange={(e) => setAutoCompress1MB(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-zinc-300 accent-orange-600"
              />
              <div>
                <span className="flex items-center gap-1 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                  <Zap className="h-3.5 w-3.5 text-orange-500" />
                  Auto-Compress &lt; 1 MB (Fast Etsy Uploads)
                </span>
                <span className="mt-0.5 block text-[11px] text-zinc-500 dark:text-zinc-400">
                  Runs binary-search JPEG quality optimization so listing images stay under Etsy&apos;s
                  recommended 1 MB sweet spot.
                </span>
              </div>
            </label>
          </div>

          {exportProgress && (
            <div className="mt-3 flex items-center gap-2 rounded-lg border border-orange-500/30 bg-orange-50/70 px-3 py-2 text-xs font-medium text-orange-800 dark:bg-orange-500/10 dark:text-orange-300">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              {exportProgress}
            </div>
          )}

          {exportError && (
            <div className="mt-3 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/50 dark:text-red-300">
              {exportError}
            </div>
          )}

          {/* Low-Resolution Crop Warning for Selected Listing / Banner Preset */}
          {activeCropQuality.scaleFactor > 1.25 && (
            <div
              role="alert"
              className={`mt-3 rounded-lg border px-3 py-2.5 text-xs ${
                activeCropQuality.severity === 'critical'
                  ? 'border-red-300 bg-red-50 text-red-900 dark:border-red-500/40 dark:bg-red-950/40 dark:text-red-200'
                  : 'border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-500/40 dark:bg-amber-950/40 dark:text-amber-200'
              }`}
            >
              <div className="flex items-start gap-2">
                {activeCropQuality.severity === 'critical' ? (
                  <AlertOctagon className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" />
                ) : (
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                )}
                <div>
                  <p className="font-semibold">
                    {activeCropQuality.severity === 'critical'
                      ? `Selected crop is too small (${activeCropQuality.scaleFactor.toFixed(1)}× upscale)`
                      : `Crop will upscale ${activeCropQuality.scaleFactor.toFixed(1)}× for ${activePreset.shortLabel}`}
                  </p>
                  <p className="mt-0.5 text-[11px] opacity-90">
                    Cropped area is {Math.round(activeCrop.width)}×{Math.round(activeCrop.height)}{' '}
                    px vs target {activePreset.width}×{activePreset.height} px. Zoom out or upload a
                    larger image to avoid blurriness on Etsy.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Export Buttons */}
          <div className="mt-4 space-y-2.5">
            <button
              type="button"
              disabled={isExporting}
              onClick={handleDownloadActive}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-orange-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-orange-500 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Download className="h-4 w-4" />
              Download {activePreset.shortLabel} ({activePreset.width}×{activePreset.height})
            </button>

            <button
              type="button"
              disabled={isExporting}
              onClick={handleDownloadAllZip}
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-zinc-300 bg-white px-4 py-2 text-xs font-semibold text-zinc-800 transition hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100 dark:hover:bg-zinc-700"
            >
              <Archive className="h-3.5 w-3.5 text-orange-500" />
              Download All Listing, Shop &amp; Size Guide Assets (ZIP)
            </button>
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

      {/* Magnified Full-Screen Crop Proof View Modal */}
      <CropLightboxModal
        isOpen={lightboxPresetId !== null}
        onClose={() => setLightboxPresetId(null)}
        artwork={artwork}
        slides={previewSlides}
        initialSlideId={lightboxPresetId ?? activePresetId}
        isExporting={isExporting}
        onDownloadSlide={(slideId) => {
          const targetPreset = LISTING_PRESETS.find((p) => p.id === slideId);
          if (targetPreset) return handleDownloadPreset(targetPreset);
        }}
      />
    </div>
  );
};
