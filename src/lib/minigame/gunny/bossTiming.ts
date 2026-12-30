import { computeBaseDelay } from '@/lib/minigame/gunny/combat';
import type {
  GunnyActorState,
  GunnyGameState,
} from '@/lib/minigame/gunny/types';

function livingPlayers(state: GunnyGameState): GunnyActorState[] {
  return state.actors.filter((a) => a.team === 1 && a.alive);
}

/** Delay by which every living player has had a turn. Frozen turns do not count. */
export function playerResponseWindow(state: GunnyGameState): number {
  return livingPlayers(state).reduce(
    (window, p) =>
      Math.max(
        window,
        p.delay +
          p.statuses.frozenTurns * computeBaseDelay(p.agility, p.attack),
      ),
    0,
  );
}

/**
 * Delay by which every player able to break the ice has acted. With nobody free
 * to help it covers the single frozen turn, so the ice melts before Shatter.
 */
function shatterRescueWindow(state: GunnyGameState): number {
  const players = livingPlayers(state);
  const free = players.filter((p) => p.statuses.frozenTurns === 0);
  return (free.length > 0 ? free : players).reduce(
    (window, p) => Math.max(window, p.delay),
    0,
  );
}

/** Limits Freeze to 1 turn when no teammate is free to break it. */
export function softenFreezeWithoutRescuer(state: GunnyGameState): boolean {
  const players = livingPlayers(state);
  if (players.some((p) => p.statuses.frozenTurns === 0)) return false;
  for (const p of players) p.statuses.frozenTurns = 1;
  return true;
}

/**
 * Adds the boss's own delay and, while an attack that players are meant to
 * answer is pending, holds the boss back until every player has had a turn.
 */
export function scheduleBossNextTurn(
  state: GunnyGameState,
  boss: GunnyActorState,
  ownDelay: number,
): void {
  let next = ownDelay;
  if (boss.bossId === 'gulu_king' && (boss.bossCycleIndex ?? 0) % 4 === 2) {
    next = Math.max(next, shatterRescueWindow(state) + 1);
  }
  const hazardPending = (state.hazardZones ?? []).some(
    (z) => z.ownerId === boss.id,
  );
  if (boss.bossRageState === 'charging' || hazardPending) {
    next = Math.max(next, playerResponseWindow(state) + 1);
  }
  boss.delay += next;
}

/** Expires debuffs that must last through the victim's own turn. */
export function consumeTurnEndDebuffs(actor: GunnyActorState): void {
  if (actor.statuses.sealTurns > 0) actor.statuses.sealTurns -= 1;
}
