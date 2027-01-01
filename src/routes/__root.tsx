import interLatinWoff2 from '@fontsource-variable/inter/files/inter-latin-wght-normal.woff2?url';
import interVietnameseWoff2 from '@fontsource-variable/inter/files/inter-vietnamese-wght-normal.woff2?url';
import {
  createRootRoute,
  type ErrorComponentProps,
  HeadContent,
  Link,
  Outlet,
  Scripts,
} from '@tanstack/react-router';
import React, { useEffect, useState } from 'react';

import { useTranslation } from '@/lib/i18n/engine';
import { DEFAULT_SITE_URL, SITE_METADATA, SITE_NAME } from '@/lib/seo/site';
import {
  buildThemeInitScript,
  CRITICAL_THEME_BG_CSS,
} from '@/lib/theme-boot';

import { ArcadeShellLayout } from '@/components/ArcadeShellLayout';
import { NewYearCelebrationOverlay } from '@/components/new-year/NewYearCelebrationOverlay';
import { ReleaseNoticeGate } from '@/components/site-notice/ReleaseNoticeGate';
import { Button } from '@/components/ui/button';

import { AppProviders } from '@/providers/providers';
import {
  getRootShellDataFn,
  type IRootShellLoaderData,
} from '@/server/loaders';
import appCssUrl from '@/styles/app.css?url';

function serializeBootstrapJson(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function parseHttpOrigin(raw?: string): string | null {
  if (!raw || typeof raw !== 'string') return null;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.origin;
    }
  } catch {
    // Ignore malformed URLs
  }
  return null;
}

const CLIENT_INITIAL_BOOTSTRAP_SCRIPT =
  typeof document !== 'undefined'
    ? (document.getElementById('cnc-bootstrap-script')?.textContent ?? '')
    : '';

const CLIENT_INITIAL_THEME_INIT_SCRIPT =
  typeof document !== 'undefined'
    ? (document.getElementById('cnc-theme-init')?.textContent ?? '')
    : '';

export const Route = createRootRoute({
  loader: () => getRootShellDataFn(),
  staleTime: Infinity,
  shouldReload: false,
  head: () => ({
    meta: [
      {
        name: 'theme-color',
        media: '(prefers-color-scheme: light)',
        content: '#f2f2f7',
      },
      {
        name: 'theme-color',
        media: '(prefers-color-scheme: dark)',
        content: '#07080c',
      },
      {
        name: 'format-detection',
        content: 'email=no, address=no, telephone=no',
      },
      { title: SITE_METADATA.title },
      { name: 'description', content: SITE_METADATA.description },
      { name: 'keywords', content: SITE_METADATA.keywords.join(', ') },
      { name: 'application-name', content: SITE_NAME },
      { property: 'og:site_name', content: SITE_NAME },
      { property: 'og:title', content: SITE_METADATA.title },
      { property: 'og:description', content: SITE_METADATA.description },
      { property: 'og:locale', content: SITE_METADATA.ogLocale },
      { property: 'og:type', content: 'website' },
      { name: 'twitter:card', content: 'summary_large_image' },
    ],
    links: [
      { rel: 'icon', type: 'image/svg+xml', href: '/brand/logo-mark.svg' },
      { rel: 'icon', href: '/favicon.ico', sizes: 'any' },
      { rel: 'icon', type: 'image/png', href: '/icon.png' },
      { rel: 'apple-touch-icon', href: '/apple-icon.png' },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  errorComponent: RootErrorComponent,
  notFoundComponent: RootNotFoundComponent,
});

function RootShell({ children }: { children: React.ReactNode }) {
  const loaderData = Route.useLoaderData() as IRootShellLoaderData | undefined;
  const siteUrl = loaderData?.siteUrl ?? DEFAULT_SITE_URL;
  const runtimeConfig = loaderData?.runtimeConfig ?? {};
  const apiPreconnectOrigin = parseHttpOrigin(
    loaderData?.runtimeConfig?.apiUrl,
  );
  const siteOrigin = parseHttpOrigin(siteUrl);

  const [themeInitScript] = useState<string>(() => {
    if (typeof document !== 'undefined') {
      const existing =
        CLIENT_INITIAL_THEME_INIT_SCRIPT ||
        document.getElementById('cnc-theme-init')?.textContent;
      if (existing) return existing;
    }
    return import.meta.env.SSR ? buildThemeInitScript() : '';
  });

  const [bootstrapScript] = useState<string>(() => {
    if (typeof document !== 'undefined') {
      const existing =
        CLIENT_INITIAL_BOOTSTRAP_SCRIPT ||
        document.getElementById('cnc-bootstrap-script')?.textContent;
      if (existing) return existing;
    }
    return `window.__CNC_RUNTIME_CONFIG__=window.__CNC_RUNTIME_CONFIG__||${serializeBootstrapJson(
      runtimeConfig,
    )};`;
  });

  return (
    <html lang="vi" suppressHydrationWarning>
      <head>
        <meta charSet="utf-8" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, viewport-fit=cover"
        />
        <meta name="color-scheme" content="light dark" />
        <style
          id="cnc-critical-bg"
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: CRITICAL_THEME_BG_CSS }}
        />
        {apiPreconnectOrigin && apiPreconnectOrigin !== siteOrigin ? (
          <link
            rel="preconnect"
            href={apiPreconnectOrigin}
            crossOrigin="anonymous"
          />
        ) : null}
        <link
          rel="preload"
          as="font"
          type="font/woff2"
          href={interLatinWoff2}
          crossOrigin="anonymous"
        />
        <link
          rel="preload"
          as="font"
          type="font/woff2"
          href={interVietnameseWoff2}
          crossOrigin="anonymous"
        />
        <script
          id="cnc-theme-init"
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: themeInitScript }}
        />
        <link rel="stylesheet" href={appCssUrl} />
        <HeadContent />
        <script
          id="cnc-bootstrap-script"
          suppressHydrationWarning
          dangerouslySetInnerHTML={{ __html: bootstrapScript }}
        />
      </head>
      <body className="font-sans antialiased">
        <AppProviders initialAuth={loaderData?.initialAuth}>
          <ArcadeShellLayout>{children}</ArcadeShellLayout>
          <ReleaseNoticeGate />
          <NewYearCelebrationOverlay />
        </AppProviders>
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  return <Outlet />;
}

function RootErrorComponent({ error, reset }: ErrorComponentProps) {
  const { t } = useTranslation();

  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center gap-5 px-6 py-24 text-center">
      <p className="text-sm font-semibold uppercase tracking-widest text-[var(--color-02)]">
        {t('errors.errorBadge', 'Lỗi hệ thống')}
      </p>
      <h1 className="text-3xl font-bold tracking-tight text-[var(--color-01)] md:text-4xl">
        {t('errors.genericTitle', 'Đã có lỗi xảy ra')}
      </h1>
      <p className="max-w-md text-base text-[var(--color-05)]">
        {t(
          'errors.genericDesc',
          'Vui lòng thử lại hoặc quay về Trung tâm Mini-Games.',
        )}
      </p>
      <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
        {reset ? (
          <Button type="button" onClick={() => reset()}>
            {t('errors.tryAgain', 'Thử lại')}
          </Button>
        ) : null}
        <Button asChild variant="outline">
          <Link to="/">{t('errors.returnHome', 'Về Trang Chủ')}</Link>
        </Button>
      </div>
    </main>
  );
}

function RootNotFoundComponent() {
  const { t } = useTranslation();

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center gap-5 px-6 py-24 text-center">
      <p className="text-sm font-semibold uppercase tracking-widest text-[var(--color-02)]">
        404
      </p>
      <h1 className="text-3xl font-bold tracking-tight text-[var(--color-01)] md:text-4xl">
        {t('errors.notFoundTitle', 'Không tìm thấy trang')}
      </h1>
      <p className="max-w-md text-base text-[var(--color-05)]">
        {t(
          'errors.notFoundDesc',
          'Đường dẫn bạn truy cập không tồn tại trong Mini-Games Arcade.',
        )}
      </p>
      <div className="pt-2">
        <Button asChild variant="outline">
          <Link to="/">{t('errors.returnHome', 'Về Trang Chủ')}</Link>
        </Button>
      </div>
    </main>
  );
}
