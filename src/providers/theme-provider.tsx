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

export type Theme = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

export interface ThemeProviderProps {
  children: React.ReactNode;
  defaultTheme?: Theme;
  enableSystem?: boolean;
  storageKey?: string;
}

export interface UseThemeResult {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  resolvedTheme: ResolvedTheme | undefined;
  systemTheme: ResolvedTheme;
  themes: Theme[];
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
  enableSystem = true,
  storageKey = DEFAULT_STORAGE_KEY,
}: ThemeProviderProps) {
  const [theme, setThemeState] = useState<Theme>(defaultTheme);
  const [systemTheme, setSystemTheme] = useState<ResolvedTheme>('light');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    startTransition(() => {
      setMounted(true);
      setThemeState(readStoredTheme(storageKey, defaultTheme));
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
      }
    };
    window.addEventListener('storage', handleStorage);

    return () => {
      mediaQuery.removeEventListener('change', handleMediaChange);
      window.removeEventListener('storage', handleStorage);
    };
  }, [defaultTheme, storageKey]);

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

  const value = useMemo<UseThemeResult>(
    () => ({
      theme,
      setTheme,
      resolvedTheme,
      systemTheme,
      themes: enableSystem ? ['light', 'dark', 'system'] : ['light', 'dark'],
    }),
    [enableSystem, resolvedTheme, setTheme, systemTheme, theme],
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
    };
  }
  return ctx;
}
