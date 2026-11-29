import React, { createContext, ReactNode, useContext, useMemo } from 'react';

export type AppThemeName = 'cyber' | 'midnight' | 'oled' | 'light' | 'emerald';

export type AppTheme = {
  name: AppThemeName;
  dark: boolean;
  bg: string;
  surface: string;
  surfaceAlt: string;
  card: string;
  input: string;
  text: string;
  muted: string;
  subtle: string;
  border: string;
  borderSoft: string;
  primary: string;
  primarySoft: string;
  primaryText: string;
  accent: string;
  accentSoft: string;
  danger: string;
  dangerSoft: string;
  success: string;
  successSoft: string;
  warning: string;
  warningSoft: string;
  infoSoft: string;
  highlightMuscle: string;
  /** Deep brand colour for the summary card at the top of a screen, and its border. */
  hero: string;
  heroBorder: string;
};

/*
 * Wellth design system: shared neutrals, one brand colour per app (Hisab: indigo-violet,
 * TitanFit: teal) and calm status colours. Light uses soft grey-white surfaces; dark uses
 * graphite (not blue-black) so colours read cleanly. Theme names are kept for saved settings.
 */
const LIGHT_NEUTRALS = {
  dark: false,
  bg: '#F5F6FA',
  surface: '#FFFFFF',
  surfaceAlt: '#F0F2F7',
  card: '#FFFFFF',
  input: '#F4F5F9',
  text: '#101828',
  muted: '#475467',
  subtle: '#8A94A6',
  border: '#E3E7EE',
  borderSoft: '#EDF0F5',
  danger: '#E5484D',
  dangerSoft: '#FDECEC',
  success: '#12A150',
  successSoft: '#E5F6EC',
  warning: '#D97706',
  warningSoft: '#FEF3E2',
  infoSoft: '#EAF1FE',
};

const DARK_NEUTRALS = {
  dark: true,
  bg: '#0B0D12',
  surface: '#14171E',
  surfaceAlt: '#1B1F28',
  card: '#161A22',
  input: '#10131A',
  text: '#F3F5F9',
  muted: '#A3ABBA',
  subtle: '#6E7687',
  border: 'rgba(255, 255, 255, 0.10)',
  borderSoft: 'rgba(255, 255, 255, 0.06)',
  danger: '#FF6B70',
  dangerSoft: 'rgba(255, 107, 112, 0.15)',
  success: '#3DD68C',
  successSoft: 'rgba(61, 214, 140, 0.14)',
  warning: '#F5B544',
  warningSoft: 'rgba(245, 181, 68, 0.15)',
  infoSoft: 'rgba(96, 165, 250, 0.12)',
};

const themes: Record<AppThemeName, AppTheme> = {
  // Default dark: graphite with the Wellth indigo-violet.
  midnight: {
    ...DARK_NEUTRALS,
    name: 'midnight',
    primary: '#8B80FF',
    hero: '#231E6B',
    heroBorder: '#3A3299',
    primarySoft: 'rgba(139, 128, 255, 0.16)',
    primaryText: '#FFFFFF',
    accent: '#38BDF8',
    accentSoft: 'rgba(56, 189, 248, 0.14)',
    highlightMuscle: '#FF6B70',
  },
  light: {
    ...LIGHT_NEUTRALS,
    name: 'light',
    primary: '#5B4FE9',
    hero: '#2A2480',
    heroBorder: '#4A40C9',
    primarySoft: '#EEECFD',
    primaryText: '#FFFFFF',
    accent: '#0284C7',
    accentSoft: '#E4F3FC',
    highlightMuscle: '#E5484D',
  },
  // True black for OLED screens, same brand colour.
  oled: {
    ...DARK_NEUTRALS,
    name: 'oled',
    hero: '#1B1752',
    heroBorder: '#332C8F',
    bg: '#000000',
    surface: '#0C0D10',
    surfaceAlt: '#16181D',
    card: '#101115',
    input: '#08090B',
    primary: '#8B80FF',
    primarySoft: 'rgba(139, 128, 255, 0.18)',
    primaryText: '#FFFFFF',
    accent: '#38BDF8',
    accentSoft: 'rgba(56, 189, 248, 0.14)',
    highlightMuscle: '#FF6B70',
  },
  // Graphite with a coral-red brand colour.
  cyber: {
    ...DARK_NEUTRALS,
    name: 'cyber',
    hero: '#4A1820',
    heroBorder: '#7A2A35',
    primary: '#FF6B6B',
    primarySoft: 'rgba(255, 107, 107, 0.16)',
    primaryText: '#FFFFFF',
    accent: '#22D3EE',
    accentSoft: 'rgba(34, 211, 238, 0.14)',
    highlightMuscle: '#FF6B6B',
  },
  // Deep green-graphite with an emerald brand colour.
  emerald: {
    ...DARK_NEUTRALS,
    name: 'emerald',
    hero: '#0C3A2D',
    heroBorder: '#17694F',
    bg: '#08110F',
    surface: '#101B18',
    surfaceAlt: '#16241F',
    card: '#121E1B',
    input: '#0B1513',
    // deep enough for the white text Hisab draws on its buttons
    primary: '#14A874',
    primarySoft: 'rgba(52, 211, 153, 0.16)',
    primaryText: '#FFFFFF',
    accent: '#38BDF8',
    accentSoft: 'rgba(56, 189, 248, 0.14)',
    highlightMuscle: '#FF6B70',
  },
};

const AppThemeContext = createContext<AppTheme>(themes.cyber);

export function AppThemeProvider({
  themeName = 'cyber',
  children,
}: {
  themeName?: AppThemeName;
  children: ReactNode;
}) {
  const value = useMemo(() => themes[themeName] || themes.cyber, [themeName]);
  return <AppThemeContext.Provider value={value}>{children}</AppThemeContext.Provider>;
}

export function useAppTheme() {
  return useContext(AppThemeContext);
}

export function getAppTheme(themeName: AppThemeName = 'cyber') {
  return themes[themeName] || themes.cyber;
}

// TitanFit shares the neutrals and uses teal as its brand colour (health, energy), following the
// chosen theme's light/dark mode.
const fitnessThemes: Record<'dark' | 'light', AppTheme> = {
  dark: {
    ...DARK_NEUTRALS,
    name: 'midnight',
    primary: '#2DD4BF',
    hero: '#0B3A36',
    heroBorder: '#14706A',
    primarySoft: 'rgba(45, 212, 191, 0.15)',
    primaryText: '#04201C',
    accent: '#8B80FF',
    accentSoft: 'rgba(139, 128, 255, 0.15)',
    highlightMuscle: '#FF6B70',
  },
  light: {
    ...LIGHT_NEUTRALS,
    name: 'light',
    primary: '#0D9488',
    hero: '#0B4A45',
    heroBorder: '#138078',
    primarySoft: '#E0F5F2',
    primaryText: '#FFFFFF',
    accent: '#5B4FE9',
    accentSoft: '#EEECFD',
    highlightMuscle: '#E5484D',
  },
};

/** Wraps TitanFit screens in the fitness palette, matching the current theme's light/dark mode. */
export function FitnessThemeProvider({ children }: { children: ReactNode }) {
  const { dark } = useAppTheme();
  return <AppThemeContext.Provider value={fitnessThemes[dark ? 'dark' : 'light']}>{children}</AppThemeContext.Provider>;
}
