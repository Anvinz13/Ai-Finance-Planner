export interface ThemePalette {
  mode: 'light' | 'dark';
  bg: string;
  surface: string;
  surfaceElevated: string;
  surfaceMuted: string;
  selectedBg: string;
  text: string;
  textMuted: string;
  border: string;
  borderSubtle: string;
  primary: string; // Wine Red
  primaryHover: string;
  primarySoft: string;
  onPrimary: string;
  secondary: string; // Navy
  secondaryHover: string;
  secondarySoft: string;
  onSecondary: string;
  accent: string; // Navy / Wine supporting highlight
  success: string;
  successBg: string;
  warning: string;
  warningBg: string;
  error: string;
  errorBg: string;
  onStatus: string;
  chart1: string;
  chart2: string;
  chart3: string;
  chart4: string;
  chart5: string;
  chart6: string;
}

export const LIGHT_PALETTE: ThemePalette = {
  mode: 'light',
  bg: '#F7F3EB', // Light Sand
  surface: '#FFFFFF',
  surfaceElevated: '#FDFBF7',
  surfaceMuted: '#EFE9DD', // Supporting Light Sand
  selectedBg: '#F6E8EB', // Soft Wine tint
  text: '#142038', // Deep Navy text
  textMuted: '#46546E', // Muted Navy text
  border: '#5E6C84', // Navy-grey control border
  borderSubtle: '#E2DACE', // Sand divider
  primary: '#7C1D2E', // Wine Red
  primaryHover: '#5E1422',
  primarySoft: '#F6E8EB',
  onPrimary: '#FFFFFF',
  secondary: '#1B2A4A', // Navy
  secondaryHover: '#131E36',
  secondarySoft: '#E6ECF5',
  onSecondary: '#FFFFFF',
  accent: '#283D6B',
  success: '#15803D',
  successBg: '#E7F6EC',
  warning: '#B45309',
  warningBg: '#FEF3C7',
  error: '#DC2626',
  errorBg: '#FEE2E2',
  onStatus: '#FFFFFF',
  chart1: '#7C1D2E',
  chart2: '#1B2A4A',
  chart3: '#9F3B4D',
  chart4: '#2E5A88',
  chart5: '#B45309',
  chart6: '#15803D',
};

export const DARK_PALETTE: ThemePalette = {
  mode: 'dark',
  bg: '#090A0C', // Black
  surface: '#12141A', // Dark surface
  surfaceElevated: '#181C24', // Navy-tinted dark surface
  surfaceMuted: '#1B2230', // Supporting Navy dark surface
  selectedBg: '#2C141B', // Deep Wine tint
  text: '#F8FAFC',
  textMuted: '#B3C0D4', // Soft Navy-slate
  border: '#495A7A', // Navy border
  borderSubtle: '#222A3A',
  primary: '#9E2A3F', // Wine Red
  primaryHover: '#B8384F',
  primarySoft: '#2E1319',
  onPrimary: '#FFFFFF',
  secondary: '#24365C', // Navy
  secondaryHover: '#2E4575',
  secondarySoft: '#162238',
  onSecondary: '#FFFFFF',
  accent: '#7D99CE',
  success: '#4ADE80',
  successBg: '#0E291A',
  warning: '#FBBF24',
  warningBg: '#2B200B',
  error: '#F87171',
  errorBg: '#2E1414',
  onStatus: '#FFFFFF',
  chart1: '#D65A6F',
  chart2: '#7D99CE',
  chart3: '#9E2A3F',
  chart4: '#4FB3BF',
  chart5: '#FBBF24',
  chart6: '#4ADE80',
};

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const RADII = {
  sm: 8,
  md: 12,
  lg: 16,
  pill: 9999,
} as const;

export const TYPOGRAPHY = {
  h1: { fontSize: 26, fontWeight: '700' as const, lineHeight: 32 },
  h2: { fontSize: 20, fontWeight: '700' as const, lineHeight: 26 },
  h3: { fontSize: 17, fontWeight: '600' as const, lineHeight: 23 },
  body: { fontSize: 15, fontWeight: '400' as const, lineHeight: 22 },
  label: { fontSize: 14, fontWeight: '600' as const, lineHeight: 20 },
  caption: { fontSize: 12, fontWeight: '500' as const, lineHeight: 16 },
  bigNumber: {
    fontSize: 32,
    fontWeight: '700' as const,
    lineHeight: 38,
    fontVariant: ['tabular-nums'] as ('tabular-nums')[],
  },
  kpiValue: {
    fontSize: 24,
    fontWeight: '700' as const,
    lineHeight: 30,
    fontVariant: ['tabular-nums'] as ('tabular-nums')[],
  },
} as const;
