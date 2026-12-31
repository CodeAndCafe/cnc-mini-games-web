import {
  type IMobileAppRelease,
  formatApkSize,
  MOBILE_APP_SEO_META,
} from '@/lib/mobile-app/release';
import { DEFAULT_SITE_URL, SITE_NAME } from '@/lib/seo/site';

export type JsonLdNode = Record<string, unknown>;

export function normalizeSiteOrigin(siteUrl: string): string {
  const trimmed = (siteUrl || '').trim().replace(/\/+$/, '');
  if (!trimmed) {
    return DEFAULT_SITE_URL;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return trimmed;
    }
  } catch {
    // Fall back to default canonical origin
  }
  return DEFAULT_SITE_URL;
}

export function buildBreadcrumbJsonLd(
  items: ReadonlyArray<{ name: string; url: string }>,
): JsonLdNode {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: item.url,
    })),
  };
}

export function buildMobileAppJsonLd(
  siteUrl: string,
  release: IMobileAppRelease,
): JsonLdNode {
  const base = normalizeSiteOrigin(siteUrl);
  const appUrl = `${base}/app`;

  return {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    '@id': `${appUrl}#android-app`,
    name: `${release.appName} Android`,
    alternateName: 'Code & Cafe Mini-Games Mobile',
    url: appUrl,
    downloadUrl: release.downloadUrl,
    installUrl: appUrl,
    applicationCategory: 'GameApplication',
    operatingSystem: `${release.minAndroid} (API ${release.minSdk}-${release.targetSdk})`,
    softwareVersion: release.versionName,
    fileSize: formatApkSize(release.sizeBytes),
    datePublished: release.releaseDate,
    dateModified: release.releaseDate,
    inLanguage: 'vi-VN',
    description: MOBILE_APP_SEO_META.description,
    releaseNotes:
      'Cập nhật giao diện, hiệu năng 60fps, đồng bộ phòng Online thời gian thực và Bảng Vàng ELO giữa Web và Android.',
    image: `${base}/minigames/chess/hero-banner.webp`,
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'VND',
      availability: 'https://schema.org/InStock',
    },
    publisher: {
      '@type': 'Organization',
      name: SITE_NAME,
      url: `${base}/`,
    },
  };
}
