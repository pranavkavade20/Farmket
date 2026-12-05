import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { AccessibilityInfo, useColorScheme } from 'react-native';
import * as SystemUI from 'expo-system-ui';
import {
  darkPalette,
  darkShadows,
  FarmketPalette,
  lightPalette,
  lightShadows,
  radius,
  spacing,
  ThemeShadows,
  typography,
} from '../theme';
import { storage, StoredThemeMode } from '../utils/storage';

export type ThemeMode = StoredThemeMode;

interface ThemeContextType {
  mode: ThemeMode;
  isDark: boolean;
  isReduceMotionEnabled: boolean;
  colors: FarmketPalette;
  shadows: ThemeShadows;
  spacing: typeof spacing;
  radius: typeof radius;
  typography: typeof typography;
  setMode: (mode: ThemeMode) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const [mode, setModeState] = useState<ThemeMode>('system');
  const [isReduceMotionEnabled, setIsReduceMotionEnabled] = useState(false);

  useEffect(() => {
    let active = true;
    storage.getThemeMode().then((saved) => {
      if (active && saved) {
        setModeState(saved);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (active) setIsReduceMotionEnabled(enabled);
      })
      .catch(() => {});

    const sub = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      (enabled) => {
        setIsReduceMotionEnabled(enabled);
      }
    );

    return () => {
      active = false;
      sub.remove();
    };
  }, []);

  const isDark =
    mode === 'dark' || (mode === 'system' && systemScheme === 'dark');

  const colors = useMemo(
    () => (isDark ? darkPalette : lightPalette),
    [isDark]
  );

  const shadows = useMemo(
    () => (isDark ? darkShadows : lightShadows),
    [isDark]
  );

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(colors.background.main).catch(() => {});
  }, [colors.background.main]);

  const setMode = useCallback((nextMode: ThemeMode) => {
    setModeState(nextMode);
    storage.setThemeMode(nextMode);
  }, []);

  const toggleTheme = useCallback(() => {
    const next: ThemeMode = isDark ? 'light' : 'dark';
    setModeState(next);
    storage.setThemeMode(next);
  }, [isDark]);

  const value = useMemo<ThemeContextType>(
    () => ({
      mode,
      isDark,
      isReduceMotionEnabled,
      colors,
      shadows,
      spacing,
      radius,
      typography,
      setMode,
      toggleTheme,
    }),
    [mode, isDark, isReduceMotionEnabled, colors, shadows, setMode, toggleTheme]
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextType {
  const context = useContext(ThemeContext);
  if (!context) {
    return {
      mode: 'light',
      isDark: false,
      isReduceMotionEnabled: false,
      colors: lightPalette,
      shadows: lightShadows,
      spacing,
      radius,
      typography,
      setMode: () => {},
      toggleTheme: () => {},
    };
  }
  return context;
}
