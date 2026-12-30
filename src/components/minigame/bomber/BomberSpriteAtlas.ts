import {
  BOMBER_BACKDROP_FILES,
  BOMBER_CHARACTER_SPRITE_FILES,
  BOMBER_ENEMY_SPRITE_FILES,
  resolveBomberAssetUrl,
} from '@/lib/minigame/bomber/characters';
import type {
  BomberCharacterId,
  BomberEnemyKind,
  BomberMapId,
} from '@/lib/minigame/bomber/types';

interface SpriteCacheEntry {
  img: HTMLImageElement;
  loaded: boolean;
  failed: boolean;
}

const spriteCache = new Map<string, SpriteCacheEntry>();
let prewarmed = false;

function getOrLoadSprite(url: string): HTMLImageElement | null {
  if (typeof window === 'undefined' || typeof Image === 'undefined') {
    return null;
  }
  let entry = spriteCache.get(url);
  if (!entry) {
    const img = new Image();
    img.decoding = 'async';
    entry = { img, loaded: false, failed: false };
    const captured = entry;
    img.onload = () => {
      captured.loaded = true;
    };
    img.onerror = () => {
      captured.failed = true;
    };
    img.src = url;
    spriteCache.set(url, entry);
  }
  if (entry.failed) return null;
  if (entry.loaded || (entry.img.complete && entry.img.naturalWidth > 0)) {
    entry.loaded = true;
    return entry.img;
  }
  return null;
}

export function prewarmBomberSprites(): void {
  if (prewarmed || typeof window === 'undefined') return;
  prewarmed = true;
  for (const file of Object.values(BOMBER_CHARACTER_SPRITE_FILES)) {
    getOrLoadSprite(resolveBomberAssetUrl(file));
  }
  for (const file of Object.values(BOMBER_ENEMY_SPRITE_FILES)) {
    getOrLoadSprite(resolveBomberAssetUrl(file));
  }
  for (const file of Object.values(BOMBER_BACKDROP_FILES)) {
    getOrLoadSprite(resolveBomberAssetUrl(file));
  }
}

export function getBomberCharacterSprite(
  id: BomberCharacterId,
): HTMLImageElement | null {
  const file =
    BOMBER_CHARACTER_SPRITE_FILES[id] ?? BOMBER_CHARACTER_SPRITE_FILES.classic;
  return getOrLoadSprite(resolveBomberAssetUrl(file));
}

export function getBomberEnemySprite(
  kind: BomberEnemyKind,
): HTMLImageElement | null {
  const file = BOMBER_ENEMY_SPRITE_FILES[kind];
  if (!file) return null;
  return getOrLoadSprite(resolveBomberAssetUrl(file));
}

export function getBomberBackdropImage(
  mapId: BomberMapId,
): HTMLImageElement | null {
  const file =
    BOMBER_BACKDROP_FILES[mapId] ?? BOMBER_BACKDROP_FILES.cafe_plaza;
  return getOrLoadSprite(resolveBomberAssetUrl(file));
}
