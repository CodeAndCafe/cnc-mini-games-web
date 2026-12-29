import { SITE_NAME } from '@/lib/seo/site';

export interface SeoHeadInput {
  title: string;
  description: string;
  keywords?: string[];
  canonical?: string;
  robots?: string;
  ogType?: string;
  ogUrl?: string;
  ogLocale?: string;
  ogAlternateLocales?: string[];
  image?: {
    url: string;
    width?: number;
    height?: number;
    alt?: string;
  };
  extraLinks?: Array<Record<string, string>>;
}

export function buildSeoHead(input: SeoHeadInput) {
  const meta: Array<Record<string, string>> = [
    { title: input.title },
    { name: 'description', content: input.description },
    { property: 'og:site_name', content: SITE_NAME },
    { property: 'og:title', content: input.title },
    { property: 'og:description', content: input.description },
    { property: 'og:type', content: input.ogType ?? 'website' },
    { name: 'twitter:card', content: 'summary_large_image' },
    { name: 'twitter:title', content: input.title },
    { name: 'twitter:description', content: input.description },
  ];

  if (input.keywords && input.keywords.length > 0) {
    meta.push({ name: 'keywords', content: input.keywords.join(', ') });
  }
  if (input.robots) {
    meta.push({ name: 'robots', content: input.robots });
  }
  if (input.ogUrl) {
    meta.push({ property: 'og:url', content: input.ogUrl });
  }
  if (input.ogLocale) {
    meta.push({ property: 'og:locale', content: input.ogLocale });
  }
  if (input.ogAlternateLocales) {
    for (const alt of input.ogAlternateLocales) {
      meta.push({ property: 'og:locale:alternate', content: alt });
    }
  }
  if (input.image) {
    meta.push({ property: 'og:image', content: input.image.url });
    meta.push({ name: 'twitter:image', content: input.image.url });
    if (input.image.width) {
      meta.push({
        property: 'og:image:width',
        content: String(input.image.width),
      });
    }
    if (input.image.height) {
      meta.push({
        property: 'og:image:height',
        content: String(input.image.height),
      });
    }
    if (input.image.alt) {
      meta.push({ property: 'og:image:alt', content: input.image.alt });
    }
  }

  const links: Array<Record<string, string>> = [];
  if (input.canonical) {
    links.push({ rel: 'canonical', href: input.canonical });
  }
  if (input.extraLinks) {
    links.push(...input.extraLinks);
  }

  return { meta, links };
}
