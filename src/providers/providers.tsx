'use client';

import React, { useEffect } from 'react';

import { CookiesProvider, getBrowserCookies } from '@/lib/cookies';
import { InitialAuthProvider } from '@/hooks/useAuthViewer';

import { persistor, StoreProvider } from '@/store/auth.store';

import { I18nProviders } from '@/providers/i18n-provider';
import { ThemeProvider } from '@/providers/theme-provider';
import type { IInitialAuthState } from '@/server/loaders';

export function AppProviders({
  children,
  initialLang,
  initialAuth,
}: {
  children: React.ReactNode;
  initialLang?: string;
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
            <I18nProviders initialLang={initialLang}>{children}</I18nProviders>
          </ThemeProvider>
        </InitialAuthProvider>
      </CookiesProvider>
    </StoreProvider>
  );
}
