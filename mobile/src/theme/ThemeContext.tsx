import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, useColorScheme } from 'react-native';
import {
  loadThemePreference,
  saveThemePreference,
  type ThemePreference,
} from '../db/localDb';
import { DARK_PALETTE, LIGHT_PALETTE, type ThemePalette } from './tokens';

interface ThemeContextValue {
  themeMode: ThemePreference;
  resolvedMode: 'light' | 'dark';
  palette: ThemePalette;
  reduceMotion: boolean;
  setThemeMode: (mode: ThemePreference) => void;
  cycleThemeMode: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const [themeMode, setThemeModeState] = useState<ThemePreference>('system');
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    void loadThemePreference().then(setThemeModeState);
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => sub.remove();
  }, []);

  const setThemeMode = (mode: ThemePreference) => {
    setThemeModeState(mode);
    void saveThemePreference(mode);
  };

  const cycleThemeMode = () => {
    const next: ThemePreference =
      themeMode === 'system' ? 'light' : themeMode === 'light' ? 'dark' : 'system';
    setThemeMode(next);
  };

  const resolvedMode: 'light' | 'dark' =
    themeMode === 'system' ? (systemScheme === 'dark' ? 'dark' : 'light') : themeMode;

  const value = useMemo<ThemeContextValue>(
    () => ({
      themeMode,
      resolvedMode,
      palette: resolvedMode === 'dark' ? DARK_PALETTE : LIGHT_PALETTE,
      reduceMotion,
      setThemeMode,
      cycleThemeMode,
    }),
    [themeMode, resolvedMode, reduceMotion],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
}
