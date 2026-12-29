export const i18nConfig = {
  locales: ['vi', 'en', 'ja'] as const,
  defaultLocale: 'vi' as const,
};

export type SupportedLocale = (typeof i18nConfig.locales)[number];
