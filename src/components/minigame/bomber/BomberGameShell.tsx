'use client';

import {
  Bomb,
  Clock,
  Flame,
  Heart,
  LogOut,
  Pause,
  Play,
  Shield,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';

import '@/styles/minigame-bomber.css';

import { leaveBomberRoom } from '@/lib/minigame/bomber/api';
import {
  BOMBER_EASTER_EGGS,
  isStage11Unlocked,
  readBomberEggProgress,
} from '@/lib/minigame/bomber/easterEggs';
import { BomberMatchController } from '@/lib/minigame/bomber/matchController';
import {
  isBomberSfxMuted,
  prewarmBomberSfx,
  toggleBomberSfxMuted,
} from '@/lib/minigame/bomber/soundFx';
import type {
  BomberGameState,
  BomberLocalLaunchConfig,
  BomberRoomSnapshot,
} from '@/lib/minigame/bomber/types';
import { type GameResultEnvelope, verifyBomberResult } from '@/lib/minigame/verifier';

import { BomberCanvas } from '@/components/minigame/bomber/BomberCanvas';
import { BomberEasterEggCodex } from '@/components/minigame/bomber/BomberEasterEggCodex';
import { BomberTouchControls } from '@/components/minigame/bomber/BomberTouchControls';
import { BomberVictoryModal } from '@/components/minigame/bomber/BomberVictoryModal';
import { useBomberKeyboard } from '@/components/minigame/bomber/useBomberKeyboard';
import { ArenaFullscreenButton } from '@/components/minigame/shared/ArenaFullscreenButton';

export interface BomberGameShellProps {
  initialState?: BomberGameState;
  initialVerifiedResult?: GameResultEnvelope | null;
  localConfig?: BomberLocalLaunchConfig;
  roomId?: string;
  roomCode?: string;
  myPlayerId?: string;
  authToken?: string;
  replaying: boolean;
  onExit: () => void;
  onRematch: () => void;
  onNextStage?: (nextStage: number) => void;
  onFollowRematch?: (
    rematchRoomId: string,
    room?: BomberRoomSnapshot | null,
  ) => void;
  onRoomClosed?: (reason?: string) => void;
  onMatchFinished?: () => void;
}

export default function BomberGameShell({
  initialState,
  initialVerifiedResult,
  localConfig,
  roomId,
  roomCode,
  myPlayerId,
  authToken,
  replaying,
  onExit,
  onRematch,
  onNextStage,
  onFollowRematch,
  onRoomClosed,
  onMatchFinished,
}: BomberGameShellProps) {
  const [muted, setMuted] = useState(false);
  const [codexOpen, setCodexOpen] = useState(false);
  const [eggProgress, setEggProgress] = useState(() => readBomberEggProgress());
  const exitingRef = useRef(false);

  const controller = useMemo(
    () =>
      new BomberMatchController({
        initialState,
        initialVerifiedResult,
        localConfig,
        roomId,
        myActorId: myPlayerId,
        authToken,
        onRematch: onFollowRematch,
        onRoomClosed: (reason) => {
          if (exitingRef.current) return;
          onRoomClosed?.(reason);
        },
        onMatchFinished,
        onEggUnlocked: () => {
          setEggProgress(readBomberEggProgress());
        },
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const hud = useSyncExternalStore(
    controller.subscribe,
    controller.getHud,
    controller.getHud,
  );

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
    setMuted(isBomberSfxMuted());
    prewarmBomberSfx();
    controller.start();
    return () => {
      controller.stop();
    };
  }, [controller]);

  const handleToggleMute = useCallback(() => {
    setMuted(toggleBomberSfxMuted());
  }, []);

  useBomberKeyboard({
    controller,
    enabled: !codexOpen && (hud.phase === 'playing' || hud.phase === 'paused'),
    onToggleMute: handleToggleMute,
  });

  const handleExit = useCallback(async () => {
    if (exitingRef.current) return;
    exitingRef.current = true;
    controller.stop();
    if (roomId && hud.phase !== 'finished' && hud.phase !== 'stage_clear') {
      await leaveBomberRoom(roomId, { authToken });
    }
    onExit();
  }, [authToken, controller, hud.phase, onExit, roomId]);

  const isTerminal = hud.phase === 'stage_clear' || hud.phase === 'finished';

  const verifiedEnvelope = useMemo(() => {
    if (!isTerminal) return null;
    return verifyBomberResult(controller.state, {
      myActorId: hud.myActorId,
      isOffline: hud.isOffline,
      serverVerified: hud.verifiedResult,
    });
  }, [controller.state, hud.isOffline, hud.myActorId, hud.verifiedResult, isTerminal]);

  const me = hud.myPlayer;
  const remainingSec = Math.max(0, hud.timeLimitSec - hud.elapsedSec);
  const mins = Math.floor(remainingSec / 60);
  const secs = String(remainingSec % 60).padStart(2, '0');
  const canAdvanceStage =
    hud.mode === 'campaign' &&
    hud.phase === 'stage_clear' &&
    hud.stageNumber >= 1 &&
    (hud.stageNumber < 10 ||
      (hud.stageNumber === 10 && isStage11Unlocked(eggProgress)));

  return (
    <section className="bomber-arena-shell space-y-2.5 p-2.5 text-white sm:p-3.5">
      {/* Top HUD Bar */}
      <div className="bomber-topbar flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-slate-950/92 px-3 py-2">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-2.5 py-1 text-xs font-black text-slate-950">
            <Bomb className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{hud.stageNameVi}</span>
          </span>
          {roomCode ? (
            <span className="rounded-lg border border-white/15 bg-white/10 px-2 py-1 font-mono text-[11px] font-bold">
              #{roomCode}
            </span>
          ) : null}
          <span className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 font-mono text-xs font-bold">
            <Clock className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
            <span>
              {mins}:{secs}
            </span>
          </span>
          <span className="inline-flex items-center gap-1 rounded-lg bg-rose-500/20 px-2.5 py-1 text-xs font-black text-rose-200">
            <Heart className="h-3.5 w-3.5 fill-rose-400 text-rose-400" aria-hidden="true" />
            <span>{me?.hp ?? 0}</span>
          </span>
          <span className="inline-flex items-center gap-1 rounded-lg bg-orange-500/20 px-2.5 py-1 text-xs font-bold text-orange-200">
            <Flame className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              Bom {me?.bombsMax ?? 1} · Lửa {me?.flameRange ?? 2}
            </span>
          </span>
          {me?.hasShield ? (
            <span className="inline-flex items-center gap-1 rounded-lg bg-sky-500/20 px-2 py-1 text-xs font-bold text-sky-200">
              <Shield className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Khiên</span>
            </span>
          ) : null}
          {me?.duckFamiliar ? (
            <span className="rounded-lg bg-yellow-400/25 px-2 py-1 text-xs font-black text-yellow-200">
              Vịt Debug
            </span>
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <span className="rounded-lg bg-amber-500/20 px-2.5 py-1 font-mono text-xs font-black text-amber-200">
            {(me?.score ?? 0).toLocaleString('vi-VN')} đ
          </span>
          <button
            type="button"
            onClick={() => setCodexOpen(true)}
            aria-label="Mở Sổ Tay Bí Mật"
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-500/20 px-2.5 text-xs font-black text-amber-100 hover:bg-amber-500/35"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {eggProgress.unlocked.length}/{BOMBER_EASTER_EGGS.length}
            </span>
          </button>
          <ArenaFullscreenButton />
          <button
            type="button"
            onClick={handleToggleMute}
            aria-label={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/10 hover:bg-white/20"
          >
            {muted ? (
              <VolumeX className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Volume2 className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
          {hud.isOffline ? (
            <button
              type="button"
              onClick={() => controller.togglePause()}
              aria-label={hud.phase === 'paused' ? 'Tiếp tục' : 'Tạm dừng'}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/10 hover:bg-white/20"
            >
              {hud.phase === 'paused' ? (
                <Play className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Pause className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => void handleExit()}
            className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-rose-400/40 bg-rose-500/20 px-3 text-xs font-extrabold text-rose-100 hover:bg-rose-500/35"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Thoát</span>
          </button>
        </div>
      </div>

      {/* Boss Health Bar */}
      {hud.bossNameVi ? (
        <div className="flex items-center gap-3 rounded-xl border border-rose-500/45 bg-rose-950/75 px-3.5 py-1.5">
          <span className="text-xs font-black text-rose-200">
            BOSS PHA {hud.bossPhase}: {hud.bossNameVi}
          </span>
          <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-900">
            <div
              className="h-full rounded-full bg-gradient-to-r from-rose-500 to-amber-400 transition-all duration-200"
              style={{
                width: `${Math.max(0, (hud.bossHp / Math.max(1, hud.bossMaxHp)) * 100)}%`,
              }}
            />
          </div>
          <span className="font-mono text-xs font-black text-amber-200">
            {hud.bossHp}/{hud.bossMaxHp}
          </span>
        </div>
      ) : null}

      {/* Arena Canvas + Responsive Handheld Touch Controls */}
      <div className="bomber-play-stage">
        <div className="bomber-stage-col">
          {hud.lastEggToast ? (
            <div className="bomber-egg-toast pointer-events-none absolute left-1/2 top-3 z-20 flex items-center gap-2 rounded-2xl border border-amber-300 bg-slate-950/90 px-4 py-2 text-xs font-black text-amber-200 shadow-2xl">
              <Sparkles className="h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
              <span>
                EASTER EGG: {hud.lastEggToast.titleVi} · {hud.lastEggToast.text}
              </span>
            </div>
          ) : null}

          <BomberCanvas controller={controller} />

          {hud.phase === 'paused' ? (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 rounded-2xl bg-slate-950/85">
              <p className="text-2xl font-black text-amber-300">TẠM DỪNG</p>
              <button
                type="button"
                onClick={() => controller.togglePause()}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-amber-500 px-6 text-sm font-black text-slate-950"
              >
                <Play className="h-4 w-4" aria-hidden="true" />
                <span>Tiếp Tục Chiến Đấu</span>
              </button>
            </div>
          ) : null}
        </div>

        <BomberTouchControls
          hasThrow={Boolean(me?.hasThrow)}
          hasRemote={Boolean(me?.hasRemote)}
          onDirectionChange={(d) => controller.setMoveDirection(d)}
          onPlantBomb={() => controller.requestPlantBomb()}
          onThrowBomb={() => controller.requestThrowBomb()}
          onDetonateRemote={() => controller.requestDetonateRemote()}
        />
      </div>

      {/* Desktop Controls Strip */}
      <div className="hidden flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-slate-950/60 px-4 py-2 text-[11px] text-slate-300 lg:flex">
        <span>
          Di chuyển: <strong className="text-amber-300">WASD / Mũi tên</strong> ·
          Đặt bom: <strong className="text-amber-300">Space</strong> · Nổ từ xa:{' '}
          <strong className="text-amber-300">E</strong> · Ném bom:{' '}
          <strong className="text-amber-300">F / Shift</strong> · Tạm dừng:{' '}
          <strong className="text-amber-300">P</strong>
        </span>
        <span>
          {hud.mode === 'campaign'
            ? `Quái còn lại: ${hud.remainingEnemies}`
            : `Chiến binh sống sót: ${hud.alivePlayers}`}
        </span>
      </div>

      <BomberEasterEggCodex
        open={codexOpen}
        progress={eggProgress}
        onClose={() => setCodexOpen(false)}
      />

      <BomberVictoryModal
        open={isTerminal}
        hud={hud}
        verifiedEnvelope={verifiedEnvelope}
        replaying={replaying}
        canAdvanceStage={canAdvanceStage}
        onNextStage={
          canAdvanceStage && onNextStage
            ? () => onNextStage(hud.stageNumber + 1)
            : undefined
        }
        onRematch={onRematch}
        onBackToLobby={() => void handleExit()}
      />
    </section>
  );
}
