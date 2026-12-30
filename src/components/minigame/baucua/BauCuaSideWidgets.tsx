'use client';

import {
  Check,
  Crown,
  Flame,
  History,
  Sparkles,
  Users,
} from 'lucide-react';
import React from 'react';

import {
  BAU_CUA_ASSETS,
  BAU_CUA_FACE_SPECS,
  BAU_CUA_MODE_CONFIGS,
  computeFaceHotColdStats,
  sumBets,
} from '@/lib/minigame/baucua/rules';
import type { BauCuaGameState } from '@/lib/minigame/baucua/types';
import { cn } from '@/lib/utils';

export interface BauCuaSideWidgetsProps {
  state: BauCuaGameState;
  myActorId: string;
  revealed: boolean;
}

export function BauCuaSideWidgets({
  state,
  myActorId,
  revealed,
}: BauCuaSideWidgetsProps) {
  const modeCfg = BAU_CUA_MODE_CONFIGS[state.mode];
  const recentRolls = state.roundHistory.slice(-8).reverse();
  const freqStats = computeFaceHotColdStats(state.roundHistory);

  const sortedSeats = [...state.players].sort((a, b) => {
    if (b.coins !== a.coins) return b.coins - a.coins;
    return a.seatIndex - b.seatIndex;
  });

  return (
    <div className="space-y-3">
      {/* Jackpot Pouch Card (Festival Chaos) */}
      {modeCfg.jackpot ? (
        <div className="flex items-center justify-between gap-3 rounded-2xl border-2 border-amber-400/55 bg-gradient-to-r from-amber-500/25 via-rose-900/75 to-amber-500/20 p-3 shadow-lg">
          <div className="flex items-center gap-2.5">
            <img
              src={BAU_CUA_ASSETS.jackpotPouch}
              alt="Hũ Nổ Lì Xì"
              width={48}
              height={48}
              className="h-12 w-12 shrink-0 rounded-xl border border-amber-300/45 bg-black/30 object-contain p-1"
            />
            <div>
              <p className="text-[10px] font-black uppercase tracking-wider text-amber-200">
                Hũ Nổ Lì Xì (Nổ khi Tam Bảo)
              </p>
              <p className="font-mono text-xl font-black text-yellow-300 drop-shadow">
                {state.jackpotPot.toLocaleString('vi-VN')} Xu
              </p>
            </div>
          </div>
          <Sparkles
            className="h-5 w-5 shrink-0 animate-pulse text-amber-300"
            aria-hidden="true"
          />
        </div>
      ) : null}

      {/* Table Roster (2-8 Players) */}
      <section className="rounded-2xl border border-amber-400/30 bg-black/45 p-3 backdrop-blur-md">
        <div className="mb-2 flex items-center justify-between gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 font-black uppercase tracking-wider text-amber-200">
            <Users className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Bàn Đấu ({state.players.length} người)</span>
          </span>
          <span className="text-[10px] font-bold text-amber-100/70">
            Ván {state.roundNumber}/{state.totalRounds}
          </span>
        </div>

        <div className="max-h-[250px] space-y-1.5 overflow-y-auto pr-0.5">
          {sortedSeats.map((p, idx) => {
            const isMe = p.id === myActorId;
            const isDealer =
              state.dealerSeatIndex !== null &&
              p.seatIndex === state.dealerSeatIndex;
            const wager = sumBets(p.bets);
            const showDelta = revealed && p.lastRoundDelta !== 0;

            return (
              <div
                key={p.id}
                className={cn(
                  'flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-xs',
                  isMe
                    ? 'border-amber-400/65 bg-amber-500/20 text-white'
                    : 'border-white/10 bg-white/5 text-amber-50',
                )}
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span className="font-mono w-4 shrink-0 text-[11px] font-black text-amber-300">
                    #{idx + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1">
                      <span className="max-w-[112px] truncate font-bold">
                        {p.displayName}
                      </span>
                      {isMe ? (
                        <span className="rounded bg-amber-400 px-1 text-[9px] font-black text-slate-950">
                          Bạn
                        </span>
                      ) : null}
                      {isDealer ? (
                        <span className="inline-flex items-center gap-0.5 rounded bg-rose-600 px-1.5 py-0.5 text-[9px] font-black text-white">
                          <Crown className="h-2.5 w-2.5" aria-hidden="true" />
                          Cái
                        </span>
                      ) : null}
                      {p.roundStreak >= 2 ? (
                        <span className="inline-flex items-center gap-0.5 rounded bg-orange-500/30 px-1 text-[9px] font-black text-orange-200">
                          <Flame className="h-2.5 w-2.5" aria-hidden="true" />
                          x{p.roundStreak}
                        </span>
                      ) : null}
                    </div>
                    <p className="text-[10px] text-amber-200/75">
                      {state.phase === 'betting' && wager > 0
                        ? `Đặt ${wager.toLocaleString('vi-VN')} Xu`
                        : p.locked && state.phase === 'betting'
                          ? 'Đã chốt cược'
                          : `Thắng ${p.roundsWon} ván`}
                      {p.locked && state.phase === 'betting' ? (
                        <Check
                          className="ml-1 inline h-3 w-3 text-emerald-400"
                          aria-hidden="true"
                        />
                      ) : null}
                    </p>
                  </div>
                </div>

                <div className="font-mono shrink-0 text-right">
                  <p className="font-black text-yellow-300">
                    {p.coins.toLocaleString('vi-VN')}
                  </p>
                  {showDelta ? (
                    <p
                      className={cn(
                        'text-[10px] font-extrabold',
                        p.lastRoundDelta > 0
                          ? 'text-emerald-300'
                          : 'text-rose-300',
                      )}
                    >
                      {p.lastRoundDelta > 0
                        ? `+${p.lastRoundDelta.toLocaleString('vi-VN')}`
                        : p.lastRoundDelta.toLocaleString('vi-VN')}
                    </p>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Cau Bau Cua: Last 8 Rolls Bead-Road + Hot/Cold % */}
      <section className="rounded-2xl border border-amber-400/30 bg-black/45 p-3 backdrop-blur-md">
        <div className="mb-2 flex items-center justify-between gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 font-black uppercase tracking-wider text-amber-200">
            <History className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Cầu Bầu Cua (8 ván gần nhất)</span>
          </span>
        </div>

        {recentRolls.length === 0 ? (
          <p className="rounded-xl bg-white/5 px-3 py-2.5 text-center text-[11px] text-amber-100/65">
            Chưa có kết quả lắc bát. Hãy đặt cược ván đầu tiên!
          </p>
        ) : (
          <div className="space-y-1.5">
            {recentRolls.map((rec) => (
              <div
                key={rec.roundNumber}
                className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/5 px-2.5 py-1.5 text-[11px]"
              >
                <span className="font-mono font-bold text-amber-200/80">
                  V{rec.roundNumber}
                </span>
                <div className="flex items-center gap-1.5">
                  {rec.dice.map((f, i) => (
                    <img
                      key={`${rec.roundNumber}-${i}`}
                      src={BAU_CUA_FACE_SPECS[f].imageUrl}
                      alt={BAU_CUA_FACE_SPECS[f].nameVi}
                      width={22}
                      height={22}
                      className="h-5 w-5 rounded bg-amber-50/90 object-contain p-0.5"
                    />
                  ))}
                </div>
                {rec.isTriple ? (
                  <span className="rounded bg-amber-400 px-1.5 py-0.5 text-[9px] font-black text-slate-950">
                    TAM BẢO
                  </span>
                ) : (
                  <span className="text-[10px] text-amber-100/65">
                    {BAU_CUA_FACE_SPECS[rec.luckyMascot].shortVi}
                  </span>
                )}
              </div>
            ))}
          </div>
        )}

        {/* Hot / Cold % Strip */}
        <div className="mt-2.5 grid grid-cols-3 gap-1.5 border-t border-white/10 pt-2.5">
          {freqStats.map((st) => {
            const spec = BAU_CUA_FACE_SPECS[st.face];
            return (
              <div
                key={st.face}
                className={cn(
                  'flex items-center justify-between gap-1 rounded-lg border px-1.5 py-1 text-[10px]',
                  st.status === 'hot'
                    ? 'border-orange-400/60 bg-orange-500/20 text-orange-100'
                    : st.status === 'cold'
                      ? 'border-sky-400/50 bg-sky-500/15 text-sky-100'
                      : 'border-white/10 bg-white/5 text-amber-100/85',
                )}
              >
                <span className="font-bold">{spec.shortVi}</span>
                <span className="font-mono font-black">{st.pct}%</span>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
