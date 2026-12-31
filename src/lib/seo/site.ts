import { getRuntimeAppUrl } from '@/lib/runtime-config';

export const SITE_NAME = 'Code & Cafe Mini-Games';
export const DEFAULT_SITE_URL = 'https://mini-games.codeandcafe.com';

export type SeoLocale = 'vi';

export function getSiteUrl(): string {
  const configured = getRuntimeAppUrl();
  if (configured) return configured.replace(/\/+$/, '');
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin.replace(/\/+$/, '');
  }
  return DEFAULT_SITE_URL;
}

export const SITE_METADATA = {
  title:
    'Code & Cafe Mini-Games - Cờ Vua, Cờ Tướng, Cờ Domino, Cờ Vây & Cờ Cá Ngựa HD',
  description:
    'Trung tâm trò chơi trí tuệ trực tuyến Code & Cafe: chơi Cờ Vua, Cờ Tướng, Cờ Domino, Cờ Vây và Cờ Cá Ngựa truyền thống cùng Bot AI ngoại tuyến, phòng Online thời gian thực và Bảng Xếp Hạng ELO.',
  ogLocale: 'vi_VN',
  keywords: [
    'Mini Games',
    'Cờ Vua Online',
    'Cờ Tướng Online',
    'Cờ Domino',
    'Cờ Vây Online',
    'Cờ Cá Ngựa HD',
    'Ludo Việt Nam Online',
    'Code & Cafe',
  ],
} as const;
