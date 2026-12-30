import type { BoardGameSlug } from '@/lib/minigame/board/boardTypes';

export interface BoardSkinSpec {
  id: string;
  nameVi: string;
  subtitleVi: string;
  swatchPrimary: string;
  swatchSecondary: string;
  swatchAccent: string;
  surfaceBg: string;
  frameColor: string;
  frameTrim: string;
  lightSquare: string;
  darkSquare: string;
  gridLine: string;
  accentBrass: string;
  legalDot: string;
  lastMoveFill: string;
}

export interface BoardModeOption {
  id: string;
  labelVi: string;
  badgeVi: string;
  descVi: string;
  timeControlSec: number;
  incrementSec: number;
  boardSize?: 9 | 13 | 19;
  komi?: number;
  dominoMode?: 'draw' | 'block';
}

export interface BoardGameMeta {
  slug: BoardGameSlug;
  nameVi: string;
  subtitleVi: string;
  heroBanner: string;
  atelierTagVi: string;
  taglineVi: string;
  defaultMode: string;
  defaultTheme: string;
  supportsFlip: boolean;
  supportsPlayersCount: boolean;
  modes: readonly BoardModeOption[];
  skins: readonly BoardSkinSpec[];
}

export const BOARD_GAME_META: Record<BoardGameSlug, BoardGameMeta> = {
  chess: {
    slug: 'chess',
    nameVi: 'Cờ Vua',
    subtitleVi: 'Atelier 2027 · Chuẩn FIDE',
    heroBanner: '/minigames/chess/hero-banner.webp',
    atelierTagVi: 'ATELIER 2027 · CỜ VUA QUỐC TẾ',
    taglineVi:
      'Quân cờ Staunton điêu khắc trên đá cẩm thạch đen & đồng sâm-panh, đầy đủ luật FIDE (Nhập thành, Bắt Tốt qua đường, Phong cấp) với Bot 3 cấp & PvP Online.',
    defaultMode: 'rapid',
    defaultTheme: 'obsidian_marble',
    supportsFlip: true,
    supportsPlayersCount: false,
    modes: [
      {
        id: 'blitz',
        labelVi: 'Siêu Chớp 3+2',
        badgeVi: '3p + 2s',
        descVi: 'Nhịp độ tốc chiến 3 phút, cộng 2 giây mỗi nước đi.',
        timeControlSec: 180,
        incrementSec: 2,
      },
      {
        id: 'rapid',
        labelVi: 'Cờ Nhanh 10+5',
        badgeVi: '10p + 5s',
        descVi: 'Chuẩn thi đấu cân bằng 10 phút, cộng 5 giây mỗi nước.',
        timeControlSec: 600,
        incrementSec: 5,
      },
      {
        id: 'classical',
        labelVi: 'Tiêu Chuẩn 15+10',
        badgeVi: '15p + 10s',
        descVi: 'Chiến lược sâu 15 phút, cộng 10 giây mỗi nước đi.',
        timeControlSec: 900,
        incrementSec: 10,
      },
      {
        id: 'unlimited',
        labelVi: 'Thư Giãn',
        badgeVi: 'Không giờ',
        descVi: 'Không giới hạn đồng hồ, thoải mái suy ngẫm thế cờ.',
        timeControlSec: 0,
        incrementSec: 0,
      },
    ],
    skins: [
      {
        id: 'obsidian_marble',
        nameVi: 'Cẩm Thạch Đen',
        subtitleVi: 'Obsidian & Đồng Sâm-panh',
        swatchPrimary: '#1a2029',
        swatchSecondary: '#e5dfd3',
        swatchAccent: '#d4b47c',
        surfaceBg: '#0c1017',
        frameColor: '#161b24',
        frameTrim: '#c8a45e',
        lightSquare: '#e6dfd3',
        darkSquare: '#344152',
        gridLine: '#8c6a32',
        accentBrass: '#d4b47c',
        legalDot: 'rgba(200, 164, 94, 0.72)',
        lastMoveFill: 'rgba(212, 180, 124, 0.34)',
      },
      {
        id: 'royal_walnut',
        nameVi: 'Óc Chó Hoàng Gia',
        subtitleVi: 'Gỗ Quý & Ngà Voi',
        swatchPrimary: '#5c3b24',
        swatchSecondary: '#f0e2c8',
        swatchAccent: '#c8a45e',
        surfaceBg: '#1c140f',
        frameColor: '#2c1c12',
        frameTrim: '#d4b47c',
        lightSquare: '#efe1c8',
        darkSquare: '#6d472c',
        gridLine: '#8c6a32',
        accentBrass: '#d4b47c',
        legalDot: 'rgba(16, 148, 108, 0.72)',
        lastMoveFill: 'rgba(200, 164, 94, 0.38)',
      },
      {
        id: 'emerald_salon',
        nameVi: 'Salon Ngọc Lục Bảo',
        subtitleVi: 'Cẩm Thạch Xanh & Kem',
        swatchPrimary: '#1d4d3e',
        swatchSecondary: '#eceae2',
        swatchAccent: '#d4b47c',
        surfaceBg: '#0c1b17',
        frameColor: '#132a23',
        frameTrim: '#c8a45e',
        lightSquare: '#ecebe2',
        darkSquare: '#235948',
        gridLine: '#8c6a32',
        accentBrass: '#d4b47c',
        legalDot: 'rgba(212, 180, 124, 0.8)',
        lastMoveFill: 'rgba(212, 180, 124, 0.35)',
      },
    ],
  },
  xiangqi: {
    slug: 'xiangqi',
    nameVi: 'Cờ Tướng',
    subtitleVi: 'Hoàng Gia 2027 · Sở Hà Hán Giới',
    heroBanner: '/minigames/xiangqi/hero-banner.webp',
    atelierTagVi: 'HOÀNG GIA 2027 · CỜ TƯỚNG 9x10',
    taglineVi:
      'Bàn gỗ Trắc khảm đồng Sở Hà - Hán Giới, quân cờ chạm khắc nổi hỗ trợ Chữ Hán / Hán-Việt, chuẩn luật Cản Chân Mã, Cản Mắt Tượng, Lộ Mặt Tướng và Pháo nhảy ngòi.',
    defaultMode: 'rapid',
    defaultTheme: 'imperial_rosewood',
    supportsFlip: true,
    supportsPlayersCount: false,
    modes: [
      {
        id: 'blitz',
        labelVi: 'Cờ Chớp 5+3',
        badgeVi: '5p + 3s',
        descVi: 'Tốc chiến 5 phút, cộng 3 giây mỗi nước đi.',
        timeControlSec: 300,
        incrementSec: 3,
      },
      {
        id: 'rapid',
        labelVi: 'Cờ Nhanh 10+5',
        badgeVi: '10p + 5s',
        descVi: 'Cân bằng 10 phút, cộng 5 giây mỗi nước.',
        timeControlSec: 600,
        incrementSec: 5,
      },
      {
        id: 'classical',
        labelVi: 'Kỳ Đạo 15+10',
        badgeVi: '15p + 10s',
        descVi: 'Suy tính sâu 15 phút, cộng 10 giây mỗi nước.',
        timeControlSec: 900,
        incrementSec: 10,
      },
      {
        id: 'unlimited',
        labelVi: 'Thư Giãn',
        badgeVi: 'Không giờ',
        descVi: 'Không giới hạn đồng hồ, tự do phá thế cờ tàn.',
        timeControlSec: 0,
        incrementSec: 0,
      },
    ],
    skins: [
      {
        id: 'imperial_rosewood',
        nameVi: 'Gỗ Trắc Hoàng Gia',
        subtitleVi: 'Trắc Đỏ & Khảm Đồng',
        swatchPrimary: '#5b2a1d',
        swatchSecondary: '#dcb98a',
        swatchAccent: '#c8a45e',
        surfaceBg: '#1c110d',
        frameColor: '#3a1a12',
        frameTrim: '#d4b47c',
        lightSquare: '#dfb984',
        darkSquare: '#c99f68',
        gridLine: '#4a2515',
        accentBrass: '#d4b47c',
        legalDot: 'rgba(180, 42, 42, 0.78)',
        lastMoveFill: 'rgba(200, 164, 94, 0.42)',
      },
      {
        id: 'obsidian_jade',
        nameVi: 'Hắc Ngọc Phỉ Thúy',
        subtitleVi: 'Đá Đen & Ngọc Bích',
        swatchPrimary: '#132421',
        swatchSecondary: '#1c3a34',
        swatchAccent: '#d4b47c',
        surfaceBg: '#0b1413',
        frameColor: '#122420',
        frameTrim: '#c8a45e',
        lightSquare: '#172e29',
        darkSquare: '#112420',
        gridLine: '#a89060',
        accentBrass: '#d4b47c',
        legalDot: 'rgba(52, 211, 153, 0.8)',
        lastMoveFill: 'rgba(212, 180, 124, 0.3)',
      },
      {
        id: 'alabaster_gold',
        nameVi: 'Bạch Ngọc Ánh Kim',
        subtitleVi: 'Đá Trắng & Nét Vàng',
        swatchPrimary: '#efe9dc',
        swatchSecondary: '#ddd4c1',
        swatchAccent: '#8c6a32',
        surfaceBg: '#e7e0d2',
        frameColor: '#c7b89c',
        frameTrim: '#8c6a32',
        lightSquare: '#f4efe3',
        darkSquare: '#e6dcc8',
        gridLine: '#6e5226',
        accentBrass: '#8c6a32',
        legalDot: 'rgba(153, 27, 27, 0.75)',
        lastMoveFill: 'rgba(140, 106, 50, 0.28)',
      },
    ],
  },
  domino: {
    slug: 'domino',
    nameVi: 'Cờ Domino',
    subtitleVi: 'Monte Carlo 2-4P · Double-6',
    heroBanner: '/minigames/domino/hero-banner.webp',
    atelierTagVi: 'MONTE CARLO 2027 · DOMINO 28 QUÂN',
    taglineVi:
      'Bàn nỉ xanh ngọc & viền đồng sâm-panh, 28 quân Double-6 ngà voi khảm nút vàng, hỗ trợ Rút Kho & Chặn Bài cho 2-4 kỳ thủ với đường dây uốn lượn tự động.',
    defaultMode: 'draw',
    defaultTheme: 'monte_carlo_emerald',
    supportsFlip: false,
    supportsPlayersCount: true,
    modes: [
      {
        id: 'draw',
        labelVi: 'Rút Kho (Draw)',
        badgeVi: '2-4P · Phổ biến',
        descVi: 'Không có quân nối sẽ rút từ kho đến khi đánh được.',
        timeControlSec: 0,
        incrementSec: 0,
        dominoMode: 'draw',
      },
      {
        id: 'block',
        labelVi: 'Chặn Bài (Block)',
        badgeVi: '2-4P · Chiến thuật',
        descVi: 'Không rút kho; bí nước phải bỏ lượt và so tổng nút khi khóa bàn.',
        timeControlSec: 0,
        incrementSec: 0,
        dominoMode: 'block',
      },
    ],
    skins: [
      {
        id: 'monte_carlo_emerald',
        nameVi: 'Nỉ Ngọc Monte Carlo',
        subtitleVi: 'Xanh Ngọc & Đồng Vàng',
        swatchPrimary: '#114436',
        swatchSecondary: '#f3ede0',
        swatchAccent: '#d4b47c',
        surfaceBg: '#09221b',
        frameColor: '#1a2420',
        frameTrim: '#c8a45e',
        lightSquare: '#155443',
        darkSquare: '#0f3d31',
        gridLine: '#c8a45e',
        accentBrass: '#d4b47c',
        legalDot: 'rgba(212, 180, 124, 0.85)',
        lastMoveFill: 'rgba(212, 180, 124, 0.28)',
      },
      {
        id: 'obsidian_velvet',
        nameVi: 'Nhung Đen Obsidian',
        subtitleVi: 'Đen Huyền & Quân Ngà',
        swatchPrimary: '#181c24',
        swatchSecondary: '#e8e0cf',
        swatchAccent: '#d4b47c',
        surfaceBg: '#0d1016',
        frameColor: '#1d222d',
        frameTrim: '#d4b47c',
        lightSquare: '#1c222e',
        darkSquare: '#141821',
        gridLine: '#c8a45e',
        accentBrass: '#d4b47c',
        legalDot: 'rgba(212, 180, 124, 0.85)',
        lastMoveFill: 'rgba(212, 180, 124, 0.25)',
      },
      {
        id: 'ivory_walnut',
        nameVi: 'Gỗ Óc Chó & Ngà',
        subtitleVi: 'Salon Cổ Điển',
        swatchPrimary: '#4a3121',
        swatchSecondary: '#f4ebd9',
        swatchAccent: '#c8a45e',
        surfaceBg: '#241710',
        frameColor: '#362317',
        frameTrim: '#d4b47c',
        lightSquare: '#573a27',
        darkSquare: '#422b1c',
        gridLine: '#d4b47c',
        accentBrass: '#d4b47c',
        legalDot: 'rgba(212, 180, 124, 0.85)',
        lastMoveFill: 'rgba(212, 180, 124, 0.3)',
      },
    ],
  },
  go: {
    slug: 'go',
    nameVi: 'Cờ Vây',
    subtitleVi: 'Kyoto 9x9 · 13x13 · 19x19',
    heroBanner: '/minigames/go/hero-banner.webp',
    atelierTagVi: 'KYOTO ATELIER 2027 · CỜ VÂY',
    taglineVi:
      'Bàn gỗ Hinoki Kyoto vân mịn, đá trắng ngọc trai Hamaguri & đá đen nhám Nachi, đầy đủ luật Cướp Cờ Ko/Superko, cấm Tự Sát, tính đất Trung Quốc + Komi & bản đồ Lãnh Thổ.',
    defaultMode: 'go_9',
    defaultTheme: 'kyoto_hinoki',
    supportsFlip: false,
    supportsPlayersCount: false,
    modes: [
      {
        id: 'go_9',
        labelVi: 'Bàn 9x9 Nhanh',
        badgeVi: 'Komi 6.5 · 10p',
        descVi: 'Ván nhanh giàu chiến đấu sát ván, lý tưởng luyện đọc hình.',
        timeControlSec: 600,
        incrementSec: 5,
        boardSize: 9,
        komi: 6.5,
      },
      {
        id: 'go_13',
        labelVi: 'Bàn 13x13 Chiến Thuật',
        badgeVi: 'Komi 6.5 · 15p',
        descVi: 'Cân bằng hoàn hảo giữa khai cuộc, chiến đấu và trung bàn.',
        timeControlSec: 900,
        incrementSec: 10,
        boardSize: 13,
        komi: 6.5,
      },
      {
        id: 'go_19',
        labelVi: 'Bàn 19x19 Đại Sư',
        badgeVi: 'Komi 7.5 · 20p',
        descVi: 'Chuẩn thi đấu quốc tế 361 giao điểm với Komi 7.5.',
        timeControlSec: 1200,
        incrementSec: 10,
        boardSize: 19,
        komi: 7.5,
      },
    ],
    skins: [
      {
        id: 'kyoto_hinoki',
        nameVi: 'Gỗ Hinoki Kyoto',
        subtitleVi: 'Vân Gỗ Ấm & Đá Vỏ Sò',
        swatchPrimary: '#d8b174',
        swatchSecondary: '#201e1c',
        swatchAccent: '#8c6a32',
        surfaceBg: '#1c1712',
        frameColor: '#8d6535',
        frameTrim: '#d4b47c',
        lightSquare: '#dfb97c',
        darkSquare: '#cfa361',
        gridLine: '#2d2115',
        accentBrass: '#c8a45e',
        legalDot: 'rgba(140, 106, 50, 0.7)',
        lastMoveFill: 'rgba(200, 164, 94, 0.45)',
      },
      {
        id: 'obsidian_zen',
        nameVi: 'Thiền Đá Đen',
        subtitleVi: 'Obsidian & Nét Đồng',
        swatchPrimary: '#1d222b',
        swatchSecondary: '#f2f0ea',
        swatchAccent: '#d4b47c',
        surfaceBg: '#0c0f15',
        frameColor: '#161b24',
        frameTrim: '#c8a45e',
        lightSquare: '#232934',
        darkSquare: '#1b2029',
        gridLine: '#9c865e',
        accentBrass: '#d4b47c',
        legalDot: 'rgba(212, 180, 124, 0.7)',
        lastMoveFill: 'rgba(212, 180, 124, 0.35)',
      },
      {
        id: 'celadon_mist',
        nameVi: 'Men Ngọc Celadon',
        subtitleVi: 'Gốm Xanh & Ánh Bạc',
        swatchPrimary: '#b8ccc2',
        swatchSecondary: '#22332c',
        swatchAccent: '#8c6a32',
        surfaceBg: '#131f1b',
        frameColor: '#486056',
        frameTrim: '#c8a45e',
        lightSquare: '#c8d9d0',
        darkSquare: '#b4c9be',
        gridLine: '#283d35',
        accentBrass: '#8c6a32',
        legalDot: 'rgba(40, 61, 53, 0.55)',
        lastMoveFill: 'rgba(200, 164, 94, 0.4)',
      },
    ],
  },
};

export function getBoardSkin(
  game: BoardGameSlug,
  skinId?: string,
): BoardSkinSpec {
  const meta = BOARD_GAME_META[game];
  return (
    meta.skins.find((s) => s.id === skinId) ?? meta.skins[0]
  );
}

export function getBoardModeOption(
  game: BoardGameSlug,
  modeId?: string,
): BoardModeOption {
  const meta = BOARD_GAME_META[game];
  return meta.modes.find((m) => m.id === modeId) ?? meta.modes[0];
}
