import {
  getOrientedPrintPreset,
  ListingPreset,
  Orientation,
  PrintPreset,
} from '../config/presets';

export type NamingPresetId = 'clean-short' | 'buyer-sizes' | 'catalog-sku' | 'seo-web';
export type SeparatorStyle = '_' | '-' | ' ';
export type CasingStyle = 'keep' | 'title' | 'lower';

export interface NamingConfig {
  baseName: string;
  prefix: string;
  preset: NamingPresetId;
  separator: SeparatorStyle;
  casing: CasingStyle;
  includeOrientation: boolean;
  includeDpi: boolean;
}

export interface NamingPresetMeta {
  id: NamingPresetId;
  label: string;
  description: string;
  defaultSeparator?: SeparatorStyle;
  defaultCasing?: CasingStyle;
}

export interface ZipSafetyReport {
  zipName: string;
  zipNameLength: number;
  maxInnerLength: number;
  combinedZipPathLength: number;
  isWindowsSafe: boolean;
  wasTruncated: boolean;
}

export const MAX_ZIP_NAME_LENGTH = 48;
export const MAX_INNER_FILE_LENGTH = 60;
export const MAX_PREFIX_LENGTH = 16;

const STORAGE_KEY = 'etsyprep-naming-prefs-v1';
const WINDOWS_RESERVED_RE = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;

export const NAMING_PRESETS: NamingPresetMeta[] = [
  {
    id: 'clean-short',
    label: 'Clean & Short (Default)',
    description: 'Compact, easy-to-scan names with ratio & 300 DPI tag.',
    defaultSeparator: '_',
    defaultCasing: 'keep',
  },
  {
    id: 'buyer-sizes',
    label: 'Buyer Size-Guide',
    description: 'Adds customer-friendly frame sizes (e.g. up-to-24x36).',
    defaultSeparator: '_',
    defaultCasing: 'title',
  },
  {
    id: 'catalog-sku',
    label: 'Catalog / SKU First',
    description: 'Sorts files by SKU/prefix and ratio for shop inventory.',
    defaultSeparator: '_',
    defaultCasing: 'keep',
  },
  {
    id: 'seo-web',
    label: 'SEO / Web Clean',
    description: 'Hyphenated lowercase names ideal for Etsy listing SEO.',
    defaultSeparator: '-',
    defaultCasing: 'lower',
  },
];

export const DEFAULT_NAMING_CONFIG: NamingConfig = {
  baseName: 'artwork',
  prefix: '',
  preset: 'clean-short',
  separator: '_',
  casing: 'keep',
  includeOrientation: true,
  includeDpi: true,
};

export function loadSavedNamingPreferences(): Omit<NamingConfig, 'baseName'> {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const { baseName: _, ...prefs } = DEFAULT_NAMING_CONFIG;
      return prefs;
    }
    const parsed = JSON.parse(raw) as Partial<Omit<NamingConfig, 'baseName'>>;
    const validPreset = NAMING_PRESETS.some((p) => p.id === parsed.preset)
      ? (parsed.preset as NamingPresetId)
      : DEFAULT_NAMING_CONFIG.preset;
    const validSep: SeparatorStyle =
      parsed.separator === '_' || parsed.separator === '-' || parsed.separator === ' '
        ? parsed.separator
        : DEFAULT_NAMING_CONFIG.separator;
    const validCasing: CasingStyle =
      parsed.casing === 'keep' || parsed.casing === 'title' || parsed.casing === 'lower'
        ? parsed.casing
        : DEFAULT_NAMING_CONFIG.casing;

    return {
      prefix: typeof parsed.prefix === 'string' ? parsed.prefix.slice(0, MAX_PREFIX_LENGTH) : '',
      preset: validPreset,
      separator: validSep,
      casing: validCasing,
      includeOrientation:
        typeof parsed.includeOrientation === 'boolean'
          ? parsed.includeOrientation
          : DEFAULT_NAMING_CONFIG.includeOrientation,
      includeDpi:
        typeof parsed.includeDpi === 'boolean'
          ? parsed.includeDpi
          : DEFAULT_NAMING_CONFIG.includeDpi,
    };
  } catch {
    const { baseName: _, ...prefs } = DEFAULT_NAMING_CONFIG;
    return prefs;
  }
}

export function saveNamingPreferences(config: NamingConfig): void {
  try {
    const prefs: Omit<NamingConfig, 'baseName'> = {
      prefix: config.prefix.slice(0, MAX_PREFIX_LENGTH),
      preset: config.preset,
      separator: config.separator,
      casing: config.casing,
      includeOrientation: config.includeOrientation,
      includeDpi: config.includeDpi,
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage errors
  }
}

function applyCasing(words: string[], casing: CasingStyle): string[] {
  if (casing === 'lower') {
    return words.map((w) => w.toLowerCase());
  }
  if (casing === 'title') {
    return words.map((w) =>
      w.length > 0 ? w.charAt(0).toUpperCase() + w.slice(1).toLowerCase() : w
    );
  }
  return words;
}

/**
 * Strips Windows-illegal characters, splits into clean alphanumeric tokens,
 * applies casing, and joins using the chosen separator.
 */
export function sanitizeSegment(
  raw: string,
  separator: SeparatorStyle,
  casing: CasingStyle,
  preserveCase = false
): string {
  const withoutExt = raw.replace(/\.(png|jpe?g|webp|gif|tiff?|bmp|zip)$/i, '');
  // Replace illegal Windows chars and punctuation with spaces before tokenizing
  const cleaned = withoutExt
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, ' ')
    .replace(/[^a-zA-Z0-9]+/g, ' ')
    .trim();

  if (!cleaned) return '';

  const words = cleaned.split(/\s+/).filter(Boolean);
  const cased = preserveCase ? words : applyCasing(words, casing);
  return cased.join(separator);
}

function trimToBudget(value: string, maxLen: number, separator: SeparatorStyle): {
  text: string;
  truncated: boolean;
} {
  if (value.length <= maxLen) return { text: value, truncated: false };
  const sliced = value.slice(0, Math.max(1, maxLen));
  const sepEscaped = separator.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const trimmed = sliced.replace(new RegExp(`[${sepEscaped}.\\s-]+$`), '');
  return { text: trimmed || sliced, truncated: true };
}

function guardReservedWindowsStem(stem: string, separator: SeparatorStyle): string {
  const clean = stem.replace(/[. ]+$/g, '') || 'artwork';
  if (WINDOWS_RESERVED_RE.test(clean)) {
    return `${clean}${separator}file`;
  }
  return clean;
}

interface BuildFilenameResult {
  filename: string;
  truncated: boolean;
}

/**
 * Assembles a Windows-safe filename by preserving fixed metadata tokens (ratio/preset/DPI)
 * and trimming only the variable artwork name (and prefix if necessary) to fit `maxLength`.
 */
function assembleBudgetedFilename(params: {
  prefixRaw: string;
  nameRaw: string;
  leadingMeta?: string[];
  trailingMeta?: string[];
  separator: SeparatorStyle;
  casing: CasingStyle;
  extension: string;
  maxLength: number;
}): BuildFilenameResult {
  const {
    prefixRaw,
    nameRaw,
    leadingMeta = [],
    trailingMeta = [],
    separator,
    casing,
    extension,
    maxLength,
  } = params;

  const ext = extension.startsWith('.') ? extension : `.${extension}`;
  let prefix = sanitizeSegment(prefixRaw, separator, casing);
  const nameFull = sanitizeSegment(nameRaw, separator, casing) || 'artwork';

  const cleanLeading = leadingMeta
    .map((m) => sanitizeSegment(m, separator, casing, true))
    .filter(Boolean);
  const cleanTrailing = trailingMeta
    .map((m) => sanitizeSegment(m, separator, casing, true))
    .filter(Boolean);

  let truncated = false;

  // Enforce prefix ceiling first
  if (prefix.length > MAX_PREFIX_LENGTH) {
    const res = trimToBudget(prefix, MAX_PREFIX_LENGTH, separator);
    prefix = res.text;
    truncated = true;
  }

  const fixedPartsCount =
    (prefix ? 1 : 0) + cleanLeading.length + cleanTrailing.length;
  const fixedChars =
    (prefix ? prefix.length : 0) +
    cleanLeading.reduce((sum, s) => sum + s.length, 0) +
    cleanTrailing.reduce((sum, s) => sum + s.length, 0) +
    fixedPartsCount * separator.length + // separators connecting all parts including name
    ext.length;

  let nameBudget = maxLength - fixedChars;

  // If fixed parts are unusually large, trim prefix slightly to preserve at least 10 chars for name
  if (nameBudget < 10 && prefix.length > 6) {
    const needed = 10 - nameBudget;
    const nextPrefixLen = Math.max(4, prefix.length - needed);
    const res = trimToBudget(prefix, nextPrefixLen, separator);
    prefix = res.text;
    truncated = true;
    nameBudget =
      maxLength -
      ((prefix ? prefix.length : 0) +
        cleanLeading.reduce((sum, s) => sum + s.length, 0) +
        cleanTrailing.reduce((sum, s) => sum + s.length, 0) +
        fixedPartsCount * separator.length +
        ext.length);
  }

  const safeBudget = Math.max(6, nameBudget);
  const nameRes = trimToBudget(nameFull, safeBudget, separator);
  if (nameRes.truncated) truncated = true;

  const parts = [prefix, ...cleanLeading, nameRes.text, ...cleanTrailing].filter(Boolean);
  const stem = guardReservedWindowsStem(parts.join(separator), separator);

  return {
    filename: `${stem}${ext}`,
    truncated,
  };
}

function buildPrintFilenameDetailed(
  config: NamingConfig,
  preset: PrintPreset,
  orientation: Orientation,
  ext: 'jpg' | 'png'
): BuildFilenameResult {
  const oriented = getOrientedPrintPreset(preset, orientation);
  const sep = config.separator;
  const orientTag = config.includeOrientation ? (orientation === 'landscape' ? 'L' : 'P') : '';
  const dpiTag = config.includeDpi ? `${oriented.dpi}dpi` : '';
  const ratioTag = config.casing === 'lower' ? oriented.fileTag.toLowerCase() : oriented.fileTag;

  if (config.preset === 'buyer-sizes') {
    const sizeTag = sanitizeSegment(
      oriented.buyerSizeTag,
      sep,
      config.casing === 'lower' ? 'lower' : 'keep',
      true
    );
    return assembleBudgetedFilename({
      prefixRaw: config.prefix,
      nameRaw: config.baseName,
      trailingMeta: [ratioTag, sizeTag, orientTag].filter(Boolean),
      separator: sep,
      casing: config.casing,
      extension: ext,
      maxLength: MAX_INNER_FILE_LENGTH,
    });
  }

  if (config.preset === 'catalog-sku') {
    return assembleBudgetedFilename({
      prefixRaw: config.prefix,
      nameRaw: config.baseName,
      leadingMeta: [ratioTag],
      trailingMeta: [orientTag, dpiTag].filter(Boolean),
      separator: sep,
      casing: config.casing,
      extension: ext,
      maxLength: MAX_INNER_FILE_LENGTH,
    });
  }

  if (config.preset === 'seo-web') {
    return assembleBudgetedFilename({
      prefixRaw: config.prefix,
      nameRaw: config.baseName,
      trailingMeta: [ratioTag.toLowerCase(), orientTag.toLowerCase(), dpiTag].filter(Boolean),
      separator: sep,
      casing: config.casing,
      extension: ext,
      maxLength: MAX_INNER_FILE_LENGTH,
    });
  }

  // Default: 'clean-short'
  return assembleBudgetedFilename({
    prefixRaw: config.prefix,
    nameRaw: config.baseName,
    trailingMeta: [ratioTag, orientTag, dpiTag].filter(Boolean),
    separator: sep,
    casing: config.casing,
    extension: ext,
    maxLength: MAX_INNER_FILE_LENGTH,
  });
}

export function formatPrintFilename(
  config: NamingConfig,
  preset: PrintPreset,
  orientation: Orientation,
  ext: 'jpg' | 'png'
): string {
  return buildPrintFilenameDetailed(config, preset, orientation, ext).filename;
}

export function formatPrintZipName(
  config: NamingConfig,
  orientation: Orientation,
  targetDpi = 300
): string {
  const orientTag = config.includeOrientation ? (orientation === 'landscape' ? 'L' : 'P') : '';
  const dpiTag = config.includeDpi ? `${targetDpi}dpi` : 'prints';
  return assembleBudgetedFilename({
    prefixRaw: config.prefix,
    nameRaw: config.baseName,
    trailingMeta: [orientTag, dpiTag].filter(Boolean),
    separator: config.separator,
    casing: config.casing,
    extension: 'zip',
    maxLength: MAX_ZIP_NAME_LENGTH,
  }).filename;
}

function buildListingFilenameDetailed(
  config: NamingConfig,
  preset: ListingPreset
): BuildFilenameResult {
  const tag =
    config.casing === 'lower'
      ? preset.fileTag.toLowerCase()
      : sanitizeSegment(preset.fileTag, config.separator, config.casing);

  if (config.preset === 'catalog-sku') {
    return assembleBudgetedFilename({
      prefixRaw: config.prefix,
      nameRaw: config.baseName,
      leadingMeta: [tag],
      separator: config.separator,
      casing: config.casing,
      extension: 'jpg',
      maxLength: MAX_INNER_FILE_LENGTH,
    });
  }

  return assembleBudgetedFilename({
    prefixRaw: config.prefix,
    nameRaw: config.baseName,
    trailingMeta: [tag],
    separator: config.separator,
    casing: config.casing,
    extension: 'jpg',
    maxLength: MAX_INNER_FILE_LENGTH,
  });
}

export function formatListingFilename(config: NamingConfig, preset: ListingPreset): string {
  return buildListingFilenameDetailed(config, preset).filename;
}

export function formatListingZipName(config: NamingConfig): string {
  return assembleBudgetedFilename({
    prefixRaw: config.prefix,
    nameRaw: config.baseName,
    trailingMeta: ['etsy', 'kit'],
    separator: config.separator,
    casing: config.casing,
    extension: 'zip',
    maxLength: MAX_ZIP_NAME_LENGTH,
  }).filename;
}

export function formatSizeGuideFilename(
  config: NamingConfig,
  aspect: '4:3' | '1:1'
): string {
  const aspectTag = aspect === '4:3' ? '4x3' : '1x1';
  const tag =
    config.casing === 'lower'
      ? `size${config.separator}guide${config.separator}${aspectTag}`
      : sanitizeSegment(`size guide ${aspectTag}`, config.separator, config.casing);

  return assembleBudgetedFilename({
    prefixRaw: config.prefix,
    nameRaw: config.baseName,
    trailingMeta: [tag],
    separator: config.separator,
    casing: config.casing,
    extension: 'jpg',
    maxLength: MAX_INNER_FILE_LENGTH,
  }).filename;
}

export interface PreviewFileEntry {
  id: string;
  label: string;
  subtitle: string;
  filename: string;
  width: number;
  height: number;
  dpi?: number;
}

export function getPrintNamingPreview(
  config: NamingConfig,
  presets: PrintPreset[],
  orientation: Orientation,
  ext: 'jpg' | 'png',
  targetDpi = presets[0]?.dpi ?? 300
): {
  zipName: string;
  files: PreviewFileEntry[];
  safety: ZipSafetyReport;
} {
  const zipRes = assembleBudgetedFilename({
    prefixRaw: config.prefix,
    nameRaw: config.baseName,
    trailingMeta: [
      config.includeOrientation ? (orientation === 'landscape' ? 'L' : 'P') : '',
      config.includeDpi ? `${targetDpi}dpi` : 'prints',
    ].filter(Boolean),
    separator: config.separator,
    casing: config.casing,
    extension: 'zip',
    maxLength: MAX_ZIP_NAME_LENGTH,
  });

  let anyTruncated = zipRes.truncated;
  const files: PreviewFileEntry[] = presets.map((preset) => {
    const oriented = getOrientedPrintPreset(preset, orientation);
    const res = buildPrintFilenameDetailed(config, preset, orientation, ext);
    if (res.truncated) anyTruncated = true;
    return {
      id: preset.id,
      label: oriented.shortLabel,
      subtitle: oriented.sizesSummary,
      filename: res.filename,
      width: oriented.width,
      height: oriented.height,
      dpi: oriented.dpi,
    };
  });

  const maxInnerLength = files.reduce((max, f) => Math.max(max, f.filename.length), 0);
  const folderLen = Math.max(0, zipRes.filename.length - 4); // strip .zip
  const combinedZipPathLength = folderLen + 1 + maxInnerLength;

  return {
    zipName: zipRes.filename,
    files,
    safety: {
      zipName: zipRes.filename,
      zipNameLength: zipRes.filename.length,
      maxInnerLength,
      combinedZipPathLength,
      isWindowsSafe:
        zipRes.filename.length <= MAX_ZIP_NAME_LENGTH && maxInnerLength <= MAX_INNER_FILE_LENGTH,
      wasTruncated: anyTruncated,
    },
  };
}

export function getListingNamingPreview(
  config: NamingConfig,
  presets: ListingPreset[]
): {
  zipName: string;
  files: PreviewFileEntry[];
  safety: ZipSafetyReport;
} {
  const zipRes = assembleBudgetedFilename({
    prefixRaw: config.prefix,
    nameRaw: config.baseName,
    trailingMeta: ['etsy', 'kit'],
    separator: config.separator,
    casing: config.casing,
    extension: 'zip',
    maxLength: MAX_ZIP_NAME_LENGTH,
  });

  let anyTruncated = zipRes.truncated;
  const files: PreviewFileEntry[] = presets.map((preset) => {
    const res = buildListingFilenameDetailed(config, preset);
    if (res.truncated) anyTruncated = true;
    return {
      id: preset.id,
      label: preset.shortLabel,
      subtitle: preset.label,
      filename: res.filename,
      width: preset.width,
      height: preset.height,
    };
  });

  const maxInnerLength = files.reduce((max, f) => Math.max(max, f.filename.length), 0);
  const folderLen = Math.max(0, zipRes.filename.length - 4);
  const combinedZipPathLength = folderLen + 1 + maxInnerLength;

  return {
    zipName: zipRes.filename,
    files,
    safety: {
      zipName: zipRes.filename,
      zipNameLength: zipRes.filename.length,
      maxInnerLength,
      combinedZipPathLength,
      isWindowsSafe:
        zipRes.filename.length <= MAX_ZIP_NAME_LENGTH && maxInnerLength <= MAX_INNER_FILE_LENGTH,
      wasTruncated: anyTruncated,
    },
  };
}
