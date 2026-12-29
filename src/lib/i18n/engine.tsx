import React, { createContext, useContext, useMemo } from 'react';

import viLocale from '@/locales/vi.json';

export type TOptions = Record<string, unknown> & {
  defaultValue?: string;
  returnObjects?: boolean;
};

export interface TFunction {
  (key: string, defaultValue?: string): string;
  (key: string, options: TOptions & { returnObjects: true }): unknown;
  (key: string, options?: TOptions): string;
}

export interface I18nInstance {
  readonly language: 'vi';
  readonly resolvedLanguage: 'vi';
  readonly isInitialized: boolean;
  readonly t: TFunction;
}

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
}

function lookupPath(
  root: Record<string, unknown> | undefined,
  key: string,
): unknown {
  if (!root) return undefined;
  if (key in root) return root[key];
  const parts = key.split('.');
  let curr: unknown = root;
  for (let i = 0; i < parts.length; i += 1) {
    if (!isPlainObject(curr)) return undefined;
    curr = curr[parts[i]];
    if (curr === undefined) return undefined;
  }
  return curr;
}

function interpolate(
  template: string,
  params?: Record<string, unknown>,
): string {
  if (!params || !template.includes('{{')) return template;
  return template.replace(/\{\{\s*([^}\s]+)\s*\}\}/g, (match, name: string) => {
    const val = params[name];
    if (val === undefined || val === null) return match;
    return String(val);
  });
}

const VI_BUNDLE = viLocale as unknown as Record<string, unknown>;

export function createVietnameseI18n(
  bundle: Record<string, unknown> = VI_BUNDLE,
): I18nInstance {
  const tImpl = (
    key: string,
    second?: string | TOptions,
  ): string | unknown => {
    const opts =
      typeof second === 'object' && second !== null ? second : undefined;
    const defaultValue =
      typeof second === 'string'
        ? second
        : typeof opts?.defaultValue === 'string'
          ? opts.defaultValue
          : undefined;

    const raw = lookupPath(bundle, key);

    if (opts?.returnObjects) {
      if (raw !== undefined) return raw;
      return defaultValue ?? key;
    }

    if (typeof raw === 'string') {
      return interpolate(raw, opts);
    }
    if (typeof raw === 'number' || typeof raw === 'boolean') {
      return String(raw);
    }
    if (defaultValue !== undefined) {
      return interpolate(defaultValue, opts);
    }
    return key;
  };

  return {
    language: 'vi',
    resolvedLanguage: 'vi',
    isInitialized: true,
    t: tImpl as TFunction,
  };
}

export const sharedI18nInstance: I18nInstance = createVietnameseI18n();

const I18nContext = createContext<I18nInstance>(sharedI18nInstance);

export function I18nextProvider({
  i18n = sharedI18nInstance,
  children,
}: {
  i18n?: I18nInstance;
  children: React.ReactNode;
}) {
  return React.createElement(I18nContext.Provider, { value: i18n }, children);
}

export function useTranslation(): {
  t: TFunction;
  i18n: I18nInstance;
  ready: boolean;
} {
  const i18n = useContext(I18nContext);
  return useMemo(
    () => ({
      t: i18n.t,
      i18n,
      ready: true,
    }),
    [i18n],
  );
}
