import type {
  BomberCharacterId,
  BomberEasterEggId,
  BomberEnemyKind,
  BomberMapId,
} from '@/lib/minigame/bomber/types';

export const BOMBER_ASSET_BASE = '/minigames/bomber';

export function resolveBomberAssetUrl(filename: string): string {
  const clean = filename.replace(/^\/+/, '');
  return `${BOMBER_ASSET_BASE}/${clean}`;
}

export const BOMBER_CHARACTER_SPRITE_FILES: Record<BomberCharacterId, string> = {
  classic: 'char_classic.webp',
  cyber: 'char_cyber.webp',
  ninja: 'char_ninja.webp',
  barista: 'char_barista.webp',
  golden: 'char_golden.webp',
  glitch: 'char_glitch.webp',
};

export const BOMBER_ENEMY_SPRITE_FILES: Record<BomberEnemyKind, string> = {
  slime: 'enemy_slime.webp',
  frost_slime: 'enemy_frost_slime.webp',
  ghost: 'enemy_ghost.webp',
  gremlin: 'enemy_gremlin.webp',
  knight: 'enemy_knight.webp',
  drone: 'enemy_drone.webp',
  hunter: 'enemy_hunter.webp',
  bug_red: 'enemy_bug_red.webp',
  mem_leak: 'enemy_mem_leak.webp',
  boss_golem: 'boss_golem.webp',
  boss_king: 'boss_king.webp',
  boss_friday: 'boss_friday.webp',
};

export const BOMBER_BACKDROP_FILES: Record<BomberMapId, string> = {
  cafe_plaza: 'bg_cafe_plaza.webp',
  ice_cavern: 'bg_ice_cavern.webp',
  conveyor_factory: 'bg_conveyor_factory.webp',
  portal_lab: 'bg_portal_lab.webp',
  lava_forge: 'bg_lava_forge.webp',
  neon_cyber: 'bg_neon_cyber.webp',
  server_404: 'bg_server_404.webp',
};

export const BOMBER_ALL_GRAPHIC_ASSET_FILES: readonly string[] = [
  ...Object.values(BOMBER_CHARACTER_SPRITE_FILES),
  ...Object.values(BOMBER_ENEMY_SPRITE_FILES),
  ...Object.values(BOMBER_BACKDROP_FILES),
];

export interface BomberCharacterSpec {
  id: BomberCharacterId;
  nameVi: string;
  titleVi: string;
  loreVi: string;
  perkVi: string;
  spriteUrl: string;
  helmetHex: string;
  bodyHex: string;
  visorHex: string;
  accentHex: string;
  bombTintHex: string;
  unlockRequirementVi?: string;
  unlockEggId?: BomberEasterEggId;
  requiresStage11?: boolean;
}

export const BOMBER_CHARACTERS: Record<BomberCharacterId, BomberCharacterSpec> =
  {
    classic: {
      id: 'classic',
      nameVi: 'Bomber Cổ Điển',
      titleVi: 'Chiến Binh Phố Cổ',
      loreVi:
        'Kế thừa phong cách đặt bom chuẩn mực với chiếc mũ trắng huyền thoại và khả năng luồn lách siêu mượt.',
      perkVi: 'Cân bằng tốc độ và tầm nổ chuẩn',
      spriteUrl: resolveBomberAssetUrl(BOMBER_CHARACTER_SPRITE_FILES.classic),
      helmetHex: '#f8fafc',
      bodyHex: '#2563eb',
      visorHex: '#fbbf24',
      accentHex: '#ef4444',
      bombTintHex: '#1e293b',
    },
    cyber: {
      id: 'cyber',
      nameVi: 'Cyber Neon',
      titleVi: 'Kỹ Sư Điện Từ',
      loreVi:
        'Trang bị kính quang học đọc tia laser và bộ khuếch đại sóng xung kích từ Thành Phố Neon.',
      perkVi: 'Hiệu ứng nổ quang điện sắc nét',
      spriteUrl: resolveBomberAssetUrl(BOMBER_CHARACTER_SPRITE_FILES.cyber),
      helmetHex: '#0f172a',
      bodyHex: '#06b6d4',
      visorHex: '#38bdf8',
      accentHex: '#e879f9',
      bombTintHex: '#0e7490',
    },
    ninja: {
      id: 'ninja',
      nameVi: 'Ninja Bóng Đêm',
      titleVi: 'Thích Khách Thầm Lặng',
      loreVi:
        'Di chuyển nhẹ như gió qua rừng nấm và các lối đi một chiều, bậc thầy đá bom xuyên cổng.',
      perkVi: 'Phong cách lướt băng và đá bom cực chất',
      spriteUrl: resolveBomberAssetUrl(BOMBER_CHARACTER_SPRITE_FILES.ninja),
      helmetHex: '#1e1b4b',
      bodyHex: '#4338ca',
      visorHex: '#f43f5e',
      accentHex: '#fb7185',
      bombTintHex: '#312e81',
    },
    barista: {
      id: 'barista',
      nameVi: 'Barista Phin Lửa',
      titleVi: 'Nghệ Nhân Code & Cafe',
      loreVi:
        'Pha một ly cà phê sữa đá đậm đặc trước mỗi trận đấu, cực kỳ nhạy bén với rương Phin Cà Phê bí mật.',
      perkVi: 'Tăng tỷ lệ bắt gặp hương cà phê ở Màn 1',
      spriteUrl: resolveBomberAssetUrl(BOMBER_CHARACTER_SPRITE_FILES.barista),
      helmetHex: '#78350f',
      bodyHex: '#d97706',
      visorHex: '#fef3c7',
      accentHex: '#10b981',
      bombTintHex: '#451a03',
    },
    golden: {
      id: 'golden',
      nameVi: 'Golden Bomber',
      titleVi: 'Huyền Thoại Konami',
      loreVi:
        'Skin vàng ròng chỉ thức tỉnh khi nhập mật mã bất tử cổ điển, tỏa hào quang cầu vồng mỗi lần kích nổ.',
      perkVi: 'Hiệu ứng tia nổ cầu vồng rực rỡ',
      spriteUrl: resolveBomberAssetUrl(BOMBER_CHARACTER_SPRITE_FILES.golden),
      helmetHex: '#fef08a',
      bodyHex: '#eab308',
      visorHex: '#ffffff',
      accentHex: '#f97316',
      bombTintHex: '#ca8a04',
      unlockRequirementVi: 'Mở khóa bằng Easter Egg Mã Bất Tử Konami',
      unlockEggId: 'konami_gold',
    },
    glitch: {
      id: 'glitch',
      nameVi: 'Glitch 404',
      titleVi: 'Pháp Sư Fix Bug 3h Sáng',
      loreVi:
        'Sinh ra từ Phòng Server 404 sau những đêm deploy chiều thứ 6, mang năng lượng ma trận xanh neon.',
      perkVi: 'Hào quang ma trận 404 độc bản',
      spriteUrl: resolveBomberAssetUrl(BOMBER_CHARACTER_SPRITE_FILES.glitch),
      helmetHex: '#052e16',
      bodyHex: '#10b981',
      visorHex: '#4ade80',
      accentHex: '#f43f5e',
      bombTintHex: '#064e3b',
      unlockRequirementVi: 'Mở khóa khi khám phá Màn Bí Mật #11 (Server 404)',
      requiresStage11: true,
    },
  };

export const BOMBER_CHARACTER_LIST: readonly BomberCharacterSpec[] = [
  BOMBER_CHARACTERS.classic,
  BOMBER_CHARACTERS.cyber,
  BOMBER_CHARACTERS.ninja,
  BOMBER_CHARACTERS.barista,
  BOMBER_CHARACTERS.golden,
  BOMBER_CHARACTERS.glitch,
];

export function isValidBomberCharacterId(
  raw: unknown,
): raw is BomberCharacterId {
  return (
    raw === 'classic' ||
    raw === 'cyber' ||
    raw === 'ninja' ||
    raw === 'barista' ||
    raw === 'golden' ||
    raw === 'glitch'
  );
}
