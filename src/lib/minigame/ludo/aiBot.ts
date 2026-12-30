import {
  getDistanceToThreatBehind,
  getNextCrownTarget,
  isSafeTrackTile,
} from '@/lib/minigame/ludo/rules';
import {
  type LudoDifficulty,
  type LudoGameState,
  type LudoLegalMove,
  LUDO_BOOST_TILES,
  LUDO_LUCKY_TILES,
  LUDO_TRACK_LENGTH,
} from '@/lib/minigame/ludo/types';

export function chooseLudoBotMove(
  state: LudoGameState,
  playerIndex: number,
  difficulty: LudoDifficulty,
): LudoLegalMove | null {
  const moves = state.legalMoves;
  if (moves.length === 0) return null;
  if (moves.length === 1) return moves[0];

  const player = state.players[playerIndex];
  if (!player) return moves[0];

  if (difficulty === 'easy') {
    const crownOrCapture = moves.find((m) => m.willCrown || m.willCapture);
    if (crownOrCapture && Math.random() < 0.55) return crownOrCapture;
    return moves[Math.floor(Math.random() * moves.length)] ?? moves[0];
  }

  const doorwaySteps = LUDO_TRACK_LENGTH - 1;
  const nextCrown = getNextCrownTarget(player);
  let bestMove = moves[0];
  let bestScore = -Infinity;

  for (const mv of moves) {
    const horse = player.horses[mv.horseIndex];
    let score = 0;

    // 1. Locking a crown (6 -> 5 -> 4 -> 3) is highest priority
    if (mv.willCrown) {
      score += 400 + (player.horsesFinished === 3 ? 650 : 0);
    }

    // 2. Exact single-die landing capture
    if (mv.willCapture) {
      let victimProgress = 25;
      if (mv.captureColor !== undefined && mv.captureHorseIndex !== undefined) {
        const vp = state.players.find((p) => p.color === mv.captureColor);
        const vh = vp?.horses[mv.captureHorseIndex];
        if (vh && vh.stepsFromStart >= 0) {
          victimProgress = vh.stepsFromStart;
        }
      }
      score += 230 + victimProgress * 2.5;
    }

    // 3. Deploying a horse from stable to expand tactical options
    if (mv.actionType === 'deploy') {
      const activeCount = player.horses.filter(
        (h) => h.location === 'track',
      ).length;
      score += activeCount === 0 ? 215 : activeCount === 1 ? 160 : 115;
    }

    // 4. Home-stair moves: prefer high doorway entry & exact-rung climbs
    if (mv.targetHomeRank > 0) {
      if (horse?.location === 'home') {
        // Exact-rung step-by-step climb (k -> k+1) is high value
        score += 180 + mv.targetHomeRank * 26;
      } else {
        // Entering from doorway (steps === 55): strongly prefer high ranks near nextCrown
        const gapFromCrown = Math.max(0, nextCrown - mv.targetHomeRank);
        score += 155 + mv.targetHomeRank * 22 - gapFromCrown * 24;
      }
    }

    // 5. Outer-track positioning: doorway arrival, safe stars, turbo tiles, exact-die threats
    if (mv.targetTrack >= 0) {
      const nextSteps =
        horse && horse.location === 'track'
          ? horse.stepsFromStart + mv.dieValue
          : 0;
      if (nextSteps === doorwaySteps) {
        score += 170;
      }
      if (isSafeTrackTile(mv.targetTrack)) {
        score += 75;
      }
      if (state.mode === 'turbo_arcade') {
        if (LUDO_BOOST_TILES.includes(mv.targetTrack)) score += 85;
        if (LUDO_LUCKY_TILES.includes(mv.targetTrack)) score += 70;
      }

      const oldThreat =
        horse && horse.location === 'track'
          ? getDistanceToThreatBehind(state, player.color, horse.trackPos)
          : 99;
      const newThreat = getDistanceToThreatBehind(
        state,
        player.color,
        mv.targetTrack,
      );

      if (oldThreat <= 6 && newThreat > 6) {
        score += 95;
      }
      if (newThreat <= 6 && !isSafeTrackTile(mv.targetTrack)) {
        score -= 75 + (7 - newThreat) * 8;
      }

      if (horse && horse.stepsFromStart >= 0) {
        score += nextSteps * 1.45;
      }
    }

    if (mv.actionType === 'move_combined') {
      score += 10;
    }

    if (difficulty === 'medium') {
      score += (Math.random() - 0.5) * 40;
    }

    if (score > bestScore) {
      bestScore = score;
      bestMove = mv;
    }
  }

  return bestMove;
}
