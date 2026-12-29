import ssrResources from 'virtual:i18n-ssr-resources';

import {
  type I18nInstance,
  createI18nInstance,
  sharedI18nInstance,
} from '@/lib/i18n/engine';

import { i18nConfig } from '@/i18n/config';
import viLocale from '@/locales/vi.json';

const SUPPORTED_LANGS = new Set<string>(i18nConfig.locales);
const loadedFullLocales = new Set<string>(['vi']);
const inFlightLocaleLoads = new Map<string, Promise<void>>();

export interface I18nSeedPayload {
  lang: string;
  data: Record<string, unknown>;
}

declare global {
  interface Window {
    __CNC_I18N_SEED__?: I18nSeedPayload;
  }
}

export function normalizeLocale(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') {
    return i18nConfig.defaultLocale;
  }
  const base = raw.trim().toLowerCase().split(/[-_]/)[0];
  return SUPPORTED_LANGS.has(base) ? base : i18nConfig.defaultLocale;
}

export function getSsrLocaleSeed(lang: string): I18nSeedPayload | null {
  if (!import.meta.env.SSR) {
    return null;
  }
  const resolvedLang = normalizeLocale(lang);
  if (resolvedLang === 'vi') {
    return null;
  }
  const full = ssrResources[resolvedLang]?.translation;
  if (!full) {
    return null;
  }
  return {
    lang: resolvedLang,
    data: full,
  };
}

async function importLocaleJson(
  lang: string,
): Promise<Record<string, unknown>> {
  if (lang === 'en') {
    const mod = await import('@/locales/en.json');
    return mod.default as unknown as Record<string, unknown>;
  }
  if (lang === 'ja') {
    const mod = await import('@/locales/ja.json');
    return mod.default as unknown as Record<string, unknown>;
  }
  return viLocale as unknown as Record<string, unknown>;
}

export async function ensureLocaleLoaded(
  rawLang?: string | null,
  instance: I18nInstance = sharedI18nInstance,
): Promise<void> {
  if (typeof window === 'undefined') {
    return;
  }
  const lang = normalizeLocale(
    rawLang || instance.resolvedLanguage || instance.language,
  );
  if (loadedFullLocales.has(lang)) {
    return;
  }
  const existing = inFlightLocaleLoads.get(lang);
  if (existing) {
    return existing;
  }
  const promise = importLocaleJson(lang)
    .then((bundle) => {
      instance.addResourceBundle(lang, 'translation', bundle, true, true);
      if (sharedI18nInstance !== instance) {
        sharedI18nInstance.addResourceBundle(
          lang,
          'translation',
          bundle,
          true,
          true,
        );
      }
      loadedFullLocales.add(lang);
    })
    .finally(() => {
      inFlightLocaleLoads.delete(lang);
    });
  inFlightLocaleLoads.set(lang, promise);
  return promise;
}

export async function changeAppLanguage(
  rawLang: string,
  instance: I18nInstance = sharedI18nInstance,
): Promise<void> {
  const lang = normalizeLocale(rawLang);
  await ensureLocaleLoaded(lang, instance);
  if (instance.language !== lang) {
    await instance.changeLanguage(lang);
  }
  if (typeof document !== 'undefined') {
    document.cookie = `locale=${encodeURIComponent(lang)}; Path=/; Max-Age=31536000; SameSite=Lax`;
    document.documentElement.lang = lang;
  }
}

export function initI18n(initialLang?: string): I18nInstance {
  const resolvedLang = normalizeLocale(initialLang);

  if (typeof window === 'undefined') {
    return createI18nInstance({
      resources: ssrResources,
      lng: resolvedLang,
      fallbackLng: i18nConfig.defaultLocale,
    });
  }

  const seed = window.__CNC_I18N_SEED__;
  if (!sharedI18nInstance.isInitialized) {
    sharedI18nInstance.isInitialized = true;
    sharedI18nInstance.addResourceBundle(
      'vi',
      'translation',
      viLocale as unknown as Record<string, unknown>,
      true,
      false,
    );
    if (seed && seed.lang && seed.data) {
      const seedLang = normalizeLocale(seed.lang);
      sharedI18nInstance.addResourceBundle(
        seedLang,
        'translation',
        seed.data,
        true,
        true,
      );
      loadedFullLocales.add(seedLang);
    }
    if (sharedI18nInstance.language !== resolvedLang) {
      void changeAppLanguage(resolvedLang, sharedI18nInstance);
    }
  } else if (initialLang && sharedI18nInstance.language !== resolvedLang) {
    void changeAppLanguage(resolvedLang, sharedI18nInstance);
  }

  return sharedI18nInstance;
}
