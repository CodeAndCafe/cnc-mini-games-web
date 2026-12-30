import { createFileRoute } from '@tanstack/react-router';
import React from 'react';

import { preloadRouteStylesheets } from '@/lib/preload-css';
import { buildSeoHead } from '@/lib/seo/head';
import {
  buildBreadcrumbJsonLd,
  buildMobileAppJsonLd,
} from '@/lib/seo/jsonld-app';
import { DEFAULT_SITE_URL, SITE_NAME } from '@/lib/seo/site';

import MobileAppClient from '@/components/pages/MobileAppClient';
import { JsonLd } from '@/components/seo/JsonLd';

import {
  type IMobileAppLoaderData,
  getMobileAppDataFn,
} from '@/server/loaders';
import appPageCss from '@/styles/app-page.css?url';

export const Route = createFileRoute('/app')({
  loader: async () => {
    if (typeof window === 'undefined') {
      return getMobileAppDataFn();
    }
    const [data] = await Promise.all([
      getMobileAppDataFn(),
      preloadRouteStylesheets([appPageCss]),
    ]);
    return data;
  },
  staleTime: 5 * 60_000,
  preloadStaleTime: 5 * 60_000,
  gcTime: 30 * 60_000,
  head: ({ loaderData }) => {
    const data = loaderData as IMobileAppLoaderData | undefined;
    const siteUrl = (data?.siteUrl ?? DEFAULT_SITE_URL).replace(/\/+$/, '');
    const meta = data?.seoMeta ?? {
      title: `Tải Ứng Dụng ${SITE_NAME} (Android APK)`,
      description:
        'Tải bản phát hành Android APK chính thức mới nhất của Code & Cafe Mini-Games.',
      keywords: ['Code & Cafe Mini-Games', 'Android APK'],
    };
    const canonicalUrl = `${siteUrl}/app`;

    return buildSeoHead({
      title: meta.title,
      description: meta.description,
      keywords: meta.keywords,
      canonical: canonicalUrl,
      robots:
        'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
      ogType: 'website',
      ogUrl: canonicalUrl,
      ogLocale: 'vi_VN',
      image: {
        url: `${siteUrl}/minigames/monopoly/hero-banner.webp`,
        width: 1200,
        height: 630,
        alt: `${SITE_NAME} Android APK`,
      },
      extraLinks: [{ rel: 'stylesheet', href: appPageCss }],
    });
  },
  component: MobileAppRoutePage,
});

function MobileAppRoutePage() {
  const { siteUrl, release } = Route.useLoaderData();
  const baseUrl = siteUrl.replace(/\/+$/, '');

  return (
    <>
      <JsonLd
        id="jsonld-mobile-app"
        data={buildMobileAppJsonLd(baseUrl, release)}
      />
      <JsonLd
        id="jsonld-mobile-app-breadcrumb"
        data={buildBreadcrumbJsonLd([
          { name: 'Trang chủ', url: `${baseUrl}/` },
          { name: 'Ứng dụng Android', url: `${baseUrl}/app` },
        ])}
      />
      <MobileAppClient release={release} />
    </>
  );
}
