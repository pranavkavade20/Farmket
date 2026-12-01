/* eslint-disable react-refresh/only-export-components */
import React, { useEffect, useCallback, useMemo } from 'react';
import { useAppSelector, useAppDispatch } from '@/app/hooks';
import {
  toggleTheme,
  setThemeMode as setThemeModeAction,
  syncSystemTheme,
  type ThemeMode,
} from '@/features/theme/themeSlice';

interface ThemeContextType {
  isDark: boolean;
  mode: ThemeMode;
  toggle: () => void;
  setMode: (mode: ThemeMode) => void;
}

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const dispatch = useAppDispatch();
  const mode = useAppSelector((state) => state.theme.mode);
  const isDark = useAppSelector((state) => state.theme.isDark);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.style = root.dataset.style || 'google';
    root.dataset.theme = mode;
    root.classList.toggle('dark', isDark);
    try {
      localStorage.setItem('theme', mode);
    } catch {
      // Ignore storage access errors
    }
  }, [mode, isDark]);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = () => {
      dispatch(syncSystemTheme());
    };
    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, [dispatch]);

  return <>{children}</>;
};

export const useTheme = (): ThemeContextType => {
  const mode = useAppSelector((state) => state.theme.mode);
  const isDark = useAppSelector((state) => state.theme.isDark);
  const dispatch = useAppDispatch();

  const toggle = useCallback(() => dispatch(toggleTheme()), [dispatch]);
  const setMode = useCallback((next: ThemeMode) => dispatch(setThemeModeAction(next)), [dispatch]);

  return useMemo(() => ({ isDark, mode, toggle, setMode }), [isDark, mode, toggle, setMode]);
};
