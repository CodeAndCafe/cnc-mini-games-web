'use client';

import {
  BookOpen,
  Crown,
  LogOut,
  RotateCw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import React from 'react';

import type { BoardGameMeta } from '@/lib/minigame/board/boardThemes';
import type { BoardGameSlug } from '@/lib/minigame/board/boardTypes';

import { ArenaFullscreenButton } from '@/components/minigame/shared/ArenaFullscreenButton';

export interface BoardGameSalonBarProps {
  game: BoardGameSlug;
  meta: BoardGameMeta;
  roomCode?: string;
  skinId: string;
  xqVietLabels: boolean;
  showRules: boolean;
  muted: boolean;
  onSelectSkin: (skinId: string) => void;
  onToggleXqVietLabels: () => void;
  onToggleFlip: () => void;
  onToggleRules: () => void;
  onToggleMute: () => void;
  onExit: () => void;
}

export function BoardGameSalonBar({
  game,
  meta,
  roomCode,
  skinId,
  xqVietLabels,
  showRules,
  muted,
  onSelectSkin,
  onToggleXqVietLabels,
  onToggleFlip,
  onToggleRules,
  onToggleMute,
  onExit,
}: BoardGameSalonBarProps) {
  return (
    <div className="bg-salon-bar">
      <div className="bg-salon-group">
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#8c6a32] px-3 py-1.5 text-xs font-black text-white dark:bg-[#c8a45e] dark:text-slate-950">
          <Crown className="h-4 w-4" aria-hidden="true" />
          <span>{meta.nameVi}</span>
        </span>
        {roomCode ? (
          <span className="shrink-0 rounded-xl border border-[var(--bg-border)] bg-[var(--bg-elevated)] px-2.5 py-1 font-mono text-xs font-black text-[var(--bg-brass)]">
            Phòng {roomCode}
          </span>
        ) : null}
        <div className="bg-salon-skins">
          {meta.skins.map((s) => (
            <button
              key={s.id}
              type="button"
              data-active={skinId === s.id}
              onClick={() => onSelectSkin(s.id)}
              className="bg-salon-pill"
            >
              <span
                className="h-3 w-3 rounded-full border border-white/40"
                style={{ background: s.swatchPrimary }}
              />
              <span className="hidden sm:inline">{s.nameVi}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="bg-salon-actions">
        {game === 'xiangqi' ? (
          <button
            type="button"
            onClick={onToggleXqVietLabels}
            aria-label="Đổi mặt chữ trên quân Cờ Tướng"
            className="bg-salon-pill"
          >
            <span>{xqVietLabels ? 'Chữ Hán' : 'Hán-Việt'}</span>
          </button>
        ) : null}
        {meta.supportsFlip ? (
          <button
            type="button"
            onClick={onToggleFlip}
            aria-label="Xoay bàn cờ"
            className="bg-salon-pill"
          >
            <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden md:inline">Xoay bàn</span>
          </button>
        ) : null}
        <button
          type="button"
          data-active={showRules}
          onClick={onToggleRules}
          aria-label="Cẩm nang luật"
          className="bg-salon-pill"
        >
          <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden md:inline">Luật</span>
        </button>
        <button
          type="button"
          aria-label={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
          onClick={onToggleMute}
          className="bg-salon-pill"
        >
          {muted ? (
            <VolumeX className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Volume2 className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
        <ArenaFullscreenButton />
        <button
          type="button"
          onClick={onExit}
          className="inline-flex min-h-[34px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-rose-500/45 bg-rose-500/12 px-3 text-xs font-black text-rose-600 dark:text-rose-300"
        >
          <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Rời bàn</span>
        </button>
      </div>
    </div>
  );
}
