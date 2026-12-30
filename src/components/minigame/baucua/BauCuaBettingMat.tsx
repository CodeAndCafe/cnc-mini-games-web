'use client';

import {
  Flame,
  RotateCcw,
  Shield,
  Sparkles,
  Star,
  Trash2,
  Wand2,
  Zap,
} from 'lucide-react';
import React, { useRef } from 'react';

import {
  BAU_CUA_ASSETS,
  BAU_CUA_CHARM_LIST,
  BAU_CUA_CHIPS,
  BAU_CUA_FACE_LIST,
  BAU_CUA_MODE_CONFIGS,
  countFaceHits,
  sumBets,
} from '@/lib/minigame/baucua/rules';
import {
  type BauCuaCharmId,
  type BauCuaFace,
  type BauCuaGameState,
  type BauCuaPlayerState,
} from '@/lib/minigame/baucua/types';
import { cn } from '@/lib/utils';

export interface BauCuaBettingMatProps {
  state: BauCuaGameState;
  me: BauCuaPlayerState | null;
  isMyDealer: boolean;
  revealed: boolean;
  selectedChip: number;
  pickingCharmFace: boolean;
  busy: boolean;
  onSelectChip: (chip: number) => void;
  onBetFace: (face: BauCuaFace, tileRect: DOMRect | null) => void;
  onClearBets: () => void;
  onRepeatBets: () => void;
  onAllIn: () => void;
  onTriggerCharm: (charm: BauCuaCharmId) => void;
  onPickCharmFace: (face: BauCuaFace) => void;
  onCancelPickCharmFace: () => void;
  onPrimaryAction: () => void;
  primaryLabel: string;
  primaryDisabled: boolean;
}

export function BauCuaBettingMat({
  state,
  me,
  isMyDealer,
  revealed,
  selectedChip,
  pickingCharmFace,
  busy,
  onSelectChip,
  onBetFace,
  onClearBets,
  onRepeatBets,
  onAllIn,
  onTriggerCharm,
  onPickCharmFace,
  onCancelPickCharmFace,
  onPrimaryAction,
  primaryLabel,
  primaryDisabled,
}: BauCuaBettingMatProps) {
  const modeCfg = BAU_CUA_MODE_CONFIGS[state.mode];
  const tileRefs = useRef<Partial<Record<BauCuaFace, HTMLButtonElement | null>>>(
    {},
  );
  const myTotalBet = me ? sumBets(me.bets) : 0;
  const canBet =
    state.phase === 'betting' &&
    Boolean(me) &&
    !isMyDealer &&
    !me?.locked &&
    !busy;
  const hasLastBets = Boolean(me && sumBets(me.lastBets) > 0);

  return (
    <div className="space-y-3">
      {pickingCharmFace ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-300/70 bg-amber-500/20 px-3.5 py-2 text-xs font-black text-amber-100 shadow-md">
          <span className="inline-flex items-center gap-1.5">
            <Wand2 className="h-4 w-4 text-amber-300" aria-hidden="true" />
            <span>
              Chạm vào 1 trong 6 ô Linh Vật bên dưới để gắn Bùa Linh Vật (+1x)!
            </span>
          </span>
          <button
            type="button"
            onClick={onCancelPickCharmFace}
            className="rounded-lg bg-black/40 px-2.5 py-1 text-[11px] font-bold text-amber-200 hover:bg-black/60"
          >
            Hủy chọn
          </button>
        </div>
      ) : null}

      {/* 3x2 Illustrated Betting Board */}
      <div className="bc-mat-grid grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3">
        {BAU_CUA_FACE_LIST.map((spec) => {
          const myStake = me ? me.bets[spec.id] : 0;
          const totalTableStake = state.players.reduce(
            (acc, p) => acc + (p.bets[spec.id] || 0),
            0,
          );
          const otherCount = state.players.filter(
            (p) => p.id !== me?.id && p.bets[spec.id] > 0,
          ).length;
          const isLucky = modeCfg.luckyMascot && state.luckyMascot === spec.id;
          const isMyCharmFace =
            me?.activeCharm === 'lucky_charm' && me.charmFace === spec.id;
          const hits =
            revealed && state.currentDice
              ? countFaceHits(state.currentDice, spec.id, state.roundEvent)
              : 0;
          const isWinTile = revealed && hits > 0;
          const isTripleTile =
            isWinTile && state.isTriple && state.currentDice?.[0] === spec.id;

          return (
            <button
              key={spec.id}
              ref={(el) => {
                tileRefs.current[spec.id] = el;
              }}
              type="button"
              disabled={!canBet && !pickingCharmFace}
              onClick={() => {
                if (pickingCharmFace) {
                  onPickCharmFace(spec.id);
                  return;
                }
                if (!canBet) return;
                const rect =
                  tileRefs.current[spec.id]?.getBoundingClientRect() ?? null;
                onBetFace(spec.id, rect);
              }}
              className={cn(
                'group relative flex min-h-[126px] flex-col items-center justify-between overflow-hidden rounded-2xl border-2 bg-gradient-to-b from-amber-50/95 via-amber-100/90 to-orange-100/90 p-2.5 text-slate-900 shadow-lg transition-all duration-150 sm:min-h-[144px] sm:p-3',
                isWinTile
                  ? 'bc-tile-win border-yellow-300 from-amber-100 via-yellow-100 to-amber-200'
                  : pickingCharmFace
                    ? 'cursor-pointer border-amber-300 ring-2 ring-amber-400/60 hover:-translate-y-0.5'
                    : isMyCharmFace
                      ? 'border-fuchsia-400 ring-2 ring-fuchsia-400/50'
                      : myStake > 0
                        ? 'border-amber-400 ring-2 ring-amber-400/40'
                        : 'border-amber-700/40 hover:border-amber-400',
                canBet && 'active:scale-[0.98]',
                !canBet && !pickingCharmFace && 'opacity-95',
              )}
            >
              {/* Top corner badges */}
              <div className="flex w-full items-start justify-between gap-1">
                <span className="rounded-md bg-rose-900/90 px-2 py-0.5 text-[11px] font-black uppercase tracking-wide text-amber-100">
                  {spec.nameVi}
                </span>
                <div className="flex items-center gap-1">
                  {isLucky ? (
                    <span
                      title="Linh Vật May Mắn ván này (+1x lãi)"
                      className="inline-flex items-center gap-0.5 rounded-full bg-amber-500 px-1.5 py-0.5 text-[9.5px] font-black text-slate-950 shadow-sm"
                    >
                      <Star className="h-2.5 w-2.5 fill-current" aria-hidden="true" />
                      <span>+1x</span>
                    </span>
                  ) : null}
                  {isMyCharmFace ? (
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-fuchsia-600 px-1.5 py-0.5 text-[9.5px] font-black text-white shadow-sm">
                      <Wand2 className="h-2.5 w-2.5" aria-hidden="true" />
                      <span>Bùa</span>
                    </span>
                  ) : null}
                </div>
              </div>

              {/* Mascot Studio-HD Art */}
              <div className="relative my-1 flex items-center justify-center">
                <img
                  src={spec.imageUrl}
                  alt={spec.nameVi}
                  width={76}
                  height={76}
                  className="h-14 w-14 object-contain drop-shadow-md transition-transform duration-150 group-hover:scale-105 sm:h-[68px] sm:w-[68px]"
                />
                {isWinTile ? (
                  <span className="absolute -right-3 -top-2 rounded-full bg-rose-600 px-2 py-0.5 text-[10px] font-black text-yellow-200 shadow-md ring-2 ring-yellow-300">
                    {isTripleTile ? 'TAM BẢO!' : `x${hits}`}
                  </span>
                ) : null}
              </div>

              {/* Stacked Chip Display */}
              <div className="flex w-full items-center justify-between gap-1 text-[10.5px]">
                {myStake > 0 ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-amber-600/50 bg-amber-400 px-2 py-0.5 font-mono font-black text-slate-950 shadow-sm">
                    <img
                      src={BAU_CUA_ASSETS.chipGold}
                      alt=""
                      aria-hidden="true"
                      width={14}
                      height={14}
                      className="h-3.5 w-3.5 object-contain"
                    />
                    <span>{myStake.toLocaleString('vi-VN')}</span>
                  </span>
                ) : (
                  <span className="text-[10px] font-semibold text-amber-900/65">
                    {spec.folkHintVi}
                  </span>
                )}

                {totalTableStake > myStake ? (
                  <span className="rounded-full bg-rose-950/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-rose-950">
                    Bàn: {totalTableStake.toLocaleString('vi-VN')}
                    {otherCount > 0 ? ` (${otherCount})` : ''}
                  </span>
                ) : null}
              </div>
            </button>
          );
        })}
      </div>

      {/* Bottom Control Dock: Chips, Utility Actions, 3 Tet Charms & Primary CTA */}
      <div className="bc-bet-dock space-y-2.5 rounded-2xl border border-amber-400/35 bg-slate-950/85 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Chip Denominations */}
          <div
            role="group"
            aria-label="Chọn mệnh giá Xu cược"
            className="flex flex-wrap items-center gap-1.5"
          >
            {BAU_CUA_CHIPS.map((chip) => {
              const active = selectedChip === chip;
              return (
                <button
                  key={chip}
                  type="button"
                  disabled={!canBet}
                  onClick={() => onSelectChip(chip)}
                  className={cn(
                    'inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border px-3 font-mono text-xs font-black transition',
                    active
                      ? 'border-yellow-300 bg-gradient-to-b from-amber-400 to-amber-500 text-slate-950 shadow-md shadow-amber-500/30 ring-2 ring-yellow-300/60'
                      : 'border-amber-400/30 bg-rose-950/75 text-amber-100 hover:border-amber-300',
                    !canBet && 'opacity-50',
                  )}
                >
                  <img
                    src={BAU_CUA_ASSETS.chipGold}
                    alt=""
                    aria-hidden="true"
                    width={16}
                    height={16}
                    className="h-4 w-4 object-contain"
                  />
                  <span>{chip}</span>
                </button>
              );
            })}
          </div>

          {/* Quick Bet Utilities */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={!canBet || !hasLastBets}
              onClick={onRepeatBets}
              className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-amber-400/35 bg-white/10 px-2.5 text-xs font-bold text-amber-100 hover:bg-white/20 disabled:opacity-40"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Đặt Lại</span>
            </button>
            <button
              type="button"
              disabled={!canBet || myTotalBet <= 0}
              onClick={onClearBets}
              className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-rose-400/35 bg-rose-500/15 px-2.5 text-xs font-bold text-rose-200 hover:bg-rose-500/25 disabled:opacity-40"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Xóa</span>
            </button>
            <button
              type="button"
              disabled={!canBet || (me?.coins ?? 0) <= 0}
              onClick={onAllIn}
              className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-orange-300/60 bg-gradient-to-r from-orange-500 to-rose-600 px-3 text-xs font-black text-white shadow-sm hover:brightness-110 disabled:opacity-40"
            >
              <Flame className="h-3.5 w-3.5" aria-hidden="true" />
              <span>All-In</span>
            </button>
          </div>
        </div>

        {/* 3 Tet Charms Row + Primary Action Button */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-white/10 pt-2.5">
          {modeCfg.charms && me && !isMyDealer ? (
            <div className="flex flex-wrap items-center gap-1.5">
              {BAU_CUA_CHARM_LIST.map((ch) => {
                const rem = me.charmsRemaining[ch.id];
                const isSelected = me.activeCharm === ch.id;
                const Icon =
                  ch.id === 'double_kim_bai'
                    ? Zap
                    : ch.id === 'lucky_shield'
                      ? Shield
                      : Wand2;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    title={ch.descVi}
                    disabled={!canBet || rem <= 0}
                    onClick={() => onTriggerCharm(ch.id)}
                    className={cn(
                      'inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-2.5 text-[11px] font-extrabold transition',
                      isSelected
                        ? 'border-fuchsia-300 bg-fuchsia-600 text-white shadow-md shadow-fuchsia-500/30'
                        : rem > 0
                          ? 'border-amber-400/35 bg-amber-500/15 text-amber-100 hover:bg-amber-500/25'
                          : 'border-white/10 bg-black/30 text-white/40 line-through',
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{ch.shortVi}</span>
                    <span className="rounded bg-black/30 px-1 font-mono text-[10px]">
                      {rem}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="text-xs font-semibold text-amber-100/80">
              {isMyDealer ? (
                <span className="inline-flex items-center gap-1.5 text-amber-300">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  Bạn đang làm Nhà Cái ván này - nhấn Lắc Bát để mở thưởng!
                </span>
              ) : (
                <span>
                  Đã đặt:{' '}
                  <strong className="font-mono text-amber-300">
                    {myTotalBet.toLocaleString('vi-VN')}
                  </strong>{' '}
                  / {state.currentRoundMaxBet.toLocaleString('vi-VN')} Xu
                </span>
              )}
            </div>
          )}

          <button
            type="button"
            disabled={primaryDisabled}
            onClick={onPrimaryAction}
            className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 via-yellow-300 to-orange-400 px-6 text-sm font-black text-slate-950 shadow-lg shadow-amber-500/30 transition hover:brightness-110 active:scale-95 disabled:opacity-45"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            <span>{primaryLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
