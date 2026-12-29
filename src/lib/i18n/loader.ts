import { type I18nInstance, sharedI18nInstance } from '@/lib/i18n/engine';

export function normalizeLocale(): 'vi' {
  return 'vi';
}

export function initI18n(): I18nInstance {
  return sharedI18nInstance;
}
