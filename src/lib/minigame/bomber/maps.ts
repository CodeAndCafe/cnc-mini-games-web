import {
  BOMBER_BACKDROP_FILES,
  resolveBomberAssetUrl,
} from '@/lib/minigame/bomber/characters';
import {
  type BomberMapId,
  type BomberTileKind,
  BOMBER_COLS,
  BOMBER_ROWS,
  tileIndex,
} from '@/lib/minigame/bomber/types';

export interface BomberMapPalette {
  bgHex: string;
  floorA: string;
  floorB: string;
  wallTop: string;
  wallSide: string;
  brickTop: string;
  brickTrim: string;
  accentHex: string;
  ambientGlow: string;
}

export interface BomberMapSpec {
  id: BomberMapId;
  nameVi: string;
  subtitleVi: string;
  mechanicTagVi: string;
  backdropUrl: string;
  palette: BomberMapPalette;
  layout: readonly string[];
  crateFillRatio: number;
  hasLavaCycle?: boolean;
  hasLaserCycle?: boolean;
  torchlightRadius?: number;
}

const CHAR_TO_TILE: Record<string, BomberTileKind> = {
  '#': 'wall',
  '.': 'empty',
  'B': 'brick',
  'O': 'barrel',
  'I': 'ice',
  '^': 'conveyor_u',
  'v': 'conveyor_d',
  '<': 'conveyor_l',
  '>': 'conveyor_r',
  'A': 'portal_a',
  'P': 'portal_b',
  'C': 'cracked',
  'L': 'lava',
  'V': 'lava_vent',
  'S': 'switch',
  'G': 'gate',
  'M': 'mine',
  'U': 'bush',
  '1': 'oneway_u',
  '2': 'oneway_d',
  '3': 'oneway_l',
  '4': 'oneway_r',
  'H': 'laser_h',
  'X': 'laser_v',
};

export function parseBomberLayout(
  rows: readonly string[],
): BomberTileKind[] {
  const grid: BomberTileKind[] = new Array(BOMBER_COLS * BOMBER_ROWS).fill(
    'empty',
  );
  for (let r = 0; r < BOMBER_ROWS; r += 1) {
    const line = rows[r] ?? '';
    for (let c = 0; c < BOMBER_COLS; c += 1) {
      const ch = line[c] ?? '.';
      grid[tileIndex(c, r)] = CHAR_TO_TILE[ch] ?? 'empty';
    }
  }
  return grid;
}

export const ARENA_SPAWN_POINTS: ReadonlyArray<{ col: number; row: number }> = [
  { col: 1, row: 1 },
  { col: BOMBER_COLS - 2, row: BOMBER_ROWS - 2 },
  { col: BOMBER_COLS - 2, row: 1 },
  { col: 1, row: BOMBER_ROWS - 2 },
];

export function isSpawnSafeCell(col: number, row: number): boolean {
  for (const sp of ARENA_SPAWN_POINTS) {
    const dist = Math.abs(col - sp.col) + Math.abs(row - sp.row);
    if (dist <= 1) return true;
  }
  return false;
}

export const BOMBER_MAPS: Record<BomberMapId, BomberMapSpec> = {
  cafe_plaza: {
    id: 'cafe_plaza',
    nameVi: 'Quán Cà Phê Phố Cổ',
    subtitleVi: 'Thùng dầu nổ lan 3x3 & gạch cổ điển',
    mechanicTagVi: 'Thùng Dầu 3x3',
    backdropUrl: resolveBomberAssetUrl(BOMBER_BACKDROP_FILES.cafe_plaza),
    palette: {
      bgHex: '#1c1917',
      floorA: '#3f352c',
      floorB: '#352c24',
      wallTop: '#78716c',
      wallSide: '#44403c',
      brickTop: '#b45309',
      brickTrim: '#78350f',
      accentHex: '#f59e0b',
      ambientGlow: 'rgba(245, 158, 11, 0.14)',
    },
    crateFillRatio: 0.48,
    layout: [
      '###############',
      '#..B..O.O..B..#',
      '#.#B#.#.#.#B#.#',
      '#BB..B...B..BB#',
      '#.#.#.O.O.#.#.#',
      '#..B..B.B..B..#',
      '#.#.#.O.O.#.#.#',
      '#BB..B...B..BB#',
      '#.#B#.#.#.#B#.#',
      '#..B..O.O..B..#',
      '###############',
    ],
  },
  ice_cavern: {
    id: 'ice_cavern',
    nameVi: 'Hang Băng Bắc Cực',
    subtitleVi: 'Sàn băng trơn trượt & bom trượt cực nhanh',
    mechanicTagVi: 'Sàn Băng Trơn',
    backdropUrl: resolveBomberAssetUrl(BOMBER_BACKDROP_FILES.ice_cavern),
    palette: {
      bgHex: '#0c192c',
      floorA: '#1e3a5f',
      floorB: '#172e4c',
      wallTop: '#93c5fd',
      wallSide: '#3b82f6',
      brickTop: '#38bdf8',
      brickTrim: '#0369a1',
      accentHex: '#38bdf8',
      ambientGlow: 'rgba(56, 189, 248, 0.18)',
    },
    crateFillRatio: 0.44,
    layout: [
      '###############',
      '#..I.IBBBI.I..#',
      '#.#I#I#I#I#I#.#',
      '#..IIIIIIIII..#',
      '#.#I#B#I#B#I#.#',
      '#BIII..O..IIIB#',
      '#.#I#B#I#B#I#.#',
      '#..IIIIIIIII..#',
      '#.#I#I#I#I#I#.#',
      '#..I.IBBBI.I..#',
      '###############',
    ],
  },
  conveyor_factory: {
    id: 'conveyor_factory',
    nameVi: 'Nhà Máy Băng Chuyền',
    subtitleVi: 'Băng chuyền đẩy bom & công tắc mở cổng laser',
    mechanicTagVi: 'Băng Chuyền',
    backdropUrl: resolveBomberAssetUrl(BOMBER_BACKDROP_FILES.conveyor_factory),
    palette: {
      bgHex: '#18181b',
      floorA: '#27272a',
      floorB: '#1f1f23',
      wallTop: '#71717a',
      wallSide: '#3f3f46',
      brickTop: '#ca8a04',
      brickTrim: '#854d0e',
      accentHex: '#eab308',
      ambientGlow: 'rgba(234, 179, 8, 0.15)',
    },
    crateFillRatio: 0.42,
    layout: [
      '###############',
      '#..B>>>>>>>B..#',
      '#.#^#B#.#B#v#.#',
      '#..^..S.G..v..#',
      '#.#^#.#O#.#v#.#',
      '#..^..B.B..v..#',
      '#.#^#.#O#.#v#.#',
      '#..^..G.S..v..#',
      '#.#^#B#.#B#v#.#',
      '#..B<<<<<<<B..#',
      '###############',
    ],
  },
  portal_lab: {
    id: 'portal_lab',
    nameVi: 'Phòng Thí Nghiệm Cổng Dịch Chuyển',
    subtitleVi: 'Cổng A <-> B dịch chuyển người chơi & bom đá',
    mechanicTagVi: 'Cổng Dịch Chuyển',
    backdropUrl: resolveBomberAssetUrl(BOMBER_BACKDROP_FILES.portal_lab),
    palette: {
      bgHex: '#130f26',
      floorA: '#251e45',
      floorB: '#1d1738',
      wallTop: '#a78bfa',
      wallSide: '#5b21b6',
      brickTop: '#8b5cf6',
      brickTrim: '#4c1d95',
      accentHex: '#c084fc',
      ambientGlow: 'rgba(168, 85, 247, 0.18)',
    },
    crateFillRatio: 0.44,
    layout: [
      '###############',
      '#..B..A.B..B..#',
      '#.#B#.#.#.#B#.#',
      '#..B..B.B..B..#',
      '#.#.#B#O#B#.#.#',
      '#..A..B.B..P..#',
      '#.#.#B#O#B#.#.#',
      '#..B..B.B..B..#',
      '#.#B#.#.#.#B#.#',
      '#..B..B.P..B..#',
      '###############',
    ],
  },
  lava_forge: {
    id: 'lava_forge',
    nameVi: 'Hầm Mỏ Dung Nham',
    subtitleVi: 'Sàn nứt sập thành dung nham & mạch phun định kỳ',
    mechanicTagVi: 'Dung Nham',
    backdropUrl: resolveBomberAssetUrl(BOMBER_BACKDROP_FILES.lava_forge),
    palette: {
      bgHex: '#1c0a0a',
      floorA: '#3b1c1a',
      floorB: '#2d1413',
      wallTop: '#991b1b',
      wallSide: '#450a0a',
      brickTop: '#ea580c',
      brickTrim: '#7c2d12',
      accentHex: '#f97316',
      ambientGlow: 'rgba(249, 115, 22, 0.2)',
    },
    crateFillRatio: 0.4,
    hasLavaCycle: true,
    layout: [
      '###############',
      '#..B.C.V.C.B..#',
      '#.#C#.#.#.#C#.#',
      '#..C.B.O.B.C..#',
      '#.#.#C#L#C#.#.#',
      '#..V.B.C.B.V..#',
      '#.#.#C#L#C#.#.#',
      '#..C.B.O.B.C..#',
      '#.#C#.#.#.#C#.#',
      '#..B.C.V.C.B..#',
      '###############',
    ],
  },
  neon_cyber: {
    id: 'neon_cyber',
    nameVi: 'Thành Phố Neon Cyberpunk',
    subtitleVi: 'Tổng hợp Cổng, Băng Chuyền, Băng & Tia Laser',
    mechanicTagVi: 'Đa Cơ Chế',
    backdropUrl: resolveBomberAssetUrl(BOMBER_BACKDROP_FILES.neon_cyber),
    palette: {
      bgHex: '#090d1a',
      floorA: '#131b31',
      floorB: '#0f1629',
      wallTop: '#06b6d4',
      wallSide: '#164e63',
      brickTop: '#ec4899',
      brickTrim: '#831843',
      accentHex: '#22d3ee',
      ambientGlow: 'rgba(34, 211, 238, 0.2)',
    },
    crateFillRatio: 0.4,
    hasLaserCycle: true,
    layout: [
      '###############',
      '#..I.A.B.P.I..#',
      '#.#>#.#.#.#<#.#',
      '#..B.O.H.O.B..#',
      '#.#I#.#B#.#I#.#',
      '#..B.S.B.S.B..#',
      '#.#I#.#B#.#I#.#',
      '#..B.O.H.O.B..#',
      '#.#>#.#.#.#<#.#',
      '#..I.P.B.A.I..#',
      '###############',
    ],
  },
  server_404: {
    id: 'server_404',
    nameVi: 'Phòng Server 404',
    subtitleVi: 'Đấu trường bí mật "Fix Bug 3 Giờ Sáng"',
    mechanicTagVi: 'Bí Mật 404',
    backdropUrl: resolveBomberAssetUrl(BOMBER_BACKDROP_FILES.server_404),
    palette: {
      bgHex: '#030f0a',
      floorA: '#082016',
      floorB: '#061811',
      wallTop: '#10b981',
      wallSide: '#064e3b',
      brickTop: '#059669',
      brickTrim: '#022c22',
      accentHex: '#34d399',
      ambientGlow: 'rgba(52, 211, 153, 0.22)',
    },
    crateFillRatio: 0.44,
    hasLaserCycle: true,
    layout: [
      '###############',
      '#..B.A.O.P.B..#',
      '#.#B#.#H#.#B#.#',
      '#..B..B.B..B..#',
      '#.#>#B#O#B#<#.#',
      '#..B..B.B..B..#',
      '#.#>#B#O#B#<#.#',
      '#..B..B.B..B..#',
      '#.#B#.#H#.#B#.#',
      '#..B.P.O.A.B..#',
      '###############',
    ],
  },
};

export const BOMBER_MAP_LIST: readonly BomberMapSpec[] = [
  BOMBER_MAPS.cafe_plaza,
  BOMBER_MAPS.ice_cavern,
  BOMBER_MAPS.conveyor_factory,
  BOMBER_MAPS.portal_lab,
  BOMBER_MAPS.lava_forge,
  BOMBER_MAPS.neon_cyber,
  BOMBER_MAPS.server_404,
];

export function isValidBomberMapId(raw: unknown): raw is BomberMapId {
  return typeof raw === 'string' && raw in BOMBER_MAPS;
}
