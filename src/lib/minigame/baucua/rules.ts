import {
  BAU_CUA_FACES,
  type BauCuaBets,
  type BauCuaBotStyle,
  type BauCuaCharmId,
  type BauCuaCharmInventory,
  type BauCuaFace,
  type BauCuaMode,
  type BauCuaPlayerState,
  type BauCuaRoundEvent,
  type BauCuaRoundRecord,
  type BauCuaRoundSeatPayout,
} from '@/lib/minigame/baucua/types';

export const BAU_CUA_MIN_PLAYERS = 2;
export const BAU_CUA_MAX_PLAYERS = 8;
export const BAU_CUA_CHIPS = [50, 100, 200, 500] as const;
export const BAU_CUA_RESCUE_THRESHOLD = 50;
export const BAU_CUA_RESCUE_STIPEND = 200;
export const BAU_CUA_JACKPOT_BASE = 500;
export const BAU_CUA_DEALER_STIPEND = 100;

export const BAU_CUA_ASSETS = {
  poster: '/minigames/baucua/poster.webp',
  tableBg: '/minigames/baucua/table-bg.webp',
  bowl: '/minigames/baucua/prop-bowl.webp',
  plate: '/minigames/baucua/prop-plate.webp',
  chipGold: '/minigames/baucua/prop-chip-gold.webp',
  jackpotPouch: '/minigames/baucua/prop-jackpot-pouch.webp',
  faces: {
    bau: '/minigames/baucua/face-bau.webp',
    cua: '/minigames/baucua/face-cua.webp',
    tom: '/minigames/baucua/face-tom.webp',
    ca: '/minigames/baucua/face-ca.webp',
    ga: '/minigames/baucua/face-ga.webp',
    nai: '/minigames/baucua/face-nai.webp',
  },
} as const;

export interface BauCuaFaceSpec {
  id: BauCuaFace;
  nameVi: string;
  shortVi: string;
  imageUrl: string;
  accentHex: string;
  ringClass: string;
  folkHintVi: string;
}

export const BAU_CUA_FACE_SPECS: Record<BauCuaFace, BauCuaFaceSpec> = {
  bau: {
    id: 'bau',
    nameVi: 'Bầu',
    shortVi: 'Bầu',
    imageUrl: BAU_CUA_ASSETS.faces.bau,
    accentHex: '#15803d',
    ringClass: 'border-emerald-400/55',
    folkHintVi: 'Hồ lô phúc lộc',
  },
  cua: {
    id: 'cua',
    nameVi: 'Cua',
    shortVi: 'Cua',
    imageUrl: BAU_CUA_ASSETS.faces.cua,
    accentHex: '#dc2626',
    ringClass: 'border-rose-400/55',
    folkHintVi: 'Càng vàng đại cát',
  },
  tom: {
    id: 'tom',
    nameVi: 'Tôm',
    shortVi: 'Tôm',
    imageUrl: BAU_CUA_ASSETS.faces.tom,
    accentHex: '#ea580c',
    ringClass: 'border-orange-400/55',
    folkHintVi: 'Tôm son nhảy múa',
  },
  ca: {
    id: 'ca',
    nameVi: 'Cá',
    shortVi: 'Cá',
    imageUrl: BAU_CUA_ASSETS.faces.ca,
    accentHex: '#0284c7',
    ringClass: 'border-sky-400/55',
    folkHintVi: 'Cá chép hóa rồng',
  },
  ga: {
    id: 'ga',
    nameVi: 'Gà',
    shortVi: 'Gà',
    imageUrl: BAU_CUA_ASSETS.faces.ga,
    accentHex: '#d97706',
    ringClass: 'border-amber-400/55',
    folkHintVi: 'Kê vàng gọi xuân',
  },
  nai: {
    id: 'nai',
    nameVi: 'Nai',
    shortVi: 'Nai',
    imageUrl: BAU_CUA_ASSETS.faces.nai,
    accentHex: '#9333ea',
    ringClass: 'border-purple-400/55',
    folkHintVi: 'Lộc xuân tấn tài',
  },
};

export const BAU_CUA_FACE_LIST: readonly BauCuaFaceSpec[] = BAU_CUA_FACES.map(
  (f) => BAU_CUA_FACE_SPECS[f],
);

export interface BauCuaModeConfig {
  id: BauCuaMode;
  nameVi: string;
  badgeVi: string;
  descVi: string;
  totalRounds: number;
  startingCoins: number;
  minBet: number;
  maxBetPerRound: number;
  eloMult: number;
  luckyMascot: boolean;
  jackpot: boolean;
  startPot: number;
  charms: boolean;
  rotatingDealer: boolean;
  events: boolean;
}

export const BAU_CUA_MODE_CONFIGS: Record<BauCuaMode, BauCuaModeConfig> = {
  classic_tet: {
    id: 'classic_tet',
    nameVi: 'Tết Truyền Thống',
    badgeVi: '8 Ván · Chuẩn Tết',
    descVi:
      '8 ván cổ truyền đậm vị xuân Việt: Linh Vật May Mắn +1x mỗi ván, thưởng Tam Bảo +2x, giữ nhịp cược gọn gàng và công bằng.',
    totalRounds: 8,
    startingCoins: 1000,
    minBet: 50,
    maxBetPerRound: 500,
    eloMult: 1.0,
    luckyMascot: true,
    jackpot: false,
    startPot: 0,
    charms: false,
    rotatingDealer: false,
    events: false,
  },
  festival_chaos: {
    id: 'festival_chaos',
    nameVi: 'Lễ Hội Nổ Hũ',
    badgeVi: '10 Ván · Nổ Hũ & Thẻ Phép',
    descVi:
      '10 ván đại hội tưng bừng: Hũ Nổ Lì Xì tích lũy từ 500 Xu, 3 Thẻ Phép Tết chiến thuật, Mưa Lì Xì, Xúc Xắc Vàng x2 và Chung Kết x2!',
    totalRounds: 10,
    startingCoins: 1200,
    minBet: 50,
    maxBetPerRound: 600,
    eloMult: 1.15,
    luckyMascot: true,
    jackpot: true,
    startPot: BAU_CUA_JACKPOT_BASE,
    charms: true,
    rotatingDealer: false,
    events: true,
  },
  dealer_duel: {
    id: 'dealer_duel',
    nameVi: 'Làm Cái Tranh Tài',
    badgeVi: '6 Ván · Luân Phiên Nhà Cái',
    descVi:
      '6 ván cân não: mỗi người luân phiên làm Nhà Cái thu tiền thua - trả lãi cơ bản, thắng ván Cái nhận thêm +100 Xu lộc nhà kèm 3 Thẻ Phép Tết!',
    totalRounds: 6,
    startingCoins: 1500,
    minBet: 50,
    maxBetPerRound: 500,
    eloMult: 1.1,
    luckyMascot: true,
    jackpot: false,
    startPot: 0,
    charms: true,
    rotatingDealer: true,
    events: false,
  },
};

export const BAU_CUA_MODE_LIST: readonly BauCuaModeConfig[] = [
  BAU_CUA_MODE_CONFIGS.classic_tet,
  BAU_CUA_MODE_CONFIGS.festival_chaos,
  BAU_CUA_MODE_CONFIGS.dealer_duel,
];

export interface BauCuaCharmSpec {
  id: BauCuaCharmId;
  nameVi: string;
  shortVi: string;
  descVi: string;
  requiresFace: boolean;
}

export const BAU_CUA_CHARM_SPECS: Record<BauCuaCharmId, BauCuaCharmSpec> = {
  double_kim_bai: {
    id: 'double_kim_bai',
    nameVi: 'x2 Kim Bài',
    shortVi: 'x2 Kim Bài',
    descVi:
      'Nhân đôi toàn bộ tiền lãi thắng ở ô có mức cược cao nhất của bạn trong ván này.',
    requiresFace: false,
  },
  lucky_shield: {
    id: 'lucky_shield',
    nameVi: 'Khiên Hộ Mệnh',
    shortVi: 'Khiên 50%',
    descVi:
      'Hoàn trả ngay 50% tổng số Xu bị thua cược trong ván này để bảo toàn vốn.',
    requiresFace: false,
  },
  lucky_charm: {
    id: 'lucky_charm',
    nameVi: 'Bùa Linh Vật',
    shortVi: 'Bùa +1x',
    descVi:
      'Chọn 1 ô làm Linh Vật Vàng cá nhân: cộng thêm +1x tiền lãi nếu ô đó nổ từ 1 viên trở lên.',
    requiresFace: true,
  },
};

export const BAU_CUA_CHARM_LIST: readonly BauCuaCharmSpec[] = [
  BAU_CUA_CHARM_SPECS.double_kim_bai,
  BAU_CUA_CHARM_SPECS.lucky_shield,
  BAU_CUA_CHARM_SPECS.lucky_charm,
];

export interface BauCuaBotProfile {
  nameVi: string;
  style: BauCuaBotStyle;
}

export const BAU_CUA_BOT_PROFILES: readonly BauCuaBotProfile[] = [
  { nameVi: 'Chú Tư Lắc Bát', style: 'balanced' },
  { nameVi: 'Cô Ba Lì Xì', style: 'lucky_chaser' },
  { nameVi: 'Bé Tí Thần Tài', style: 'high_roller' },
  { nameVi: 'Ông Năm Múa Lân', style: 'hot_streak' },
  { nameVi: 'Chị Hai Hoa Mai', style: 'contrarian' },
  { nameVi: 'Anh Bảy Pháo Hoa', style: 'triple_hunter' },
  { nameVi: 'Bà Sáu Bánh Chưng', style: 'cautious' },
];

export function createEmptyBets(): BauCuaBets {
  return { bau: 0, cua: 0, tom: 0, ca: 0, ga: 0, nai: 0 };
}

export function cloneBets(bets: BauCuaBets): BauCuaBets {
  return {
    bau: bets.bau,
    cua: bets.cua,
    tom: bets.tom,
    ca: bets.ca,
    ga: bets.ga,
    nai: bets.nai,
  };
}

export function sumBets(bets: BauCuaBets): number {
  return (
    bets.bau + bets.cua + bets.tom + bets.ca + bets.ga + bets.nai
  );
}

export function createInitialCharms(enabled: boolean): BauCuaCharmInventory {
  const charge = enabled ? 1 : 0;
  return {
    double_kim_bai: charge,
    lucky_shield: charge,
    lucky_charm: charge,
  };
}

export function getRoundEvent(
  mode: BauCuaMode,
  roundNumber: number,
  totalRounds: number,
): BauCuaRoundEvent {
  if (!BAU_CUA_MODE_CONFIGS[mode].events) return 'none';
  if (roundNumber === totalRounds) return 'super_finale';
  if (roundNumber === 3 || roundNumber === 9) return 'red_envelope_rain';
  if (roundNumber === 6) return 'golden_die';
  return 'none';
}

export function getRoundEventMeta(
  event: BauCuaRoundEvent,
  roundNumber: number,
): { titleVi: string; descVi: string } | null {
  switch (event) {
    case 'red_envelope_rain': {
      const bonus = roundNumber >= 9 ? 200 : 150;
      return {
        titleVi: `Mưa Lì Xì +${bonus} Xu`,
        descVi: `Mọi người chơi thắng ít nhất 1 mặt ở ván này được tặng thêm +${bonus} Xu lì xì!`,
      };
    }
    case 'golden_die':
      return {
        titleVi: 'Xúc Xắc Vàng (Viên #3 = 2 Hit!)',
        descVi:
          'Viên xúc xắc thứ 3 phát ánh kim hoàng kim và được tính gấp đôi (2 mặt trúng)!',
      };
    case 'super_finale':
      return {
        titleVi: 'Chung Kết Siêu Cấp (Lãi x2 · Hạn Mức x2!)',
        descVi:
          'Ván cuối quyết định: toàn bộ tiền lãi thắng nhân đôi và hạn mức cược tối đa tăng x2!',
      };
    default:
      return null;
  }
}

export function getRoundMaxBet(
  mode: BauCuaMode,
  roundEvent: BauCuaRoundEvent,
): number {
  const base = BAU_CUA_MODE_CONFIGS[mode].maxBetPerRound;
  return roundEvent === 'super_finale' ? base * 2 : base;
}

export function getDealerSeatIndex(
  mode: BauCuaMode,
  roundNumber: number,
  playerCount: number,
): number | null {
  if (!BAU_CUA_MODE_CONFIGS[mode].rotatingDealer || playerCount <= 0) {
    return null;
  }
  return (Math.max(1, roundNumber) - 1) % playerCount;
}

export function getStreakBonusRate(nextStreak: number): number {
  if (nextStreak >= 4) return 0.35;
  if (nextStreak === 3) return 0.2;
  if (nextStreak === 2) return 0.1;
  return 0;
}

export function roundNearest10(val: number): number {
  return Math.round(val / 10) * 10;
}

export function countFaceHits(
  dice: [BauCuaFace, BauCuaFace, BauCuaFace],
  face: BauCuaFace,
  roundEvent: BauCuaRoundEvent,
): number {
  let hits = 0;
  if (dice[0] === face) hits += 1;
  if (dice[1] === face) hits += 1;
  if (dice[2] === face) {
    hits += roundEvent === 'golden_die' ? 2 : 1;
  }
  return hits;
}

export interface SettlementInput {
  mode: BauCuaMode;
  roundNumber: number;
  dice: [BauCuaFace, BauCuaFace, BauCuaFace];
  luckyMascot: BauCuaFace;
  roundEvent: BauCuaRoundEvent;
  dealerSeatIndex: number | null;
  jackpotPot: number;
  players: BauCuaPlayerState[];
}

export interface SettlementOutput {
  players: BauCuaPlayerState[];
  roundRecord: BauCuaRoundRecord;
  jackpotPotAfter: number;
  isTriple: boolean;
}

/**
 * Canonical 1:1 deterministic settlement formula matching locked contract #250 Section 2.
 */
export function settleBauCuaRound(input: SettlementInput): SettlementOutput {
  const {
    mode,
    roundNumber,
    dice,
    luckyMascot,
    roundEvent,
    dealerSeatIndex,
    players,
  } = input;
  const modeCfg = BAU_CUA_MODE_CONFIGS[mode];
  const isTriple = dice[0] === dice[1] && dice[1] === dice[2];
  const tripleFace = dice[0];
  const rainBonus =
    roundEvent === 'red_envelope_rain' ? (roundNumber >= 9 ? 200 : 150) : 0;

  let tableLostTotal = 0;
  let tableBaseProfits = 0;

  interface TempCalc {
    player: BauCuaPlayerState;
    isDealer: boolean;
    wagered: number;
    winningStakeTotal: number;
    baseProfit: number;
    tripleBonus: number;
    luckyMascotBonus: number;
    charmBonus: number;
    totalFaceProfit: number;
    lostTotal: number;
    shieldRefund: number;
    streakBonus: number;
    nextStreak: number;
    eventBonus: number;
    jackpotShare: number;
    dealerDelta: number;
    wonFaces: BauCuaFace[];
    usedCharm: BauCuaCharmId | null;
  }

  const calcs: TempCalc[] = players.map((player) => {
    const isDealer =
      dealerSeatIndex !== null && player.seatIndex === dealerSeatIndex;
    const wagered = isDealer ? 0 : sumBets(player.bets);
    const usedCharm =
      !isDealer &&
      player.activeCharm &&
      player.charmsRemaining[player.activeCharm] > 0
        ? player.activeCharm
        : null;

    if (isDealer) {
      return {
        player,
        isDealer: true,
        wagered: 0,
        winningStakeTotal: 0,
        baseProfit: 0,
        tripleBonus: 0,
        luckyMascotBonus: 0,
        charmBonus: 0,
        totalFaceProfit: 0,
        lostTotal: 0,
        shieldRefund: 0,
        streakBonus: 0,
        nextStreak: player.roundStreak,
        eventBonus: 0,
        jackpotShare: 0,
        dealerDelta: 0,
        wonFaces: [],
        usedCharm: null,
      };
    }

    // Identify highest-staked winning face (tie-break: canonical BAU_CUA_FACES order)
    let kimBaiTarget: BauCuaFace | null = null;
    let bestWinningStake = 0;
    const wonFaces: BauCuaFace[] = [];

    for (const face of BAU_CUA_FACES) {
      const stake = player.bets[face];
      if (stake <= 0) continue;
      const hits = countFaceHits(dice, face, roundEvent);
      if (hits > 0) {
        wonFaces.push(face);
        if (stake > bestWinningStake) {
          bestWinningStake = stake;
          kimBaiTarget = face;
        }
      }
    }

    let winningStakeTotal = 0;
    let baseProfit = 0;
    let tripleBonus = 0;
    let luckyMascotBonus = 0;
    let charmBonus = 0;
    let totalFaceProfit = 0;
    let lostTotal = 0;

    for (const face of BAU_CUA_FACES) {
      const stake = player.bets[face];
      if (stake <= 0) continue;
      const hits = countFaceHits(dice, face, roundEvent);
      if (hits > 0) {
        winningStakeTotal += stake;
        const base = stake * hits;
        const triplePart = isTriple && face === tripleFace ? stake * 2 : 0;
        const mascotPart =
          modeCfg.luckyMascot && luckyMascot === face ? stake : 0;
        const luckyCharmPart =
          usedCharm === 'lucky_charm' && player.charmFace === face ? stake : 0;

        let faceProfit = base + triplePart + mascotPart + luckyCharmPart;
        let kimBaiExtra = 0;
        if (usedCharm === 'double_kim_bai' && face === kimBaiTarget) {
          kimBaiExtra = faceProfit;
          faceProfit *= 2;
        }
        if (roundEvent === 'super_finale') {
          faceProfit *= 2;
        }

        baseProfit += base;
        tripleBonus += triplePart;
        luckyMascotBonus += mascotPart;
        charmBonus += luckyCharmPart + kimBaiExtra;
        totalFaceProfit += faceProfit;
      } else {
        lostTotal += stake;
      }
    }

    tableLostTotal += lostTotal;
    tableBaseProfits += baseProfit;

    const shieldRefund =
      usedCharm === 'lucky_shield' ? Math.floor(lostTotal * 0.5) : 0;

    const preStreakNet =
      winningStakeTotal + totalFaceProfit + shieldRefund - wagered;

    let nextStreak = player.roundStreak;
    let streakBonus = 0;
    if (preStreakNet > 0) {
      nextStreak = player.roundStreak + 1;
      const rate = getStreakBonusRate(nextStreak);
      streakBonus = Math.floor(baseProfit * rate);
    } else if (wagered > 0) {
      nextStreak = 0;
    }

    const eventBonus =
      rainBonus > 0 && wonFaces.length > 0 ? rainBonus : 0;

    return {
      player,
      isDealer: false,
      wagered,
      winningStakeTotal,
      baseProfit,
      tripleBonus,
      luckyMascotBonus,
      charmBonus,
      totalFaceProfit,
      lostTotal,
      shieldRefund,
      streakBonus,
      nextStreak,
      eventBonus,
      jackpotShare: 0,
      dealerDelta: 0,
      wonFaces,
      usedCharm,
    };
  });

  // Festival Chaos Jackpot accumulation & proportional split on Triple
  const jackpotPotBefore = modeCfg.jackpot ? input.jackpotPot : 0;
  let jackpotPotNow = jackpotPotBefore;
  let jackpotTriggered = false;
  if (modeCfg.jackpot) {
    if (tableLostTotal > 0) {
      const add = Math.max(20, roundNearest10(tableLostTotal * 0.1));
      jackpotPotNow += add;
    }
    if (isTriple) {
      const tripleWinners = calcs.filter(
        (c) => !c.isDealer && c.player.bets[tripleFace] > 0,
      );
      const totalTripleStake = tripleWinners.reduce(
        (acc, c) => acc + c.player.bets[tripleFace],
        0,
      );
      if (totalTripleStake > 0 && jackpotPotNow > 0) {
        jackpotTriggered = true;
        let distributed = 0;
        for (const c of tripleWinners) {
          const share = Math.floor(
            (jackpotPotNow * c.player.bets[tripleFace]) / totalTripleStake,
          );
          c.jackpotShare = share;
          distributed += share;
        }
        const remainder = jackpotPotNow - distributed;
        if (remainder > 0 && tripleWinners.length > 0) {
          tripleWinners[0].jackpotShare += remainder;
        }
        jackpotPotNow = BAU_CUA_JACKPOT_BASE;
      }
    }
  }

  // Rotating Dealer settlement (dealer_duel)
  if (modeCfg.rotatingDealer && dealerSeatIndex !== null) {
    const dealerCalc = calcs.find((c) => c.isDealer);
    if (dealerCalc) {
      const rawDealerNet = tableLostTotal - tableBaseProfits;
      const houseStipend = rawDealerNet > 0 ? BAU_CUA_DEALER_STIPEND : 0;
      const targetCoins = Math.max(
        0,
        dealerCalc.player.coins + rawDealerNet + houseStipend,
      );
      dealerCalc.dealerDelta = targetCoins - dealerCalc.player.coins;
    }
  }

  // Finalize updated players & seat payout records
  const updatedPlayers: BauCuaPlayerState[] = [];
  const seatPayouts: BauCuaRoundSeatPayout[] = [];

  for (const c of calcs) {
    const p = c.player;
    const nextCharms: BauCuaCharmInventory = { ...p.charmsRemaining };
    if (c.usedCharm) {
      nextCharms[c.usedCharm] = Math.max(0, nextCharms[c.usedCharm] - 1);
    }

    let finalCoins = p.coins;
    let returned = 0;
    let netDelta = 0;
    let nextDealerWins = p.dealerWins;

    if (c.isDealer) {
      finalCoins = Math.max(0, p.coins + c.dealerDelta);
      netDelta = finalCoins - p.coins;
      if (tableLostTotal - tableBaseProfits > 0) {
        nextDealerWins += 1;
      }
    } else {
      returned =
        c.winningStakeTotal +
        c.totalFaceProfit +
        c.shieldRefund +
        c.streakBonus +
        c.eventBonus +
        c.jackpotShare;
      finalCoins = Math.max(0, p.coins + returned);
      netDelta = returned - c.wagered;
    }

    const wonRound = netDelta > 0;
    const hitTriple = !c.isDealer && isTriple && p.bets[tripleFace] > 0;
    const wonJackpot = c.jackpotShare > 0;
    const finalNetProfit =
      finalCoins - p.startingCoins - p.rescuesUsed * BAU_CUA_RESCUE_STIPEND;

    const payout: BauCuaRoundSeatPayout = {
      playerId: p.id,
      displayName: p.displayName,
      isDealer: c.isDealer,
      wagered: c.wagered,
      baseProfit: c.baseProfit,
      tripleBonus: c.tripleBonus,
      luckyMascotBonus: c.luckyMascotBonus,
      charmBonus: c.charmBonus,
      streakBonus: c.streakBonus,
      shieldRefund: c.shieldRefund,
      eventBonus: c.eventBonus,
      jackpotShare: c.jackpotShare,
      dealerDelta: c.dealerDelta,
      netDelta,
      finalCoins,
      wonFaces: c.wonFaces,
      usedCharm: c.usedCharm,
    };
    seatPayouts.push(payout);

    const hasPrevBet = c.wagered > 0;
    updatedPlayers.push({
      ...p,
      coins: finalCoins,
      totalWagered: p.totalWagered + c.wagered,
      totalReturned: p.totalReturned + returned,
      netProfit: finalNetProfit,
      lastBets: hasPrevBet ? cloneBets(p.bets) : cloneBets(p.lastBets),
      bets: createEmptyBets(),
      locked: false,
      activeCharm: null,
      charmFace: null,
      charmsRemaining: nextCharms,
      roundStreak: c.isDealer ? p.roundStreak : c.nextStreak,
      bestRoundStreak: Math.max(
        p.bestRoundStreak,
        c.isDealer ? p.roundStreak : c.nextStreak,
      ),
      roundsWon: p.roundsWon + (wonRound ? 1 : 0),
      tripleHits: p.tripleHits + (hitTriple ? 1 : 0),
      jackpotsWon: p.jackpotsWon + (wonJackpot ? 1 : 0),
      dealerWins: nextDealerWins,
      lastRoundDelta: netDelta,
      lastRoundBreakdown: payout,
    });
  }

  return {
    players: updatedPlayers,
    jackpotPotAfter: jackpotPotNow,
    isTriple,
    roundRecord: {
      roundNumber,
      dice,
      isTriple,
      luckyMascot,
      event: roundEvent,
      dealerSeatIndex,
      jackpotPotBefore,
      jackpotPotAfter: jackpotPotNow,
      jackpotTriggered,
      seatPayouts,
    },
  };
}

export interface FaceFrequencyStat {
  face: BauCuaFace;
  count: number;
  pct: number;
  status: 'hot' | 'cold' | 'normal';
}

export function computeFaceHotColdStats(
  roundHistory: readonly BauCuaRoundRecord[],
): FaceFrequencyStat[] {
  const counts: Record<BauCuaFace, number> = {
    bau: 0,
    cua: 0,
    tom: 0,
    ca: 0,
    ga: 0,
    nai: 0,
  };
  let totalDice = 0;
  for (const rec of roundHistory) {
    for (const d of rec.dice) {
      counts[d] += 1;
      totalDice += 1;
    }
  }
  const maxCount = Math.max(...BAU_CUA_FACES.map((f) => counts[f]));
  const minCount = Math.min(...BAU_CUA_FACES.map((f) => counts[f]));

  return BAU_CUA_FACES.map((face) => {
    const count = counts[face];
    const pct = totalDice > 0 ? Math.round((count * 100) / totalDice) : 0;
    let status: 'hot' | 'cold' | 'normal' = 'normal';
    if (totalDice >= 6 && maxCount > minCount) {
      if (count === maxCount) status = 'hot';
      else if (count === minCount) status = 'cold';
    }
    return { face, count, pct, status };
  });
}
