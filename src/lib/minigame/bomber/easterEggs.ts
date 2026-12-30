import type { BomberEasterEggId } from '@/lib/minigame/bomber/types';

export interface BomberEasterEggSpec {
  id: BomberEasterEggId;
  code: string;
  titleVi: string;
  hintVi: string;
  storyVi: string;
  effectVi: string;
  badgeText: string;
  accentHex: string;
  bonusPoints: number;
}

export const BOMBER_EASTER_EGGS: readonly BomberEasterEggSpec[] = [
  {
    id: 'konami_gold',
    code: 'EE-01',
    titleVi: 'Mật Mã Bất Tử Konami',
    hintVi: 'Lên, Lên, Xuống, Xuống... công thức huyền thoại của mọi game thủ.',
    storyVi:
      'Bạn đã triệu hồi sức mạnh cổ điển bằng tổ hợp phím ↑↑↓↓←→←→BA ngay tại sảnh hoặc trong trận!',
    effectVi: 'Mở khóa skin Golden Bomber, tia nổ cầu vồng và +1.000 điểm.',
    badgeText: 'GOLD',
    accentHex: '#eab308',
    bonusPoints: 1000,
  },
  {
    id: 'dont_press_red',
    code: 'EE-02',
    titleVi: 'Đừng Bấm Quả Bom Đỏ!',
    hintVi: 'Biểu tượng quả bom ở đầu sảnh Đặt Boom trông rất đáng nghi...',
    storyVi:
      'Dù đã cảnh báo 6 lần nhưng bạn vẫn bấm quả bom ở Sảnh đủ 7 phát cho tới khi nổ pháo giấy!',
    effectVi:
      'Pháo giấy nổ tung màn hình và hé mở cánh cổng Màn Bí Mật #11 (Server 404)!',
    badgeText: 'BOOM',
    accentHex: '#ef4444',
    bonusPoints: 500,
  },
  {
    id: 'phin_coffee_rush',
    code: 'EE-03',
    titleVi: 'Phin Cà Phê Tăng Tốc',
    hintVi:
      'Quán Cà Phê Phố Cổ (Màn 1) giấu một chiếc thùng tỏa khói thơm nồng.',
    storyVi:
      'Hớp một ngụm cà phê phin đậm đặc của Code & Cafe giúp nhịp tim tăng vọt và bước chạy siêu tốc!',
    effectVi:
      'Kích hoạt Caffeine Rush tăng tốc tối đa trong 8 giây kèm hiệu ứng hạt cà phê.',
    badgeText: 'CAFE',
    accentHex: '#b45309',
    bonusPoints: 750,
  },
  {
    id: 'rubber_duck',
    code: 'EE-04',
    titleVi: 'Vịt Cao Su Debug Hộ Mệnh',
    hintVi: 'Lập trình viên luôn cần một chú vịt vàng ẩn trong các màn 2, 4, 7.',
    storyVi:
      'Chú Vịt Cao Su huyền thoại bơi theo sau bạn, kêu "Quác!" mỗi khi đặt bom và sẵn sàng đỡ đạn!',
    effectVi:
      'Triệu hồi Vịt Cao Su đi theo bạn và tự hy sinh để chặn 1 đòn chí mạng.',
    badgeText: 'DUCK',
    accentHex: '#facc15',
    bonusPoints: 800,
  },
  {
    id: 'exploding_kitten_bomb',
    code: 'EE-05',
    titleVi: 'Quả Bom Mèo Nổ Đại Chiến',
    hintVi:
      'Khu rừng nấm Màn 6 có tiếng "Meow!" kỳ lạ phát ra từ một chiếc hộp.',
    storyVi:
      'Chú Mèo Nổ từ sảnh bài đối diện lạc sang đấu trường Bom và hóa thành quả bom phát sáng hình dấu chân!',
    effectVi:
      'Quả bom kế tiếp biến thành Mèo Nổ phát tiếng Meow và bung pháo hoa dấu chân rộng hơn.',
    badgeText: 'MEOW',
    accentHex: '#f97316',
    bonusPoints: 900,
  },
  {
    id: 'uno_reverse_panic',
    code: 'EE-06',
    titleVi: 'Thẻ Đảo Chiều UNO!',
    hintVi:
      'Tìm lá bài hai mũi tên giấu trong Nhà Máy (Màn 3) hoặc Đấu Trường Laser (Màn 8).',
    storyVi:
      'Vừa rút lá UNO Reverse ra, toàn bộ quái vật trên bản đồ lập tức hoảng loạn quay đầu bỏ chạy!',
    effectVi: 'Khiến toàn bộ kẻ địch hoảng sợ bỏ chạy khỏi bạn trong 6 giây.',
    badgeText: 'UNO',
    accentHex: '#e11d48',
    bonusPoints: 900,
  },
  {
    id: 'monopoly_jackpot',
    code: 'EE-07',
    titleVi: 'Qua Ô Bắt Đầu +200.000Đ!',
    hintVi:
      'Một chiếc hộp Cơ Hội mạ vàng xuất hiện lén lút ở các màn 1, 5 và 9.',
    storyVi:
      'Ngân Hàng Tỷ Phú gửi tặng phần thưởng đột xuất: "Qua ô Bắt Đầu +200.000Đ!" kèm lá chắn vàng.',
    effectVi: 'Cộng ngay +2.000 điểm và tặng Khiên Vàng bảo vệ miễn phí.',
    badgeText: '200K',
    accentHex: '#10b981',
    bonusPoints: 2000,
  },
  {
    id: 'gunny_chicken_toss',
    code: 'EE-08',
    titleVi: 'Pháo Gà Gunny II Bay Cầu Vồng',
    hintVi:
      'Dùng Găng Ném Bom (F/Shift) hoặc mở rương bí mật ở Thành Phố Neon Màn 9.',
    storyVi:
      'Quả bom bay theo quỹ đạo cầu vồng chuẩn chỉnh như một cú bắn góc 65 độ từ Gunny II: Huyền Thoại Gà!',
    effectVi:
      'Ném quả bom Gà Giận Dữ bay vượt tường kèm hiệu ứng cầu vồng và +800 điểm.',
    badgeText: 'GULU',
    accentHex: '#0284c7',
    bonusPoints: 800,
  },
  {
    id: 'domino_oppenheimer',
    code: 'EE-09',
    titleVi: 'Hiệu Ứng Domino 5+ Liên Hoàn',
    hintVi:
      'Xếp bom gần thùng dầu và kích hoạt một chuỗi nổ dây chuyền từ 5 quả trở lên.',
    storyVi:
      'Cả đấu trường rung chuyển chậm lại trong khoảnh khắc 5 vụ nổ liên tiếp thổi bay mọi thứ!',
    effectVi:
      'Hiệu ứng slow-mo hitstop, rung màn hình cực đại và nhân điểm chuỗi nổ +1.200 điểm.',
    badgeText: 'x5+',
    accentHex: '#f59e0b',
    bonusPoints: 1200,
  },
  {
    id: 'portal_trickshot',
    code: 'EE-10',
    titleVi: 'Thinking With Portals!',
    hintVi:
      'Đá một quả bom lướt xuyên qua Cổng Dịch Chuyển để tiêu diệt kẻ địch bên kia.',
    storyVi:
      'Một cú đá bom xuyên không gian chuẩn vật lý cổng dịch chuyển khiến đối thủ không kịp trở tay!',
    effectVi: 'Ghi nhận cú hạ gục xuyên cổng và thưởng nóng +1.500 điểm.',
    badgeText: 'PORT',
    accentHex: '#8b5cf6',
    bonusPoints: 1500,
  },
  {
    id: 'afk_coffee_nap',
    code: 'EE-11',
    titleVi: 'Giấc Ngủ Trưa Quán Cà Phê',
    hintVi:
      'Đôi khi đứng yên hoàn toàn 15 giây giữa trận lại thấy điều bất ngờ...',
    storyVi:
      'Thấy bạn đứng im 15 giây, Bomber thản nhiên nhấp ngụm cà phê ngủ gật Zzz... trong lúc chú vịt nhỏ lon ton đi ngang!',
    effectVi: 'Hoạt ảnh ngủ gật Zzz dễ thương kèm phần thưởng thư giãn +300 điểm.',
    badgeText: 'ZZZ',
    accentHex: '#6366f1',
    bonusPoints: 300,
  },
  {
    id: 'self_deploy_friday',
    code: 'EE-12',
    titleVi: 'Deploy Chiều Thứ 6',
    hintVi: 'Đừng bao giờ tự ăn bom của chính mình... nhất là đủ 3 lần.',
    storyVi:
      'Tự tay kích nổ bản thân 3 lần giống hệt cảm giác đẩy code lên production lúc 17h59 chiều thứ 6!',
    effectVi: 'Mở khóa danh hiệu hài hước và bia mộ "Deploy Thứ 6".',
    badgeText: 'FRI',
    accentHex: '#be123c',
    bonusPoints: 404,
  },
] as const;

export const BOMBER_EASTER_EGG_BY_ID: Record<
  BomberEasterEggId,
  BomberEasterEggSpec
> = BOMBER_EASTER_EGGS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<BomberEasterEggId, BomberEasterEggSpec>,
);

export const KONAMI_SEQUENCE: readonly string[] = [
  'ArrowUp',
  'ArrowUp',
  'ArrowDown',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'ArrowLeft',
  'ArrowRight',
  'b',
  'a',
];

export const BOMBER_EGGS_STORAGE_KEY = 'cnc_mg_bomber_eggs_v1';
export const BOMBER_PROGRESS_STORAGE_KEY = 'cnc_mg_bomber_progress_v1';

export interface BomberEggProgress {
  unlocked: BomberEasterEggId[];
  selfKills: number;
  bugShards: number;
  stage11DirectUnlock: boolean;
}

export interface BomberCampaignProgress {
  highestUnlockedStage: number;
  stageStars: Record<number, number>;
  freeMode: boolean;
}

const DEFAULT_EGG_PROGRESS: BomberEggProgress = {
  unlocked: [],
  selfKills: 0,
  bugShards: 0,
  stage11DirectUnlock: false,
};

const DEFAULT_CAMPAIGN_PROGRESS: BomberCampaignProgress = {
  highestUnlockedStage: 1,
  stageStars: {},
  freeMode: false,
};

export function readBomberEggProgress(): BomberEggProgress {
  if (typeof window === 'undefined') return { ...DEFAULT_EGG_PROGRESS };
  try {
    const raw = window.localStorage.getItem(BOMBER_EGGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_EGG_PROGRESS };
    const parsed = JSON.parse(raw) as Partial<BomberEggProgress>;
    const unlocked = Array.isArray(parsed.unlocked)
      ? parsed.unlocked.filter(
          (id): id is BomberEasterEggId =>
            typeof id === 'string' && id in BOMBER_EASTER_EGG_BY_ID,
        )
      : [];
    return {
      unlocked: Array.from(new Set(unlocked)),
      selfKills:
        typeof parsed.selfKills === 'number' && parsed.selfKills >= 0
          ? Math.floor(parsed.selfKills)
          : 0,
      bugShards:
        typeof parsed.bugShards === 'number' && parsed.bugShards >= 0
          ? Math.floor(parsed.bugShards)
          : 0,
      stage11DirectUnlock: Boolean(parsed.stage11DirectUnlock),
    };
  } catch {
    return { ...DEFAULT_EGG_PROGRESS };
  }
}

function writeBomberEggProgress(next: BomberEggProgress): BomberEggProgress {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(
        BOMBER_EGGS_STORAGE_KEY,
        JSON.stringify(next),
      );
    } catch {
      // Ignore storage quota errors
    }
  }
  return next;
}

export function isStage11Unlocked(progress: BomberEggProgress): boolean {
  return (
    progress.stage11DirectUnlock ||
    progress.bugShards >= 3 ||
    progress.unlocked.includes('dont_press_red') ||
    progress.unlocked.length >= 4
  );
}

export function unlockBomberEgg(eggId: BomberEasterEggId): {
  progress: BomberEggProgress;
  newlyUnlocked: boolean;
} {
  const prev = readBomberEggProgress();
  if (prev.unlocked.includes(eggId)) {
    return { progress: prev, newlyUnlocked: false };
  }
  const next: BomberEggProgress = {
    ...prev,
    unlocked: [...prev.unlocked, eggId],
    stage11DirectUnlock:
      prev.stage11DirectUnlock || eggId === 'dont_press_red',
  };
  writeBomberEggProgress(next);
  return { progress: next, newlyUnlocked: true };
}

export function unlockStage11Direct(): BomberEggProgress {
  const prev = readBomberEggProgress();
  if (prev.stage11DirectUnlock) return prev;
  return writeBomberEggProgress({ ...prev, stage11DirectUnlock: true });
}

export function recordBugShardFound(count = 1): BomberEggProgress {
  const prev = readBomberEggProgress();
  const nextShards = Math.min(3, prev.bugShards + Math.max(1, count));
  return writeBomberEggProgress({ ...prev, bugShards: nextShards });
}

export function incrementSelfKillCount(): {
  progress: BomberEggProgress;
  triggeredFridayEgg: boolean;
} {
  const prev = readBomberEggProgress();
  const nextKills = prev.selfKills + 1;
  const shouldUnlock =
    nextKills >= 3 && !prev.unlocked.includes('self_deploy_friday');
  const next: BomberEggProgress = {
    ...prev,
    selfKills: nextKills,
    unlocked: shouldUnlock
      ? [...prev.unlocked, 'self_deploy_friday']
      : prev.unlocked,
  };
  writeBomberEggProgress(next);
  return { progress: next, triggeredFridayEgg: shouldUnlock };
}

export function readBomberCampaignProgress(): BomberCampaignProgress {
  if (typeof window === 'undefined') return { ...DEFAULT_CAMPAIGN_PROGRESS };
  try {
    const raw = window.localStorage.getItem(BOMBER_PROGRESS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_CAMPAIGN_PROGRESS };
    const parsed = JSON.parse(raw) as Partial<BomberCampaignProgress>;
    return {
      highestUnlockedStage:
        typeof parsed.highestUnlockedStage === 'number'
          ? Math.max(1, Math.min(10, Math.floor(parsed.highestUnlockedStage)))
          : 1,
      stageStars:
        parsed.stageStars && typeof parsed.stageStars === 'object'
          ? { ...parsed.stageStars }
          : {},
      freeMode: Boolean(parsed.freeMode),
    };
  } catch {
    return { ...DEFAULT_CAMPAIGN_PROGRESS };
  }
}

export function recordStageClear(
  stageNumber: number,
  stars: number,
): BomberCampaignProgress {
  const prev = readBomberCampaignProgress();
  const clampedStars = Math.max(1, Math.min(3, Math.round(stars)));
  const prevStars = prev.stageStars[stageNumber] ?? 0;
  const nextUnlocked =
    stageNumber < 10
      ? Math.max(prev.highestUnlockedStage, stageNumber + 1)
      : prev.highestUnlockedStage;
  const next: BomberCampaignProgress = {
    ...prev,
    highestUnlockedStage: nextUnlocked,
    stageStars: {
      ...prev.stageStars,
      [stageNumber]: Math.max(prevStars, clampedStars),
    },
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(
        BOMBER_PROGRESS_STORAGE_KEY,
        JSON.stringify(next),
      );
    } catch {
      // Ignore storage errors
    }
  }
  return next;
}

export function setBomberFreeMode(freeMode: boolean): BomberCampaignProgress {
  const prev = readBomberCampaignProgress();
  const next: BomberCampaignProgress = { ...prev, freeMode };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(
        BOMBER_PROGRESS_STORAGE_KEY,
        JSON.stringify(next),
      );
    } catch {
      // Ignore storage errors
    }
  }
  return next;
}
