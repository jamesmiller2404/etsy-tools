/**
 * Pure, framework-free logic for naming Etsy digital print & listing download files.
 * Keeps all core naming rules from the reference specification intact and exposes
 * adapters for EtsyPrep's Print Packager, Listing Generator, and Size Guide exports.
 */

import {
  getOrientedPrintPreset,
  ListingPreset,
  Orientation,
  PrintPreset,
} from '../config/presets';

export type PartId =
  | 'shop'
  | 'title'
  | 'size'
  | 'ratio'
  | 'resolution'
  | 'dpi'
  | 'seq'
  | 'date';
export type Separator = '-' | '_' | ' ' | '';
export type LetterCase = 'lower' | 'title' | 'upper' | 'keep';
export type FileFormat = 'jpg' | 'png' | 'pdf' | 'both';
export type FileExtension = 'jpg' | 'png' | 'pdf';
export type Dpi = 150 | 300 | 600;

export interface PrintSize {
  id: string; // shown in the file name, e.g. "8x10" or "A4"
  ratio: string; // e.g. "4x5", or "ISO" for the A-series
  widthPx?: number; // optional exact pixel width (overrides inches * dpi calculation)
  heightPx?: number; // optional exact pixel height
}

export interface NamePart {
  id: PartId;
  enabled: boolean;
}

/** Everything the file naming builder edits. JSON-serializable for persistence. */
export interface NamingConfig {
  shopName: string;
  productTitle: string;
  parts: NamePart[]; // order matters
  sizeIds: string[]; // ids from PRINT_SIZES (used by standalone generateFileNames)
  format: FileFormat;
  dpi: number;
  separator: Separator;
  letterCase: LetterCase;
  stripSpecial: boolean;
  maxLength: number; // applies to the base name without the extension
}

export interface GeneratedFile {
  sizeId: string;
  baseName: string;
  extension: FileExtension;
  fileName: string; // baseName + "." + extension
  length: number; // fileName.length
  truncated: boolean;
}

export type NoticeCode = 'duplicates' | 'truncated' | 'spaces' | 'no-identity' | 'ok';

export interface Notice {
  code: NoticeCode;
  level: 'warn' | 'info' | 'ok';
  message: string;
}

export const MAX_LENGTH_MIN = 20;
export const MAX_LENGTH_MAX = 200;
export const MAX_LENGTH_DEFAULT = 70;

export const PRINT_SIZES: readonly PrintSize[] = [
  { id: '4x6', ratio: '2x3' },
  { id: '5x7', ratio: '5x7' },
  { id: '8x10', ratio: '4x5' },
  { id: '11x14', ratio: '11x14' },
  { id: '16x20', ratio: '4x5' },
  { id: '18x24', ratio: '3x4' },
  { id: '24x36', ratio: '2x3' },
  { id: 'A4', ratio: 'ISO' },
  { id: 'A3', ratio: 'ISO' },
];

export const ALL_PART_IDS: readonly PartId[] = [
  'shop',
  'title',
  'size',
  'ratio',
  'resolution',
  'dpi',
  'seq',
  'date',
];

export const PART_LABELS: Record<PartId, string> = {
  shop: 'Shop name',
  title: 'Product title',
  size: 'Print size',
  ratio: 'Aspect ratio',
  resolution: 'Resolution',
  dpi: 'DPI',
  seq: 'File number',
  date: 'Date',
};

export const DEFAULT_CONFIG: NamingConfig = {
  shopName: '',
  productTitle: '',
  parts: [
    { id: 'shop', enabled: false },
    { id: 'title', enabled: true },
    { id: 'size', enabled: true },
    { id: 'ratio', enabled: false },
    { id: 'resolution', enabled: false },
    { id: 'dpi', enabled: true },
    { id: 'seq', enabled: false },
    { id: 'date', enabled: false },
  ],
  sizeIds: ['5x7', '8x10', '11x14', '16x20'],
  format: 'jpg',
  dpi: 300,
  separator: '-',
  letterCase: 'lower',
  stripSpecial: true,
  maxLength: MAX_LENGTH_DEFAULT,
};

export interface Preset {
  id: string;
  label: string;
  order: PartId[]; // these parts are enabled, in this order; all others are disabled
  separator: Separator;
  letterCase: LetterCase;
}

export const PRESETS: readonly Preset[] = [
  {
    id: 'seo',
    label: 'SEO friendly',
    order: ['title', 'size', 'dpi'],
    separator: '-',
    letterCase: 'lower',
  },
  {
    id: 'brand',
    label: 'Branded',
    order: ['shop', 'title', 'size'],
    separator: '_',
    letterCase: 'keep',
  },
  {
    id: 'size',
    label: 'Size first',
    order: ['size', 'title', 'dpi'],
    separator: '-',
    letterCase: 'lower',
  },
  {
    id: 'set',
    label: 'Numbered set',
    order: ['title', 'seq', 'size'],
    separator: '-',
    letterCase: 'lower',
  },
];

export function applyPreset(config: NamingConfig, presetId: string): NamingConfig {
  const p = PRESETS.find((x) => x.id === presetId);
  if (!p) return config;
  const first: NamePart[] = p.order.map((id) => ({ id, enabled: true }));
  const rest: NamePart[] = config.parts
    .filter((x) => !p.order.includes(x.id))
    .map((x) => ({ ...x, enabled: false }));
  return {
    ...config,
    parts: [...first, ...rest],
    separator: p.separator,
    letterCase: p.letterCase,
  };
}

export function clampMaxLength(n: number): number {
  return Math.max(MAX_LENGTH_MIN, Math.min(MAX_LENGTH_MAX, Math.round(n) || MAX_LENGTH_DEFAULT));
}

const TRAILING_SEPARATORS = /[-_ ]+$/;

/** Cleans one piece of text (a title, a size, ...) and joins its words with the separator. */
export function formatToken(
  raw: string,
  opts: Pick<NamingConfig, 'stripSpecial' | 'letterCase' | 'separator'>
): string {
  let s = raw.normalize('NFD').replace(/[\u0300-\u036f]/g, ''); // café -> cafe
  s = opts.stripSpecial
    ? s.replace(/&/g, ' and ').replace(/[^\w\s-]/g, ' ')
    : s.replace(/[\\/:*?"<>|]/g, ' '); // characters that are illegal in file names
  const caseWord: Record<NamingConfig['letterCase'], (w: string) => string> = {
    lower: (w) => w.toLowerCase(),
    upper: (w) => w.toUpperCase(),
    title: (w) => w[0].toUpperCase() + w.slice(1).toLowerCase(),
    keep: (w) => w,
  };
  return s
    .replace(/[\s_-]+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean)
    .map(caseWord[opts.letterCase])
    .join(opts.separator);
}

function formatDate(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}`;
}

function resolvePixelResolutionToken(size: PrintSize, dpi: number): string {
  if (size.widthPx && size.heightPx) {
    return `${size.widthPx}x${size.heightPx}px`;
  }
  const isoInches: Record<string, [number, number]> = {
    A1: [7016 / 300, 9933 / 300],
    A2: [4961 / 300, 7016 / 300],
    A3: [3508 / 300, 4961 / 300],
    A4: [2480 / 300, 3508 / 300],
    A5: [1748 / 300, 2480 / 300],
  };
  const iso = isoInches[size.id.toUpperCase()];
  if (iso) {
    return `${Math.round(iso[0] * dpi)}x${Math.round(iso[1] * dpi)}px`;
  }
  const match = size.id.match(/^(\d+(?:\.\d+)?)x(\d+(?:\.\d+)?)$/i);
  if (match) {
    const w = Math.round(Number(match[1]) * dpi);
    const h = Math.round(Number(match[2]) * dpi);
    if (w > 0 && h > 0) return `${w}x${h}px`;
  }
  return '';
}

function rawToken(
  id: PartId,
  size: PrintSize,
  index: number,
  c: NamingConfig,
  now: Date,
  dpiOverride?: number
): string {
  const dpi = dpiOverride ?? c.dpi;
  switch (id) {
    case 'shop':
      return c.shopName;
    case 'title':
      return c.productTitle;
    case 'size':
      return size.id;
    case 'ratio':
      return size.ratio === 'ISO' ? 'ISO' : `ratio ${size.ratio}`;
    case 'resolution':
      return resolvePixelResolutionToken(size, dpi);
    case 'dpi':
      return `${dpi}dpi`;
    case 'seq':
      return String(index + 1).padStart(2, '0');
    case 'date':
      return formatDate(now);
  }
}

function buildNameFromParts(
  enabled: NamePart[],
  config: NamingConfig,
  resolveRaw: (id: PartId) => string,
  extension: string
): { baseName: string; fileName: string; length: number; truncated: boolean } {
  const maxLen = clampMaxLength(config.maxLength);

  // trim > 0 shortens the product title by that many characters (min 6 kept)
  const build = (trim: number) =>
    enabled
      .map((p) => {
        const v = formatToken(resolveRaw(p.id), config);
        return p.id === 'title' && trim > 0
          ? v.slice(0, Math.max(6, v.length - trim)).replace(TRAILING_SEPARATORS, '')
          : v;
      })
      .filter(Boolean)
      .join(config.separator);

  let base = build(0);
  let truncated = false;
  if (base.length > maxLen) {
    base = build(base.length - maxLen);
    truncated = true;
    if (base.length > maxLen) base = base.slice(0, maxLen);
  }
  base = base.replace(TRAILING_SEPARATORS, '') || 'untitled';

  const cleanExt = extension.startsWith('.') ? extension.slice(1) : extension;
  const fileName = `${base}.${cleanExt}`;
  return { baseName: base, fileName, length: fileName.length, truncated };
}

/** One entry per selected size and per extension, in PRINT_SIZES order. */
export function generateFileNames(config: NamingConfig, now: Date = new Date()): GeneratedFile[] {
  const enabled = config.parts.filter((p) => p.enabled);
  const extensions: FileExtension[] = config.format === 'both' ? ['jpg', 'pdf'] : [config.format];
  const sizes = PRINT_SIZES.filter((s) => config.sizeIds.includes(s.id));
  const files: GeneratedFile[] = [];
  let index = 0;

  for (const size of sizes) {
    for (const extension of extensions) {
      const built = buildNameFromParts(
        enabled,
        config,
        (id) => rawToken(id, size, index, config, now),
        extension
      );
      files.push({
        sizeId: size.id,
        baseName: built.baseName,
        extension,
        fileName: built.fileName,
        length: built.length,
        truncated: built.truncated,
      });
      index++;
    }
  }
  return files;
}

/** Human-readable pattern, e.g. "{title}-{size}-{dpi}.jpg". */
export function describePattern(config: NamingConfig, extensionOverride?: string): string {
  const on = config.parts.filter((p) => p.enabled);
  const body = on.map((p) => `{${p.id}}`).join(config.separator) || '(nothing selected)';
  const ext = extensionOverride ?? (config.format === 'both' ? 'jpg / pdf' : config.format);
  return `${body}.${ext}`;
}

/** Hints shown under the preview. */
export function analyzeNames(
  files: ReadonlyArray<Pick<GeneratedFile, 'fileName' | 'truncated'>>,
  config: NamingConfig
): Notice[] {
  const out: Notice[] = [];
  if (new Set(files.map((f) => f.fileName)).size < files.length) {
    out.push({
      code: 'duplicates',
      level: 'warn',
      message:
        'Some names are identical. Add print size or a file number so buyers can tell files apart.',
    });
  }
  if (files.some((f) => f.truncated)) {
    out.push({
      code: 'truncated',
      level: 'warn',
      message: 'Long names were shortened to fit the limit. The product title is trimmed first.',
    });
  }
  if (config.separator === ' ') {
    out.push({
      code: 'spaces',
      level: 'info',
      message: 'Spaces become %20 in download links. Hyphens are the safest separator.',
    });
  }
  if (!config.parts.some((p) => p.enabled && (p.id === 'title' || p.id === 'shop'))) {
    out.push({
      code: 'no-identity',
      level: 'info',
      message: 'Add your shop or product title so files are easy to identify after download.',
    });
  }
  if (out.length === 0 && files.length > 0) {
    out.push({
      code: 'ok',
      level: 'ok',
      message: 'Every name is unique and within the length limit.',
    });
  }
  return out;
}

// ============================================================================
// EtsyPrep App Adapters & Persistence
// ============================================================================

const STORAGE_KEY = 'etsyprep-naming-rule-v2';
const CURRENT_NAMING_SCHEMA_VERSION = 3;

/** Converts an uploaded artwork filename into a clean readable product title. */
export function deriveProductTitleFromFilename(filename: string): string {
  const withoutExt = filename.replace(/\.[^/.]+$/, '');
  const spaced = withoutExt
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return spaced || 'Artwork';
}

/** Extracts a concise size token (e.g. "24x36", "18x24", "11x14", "A1") from an oriented print preset. */
export function getPresetSizeToken(preset: PrintPreset, orientation: Orientation): string {
  const oriented = getOrientedPrintPreset(preset, orientation);
  if (preset.id === 'ratio-iso') {
    const firstStep = oriented.stepDownSizes[0] ?? 'ISO';
    const isoMatch = firstStep.match(/^(A\d)/i);
    if (isoMatch) return isoMatch[1].toUpperCase();
    return firstStep.replace(/\s*cm$/i, '').replace(/×/g, 'x').trim();
  }
  const top = oriented.stepDownSizes[0] ?? oriented.fileTag;
  return top
    .replace(/\s*Exact$/i, '')
    .replace(/"/g, '')
    .replace(/×/g, 'x')
    .trim();
}

export function formatPrintFilename(
  config: NamingConfig,
  preset: PrintPreset,
  orientation: Orientation,
  ext: 'jpg' | 'png',
  index = 0,
  now: Date = new Date()
): string {
  const oriented = getOrientedPrintPreset(preset, orientation);
  const sizeObj: PrintSize = {
    id: getPresetSizeToken(preset, orientation),
    ratio: oriented.fileTag,
    widthPx: oriented.width,
    heightPx: oriented.height,
  };
  const enabled = config.parts.filter((p) => p.enabled);
  return buildNameFromParts(
    enabled,
    config,
    (id) => rawToken(id, sizeObj, index, config, now, oriented.dpi),
    ext
  ).fileName;
}

export function formatPrintZipName(
  config: NamingConfig,
  orientation: Orientation,
  targetDpi = 300,
  now: Date = new Date()
): string {
  const enabled = config.parts.filter(
    (p) =>
      p.enabled &&
      p.id !== 'size' &&
      p.id !== 'ratio' &&
      p.id !== 'resolution' &&
      p.id !== 'seq'
  );
  const effectiveParts: NamePart[] =
    enabled.length > 0 ? enabled : [{ id: 'title', enabled: true }, { id: 'dpi', enabled: true }];
  const orientWord = orientation === 'landscape' ? 'landscape' : 'portrait';
  const dummySize: PrintSize = { id: orientWord, ratio: 'prints' };

  const built = buildNameFromParts(
    effectiveParts,
    config,
    (id) => rawToken(id, dummySize, 0, config, now, targetDpi),
    'zip'
  );
  const suffix = formatToken('print pack', config);
  if (suffix && !built.baseName.toLowerCase().includes(suffix.toLowerCase())) {
    const combined = `${built.baseName}${config.separator}${suffix}`;
    if (combined.length <= clampMaxLength(config.maxLength)) {
      return `${combined}.zip`;
    }
  }
  return built.fileName;
}

export function formatListingFilename(
  config: NamingConfig,
  preset: ListingPreset,
  index = 0,
  now: Date = new Date()
): string {
  const sizeObj: PrintSize = {
    id: preset.fileTag,
    ratio: `${preset.width}x${preset.height}`,
    widthPx: preset.width,
    heightPx: preset.height,
  };
  const enabled = config.parts.filter((p) => p.enabled && p.id !== 'dpi');
  const effectiveParts: NamePart[] =
    enabled.length > 0 ? enabled : [{ id: 'title', enabled: true }, { id: 'size', enabled: true }];

  return buildNameFromParts(
    effectiveParts,
    config,
    (id) =>
      id === 'ratio'
        ? `${preset.width}x${preset.height}`
        : rawToken(id, sizeObj, index, config, now, 72),
    'jpg'
  ).fileName;
}

export function formatListingZipName(config: NamingConfig, now: Date = new Date()): string {
  const enabled = config.parts.filter(
    (p) =>
      p.enabled &&
      p.id !== 'size' &&
      p.id !== 'ratio' &&
      p.id !== 'resolution' &&
      p.id !== 'dpi' &&
      p.id !== 'seq'
  );
  const effectiveParts: NamePart[] =
    enabled.length > 0 ? enabled : [{ id: 'title', enabled: true }];
  const dummySize: PrintSize = { id: 'etsy kit', ratio: 'kit' };

  const built = buildNameFromParts(
    effectiveParts,
    config,
    (id) => rawToken(id, dummySize, 0, config, now, 72),
    'zip'
  );
  const suffix = formatToken('etsy kit', config);
  const combined = suffix ? `${built.baseName}${config.separator}${suffix}` : built.baseName;
  const trimmed = combined.slice(0, clampMaxLength(config.maxLength)).replace(TRAILING_SEPARATORS, '');
  return `${trimmed || 'etsy-kit'}.zip`;
}

export function formatSizeGuideFilename(
  config: NamingConfig,
  aspect: '4:3' | '1:1',
  now: Date = new Date()
): string {
  const aspectTag = aspect === '4:3' ? '4x3' : '1x1';
  const enabled = config.parts.filter(
    (p) =>
      p.enabled &&
      p.id !== 'size' &&
      p.id !== 'ratio' &&
      p.id !== 'resolution' &&
      p.id !== 'dpi' &&
      p.id !== 'seq'
  );
  const effectiveParts: NamePart[] =
    enabled.length > 0 ? enabled : [{ id: 'title', enabled: true }];
  const dummySize: PrintSize = { id: `size guide ${aspectTag}`, ratio: aspectTag };

  const built = buildNameFromParts(
    effectiveParts,
    config,
    (id) => rawToken(id, dummySize, 0, config, now, 72),
    'jpg'
  );
  const suffix = formatToken(`size guide ${aspectTag}`, config);
  const combined = suffix ? `${built.baseName}${config.separator}${suffix}` : built.baseName;
  const trimmed = combined.slice(0, clampMaxLength(config.maxLength)).replace(TRAILING_SEPARATORS, '');
  return `${trimmed || 'size-guide'}.jpg`;
}

export interface PreviewFileEntry {
  id: string;
  label: string;
  subtitle: string;
  filename: string;
  extension: string;
  length: number;
  truncated: boolean;
  width: number;
  height: number;
  dpi?: number;
}

export function getPrintNamingPreview(
  config: NamingConfig,
  presets: PrintPreset[],
  orientation: Orientation,
  ext: 'jpg' | 'png',
  targetDpi = presets[0]?.dpi ?? 300,
  now: Date = new Date()
): {
  pattern: string;
  zipName: string;
  files: PreviewFileEntry[];
  notices: Notice[];
} {
  const enabled = config.parts.filter((p) => p.enabled);
  const zipName = formatPrintZipName(config, orientation, targetDpi, now);

  const files: PreviewFileEntry[] = presets.map((preset, index) => {
    const oriented = getOrientedPrintPreset(preset, orientation);
    const sizeObj: PrintSize = {
      id: getPresetSizeToken(preset, orientation),
      ratio: oriented.fileTag,
      widthPx: oriented.width,
      heightPx: oriented.height,
    };
    const built = buildNameFromParts(
      enabled,
      config,
      (id) => rawToken(id, sizeObj, index, config, now, oriented.dpi),
      ext
    );
    return {
      id: preset.id,
      label: oriented.shortLabel,
      subtitle: oriented.sizesSummary,
      filename: built.fileName,
      extension: ext,
      length: built.length,
      truncated: built.truncated,
      width: oriented.width,
      height: oriented.height,
      dpi: oriented.dpi,
    };
  });

  const notices = analyzeNames(
    files.map((f) => ({ fileName: f.filename, truncated: f.truncated })),
    config
  );

  return {
    pattern: describePattern(config, ext),
    zipName,
    files,
    notices,
  };
}

export function getListingNamingPreview(
  config: NamingConfig,
  presets: ListingPreset[],
  now: Date = new Date()
): {
  pattern: string;
  zipName: string;
  files: PreviewFileEntry[];
  notices: Notice[];
} {
  const enabled = config.parts.filter((p) => p.enabled && p.id !== 'dpi');
  const effectiveParts: NamePart[] =
    enabled.length > 0 ? enabled : [{ id: 'title', enabled: true }, { id: 'size', enabled: true }];
  const zipName = formatListingZipName(config, now);

  const files: PreviewFileEntry[] = presets.map((preset, index) => {
    const sizeObj: PrintSize = {
      id: preset.fileTag,
      ratio: `${preset.width}x${preset.height}`,
      widthPx: preset.width,
      heightPx: preset.height,
    };
    const built = buildNameFromParts(
      effectiveParts,
      config,
      (id) =>
        id === 'ratio'
          ? `${preset.width}x${preset.height}`
          : rawToken(id, sizeObj, index, config, now, 72),
      'jpg'
    );
    return {
      id: preset.id,
      label: preset.shortLabel,
      subtitle: preset.label,
      filename: built.fileName,
      extension: 'jpg',
      length: built.length,
      truncated: built.truncated,
      width: preset.width,
      height: preset.height,
    };
  });

  const notices = analyzeNames(
    files.map((f) => ({ fileName: f.filename, truncated: f.truncated })),
    config
  );

  const patternBody =
    effectiveParts.map((p) => `{${p.id}}`).join(config.separator) || '(nothing selected)';

  return {
    pattern: `${patternBody}.jpg`,
    zipName,
    files,
    notices,
  };
}

export function loadSavedNamingPreferences(defaultShopName = ''): NamingConfig {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        ...DEFAULT_CONFIG,
        shopName: defaultShopName,
        parts: DEFAULT_CONFIG.parts.map((p) => ({ ...p })),
      };
    }

    const parsed = JSON.parse(raw) as Partial<NamingConfig> & { schemaVersion?: number };

    const validSeparator: Separator =
      parsed.separator === '-' ||
      parsed.separator === '_' ||
      parsed.separator === ' ' ||
      parsed.separator === ''
        ? parsed.separator
        : DEFAULT_CONFIG.separator;

    const validCase: LetterCase =
      parsed.letterCase === 'lower' ||
      parsed.letterCase === 'title' ||
      parsed.letterCase === 'upper' ||
      parsed.letterCase === 'keep'
        ? parsed.letterCase
        : DEFAULT_CONFIG.letterCase;

    let parts = DEFAULT_CONFIG.parts.map((p) => ({ ...p }));
    if (Array.isArray(parsed.parts)) {
      const seen = new Set<PartId>();
      const validParts: NamePart[] = [];
      for (const item of parsed.parts) {
        if (
          item &&
          typeof item.id === 'string' &&
          ALL_PART_IDS.includes(item.id as PartId) &&
          !seen.has(item.id as PartId)
        ) {
          seen.add(item.id as PartId);
          validParts.push({ id: item.id as PartId, enabled: Boolean(item.enabled) });
        }
      }
      for (const id of ALL_PART_IDS) {
        if (!seen.has(id)) {
          const def = DEFAULT_CONFIG.parts.find((p) => p.id === id);
          validParts.push({ id, enabled: def?.enabled ?? false });
        }
      }
      if (validParts.length === ALL_PART_IDS.length) {
        parts = validParts;
      }
    }

    return {
      ...DEFAULT_CONFIG,
      shopName:
        typeof parsed.shopName === 'string' && parsed.shopName.length > 0
          ? parsed.shopName
          : defaultShopName,
      productTitle: '',
      parts,
      separator: validSeparator,
      letterCase: validCase,
      stripSpecial:
        typeof parsed.stripSpecial === 'boolean' ? parsed.stripSpecial : DEFAULT_CONFIG.stripSpecial,
      maxLength:
        typeof parsed.maxLength === 'number'
          ? (parsed.schemaVersion ?? 2) < CURRENT_NAMING_SCHEMA_VERSION && parsed.maxLength === 80
            ? MAX_LENGTH_DEFAULT
            : clampMaxLength(parsed.maxLength)
          : DEFAULT_CONFIG.maxLength,
    };
  } catch {
    return {
      ...DEFAULT_CONFIG,
      shopName: defaultShopName,
      parts: DEFAULT_CONFIG.parts.map((p) => ({ ...p })),
    };
  }
}

export function saveNamingPreferences(config: NamingConfig): void {
  try {
    const toPersist: Omit<NamingConfig, 'productTitle'> & { schemaVersion: number } = {
      schemaVersion: CURRENT_NAMING_SCHEMA_VERSION,
      shopName: config.shopName,
      parts: config.parts,
      sizeIds: config.sizeIds,
      format: config.format,
      dpi: config.dpi,
      separator: config.separator,
      letterCase: config.letterCase,
      stripSpecial: config.stripSpecial,
      maxLength: clampMaxLength(config.maxLength),
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(toPersist));
  } catch {
    // Ignore storage errors
  }
}
