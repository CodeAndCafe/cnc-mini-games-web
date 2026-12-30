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

export function collectSweepCapturesAtTrack(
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

function buildTrackToHomeMove(
  state: LudoGameState,
  player: LudoPlayerState,
  horse: LudoHorseState,
  steps: number,
  actionType: 'move_die' | 'move_combined',
  dieIndex: number,
): LudoLegalMove | null {
  const newSteps = horse.stepsFromStart + steps;
  const crownTarget = getNextCrownTarget(player);

  // Case A: Stays on the 56-tile outer track (stepsFromStart 0..55)
  // Pass-Through Sweep Kick: never blocked by intermediate cells; kicks EVERY
  // unshielded opponent on non-Safe-Star cells traversed along s = 1..steps!
  if (newSteps < LUDO_TRACK_LENGTH) {
    const targetTrack = (horse.trackPos + steps) % LUDO_TRACK_LENGTH;
    // Final landing cell: disallow stacking two own horses or landing on shielded opponent
    if (hasOwnHorseOnTrack(player, targetTrack)) {
      return null;
    }
    const finalOpps = findOpponentHorsesOnTrack(state, player.color, targetTrack);
    if (
      finalOpps.length > 0 &&
      !isSafeTrackTile(targetTrack) &&
      finalOpps.some((o) => o.horse.shielded)
    ) {
      return null;
    }

    const path: LudoMovePathStep[] = [];
    const captureTargets: LudoCaptureTarget[] = [];
    for (let s = 1; s <= steps; s += 1) {
      const pos = (horse.trackPos + s) % LUDO_TRACK_LENGTH;
      path.push({ zone: 'track', index: pos });
      captureTargets.push(
        ...collectSweepCapturesAtTrack(state, player.color, pos),
      );
    }

    const willCapture = captureTargets.length > 0;
    const firstCap = captureTargets[0];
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
      labelVi:
        captureTargets.length > 1
          ? `Ngựa #${horse.horseIndex + 1} ĐÁ LIÊN HOÀN x${captureTargets.length} (+${steps})`
          : willCapture
            ? `Ngựa #${horse.horseIndex + 1} ĐÁ NGỰA (+${steps})`
            : `Ngựa #${horse.horseIndex + 1} tiến ${steps} ô`,
    };
  }

  // Case B: Enters Home Stairway (stepsFromStart >= 55 -> rank 1..6)
  // Outer track steps up to & including entry gate sweep-kick opponents cleanly;
  // Home Ladder 1..6 remains strictly non-jumping / non-stacking!
  const targetHomeRank = newSteps - (LUDO_TRACK_LENGTH - 1);
  if (targetHomeRank < 1 || targetHomeRank > LUDO_HOME_STEPS) {
    return null;
  }

  if (isHomePathBlocked(player, 0, targetHomeRank)) {
    return null;
  }

  const trackStepsNeeded = LUDO_TRACK_LENGTH - 1 - horse.stepsFromStart;
  const path: LudoMovePathStep[] = [];
  const captureTargets: LudoCaptureTarget[] = [];
  for (let s = 1; s <= trackStepsNeeded; s += 1) {
    const pos = (horse.trackPos + s) % LUDO_TRACK_LENGTH;
    path.push({ zone: 'track', index: pos });
    captureTargets.push(
      ...collectSweepCapturesAtTrack(state, player.color, pos),
    );
  }
  for (let r = 1; r <= targetHomeRank; r += 1) {
    path.push({ zone: 'home', color: player.color, index: r });
  }

  const willCapture = captureTargets.length > 0;
  const firstCap = captureTargets[0];
  const willCrown = targetHomeRank === crownTarget;
  return {
    id: `${actionType}:h${horse.horseIndex}:d${dieIndex}`,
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
    willCrown,
    targetTrack: -1,
    targetHomeRank,
    labelVi: willCrown
      ? willCapture
        ? `Ngựa #${horse.horseIndex + 1} ĐÁ & VỀ ĐÍCH BẬC ${targetHomeRank}!`
        : `Ngựa #${horse.horseIndex + 1} VỀ ĐÍCH BẬC ${targetHomeRank}!`
      : willCapture
        ? `Ngựa #${horse.horseIndex + 1} ĐÁ x${captureTargets.length} & lên bậc ${targetHomeRank}`
        : `Ngựa #${horse.horseIndex + 1} lên bậc ${targetHomeRank}`,
  };
}

function buildHomeClimbMove(
  player: LudoPlayerState,
  horse: LudoHorseState,
  steps: number,
  actionType: 'move_die' | 'move_combined',
  dieIndex: number,
): LudoLegalMove | null {
  if (horse.locked) return null;
  const targetHomeRank = horse.homeRank + steps;
  if (targetHomeRank > LUDO_HOME_STEPS) return null;
  if (isHomePathBlocked(player, horse.homeRank, targetHomeRank)) {
    return null;
  }

  const path: LudoMovePathStep[] = [];
  for (let r = horse.homeRank + 1; r <= targetHomeRank; r += 1) {
    path.push({ zone: 'home', color: player.color, index: r });
  }
  const willCrown = targetHomeRank === getNextCrownTarget(player);
  return {
    id: `${actionType}:h${horse.horseIndex}:d${dieIndex}`,
    actionType,
    horseIndex: horse.horseIndex,
    dieIndex,
    dieValue: steps,
    path,
    willCapture: false,
    willCrown,
    targetTrack: -1,
    targetHomeRank,
    labelVi: willCrown
      ? `Ngựa #${horse.horseIndex + 1} KHÓA VƯƠNG MIỆN BẬC ${targetHomeRank}!`
      : `Ngựa #${horse.horseIndex + 1} leo lên bậc ${targetHomeRank}`,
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
  const captureTargets = collectSweepCapturesAtTrack(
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
    labelVi:
      captureTargets.length > 1
        ? `Xuất chuồng Ngựa #${horse.horseIndex + 1} & ĐÁ x${captureTargets.length}!`
        : willCapture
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
  for (const horse of player.horses) {
    if (horse.location === 'stable' || horse.locked) continue;

    for (const dIdx of availableIndices) {
      const val = state.dice[dIdx];
      if (horse.location === 'track') {
        pushUnique(
          buildTrackToHomeMove(state, player, horse, val, 'move_die', dIdx),
        );
      } else if (horse.location === 'home') {
        pushUnique(buildHomeClimbMove(player, horse, val, 'move_die', dIdx));
      }
    }

    // 3. Combined 2-dice move in classic_vn when both dice remain unspent
    if (state.mode === 'classic_vn' && availableIndices.length === 2) {
      const sum = state.dice[availableIndices[0]] + state.dice[availableIndices[1]];
      if (horse.location === 'track') {
        pushUnique(
          buildTrackToHomeMove(state, player, horse, sum, 'move_combined', -1),
        );
      } else if (horse.location === 'home') {
        pushUnique(buildHomeClimbMove(player, horse, sum, 'move_combined', -1));
      }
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
      if (diff >= 1 && diff <= 12 && diff < nearest) {
        nearest = diff;
      }
    }
  }
  return nearest;
}
