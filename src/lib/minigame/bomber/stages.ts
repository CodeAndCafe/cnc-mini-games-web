import type {
  BomberEnemyKind,
  BomberMapId,
  BomberPowerUpKind,
} from '@/lib/minigame/bomber/types';

export interface BomberStageEnemySpawn {
  kind: BomberEnemyKind;
  col: number;
  row: number;
}

export interface BomberStageSecretCrate {
  col: number;
  row: number;
  item: BomberPowerUpKind;
}

export interface BomberStageSpec {
  stageNumber: number;
  nameVi: string;
  subtitleVi: string;
  mechanicSummaryVi: string;
  mapId: BomberMapId;
  timeLimitSec: number;
  isSecret?: boolean;
  bossNameVi?: string;
  layout: readonly string[];
  enemies: readonly BomberStageEnemySpawn[];
  secretCrates: readonly BomberStageSecretCrate[];
  guaranteedPowerUps: readonly BomberPowerUpKind[];
  hasLavaCycle?: boolean;
  hasLaserCycle?: boolean;
  torchlightRadius?: number;
  tagServerCrates?: boolean;
}

export const BOMBER_STAGES: readonly BomberStageSpec[] = [
  {
    stageNumber: 1,
    nameVi: 'Màn 1 - Quán Cà Phê Phố Cổ',
    subtitleVi: 'Khởi động cùng Thùng Dầu Nổ Lan 3x3 & Phin Cà Phê bí mật',
    mechanicSummaryVi: 'Thùng Dầu 3x3 · Slime · Phin Cà Phê',
    mapId: 'cafe_plaza',
    timeLimitSec: 180,
    layout: [
      '###############',
      '#...B..O..B...#',
      '#.#B#.#.#.#B#.#',
      '#..B..B.B..B..#',
      '#.#.#O#B#O#.#.#',
      '#B..B..B..B..B#',
      '#.#.#O#B#O#.#.#',
      '#..B..B.B..B..#',
      '#.#B#.#.#.#B#.#',
      '#...B..O..B...#',
      '###############',
    ],
    enemies: [
      { kind: 'slime', col: 13, row: 1 },
      { kind: 'slime', col: 13, row: 9 },
      { kind: 'slime', col: 7, row: 5 },
      { kind: 'slime', col: 3, row: 9 },
    ],
    secretCrates: [
      { col: 4, row: 1, item: 'phin_coffee' },
      { col: 10, row: 9, item: 'monopoly_box' },
      { col: 10, row: 1, item: 'bug_shard' },
    ],
    guaranteedPowerUps: ['bomb', 'flame', 'speed', 'kick'],
  },
  {
    stageNumber: 2,
    nameVi: 'Màn 2 - Hang Băng Bắc Cực',
    subtitleVi: 'Sàn băng trơn lướt tốc độ & Bom Băng đóng băng quái',
    mechanicSummaryVi: 'Sàn Băng · Bom Băng · Frost Slime',
    mapId: 'ice_cavern',
    timeLimitSec: 180,
    layout: [
      '###############',
      '#..IBB.I.BBI..#',
      '#.#I#I#.#I#I#.#',
      '#..IIIIBIIII..#',
      '#.#I#.#O#.#I#.#',
      '#B.II.BIB.II.B#',
      '#.#I#.#O#.#I#.#',
      '#..IIIIBIIII..#',
      '#.#I#I#.#I#I#.#',
      '#..IBB.I.BBI..#',
      '###############',
    ],
    enemies: [
      { kind: 'frost_slime', col: 13, row: 1 },
      { kind: 'frost_slime', col: 13, row: 9 },
      { kind: 'frost_slime', col: 7, row: 5 },
      { kind: 'slime', col: 5, row: 9 },
      { kind: 'frost_slime', col: 11, row: 5 },
    ],
    secretCrates: [{ col: 4, row: 1, item: 'rubber_duck' }],
    guaranteedPowerUps: ['ice_bomb', 'kick', 'bomb', 'flame', 'speed'],
  },
  {
    stageNumber: 3,
    nameVi: 'Màn 3 - Nhà Máy Băng Chuyền',
    subtitleVi: 'Băng chuyền đẩy bom tự động, Công Tắc & Cổng Laser',
    mechanicSummaryVi: 'Băng Chuyền · Công Tắc · Cổng Laser',
    mapId: 'conveyor_factory',
    timeLimitSec: 190,
    layout: [
      '###############',
      '#..B>>>>>>>B..#',
      '#.#^#B#.#B#v#.#',
      '#..^..S.G..v..#',
      '#.#^#.#O#.#v#.#',
      '#..^.B.B.B.v..#',
      '#.#^#.#O#.#v#.#',
      '#..^..G.S..v..#',
      '#.#^#B#.#B#v#.#',
      '#..B<<<<<<<B..#',
      '###############',
    ],
    enemies: [
      { kind: 'slime', col: 13, row: 1 },
      { kind: 'gremlin', col: 13, row: 9 },
      { kind: 'slime', col: 7, row: 3 },
      { kind: 'gremlin', col: 7, row: 7 },
      { kind: 'frost_slime', col: 3, row: 9 },
    ],
    secretCrates: [{ col: 3, row: 1, item: 'uno_reverse' }],
    guaranteedPowerUps: ['bomb', 'flame', 'kick', 'shield', 'speed'],
  },
  {
    stageNumber: 4,
    nameVi: 'Màn 4 - Phòng Thí Nghiệm Cổng Dịch Chuyển',
    subtitleVi: 'Dịch chuyển người & bom đá xuyên cổng trước Bóng Ma xuyên tường',
    mechanicSummaryVi: 'Cổng A <-> B · Bóng Ma · Đá Bom',
    mapId: 'portal_lab',
    timeLimitSec: 190,
    layout: [
      '###############',
      '#..B..A.B..B..#',
      '#.#B#.#.#.#B#.#',
      '#..B.B...B.B..#',
      '#.#.#B#O#B#.#.#',
      '#..A..B.B..P..#',
      '#.#.#B#O#B#.#.#',
      '#..B.B...B.B..#',
      '#.#B#.#.#.#B#.#',
      '#..B..B.P..B..#',
      '###############',
    ],
    enemies: [
      { kind: 'ghost', col: 13, row: 1 },
      { kind: 'ghost', col: 13, row: 9 },
      { kind: 'slime', col: 9, row: 5 },
      { kind: 'ghost', col: 5, row: 9 },
      { kind: 'gremlin', col: 11, row: 3 },
    ],
    secretCrates: [
      { col: 3, row: 1, item: 'rubber_duck' },
      { col: 11, row: 9, item: 'bug_shard' },
    ],
    guaranteedPowerUps: ['kick', 'bomb', 'flame', 'speed', 'shield'],
  },
  {
    stageNumber: 5,
    nameVi: 'Màn 5 - Hầm Mỏ Dung Nham',
    subtitleVi: 'MID-BOSS: Golem Dung Nham (6 HP) · Sàn nứt & Mạch phun lửa',
    mechanicSummaryVi: 'MID-BOSS 6 HP · Sàn Nứt · Mạch Dung Nham',
    mapId: 'lava_forge',
    timeLimitSec: 210,
    bossNameVi: 'Golem Dung Nham',
    hasLavaCycle: true,
    layout: [
      '###############',
      '#..B.C.V.C.B..#',
      '#.#C#.#.#.#C#.#',
      '#..C.B.O.B.C..#',
      '#.#.#C...C#.#.#',
      '#..V...C...V..#',
      '#.#.#C...C#.#.#',
      '#..C.B.O.B.C..#',
      '#.#C#.#.#.#C#.#',
      '#..B.C.V.C.B..#',
      '###############',
    ],
    enemies: [
      { kind: 'boss_golem', col: 9, row: 5 },
      { kind: 'slime', col: 13, row: 1 },
      { kind: 'slime', col: 13, row: 9 },
    ],
    secretCrates: [{ col: 3, row: 1, item: 'monopoly_box' }],
    guaranteedPowerUps: ['bomb', 'flame', 'shield', 'speed', 'kick'],
  },
  {
    stageNumber: 6,
    nameVi: 'Màn 6 - Rừng Nấm Độc & Cạm Bẫy',
    subtitleVi: 'Bẫy mìn ẩn, Bụi rậm ẩn thân & Quỷ Đá Bom phản đòn',
    mechanicSummaryVi: 'Bẫy Mìn · Bụi Rậm · Quỷ Đá Bom',
    mapId: 'cafe_plaza',
    timeLimitSec: 200,
    layout: [
      '###############',
      '#..B.U.M.U.B..#',
      '#.#U#B#.#B#U#.#',
      '#..M.B.O.B.M..#',
      '#.#B#U#B#U#B#.#',
      '#..U.B.M.B.U..#',
      '#.#B#U#B#U#B#.#',
      '#..M.B.O.B.M..#',
      '#.#U#B#.#B#U#.#',
      '#..B.U.M.U.B..#',
      '###############',
    ],
    enemies: [
      { kind: 'gremlin', col: 13, row: 1 },
      { kind: 'gremlin', col: 13, row: 9 },
      { kind: 'gremlin', col: 7, row: 3 },
      { kind: 'ghost', col: 7, row: 7 },
      { kind: 'slime', col: 3, row: 9 },
    ],
    secretCrates: [{ col: 3, row: 1, item: 'kitten_bomb' }],
    guaranteedPowerUps: ['shield', 'bomb', 'flame', 'kick', 'remote'],
  },
  {
    stageNumber: 7,
    nameVi: 'Màn 7 - Lâu Đài Hiệp Sĩ Bóng Đêm',
    subtitleVi: 'Cửa một chiều, Hiệp Sĩ Khiên Sắt, Kích Nổ Từ Xa & ánh đuốc',
    mechanicSummaryVi: 'Hiệp Sĩ Khiên · Kích Nổ E · Đuốc Tối',
    mapId: 'portal_lab',
    timeLimitSec: 210,
    torchlightRadius: 4.8,
    layout: [
      '###############',
      '#..B..4.4..B..#',
      '#.#B#.#.#.#B#.#',
      '#..2.B.O.B.1..#',
      '#.#B#.#B#.#B#.#',
      '#..B..B.B..B..#',
      '#.#B#.#B#.#B#.#',
      '#..2.B.O.B.1..#',
      '#.#B#.#.#.#B#.#',
      '#..B..3.3..B..#',
      '###############',
    ],
    enemies: [
      { kind: 'knight', col: 13, row: 1 },
      { kind: 'knight', col: 13, row: 9 },
      { kind: 'knight', col: 9, row: 5 },
      { kind: 'ghost', col: 5, row: 9 },
      { kind: 'gremlin', col: 11, row: 5 },
    ],
    secretCrates: [
      { col: 3, row: 1, item: 'rubber_duck' },
      { col: 11, row: 9, item: 'bug_shard' },
    ],
    guaranteedPowerUps: ['remote', 'pierce', 'bomb', 'flame', 'shield'],
  },
  {
    stageNumber: 8,
    nameVi: 'Màn 8 - Đấu Trường Điện Từ & Laser',
    subtitleVi: 'Tia Laser quét theo chu kỳ, Công Tắc & Bom Xuyên Gạch',
    mechanicSummaryVi: 'Tia Laser · Bom Xuyên Gạch · Drone',
    mapId: 'neon_cyber',
    timeLimitSec: 210,
    hasLaserCycle: true,
    layout: [
      '###############',
      '#..B..H.H..B..#',
      '#.#B#.#.#.#B#.#',
      '#..X.B.S.B.X..#',
      '#.#.#B#G#B#.#.#',
      '#..B.O.B.O.B..#',
      '#.#.#B#G#B#.#.#',
      '#..X.B.S.B.X..#',
      '#.#B#.#.#.#B#.#',
      '#..B..H.H..B..#',
      '###############',
    ],
    enemies: [
      { kind: 'drone', col: 13, row: 1 },
      { kind: 'drone', col: 13, row: 9 },
      { kind: 'knight', col: 7, row: 5 },
      { kind: 'drone', col: 3, row: 9 },
      { kind: 'gremlin', col: 11, row: 5 },
    ],
    secretCrates: [{ col: 3, row: 1, item: 'uno_reverse' }],
    guaranteedPowerUps: ['pierce', 'bomb', 'flame', 'speed', 'shield'],
  },
  {
    stageNumber: 9,
    nameVi: 'Màn 9 - Thành Phố Neon Cyberpunk',
    subtitleVi: 'Tổng hợp Cổng, Băng Chuyền, Băng, Drone & Thợ Săn AI + Găng Ném',
    mechanicSummaryVi: 'Găng Ném F · Cổng + Băng · Hunter AI',
    mapId: 'neon_cyber',
    timeLimitSec: 220,
    hasLaserCycle: true,
    layout: [
      '###############',
      '#..I.A.B.P.I..#',
      '#.#>#B#.#B#<#.#',
      '#..B.O.H.O.B..#',
      '#.#I#.#B#.#I#.#',
      '#..B.S.B.S.B..#',
      '#.#I#.#B#.#I#.#',
      '#..B.O.H.O.B..#',
      '#.#>#B#.#B#<#.#',
      '#..I.P.B.A.I..#',
      '###############',
    ],
    enemies: [
      { kind: 'hunter', col: 13, row: 1 },
      { kind: 'hunter', col: 13, row: 9 },
      { kind: 'drone', col: 7, row: 5 },
      { kind: 'knight', col: 3, row: 9 },
      { kind: 'gremlin', col: 11, row: 5 },
    ],
    secretCrates: [
      { col: 7, row: 1, item: 'gunny_chicken' },
      { col: 7, row: 9, item: 'monopoly_box' },
    ],
    guaranteedPowerUps: ['throw', 'kick', 'pierce', 'bomb', 'flame', 'shield'],
  },
  {
    stageNumber: 10,
    nameVi: 'Màn 10 - Thành Trì Vua Bom CNC',
    subtitleVi: 'FINAL BOSS: Vua Bom CNC (10 HP) với 3 pha chiến đấu nghẹt thở',
    mechanicSummaryVi: 'FINAL BOSS 10 HP · 3 Pha · Cổng & Co Vòng',
    mapId: 'lava_forge',
    timeLimitSec: 240,
    bossNameVi: 'Vua Bom CNC',
    hasLavaCycle: true,
    layout: [
      '###############',
      '#..B.A.O.P.B..#',
      '#.#B#.#.#.#B#.#',
      '#..B..C.C..B..#',
      '#.#.#O...O#.#.#',
      '#..V.......V..#',
      '#.#.#O...O#.#.#',
      '#..B..C.C..B..#',
      '#.#B#.#.#.#B#.#',
      '#..B.P.O.A.B..#',
      '###############',
    ],
    enemies: [
      { kind: 'boss_king', col: 11, row: 5 },
      { kind: 'knight', col: 13, row: 1 },
      { kind: 'drone', col: 13, row: 9 },
    ],
    secretCrates: [{ col: 3, row: 1, item: 'star' }],
    guaranteedPowerUps: [
      'bomb',
      'flame',
      'speed',
      'shield',
      'kick',
      'throw',
      'pierce',
    ],
  },
  {
    stageNumber: 11,
    nameVi: 'Màn Bí Mật #11 - Phòng Server 404',
    subtitleVi:
      '"Fix Bug 3 Giờ Sáng" · Boss: Deploy Thứ 6 (Production Outage)',
    mechanicSummaryVi: 'SECRET BOSS · Red Bugs · Memory Leaks',
    mapId: 'server_404',
    timeLimitSec: 240,
    isSecret: true,
    bossNameVi: 'Deploy Thứ 6 (Production Outage)',
    hasLaserCycle: true,
    tagServerCrates: true,
    layout: [
      '###############',
      '#..B.A.O.P.B..#',
      '#.#B#.#H#.#B#.#',
      '#..B.B...B.B..#',
      '#.#>#B...B#<#.#',
      '#..B...O...B..#',
      '#.#>#B...B#<#.#',
      '#..B.B...B.B..#',
      '#.#B#.#H#.#B#.#',
      '#..B.P.O.A.B..#',
      '###############',
    ],
    enemies: [
      { kind: 'boss_friday', col: 11, row: 5 },
      { kind: 'bug_red', col: 13, row: 1 },
      { kind: 'mem_leak', col: 13, row: 9 },
      { kind: 'bug_red', col: 5, row: 9 },
    ],
    secretCrates: [
      { col: 3, row: 1, item: 'rubber_duck' },
      { col: 11, row: 1, item: 'phin_coffee' },
    ],
    guaranteedPowerUps: [
      'bomb',
      'flame',
      'speed',
      'shield',
      'kick',
      'throw',
      'remote',
      'pierce',
    ],
  },
];

export function getBomberStage(stageNumber: number): BomberStageSpec {
  const found = BOMBER_STAGES.find((s) => s.stageNumber === stageNumber);
  return found ?? BOMBER_STAGES[0];
}
