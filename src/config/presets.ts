export type Orientation = 'portrait' | 'landscape';

export interface PrintPreset {
  id: 'ratio-2-3' | 'ratio-3-4' | 'ratio-4-5' | 'ratio-11-14' | 'ratio-iso';
  label: string;
  landscapeLabel: string;
  shortLabel: string;
  landscapeShortLabel: string;
  fileTag: string;
  landscapeFileTag: string;
  width: number;  // Portrait width in px at 300 DPI
  height: number; // Portrait height in px at 300 DPI
  dpi: number;
  sizesSummary: string;
  landscapeSizesSummary: string;
  buyerSizeTag: string;
  landscapeBuyerSizeTag: string;
  compatibleSizes: string[];
  stepDownSizes: string[];
  landscapeStepDownSizes: string[];
  stepDownCmSizes: string[];
  landscapeStepDownCmSizes: string[];
  cmRange: string;
  landscapeCmRange: string;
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
    landscapeLabel: '3:2 Ratio',
    shortLabel: '2:3',
    landscapeShortLabel: '3:2',
    fileTag: '2x3',
    landscapeFileTag: '3x2',
    width: 7200,
    height: 10800,
    dpi: 300,
    sizesSummary: 'Fits 4×6" to 24×36"',
    landscapeSizesSummary: 'Fits 6×4" to 36×24"',
    buyerSizeTag: 'up to 24x36',
    landscapeBuyerSizeTag: 'up to 36x24',
    compatibleSizes: ['4×6"', '6×9"', '8×12"', '10×15"', '12×18"', '16×24"', '20×30"', '24×36"'],
    stepDownSizes: ['24×36"', '20×30"', '16×24"', '12×18"', '8×12"', '4×6"'],
    landscapeStepDownSizes: ['36×24"', '30×20"', '24×16"', '18×12"', '12×8"', '6×4"'],
    stepDownCmSizes: ['60×90 cm', '50×75 cm', '40×60 cm', '30×45 cm', '20×30 cm', '10×15 cm'],
    landscapeStepDownCmSizes: ['90×60 cm', '75×50 cm', '60×40 cm', '45×30 cm', '30×20 cm', '15×10 cm'],
    cmRange: '10×15 to 60×90 cm',
    landscapeCmRange: '15×10 to 90×60 cm',
  },
  {
    id: 'ratio-3-4',
    label: '3:4 Ratio',
    landscapeLabel: '4:3 Ratio',
    shortLabel: '3:4',
    landscapeShortLabel: '4:3',
    fileTag: '3x4',
    landscapeFileTag: '4x3',
    width: 5400,
    height: 7200,
    dpi: 300,
    sizesSummary: 'Fits 6×8" to 18×24"',
    landscapeSizesSummary: 'Fits 8×6" to 24×18"',
    buyerSizeTag: 'up to 18x24',
    landscapeBuyerSizeTag: 'up to 24x18',
    compatibleSizes: ['6×8"', '9×12"', '12×16"', '15×20"', '18×24"'],
    stepDownSizes: ['18×24"', '15×20"', '12×16"', '9×12"', '6×8"'],
    landscapeStepDownSizes: ['24×18"', '20×15"', '16×12"', '12×9"', '8×6"'],
    stepDownCmSizes: ['45×60 cm', '38×50 cm', '30×40 cm', '23×30 cm', '15×20 cm'],
    landscapeStepDownCmSizes: ['60×45 cm', '50×38 cm', '40×30 cm', '30×23 cm', '20×15 cm'],
    cmRange: '15×20 to 45×60 cm',
    landscapeCmRange: '20×15 to 60×45 cm',
  },
  {
    id: 'ratio-4-5',
    label: '4:5 Ratio',
    landscapeLabel: '5:4 Ratio',
    shortLabel: '4:5',
    landscapeShortLabel: '5:4',
    fileTag: '4x5',
    landscapeFileTag: '5x4',
    width: 4800,
    height: 6000,
    dpi: 300,
    sizesSummary: 'Fits 4×5" to 16×20"',
    landscapeSizesSummary: 'Fits 5×4" to 20×16"',
    buyerSizeTag: 'up to 16x20',
    landscapeBuyerSizeTag: 'up to 20x16',
    compatibleSizes: ['4×5"', '8×10"', '12×15"', '16×20"'],
    stepDownSizes: ['16×20"', '12×15"', '8×10"', '4×5"'],
    landscapeStepDownSizes: ['20×16"', '15×12"', '10×8"', '5×4"'],
    stepDownCmSizes: ['40×50 cm', '30×38 cm', '20×25 cm', '10×12.5 cm'],
    landscapeStepDownCmSizes: ['50×40 cm', '38×30 cm', '25×20 cm', '12.5×10 cm'],
    cmRange: '10×12.5 to 40×50 cm',
    landscapeCmRange: '12.5×10 to 50×40 cm',
  },
  {
    id: 'ratio-11-14',
    label: '11×14" Frame',
    landscapeLabel: '14×11" Frame',
    shortLabel: '11×14"',
    landscapeShortLabel: '14×11"',
    fileTag: '11x14',
    landscapeFileTag: '14x11',
    width: 3300,
    height: 4200,
    dpi: 300,
    sizesSummary: 'Exact 11×14" frame',
    landscapeSizesSummary: 'Exact 14×11" frame',
    buyerSizeTag: '11x14in',
    landscapeBuyerSizeTag: '14x11in',
    compatibleSizes: ['11×14"'],
    stepDownSizes: ['11×14" Exact'],
    landscapeStepDownSizes: ['14×11" Exact'],
    stepDownCmSizes: ['28×35.5 cm Exact'],
    landscapeStepDownCmSizes: ['35.5×28 cm Exact'],
    cmRange: '28×35.5 cm',
    landscapeCmRange: '35.5×28 cm',
  },
  {
    id: 'ratio-iso',
    label: 'ISO A-Series',
    landscapeLabel: 'ISO A-Series',
    shortLabel: 'ISO A',
    landscapeShortLabel: 'ISO A',
    fileTag: 'ISO',
    landscapeFileTag: 'ISO',
    width: 7016,
    height: 9933,
    dpi: 300,
    sizesSummary: 'Fits A5 to A1',
    landscapeSizesSummary: 'Fits A5 to A1 (Landscape)',
    buyerSizeTag: 'A5 to A1',
    landscapeBuyerSizeTag: 'A5 to A1',
    compatibleSizes: ['A5', 'A4', 'A3', 'A2', 'A1', '50×70 cm'],
    stepDownSizes: [
      'A1 • 59.4×84.1 cm',
      'A2 • 42×59.4 cm',
      'A3 • 29.7×42 cm',
      'A4 • 21×29.7 cm',
      'A5 • 14.8×21 cm',
      '50×70 cm',
    ],
    landscapeStepDownSizes: [
      'A1 • 84.1×59.4 cm',
      'A2 • 59.4×42 cm',
      'A3 • 42×29.7 cm',
      'A4 • 29.7×21 cm',
      'A5 • 21×14.8 cm',
      '70×50 cm',
    ],
    stepDownCmSizes: [
      'A1 • 59.4×84.1 cm',
      'A2 • 42×59.4 cm',
      'A3 • 29.7×42 cm',
      'A4 • 21×29.7 cm',
      'A5 • 14.8×21 cm',
      '50×70 cm',
    ],
    landscapeStepDownCmSizes: [
      'A1 • 84.1×59.4 cm',
      'A2 • 59.4×42 cm',
      'A3 • 42×29.7 cm',
      'A4 • 29.7×21 cm',
      'A5 • 21×14.8 cm',
      '70×50 cm',
    ],
    cmRange: '14.8×21 to 59.4×84.1 cm',
    landscapeCmRange: '21×14.8 to 84.1×59.4 cm',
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

export interface OrientedPrintPreset {
  id: PrintPreset['id'];
  label: string;
  shortLabel: string;
  fileTag: string;
  sizesSummary: string;
  buyerSizeTag: string;
  stepDownSizes: string[];
  stepDownCmSizes: string[];
  cmRange: string;
  width: number;
  height: number;
  aspectRatio: number;
  dpi: number;
}

export function getOrientedPrintPreset(
  preset: PrintPreset,
  orientation: Orientation
): OrientedPrintPreset {
  const isLandscape = orientation === 'landscape';
  const width = isLandscape ? preset.height : preset.width;
  const height = isLandscape ? preset.width : preset.height;
  return {
    id: preset.id,
    label: isLandscape ? preset.landscapeLabel : preset.label,
    shortLabel: isLandscape ? preset.landscapeShortLabel : preset.shortLabel,
    fileTag: isLandscape ? preset.landscapeFileTag : preset.fileTag,
    sizesSummary: isLandscape ? preset.landscapeSizesSummary : preset.sizesSummary,
    buyerSizeTag: isLandscape ? preset.landscapeBuyerSizeTag : preset.buyerSizeTag,
    stepDownSizes: isLandscape ? preset.landscapeStepDownSizes : preset.stepDownSizes,
    stepDownCmSizes: isLandscape ? preset.landscapeStepDownCmSizes : preset.stepDownCmSizes,
    cmRange: isLandscape ? preset.landscapeCmRange : preset.cmRange,
    width,
    height,
    aspectRatio: width / height,
    dpi: preset.dpi,
  };
}
