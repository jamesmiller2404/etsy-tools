import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Eye,
  Gauge,
  Layers,
  Link2,
  Maximize2,
  Moon,
  Palette,
  RotateCcw,
  Ruler,
  Settings,
  Sliders,
  Sparkles,
  Sun,
  X,
  Zap,
} from 'lucide-react';
import {
  BG_COLOR_SWATCHES,
  buildPrintPresetsForTarget,
  PrintPreset,
} from '../config/presets';
import {
  ALL_PRINT_RATIO_IDS,
  AppSettings,
  CustomDimensionUnit,
  DEFAULT_APP_SETTINGS,
  DPI_PRESETS,
  getDefaultSizeGuideFooter,
  MAX_CUSTOM_DPI,
  MIN_CUSTOM_DPI,
  resolveTargetDimension,
  TARGET_DIMENSION_PRESETS,
  TargetDimensionPresetId,
} from '../config/settings';
import {
  SIZE_GUIDE_THEMES,
  SizeGuideAspect,
  SizeGuideThemeId,
  SizeGuideUnits,
} from '../utils/sizeGuideGenerator';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: AppSettings;
  onUpdateSettings: (updater: (prev: AppSettings) => AppSettings) => void;
  onResetSettings: () => void;
}

type SettingsTab = 'print' | 'export' | 'appearance';

const STANDARD_DPI_VALUES: number[] = DPI_PRESETS.map((p) => p.value);

const SIZE_GUIDE_ASPECTS: Array<{ id: SizeGuideAspect; label: string; dims: string }> = [
  { id: '4:3', label: '4:3 Landscape', dims: '3000×2250' },
  { id: '1:1', label: '1:1 Square', dims: '2000×2000' },
];

const SIZE_GUIDE_UNITS: Array<{ id: SizeGuideUnits; label: string }> = [
  { id: 'in', label: 'Inches' },
  { id: 'both', label: 'In + cm' },
  { id: 'cm', label: 'Metric (cm)' },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  settings,
  onUpdateSettings,
  onResetSettings,
}) => {
  const [activeTab, setActiveTab] = useState<SettingsTab>('print');
  const [isCustomDpiSelected, setIsCustomDpiSelected] = useState(
    () => !STANDARD_DPI_VALUES.includes(settings.targetDpi)
  );
  const [customDpiInput, setCustomDpiInput] = useState(() => String(settings.targetDpi));
  const [justReset, setJustReset] = useState(false);

  // Sync custom DPI field when modal opens or settings reset externally
  useEffect(() => {
    if (!isOpen) return;
    setCustomDpiInput(String(settings.targetDpi));
    if (!STANDARD_DPI_VALUES.includes(settings.targetDpi)) {
      setIsCustomDpiSelected(true);
    }
  }, [isOpen, settings.targetDpi]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const resolvedTarget = useMemo(() => resolveTargetDimension(settings), [settings]);

  const allScaledPresets = useMemo(
    () =>
      buildPrintPresetsForTarget({
        shortInches: resolvedTarget.shortInches,
        longInches: resolvedTarget.longInches,
        targetDpi: resolvedTarget.targetDpi,
      }),
    [resolvedTarget]
  );

  if (!isOpen) return null;

  const patch = (partial: Partial<AppSettings>) => {
    onUpdateSettings((prev) => ({ ...prev, ...partial }));
  };

  const handleSelectDimensionPreset = (presetId: TargetDimensionPresetId) => {
    if (presetId === 'custom') {
      patch({
        targetDimensionPresetId: 'custom',
        customTargetShort:
          settings.customTargetUnit === 'px'
            ? resolvedTarget.shortPx
            : Number(resolvedTarget.shortInches.toFixed(1)),
        customTargetLong:
          settings.customTargetUnit === 'px'
            ? resolvedTarget.longPx
            : Number(resolvedTarget.longInches.toFixed(1)),
      });
      return;
    }
    patch({ targetDimensionPresetId: presetId });
  };

  const handleCustomUnitSwitch = (unit: CustomDimensionUnit) => {
    if (unit === settings.customTargetUnit) return;
    if (unit === 'px') {
      patch({
        customTargetUnit: 'px',
        customTargetShort: Math.round(resolvedTarget.shortInches * resolvedTarget.targetDpi),
        customTargetLong: Math.round(resolvedTarget.longInches * resolvedTarget.targetDpi),
      });
    } else {
      patch({
        customTargetUnit: 'in',
        customTargetShort: Number((resolvedTarget.shortPx / resolvedTarget.targetDpi).toFixed(1)),
        customTargetLong: Number((resolvedTarget.longPx / resolvedTarget.targetDpi).toFixed(1)),
      });
    }
  };

  const handleSelectPresetDpi = (dpi: number) => {
    setIsCustomDpiSelected(false);
    setCustomDpiInput(String(dpi));
    patch({ targetDpi: dpi });
  };

  const handleCustomDpiChange = (raw: string) => {
    setCustomDpiInput(raw);
    const parsed = Number(raw);
    if (Number.isFinite(parsed) && parsed >= MIN_CUSTOM_DPI && parsed <= MAX_CUSTOM_DPI) {
      patch({ targetDpi: Math.round(parsed) });
    }
  };

  const handleCustomDpiBlur = () => {
    const parsed = Number(customDpiInput);
    const clamped = Number.isFinite(parsed)
      ? Math.max(MIN_CUSTOM_DPI, Math.min(MAX_CUSTOM_DPI, Math.round(parsed)))
      : DEFAULT_APP_SETTINGS.targetDpi;
    setCustomDpiInput(String(clamped));
    patch({ targetDpi: clamped });
  };

  const handleToggleRatio = (ratioId: PrintPreset['id']) => {
    onUpdateSettings((prev) => {
      const exists = prev.enabledPrintRatioIds.includes(ratioId);
      if (exists) {
        if (prev.enabledPrintRatioIds.length <= 1) return prev;
        return {
          ...prev,
          enabledPrintRatioIds: prev.enabledPrintRatioIds.filter((id) => id !== ratioId),
        };
      }
      const nextSet = new Set([...prev.enabledPrintRatioIds, ratioId]);
      return {
        ...prev,
        enabledPrintRatioIds: ALL_PRINT_RATIO_IDS.filter((id) => nextSet.has(id)),
      };
    });
  };

  const handleReset = () => {
    onResetSettings();
    setIsCustomDpiSelected(false);
    setCustomDpiInput(String(DEFAULT_APP_SETTINGS.targetDpi));
    setJustReset(true);
    window.setTimeout(() => setJustReset(false), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
    >
      <div
        className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white text-zinc-900 shadow-2xl dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-zinc-200 px-6 py-4 dark:border-zinc-800">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-500/15 text-orange-600 dark:text-orange-400">
              <Settings className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="settings-modal-title"
                className="text-base font-semibold text-zinc-900 dark:text-white"
              >
                Studio Settings
              </h2>
              <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                Active target:{' '}
                <span className="font-medium text-zinc-800 dark:text-zinc-200">
                  {resolvedTarget.label}
                </span>{' '}
                ({resolvedTarget.pxLabel} @ {resolvedTarget.targetDpi} DPI)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings modal"
            className="rounded-lg p-1.5 text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex gap-1 border-b border-zinc-200 bg-zinc-50 px-6 pt-2.5 dark:border-zinc-800 dark:bg-zinc-900/50">
          <button
            type="button"
            onClick={() => setActiveTab('print')}
            className={`flex items-center gap-2 border-b-2 px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
              activeTab === 'print'
                ? 'border-orange-500 text-orange-600 dark:text-orange-400'
                : 'border-transparent text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
            }`}
          >
            <Maximize2 className="h-4 w-4" />
            Print &amp; Output
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('export')}
            className={`flex items-center gap-2 border-b-2 px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
              activeTab === 'export'
                ? 'border-orange-500 text-orange-600 dark:text-orange-400'
                : 'border-transparent text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
            }`}
          >
            <Sparkles className="h-4 w-4" />
            Export &amp; Branding
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('appearance')}
            className={`flex items-center gap-2 border-b-2 px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
              activeTab === 'appearance'
                ? 'border-orange-500 text-orange-600 dark:text-orange-400'
                : 'border-transparent text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
            }`}
          >
            <Palette className="h-4 w-4" />
            Appearance &amp; Workspace
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
          {activeTab === 'print' && (
            <>
              {/* Target Dimension */}
              <section className="space-y-3">
                <div>
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-zinc-900 dark:text-white">
                    <Maximize2 className="h-4 w-4 text-orange-500" />
                    Target Dimension (Max Print Size &amp; Benchmark)
                  </h3>
                  <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                    Sets your maximum print size ceiling and resolution warning threshold. Output
                    pixels recalculate automatically for your chosen Target DPI (auto-rotates for
                    landscape).
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {TARGET_DIMENSION_PRESETS.map((preset) => {
                    const isSelected = settings.targetDimensionPresetId === preset.id;
                    const pxShort = Math.round(preset.shortInches * resolvedTarget.targetDpi);
                    const pxLong = Math.round(preset.longInches * resolvedTarget.targetDpi);
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => handleSelectDimensionPreset(preset.id)}
                        className={`rounded-xl border px-3 py-2.5 text-left transition ${
                          isSelected
                            ? 'border-orange-500 bg-orange-50/70 ring-1 ring-orange-500/30 dark:bg-orange-500/10'
                            : 'border-zinc-200 bg-zinc-50/60 hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900/60 dark:hover:border-zinc-700'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                            {preset.label}
                          </span>
                          {preset.isDefault && (
                            <span className="rounded bg-orange-500/15 px-1.5 py-0.5 text-[9px] font-semibold uppercase text-orange-700 dark:text-orange-300">
                              Default
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 font-mono text-[11px] text-zinc-600 dark:text-zinc-300">
                          {pxShort.toLocaleString()}×{pxLong.toLocaleString()} px
                        </div>
                        <div className="mt-0.5 text-[10px] text-zinc-500 dark:text-zinc-400">
                          {preset.ratioNote}
                        </div>
                      </button>
                    );
                  })}

                  {/* Custom Dimension Option */}
                  <button
                    type="button"
                    onClick={() => handleSelectDimensionPreset('custom')}
                    className={`rounded-xl border px-3 py-2.5 text-left transition ${
                      settings.targetDimensionPresetId === 'custom'
                        ? 'border-orange-500 bg-orange-50/70 ring-1 ring-orange-500/30 dark:bg-orange-500/10'
                        : 'border-zinc-200 bg-zinc-50/60 hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900/60 dark:hover:border-zinc-700'
                    }`}
                  >
                    <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                      Custom Size
                    </div>
                    <div className="mt-0.5 font-mono text-[11px] text-zinc-600 dark:text-zinc-300">
                      {settings.targetDimensionPresetId === 'custom'
                        ? resolvedTarget.pxLabel
                        : 'Inches or Pixels'}
                    </div>
                    <div className="mt-0.5 text-[10px] text-zinc-500 dark:text-zinc-400">
                      Enter any custom ceiling
                    </div>
                  </button>
                </div>

                {/* Custom Dimension Inputs */}
                {settings.targetDimensionPresetId === 'custom' && (
                  <div className="rounded-xl border border-orange-500/30 bg-orange-50/40 p-3.5 dark:bg-orange-500/5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                        Custom Target Dimensions
                      </span>
                      <div className="inline-flex rounded-lg border border-zinc-200 bg-white p-0.5 dark:border-zinc-700 dark:bg-zinc-900">
                        <button
                          type="button"
                          onClick={() => handleCustomUnitSwitch('in')}
                          className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                            settings.customTargetUnit === 'in'
                              ? 'bg-orange-600 text-white'
                              : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                          }`}
                        >
                          Inches (in)
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCustomUnitSwitch('px')}
                          className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                            settings.customTargetUnit === 'px'
                              ? 'bg-orange-600 text-white'
                              : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                          }`}
                        >
                          Pixels (px)
                        </button>
                      </div>
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
                          Short Edge ({settings.customTargetUnit})
                        </label>
                        <input
                          type="number"
                          min={settings.customTargetUnit === 'in' ? 1 : 300}
                          max={settings.customTargetUnit === 'in' ? 100 : 16000}
                          step={settings.customTargetUnit === 'in' ? 0.5 : 100}
                          value={settings.customTargetShort}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            if (Number.isFinite(val) && val > 0) {
                              patch({ customTargetShort: val });
                            }
                          }}
                          className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs text-zinc-900 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
                          Long Edge ({settings.customTargetUnit})
                        </label>
                        <input
                          type="number"
                          min={settings.customTargetUnit === 'in' ? 1 : 300}
                          max={settings.customTargetUnit === 'in' ? 100 : 16000}
                          step={settings.customTargetUnit === 'in' ? 0.5 : 100}
                          value={settings.customTargetLong}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            if (Number.isFinite(val) && val > 0) {
                              patch({ customTargetLong: val });
                            }
                          }}
                          className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs text-zinc-900 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                        />
                      </div>
                    </div>

                    <p className="mt-2 text-[11px] text-zinc-600 dark:text-zinc-400">
                      Resolved ceiling:{' '}
                      <strong className="text-zinc-900 dark:text-zinc-100">
                        {resolvedTarget.label}
                      </strong>{' '}
                      →{' '}
                      <span className="font-mono text-zinc-900 dark:text-zinc-100">
                        {resolvedTarget.pxLabel}
                      </span>{' '}
                      at {resolvedTarget.targetDpi} DPI
                    </p>
                  </div>
                )}
              </section>

              {/* Target DPI */}
              <section className="space-y-3 border-t border-zinc-200 pt-5 dark:border-zinc-800">
                <div>
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-zinc-900 dark:text-white">
                    <Gauge className="h-4 w-4 text-orange-500" />
                    Target DPI (Print Resolution)
                  </h3>
                  <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                    Controls output pixel dimensions, binary JFIF/pHYs DPI headers, filename DPI
                    tags, and Size Guide labels.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {DPI_PRESETS.map((opt) => {
                    const isSelected = !isCustomDpiSelected && settings.targetDpi === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => handleSelectPresetDpi(opt.value)}
                        className={`rounded-xl border px-3 py-2.5 text-left transition ${
                          isSelected
                            ? 'border-orange-500 bg-orange-50/70 ring-1 ring-orange-500/30 dark:bg-orange-500/10'
                            : 'border-zinc-200 bg-zinc-50/60 hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900/60 dark:hover:border-zinc-700'
                        }`}
                      >
                        <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                          {opt.label}
                        </div>
                        <div className="mt-0.5 text-[10px] leading-snug text-zinc-500 dark:text-zinc-400">
                          {opt.description}
                        </div>
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => setIsCustomDpiSelected(true)}
                    className={`rounded-xl border px-3 py-2.5 text-left transition ${
                      isCustomDpiSelected
                        ? 'border-orange-500 bg-orange-50/70 ring-1 ring-orange-500/30 dark:bg-orange-500/10'
                        : 'border-zinc-200 bg-zinc-50/60 hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900/60 dark:hover:border-zinc-700'
                    }`}
                  >
                    <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                      Custom DPI
                    </div>
                    <div className="mt-0.5 text-[10px] leading-snug text-zinc-500 dark:text-zinc-400">
                      {isCustomDpiSelected
                        ? `Current: ${settings.targetDpi} DPI`
                        : `${MIN_CUSTOM_DPI}–${MAX_CUSTOM_DPI} DPI`}
                    </div>
                  </button>
                </div>

                {isCustomDpiSelected && (
                  <div className="flex flex-wrap items-center gap-3 rounded-xl border border-orange-500/30 bg-orange-50/40 px-3.5 py-2.5 dark:bg-orange-500/5">
                    <label
                      htmlFor="custom-dpi-input"
                      className="text-xs font-medium text-zinc-700 dark:text-zinc-300"
                    >
                      Custom Target DPI ({MIN_CUSTOM_DPI}–{MAX_CUSTOM_DPI}):
                    </label>
                    <input
                      id="custom-dpi-input"
                      type="number"
                      min={MIN_CUSTOM_DPI}
                      max={MAX_CUSTOM_DPI}
                      value={customDpiInput}
                      onChange={(e) => handleCustomDpiChange(e.target.value)}
                      onBlur={handleCustomDpiBlur}
                      className="w-24 rounded-lg border border-zinc-300 bg-white px-2.5 py-1 text-xs font-semibold text-zinc-900 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                    />
                    <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      Target ceiling = {resolvedTarget.pxLabel}
                    </span>
                  </div>
                )}
              </section>

              {/* Enabled Print Ratios */}
              <section className="space-y-3 border-t border-zinc-200 pt-5 dark:border-zinc-800">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="flex items-center gap-2 text-sm font-semibold text-zinc-900 dark:text-white">
                      <Layers className="h-4 w-4 text-orange-500" />
                      Enabled Print Ratios ({settings.enabledPrintRatioIds.length} of{' '}
                      {ALL_PRINT_RATIO_IDS.length})
                    </h3>
                    <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                      Choose which ratios appear in Digital Print Packager exports and the buyer
                      Print Size Guide.
                    </p>
                  </div>
                  {settings.enabledPrintRatioIds.length < ALL_PRINT_RATIO_IDS.length && (
                    <button
                      type="button"
                      onClick={() => patch({ enabledPrintRatioIds: [...ALL_PRINT_RATIO_IDS] })}
                      className="shrink-0 text-xs font-semibold text-orange-600 hover:underline dark:text-orange-400"
                    >
                      Enable All {ALL_PRINT_RATIO_IDS.length}
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {allScaledPresets.map((preset) => {
                    const enabled = settings.enabledPrintRatioIds.includes(preset.id);
                    const isLastEnabled = enabled && settings.enabledPrintRatioIds.length === 1;
                    return (
                      <label
                        key={preset.id}
                        className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 transition ${
                          enabled
                            ? 'border-orange-500/50 bg-orange-50/40 dark:bg-orange-500/10'
                            : 'border-zinc-200 bg-zinc-50/60 opacity-70 hover:opacity-100 dark:border-zinc-800 dark:bg-zinc-900/40'
                        } ${isLastEnabled ? 'cursor-not-allowed' : ''}`}
                      >
                        <input
                          type="checkbox"
                          checked={enabled}
                          disabled={isLastEnabled}
                          onChange={() => handleToggleRatio(preset.id)}
                          className="mt-0.5 h-4 w-4 rounded accent-orange-600 disabled:opacity-50"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                              {preset.label}
                            </span>
                            <span className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                              {preset.width.toLocaleString()}×{preset.height.toLocaleString()}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                            {preset.sizesSummary} @ {preset.dpi} DPI
                          </p>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </section>
            </>
          )}

          {activeTab === 'export' && (
            <>
              {/* Default Export & Compression Preferences */}
              <section className="space-y-4">
                <div>
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-zinc-900 dark:text-white">
                    <Zap className="h-4 w-4 text-orange-500" />
                    Default Export &amp; Compression Preferences
                  </h3>
                  <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                    Saved automatically and applied across Print Packager and Listing Generator.
                  </p>
                </div>

                {/* Default Print Format */}
                <div>
                  <span className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Default Print File Format
                  </span>
                  <div className="mt-1.5 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => patch({ defaultPrintFormat: 'jpeg' })}
                      className={`rounded-xl border px-3 py-2.5 text-left text-xs transition ${
                        settings.defaultPrintFormat === 'jpeg'
                          ? 'border-orange-500 bg-orange-50/70 text-orange-700 dark:bg-orange-500/10 dark:text-orange-300'
                          : 'border-zinc-200 text-zinc-600 hover:bg-zinc-50 dark:border-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-900'
                      }`}
                    >
                      <div className="font-semibold">JPEG ({resolvedTarget.targetDpi} DPI)</div>
                      <div className="mt-0.5 text-[10px] opacity-80">
                        Recommended for Etsy&apos;s 20 MB upload cap
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => patch({ defaultPrintFormat: 'png' })}
                      className={`rounded-xl border px-3 py-2.5 text-left text-xs transition ${
                        settings.defaultPrintFormat === 'png'
                          ? 'border-orange-500 bg-orange-50/70 text-orange-700 dark:bg-orange-500/10 dark:text-orange-300'
                          : 'border-zinc-200 text-zinc-600 hover:bg-zinc-50 dark:border-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-900'
                      }`}
                    >
                      <div className="font-semibold">PNG ({resolvedTarget.targetDpi} DPI)</div>
                      <div className="mt-0.5 text-[10px] opacity-80">
                        Lossless quality (larger file sizes)
                      </div>
                    </button>
                  </div>
                </div>

                {/* Compression Toggles */}
                <div className="space-y-2">
                  <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-zinc-200 bg-zinc-50/70 p-3 dark:border-zinc-800 dark:bg-zinc-900/60">
                    <input
                      type="checkbox"
                      checked={settings.defaultKeepUnder20MB}
                      onChange={(e) => patch({ defaultKeepUnder20MB: e.target.checked })}
                      className="mt-0.5 h-4 w-4 rounded accent-orange-600"
                    />
                    <div>
                      <span className="block text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                        Keep each print file under 20 MB (Etsy Digital Limit)
                      </span>
                      <span className="mt-0.5 block text-[11px] text-zinc-500 dark:text-zinc-400">
                        Auto-optimizes JPEG quality so digital downloads upload cleanly to Etsy.
                      </span>
                    </div>
                  </label>

                  <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-zinc-200 bg-zinc-50/70 p-3 dark:border-zinc-800 dark:bg-zinc-900/60">
                    <input
                      type="checkbox"
                      checked={settings.defaultAutoCompress1MB}
                      onChange={(e) => patch({ defaultAutoCompress1MB: e.target.checked })}
                      className="mt-0.5 h-4 w-4 rounded accent-orange-600"
                    />
                    <div>
                      <span className="block text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                        Auto-compress Listing &amp; Size Guide photos under 1 MB
                      </span>
                      <span className="mt-0.5 block text-[11px] text-zinc-500 dark:text-zinc-400">
                        Prevents aggressive server re-compression on Etsy storefront photos.
                      </span>
                    </div>
                  </label>
                </div>

                {/* Default Background Flatten Color */}
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                      Default Background Flatten Color (PNG Transparency Fill)
                    </span>
                    <span className="font-mono text-[11px] uppercase text-zinc-500 dark:text-zinc-400">
                      {settings.defaultBgColor}
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    {BG_COLOR_SWATCHES.map((swatch) => (
                      <button
                        key={swatch.hex}
                        type="button"
                        title={swatch.name}
                        onClick={() => patch({ defaultBgColor: swatch.hex })}
                        className={`h-7 w-7 rounded-lg border transition ${
                          settings.defaultBgColor.toUpperCase() === swatch.hex
                            ? 'scale-110 border-orange-500 ring-2 ring-orange-500/30'
                            : 'border-zinc-300 dark:border-zinc-600'
                        }`}
                        style={{ backgroundColor: swatch.hex }}
                      />
                    ))}
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-300 bg-zinc-50 px-2 py-1 text-xs text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300">
                      <input
                        type="color"
                        value={settings.defaultBgColor}
                        onChange={(e) => patch({ defaultBgColor: e.target.value.toUpperCase() })}
                        className="h-5 w-6 cursor-pointer border-0 bg-transparent p-0"
                      />
                      Custom
                    </label>
                  </div>
                </div>
              </section>

              {/* Default Shop Branding & Size Guide Defaults */}
              <section className="space-y-4 border-t border-zinc-200 pt-5 dark:border-zinc-800">
                <div>
                  <h3 className="flex items-center gap-2 text-sm font-semibold text-zinc-900 dark:text-white">
                    <Sparkles className="h-4 w-4 text-orange-500" />
                    Default Shop Branding &amp; Size Guide
                  </h3>
                  <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                    Pre-fills your Print Size Guide graphic every time you open EtsyPrep.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                      Default Shop Name
                    </label>
                    <input
                      type="text"
                      maxLength={32}
                      value={settings.defaultShopName}
                      onChange={(e) => patch({ defaultShopName: e.target.value })}
                      placeholder="e.g. OffWorld Creations"
                      className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs text-zinc-900 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                    />
                  </div>

                  <div>
                    <span className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                      Default Size Guide Format
                    </span>
                    <div className="mt-1 grid grid-cols-2 gap-1.5">
                      {SIZE_GUIDE_ASPECTS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => patch({ defaultSizeGuideAspect: opt.id })}
                          className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                            settings.defaultSizeGuideAspect === opt.id
                              ? 'border-orange-500 bg-orange-50/70 text-orange-700 dark:bg-orange-500/10 dark:text-orange-300'
                              : 'border-zinc-200 text-zinc-600 hover:bg-zinc-50 dark:border-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-900'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <span className="flex items-center gap-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300">
                      <Ruler className="h-3.5 w-3.5 text-orange-500" />
                      Default Measurement Units
                    </span>
                    <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                      {SIZE_GUIDE_UNITS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => patch({ defaultSizeGuideUnits: opt.id })}
                          className={`rounded-lg border px-2 py-1.5 text-xs font-medium transition ${
                            settings.defaultSizeGuideUnits === opt.id
                              ? 'border-orange-500 bg-orange-50/70 text-orange-700 dark:bg-orange-500/10 dark:text-orange-300'
                              : 'border-zinc-200 text-zinc-600 hover:bg-zinc-50 dark:border-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-900'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <span className="flex items-center gap-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300">
                      <Palette className="h-3.5 w-3.5 text-orange-500" />
                      Default Size Guide Theme
                    </span>
                    <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                      {(Object.keys(SIZE_GUIDE_THEMES) as SizeGuideThemeId[]).map((themeId) => {
                        const theme = SIZE_GUIDE_THEMES[themeId];
                        return (
                          <button
                            key={themeId}
                            type="button"
                            onClick={() => patch({ defaultSizeGuideTheme: themeId })}
                            className={`flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-xs font-medium transition ${
                              settings.defaultSizeGuideTheme === themeId
                                ? 'border-orange-500 bg-orange-50/70 text-orange-700 dark:bg-orange-500/10 dark:text-orange-300'
                                : 'border-zinc-200 text-zinc-600 hover:bg-zinc-50 dark:border-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-900'
                            }`}
                          >
                            <span
                              className="h-3 w-3 shrink-0 rounded-full border border-zinc-300 dark:border-zinc-600"
                              style={{ backgroundColor: theme.palette.bg }}
                            />
                            <span className="truncate">{theme.name.split(' ')[0]}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Default Size Guide Footer Note
                  </label>
                  <input
                    type="text"
                    maxLength={100}
                    value={settings.defaultSizeGuideFooterText}
                    onChange={(e) => patch({ defaultSizeGuideFooterText: e.target.value })}
                    placeholder={getDefaultSizeGuideFooter(resolvedTarget.targetDpi)}
                    className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs text-zinc-900 outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                  />
                  <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                    Leave blank to automatically display your current Target DPI (
                    {resolvedTarget.targetDpi} DPI).
                  </p>
                </div>
              </section>
            </>
          )}

          {activeTab === 'appearance' && (
            <>
              {/* Theme Switcher */}
              <section className="space-y-3">
                <div>
                  <h3 className="text-sm font-semibold text-zinc-900 dark:text-white">
                    Interface Theme
                  </h3>
                  <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                    Switch between Dark Studio and Light Mode.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => patch({ theme: 'dark' })}
                    className={`flex items-center gap-3 rounded-xl border p-3.5 text-left transition ${
                      settings.theme === 'dark'
                        ? 'border-orange-500 bg-orange-50/70 ring-1 ring-orange-500/30 dark:bg-orange-500/10'
                        : 'border-zinc-200 bg-zinc-50/60 hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900/60 dark:hover:border-zinc-700'
                    }`}
                  >
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-zinc-900 text-amber-400 shadow-xs">
                      <Moon className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                        Dark Mode
                      </div>
                      <div className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                        Low-glare studio canvas
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => patch({ theme: 'light' })}
                    className={`flex items-center gap-3 rounded-xl border p-3.5 text-left transition ${
                      settings.theme === 'light'
                        ? 'border-orange-500 bg-orange-50/70 ring-1 ring-orange-500/30 dark:bg-orange-500/10'
                        : 'border-zinc-200 bg-zinc-50/60 hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900/60 dark:hover:border-zinc-700'
                    }`}
                  >
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-zinc-200 bg-white text-amber-500 shadow-xs">
                      <Sun className="h-4 w-4" />
                    </div>
                    <div>
                      <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                        Light Mode
                      </div>
                      <div className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                        Bright gallery workspace
                      </div>
                    </div>
                  </button>
                </div>
              </section>

              {/* Workspace Defaults */}
              <section className="space-y-4 border-t border-zinc-200 pt-5 dark:border-zinc-800">
                <div>
                  <h3 className="text-sm font-semibold text-zinc-900 dark:text-white">
                    Workspace Defaults
                  </h3>
                  <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                    Choose how cropping and listing guides behave when you start a new artwork.
                  </p>
                </div>

                {/* Default Focal Crop Mode */}
                <div>
                  <span className="block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                    Default Focal Crop Mode
                  </span>
                  <div className="mt-1.5 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => patch({ defaultCropSyncMode: 'synced' })}
                      className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition ${
                        settings.defaultCropSyncMode === 'synced'
                          ? 'border-orange-500 bg-orange-50/70 text-orange-700 dark:bg-orange-500/10 dark:text-orange-300'
                          : 'border-zinc-200 text-zinc-600 hover:bg-zinc-50 dark:border-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-900'
                      }`}
                    >
                      <Link2 className="mt-0.5 h-4 w-4 shrink-0 text-orange-500" />
                      <div>
                        <div className="text-xs font-semibold">Synced Center</div>
                        <div className="mt-0.5 text-[11px] opacity-80">
                          One focal adjustment updates all ratios together
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => patch({ defaultCropSyncMode: 'per-ratio' })}
                      className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition ${
                        settings.defaultCropSyncMode === 'per-ratio'
                          ? 'border-orange-500 bg-orange-50/70 text-orange-700 dark:bg-orange-500/10 dark:text-orange-300'
                          : 'border-zinc-200 text-zinc-600 hover:bg-zinc-50 dark:border-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-900'
                      }`}
                    >
                      <Sliders className="mt-0.5 h-4 w-4 shrink-0 text-orange-500" />
                      <div>
                        <div className="text-xs font-semibold">Per-Ratio</div>
                        <div className="mt-0.5 text-[11px] opacity-80">
                          Save an independent crop box for each ratio
                        </div>
                      </div>
                    </button>
                  </div>
                </div>

                {/* Safe-Zone Overlay Default */}
                <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-zinc-200 bg-zinc-50/70 p-3 dark:border-zinc-800 dark:bg-zinc-900/60">
                  <input
                    type="checkbox"
                    checked={settings.defaultShowSafeZones}
                    onChange={(e) => patch({ defaultShowSafeZones: e.target.checked })}
                    className="mt-0.5 h-4 w-4 rounded accent-orange-600"
                  />
                  <div>
                    <span className="flex items-center gap-1.5 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                      <Eye className="h-3.5 w-3.5 text-emerald-500" />
                      Show Safe-Zone Overlay by Default (Listing Generator)
                    </span>
                    <span className="mt-0.5 block text-[11px] text-zinc-500 dark:text-zinc-400">
                      Displays the 1:1 search grid and 5:4 mobile crop guides on 4:3 listing
                      previews.
                    </span>
                  </div>
                </label>
              </section>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-zinc-200 bg-zinc-50 px-6 py-3.5 dark:border-zinc-800 dark:bg-zinc-900/50">
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            {justReset ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-500" />
                Reset to Defaults
              </>
            ) : (
              <>
                <RotateCcw className="h-3.5 w-3.5" />
                Reset All Settings
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-orange-600 px-5 py-1.5 text-xs font-semibold text-white transition hover:bg-orange-500"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
