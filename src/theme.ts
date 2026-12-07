/**
 * Editorial Swiss Minimalist Design System for ByahePulse PH (v3.0).
 * Pure #FFFFFF canvas, soft ambient top gradient washes (#E4EBFF -> #FFFFFF / #DEF9EC -> #FFFFFF),
 * two-tone black (#111214) + cool gray (#9CA3AF) 34px Plus Jakarta Sans typography,
 * radical subtraction of UI clutter, and hairline list hierarchy.
 */
export interface AppTheme {
  isDark: boolean;
  bg: string;
  headerBg: string;
  surface: string;
  surfaceElevated: string;
  surfaceMuted: string;
  border: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  accent: string;
  accentContrast: string;
  accentSoft: string;
  accentText: string;
  pillBg: string;
  pillText: string;
  tabBarBg: string;
  tabActive: string;
  tabInactive: string;
  dangerBg: string;
  dangerText: string;
  successBg: string;
  successText: string;
  warningBg: string;
  warningText: string;
  washBlue: readonly [string, string, string];
  washMint: readonly [string, string, string];
  pastelLavender: string;
  pastelSky: string;
  pastelMint: string;
  pastelPeach: string;
  coralPill: string;
}

export const LIGHT_THEME: AppTheme = {
  isDark: false,
  bg: '#FFFFFF',
  headerBg: '#E6ECFF',
  surface: '#FFFFFF',
  surfaceElevated: '#F6F7FA',
  surfaceMuted: '#F9FAFC',
  border: '#EFEFF4',
  text: '#111214',
  textSecondary: '#4E5360',
  textMuted: '#989EA9',
  accent: '#111214',
  accentContrast: '#FFFFFF',
  accentSoft: '#ECEFFE',
  accentText: '#4F6EF7',
  pillBg: '#F4F5F8',
  pillText: '#4E5360',
  tabBarBg: '#FFFFFF',
  tabActive: '#111214',
  tabInactive: '#A0A5B1',
  dangerBg: '#FFF1F2',
  dangerText: '#E11D48',
  successBg: '#ECFDF5',
  successText: '#059669',
  warningBg: '#FFFBEB',
  warningText: '#D97706',
  washBlue: ['#DDE5FF', '#F2F5FF', '#FFFFFF'] as const,
  washMint: ['#D9F9E8', '#F0FDF6', '#FFFFFF'] as const,
  pastelLavender: '#ECEFFE',
  pastelSky: '#E6F4FF',
  pastelMint: '#E5F9EE',
  pastelPeach: '#FFF0EA',
  coralPill: '#F43F5E',
};

export const DARK_THEME: AppTheme = {
  isDark: true,
  bg: '#0E0F12',
  headerBg: '#161A26',
  surface: '#16181D',
  surfaceElevated: '#1F222A',
  surfaceMuted: '#191C22',
  border: '#252932',
  text: '#F7F8FA',
  textSecondary: '#B8BECB',
  textMuted: '#737988',
  accent: '#FFFFFF',
  accentContrast: '#111214',
  accentSoft: 'rgba(138, 164, 255, 0.18)',
  accentText: '#8AA4FF',
  pillBg: '#1F222A',
  pillText: '#C9CED9',
  tabBarBg: '#16181D',
  tabActive: '#FFFFFF',
  tabInactive: '#6B7180',
  dangerBg: '#3B1820',
  dangerText: '#FDA4AF',
  successBg: '#123124',
  successText: '#6EE7B7',
  warningBg: '#362912',
  warningText: '#FCD34D',
  washBlue: ['#1A2138', '#12151E', '#0E0F12'] as const,
  washMint: ['#122B20', '#101B16', '#0E0F12'] as const,
  pastelLavender: '#1F243B',
  pastelSky: '#162636',
  pastelMint: '#132A20',
  pastelPeach: '#331F1E',
  coralPill: '#F43F5E',
};

export const FONTS = {
  serifSemiBold: 'PlusJakartaSans_600SemiBold',
  serifBold: 'PlusJakartaSans_700Bold',
  sansRegular: 'PlusJakartaSans_400Regular',
  sansMedium: 'PlusJakartaSans_500Medium',
  sansSemiBold: 'PlusJakartaSans_600SemiBold',
  sansBold: 'PlusJakartaSans_700Bold',
} as const;

export function getTheme(darkMode: boolean): AppTheme {
  return darkMode ? DARK_THEME : LIGHT_THEME;
}
