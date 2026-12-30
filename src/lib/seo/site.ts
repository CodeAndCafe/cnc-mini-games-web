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
    'Code & Cafe Mini-Games - Ai Là Tỷ Phú?, Gunny II HD, UNO HD, Mèo Nổ HD & Đặt Boom HD',
  description:
    'Trung tâm Mini-Games trực tuyến Code & Cafe: chơi Ai Là Tỷ Phú? (Cờ Tỷ Phú Việt Nam 40 ô 3D/2.5D), Gunny II: Huyền Thoại Gà (Bắn tọa độ HD & 3 Phó Bản Boss), UNO Studio-HD, Mèo Nổ Đại Chiến HD & Đặt Boom Đại Chiến HD cùng Bảng Xếp Hạng ELO.',
  ogLocale: 'vi_VN',
  keywords: [
    'Mini Games',
    'Ai Là Tỷ Phú',
    'Cờ Tỷ Phú Việt Nam',
    'Gunny II HD',
    'UNO Studio-HD',
    'Mèo Nổ Đại Chiến HD',
    'Đặt Boom Đại Chiến HD',
    'Bomber Arena HD',
    'Exploding Kittens Online',
    'Code & Cafe',
  ],
} as const;
