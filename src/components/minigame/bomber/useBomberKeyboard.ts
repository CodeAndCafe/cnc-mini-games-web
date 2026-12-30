'use client';

import { useEffect, useRef } from 'react';

import { KONAMI_SEQUENCE } from '@/lib/minigame/bomber/easterEggs';
import type { BomberMatchController } from '@/lib/minigame/bomber/matchController';
import type { BomberDirection } from '@/lib/minigame/bomber/types';

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable
  );
}

function keyToDirection(key: string): BomberDirection | null {
  switch (key) {
    case 'ArrowUp':
    case 'w':
    case 'W':
      return 'up';
    case 'ArrowDown':
    case 's':
    case 'S':
      return 'down';
    case 'ArrowLeft':
    case 'a':
    case 'A':
      return 'left';
    case 'ArrowRight':
    case 'd':
    case 'D':
      return 'right';
    default:
      return null;
  }
}

export interface UseBomberKeyboardOptions {
  controller: BomberMatchController;
  enabled: boolean;
  onToggleMute: () => void;
}

export function useBomberKeyboard({
  controller,
  enabled,
  onToggleMute,
}: UseBomberKeyboardOptions): void {
  const dirStackRef = useRef<BomberDirection[]>([]);
  const konamiIdxRef = useRef(0);

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return;

    const syncMove = () => {
      const stack = dirStackRef.current;
      controller.setMoveDirection(
        stack.length > 0 ? stack[stack.length - 1] : null,
      );
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (isEditableElement(e.target)) return;

      // Track Konami Code sequence (↑↑↓↓←→←→BA)
      const expected = KONAMI_SEQUENCE[konamiIdxRef.current];
      const normalized = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (normalized === expected) {
        konamiIdxRef.current += 1;
        if (konamiIdxRef.current >= KONAMI_SEQUENCE.length) {
          konamiIdxRef.current = 0;
          controller.triggerKonamiCode();
        }
      } else {
        konamiIdxRef.current = normalized === KONAMI_SEQUENCE[0] ? 1 : 0;
      }

      const dir = keyToDirection(e.key);
      if (dir) {
        e.preventDefault();
        if (!dirStackRef.current.includes(dir)) {
          dirStackRef.current.push(dir);
          syncMove();
        }
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        if (!e.repeat) controller.requestPlantBomb();
        return;
      }
      if (e.key === 'e' || e.key === 'E') {
        e.preventDefault();
        if (!e.repeat) controller.requestDetonateRemote();
        return;
      }
      if (e.key === 'f' || e.key === 'F' || e.key === 'Shift') {
        e.preventDefault();
        if (!e.repeat) controller.requestThrowBomb();
        return;
      }
      if (e.key === 'p' || e.key === 'P') {
        e.preventDefault();
        if (!e.repeat) controller.togglePause();
        return;
      }
      if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        if (!e.repeat) onToggleMute();
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      const dir = keyToDirection(e.key);
      if (!dir) return;
      dirStackRef.current = dirStackRef.current.filter((d) => d !== dir);
      syncMove();
    };

    const handleBlur = () => {
      dirStackRef.current = [];
      controller.setMoveDirection(null);
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
      dirStackRef.current = [];
      controller.setMoveDirection(null);
    };
  }, [controller, enabled, onToggleMute]);
}
