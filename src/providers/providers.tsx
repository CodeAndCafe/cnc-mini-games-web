'use client';

import React, {
  lazy,
  startTransition,
  Suspense,
  useEffect,
  useState,
} from 'react';

import { CookiesProvider, getBrowserCookies } from '@/lib/cookies';
import { isWinterSnowSeason } from '@/lib/winter-season';
import { InitialAuthProvider } from '@/hooks/useAuthViewer';

import { persistor, StoreProvider } from '@/store/auth.store';

import { I18nProviders } from '@/providers/i18n-provider';
import { ThemeProvider, useTheme } from '@/providers/theme-provider';
import type { IInitialAuthState } from '@/server/loaders';

const LazyWinterSnowfall = lazy(() => import('@/components/WinterSnowfall'));

function WinterSnowfallGate() {
  const { isWinterSeason, snowfallEnabled } = useTheme();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!isWinterSeason || !snowfallEnabled) return;
    let cancelled = false;
    const activate = () => {
      if (!cancelled) {
        startTransition(() => {
          setReady(true);
        });
      }
    };

    if (typeof window === 'undefined') return;

    const win = window as Window & {
      requestIdleCallback?: (
        cb: IdleRequestCallback,
        opts?: IdleRequestOptions,
      ) => number;
      cancelIdleCallback?: (id: number) => void;
    };

    if (typeof win.requestIdleCallback === 'function') {
      const idleId = win.requestIdleCallback(activate, { timeout: 1200 });
      return () => {
        cancelled = true;
        win.cancelIdleCallback?.(idleId);
      };
    }

    const timer = win.setTimeout(activate, 250);
    return () => {
      cancelled = true;
      win.clearTimeout(timer);
    };
  }, [isWinterSeason, snowfallEnabled]);

  if (!ready || !isWinterSeason || !snowfallEnabled) {
    return null;
  }

  return (
    <Suspense fallback={null}>
      <LazyWinterSnowfall />
    </Suspense>
  );
}

export function AppProviders({
  children,
  initialAuth,
}: {
  children: React.ReactNode;
  initialAuth?: IInitialAuthState;
}) {
  useEffect(() => {
    persistor.persist();
  }, []);

  return (
    <StoreProvider>
      <CookiesProvider cookies={getBrowserCookies()}>
        <InitialAuthProvider value={initialAuth}>
          <ThemeProvider defaultTheme="system" enableSystem>
            {isWinterSnowSeason() ? <WinterSnowfallGate /> : null}
            <I18nProviders>{children}</I18nProviders>
          </ThemeProvider>
        </InitialAuthProvider>
      </CookiesProvider>
    </StoreProvider>
  );
}
