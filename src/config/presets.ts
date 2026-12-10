export type Orientation = 'portrait' | 'landscape';

export interface PrintPreset {
  id:
    | 'ratio-2-3'
    | 'ratio-3-4'
    | 'ratio-4-5'
    | 'ratio-5-7'
    | 'ratio-11-14'
    | 'ratio-1-1'
    | 'ratio-iso';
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
    id: 'ratio-5-7',
    label: '5:7 Ratio',
    landscapeLabel: '7:5 Ratio',
    shortLabel: '5:7',
    landscapeShortLabel: '7:5',
    fileTag: '5x7',
    landscapeFileTag: '7x5',
    width: 6000,
    height: 8400,
    dpi: 300,
    sizesSummary: 'Fits 5×7" to 20×28"',
    landscapeSizesSummary: 'Fits 7×5" to 28×20"',
    buyerSizeTag: 'up to 20x28',
    landscapeBuyerSizeTag: 'up to 28x20',
    compatibleSizes: ['5×7"', '10×14"', '15×21"', '20×28"'],
    stepDownSizes: ['20×28"', '15×21"', '10×14"', '5×7"'],
    landscapeStepDownSizes: ['28×20"', '21×15"', '14×10"', '7×5"'],
    stepDownCmSizes: ['50×70 cm', '38×53 cm', '25×35 cm', '13×18 cm'],
    landscapeStepDownCmSizes: ['70×50 cm', '53×38 cm', '35×25 cm', '18×13 cm'],
    cmRange: '13×18 to 50×70 cm',
    landscapeCmRange: '18×13 to 70×50 cm',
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
    id: 'ratio-1-1',
    label: '1:1 Square',
    landscapeLabel: '1:1 Square',
    shortLabel: '1:1',
    landscapeShortLabel: '1:1',
    fileTag: '1x1',
    landscapeFileTag: '1x1',
    width: 7200,
    height: 7200,
    dpi: 300,
    sizesSummary: 'Fits 8×8" to 24×24"',
    landscapeSizesSummary: 'Fits 8×8" to 24×24"',
    buyerSizeTag: 'up to 24x24',
    landscapeBuyerSizeTag: 'up to 24x24',
    compatibleSizes: ['8×8"', '10×10"', '12×12"', '16×16"', '20×20"', '24×24"'],
    stepDownSizes: ['24×24"', '20×20"', '16×16"', '12×12"', '10×10"', '8×8"'],
    landscapeStepDownSizes: ['24×24"', '20×20"', '16×16"', '12×12"', '10×10"', '8×8"'],
    stepDownCmSizes: ['60×60 cm', '50×50 cm', '40×40 cm', '30×30 cm', '25×25 cm', '20×20 cm'],
    landscapeStepDownCmSizes: ['60×60 cm', '50×50 cm', '40×40 cm', '30×30 cm', '25×25 cm', '20×20 cm'],
    cmRange: '20×20 to 60×60 cm',
    landscapeCmRange: '20×20 to 60×60 cm',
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

export interface PrintTargetSpec {
  shortInches: number;
  longInches: number;
  targetDpi: number;
}

interface StepSizeEntry {
  wIn: number;
  hIn: number;
  pLabel: string;
  lLabel: string;
  pCm: string;
  lCm: string;
}

const STANDARD_STEP_SIZES: Record<PrintPreset['id'], StepSizeEntry[]> = {
  'ratio-2-3': [
    { wIn: 24, hIn: 36, pLabel: '24×36"', lLabel: '36×24"', pCm: '60×90 cm', lCm: '90×60 cm' },
    { wIn: 20, hIn: 30, pLabel: '20×30"', lLabel: '30×20"', pCm: '50×75 cm', lCm: '75×50 cm' },
    { wIn: 16, hIn: 24, pLabel: '16×24"', lLabel: '24×16"', pCm: '40×60 cm', lCm: '60×40 cm' },
    { wIn: 12, hIn: 18, pLabel: '12×18"', lLabel: '18×12"', pCm: '30×45 cm', lCm: '45×30 cm' },
    { wIn: 8, hIn: 12, pLabel: '8×12"', lLabel: '12×8"', pCm: '20×30 cm', lCm: '30×20 cm' },
    { wIn: 4, hIn: 6, pLabel: '4×6"', lLabel: '6×4"', pCm: '10×15 cm', lCm: '15×10 cm' },
  ],
  'ratio-3-4': [
    { wIn: 18, hIn: 24, pLabel: '18×24"', lLabel: '24×18"', pCm: '45×60 cm', lCm: '60×45 cm' },
    { wIn: 15, hIn: 20, pLabel: '15×20"', lLabel: '20×15"', pCm: '38×50 cm', lCm: '50×38 cm' },
    { wIn: 12, hIn: 16, pLabel: '12×16"', lLabel: '16×12"', pCm: '30×40 cm', lCm: '40×30 cm' },
    { wIn: 9, hIn: 12, pLabel: '9×12"', lLabel: '12×9"', pCm: '23×30 cm', lCm: '30×23 cm' },
    { wIn: 6, hIn: 8, pLabel: '6×8"', lLabel: '8×6"', pCm: '15×20 cm', lCm: '20×15 cm' },
  ],
  'ratio-4-5': [
    { wIn: 16, hIn: 20, pLabel: '16×20"', lLabel: '20×16"', pCm: '40×50 cm', lCm: '50×40 cm' },
    { wIn: 12, hIn: 15, pLabel: '12×15"', lLabel: '15×12"', pCm: '30×38 cm', lCm: '38×30 cm' },
    { wIn: 8, hIn: 10, pLabel: '8×10"', lLabel: '10×8"', pCm: '20×25 cm', lCm: '25×20 cm' },
    { wIn: 4, hIn: 5, pLabel: '4×5"', lLabel: '5×4"', pCm: '10×12.5 cm', lCm: '12.5×10 cm' },
  ],
  'ratio-5-7': [
    { wIn: 20, hIn: 28, pLabel: '20×28"', lLabel: '28×20"', pCm: '50×70 cm', lCm: '70×50 cm' },
    { wIn: 15, hIn: 21, pLabel: '15×21"', lLabel: '21×15"', pCm: '38×53 cm', lCm: '53×38 cm' },
    { wIn: 10, hIn: 14, pLabel: '10×14"', lLabel: '14×10"', pCm: '25×35 cm', lCm: '35×25 cm' },
    { wIn: 5, hIn: 7, pLabel: '5×7"', lLabel: '7×5"', pCm: '13×18 cm', lCm: '18×13 cm' },
  ],
  'ratio-11-14': [
    { wIn: 11, hIn: 14, pLabel: '11×14" Exact', lLabel: '14×11" Exact', pCm: '28×35.5 cm Exact', lCm: '35.5×28 cm Exact' },
  ],
  'ratio-1-1': [
    { wIn: 24, hIn: 24, pLabel: '24×24"', lLabel: '24×24"', pCm: '60×60 cm', lCm: '60×60 cm' },
    { wIn: 20, hIn: 20, pLabel: '20×20"', lLabel: '20×20"', pCm: '50×50 cm', lCm: '50×50 cm' },
    { wIn: 18, hIn: 18, pLabel: '18×18"', lLabel: '18×18"', pCm: '45×45 cm', lCm: '45×45 cm' },
    { wIn: 16, hIn: 16, pLabel: '16×16"', lLabel: '16×16"', pCm: '40×40 cm', lCm: '40×40 cm' },
    { wIn: 12, hIn: 12, pLabel: '12×12"', lLabel: '12×12"', pCm: '30×30 cm', lCm: '30×30 cm' },
    { wIn: 10, hIn: 10, pLabel: '10×10"', lLabel: '10×10"', pCm: '25×25 cm', lCm: '25×25 cm' },
    { wIn: 8, hIn: 8, pLabel: '8×8"', lLabel: '8×8"', pCm: '20×20 cm', lCm: '20×20 cm' },
  ],
  'ratio-iso': [
    { wIn: 23.3867, hIn: 33.11, pLabel: 'A1 • 59.4×84.1 cm', lLabel: 'A1 • 84.1×59.4 cm', pCm: 'A1 • 59.4×84.1 cm', lCm: 'A1 • 84.1×59.4 cm' },
    { wIn: 16.535, hIn: 23.386, pLabel: 'A2 • 42×59.4 cm', lLabel: 'A2 • 59.4×42 cm', pCm: 'A2 • 42×59.4 cm', lCm: 'A2 • 59.4×42 cm' },
    { wIn: 11.693, hIn: 16.535, pLabel: 'A3 • 29.7×42 cm', lLabel: 'A3 • 42×29.7 cm', pCm: 'A3 • 29.7×42 cm', lCm: 'A3 • 42×29.7 cm' },
    { wIn: 8.268, hIn: 11.693, pLabel: 'A4 • 21×29.7 cm', lLabel: 'A4 • 29.7×21 cm', pCm: 'A4 • 21×29.7 cm', lCm: 'A4 • 29.7×21 cm' },
    { wIn: 5.827, hIn: 8.268, pLabel: 'A5 • 14.8×21 cm', lLabel: 'A5 • 21×14.8 cm', pCm: 'A5 • 14.8×21 cm', lCm: 'A5 • 21×14.8 cm' },
    { wIn: 19.685, hIn: 27.559, pLabel: '50×70 cm', lLabel: '70×50 cm', pCm: '50×70 cm', lCm: '70×50 cm' },
  ],
};

function fmtDim(val: number): string {
  const rounded = Math.round(val * 10) / 10;
  return Number.isInteger(rounded) ? `${rounded}` : rounded.toFixed(1);
}

/**
 * Computes print presets scaled to the user's Target Dimension (max print ceiling)
 * and Target DPI. Matches default 24×36" @ 300 DPI identically when defaults are active.
 */
export function buildPrintPresetsForTarget(target: PrintTargetSpec): PrintPreset[] {
  const { shortInches, longInches, targetDpi } = target;
  // Allow scaling up proportionally when the user sets a custom ceiling larger than 24×36"
  const packUpScale = Math.max(1, Math.min(shortInches / 24, longInches / 36));

  return PRINT_PRESETS.map((preset) => {
    const baseWIn = preset.width / 300;
    const baseHIn = preset.height / 300;

    const desiredWIn = baseWIn * packUpScale;
    const desiredHIn = baseHIn * packUpScale;
    const capScale = Math.min(1, shortInches / desiredWIn, longInches / desiredHIn);

    const effWIn = Math.max(1, desiredWIn * capScale);
    const effHIn = Math.max(1, desiredHIn * capScale);

    const width = Math.max(100, Math.round(effWIn * targetDpi));
    const height = Math.max(100, Math.round(effHIn * targetDpi));

    const isUnchangedPhysical =
      Math.abs(effWIn - baseWIn) < 0.05 && Math.abs(effHIn - baseHIn) < 0.05;

    if (isUnchangedPhysical) {
      return {
        ...preset,
        width,
        height,
        dpi: targetDpi,
      };
    }

    const effWStr = fmtDim(effWIn);
    const effHStr = fmtDim(effHIn);
    const effWCm = fmtDim(effWIn * 2.54);
    const effHCm = fmtDim(effHIn * 2.54);

    if (preset.id === 'ratio-iso') {
      const fitting = STANDARD_STEP_SIZES['ratio-iso'].filter(
        (s) => s.wIn <= effWIn + 0.15 && s.hIn <= effHIn + 0.15
      );
      const aSeriesNames = fitting
        .map((s) => s.pLabel.match(/^(A\d)/)?.[1])
        .filter((x): x is string => Boolean(x));

      if (fitting.length === 0) {
        const customP = `${effWCm}×${effHCm} cm`;
        const customL = `${effHCm}×${effWCm} cm`;
        return {
          ...preset,
          width,
          height,
          dpi: targetDpi,
          sizesSummary: `Up to ${customP}`,
          landscapeSizesSummary: `Up to ${customL}`,
          buyerSizeTag: `up to ${effWCm}x${effHCm}cm`,
          landscapeBuyerSizeTag: `up to ${effHCm}x${effWCm}cm`,
          stepDownSizes: [customP],
          landscapeStepDownSizes: [customL],
          stepDownCmSizes: [customP],
          landscapeStepDownCmSizes: [customL],
          cmRange: customP,
          landscapeCmRange: customL,
        };
      }

      const largestA = aSeriesNames[0] ?? 'ISO';
      const smallestA = aSeriesNames[aSeriesNames.length - 1] ?? largestA;
      const summaryBase =
        largestA === smallestA ? `Fits ${largestA}` : `Fits ${smallestA} to ${largestA}`;
      const tagBase = largestA === smallestA ? largestA : `${smallestA} to ${largestA}`;

      return {
        ...preset,
        width,
        height,
        dpi: targetDpi,
        sizesSummary: summaryBase,
        landscapeSizesSummary: `${summaryBase} (Landscape)`,
        buyerSizeTag: tagBase,
        landscapeBuyerSizeTag: tagBase,
        stepDownSizes: fitting.map((s) => s.pLabel),
        landscapeStepDownSizes: fitting.map((s) => s.lLabel),
        stepDownCmSizes: fitting.map((s) => s.pCm),
        landscapeStepDownCmSizes: fitting.map((s) => s.lCm),
        cmRange: `${fitting[fitting.length - 1].pCm.replace(/^A\d\s*•\s*/, '')} to ${fitting[0].pCm.replace(/^A\d\s*•\s*/, '')}`,
        landscapeCmRange: `${fitting[fitting.length - 1].lCm.replace(/^A\d\s*•\s*/, '')} to ${fitting[0].lCm.replace(/^A\d\s*•\s*/, '')}`,
      };
    }

    const standardList = STANDARD_STEP_SIZES[preset.id];
    const fitting = standardList.filter(
      (s) => s.wIn <= effWIn + 0.12 && s.hIn <= effHIn + 0.12
    );

    const stepDownSizes = fitting.map((s) => s.pLabel);
    const landscapeStepDownSizes = fitting.map((s) => s.lLabel);
    const stepDownCmSizes = fitting.map((s) => s.pCm);
    const landscapeStepDownCmSizes = fitting.map((s) => s.lCm);

    // If capped/scaled max size differs meaningfully from the largest matching standard size, prepend it
    const largestStd = fitting[0];
    const needsCustomTop =
      !largestStd ||
      Math.abs(largestStd.wIn - effWIn) > 0.25 ||
      Math.abs(largestStd.hIn - effHIn) > 0.25;

    if (needsCustomTop) {
      stepDownSizes.unshift(`${effWStr}×${effHStr}"`);
      landscapeStepDownSizes.unshift(`${effHStr}×${effWStr}"`);
      stepDownCmSizes.unshift(`${effWCm}×${effHCm} cm`);
      landscapeStepDownCmSizes.unshift(`${effHCm}×${effWCm} cm`);
    }

    const maxP = stepDownSizes[0].replace(' Exact', '');
    const minP = stepDownSizes[stepDownSizes.length - 1].replace(' Exact', '');
    const maxL = landscapeStepDownSizes[0].replace(' Exact', '');
    const minL = landscapeStepDownSizes[landscapeStepDownSizes.length - 1].replace(' Exact', '');

    const maxPCm = stepDownCmSizes[0].replace(' Exact', '');
    const minPCm = stepDownCmSizes[stepDownCmSizes.length - 1].replace(' Exact', '');
    const maxLCm = landscapeStepDownCmSizes[0].replace(' Exact', '');
    const minLCm = landscapeStepDownCmSizes[landscapeStepDownCmSizes.length - 1].replace(' Exact', '');

    return {
      ...preset,
      width,
      height,
      dpi: targetDpi,
      sizesSummary: stepDownSizes.length > 1 ? `Fits ${minP} to ${maxP}` : `Up to ${maxP}`,
      landscapeSizesSummary:
        landscapeStepDownSizes.length > 1 ? `Fits ${minL} to ${maxL}` : `Up to ${maxL}`,
      buyerSizeTag: `up to ${effWStr}x${effHStr}`,
      landscapeBuyerSizeTag: `up to ${effHStr}x${effWStr}`,
      stepDownSizes: stepDownSizes.slice(0, 6),
      landscapeStepDownSizes: landscapeStepDownSizes.slice(0, 6),
      stepDownCmSizes: stepDownCmSizes.slice(0, 6),
      landscapeStepDownCmSizes: landscapeStepDownCmSizes.slice(0, 6),
      cmRange: stepDownCmSizes.length > 1 ? `${minPCm.replace(' cm', '')} to ${maxPCm}` : maxPCm,
      landscapeCmRange:
        landscapeStepDownCmSizes.length > 1 ? `${minLCm.replace(' cm', '')} to ${maxLCm}` : maxLCm,
    };
  });
}

export function getActivePrintPresets(
  target: PrintTargetSpec,
  enabledIds: PrintPreset['id'][]
): PrintPreset[] {
  const all = buildPrintPresetsForTarget(target);
  const filtered = all.filter((p) => enabledIds.includes(p.id));
  return filtered.length > 0 ? filtered : all;
}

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
