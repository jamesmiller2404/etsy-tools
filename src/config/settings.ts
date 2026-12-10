import type { PrintPreset } from './presets';
import type { CropSyncMode } from '../types/artwork';
import type {
  SizeGuideAspect,
  SizeGuideThemeId,
  SizeGuideUnits,
} from '../utils/sizeGuideGenerator';

export type Theme = 'dark' | 'light';
export type PrintExportFormat = 'jpeg' | 'png';
export type CustomDimensionUnit = 'in' | 'px';

export type TargetDimensionPresetId =
  | '24x36'
  | '20x30'
  | '18x24'
  | '16x20'
  | '12x18'
  | '11x14'
  | '8x10'
  | 'a1'
  | 'custom';

export interface TargetDimensionPreset {
  id: Exclude<TargetDimensionPresetId, 'custom'>;
  label: string;
  shortInches: number;
  longInches: number;
  ratioNote: string;
  isDefault?: boolean;
}

export const TARGET_DIMENSION_PRESETS: TargetDimensionPreset[] = [
  {
    id: '24x36',
    label: '24×36"',
    shortInches: 24,
    longInches: 36,
    ratioNote: '2:3 Poster (Default)',
    isDefault: true,
  },
  {
    id: '20x30',
    label: '20×30"',
    shortInches: 20,
    longInches: 30,
    ratioNote: '2:3 Large Frame',
  },
  {
    id: '18x24',
    label: '18×24"',
    shortInches: 18,
    longInches: 24,
    ratioNote: '3:4 Poster',
  },
  {
    id: '16x20',
    label: '16×20"',
    shortInches: 16,
    longInches: 20,
    ratioNote: '4:5 Gallery Frame',
  },
  {
    id: '12x18',
    label: '12×18"',
    shortInches: 12,
    longInches: 18,
    ratioNote: '2:3 Medium Print',
  },
  {
    id: '11x14',
    label: '11×14"',
    shortInches: 11,
    longInches: 14,
    ratioNote: 'Standard Photo Frame',
  },
  {
    id: '8x10',
    label: '8×10"',
    shortInches: 8,
    longInches: 10,
    ratioNote: '4:5 Tabletop Frame',
  },
  {
    id: 'a1',
    label: 'ISO A1',
    shortInches: 7016 / 300, // 23.3867" (59.4 cm)
    longInches: 9933 / 300, // 33.11" (84.1 cm)
    ratioNote: '59.4×84.1 cm',
  },
];

export const DPI_PRESETS = [
  { value: 300, label: '300 DPI', description: 'Gallery & fine-art print standard (Default)' },
  { value: 200, label: '200 DPI', description: 'Great for large posters & smaller file sizes' },
  { value: 150, label: '150 DPI', description: 'Wall-distance viewing & fastest exports' },
] as const;

export const MIN_CUSTOM_DPI = 72;
export const MAX_CUSTOM_DPI = 600;

export const ALL_PRINT_RATIO_IDS: PrintPreset['id'][] = [
  'ratio-2-3',
  'ratio-3-4',
  'ratio-4-5',
  'ratio-5-7',
  'ratio-11-14',
  'ratio-1-1',
  'ratio-iso',
];

const NEW_V2_RATIO_IDS: PrintPreset['id'][] = ['ratio-5-7', 'ratio-1-1'];
const CURRENT_SETTINGS_SCHEMA_VERSION = 2;

export interface AppSettings {
  // Appearance
  theme: Theme;

  // Target Dimension & DPI
  targetDimensionPresetId: TargetDimensionPresetId;
  customTargetUnit: CustomDimensionUnit;
  customTargetShort: number;
  customTargetLong: number;
  targetDpi: number;

  // Enabled Print Ratios
  enabledPrintRatioIds: PrintPreset['id'][];

  // Export & Compression Defaults
  defaultPrintFormat: PrintExportFormat;
  defaultKeepUnder20MB: boolean;
  defaultAutoCompress1MB: boolean;
  defaultBgColor: string;

  // Shop Branding & Size Guide Defaults
  defaultShopName: string;
  defaultSizeGuideTheme: SizeGuideThemeId;
  defaultSizeGuideUnits: SizeGuideUnits;
  defaultSizeGuideAspect: SizeGuideAspect;
  defaultSizeGuideFooterText: string;

  // Workspace Defaults
  defaultCropSyncMode: CropSyncMode;
  defaultShowSafeZones: boolean;
}

export const DEFAULT_APP_SETTINGS: AppSettings = {
  theme: 'dark',
  targetDimensionPresetId: '24x36',
  customTargetUnit: 'in',
  customTargetShort: 24,
  customTargetLong: 36,
  targetDpi: 300,
  enabledPrintRatioIds: [...ALL_PRINT_RATIO_IDS],
  defaultPrintFormat: 'jpeg',
  defaultKeepUnder20MB: true,
  defaultAutoCompress1MB: true,
  defaultBgColor: '#FFFFFF',
  defaultShopName: '',
  defaultSizeGuideTheme: 'warm',
  defaultSizeGuideUnits: 'in',
  defaultSizeGuideAspect: '4:3',
  defaultSizeGuideFooterText: '',
  defaultCropSyncMode: 'synced',
  defaultShowSafeZones: true,
};

export interface ResolvedTargetDimension {
  presetId: TargetDimensionPresetId;
  shortInches: number;
  longInches: number;
  shortPx: number;
  longPx: number;
  targetDpi: number;
  label: string;
  pxLabel: string;
}

function clampNumber(val: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, val));
}

function formatInchesClean(inches: number): string {
  const rounded = Math.round(inches * 10) / 10;
  return Number.isInteger(rounded) ? `${rounded}` : rounded.toFixed(1);
}

export function resolveTargetDimension(settings: AppSettings): ResolvedTargetDimension {
  const dpi = Math.round(
    clampNumber(settings.targetDpi, MIN_CUSTOM_DPI, MAX_CUSTOM_DPI, DEFAULT_APP_SETTINGS.targetDpi)
  );

  if (settings.targetDimensionPresetId !== 'custom') {
    const preset =
      TARGET_DIMENSION_PRESETS.find((p) => p.id === settings.targetDimensionPresetId) ??
      TARGET_DIMENSION_PRESETS[0];
    const shortPx = Math.max(100, Math.round(preset.shortInches * dpi));
    const longPx = Math.max(100, Math.round(preset.longInches * dpi));
    return {
      presetId: preset.id,
      shortInches: preset.shortInches,
      longInches: preset.longInches,
      shortPx,
      longPx,
      targetDpi: dpi,
      label: preset.label,
      pxLabel: `${shortPx.toLocaleString()}×${longPx.toLocaleString()} px`,
    };
  }

  if (settings.customTargetUnit === 'px') {
    const rawA = clampNumber(settings.customTargetShort, 300, 16000, 7200);
    const rawB = clampNumber(settings.customTargetLong, 300, 16000, 10800);
    const shortPx = Math.round(Math.min(rawA, rawB));
    const longPx = Math.round(Math.max(rawA, rawB));
    const shortInches = shortPx / dpi;
    const longInches = longPx / dpi;
    return {
      presetId: 'custom',
      shortInches,
      longInches,
      shortPx,
      longPx,
      targetDpi: dpi,
      label: `${formatInchesClean(shortInches)}×${formatInchesClean(longInches)}"`,
      pxLabel: `${shortPx.toLocaleString()}×${longPx.toLocaleString()} px`,
    };
  }

  const rawA = clampNumber(settings.customTargetShort, 1, 100, 24);
  const rawB = clampNumber(settings.customTargetLong, 1, 100, 36);
  const shortInches = Math.min(rawA, rawB);
  const longInches = Math.max(rawA, rawB);
  const shortPx = Math.max(100, Math.round(shortInches * dpi));
  const longPx = Math.max(100, Math.round(longInches * dpi));

  return {
    presetId: 'custom',
    shortInches,
    longInches,
    shortPx,
    longPx,
    targetDpi: dpi,
    label: `${formatInchesClean(shortInches)}×${formatInchesClean(longInches)}"`,
    pxLabel: `${shortPx.toLocaleString()}×${longPx.toLocaleString()} px`,
  };
}

export function getDefaultSizeGuideFooter(targetDpi: number): string {
  return `INSTANT DIGITAL DOWNLOAD   •   ${targetDpi} DPI PRINT QUALITY   •   NO PHYSICAL FRAME INCLUDED`;
}

const SETTINGS_STORAGE_KEY = 'etsyprep-settings-v1';
const LEGACY_THEME_KEY = 'etsyprep-theme';
const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export function loadAppSettings(): AppSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    let legacyTheme: Theme | null = null;
    try {
      const savedTheme = window.localStorage.getItem(LEGACY_THEME_KEY);
      if (savedTheme === 'light' || savedTheme === 'dark') legacyTheme = savedTheme;
    } catch {
      // ignore
    }

    if (!raw) {
      return {
        ...DEFAULT_APP_SETTINGS,
        theme: legacyTheme ?? DEFAULT_APP_SETTINGS.theme,
      };
    }

    const parsed = JSON.parse(raw) as Partial<AppSettings> & { schemaVersion?: number };

    const validTheme: Theme =
      parsed.theme === 'light' || parsed.theme === 'dark'
        ? parsed.theme
        : (legacyTheme ?? DEFAULT_APP_SETTINGS.theme);

    const validPresetIds = new Set<string>([
      ...TARGET_DIMENSION_PRESETS.map((p) => p.id),
      'custom',
    ]);
    const targetDimensionPresetId: TargetDimensionPresetId =
      typeof parsed.targetDimensionPresetId === 'string' &&
      validPresetIds.has(parsed.targetDimensionPresetId)
        ? (parsed.targetDimensionPresetId as TargetDimensionPresetId)
        : DEFAULT_APP_SETTINGS.targetDimensionPresetId;

    const customTargetUnit: CustomDimensionUnit =
      parsed.customTargetUnit === 'in' || parsed.customTargetUnit === 'px'
        ? parsed.customTargetUnit
        : DEFAULT_APP_SETTINGS.customTargetUnit;

    const targetDpi = Math.round(
      clampNumber(
        typeof parsed.targetDpi === 'number' ? parsed.targetDpi : DEFAULT_APP_SETTINGS.targetDpi,
        MIN_CUSTOM_DPI,
        MAX_CUSTOM_DPI,
        DEFAULT_APP_SETTINGS.targetDpi
      )
    );

    const enabledRaw = Array.isArray(parsed.enabledPrintRatioIds)
      ? parsed.enabledPrintRatioIds.filter((id): id is PrintPreset['id'] =>
          ALL_PRINT_RATIO_IDS.includes(id as PrintPreset['id'])
        )
      : DEFAULT_APP_SETTINGS.enabledPrintRatioIds;
    let enabledPrintRatioIds =
      enabledRaw.length > 0 ? Array.from(new Set(enabledRaw)) : [...ALL_PRINT_RATIO_IDS];

    // Migrate v1 saved settings so newly introduced 5:7 & 1:1 ratios are enabled automatically
    if ((parsed.schemaVersion ?? 1) < CURRENT_SETTINGS_SCHEMA_VERSION) {
      const merged = new Set([...enabledPrintRatioIds, ...NEW_V2_RATIO_IDS]);
      enabledPrintRatioIds = ALL_PRINT_RATIO_IDS.filter((id) => merged.has(id));
    }

    const defaultPrintFormat: PrintExportFormat =
      parsed.defaultPrintFormat === 'png' || parsed.defaultPrintFormat === 'jpeg'
        ? parsed.defaultPrintFormat
        : DEFAULT_APP_SETTINGS.defaultPrintFormat;

    const defaultBgColor =
      typeof parsed.defaultBgColor === 'string' && HEX_COLOR_RE.test(parsed.defaultBgColor)
        ? parsed.defaultBgColor.toUpperCase()
        : DEFAULT_APP_SETTINGS.defaultBgColor;

    const defaultSizeGuideTheme: SizeGuideThemeId =
      parsed.defaultSizeGuideTheme === 'warm' ||
      parsed.defaultSizeGuideTheme === 'white' ||
      parsed.defaultSizeGuideTheme === 'dark'
        ? parsed.defaultSizeGuideTheme
        : DEFAULT_APP_SETTINGS.defaultSizeGuideTheme;

    const defaultSizeGuideUnits: SizeGuideUnits =
      parsed.defaultSizeGuideUnits === 'in' ||
      parsed.defaultSizeGuideUnits === 'both' ||
      parsed.defaultSizeGuideUnits === 'cm'
        ? parsed.defaultSizeGuideUnits
        : DEFAULT_APP_SETTINGS.defaultSizeGuideUnits;

    const defaultSizeGuideAspect: SizeGuideAspect =
      parsed.defaultSizeGuideAspect === '4:3' || parsed.defaultSizeGuideAspect === '1:1'
        ? parsed.defaultSizeGuideAspect
        : DEFAULT_APP_SETTINGS.defaultSizeGuideAspect;

    const defaultCropSyncMode: CropSyncMode =
      parsed.defaultCropSyncMode === 'synced' || parsed.defaultCropSyncMode === 'per-ratio'
        ? parsed.defaultCropSyncMode
        : DEFAULT_APP_SETTINGS.defaultCropSyncMode;

    return {
      theme: validTheme,
      targetDimensionPresetId,
      customTargetUnit,
      customTargetShort: clampNumber(
        typeof parsed.customTargetShort === 'number'
          ? parsed.customTargetShort
          : DEFAULT_APP_SETTINGS.customTargetShort,
        1,
        16000,
        DEFAULT_APP_SETTINGS.customTargetShort
      ),
      customTargetLong: clampNumber(
        typeof parsed.customTargetLong === 'number'
          ? parsed.customTargetLong
          : DEFAULT_APP_SETTINGS.customTargetLong,
        1,
        16000,
        DEFAULT_APP_SETTINGS.customTargetLong
      ),
      targetDpi,
      enabledPrintRatioIds,
      defaultPrintFormat,
      defaultKeepUnder20MB:
        typeof parsed.defaultKeepUnder20MB === 'boolean'
          ? parsed.defaultKeepUnder20MB
          : DEFAULT_APP_SETTINGS.defaultKeepUnder20MB,
      defaultAutoCompress1MB:
        typeof parsed.defaultAutoCompress1MB === 'boolean'
          ? parsed.defaultAutoCompress1MB
          : DEFAULT_APP_SETTINGS.defaultAutoCompress1MB,
      defaultBgColor,
      defaultShopName:
        typeof parsed.defaultShopName === 'string' ? parsed.defaultShopName.slice(0, 32) : '',
      defaultSizeGuideTheme,
      defaultSizeGuideUnits,
      defaultSizeGuideAspect,
      defaultSizeGuideFooterText:
        typeof parsed.defaultSizeGuideFooterText === 'string'
          ? parsed.defaultSizeGuideFooterText.slice(0, 100)
          : '',
      defaultCropSyncMode,
      defaultShowSafeZones:
        typeof parsed.defaultShowSafeZones === 'boolean'
          ? parsed.defaultShowSafeZones
          : DEFAULT_APP_SETTINGS.defaultShowSafeZones,
    };
  } catch {
    return { ...DEFAULT_APP_SETTINGS };
  }
}

export function saveAppSettings(settings: AppSettings): void {
  try {
    window.localStorage.setItem(
      SETTINGS_STORAGE_KEY,
      JSON.stringify({ ...settings, schemaVersion: CURRENT_SETTINGS_SCHEMA_VERSION })
    );
    window.localStorage.setItem(LEGACY_THEME_KEY, settings.theme);
  } catch {
    // Ignore storage access errors
  }
}
