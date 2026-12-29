'use client';

import React, { useEffect, useMemo } from 'react';

import { I18nextProvider } from '@/lib/i18n/engine';
import { ensureLocaleLoaded, initI18n } from '@/lib/i18n/loader';

export function I18nProviders({
  children,
  initialLang,
}: {
  children: React.ReactNode;
  initialLang?: string;
}) {
  const i18n = useMemo(() => initI18n(initialLang), [initialLang]);

  useEffect(() => {
    if (initialLang && initialLang !== 'vi') {
      void ensureLocaleLoaded(initialLang, i18n);
    }
  }, [i18n, initialLang]);

  return <I18nextProvider i18n={i18n}>{children}</I18nextProvider>;
}
