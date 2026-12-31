export type MiniGameSlug =
  | 'monopoly'
  | 'gunny'
  | 'uno'
  | 'kittens'
  | 'bomber'
  | 'ludo'
  | 'baucua'
  | 'skygarden'
  | 'chess'
  | 'xiangqi'
  | 'domino'
  | 'go';

export type MiniGameHubTab = 'lobby' | 'leaderboard' | 'rules';

export type MiniGameCategory = 'board' | 'card' | 'action';

export interface MiniGameCatalogEntry {
  slug: MiniGameSlug;
  category: MiniGameCategory;
  titleVi: string;
  titleEn: string;
  titleJa: string;
  subtitleVi: string;
  subtitleEn: string;
  subtitleJa: string;
  taglineVi: string;
  taglineEn: string;
  taglineJa: string;
  heroBanner: string;
  trophyIcon: string;
  liveBadgeVi: string;
  liveBadgeEn: string;
  liveBadgeJa: string;
  accentTone: 'emerald' | 'sky' | 'rose' | 'orange' | 'amber' | 'violet';
  playerRangeVi: string;
  featureChipsVi: readonly string[];
  supportsSolo: boolean;
  supportsOnline: boolean;
  supportsBossRaid: boolean;
  supportsLeaderboard: boolean;
  /** True when the game must stay hidden behind login due to copyright or VN legal compliance. */
  requiresAuth: boolean;
}

export const MINIGAME_CATALOG: readonly MiniGameCatalogEntry[] = [
  {
    slug: 'monopoly',
    category: 'board',
    titleVi: 'Ai Là Tỷ Phú?',
    titleEn: 'Who Wants to Be a Billionaire?',
    titleJa: '億万長者は誰だ？',
    subtitleVi: 'Cờ Tỷ Phú Việt Nam 40 Ô',
    subtitleEn: 'Vietnam 40-Tile Monopoly',
    subtitleJa: 'ベトナム40マス・モノポリー',
    taglineVi:
      'Đấu trí bất động sản qua 40 danh thắng Bắc Trung Nam với Bot AI và phòng Online.',
    taglineEn:
      'Conquer 40 Vietnamese landmarks in full official rules vs smart AI bots or online friends.',
    taglineJa:
      'ベトナム40カ所の名所を舞台に、戦略AIやオンライン仲間と公式ルールで対戦。',
    heroBanner: '/minigames/monopoly/hero-banner.webp',
    trophyIcon: '/minigames/monopoly/trophy-gold.webp',
    liveBadgeVi: '3D / 2.5D',
    liveBadgeEn: '3D / 2.5D',
    liveBadgeJa: '3D / 2.5D',
    accentTone: 'emerald',
    playerRangeVi: '2-4 người',
    featureChipsVi: ['40 Ô Danh Thắng', '15 Luật Chuẩn', 'Bảng Vàng ELO'],
    supportsSolo: true,
    supportsOnline: true,
    supportsBossRaid: false,
    supportsLeaderboard: true,
    requiresAuth: true,
  },
  {
    slug: 'gunny',
    category: 'action',
    titleVi: 'Gunny II: Huyền Thoại Gà',
    titleEn: 'Gunny II: Legend of the Gunner',
    titleJa: 'Gunny II: 伝説のガンナー',
    subtitleVi: 'Bắn Tọa Độ Phá Địa Hình HD',
    subtitleEn: 'HD Destructible Artillery Arena',
    subtitleJa: 'HD 破壊地形・弾道シューティング',
    taglineVi:
      'Canh gió, đào hố KO, đấu 1v1/2v2/FFA 4P, combo +2/x3/POW và chinh phục 5 Đại Boss qua 5 Chế Độ PvE.',
    taglineEn:
      'Master wind, crater KOs, 1-4P PvP/FFA & Co-op, power combos, and 5 multi-phase Boss Raids across 5 PvE modes.',
    taglineJa:
      '風と角度を読み切り、最大4人PvP/FFAや5大マルチフェーズボスレイド・5種PvEモードに挑もう。',
    heroBanner: '/minigames/gunny/hero-banner.webp',
    trophyIcon: '/minigames/gunny/trophy.webp',
    liveBadgeVi: 'Bắn Tọa Độ HD',
    liveBadgeEn: 'HD Artillery',
    liveBadgeJa: 'HD 弾道戦',
    accentTone: 'sky',
    playerRangeVi: '1-4 người',
    featureChipsVi: ['5 Đại Boss 3 Pha', '5 Chế Độ PvE', '4P PvP & Co-op'],
    supportsSolo: true,
    supportsOnline: true,
    supportsBossRaid: true,
    supportsLeaderboard: true,
    requiresAuth: true,
  },
  {
    slug: 'uno',
    category: 'card',
    titleVi: 'UNO Đại Chiến HD',
    titleEn: 'UNO Studio-HD',
    titleJa: 'UNO スタジオHD',
    subtitleVi: 'Classic 108 · Party Luật Nhà · No Mercy 168',
    subtitleEn: 'Classic 108, Party House Rules & No Mercy 168',
    subtitleJa: 'クラシック・パーティ・ノーマーシー168枚対戦',
    taglineVi:
      'Chơi UNO chuẩn Mattel 108 lá, 7 Luật Nhà Party và No Mercy 168 lá (+6/+10, Loại >=25 lá) với AI & Online.',
    taglineEn:
      'Play official 108-card Classic, 7-toggle Party House Rules, and 168-card No Mercy Chaos vs AI or Online.',
    taglineJa:
      '公式108枚クラシック、7種のハウスルール、168枚ノーマーシー(+6/+10・25枚脱落)をAIやオンラインで対戦。',
    heroBanner: '/minigames/uno/poster_uno_studio_hd.webp',
    trophyIcon: '/minigames/uno/emblem_uno_crown_callout.webp',
    liveBadgeVi: 'Studio-HD',
    liveBadgeEn: 'Studio-HD',
    liveBadgeJa: 'Studio-HD',
    accentTone: 'rose',
    playerRangeVi: '2-4 người',
    featureChipsVi: ['Classic 108 Lá', '7 Luật Nhà Party', 'No Mercy 168 Lá'],
    supportsSolo: true,
    supportsOnline: true,
    supportsBossRaid: false,
    supportsLeaderboard: true,
    requiresAuth: true,
  },
  {
    slug: 'kittens',
    category: 'card',
    titleVi: 'Mèo Nổ Đại Chiến HD',
    titleEn: 'Exploding Kittens Studio-HD',
    titleJa: 'こねこ爆発スタジオHD',
    subtitleVi: 'Classic 56 · Imploding Tự Hủy · Chaos Hỗn Chiến',
    subtitleEn: 'Classic 56, Imploding Kittens & Streaking Chaos Pro',
    subtitleJa: 'クラシック・自爆こねこ・カオス大乱戦',
    taglineVi:
      'Rút bài né Mèo Nổ, gài bom bí mật bằng Defuse, chặn bài NOPE/YUP, đánh Combo cướp bài và sinh tồn cuối cùng.',
    taglineEn:
      'Dodge Exploding Kittens, secretly plant Defused bombs, chain NOPE/YUP interrupts, pull steal combos, and be the last cat standing.',
    taglineJa:
      '爆弾こねこを回避し、Defuseで秘密の再配置、NOPE/YUP応酬やコンボ強奪で最後の生存者を目指せ。',
    heroBanner: '/minigames/kittens/poster_kittens_studio_hd.webp',
    trophyIcon: '/minigames/kittens/art_exploding_kitten.webp',
    liveBadgeVi: 'Mèo Nổ HD',
    liveBadgeEn: 'Kittens HD',
    liveBadgeJa: 'こねこHD',
    accentTone: 'orange',
    playerRangeVi: '2-10 người',
    featureChipsVi: ['3 Chế Độ Mèo Nổ', 'Party Pack 2-10P', 'Combo 2-3-5 Lá'],
    supportsSolo: true,
    supportsOnline: true,
    supportsBossRaid: false,
    supportsLeaderboard: true,
    requiresAuth: true,
  },
  {
    slug: 'bomber',
    category: 'action',
    titleVi: 'Đặt Boom Đại Chiến HD',
    titleEn: 'Bomber Arena HD',
    titleJa: 'ボンバー大戦HD',
    subtitleVi: '10+1 Màn Chiến Dịch · 12 Bí Mật · Đấu Trường PvP',
    subtitleEn: '10+1 Campaign Stages, 12 Easter Eggs & PvP Arena',
    subtitleJa: '10+1ステージ・12の隠し要素・PvPアリーナ',
    taglineVi:
      'Đặt bom chuỗi Domino x5+, đá bom xuyên cổng, chinh phục 3 Boss lớn, săn 12 Easter Egg và đấu PvP Online 2-4 người.',
    taglineEn:
      'Trigger 5+ Domino bomb chains, kick bombs through portals, defeat 3 bosses, hunt 12 Easter Eggs, and battle 2-4P Online.',
    taglineJa:
      'ドミノ連鎖爆発、ポータル爆弾キック、3大ボス戦、12のイースターエッグ、2〜4人オンライン対戦。',
    heroBanner: '/minigames/bomber/hero-banner.webp',
    trophyIcon: '/minigames/bomber/trophy.webp',
    liveBadgeVi: 'Đặt Boom HD',
    liveBadgeEn: 'Bomber HD',
    liveBadgeJa: 'ボンバーHD',
    accentTone: 'amber',
    playerRangeVi: '1-4 người',
    featureChipsVi: ['10+1 Màn Boss', '12 Easter Eggs', 'PvP & Đá Bom'],
    supportsSolo: true,
    supportsOnline: true,
    supportsBossRaid: true,
    supportsLeaderboard: true,
    requiresAuth: true,
  },
  {
    slug: 'ludo',
    category: 'board',
    titleVi: 'Cờ Cá Ngựa HD',
    titleEn: 'Ludo Championship HD',
    titleJa: 'ルドー大戦HD',
    subtitleVi: '2 Xúc Xắc Cổ Điển · Turbo Boost · 60fps',
    subtitleEn: 'Vietnamese 2-Dice Classic & Turbo Arcade 60fps',
    subtitleJa: 'ベトナム式2サイコロ＆ターボ60fps対戦',
    taglineVi:
      'Tung xúc xắc 3D, xuất chuồng 1-6, đá bay ngựa đối thủ, leo chuồng khóa vương miện 6-5-4-3 cùng AI & Online 2-4 người.',
    taglineEn:
      'Roll 3D tumbling dice, deploy on 1-6 or Doubles, kick rival horses home, and lock crowns 6-5-4-3 vs AI or Online.',
    taglineJa:
      '3Dサイコロで出陣し、相手を蹴り返して王冠6-5-4-3を目指すAI＆オンライン対戦。',
    heroBanner: '/minigames/ludo/hero-banner.webp',
    trophyIcon: '/minigames/ludo/trophy.webp',
    liveBadgeVi: 'Cờ Cá Ngựa HD',
    liveBadgeEn: 'Ludo HD',
    liveBadgeJa: 'ルドーHD',
    accentTone: 'violet',
    playerRangeVi: '2-4 người',
    featureChipsVi: ['2 Xúc Xắc VN', 'Đá Ngựa & Boost', '4 Chủ Đề Bàn'],
    supportsSolo: true,
    supportsOnline: true,
    supportsBossRaid: false,
    supportsLeaderboard: true,
    requiresAuth: false,
  },
  {
    slug: 'baucua',
    category: 'board',
    titleVi: 'Bầu Cua Tôm Cá 3D',
    titleEn: 'Bau Cua Tom Ca 3D',
    titleJa: 'バウクア3D',
    subtitleVi: 'Lắc Bát 3D · Nặn Bát · Lễ Hội Nổ Hũ & Làm Cái',
    subtitleEn: '3D Bowl Shake, Peek-to-Reveal, Jackpot Festival & Dealer Duel',
    subtitleJa: '3Dお椀シェイク・のぞき見・ジャックポット＆親交代',
    taglineVi:
      'Lắc bát gốm 3D, tự tay nặn bát soi 3 xúc xắc, dùng 3 Thẻ Phép Tết, săn Tam Bảo Nổ Hũ Lì Xì và tranh tài Làm Cái 2-8 người.',
    taglineEn:
      'Shake the 3D ceramic bowl, drag-to-peek 3D dice, trigger 3 Tet Charms, burst the Triple Jackpot, and duel as rotating dealer (2-8P).',
    taglineJa:
      '3Dお椀を振り、のぞき見でサイコロを確認。3種のテト札やトリプルジャックポット、2〜8人対戦を楽しもう。',
    heroBanner: '/minigames/baucua/poster.webp',
    trophyIcon: '/minigames/baucua/prop-jackpot-pouch.webp',
    liveBadgeVi: 'Bầu Cua 3D',
    liveBadgeEn: 'Bau Cua 3D',
    liveBadgeJa: 'バウクア3D',
    accentTone: 'rose',
    playerRangeVi: '2-8 người',
    featureChipsVi: ['Nặn Bát 3D', 'Nổ Hũ & 3 Thẻ Phép', 'Làm Cái 2-8P'],
    supportsSolo: true,
    supportsOnline: true,
    supportsBossRaid: false,
    supportsLeaderboard: true,
    requiresAuth: true,
  },
  {
    slug: 'skygarden',
    category: 'board',
    titleVi: 'Vườn Mây',
    titleEn: 'Sky Garden',
    titleJa: 'スカイガーデン',
    subtitleVi: '10 Tầng Mây 80 Chậu · 36 Cây · 12 Giống Lai · 18 Màn Hành Trình',
    subtitleEn: '10 Cloud Tiers, 36 Plants, 12 Hybrids, 24 Goods & 18 Campaign Stages',
    subtitleJa: '10層クラウド庭園・36種植物・12種交配・18ステージ冒険',
    taglineVi:
      'Trồng 36 loài cây trên 10 tầng mây, cường hóa 16 chậu +0..+10, đặt 8 trang trí mây, chinh phục 18 màn Hành Trình, lai 12 giống bí mật, chế 24 đặc sản và đua Lễ Hội 12x 2-4P.',
    taglineEn:
      'Grow 36 sky plants across 10 cloud tiers, enhance 16 magic pots (+0..+10), decorate clouds, clear 18 campaign stages, breed 12 hybrids, craft 24 goods, and race 12x online.',
    taglineJa:
      '10層の雲庭園で36種の植物を育て、16種の魔法鉢や8種の装飾、18ステージ冒険と24種の特産品を楽しもう。',
    heroBanner: '/minigames/skygarden/poster.webp',
    trophyIcon: '/minigames/skygarden/trophy.webp',
    liveBadgeVi: 'Vườn Mây 60fps',
    liveBadgeEn: 'Sky Garden 60fps',
    liveBadgeJa: 'スカイガーデン',
    accentTone: 'emerald',
    playerRangeVi: '1-4 người',
    featureChipsVi: ['10 Tầng 80 Chậu', '18 Màn Hành Trình & 12 Lai', 'Lễ Hội 12x & Co-op'],
    supportsSolo: true,
    supportsOnline: true,
    supportsBossRaid: false,
    supportsLeaderboard: true,
    requiresAuth: true,
  },
  {
    slug: 'chess',
    category: 'board',
    titleVi: 'Cờ Vua',
    titleEn: 'Chess Atelier 2027',
    titleJa: 'チェス 2027',
    subtitleVi: 'Atelier 2027 · Chuẩn FIDE · 3 Chất Liệu',
    subtitleEn: 'Atelier 2027 FIDE Chess',
    subtitleJa: 'アトリエ2027 国際チェス',
    taglineVi:
      'Đấu trí Cờ Vua chuẩn FIDE trên bàn đá cẩm thạch đen & gỗ óc chó điêu khắc, đồng hồ thi đấu, Bot 3 cấp & PvP Online.',
    taglineEn:
      'Full FIDE Chess on sculpted obsidian marble & walnut boards with chess clocks, 3-tier AI, and Online PvP.',
    taglineJa: 'FIDE公式チェスを3段階AIやオンライン対戦で。',
    heroBanner: '/minigames/chess/hero-banner.webp',
    trophyIcon: '/minigames/chess/hero-banner.webp',
    liveBadgeVi: 'Atelier 2027',
    liveBadgeEn: 'Atelier 2027',
    liveBadgeJa: 'Atelier 2027',
    accentTone: 'emerald',
    playerRangeVi: '2 người',
    featureChipsVi: ['Chuẩn FIDE 100%', '3 Bàn Cẩm Thạch', 'Bot AI & PvP'],
    supportsSolo: true,
    supportsOnline: true,
    supportsBossRaid: false,
    supportsLeaderboard: true,
    requiresAuth: false,
  },
  {
    slug: 'xiangqi',
    category: 'board',
    titleVi: 'Cờ Tướng',
    titleEn: 'Xiangqi Imperial 2027',
    titleJa: 'シャンチー 2027',
    subtitleVi: 'Hoàng Gia 2027 · Sở Hà Hán Giới 9x10',
    subtitleEn: 'Imperial Rosewood 9x10 Xiangqi',
    subtitleJa: '皇家ローズウッド 9x10 シャンチー',
    taglineVi:
      'Bàn gỗ trắc & hắc ngọc phỉ thúy, đổi nhanh Chữ Hán / Hán-Việt, chuẩn luật Cản Mã, Pháo nhảy ngòi, Lộ Mặt Tướng.',
    taglineEn:
      'Imperial Rosewood & Obsidian Jade 9x10 Xiangqi with Hanzi/Viet faces, Cannon jump-arc, and 3-tier AI.',
    taglineJa: '中国将棋9x10を豪華な盤面と3段階AIで。',
    heroBanner: '/minigames/xiangqi/hero-banner.webp',
    trophyIcon: '/minigames/xiangqi/hero-banner.webp',
    liveBadgeVi: 'Hoàng Gia 2027',
    liveBadgeEn: 'Imperial 2027',
    liveBadgeJa: '皇家 2027',
    accentTone: 'rose',
    playerRangeVi: '2 người',
    featureChipsVi: ['Chữ Hán / Hán-Việt', 'Luật Chuẩn 9x10', 'Bot AI & PvP'],
    supportsSolo: true,
    supportsOnline: true,
    supportsBossRaid: false,
    supportsLeaderboard: true,
    requiresAuth: false,
  },
  {
    slug: 'domino',
    category: 'board',
    titleVi: 'Cờ Domino',
    titleEn: 'Domino Monte Carlo',
    titleJa: 'ドミノ・モンテカルロ',
    subtitleVi: 'Monte Carlo 2-4P · Rút Kho & Chặn Bài',
    subtitleEn: 'Double-6 Draw & Block 2-4P',
    subtitleJa: 'ダブル6 ドロー＆ブロック 2〜4人',
    taglineVi:
      'Bàn nỉ xanh ngọc Monte Carlo, 28 quân Double-6 ngà voi nút vàng, chế độ Rút Kho & Chặn Bài cho 2-4 kỳ thủ.',
    taglineEn:
      'Monte Carlo emerald baize table with sculpted ivory Double-6 tiles in Draw & Block modes for 2-4 players.',
    taglineJa: 'モンテカルロ風テーブルで2〜4人ドミノ対戦。',
    heroBanner: '/minigames/domino/hero-banner.webp',
    trophyIcon: '/minigames/domino/hero-banner.webp',
    liveBadgeVi: 'Monte Carlo 2-4P',
    liveBadgeEn: 'Monte Carlo 2-4P',
    liveBadgeJa: 'Monte Carlo',
    accentTone: 'sky',
    playerRangeVi: '2-4 người',
    featureChipsVi: ['28 Quân Double-6', 'Rút Kho & Chặn', '2-4P AI & Online'],
    supportsSolo: true,
    supportsOnline: true,
    supportsBossRaid: false,
    supportsLeaderboard: true,
    requiresAuth: false,
  },
  {
    slug: 'go',
    category: 'board',
    titleVi: 'Cờ Vây',
    titleEn: 'Go Kyoto Atelier',
    titleJa: '囲碁 京都アトリエ',
    subtitleVi: 'Kyoto 9x9 · 13x13 · 19x19 · Komi Chuẩn',
    subtitleEn: 'Kyoto Hinoki 9x9, 13x13 & 19x19 Go',
    subtitleJa: '京都ヒノキ 9路・13路・19路 囲碁',
    taglineVi:
      'Bàn gỗ Hinoki Kyoto, đá ngọc trai Hamaguri & Nachi, đầy đủ luật Ko/Superko, bản đồ Lãnh Thổ và tính đất Trung Quốc.',
    taglineEn:
      'Kyoto Hinoki Go across 9x9, 13x13, and 19x19 boards with Ko/Superko, Territory overlay, and Chinese Area Scoring.',
    taglineJa: '京都ヒノキ盤と蛤碁石で9路・13路・19路囲碁。',
    heroBanner: '/minigames/go/hero-banner.webp',
    trophyIcon: '/minigames/go/hero-banner.webp',
    liveBadgeVi: 'Kyoto 9x9-19x19',
    liveBadgeEn: 'Kyoto 9x9-19x19',
    liveBadgeJa: '京都 9-19路',
    accentTone: 'violet',
    playerRangeVi: '2 người',
    featureChipsVi: ['9x9 · 13x13 · 19x19', 'Luật Ko & Superko', 'Tính Đất Komi'],
    supportsSolo: true,
    supportsOnline: true,
    supportsBossRaid: false,
    supportsLeaderboard: true,
    requiresAuth: false,
  },
] as const;

export const PUBLIC_MINIGAME_CATALOG: readonly MiniGameCatalogEntry[] =
  MINIGAME_CATALOG.filter((entry) => !entry.requiresAuth);

export const PUBLIC_MINIGAME_SLUGS: readonly MiniGameSlug[] =
  PUBLIC_MINIGAME_CATALOG.map((entry) => entry.slug);

export const AUTH_REQUIRED_MINIGAME_SLUGS: readonly MiniGameSlug[] =
  MINIGAME_CATALOG.filter((entry) => entry.requiresAuth).map(
    (entry) => entry.slug,
  );

export function isAuthRequiredMiniGame(slug: MiniGameSlug): boolean {
  return MINIGAME_BY_SLUG[slug].requiresAuth;
}

export function getVisibleMiniGameCatalog(
  isAuthenticated: boolean,
): readonly MiniGameCatalogEntry[] {
  return isAuthenticated ? MINIGAME_CATALOG : PUBLIC_MINIGAME_CATALOG;
}

export const MINIGAME_BY_SLUG: Record<MiniGameSlug, MiniGameCatalogEntry> = {
  monopoly: MINIGAME_CATALOG[0],
  gunny: MINIGAME_CATALOG[1],
  uno: MINIGAME_CATALOG[2],
  kittens: MINIGAME_CATALOG[3],
  bomber: MINIGAME_CATALOG[4],
  ludo: MINIGAME_CATALOG[5],
  baucua: MINIGAME_CATALOG[6],
  skygarden: MINIGAME_CATALOG[7],
  chess: MINIGAME_CATALOG[8],
  xiangqi: MINIGAME_CATALOG[9],
  domino: MINIGAME_CATALOG[10],
  go: MINIGAME_CATALOG[11],
};

export function isValidMiniGameSlug(raw: unknown): raw is MiniGameSlug {
  return (
    raw === 'monopoly' ||
    raw === 'gunny' ||
    raw === 'uno' ||
    raw === 'kittens' ||
    raw === 'bomber' ||
    raw === 'ludo' ||
    raw === 'baucua' ||
    raw === 'skygarden' ||
    raw === 'chess' ||
    raw === 'xiangqi' ||
    raw === 'domino' ||
    raw === 'go'
  );
}

export function isValidMiniGameHubTab(raw: unknown): raw is MiniGameHubTab {
  return raw === 'lobby' || raw === 'leaderboard' || raw === 'rules';
}

export interface NormalizedMiniGameSearch {
  game: MiniGameSlug;
  room?: string;
  tab?: MiniGameHubTab;
}

export interface ResolvedArcadeHomeSearch {
  selectedGame: MiniGameSlug | null;
  room?: string;
  tab?: MiniGameHubTab;
}

/**
 * Resolves Arcade Home (`/`) & `/mini-game` query parameters for the Catalog-First UX:
 * - No `?game=` and no `?room=` -> `selectedGame: null` (clean 6-game Catalog Home).
 * - Legacy `?room=CODE` without `?game=` -> `selectedGame: 'monopoly'` (backward compatible room invites).
 * - Explicit `?game=<slug>` -> `selectedGame: <slug>` (dedicated single-game view).
 */
export function resolveArcadeHomeSearch(
  search: Record<string, unknown>,
): ResolvedArcadeHomeSearch {
  const rawGame =
    typeof search.game === 'string' ? search.game.trim().toLowerCase() : '';
  const explicitGame = isValidMiniGameSlug(rawGame) ? rawGame : null;

  const rawRoom = typeof search.room === 'string' ? search.room.trim() : '';
  const room = rawRoom ? rawRoom.toUpperCase() : undefined;

  const rawTab =
    typeof search.tab === 'string' ? search.tab.trim().toLowerCase() : '';
  const tab = isValidMiniGameHubTab(rawTab) ? rawTab : undefined;

  const selectedGame: MiniGameSlug | null =
    explicitGame ?? (room ? 'monopoly' : null);

  return { selectedGame, room, tab };
}

/**
 * Normalizes `/mini-game` query parameters with strict backward compatibility:
 * - `?room=CODE` without `game` defaults to `monopoly`.
 * - `?game=gunny&room=CODE`, `?game=uno&room=CODE`, and `?game=kittens&room=CODE` route straight into room join.
 * - Unknown/empty `game` values safely fall back to `monopoly`.
 */
export function resolveMiniGameSearch(
  search: Record<string, unknown>,
): NormalizedMiniGameSearch {
  const rawGame =
    typeof search.game === 'string' ? search.game.trim().toLowerCase() : '';
  const game: MiniGameSlug = isValidMiniGameSlug(rawGame)
    ? rawGame
    : 'monopoly';

  const rawRoom = typeof search.room === 'string' ? search.room.trim() : '';
  const room = rawRoom ? rawRoom.toUpperCase() : undefined;

  const rawTab =
    typeof search.tab === 'string' ? search.tab.trim().toLowerCase() : '';
  const tab = isValidMiniGameHubTab(rawTab) ? rawTab : undefined;

  return { game, room, tab };
}

export function buildMiniGameShareUrl(
  origin: string,
  game: MiniGameSlug,
  roomCode?: string,
): string {
  const base = origin.replace(/\/+$/, '');
  const params = new URLSearchParams();
  params.set('game', game);
  if (roomCode && roomCode.trim()) {
    params.set('room', roomCode.trim().toUpperCase());
  }
  const qs = params.toString();
  return `${base}/?${qs}`;
}
