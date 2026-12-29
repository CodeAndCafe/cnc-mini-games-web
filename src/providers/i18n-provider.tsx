'use client';

import React from 'react';

import { I18nextProvider, sharedI18nInstance } from '@/lib/i18n/engine';

export function I18nProviders({ children }: { children: React.ReactNode }) {
  return (
    <I18nextProvider i18n={sharedI18nInstance}>{children}</I18nextProvider>
  );
}
