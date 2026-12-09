import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useColorScheme } from 'react-native';

import type { ThemePreference } from '@/domain/types';
import { DARK_COLORS, LIGHT_COLORS, type AppColors } from '@/theme/colors';

const THEME_STORAGE_KEY = '@jetgrad/theme_preference_v1';

interface ThemeContextValue {
  preference: ThemePreference;
  resolvedScheme: 'light' | 'dark';
  isDark: boolean;
  colors: AppColors;
  isLoaded: boolean;
  setPreference: (pref: ThemePreference) => Promise<void>;
  toggleQuickTheme: () => Promise<void>;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useColorScheme();
  const [preference, setPreferenceState] = useState<ThemePreference>('system');
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(THEME_STORAGE_KEY)
      .then((saved) => {
        if (!active) return;
        if (saved === 'light' || saved === 'dark' || saved === 'system') {
          setPreferenceState(saved);
        }
      })
      .catch(() => {
        // Fallback silently to system theme
      })
      .finally(() => {
        if (active) setIsLoaded(true);
      });

    return () => {
      active = false;
    };
  }, []);

  const setPreference = useCallback(async (next: ThemePreference) => {
    setPreferenceState(next);
    try {
      await AsyncStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Non-fatal persistence failure
    }
  }, []);

  const resolvedScheme: 'light' | 'dark' = useMemo(() => {
    if (preference === 'light' || preference === 'dark') {
      return preference;
    }
    return systemScheme === 'dark' ? 'dark' : 'light';
  }, [preference, systemScheme]);

  const toggleQuickTheme = useCallback(async () => {
    const next: ThemePreference = resolvedScheme === 'dark' ? 'light' : 'dark';
    await setPreference(next);
  }, [resolvedScheme, setPreference]);

  const isDark = resolvedScheme === 'dark';
  const colors = isDark ? DARK_COLORS : LIGHT_COLORS;

  const value = useMemo<ThemeContextValue>(
    () => ({
      preference,
      resolvedScheme,
      isDark,
      colors,
      isLoaded,
      setPreference,
      toggleQuickTheme,
    }),
    [preference, resolvedScheme, isDark, colors, isLoaded, setPreference, toggleQuickTheme]
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useAppTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useAppTheme must be used within a ThemeProvider');
  }
  return ctx;
}
