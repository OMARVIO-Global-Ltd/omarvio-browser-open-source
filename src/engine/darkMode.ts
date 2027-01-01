/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';

export type ThemeMode = 'light' | 'dark' | 'oled';

const THEME_STORAGE_KEY = 'omarvio_theme_mode';

export const OLED_DARK_MODE_CSS = `
  /* Omarvio Force OLED True Black Engine for Embedded Pages */
  html, body {
    background-color: #000000 !important;
    color: #e5e7eb !important;
    color-scheme: dark !important;
  }
  article, main, section, nav, header, footer, aside {
    border-color: #262626 !important;
  }
  img, video, picture, canvas, svg, [style*="background-image"] {
    filter: none !important;
  }
`;

let currentThemeMode: ThemeMode = (() => {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') return 'dark';
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark' || saved === 'oled') {
      return saved;
    }
    const legacyOled = localStorage.getItem('omarvio_oled_dark');
    if (legacyOled === 'true') return 'oled';
  } catch {}
  return 'dark';
})();

const themeListeners = new Set<(mode: ThemeMode) => void>();

export const syncThemeModeWithNativeShells = (mode: ThemeMode): void => {
  if (typeof window === 'undefined') return;
  try {
    window.OmarvioAndroid?.setThemeMode?.(mode);
  } catch {}
  try {
    void window.OmarvioDesktop?.setThemeMode?.(mode);
  } catch {}
};

export const applyThemeToDocument = (mode: ThemeMode): void => {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  const isDark = mode === 'dark' || mode === 'oled';
  root.classList.toggle('dark', isDark);
  root.classList.toggle('omarvio-oled', mode === 'oled');
  root.dataset.theme = mode;
  root.style.colorScheme = isDark ? 'dark' : 'light';
  try {
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute(
        'content',
        mode === 'light' ? '#f8fafc' : mode === 'oled' ? '#000000' : '#060913'
      );
    }
  } catch {}
};

// Apply immediately on module load
applyThemeToDocument(currentThemeMode);

let themeTransitionTimer: ReturnType<typeof setTimeout> | null = null;

export const getThemeMode = (): ThemeMode => currentThemeMode;

export const setThemeMode = (mode: ThemeMode): ThemeMode => {
  const previousMode = currentThemeMode;
  currentThemeMode = mode;
  if (typeof document !== 'undefined' && previousMode !== mode) {
    const root = document.documentElement;
    const reducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!root.classList.contains('omarvio-energy-saver') && !reducedMotion) {
      root.classList.add('omarvio-theme-transitioning');
      if (themeTransitionTimer !== null) {
        clearTimeout(themeTransitionTimer);
      }
      themeTransitionTimer = setTimeout(() => {
        root.classList.remove('omarvio-theme-transitioning');
        themeTransitionTimer = null;
      }, 320);
    }
  }
  if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, mode);
      localStorage.setItem('omarvio_oled_dark', String(mode === 'oled'));
    } catch {}
  }
  applyThemeToDocument(mode);
  syncThemeModeWithNativeShells(mode);
  themeListeners.forEach((cb) => {
    try {
      cb(mode);
    } catch {}
  });
  return mode;
};

export const subscribeThemeMode = (cb: (mode: ThemeMode) => void): (() => void) => {
  themeListeners.add(cb);
  return () => {
    themeListeners.delete(cb);
  };
};

export const useThemeMode = (): ThemeMode => {
  const [mode, setMode] = useState<ThemeMode>(getThemeMode);
  useEffect(() => subscribeThemeMode(setMode), []);
  return mode;
};

export const toggleOledDarkMode = (enable?: boolean): boolean => {
  const nextBool = typeof enable === 'boolean' ? enable : currentThemeMode !== 'oled';
  setThemeMode(nextBool ? 'oled' : 'dark');
  return nextBool;
};

export const getOledDarkStatus = (): boolean => currentThemeMode === 'oled';
