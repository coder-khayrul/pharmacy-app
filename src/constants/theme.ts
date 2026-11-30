/**
 * Below are the colors that are used in the app. The colors are defined in the light and dark mode.
 * There are many other ways to style your app. For example, [Nativewind](https://www.nativewind.dev/), [Tamagui](https://tamagui.dev/), [unistyles](https://reactnativeunistyles.vercel.app), etc.
 */

import '@/global.css';

import { Platform } from 'react-native';

export const Colors = {
  light: {
    text: '#000000',
    background: '#ffffff',
    backgroundElement: '#F0F0F3',
    backgroundSelected: '#E0E1E6',
    textSecondary: '#60646C',
  },
  dark: {
    text: '#ffffff',
    background: '#000000',
    backgroundElement: '#212225',
    backgroundSelected: '#2E3135',
    textSecondary: '#B0B4BA',
  },
} as const;

export const AppPalette = {
  background: '#f3fbf7',
  white: '#ffffff',
  text: '#123129',
  muted: '#668179',
  border: '#e0eee8',
  borderSoft: '#e3eee8',
  emerald: '#0e9d77',
  emeraldDark: '#087457',
  emeraldSoft: '#eafaf3',
  customerPrimary: '#0E9D77',
  customerSoft: '#E8F7F1',
  staffPrimary: '#1976D2',
  staffSoft: '#EAF3FF',
  adminPrimary: '#7041B8',
  adminSoft: '#F2ECFA',
  greenPastel: '#d6f7e8',
  mint: '#eafaf3',
  pale: '#e0f6ed',
  red: '#a42d25',
  orange: '#f2a65a',
  orangeSoft: '#fff1df',
  blue: '#648bd8',
  blueSoft: '#e9efff',
  success: '#247b55',
  purple: '#8c79c9',
  shadow: 'rgba(14, 157, 119, 0.16)',
  pending: '#fff5e3',
  disclaimerText: '#826838',
  disclaimerBackground: '#fff7e8',
} as const;

export type ThemeColor = keyof typeof Colors.light & keyof typeof Colors.dark;

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: 'var(--font-display)',
    serif: 'var(--font-serif)',
    rounded: 'var(--font-rounded)',
    mono: 'var(--font-mono)',
  },
});

export const Spacing = {
  half: 2,
  one: 4,
  two: 8,
  three: 16,
  four: 24,
  five: 32,
  six: 64,
} as const;

export const BottomTabInset = Platform.select({ ios: 50, android: 80 }) ?? 0;
export const MaxContentWidth = 800;
