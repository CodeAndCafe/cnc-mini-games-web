import type {
  BomberCharacterId,
  BomberEasterEggId,
} from '@/lib/minigame/bomber/types';

export interface BomberCharacterSpec {
  id: BomberCharacterId;
  nameVi: string;
  titleVi: string;
  loreVi: string;
  perkVi: string;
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
