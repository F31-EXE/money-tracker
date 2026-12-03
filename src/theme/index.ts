import { useColorScheme } from 'react-native';
import { useStore } from '@/store';

/**
 * Palette based on the FinWise UI kit: mint header, rounded "sheet" body,
 * duotone green/blue accents. Our twist: a lime "spark" for key numbers.
 */
export type Palette = {
  /** Header area behind the sheet */
  header: string;
  headerText: string;
  headerMuted: string;
  /** Rounded content sheet */
  bg: string;
  /** Inputs, segmented controls, nav bar */
  surface: string;
  surfaceAlt: string;
  card: string;
  border: string;
  text: string;
  textMuted: string;
  textFaint: string;
  accent: string;
  accentText: string;
  income: string;
  expense: string;
  blue: string;
  blueLight: string;
  blueDeep: string;
  spark: string;
  track: string;
  trackFill: string;
  overlay: string;
};

const light: Palette = {
  header: '#00D09E',
  headerText: '#093030',
  headerMuted: 'rgba(9,48,48,0.72)',
  bg: '#F1FFF3',
  surface: '#DFF7E2',
  surfaceAlt: '#CDEFD3',
  card: '#FFFFFF',
  border: 'rgba(0,208,158,0.35)',
  text: '#093030',
  textMuted: 'rgba(9,48,48,0.62)',
  textFaint: 'rgba(9,48,48,0.38)',
  accent: '#00D09E',
  accentText: '#093030',
  income: '#00A67E',
  expense: '#0068FF',
  blue: '#3299FF',
  blueLight: '#6DB6FE',
  blueDeep: '#0068FF',
  spark: '#D4FF4F',
  track: '#F1FFF3',
  trackFill: '#052224',
  overlay: 'rgba(5,34,36,0.45)',
};

const dark: Palette = {
  header: '#052224',
  headerText: '#F1FFF3',
  headerMuted: 'rgba(241,255,243,0.7)',
  bg: '#093030',
  surface: '#0E3E3E',
  surfaceAlt: '#135050',
  card: '#0E3E3E',
  border: 'rgba(0,208,158,0.3)',
  text: '#F1FFF3',
  textMuted: 'rgba(241,255,243,0.64)',
  textFaint: 'rgba(241,255,243,0.36)',
  accent: '#00D09E',
  accentText: '#052224',
  income: '#00D09E',
  expense: '#3299FF',
  blue: '#3299FF',
  blueLight: '#6DB6FE',
  blueDeep: '#0068FF',
  spark: '#D4FF4F',
  track: '#F1FFF3',
  trackFill: '#031314',
  overlay: 'rgba(0,0,0,0.6)',
};

// Montserrat / Jost: Cyrillic-capable stand-ins for the kit's Poppins / League Spartan.
export const font = {
  light: 'Montserrat_300Light',
  regular: 'Montserrat_400Regular',
  medium: 'Montserrat_500Medium',
  semibold: 'Montserrat_600SemiBold',
  bold: 'Montserrat_700Bold',
  sub: 'Jost_400Regular',
  subMedium: 'Jost_500Medium',
  subSemibold: 'Jost_600SemiBold',
};

export const radius = { sm: 14, md: 22, lg: 31, xl: 60 };

export function useTheme() {
  const system = useColorScheme();
  const pref = useStore((s) => s.settings.theme);
  const mode = pref === 'system' ? (system === 'dark' ? 'dark' : 'light') : pref;
  return { c: mode === 'light' ? light : dark, mode } as const;
}
