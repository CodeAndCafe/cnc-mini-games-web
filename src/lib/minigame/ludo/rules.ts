import {
  type LudoCaptureTarget,
  type LudoColor,
  type LudoGameState,
  type LudoHorseState,
  type LudoLegalMove,
  type LudoMovePathStep,
  type LudoPlayerState,
  LUDO_HOME_STEPS,
  LUDO_SAFE_TILES,
  LUDO_START_TRACK,
  LUDO_TRACK_LENGTH,
} from '@/lib/minigame/ludo/types';

export function isSafeTrackTile(trackPos: number): boolean {
  return LUDO_SAFE_TILES.includes(trackPos);
}

export function isDoubleOrOneSix(dice: readonly number[]): boolean {
  if (dice.length < 2) return false;
  const [a, b] = dice;
  if (a === b) return true;
  return (a === 1 && b === 6) || (a === 6 && b === 1);
}

export function isStrictDouble(dice: readonly number[]): boolean {
  return dice.length >= 2 && dice[0] === dice[1];
}

export function isBonusTurnRoll(
  mode: LudoGameState['mode'],
  dice: readonly number[],
): boolean {
  if (mode === 'turbo_arcade') {
    return dice.length === 1 && dice[0] === 6;
  }
  return isDoubleOrOneSix(dice);
}

export function getNextCrownTarget(player: LudoPlayerState): number {
  const lockedRanks = new Set(
    player.horses
      .filter((h) => h.location === 'home' && h.locked)
      .map((h) => h.homeRank),
  );
  for (let rank = 6; rank >= 3; rank -= 1) {
    if (!lockedRanks.has(rank)) return rank;
  }
  return 0;
}

export function hasOwnHorseOnTrack(
  player: LudoPlayerState,
  trackPos: number,
): boolean {
  return player.horses.some(
    (h) => h.location === 'track' && h.trackPos === trackPos,
  );
}

export function findOpponentHorsesOnTrack(
  state: LudoGameState,
  myColor: LudoColor,
  trackPos: number,
): Array<{ player: LudoPlayerState; horse: LudoHorseState }> {
  const out: Array<{ player: LudoPlayerState; horse: LudoHorseState }> = [];
  for (const player of state.players) {
    if (player.color === myColor) continue;
    for (const horse of player.horses) {
      if (horse.location === 'track' && horse.trackPos === trackPos) {
        out.push({ player, horse });
      }
    }
  }
  return out;
}

export function findHorseOnTrack(
  state: LudoGameState,
  trackPos: number,
): { player: LudoPlayerState; horse: LudoHorseState } | null {
  for (const player of state.players) {
    for (const horse of player.horses) {
      if (horse.location === 'track' && horse.trackPos === trackPos) {
        return { player, horse };
      }
    }
  }
  return null;
}

export function findOwnHorseInHome(
  player: LudoPlayerState,
  homeRank: number,
): LudoHorseState | null {
  return (
    player.horses.find(
      (h) => h.location === 'home' && h.homeRank === homeRank,
    ) ?? null
  );
}

export function collectLandingCapturesAtTrack(
  state: LudoGameState,
  myColor: LudoColor,
  trackPos: number,
): LudoCaptureTarget[] {
  if (isSafeTrackTile(trackPos)) return [];
  const opps = findOpponentHorsesOnTrack(state, myColor, trackPos);
  const targets: LudoCaptureTarget[] = [];
  for (const occ of opps) {
    if (occ.horse.shielded) continue;
    targets.push({
      trackPos,
      seatColor: occ.player.color,
      horseIndex: occ.horse.horseIndex,
    });
  }
  return targets;
}

export function isTrackPathBlocked(
  state: LudoGameState,
  fromTrackPos: number,
  steps: number,
): boolean {
  for (let s = 1; s < steps; s += 1) {
    const pos = (fromTrackPos + s) % LUDO_TRACK_LENGTH;
    if (findHorseOnTrack(state, pos) !== null) {
      return true;
    }
  }
  return false;
}

export function isHomePathBlocked(
  player: LudoPlayerState,
  fromRank: number,
  toRank: number,
): boolean {
  for (let r = fromRank + 1; r <= toRank; r += 1) {
    if (findOwnHorseInHome(player, r) !== null) {
      return true;
    }
  }
  return false;
}

function buildTrackMove(
  state: LudoGameState,
  player: LudoPlayerState,
  horse: LudoHorseState,
  steps: number,
  actionType: 'move_die' | 'move_combined',
  dieIndex: number,
): LudoLegalMove | null {
  const doorwaySteps = LUDO_TRACK_LENGTH - 1; // 55 (HomeEntryCell)
  if (horse.stepsFromStart >= doorwaySteps) {
    return null;
  }

  // Rule 2: Must land strictly on doorway (stepsFromStart === 55) first; no overshoot
  const newSteps = horse.stepsFromStart + steps;
  if (newSteps > doorwaySteps) {
    return null;
  }

  // Rule 1 (Can ngua): Cannot jump over ANY horse on intermediate track tiles 1..steps-1
  if (isTrackPathBlocked(state, horse.trackPos, steps)) {
    return null;
  }

  const targetTrack = (horse.trackPos + steps) % LUDO_TRACK_LENGTH;
  if (hasOwnHorseOnTrack(player, targetTrack)) {
    return null;
  }

  const finalOpps = findOpponentHorsesOnTrack(state, player.color, targetTrack);
  let captureTargets: LudoCaptureTarget[] = [];

  if (actionType === 'move_combined') {
    // Rule 1: Combined (d1+d2) is strictly non-capturing (allowed to share Safe Star only)
    if (finalOpps.length > 0 && !isSafeTrackTile(targetTrack)) {
      return null;
    }
  } else {
    if (
      finalOpps.length > 0 &&
      !isSafeTrackTile(targetTrack) &&
      finalOpps.some((o) => o.horse.shielded)
    ) {
      return null;
    }
    captureTargets = collectLandingCapturesAtTrack(
      state,
      player.color,
      targetTrack,
    );
  }

  const path: LudoMovePathStep[] = [];
  for (let s = 1; s <= steps; s += 1) {
    const pos = (horse.trackPos + s) % LUDO_TRACK_LENGTH;
    path.push({ zone: 'track', index: pos });
  }

  const willCapture = captureTargets.length > 0;
  const firstCap = captureTargets[0];
  const reachingDoorway = newSteps === doorwaySteps;
  const id = `${actionType}:h${horse.horseIndex}:d${dieIndex}`;
  return {
    id,
    actionType,
    horseIndex: horse.horseIndex,
    dieIndex,
    dieValue: steps,
    path,
    willCapture,
    ...(firstCap
      ? {
          captureColor: firstCap.seatColor,
          captureHorseIndex: firstCap.horseIndex,
          captureTargets,
        }
      : {}),
    willCrown: false,
    targetTrack,
    targetHomeRank: 0,
    labelVi: willCapture
      ? `Ngựa #${horse.horseIndex + 1} ĐÁ NGỰA (+${steps})`
      : reachingDoorway
        ? `Ngựa #${horse.horseIndex + 1} vào cửa chuồng (+${steps})`
        : `Ngựa #${horse.horseIndex + 1} tiến ${steps} ô`,
  };
}

function buildDoorwayEntryMove(
  player: LudoPlayerState,
  horse: LudoHorseState,
  dieValue: number,
  dieIndex: number,
): LudoLegalMove | null {
  if (horse.stepsFromStart !== LUDO_TRACK_LENGTH - 1) return null;
  if (dieValue < 1 || dieValue > LUDO_HOME_STEPS) return null;
  if (isHomePathBlocked(player, 0, dieValue)) {
    return null;
  }

  const path: LudoMovePathStep[] = [];
  for (let r = 1; r <= dieValue; r += 1) {
    path.push({ zone: 'home', color: player.color, index: r });
  }
  const willCrown = dieValue === getNextCrownTarget(player);
  return {
    id: `move_die:h${horse.horseIndex}:d${dieIndex}`,
    actionType: 'move_die',
    horseIndex: horse.horseIndex,
    dieIndex,
    dieValue,
    path,
    willCapture: false,
    willCrown,
    targetTrack: -1,
    targetHomeRank: dieValue,
    labelVi: willCrown
      ? `Ngựa #${horse.horseIndex + 1} VỀ ĐÍCH BẬC ${dieValue} (XX ${dieValue})!`
      : `Ngựa #${horse.horseIndex + 1} vào bậc ${dieValue} (XX ${dieValue})`,
  };
}

function buildHomeClimbMove(
  player: LudoPlayerState,
  horse: LudoHorseState,
  dieValue: number,
  dieIndex: number,
): LudoLegalMove | null {
  if (horse.locked) return null;
  const nextRank = horse.homeRank + 1;
  if (nextRank < 2 || nextRank > LUDO_HOME_STEPS) return null;
  // Rule 3: Step-by-step climbing requires single die matching exact next stair rank
  if (dieValue !== nextRank) return null;
  if (findOwnHorseInHome(player, nextRank) !== null) {
    return null;
  }

  const path: LudoMovePathStep[] = [
    { zone: 'home', color: player.color, index: nextRank },
  ];
  const willCrown = nextRank === getNextCrownTarget(player);
  return {
    id: `move_die:h${horse.horseIndex}:d${dieIndex}`,
    actionType: 'move_die',
    horseIndex: horse.horseIndex,
    dieIndex,
    dieValue,
    path,
    willCapture: false,
    willCrown,
    targetTrack: -1,
    targetHomeRank: nextRank,
    labelVi: willCrown
      ? `Ngựa #${horse.horseIndex + 1} KHÓA VƯƠNG MIỆN BẬC ${nextRank} (XX ${nextRank})!`
      : `Ngựa #${horse.horseIndex + 1} lên bậc ${nextRank} (XX ${nextRank})`,
  };
}

function buildDeployMove(
  state: LudoGameState,
  player: LudoPlayerState,
  horse: LudoHorseState,
  dieIndex: number,
  dieValue: number,
): LudoLegalMove | null {
  const startPos = LUDO_START_TRACK[player.color];
  if (hasOwnHorseOnTrack(player, startPos)) return null;
  const opps = findOpponentHorsesOnTrack(state, player.color, startPos);
  if (
    opps.length > 0 &&
    !isSafeTrackTile(startPos) &&
    opps.some((o) => o.horse.shielded)
  ) {
    return null;
  }
  const captureTargets = collectLandingCapturesAtTrack(
    state,
    player.color,
    startPos,
  );
  const willCapture = captureTargets.length > 0;
  const firstCap = captureTargets[0];

  return {
    id: `deploy:h${horse.horseIndex}:d${dieIndex}`,
    actionType: 'deploy',
    horseIndex: horse.horseIndex,
    dieIndex,
    dieValue,
    path: [
      { zone: 'stable', color: player.color, index: horse.horseIndex },
      { zone: 'track', index: startPos },
    ],
    willCapture,
    ...(firstCap
      ? {
          captureColor: firstCap.seatColor,
          captureHorseIndex: firstCap.horseIndex,
          captureTargets,
        }
      : {}),
    willCrown: false,
    targetTrack: startPos,
    targetHomeRank: 0,
    labelVi: willCapture
      ? `Xuất chuồng Ngựa #${horse.horseIndex + 1} & ĐÁ NGỰA!`
      : `Xuất chuồng Ngựa #${horse.horseIndex + 1}`,
  };
}

export function computeLegalMoves(
  state: LudoGameState,
  playerIndex: number,
): LudoLegalMove[] {
  const player = state.players[playerIndex];
  if (!player || state.dice.length === 0) return [];

  const availableIndices = state.dice
    .map((_, idx) => idx)
    .filter((idx) => !state.usedDiceIndices.includes(idx));
  if (availableIndices.length === 0) return [];

  const moves: LudoLegalMove[] = [];
  const seenSignatures = new Set<string>();

  const pushUnique = (mv: LudoLegalMove | null) => {
    if (!mv) return;
    const sig = `${mv.actionType}:${mv.horseIndex}:${mv.targetTrack}:${mv.targetHomeRank}:${mv.dieValue}`;
    if (seenSignatures.has(sig)) return;
    seenSignatures.add(sig);
    moves.push(mv);
  };

  // 1. Deploy moves from stable
  const canDeployClassic =
    state.mode === 'classic_vn' &&
    state.usedDiceIndices.length === 0 &&
    isDoubleOrOneSix(state.dice);
  const turboDeployIdx =
    state.mode === 'turbo_arcade'
      ? availableIndices.find((i) => state.dice[i] === 1 || state.dice[i] === 6)
      : undefined;

  if (canDeployClassic || turboDeployIdx !== undefined) {
    const stableHorses = player.horses.filter((h) => h.location === 'stable');
    const dIdx = canDeployClassic ? -1 : (turboDeployIdx ?? 0);
    const dVal = canDeployClassic
      ? state.dice[0] + (state.dice[1] ?? 0)
      : state.dice[dIdx];
    for (const stableHorse of stableHorses) {
      pushUnique(buildDeployMove(state, player, stableHorse, dIdx, dVal));
    }
  }

  // 2. Single-die moves for each track / unlocked home horse
  const doorwaySteps = LUDO_TRACK_LENGTH - 1;
  for (const horse of player.horses) {
    if (horse.location === 'stable' || horse.locked) continue;

    for (const dIdx of availableIndices) {
      const val = state.dice[dIdx];
      if (horse.location === 'track') {
        if (horse.stepsFromStart === doorwaySteps) {
          pushUnique(buildDoorwayEntryMove(player, horse, val, dIdx));
        } else {
          pushUnique(
            buildTrackMove(state, player, horse, val, 'move_die', dIdx),
          );
        }
      } else if (horse.location === 'home') {
        pushUnique(buildHomeClimbMove(player, horse, val, dIdx));
      }
    }

    // 3. Combined 2-dice move in classic_vn: outer-track non-capturing only (<= 55)
    if (
      state.mode === 'classic_vn' &&
      availableIndices.length === 2 &&
      horse.location === 'track' &&
      horse.stepsFromStart < doorwaySteps
    ) {
      const sum =
        state.dice[availableIndices[0]] + state.dice[availableIndices[1]];
      pushUnique(
        buildTrackMove(state, player, horse, sum, 'move_combined', -1),
      );
    }
  }

  return moves;
}

export function countLockedHorses(player: LudoPlayerState): number {
  return player.horses.filter((h) => h.location === 'home' && h.locked).length;
}

export function getDistanceToThreatBehind(
  state: LudoGameState,
  color: LudoColor,
  trackPos: number,
): number {
  if (isSafeTrackTile(trackPos)) return 99;
  let nearest = 99;
  for (const p of state.players) {
    if (p.color === color) continue;
    for (const h of p.horses) {
      if (h.location !== 'track') continue;
      const diff =
        (trackPos - h.trackPos + LUDO_TRACK_LENGTH) % LUDO_TRACK_LENGTH;
      if (
        diff >= 1 &&
        diff <= 6 &&
        diff < nearest &&
        h.stepsFromStart + diff <= LUDO_TRACK_LENGTH - 1 &&
        !isTrackPathBlocked(state, h.trackPos, diff)
      ) {
        nearest = diff;
      }
    }
  }
  return nearest;
}
