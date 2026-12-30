'use client';

import React, {
  createContext,
  startTransition,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

import { isWinterSnowSeason } from '@/lib/winter-season';

export type Theme = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

export const SNOWFALL_STORAGE_KEY = 'snowfallEnabled';

export interface ThemeProviderProps {
  children: React.ReactNode;
  defaultTheme?: Theme;
  defaultSnowfallEnabled?: boolean;
  enableSystem?: boolean;
  storageKey?: string;
  snowfallStorageKey?: string;
}

export interface UseThemeResult {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  resolvedTheme: ResolvedTheme | undefined;
  systemTheme: ResolvedTheme;
  themes: Theme[];
  isWinterSeason: boolean;
  snowfallEnabled: boolean;
  setSnowfallEnabled: (enabled: boolean) => void;
}

const DEFAULT_STORAGE_KEY = 'theme';
const DARK_MEDIA_QUERY = '(prefers-color-scheme: dark)';
const THEME_VALUES: ReadonlySet<string> = new Set(['light', 'dark', 'system']);

const ThemeContext = createContext<UseThemeResult | undefined>(undefined);

function isValidTheme(value: unknown): value is Theme {
  return typeof value === 'string' && THEME_VALUES.has(value);
}

function getSystemTheme(): ResolvedTheme {
  if (typeof window === 'undefined' || !window.matchMedia) return 'light';
  return window.matchMedia(DARK_MEDIA_QUERY).matches ? 'dark' : 'light';
}

function readStoredTheme(storageKey: string, fallback: Theme): Theme {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(storageKey);
    return isValidTheme(raw) ? raw : fallback;
  } catch {
    return fallback;
  }
}

function parseStoredBoolean(
  raw: string | null | undefined,
  fallback: boolean,
): boolean {
  if (raw === 'true') return true;
  if (raw === 'false') return false;
  return fallback;
}

function readStoredSnowfall(storageKey: string, fallback: boolean): boolean {
  if (typeof window === 'undefined') return fallback;
  try {
    return parseStoredBoolean(window.localStorage.getItem(storageKey), fallback);
  } catch {
    return fallback;
  }
}

function syncWinterSnowAttr(active: boolean): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (active) {
    if (root.getAttribute('data-winter-snow') !== '1') {
      root.setAttribute('data-winter-snow', '1');
    }
  } else if (root.hasAttribute('data-winter-snow')) {
    root.removeAttribute('data-winter-snow');
  }
}

function applyDocumentTheme(resolved: ResolvedTheme): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.classList.toggle('dark', resolved === 'dark');
  root.style.colorScheme = resolved;
  root.style.backgroundColor = '';
  root.style.color = '';
  root.removeAttribute('data-cnc-booting');
}

export function ThemeProvider({
  children,
  defaultTheme = 'system',
  defaultSnowfallEnabled = false,
  enableSystem = true,
  storageKey = DEFAULT_STORAGE_KEY,
  snowfallStorageKey = SNOWFALL_STORAGE_KEY,
}: ThemeProviderProps) {
  const [theme, setThemeState] = useState<Theme>(defaultTheme);
  const [snowfallEnabled, setSnowfallEnabledState] = useState<boolean>(
    defaultSnowfallEnabled,
  );
  const [isWinterSeason, setIsWinterSeason] = useState<boolean>(() =>
    isWinterSnowSeason(),
  );
  const [systemTheme, setSystemTheme] = useState<ResolvedTheme>('light');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const seasonActive = isWinterSnowSeason();
    startTransition(() => {
      setMounted(true);
      setThemeState(readStoredTheme(storageKey, defaultTheme));
      setIsWinterSeason(seasonActive);
      setSnowfallEnabledState(
        seasonActive
          ? readStoredSnowfall(snowfallStorageKey, defaultSnowfallEnabled)
          : false,
      );
      setSystemTheme(getSystemTheme());
    });

    if (!window.matchMedia) return;
    const mediaQuery = window.matchMedia(DARK_MEDIA_QUERY);
    const handleMediaChange = (event: MediaQueryListEvent) => {
      startTransition(() => {
        setSystemTheme(event.matches ? 'dark' : 'light');
      });
    };
    mediaQuery.addEventListener('change', handleMediaChange);

    const handleStorage = (event: StorageEvent) => {
      if (event.key === storageKey) {
        startTransition(() => {
          setThemeState(
            isValidTheme(event.newValue) ? event.newValue : defaultTheme,
          );
        });
      } else if (event.key === snowfallStorageKey) {
        startTransition(() => {
          setSnowfallEnabledState(
            seasonActive
              ? parseStoredBoolean(event.newValue, defaultSnowfallEnabled)
              : false,
          );
        });
      }
    };
    window.addEventListener('storage', handleStorage);

    return () => {
      mediaQuery.removeEventListener('change', handleMediaChange);
      window.removeEventListener('storage', handleStorage);
    };
  }, [defaultSnowfallEnabled, defaultTheme, snowfallStorageKey, storageKey]);

  const resolvedTheme: ResolvedTheme | undefined = useMemo(() => {
    if (!mounted) return undefined;
    if (theme === 'system') {
      return enableSystem ? systemTheme : 'light';
    }
    return theme;
  }, [enableSystem, mounted, systemTheme, theme]);

  useEffect(() => {
    if (!mounted || !resolvedTheme) return;
    applyDocumentTheme(resolvedTheme);
  }, [mounted, resolvedTheme]);

  useEffect(() => {
    if (!mounted) return;
    syncWinterSnowAttr(isWinterSeason && snowfallEnabled);
  }, [isWinterSeason, mounted, snowfallEnabled]);

  const setTheme = useCallback(
    (nextTheme: Theme) => {
      setThemeState(nextTheme);
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(storageKey, nextTheme);
        } catch {
          // Ignore restricted storage write errors
        }
      }
      const nextResolved: ResolvedTheme =
        nextTheme === 'system'
          ? enableSystem
            ? getSystemTheme()
            : 'light'
          : nextTheme;
      applyDocumentTheme(nextResolved);
    },
    [enableSystem, storageKey],
  );

  const setSnowfallEnabled = useCallback(
    (enabled: boolean) => {
      setSnowfallEnabledState(enabled);
      syncWinterSnowAttr(isWinterSeason && enabled);
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(
            snowfallStorageKey,
            enabled ? 'true' : 'false',
          );
        } catch {
          // Ignore restricted storage write errors
        }
      }
    },
    [isWinterSeason, snowfallStorageKey],
  );

  const value = useMemo<UseThemeResult>(
    () => ({
      theme,
      setTheme,
      resolvedTheme,
      systemTheme,
      themes: enableSystem ? ['light', 'dark', 'system'] : ['light', 'dark'],
      isWinterSeason,
      snowfallEnabled,
      setSnowfallEnabled,
    }),
    [
      enableSystem,
      isWinterSeason,
      resolvedTheme,
      setSnowfallEnabled,
      setTheme,
      snowfallEnabled,
      systemTheme,
      theme,
    ],
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme(): UseThemeResult {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    return {
      theme: 'system',
      setTheme: () => {},
      resolvedTheme: undefined,
      systemTheme: 'light',
      themes: ['light', 'dark', 'system'],
      isWinterSeason: false,
      snowfallEnabled: false,
      setSnowfallEnabled: () => {},
    };
  }
  return ctx;
}
