import {
  emitBomberEvent,
  nextBomberRng,
  triggerEasterEggInMatch,
} from '@/lib/minigame/bomber/engineHazards';
import type {
  BomberGameState,
  BomberPlayerState,
  BomberPowerUpItem,
  BomberSkullCurse,
} from '@/lib/minigame/bomber/types';

const SKULL_CURSES: readonly BomberSkullCurse[] = [
  'slow',
  'reverse',
  'auto_bomb',
  'no_bomb',
];

export function applyPowerUpToPlayer(
  state: BomberGameState,
  player: BomberPlayerState,
  item: BomberPowerUpItem,
): void {
  player.powerupsCollected += 1;
  player.score += 100;

  switch (item.kind) {
    case 'bomb':
      player.bombsMax = Math.min(7, player.bombsMax + 1);
      emitBomberEvent(state, {
        type: 'pickup',
        x: player.x,
        y: player.y,
        text: '+1 BOM!',
        color: '#fbbf24',
      });
      break;
    case 'flame':
      player.flameRange = Math.min(7, player.flameRange + 1);
      emitBomberEvent(state, {
        type: 'pickup',
        x: player.x,
        y: player.y,
        text: '+1 TẦM LỬA!',
        color: '#f97316',
      });
      break;
    case 'speed':
      player.speed = Math.min(6.6, player.speed + 0.55);
      emitBomberEvent(state, {
        type: 'pickup',
        x: player.x,
        y: player.y,
        text: '+TỐC ĐỘ!',
        color: '#38bdf8',
      });
      break;
    case 'shield':
      player.hasShield = true;
      emitBomberEvent(state, {
        type: 'pickup',
        x: player.x,
        y: player.y,
        text: 'KHIÊN BẢO VỆ!',
        color: '#22d3ee',
      });
      break;
    case 'kick':
      player.hasKick = true;
      emitBomberEvent(state, {
        type: 'pickup',
        x: player.x,
        y: player.y,
        text: 'GIÀY ĐÁ BOM!',
        color: '#60a5fa',
      });
      break;
    case 'throw':
      player.hasThrow = true;
      emitBomberEvent(state, {
        type: 'pickup',
        x: player.x,
        y: player.y,
        text: 'GĂNG NÉM BOM (F)!',
        color: '#a78bfa',
      });
      break;
    case 'remote':
      player.hasRemote = true;
      emitBomberEvent(state, {
        type: 'pickup',
        x: player.x,
        y: player.y,
        text: 'KÍCH NỔ TỪ XA (E)!',
        color: '#f43f5e',
      });
      break;
    case 'pierce':
      player.hasPierce = true;
      emitBomberEvent(state, {
        type: 'pickup',
        x: player.x,
        y: player.y,
        text: 'BOM XUYÊN GẠCH!',
        color: '#ec4899',
      });
      break;
    case 'ice_bomb':
      player.hasIceBomb = true;
      emitBomberEvent(state, {
        type: 'pickup',
        x: player.x,
        y: player.y,
        text: 'BOM BĂNG ĐÓNG CỨNG!',
        color: '#38bdf8',
      });
      break;
    case 'star':
      player.invulnTimer = Math.max(player.invulnTimer, 7.0);
      emitBomberEvent(state, {
        type: 'pickup',
        x: player.x,
        y: player.y,
        text: 'SAO BẤT TỬ 7s!',
        color: '#facc15',
      });
      break;
    case 'skull': {
      const curse =
        SKULL_CURSES[Math.floor(nextBomberRng(state) * SKULL_CURSES.length)] ??
        'slow';
      player.skullCurse = curse;
      player.skullTimer = 7.0;
      emitBomberEvent(state, {
        type: 'pickup',
        x: player.x,
        y: player.y,
        text: 'ĐẦU LÂU NGUYỀN RỦA!',
        color: '#a855f7',
      });
      break;
    }
    case 'bug_shard':
      state.bugShardsFound += 1;
      player.score += 404;
      emitBomberEvent(state, {
        type: 'shard',
        x: player.x,
        y: player.y,
        text: 'MẢNH BUG 404!',
        color: '#34d399',
      });
      break;
    case 'phin_coffee':
      player.caffeineTimer = 8.0;
      triggerEasterEggInMatch(
        state,
        'phin_coffee_rush',
        player,
        player.x,
        player.y,
        'PHIN CÀ PHÊ TĂNG TỐC!',
      );
      break;
    case 'rubber_duck':
      player.duckFamiliar = true;
      triggerEasterEggInMatch(
        state,
        'rubber_duck',
        player,
        player.x,
        player.y,
        'VỊT CAO SU DEBUG HỘ MỆNH!',
      );
      break;
    case 'kitten_bomb':
      player.nextBombKitten = true;
      triggerEasterEggInMatch(
        state,
        'exploding_kitten_bomb',
        player,
        player.x,
        player.y,
        'BOM MÈO NỔ ĐẠI CHIẾN!',
      );
      break;
    case 'uno_reverse':
      for (const enemy of state.enemies) {
        if (enemy.alive) {
          enemy.panicTimer = 6.0;
        }
      }
      emitBomberEvent(state, {
        type: 'uno_panic',
        x: player.x,
        y: player.y,
        text: 'UNO REVERSE! QUÁI BỎ CHẠY!',
        color: '#e11d48',
      });
      triggerEasterEggInMatch(
        state,
        'uno_reverse_panic',
        player,
        player.x,
        player.y,
        'THẺ ĐẢO CHIỀU UNO!',
      );
      break;
    case 'monopoly_box':
      player.hasShield = true;
      emitBomberEvent(state, {
        type: 'monopoly_jackpot',
        x: player.x,
        y: player.y,
        text: 'Qua ô Bắt Đầu +200.000Đ!',
        color: '#10b981',
      });
      triggerEasterEggInMatch(
        state,
        'monopoly_jackpot',
        player,
        player.x,
        player.y,
        'Qua ô Bắt Đầu +200.000Đ!',
      );
      break;
    case 'gunny_chicken':
      player.hasThrow = true;
      player.nextThrowChicken = true;
      triggerEasterEggInMatch(
        state,
        'gunny_chicken_toss',
        player,
        player.x,
        player.y,
        'PHÁO GÀ GUNNY II SẴN SÀNG!',
      );
      break;
  }
}

export function applyKonamiEasterEgg(
  state: BomberGameState,
  playerId = 'p1',
): boolean {
  const player =
    state.players.find((p) => p.id === playerId) ?? state.players[0] ?? null;
  if (player) {
    player.characterId = 'golden';
  }
  state.rainbowTrail = true;
  return triggerEasterEggInMatch(
    state,
    'konami_gold',
    player,
    player?.x ?? 7.5,
    player?.y ?? 5.5,
    'KONAMI GOLDEN BOMBER! +1000',
  );
}

export function applyExternalFridayEasterEgg(
  state: BomberGameState,
  playerId = 'p1',
): boolean {
  const player =
    state.players.find((p) => p.id === playerId) ?? state.players[0] ?? null;
  return triggerEasterEggInMatch(
    state,
    'self_deploy_friday',
    player,
    player?.x ?? 7.5,
    player?.y ?? 5.5,
    'DEPLOY CHIỀU THỨ 6!',
  );
}
