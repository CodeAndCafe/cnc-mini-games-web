'use client';

import {
  HelpCircle,
  LogOut,
  Timer,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import React from 'react';

import {
  PET_BY_ID,
  SKYGARDEN_MODE_CONFIGS,
  UI_ICON_SPRITES,
  WEATHER_CATALOG,
} from '@/lib/minigame/skygarden/catalog';
import type {
  SkyGardenMode,
  SkyGardenState,
} from '@/lib/minigame/skygarden/types';

import { SkyGardenSprite } from '@/components/minigame/skygarden/SkyGardenSprite';
import {
  type SkyGardenGuidedHint,
  SkyGardenFourStepGuide,
  SkyGardenGuidedHintBar,
} from '@/components/minigame/skygarden/SkyGardenVisualGuide';

export interface SkyGardenTopHudProps {
  mode: SkyGardenMode;
  roomCode?: string;
  myGarden: SkyGardenState;
  remainingSec: number | null;
  canFinishSoloEarly: boolean;
  muted: boolean;
  showGuide: boolean;
  nextHint: SkyGardenGuidedHint;
  onToggleGuide: () => void;
  onToggleMute: () => void;
  onFinishSoloEarly: () => void;
  onExit: () => void;
  onFollowHint: (hint: SkyGardenGuidedHint) => void;
  onOpenPetTab: () => void;
  fullscreenButton?: React.ReactNode;
}

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

export function SkyGardenTopHud({
  mode,
  roomCode,
  myGarden,
  remainingSec,
  canFinishSoloEarly,
  muted,
  showGuide,
  nextHint,
  onToggleGuide,
  onToggleMute,
  onFinishSoloEarly,
  onExit,
  onFollowHint,
  onOpenPetTab,
  fullscreenButton,
}: SkyGardenTopHudProps) {
  const modeCfg = SKYGARDEN_MODE_CONFIGS[mode];
  const weatherSpec = WEATHER_CATALOG[myGarden.weather.id] ?? WEATHER_CATALOG.sunny;
  const activePet = PET_BY_ID[myGarden.activePetId];

  return (
    <div className="space-y-2">
      <div className="sg-topbar">
        <div className="flex flex-wrap items-center gap-1.5">
          {/* Painted Mode Pill */}
          <span className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-2.5 py-1 text-xs font-black text-white shadow-sm">
            <SkyGardenSprite cell={modeCfg.sprite} size={22} alt={modeCfg.nameVi} />
            <span>{modeCfg.nameVi}</span>
          </span>

          {roomCode ? (
            <span className="rounded-xl border border-sky-500/40 bg-sky-500/15 px-2.5 py-1 font-mono text-xs font-black text-sky-700 dark:text-sky-300">
              Phòng {roomCode}
            </span>
          ) : null}

          {/* Painted Currency Badges */}
          <span
            title="Vàng Vườn Mây"
            className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-2 py-1 text-xs font-black text-[var(--ink-primary)]"
          >
            <SkyGardenSprite cell={UI_ICON_SPRITES.icon_gold} size={18} alt="Vàng" />
            {myGarden.gold.toLocaleString('vi-VN')}
          </span>
          <span
            title="Bụi Sao cường hóa chậu"
            className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-2 py-1 text-xs font-black text-sky-700 dark:text-sky-300"
          >
            <SkyGardenSprite
              cell={UI_ICON_SPRITES.icon_stardust}
              size={18}
              alt="Bụi Sao"
            />
            {myGarden.starDust}
          </span>
          <span
            title="Ngọc Trời"
            className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-2 py-1 text-xs font-black text-violet-700 dark:text-violet-300"
          >
            <SkyGardenSprite
              cell={UI_ICON_SPRITES.icon_sky_gem}
              size={18}
              alt="Ngọc Trời"
            />
            {myGarden.gems}
          </span>

          {/* Live Weather Sprite + Buff Summary */}
          <span
            title={`Thời tiết: ${weatherSpec.nameVi} (Tốc ${Math.round(weatherSpec.speedBps / 100)}%, Đột biến +${(weatherSpec.mutBonusBps / 100).toFixed(1)}%)`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-sky-500/35 bg-sky-500/12 px-2 py-1 text-[11px] font-black text-sky-800 dark:text-sky-200"
          >
            <SkyGardenSprite
              cell={weatherSpec.sprite}
              size={20}
              alt={weatherSpec.nameVi}
            />
            <span>{weatherSpec.nameVi}</span>
            <span className="hidden font-mono text-[10px] opacity-85 sm:inline">
              {Math.round(weatherSpec.speedBps / 100)}%
            </span>
          </span>

          {/* Active Pet Portrait */}
          {activePet ? (
            <button
              type="button"
              onClick={onOpenPetTab}
              title={`Linh thú đang canh: ${activePet.nameVi} (${activePet.roleVi})`}
              className="inline-flex items-center gap-1 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-2 py-1 text-[11px] font-black text-emerald-800 hover:bg-emerald-500/20 dark:text-emerald-200"
            >
              <SkyGardenSprite
                cell={activePet.sprite}
                size={20}
                alt={activePet.nameVi}
              />
              <span className="hidden md:inline">{activePet.nameVi}</span>
            </button>
          ) : null}

          <span className="inline-flex items-center gap-1 rounded-xl border border-emerald-500/35 bg-emerald-500/12 px-2.5 py-1 text-xs font-black text-emerald-700 dark:text-emerald-300">
            <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
            Lv.{myGarden.level} · {myGarden.prosperityScore.toLocaleString('vi-VN')} TV
          </span>

          {remainingSec !== null ? (
            <span className="inline-flex items-center gap-1 rounded-xl bg-rose-600 px-2.5 py-1 font-mono text-xs font-black text-white">
              <Timer className="h-3.5 w-3.5" aria-hidden="true" />
              {formatClock(remainingSec)}
            </span>
          ) : null}
        </div>

        <div className="flex items-center gap-1.5">
          {canFinishSoloEarly ? (
            <button
              type="button"
              onClick={onFinishSoloEarly}
              className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-emerald-500/45 bg-emerald-500/15 px-3 text-xs font-black text-emerald-700 dark:text-emerald-300"
            >
              Chốt điểm
            </button>
          ) : null}
          <button
            type="button"
            aria-label={showGuide ? 'Ẩn hướng dẫn nhanh' : 'Xem hướng dẫn nhanh 4 bước'}
            aria-expanded={showGuide}
            onClick={onToggleGuide}
            className={`inline-flex h-10 w-10 items-center justify-center rounded-xl border transition ${
              showGuide
                ? 'border-emerald-500 bg-emerald-600 text-white'
                : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--ink-primary)] hover:border-emerald-500/60'
            }`}
          >
            <HelpCircle className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label={muted ? 'Bật âm thanh Vườn Mây' : 'Tắt âm thanh Vườn Mây'}
            onClick={onToggleMute}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--ink-primary)]"
          >
            {muted ? (
              <VolumeX className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Volume2 className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
          {fullscreenButton}
          <button
            type="button"
            onClick={onExit}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/12 px-3 text-xs font-black text-rose-700 dark:text-rose-300"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>Rời vườn</span>
          </button>
        </div>
      </div>

      {showGuide ? (
        <div className="rounded-2xl border border-emerald-500/35 bg-[var(--surface-card)] p-3 shadow-sm">
          <SkyGardenFourStepGuide compact />
        </div>
      ) : null}

      <SkyGardenGuidedHintBar hint={nextHint} onFollowHint={onFollowHint} />
    </div>
  );
}
