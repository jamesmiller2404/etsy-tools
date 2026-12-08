export type Orientation = 'portrait' | 'landscape';

export interface PrintPreset {
  id: 'ratio-2-3' | 'ratio-3-4' | 'ratio-4-5' | 'ratio-11-14' | 'ratio-iso';
  label: string;
  shortLabel: string;
  fileTag: string;
  width: number;  // Portrait width in px at 300 DPI
  height: number; // Portrait height in px at 300 DPI
  dpi: number;
  sizesSummary: string;
  compatibleSizes: string[];
}

export interface ListingPreset {
  id:
    | 'listing-landscape'
    | 'listing-square'
    | 'banner-big'
    | 'banner-mini'
    | 'shop-icon'
    | 'receipt-banner';
  category: 'listing' | 'shop';
  label: string;
  shortLabel: string;
  fileTag: string;
  width: number;
  height: number;
  defaultMaxSizeMB: number;
  autoCompressDefault: boolean;
  supportsSafeZone: boolean;
  description: string;
}

export const PRINT_PRESETS: PrintPreset[] = [
  {
    id: 'ratio-2-3',
    label: '2:3 Ratio',
    shortLabel: '2:3',
    fileTag: '2x3',
    width: 7200,
    height: 10800,
    dpi: 300,
    sizesSummary: 'Fits 4×6" to 24×36"',
    compatibleSizes: ['4×6"', '6×9"', '8×12"', '10×15"', '12×18"', '16×24"', '20×30"', '24×36"'],
  },
  {
    id: 'ratio-3-4',
    label: '3:4 Ratio',
    shortLabel: '3:4',
    fileTag: '3x4',
    width: 5400,
    height: 7200,
    dpi: 300,
    sizesSummary: 'Fits 6×8" to 18×24"',
    compatibleSizes: ['6×8"', '9×12"', '12×16"', '15×20"', '18×24"'],
  },
  {
    id: 'ratio-4-5',
    label: '4:5 Ratio',
    shortLabel: '4:5',
    fileTag: '4x5',
    width: 4800,
    height: 6000,
    dpi: 300,
    sizesSummary: 'Fits 4×5" to 16×20"',
    compatibleSizes: ['4×5"', '8×10"', '12×15"', '16×20"'],
  },
  {
    id: 'ratio-11-14',
    label: '11×14" Frame',
    shortLabel: '11×14"',
    fileTag: '11x14',
    width: 3300,
    height: 4200,
    dpi: 300,
    sizesSummary: 'Exact 11×14" frame',
    compatibleSizes: ['11×14"'],
  },
  {
    id: 'ratio-iso',
    label: 'ISO A-Series',
    shortLabel: 'ISO A',
    fileTag: 'ISO',
    width: 7016,
    height: 9933,
    dpi: 300,
    sizesSummary: 'Fits A5 to A1',
    compatibleSizes: ['A5', 'A4', 'A3', 'A2', 'A1', '50×70 cm'],
  },
];

export const LISTING_PRESETS: ListingPreset[] = [
  {
    id: 'listing-landscape',
    category: 'listing',
    label: 'Listing Landscape (4:3)',
    shortLabel: '4:3 Main',
    fileTag: 'listing_4x3',
    width: 3000,
    height: 2250,
    defaultMaxSizeMB: 1,
    autoCompressDefault: true,
    supportsSafeZone: true,
    description: 'Recommended primary listing photo. Supports 1:1 & 5:4 thumbnail safe zones.',
  },
  {
    id: 'listing-square',
    category: 'listing',
    label: 'Listing Square (1:1)',
    shortLabel: '1:1 Square',
    fileTag: 'listing_1x1',
    width: 2000,
    height: 2000,
    defaultMaxSizeMB: 1,
    autoCompressDefault: true,
    supportsSafeZone: false,
    description: 'Clean 1:1 square photo for Etsy search grid, gallery, and variation images.',
  },
  {
    id: 'banner-big',
    category: 'shop',
    label: 'Big Shop Banner',
    shortLabel: 'Big Banner',
    fileTag: 'banner_big',
    width: 1600,
    height: 400,
    defaultMaxSizeMB: 1,
    autoCompressDefault: true,
    supportsSafeZone: false,
    description: 'Full-width hero storefront banner (4:1 aspect ratio).',
  },
  {
    id: 'banner-mini',
    category: 'shop',
    label: 'Mini Shop Banner',
    shortLabel: 'Mini Banner',
    fileTag: 'banner_mini',
    width: 1600,
    height: 213,
    defaultMaxSizeMB: 1,
    autoCompressDefault: true,
    supportsSafeZone: false,
    description: 'Slim storefront header banner (~7.5:1 aspect ratio).',
  },
  {
    id: 'shop-icon',
    category: 'shop',
    label: 'Shop Icon',
    shortLabel: 'Shop Icon',
    fileTag: 'shop_icon',
    width: 500,
    height: 500,
    defaultMaxSizeMB: 1,
    autoCompressDefault: true,
    supportsSafeZone: false,
    description: 'Square shop avatar displayed on storefront, messages, and receipts.',
  },
  {
    id: 'receipt-banner',
    category: 'shop',
    label: 'Receipt Banner',
    shortLabel: 'Receipt',
    fileTag: 'receipt',
    width: 760,
    height: 100,
    defaultMaxSizeMB: 1,
    autoCompressDefault: true,
    supportsSafeZone: false,
    description: 'Header image shown on customer order receipts and emails.',
  },
];

export const BG_COLOR_SWATCHES = [
  { name: 'Pure White', hex: '#FFFFFF' },
  { name: 'Warm Cream', hex: '#FAF8F5' },
  { name: 'Soft Paper', hex: '#F4F4F5' },
  { name: 'Studio Gray', hex: '#E4E4E7' },
  { name: 'Charcoal', hex: '#18181B' },
  { name: 'Jet Black', hex: '#000000' },
] as const;

export const MAX_PRINT_TARGET_SHORT = 7200; // 24" at 300 DPI
export const MAX_PRINT_TARGET_LONG = 10800; // 36" at 300 DPI
export const ETSY_DIGITAL_MAX_MB = 20;

export function getOrientedDimensions(
  preset: PrintPreset,
  orientation: Orientation
): { width: number; height: number; aspectRatio: number } {
  const width = orientation === 'portrait' ? preset.width : preset.height;
  const height = orientation === 'portrait' ? preset.height : preset.width;
  return {
    width,
    height,
    aspectRatio: width / height,
  };
}
