import {
  allocEntityId,
  emitBomberEvent,
  isTileSolidForEntity,
  triggerEasterEggInMatch,
} from '@/lib/minigame/bomber/engineHazards';
import {
  type BomberBlastCell,
  type BomberEnemyState,
  type BomberGameState,
  type BomberPlayerState,
  directionDelta,
  inBounds,
} from '@/lib/minigame/bomber/types';

export function damagePlayer(
  state: BomberGameState,
  player: BomberPlayerState,
  sourceOwnerId: string,
  kickedThroughPortal = false,
): void {
  if (!player.alive || player.invulnTimer > 0) return;

  if (player.hasShield) {
    player.hasShield = false;
    player.invulnTimer = 1.6;
    emitBomberEvent(state, {
      type: 'shield_break',
      x: player.x,
      y: player.y,
      text: 'KHIÊN ĐỠ ĐÒN!',
      color: '#38bdf8',
    });
    return;
  }

  if (player.duckFamiliar) {
    player.duckFamiliar = false;
    player.invulnTimer = 1.9;
    emitBomberEvent(state, {
      type: 'duck_save',
      x: player.x,
      y: player.y,
      text: 'VỊT CAO SU CỨU MẠNG!',
      color: '#facc15',
    });
    return;
  }

  player.hp -= 1;
  if (player.hp > 0) {
    player.invulnTimer = 1.6;
    return;
  }

  player.hp = 0;
  player.alive = false;
  const deadCount = state.players.filter((p) => !p.alive).length;
  player.eliminatedOrder = deadCount;

  if (sourceOwnerId === player.id) {
    player.selfKills += 1;
    emitBomberEvent(state, {
      type: 'self_deploy',
      x: player.x,
      y: player.y,
      text: 'Tự nổ rồi!',
      color: '#f43f5e',
    });
    if (player.selfKills >= 3) {
      triggerEasterEggInMatch(
        state,
        'self_deploy_friday',
        player,
        player.x,
        player.y,
        'DEPLOY CHIỀU THỨ 6!',
      );
    }
  } else {
    const killer = state.players.find((p) => p.id === sourceOwnerId);
    if (killer && killer.id !== player.id) {
      killer.kills += 1;
      killer.score += 500;
      if (kickedThroughPortal) {
        triggerEasterEggInMatch(
          state,
          'portal_trickshot',
          killer,
          player.x,
          player.y,
          'THINKING WITH PORTALS!',
        );
      }
    }
  }
}

export function damageEnemy(
  state: BomberGameState,
  enemy: BomberEnemyState,
  blast: BomberBlastCell,
): void {
  if (!enemy.alive || enemy.invulnTimer > 0) return;

  // Ice blast freezes regular enemies for 3.5s
  if (blast.kind === 'ice' && !enemy.isBoss) {
    enemy.freezeTimer = 3.5;
  }

  // Shielded Knight blocks frontal blasts approaching from enemy.facing unless pierced or flanked
  if (enemy.shieldFront && blast.kind !== 'pierce' && !blast.isCenter) {
    const { dx, dy } = directionDelta(enemy.facing);
    const approachCol = Math.sign((blast.originCol ?? blast.col) - enemy.col);
    const approachRow = Math.sign((blast.originRow ?? blast.row) - enemy.row);
    if (approachCol === dx && approachRow === dy) {
      emitBomberEvent(state, {
        type: 'shield_break',
        x: enemy.x,
        y: enemy.y,
        text: 'CHẶN KHIÊN!',
        color: '#94a3b8',
      });
      enemy.invulnTimer = 0.45;
      return;
    }
  }

  enemy.hp -= 1;
  enemy.invulnTimer = enemy.isBoss ? 0.95 : 0.45;

  const owner = state.players.find((p) => p.id === blast.ownerId) ?? null;

  if (enemy.isBoss && enemy.hp > 0) {
    emitBomberEvent(state, {
      type: 'boss_hit',
      x: enemy.x,
      y: enemy.y,
      text: `BOSS -1 HP (${enemy.hp}/${enemy.maxHp})`,
      color: '#f97316',
    });
    // Boss phase transitions
    if (enemy.kind === 'boss_golem' && enemy.hp <= 3 && enemy.bossPhase === 1) {
      enemy.bossPhase = 2;
      spawnBossMinions(state, enemy, 'slime', 2);
    } else if (enemy.kind === 'boss_king') {
      if (enemy.hp <= 6 && enemy.bossPhase === 1) {
        enemy.bossPhase = 2;
        emitBomberEvent(state, {
          type: 'boss_warn',
          x: enemy.x,
          y: enemy.y,
          text: 'PHA 2: MƯA BOM XUYÊN CỔNG!',
          color: '#a855f7',
        });
      } else if (enemy.hp <= 3 && enemy.bossPhase === 2) {
        enemy.bossPhase = 3;
        emitBomberEvent(state, {
          type: 'boss_warn',
          x: enemy.x,
          y: enemy.y,
          text: 'PHA 3: CUỒNG NỘ THU HẸP ĐẤU TRƯỜNG!',
          color: '#ef4444',
        });
      }
    } else if (
      enemy.kind === 'boss_friday' &&
      enemy.hp <= 4 &&
      enemy.bossPhase === 1
    ) {
      enemy.bossPhase = 2;
      spawnBossMinions(state, enemy, 'bug_red', 2);
      emitBomberEvent(state, {
        type: 'boss_warn',
        x: enemy.x,
        y: enemy.y,
        text: 'HOTFIX KHẨN! MEMORY LEAK TRÀN RAM!',
        color: '#10b981',
      });
    }
    return;
  }

  if (enemy.hp > 0) {
    // Memory Leak splits once when damaged!
    if (enemy.kind === 'mem_leak' && (enemy.splitsRemaining ?? 0) > 0) {
      enemy.splitsRemaining = (enemy.splitsRemaining ?? 1) - 1;
      spawnBossMinions(state, enemy, 'bug_red', 1);
    }
    return;
  }

  enemy.hp = 0;
  enemy.alive = false;
  if (enemy.isBoss) {
    state.bossKilled = true;
  }
  if (owner) {
    owner.monstersKilled += 1;
    owner.score += enemy.scoreValue;
  }

  if (blast.kickedThroughPortal) {
    triggerEasterEggInMatch(
      state,
      'portal_trickshot',
      owner,
      enemy.x,
      enemy.y,
      'THINKING WITH PORTALS!',
    );
  }
}

export function spawnBossMinions(
  state: BomberGameState,
  source: BomberEnemyState,
  kind: 'slime' | 'bug_red',
  count: number,
): void {
  const candidates: ReadonlyArray<[number, number]> = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
    [1, 1],
    [-1, -1],
  ];
  let spawned = 0;
  for (const [dc, dr] of candidates) {
    if (spawned >= count) break;
    const c = source.col + dc;
    const r = source.row + dr;
    if (!inBounds(c, r) || isTileSolidForEntity(state, c, r)) continue;
    state.enemies.push({
      id: allocEntityId(state, 'minion'),
      kind,
      nameVi: kind === 'bug_red' ? 'Bug Đỏ 500' : 'Slime Lửa',
      x: c + 0.5,
      y: r + 0.5,
      col: c,
      row: r,
      facing: 'left',
      hp: 1,
      maxHp: 1,
      speed: kind === 'bug_red' ? 2.5 : 2.1,
      alive: true,
      isBoss: false,
      bossPhase: 1,
      bossActionTimer: 0,
      bossTelegraph: null,
      freezeTimer: 0,
      panicTimer: 0,
      shieldFront: false,
      moveDir: 'left',
      aiTimer: 0.4,
      invulnTimer: 0.6,
      scoreValue: 180,
      portalCooldown: 0,
    });
    spawned += 1;
  }
}
