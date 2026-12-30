'use client';

import {
  BookOpen,
  Coins,
  Crown,
  Flame,
  LogOut,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import '@/styles/minigame-baucua.css';

import {
  leaveBauCuaRoom,
  recordBauCuaSoloMatch,
  submitBauCuaAction,
  subscribeBauCuaRoomStream,
} from '@/lib/minigame/baucua/api';
import {
  applyBauCuaAction,
  createBauCuaMatch,
} from '@/lib/minigame/baucua/engine';
import {
  BAU_CUA_ASSETS,
  BAU_CUA_CHIPS,
  BAU_CUA_MODE_CONFIGS,
  getRoundEventMeta,
  sumBets,
} from '@/lib/minigame/baucua/rules';
import {
  isBauCuaSfxMuted,
  playBauCuaSfx,
  prewarmBauCuaSfx,
  toggleBauCuaSfxMuted,
} from '@/lib/minigame/baucua/soundFx';
import type {
  BauCuaActionPayload,
  BauCuaCharmId,
  BauCuaFace,
  BauCuaGameState,
  BauCuaLocalLaunchConfig,
  BauCuaRoomSnapshot,
} from '@/lib/minigame/baucua/types';
import {
  type GameResultEnvelope,
  verifyBauCuaResult,
} from '@/lib/minigame/verifier';

import {
  type BauCuaBowlVisualStage,
  BauCua3DDiceStage,
} from '@/components/minigame/baucua/BauCua3DDiceStage';
import { BauCuaBettingMat } from '@/components/minigame/baucua/BauCuaBettingMat';
import { BauCuaRulesSection } from '@/components/minigame/baucua/BauCuaRulesSection';
import { BauCuaSideWidgets } from '@/components/minigame/baucua/BauCuaSideWidgets';
import {
  type BauCuaVfxHandle,
  BauCuaVfxCanvas,
} from '@/components/minigame/baucua/BauCuaVfxCanvas';
import { BauCuaVictoryModal } from '@/components/minigame/baucua/BauCuaVictoryModal';
import { ArenaFullscreenButton } from '@/components/minigame/shared/ArenaFullscreenButton';

export interface BauCuaGameShellProps {
  initialState?: BauCuaGameState;
  initialVerifiedResult?: GameResultEnvelope | null;
  localConfig?: BauCuaLocalLaunchConfig;
  roomId?: string;
  roomCode?: string;
  myPlayerId?: string;
  isHost?: boolean;
  hostActorId?: string;
  authToken?: string;
  replaying: boolean;
  onExit: () => void;
  onRematch: () => void;
  onFollowRematch?: (
    rematchRoomId: string,
    room?: BauCuaRoomSnapshot | null,
  ) => void;
  onRoomClosed?: (reason?: string) => void;
  onMatchFinished?: () => void;
}

export default function BauCuaGameShell({
  initialState,
  initialVerifiedResult,
  localConfig,
  roomId,
  roomCode,
  myPlayerId,
  isHost,
  hostActorId,
  authToken,
  replaying,
  onExit,
  onRematch,
  onFollowRematch,
  onRoomClosed,
  onMatchFinished,
}: BauCuaGameShellProps) {
  const isOnline = Boolean(roomId);
  const myActorId = myPlayerId || 'p1';

  const [state, setState] = useState<BauCuaGameState>(() => {
    if (initialState) return initialState;
    return createBauCuaMatch(
      localConfig ?? {
        mode: 'festival_chaos',
        playerCount: 4,
        playerName: 'Khách Xuân',
        isGuest: true,
      },
    );
  });
  const [serverVerified, setServerVerified] =
    useState<GameResultEnvelope | null>(initialVerifiedResult ?? null);
  const [liveHostActorId, setLiveHostActorId] = useState<string>(
    hostActorId ?? '',
  );
  const [liveIsHost, setLiveIsHost] = useState<boolean>(Boolean(isHost));
  const [selectedChip, setSelectedChip] = useState<number>(100);
  const [pickingCharmFace, setPickingCharmFace] = useState(false);
  const [visualStage, setVisualStage] = useState<BauCuaBowlVisualStage>(() =>
    initialState?.phase === 'round_result' || initialState?.phase === 'finished'
      ? 'revealed'
      : 'docked',
  );
  const [rollCount, setRollCount] = useState(
    initialState?.roundHistory.length ?? 0,
  );
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);

  const arenaRef = useRef<HTMLDivElement | null>(null);
  const vfxRef = useRef<BauCuaVfxHandle | null>(null);
  const exitingRef = useRef(false);
  const shakeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastRollCountRef = useRef(initialState?.roundHistory.length ?? 0);
  const recordedMatchIdRef = useRef<string | null>(null);
  const finishedNotifiedRef = useRef<string | null>(null);

  useEffect(() => {
    setMuted(isBauCuaSfxMuted());
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
    return () => {
      if (shakeTimerRef.current) clearTimeout(shakeTimerRef.current);
    };
  }, []);

  // Online SSE stream sync
  useEffect(() => {
    if (!roomId) return;
    return subscribeBauCuaRoomStream(roomId, {
      authToken,
      onRoomUpdate: (updated) => {
        if (updated.gameState) {
          setState(updated.gameState);
        }
        if (updated.hostActorId) {
          setLiveHostActorId(updated.hostActorId);
        }
        if (typeof updated.isHost === 'boolean') {
          setLiveIsHost(updated.isHost);
        }
        if (updated.verifiedResult) {
          setServerVerified(updated.verifiedResult);
        }
      },
      onRematch: (nextRoomId, nextRoom) => {
        onFollowRematch?.(nextRoomId, nextRoom);
      },
      onRoomClosed: (reason) => {
        if (exitingRef.current) return;
        onRoomClosed?.(reason);
      },
    });
  }, [authToken, onFollowRematch, onRoomClosed, roomId]);

  // Trigger 3D bowl shake -> Nặn Bát peek whenever a new round is rolled
  useEffect(() => {
    if (state.roundHistory.length > lastRollCountRef.current) {
      lastRollCountRef.current = state.roundHistory.length;
      setRollCount(state.roundHistory.length);
      setPickingCharmFace(false);
      setVisualStage('shaking');
      playBauCuaSfx('bowl_descend');
      playBauCuaSfx('bowl_rattle', state.roundHistory.length);
      if (shakeTimerRef.current) clearTimeout(shakeTimerRef.current);
      shakeTimerRef.current = setTimeout(() => {
        setVisualStage('peeking');
      }, 900);
    } else if (state.phase === 'betting' && visualStage !== 'docked') {
      setVisualStage('docked');
    }
  }, [state.phase, state.roundHistory.length, visualStage]);

  // Persist Solo match record & notify leaderboard refresh on match finish
  useEffect(() => {
    if (state.phase !== 'finished') return;
    if (finishedNotifiedRef.current === state.matchId) return;
    finishedNotifiedRef.current = state.matchId;

    const myStanding = state.standings.find((s) => s.playerId === myActorId);
    const won = !state.isDraw && state.winnerId === myActorId;
    if (won || state.isDraw) {
      playBauCuaSfx('victory_fanfare');
      vfxRef.current?.spawnFireworks(4);
    }

    if (!isOnline && recordedMatchIdRef.current !== state.matchId) {
      recordedMatchIdRef.current = state.matchId;
      const startMs = Date.parse(state.startedAt);
      const endMs = state.finishedAt ? Date.parse(state.finishedAt) : Date.now();
      const durationSec =
        Number.isFinite(startMs) && Number.isFinite(endMs)
          ? Math.max(1, Math.round((endMs - startMs) / 1000))
          : state.roundHistory.length * 10;
      const meRow = state.players.find((p) => p.id === myActorId);
      if (meRow) {
        let bestRoundGain = 0;
        for (const rec of state.roundHistory) {
          const sp = rec.seatPayouts.find((p) => p.playerId === meRow.id);
          if (sp && sp.netDelta > bestRoundGain) {
            bestRoundGain = sp.netDelta;
          }
        }
        void recordBauCuaSoloMatch(
          {
            matchId: state.matchId,
            mode: state.mode,
            durationSec,
            finalCoins: meRow.coins,
            startingCoins: meRow.startingCoins,
            netProfit: meRow.netProfit,
            roundsPlayed: state.roundHistory.length,
            roundsWon: meRow.roundsWon,
            tripleHits: meRow.tripleHits,
            jackpotsWon: meRow.jackpotsWon,
            dealerWins: meRow.dealerWins,
            bestRoundStreak: meRow.bestRoundStreak,
            bestRoundGain,
            rescuesUsed: meRow.rescuesUsed,
            placement: myStanding?.rank ?? 1,
            playerCount: state.players.length,
            won,
            isDraw: state.isDraw,
            roundHistory: state.roundHistory.map((r) => ({
              roundNumber: r.roundNumber,
              dice: r.dice,
              luckyMascot: r.luckyMascot,
              event: r.event,
              isTriple: r.isTriple,
            })),
            standings: state.standings,
          },
          { authToken },
        ).then((res) => {
          if (res.result?.verifiedResult) {
            setServerVerified(res.result.verifiedResult);
          }
          onMatchFinished?.();
        });
        return;
      }
    }

    onMatchFinished?.();
  }, [authToken, isOnline, myActorId, onMatchFinished, state]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2600);
  }, []);

  const dispatchAction = useCallback(
    async (action: BauCuaActionPayload): Promise<boolean> => {
      prewarmBauCuaSfx();
      if (isOnline && roomId) {
        setBusy(true);
        try {
          const res = await submitBauCuaAction(roomId, action, { authToken });
          if (res.room?.gameState) {
            setState(res.room.gameState);
            if (res.room.hostActorId) {
              setLiveHostActorId(res.room.hostActorId);
            }
            if (typeof res.room.isHost === 'boolean') {
              setLiveIsHost(res.room.isHost);
            }
            if (res.room.verifiedResult) {
              setServerVerified(res.room.verifiedResult);
            }
            return true;
          }
          if (res.error) showToast(res.error);
          return false;
        } finally {
          setBusy(false);
        }
      }

      const applied = applyBauCuaAction(state, myActorId, action);
      if (applied.ok) {
        setState(applied.state);
        return true;
      }
      if (applied.error) showToast(applied.error);
      return false;
    },
    [authToken, isOnline, myActorId, roomId, showToast, state],
  );

  const me = useMemo(
    () => state.players.find((p) => p.id === myActorId) ?? state.players[0] ?? null,
    [myActorId, state.players],
  );
  const isMyDealer = Boolean(
    me &&
      state.dealerSeatIndex !== null &&
      me.seatIndex === state.dealerSeatIndex,
  );
  const effectiveIsHost =
    !isOnline ||
    Boolean(liveIsHost || (liveHostActorId && liveHostActorId === myActorId));
  const allHumansLocked = useMemo(() => {
    const humans = state.players.filter((p) => !p.isBot);
    if (humans.length === 0) return true;
    return humans.every(
      (p) =>
        p.locked ||
        (state.dealerSeatIndex !== null &&
          p.seatIndex === state.dealerSeatIndex),
    );
  }, [state.dealerSeatIndex, state.players]);
  const canShakeOnline =
    !isOnline || effectiveIsHost || isMyDealer || allHumansLocked;
  const revealed = visualStage === 'revealed';
  const modeCfg = BAU_CUA_MODE_CONFIGS[state.mode];
  const eventMeta = getRoundEventMeta(state.roundEvent, state.roundNumber);

  const handleBetFace = (face: BauCuaFace, tileRect: DOMRect | null) => {
    void dispatchAction({ type: 'bet', face, amount: selectedChip }).then(
      (ok) => {
        if (!ok) return;
        const chipIdx = BAU_CUA_CHIPS.indexOf(
          selectedChip as (typeof BAU_CUA_CHIPS)[number],
        );
        playBauCuaSfx('chip_clink', Math.max(0, chipIdx));
        if (tileRect && arenaRef.current) {
          const aRect = arenaRef.current.getBoundingClientRect();
          vfxRef.current?.spawnChipArc(
            aRect.left + aRect.width * 0.5,
            aRect.bottom - 52,
            tileRect.left + tileRect.width * 0.5,
            tileRect.top + tileRect.height * 0.5,
            String(selectedChip),
          );
        }
      },
    );
  };

  const handleClearBets = () => {
    void dispatchAction({ type: 'clear_bets' }).then((ok) => {
      if (ok) playBauCuaSfx('chip_clear');
    });
  };

  const handleRepeatBets = () => {
    void dispatchAction({ type: 'repeat_bets' }).then((ok) => {
      if (ok) playBauCuaSfx('chip_clink', 2);
    });
  };

  const handleAllIn = () => {
    if (!me) return;
    const myTotal = sumBets(me.bets);
    const maxAdd = Math.min(me.coins, state.currentRoundMaxBet - myTotal);
    if (maxAdd <= 0) {
      showToast(`Đã đạt hạn mức tối đa ${state.currentRoundMaxBet} Xu/ván.`);
      return;
    }
    // Place All-In on the face with highest existing stake, else Lucky Mascot
    let targetFace: BauCuaFace = state.luckyMascot;
    let bestStake = 0;
    for (const f of ['bau', 'cua', 'tom', 'ca', 'ga', 'nai'] as const) {
      if (me.bets[f] > bestStake) {
        bestStake = me.bets[f];
        targetFace = f;
      }
    }
    void dispatchAction({ type: 'bet', face: targetFace, amount: maxAdd }).then(
      (ok) => {
        if (ok) {
          playBauCuaSfx('chip_clink', 4);
          showToast(`All-In +${maxAdd.toLocaleString('vi-VN')} Xu!`);
        }
      },
    );
  };

  const handleTriggerCharm = (charm: BauCuaCharmId) => {
    if (charm === 'lucky_charm') {
      if (me?.activeCharm === 'lucky_charm') {
        void dispatchAction({
          type: 'use_charm',
          charm: 'lucky_charm',
          face: me.charmFace ?? state.luckyMascot,
        });
        setPickingCharmFace(false);
        return;
      }
      setPickingCharmFace(true);
      playBauCuaSfx('ui_click');
      return;
    }
    setPickingCharmFace(false);
    void dispatchAction({ type: 'use_charm', charm }).then((ok) => {
      if (ok) playBauCuaSfx('charm_activate');
    });
  };

  const handlePickCharmFace = (face: BauCuaFace) => {
    setPickingCharmFace(false);
    void dispatchAction({
      type: 'use_charm',
      charm: 'lucky_charm',
      face,
    }).then((ok) => {
      if (ok) playBauCuaSfx('charm_activate');
    });
  };

  const handleRevealComplete = useCallback(() => {
    setVisualStage('revealed');
    const aRect = arenaRef.current?.getBoundingClientRect();
    const cx = aRect ? aRect.left + aRect.width * 0.5 : 420;
    const cy = aRect ? aRect.top + 190 : 220;
    const myPayout = me?.lastRoundBreakdown ?? null;
    const latestRec = state.roundHistory[state.roundHistory.length - 1];

    if (state.isTriple || latestRec?.jackpotTriggered) {
      playBauCuaSfx('triple_gong');
      vfxRef.current?.spawnFireworks(5);
      vfxRef.current?.spawnCoinFountain(cx, cy, 34);
    } else if (myPayout && myPayout.netDelta > 0) {
      playBauCuaSfx('win_chime');
      vfxRef.current?.spawnCoinFountain(cx, cy, 24);
    } else if (myPayout && myPayout.netDelta < 0) {
      playBauCuaSfx('lose_thud');
    }

    if (myPayout && myPayout.netDelta !== 0) {
      const text =
        myPayout.netDelta > 0
          ? `+${myPayout.netDelta.toLocaleString('vi-VN')} Xu`
          : `${myPayout.netDelta.toLocaleString('vi-VN')} Xu`;
      vfxRef.current?.spawnFloatingText(
        cx,
        cy - 20,
        text,
        myPayout.netDelta > 0 ? '#fde047' : '#fda4af',
      );
    }
  }, [me?.lastRoundBreakdown, state.isTriple, state.roundHistory]);

  const handlePrimaryAction = () => {
    if (visualStage === 'peeking') {
      playBauCuaSfx('bowl_whoosh');
      handleRevealComplete();
      return;
    }
    if (state.phase === 'betting') {
      if (!canShakeOnline) {
        if (!me?.locked) {
          void dispatchAction({ type: 'lock_bets' });
        }
        return;
      }
      void dispatchAction({ type: 'shake_reveal' });
      return;
    }
    if (state.phase === 'round_result' && revealed) {
      void dispatchAction({ type: 'next_round' });
    }
  };

  const primaryLabel =
    visualStage === 'shaking'
      ? 'Đang lắc bát...'
      : visualStage === 'peeking'
        ? 'Mở Ngay!'
        : state.phase === 'round_result'
          ? state.roundNumber >= state.totalRounds
            ? 'Xem Bảng Tổng Kết'
            : `Sang Ván ${state.roundNumber + 1}/${state.totalRounds}`
          : !canShakeOnline
            ? me?.locked
              ? 'Đã Chốt - Chờ Lắc Bát...'
              : 'Chốt Cược'
            : isMyDealer
              ? 'Lắc Bát (Nhà Cái)'
              : 'Lắc Bát Ngay!';

  const primaryDisabled =
    busy ||
    visualStage === 'shaking' ||
    state.phase === 'finished' ||
    (state.phase === 'betting' && !canShakeOnline && Boolean(me?.locked));

  const handleExit = () => {
    exitingRef.current = true;
    if (isOnline && roomId) {
      void leaveBauCuaRoom(roomId, { authToken });
    }
    onExit();
  };

  const verifiedEnvelope = useMemo(() => {
    if (state.phase !== 'finished') return null;
    return verifyBauCuaResult(state, {
      myActorId,
      isOffline: !isOnline && !serverVerified,
      serverVerified,
    });
  }, [isOnline, myActorId, serverVerified, state]);

  const myBreakdown = revealed ? me?.lastRoundBreakdown : null;

  return (
    <section
      aria-label="Bàn Đấu Bầu Cua Tôm Cá 3D"
      className="bc-shell-root space-y-3 pb-10"
    >
      {/* Top Arena HUD Bar */}
      <div className="bc-topbar flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-amber-500/40 bg-gradient-to-r from-rose-950 via-red-950 to-amber-950 px-4 py-2.5 text-white shadow-lg">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/20 px-3 py-1 text-xs font-black text-amber-200">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{modeCfg.nameVi}</span>
          </span>
          <span className="font-mono rounded-full border border-white/20 bg-black/35 px-3 py-1 text-xs font-black text-white">
            Ván {state.roundNumber}/{state.totalRounds}
          </span>
          {roomCode ? (
            <span className="font-mono rounded-full border border-rose-300/40 bg-rose-500/25 px-2.5 py-1 text-xs font-black text-rose-100">
              #{roomCode}
            </span>
          ) : null}
          {isMyDealer ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-1 text-xs font-black text-slate-950">
              <Crown className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Nhà Cái</span>
            </span>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {me ? (
            <div className="inline-flex items-center gap-2 rounded-xl border border-amber-400/50 bg-black/45 px-3 py-1.5 font-mono text-sm font-black text-yellow-300 shadow-inner">
              <Coins className="h-4 w-4 text-amber-400" aria-hidden="true" />
              <span>{me.coins.toLocaleString('vi-VN')} Xu</span>
              {me.roundStreak >= 2 ? (
                <span className="inline-flex items-center gap-0.5 rounded-md bg-orange-500/35 px-1.5 py-0.5 text-[10px] text-orange-100">
                  <Flame className="h-3 w-3" aria-hidden="true" />x
                  {me.roundStreak}
                </span>
              ) : null}
            </div>
          ) : null}

          <ArenaFullscreenButton className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-white/20 bg-white/10 text-white hover:bg-white/20" />

          <button
            type="button"
            onClick={() => setMuted(toggleBauCuaSfxMuted())}
            aria-label={muted ? 'Bật âm thanh Bầu Cua' : 'Tắt âm thanh Bầu Cua'}
            className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-white/20 bg-white/10 text-white hover:bg-white/20"
          >
            {muted ? (
              <VolumeX className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Volume2 className="h-4 w-4" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setRulesOpen(true)}
            aria-label="Mở luật chơi Bầu Cua 3D"
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3 text-xs font-bold text-white hover:bg-white/20"
          >
            <BookOpen className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Luật</span>
          </button>

          <button
            type="button"
            onClick={handleExit}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-rose-400/45 bg-rose-600/35 px-3 text-xs font-extrabold text-white hover:bg-rose-600/55"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>Thoát</span>
          </button>
        </div>
      </div>

      {/* Main Tet Lacquer 3D Arena */}
      <div ref={arenaRef} className="bc-arena-root p-3.5 sm:p-5">
        <img
          src={BAU_CUA_ASSETS.tableBg}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-35 mix-blend-luminosity"
        />

        <BauCuaVfxCanvas ref={vfxRef} />

        {/* Event Banner or Toast */}
        {eventMeta ? (
          <div className="relative z-20 mb-3 flex flex-wrap items-center justify-center gap-2 rounded-2xl border border-yellow-300/60 bg-gradient-to-r from-amber-900/90 via-red-900/90 to-orange-900/90 px-4 py-2 text-center text-xs font-black text-amber-100 shadow-md">
            <Sparkles className="h-4 w-4 text-yellow-300" aria-hidden="true" />
            <span>{eventMeta.titleVi}:</span>
            <span className="font-semibold text-amber-50/90">
              {eventMeta.descVi}
            </span>
          </div>
        ) : null}

        {toast ? (
          <div
            role="status"
            className="relative z-20 mx-auto mb-3 max-w-md rounded-xl border border-amber-300/60 bg-black/75 px-4 py-2 text-center text-xs font-extrabold text-amber-200 shadow-lg"
          >
            {toast}
          </div>
        ) : null}

        {/* Round Result Payout Banner (after Nặn Bát / Mở Ngay) */}
        {myBreakdown && state.phase === 'round_result' ? (
          <div
            className={`relative z-20 mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-4 py-2.5 text-xs font-bold shadow-lg ${
              myBreakdown.netDelta > 0
                ? 'border-emerald-300/65 bg-emerald-950/80 text-emerald-100'
                : myBreakdown.netDelta < 0
                  ? 'border-rose-400/55 bg-rose-950/80 text-rose-100'
                  : 'border-amber-300/50 bg-black/65 text-amber-100'
            }`}
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-black">
                {myBreakdown.netDelta > 0
                  ? `TRÚNG LỚN +${myBreakdown.netDelta.toLocaleString('vi-VN')} Xu!`
                  : myBreakdown.netDelta < 0
                    ? `Ván này ${myBreakdown.netDelta.toLocaleString('vi-VN')} Xu`
                    : 'Hòa vốn ván này (0 Xu)'}
              </span>
              {myBreakdown.tripleBonus > 0 ? (
                <span className="rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-black text-slate-950">
                  Tam Bảo +{myBreakdown.tripleBonus.toLocaleString('vi-VN')}
                </span>
              ) : null}
              {myBreakdown.jackpotShare > 0 ? (
                <span className="rounded-full bg-yellow-300 px-2 py-0.5 text-[10px] font-black text-slate-950">
                  NỔ HŨ +{myBreakdown.jackpotShare.toLocaleString('vi-VN')} Xu!
                </span>
              ) : null}
              {myBreakdown.streakBonus > 0 ? (
                <span className="rounded-full bg-orange-500/40 px-2 py-0.5 text-[10px] font-black text-orange-100">
                  Chuỗi +{myBreakdown.streakBonus}
                </span>
              ) : null}
              {myBreakdown.shieldRefund > 0 ? (
                <span className="rounded-full bg-sky-500/35 px-2 py-0.5 text-[10px] font-black text-sky-100">
                  Khiên hoàn +{myBreakdown.shieldRefund}
                </span>
              ) : null}
              {myBreakdown.eventBonus > 0 ? (
                <span className="rounded-full bg-rose-500/45 px-2 py-0.5 text-[10px] font-black text-amber-100">
                  Lì Xì +{myBreakdown.eventBonus}
                </span>
              ) : null}
            </div>
            <span className="font-mono text-amber-200">
              Số dư: {myBreakdown.finalCoins.toLocaleString('vi-VN')} Xu
            </span>
          </div>
        ) : null}

        {/* Side-by-Side 3D Bowl + Betting Mat Arena Layout (Desktop & Landscape) */}
        <div className="bc-table-grid relative z-10">
          <div className="bc-bowl-col space-y-3">
            <BauCua3DDiceStage
              visualStage={visualStage}
              dice={state.currentDice}
              rollCount={rollCount}
              isTriple={state.isTriple}
              luckyMascot={state.luckyMascot}
              roundEvent={state.roundEvent}
              onRevealComplete={handleRevealComplete}
            />

            <div className="bc-side-widgets-wrap">
              <BauCuaSideWidgets
                state={state}
                myActorId={myActorId}
                revealed={revealed}
              />
            </div>
          </div>

          <div className="bc-mat-col">
            <BauCuaBettingMat
              state={state}
              me={me}
              isMyDealer={isMyDealer}
              revealed={revealed}
              selectedChip={selectedChip}
              pickingCharmFace={pickingCharmFace}
              busy={busy}
              onSelectChip={(chip) => {
                setSelectedChip(chip);
                playBauCuaSfx('ui_click');
              }}
              onBetFace={handleBetFace}
              onClearBets={handleClearBets}
              onRepeatBets={handleRepeatBets}
              onAllIn={handleAllIn}
              onTriggerCharm={handleTriggerCharm}
              onPickCharmFace={handlePickCharmFace}
              onCancelPickCharmFace={() => setPickingCharmFace(false)}
              onPrimaryAction={handlePrimaryAction}
              primaryLabel={primaryLabel}
              primaryDisabled={primaryDisabled}
            />
          </div>
        </div>
      </div>

      {/* Victory / Match Over Modal */}
      <BauCuaVictoryModal
        open={state.phase === 'finished'}
        state={state}
        myActorId={myActorId}
        isOffline={!isOnline}
        verifiedEnvelope={verifiedEnvelope}
        replaying={replaying}
        onRematch={onRematch}
        onBackToLobby={handleExit}
      />

      {/* In-Match Rules Drawer Modal */}
      {rulesOpen ? (
        <div className="fixed inset-0 z-[105] flex items-center justify-center bg-slate-950/85 p-4">
          <div className="relative max-h-[86vh] w-full max-w-4xl overflow-y-auto rounded-3xl border border-amber-500/40 bg-[var(--surface-page)] p-5 shadow-2xl">
            <button
              type="button"
              onClick={() => setRulesOpen(false)}
              aria-label="Đóng cẩm nang luật Bầu Cua"
              className="sticky float-right top-0 z-10 inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-primary)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
            <BauCuaRulesSection />
          </div>
        </div>
      ) : null}
    </section>
  );
}
