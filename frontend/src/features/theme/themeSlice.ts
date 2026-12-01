import { createSlice } from '@reduxjs/toolkit';
import type { PayloadAction } from '@reduxjs/toolkit';

export type ThemeMode = 'system' | 'light' | 'dark';

const getInitialThemeMode = (): ThemeMode => {
  if (typeof window === 'undefined') return 'system';
  const saved = localStorage.getItem('theme');
  if (saved === 'light' || saved === 'dark' || saved === 'system') {
    return saved;
  }
  return 'system';
};

export const resolveIsDark = (mode: ThemeMode): boolean => {
  if (mode === 'dark') return true;
  if (mode === 'light') return false;
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
};

interface ThemeState {
  mode: ThemeMode;
  isDark: boolean;
}

const initialMode = getInitialThemeMode();

const initialState: ThemeState = {
  mode: initialMode,
  isDark: resolveIsDark(initialMode),
};

const themeSlice = createSlice({
  name: 'theme',
  initialState,
  reducers: {
    setTheme: (state, action: PayloadAction<boolean>) => {
      state.mode = action.payload ? 'dark' : 'light';
      state.isDark = action.payload;
    },
    setThemeMode: (state, action: PayloadAction<ThemeMode>) => {
      state.mode = action.payload;
      state.isDark = resolveIsDark(action.payload);
    },
    toggleTheme: (state) => {
      const nextDark = !state.isDark;
      state.mode = nextDark ? 'dark' : 'light';
      state.isDark = nextDark;
    },
    syncSystemTheme: (state) => {
      if (state.mode === 'system') {
        state.isDark = resolveIsDark('system');
      }
    },
  },
});

export const { setTheme, setThemeMode, toggleTheme, syncSystemTheme } = themeSlice.actions;
export default themeSlice.reducer;
