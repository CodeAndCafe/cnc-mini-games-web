import { getRuntimeAppUrl } from '@/lib/runtime-config';

export const SITE_NAME = 'Code & Cafe Mini-Games';
export const DEFAULT_SITE_URL = 'https://mini-games.codeandcafe.com';

export type SeoLocale = 'vi' | 'en' | 'ja';

export function normalizeSeoLocale(raw?: string | null): SeoLocale {
  if (!raw || typeof raw !== 'string') return 'vi';
  const base = raw.trim().toLowerCase().split(/[-_]/)[0];
  if (base === 'en' || base === 'ja') return base;
  return 'vi';
}

export function getSiteUrl(): string {
  const configured = getRuntimeAppUrl();
  if (configured) return configured.replace(/\/+$/, '');
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin.replace(/\/+$/, '');
  }
  return DEFAULT_SITE_URL;
}

export const SITE_METADATA_BY_LOCALE: Record<
  SeoLocale,
  {
    title: string;
    description: string;
    ogLocale: string;
    keywords: string[];
  }
> = {
  vi: {
    title:
      'Code & Cafe Mini-Games — Ai Là Tỷ Phú?, Gunny II HD, UNO HD & Mèo Nổ Đại Chiến HD',
    description:
      'Trung tâm Mini-Games trực tuyến Code & Cafe: chơi Ai Là Tỷ Phú? (Cờ Tỷ Phú Việt Nam 40 ô 3D/2.5D), Gunny II: Huyền Thoại Gà (Bắn tọa độ HD & 3 Phó Bản Boss), UNO Studio-HD & Mèo Nổ Đại Chiến HD cùng Bảng Xếp Hạng ELO.',
    ogLocale: 'vi_VN',
    keywords: [
      'Mini Games',
      'Ai Là Tỷ Phú',
      'Cờ Tỷ Phú Việt Nam',
      'Gunny II HD',
      'UNO Studio-HD',
      'Mèo Nổ Đại Chiến HD',
      'Exploding Kittens Online',
      'Code & Cafe',
    ],
  },
  en: {
    title:
      'Code & Cafe Mini-Games — Vietnam Monopoly 3D, Gunny II HD, UNO Studio-HD & Exploding Kittens HD',
    description:
      'Standalone real-time multiplayer arcade: play Vietnam 40-Tile Monopoly 3D, Gunny II HD Artillery & Boss Raids, UNO Studio-HD, and Exploding Kittens Studio-HD with ELO leaderboards.',
    ogLocale: 'en_US',
    keywords: [
      'Mini Games',
      'Monopoly 3D',
      'Gunny II HD',
      'UNO Online',
      'Exploding Kittens Online',
      'Code & Cafe',
    ],
  },
  ja: {
    title:
      'Code & Cafe Mini-Games — モノポリー3D、Gunny II HD、UNO HD、こねこばくはつHD',
    description:
      'オンライン対戦ミニゲームアーケード：ベトナム40マスモノポリー3D、Gunny II HD、UNO Studio-HD、こねこばくはつHDをELOランキング付きでプレイ。',
    ogLocale: 'ja_JP',
    keywords: [
      'ミニゲーム',
      'モノポリー',
      'Gunny II HD',
      'UNO',
      'こねこばくはつ',
      'Code & Cafe',
    ],
  },
};
