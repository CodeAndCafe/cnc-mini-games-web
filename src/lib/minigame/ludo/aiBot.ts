import {
  getDistanceToThreatBehind,
  isSafeTrackTile,
} from '@/lib/minigame/ludo/rules';
import {
  type LudoDifficulty,
  type LudoGameState,
  type LudoLegalMove,
  LUDO_BOOST_TILES,
  LUDO_LUCKY_TILES,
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
    // Easy bot still prefers captures/crowns occasionally, otherwise picks lightly
    const crownOrCapture = moves.find((m) => m.willCrown || m.willCapture);
    if (crownOrCapture && Math.random() < 0.55) return crownOrCapture;
    return moves[Math.floor(Math.random() * moves.length)] ?? moves[0];
  }

  let bestMove = moves[0];
  let bestScore = -Infinity;

  for (const mv of moves) {
    const horse = player.horses[mv.horseIndex];
    let score = 0;

    // 1. Locking a crown (6 -> 5 -> 4 -> 3) is highest priority
    if (mv.willCrown) {
      score += 360 + (player.horsesFinished === 3 ? 600 : 0);
    }

    // 2. Capturing opponent horse(s) along the sweep path (scales linearly with multi-kicks!)
    if (mv.willCapture) {
      const targets =
        mv.captureTargets && mv.captureTargets.length > 0
          ? mv.captureTargets
          : mv.captureColor !== undefined && mv.captureHorseIndex !== undefined
            ? [
                {
                  trackPos: mv.targetTrack,
                  seatColor: mv.captureColor,
                  horseIndex: mv.captureHorseIndex,
                },
              ]
            : [];
      for (const tgt of targets) {
        let victimProgress = 25;
        const vp = state.players.find((p) => p.color === tgt.seatColor);
        const vh = vp?.horses[tgt.horseIndex];
        if (vh && vh.stepsFromStart >= 0) {
          victimProgress = vh.stepsFromStart;
        }
        score += 220 + victimProgress * 2.5;
      }
      if (targets.length > 1) {
        score += (targets.length - 1) * 110;
      }
    }

    // 3. Deploying a horse from stable to increase tactical options
    if (mv.actionType === 'deploy') {
      const activeCount = player.horses.filter(
        (h) => h.location === 'track',
      ).length;
      score += activeCount === 0 ? 210 : activeCount === 1 ? 155 : 110;
    }

    // 4. Entering or climbing the home stairway safely
    if (mv.targetHomeRank > 0) {
      score += 130 + mv.targetHomeRank * 18;
    }

    // 5. Track positioning: safe stars, turbo boost/lucky tiles, threat avoidance
    if (mv.targetTrack >= 0) {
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

      // Escaping imminent capture behind us
      if (oldThreat <= 6 && newThreat > 6) {
        score += 95;
      }
      // Stepping directly in front of an opponent
      if (newThreat <= 6 && !isSafeTrackTile(mv.targetTrack)) {
        score -= 75 + (7 - newThreat) * 8;
      }

      // Advance the furthest horse toward home gate
      if (horse && horse.stepsFromStart >= 0) {
        score += (horse.stepsFromStart + mv.dieValue) * 1.4;
      }
    }

    // Combined move bonus when safe and advancing far
    if (mv.actionType === 'move_combined') {
      score += 12;
    }

    // Medium bot adds subtle human-like variance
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
