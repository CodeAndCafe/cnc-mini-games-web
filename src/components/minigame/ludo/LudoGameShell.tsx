'use client';

import {
  Box,
  Crown,
  Dices,
  Gauge,
  Grid2x2,
  Layers,
  LogOut,
  Palette,
  Smile,
  Sparkles,
  Swords,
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

import '@/styles/minigame-ludo.css';

import { leaveLudoRoom } from '@/lib/minigame/ludo/api';
import { LudoMatchController } from '@/lib/minigame/ludo/matchController';
import {
  isLudoSfxMuted,
  prewarmLudoSfx,
  toggleLudoSfxMuted,
} from '@/lib/minigame/ludo/soundFx';
import {
  LUDO_COLOR_PALETTES,
  LUDO_EMOTES,
  LUDO_THEME_LIST,
} from '@/lib/minigame/ludo/themes';
import {
  type LudoAnimSpeed,
  type LudoCameraMode,
  type LudoGameState,
  type LudoLocalLaunchConfig,
  type LudoRoomSnapshot,
  isValidLudoCameraMode,
  LUDO_CAMERA_STORAGE_KEY,
} from '@/lib/minigame/ludo/types';
import { type GameResultEnvelope, verifyLudoResult } from '@/lib/minigame/verifier';

import { LudoCanvas } from '@/components/minigame/ludo/LudoCanvas';
import { LudoVictoryModal } from '@/components/minigame/ludo/LudoVictoryModal';
import { ArenaFullscreenButton } from '@/components/minigame/shared/ArenaFullscreenButton';

export interface LudoGameShellProps {
  initialState?: LudoGameState;
  initialVerifiedResult?: GameResultEnvelope | null;
  localConfig?: LudoLocalLaunchConfig;
  cameraMode?: LudoCameraMode;
  onCameraModeChange?: (mode: LudoCameraMode) => void;
  roomId?: string;
  roomCode?: string;
  myPlayerId?: string;
  authToken?: string;
  replaying: boolean;
  onExit: () => void;
  onRematch: () => void;
  onFollowRematch?: (
    rematchRoomId: string,
    room?: LudoRoomSnapshot | null,
  ) => void;
  onRoomClosed?: (reason?: string) => void;
  onMatchFinished?: () => void;
}

const SPEED_OPTIONS: ReadonlyArray<{ val: LudoAnimSpeed; label: string }> = [
  { val: 1, label: '1x Chuẩn' },
  { val: 1.5, label: '1.5x Nhanh' },
  { val: 2, label: '2x Siêu Tốc' },
];

const CAMERA_MODE_OPTIONS: ReadonlyArray<{
  val: LudoCameraMode;
  label: string;
  shortLabel: string;
}> = [
  { val: '3d', label: '3D Thực Tế', shortLabel: '3D' },
  { val: '2.5d', label: '2.5D Nghiêng', shortLabel: '2.5D' },
  { val: '2d', label: '2D Vuông Góc', shortLabel: '2D' },
];

export default function LudoGameShell({
  initialState,
  initialVerifiedResult,
  localConfig,
  cameraMode: controlledCameraMode,
  onCameraModeChange,
  roomId,
  roomCode,
  myPlayerId,
  authToken,
  replaying,
  onExit,
  onRematch,
  onFollowRematch,
  onRoomClosed,
  onMatchFinished,
}: LudoGameShellProps) {
  const [muted, setMuted] = useState(false);
  const [localCameraMode, setLocalCameraMode] = useState<LudoCameraMode>(() => {
    if (controlledCameraMode) return controlledCameraMode;
    if (typeof window !== 'undefined') {
      try {
        const stored = window.localStorage.getItem(LUDO_CAMERA_STORAGE_KEY);
        if (isValidLudoCameraMode(stored)) return stored;
      } catch {
        // Ignore storage errors
      }
    }
    return '3d';
  });
  const [webglFallbackNotice, setWebglFallbackNotice] = useState(false);
  const exitingRef = useRef(false);

  const activeCameraMode = controlledCameraMode ?? localCameraMode;

  const handleSelectCameraMode = useCallback(
    (next: LudoCameraMode) => {
      setWebglFallbackNotice(false);
      setLocalCameraMode(next);
      onCameraModeChange?.(next);
      if (typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(LUDO_CAMERA_STORAGE_KEY, next);
        } catch {
          // Ignore storage errors
        }
      }
    },
    [onCameraModeChange],
  );

  const handleWebGLFallback = useCallback(() => {
    setWebglFallbackNotice(true);
    setLocalCameraMode('2.5d');
    onCameraModeChange?.('2.5d');
  }, [onCameraModeChange]);

  const controller = useMemo(
    () =>
      new LudoMatchController({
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
    setMuted(isLudoSfxMuted());
    prewarmLudoSfx();
    controller.start();
    return () => {
      controller.stop();
    };
  }, [controller]);

  const handleToggleMute = useCallback(() => {
    setMuted(toggleLudoSfxMuted());
  }, []);

  // Keyboard shortcuts: Space (roll/move), 1-4 (select horse), Tab (cycle moves), M (mute)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        controller.quickAction();
      } else if (e.key === 'Tab') {
        if (controller.getHud().phase === 'waiting_move') {
          e.preventDefault();
          controller.cycleSelectedMove();
        }
      } else if (e.key >= '1' && e.key <= '4') {
        controller.selectHorseByIndex(Number(e.key) - 1);
      } else if (e.key.toLowerCase() === 'm') {
        handleToggleMute();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [controller, handleToggleMute]);

  const handleExit = useCallback(async () => {
    if (exitingRef.current) return;
    exitingRef.current = true;
    controller.stop();
    if (roomId && hud.phase !== 'finished') {
      await leaveLudoRoom(roomId, { authToken });
    }
    onExit();
  }, [authToken, controller, hud.phase, onExit, roomId]);

  const verifiedEnvelope = useMemo(() => {
    if (hud.phase !== 'finished') return null;
    return verifyLudoResult(controller.state, {
      myActorId: hud.myActorId,
      isOffline: hud.isOffline,
      serverVerified: hud.verifiedResult,
    });
  }, [controller.state, hud.isOffline, hud.myActorId, hud.phase, hud.verifiedResult]);

  const activePlayer = hud.players[hud.currentTurnIndex] ?? hud.players[0];
  const activePal = LUDO_COLOR_PALETTES[hud.currentColor];
  const canRoll =
    hud.isMyTurn &&
    hud.phase === 'waiting_roll' &&
    !hud.isAnimating &&
    !hud.busyAction;
  const canMove =
    hud.isMyTurn &&
    hud.phase === 'waiting_move' &&
    !hud.isAnimating &&
    !hud.busyAction;

  return (
    <section className="ludo-arena-shell space-y-2.5 p-2.5 text-white sm:p-3.5">
      {/* Compact Top Arena HUD */}
      <div className="ludo-topbar flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/10 bg-slate-950/90 px-3 py-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-xl bg-violet-500 px-2.5 py-1 text-xs font-black text-white">
            <Dices className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {hud.mode === 'classic_vn'
                ? 'Cổ Điển 2 Xúc Xắc'
                : 'Siêu Tốc Arcade'}
            </span>
          </span>
          {roomCode ? (
            <span className="rounded-lg border border-white/15 bg-white/10 px-2 py-1 font-mono text-[11px] font-bold">
              #{roomCode}
            </span>
          ) : null}
          <span className="rounded-lg bg-white/10 px-2.5 py-1 text-xs font-bold text-slate-200">
            Lượt {hud.turnNumber}
          </span>
          <span
            className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-black"
            style={{
              borderColor: activePal.light,
              backgroundColor: `${activePal.primary}33`,
            }}
          >
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: activePal.primary }}
            />
            <span>
              Lượt: {activePlayer?.displayName ?? activePal.shortVi}
            </span>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <div
            className="flex items-center gap-1 rounded-xl border border-violet-400/35 bg-white/5 p-1"
            role="group"
            aria-label="Chế độ đồ họa bàn cờ Cờ Cá Ngựa"
          >
            {CAMERA_MODE_OPTIONS.map((opt) => {
              const selected = activeCameraMode === opt.val;
              return (
                <button
                  key={opt.val}
                  type="button"
                  aria-pressed={selected}
                  title={opt.label}
                  onClick={() => handleSelectCameraMode(opt.val)}
                  className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-black transition ${
                    selected
                      ? 'bg-violet-500 text-white shadow'
                      : 'text-slate-300 hover:bg-white/10'
                  }`}
                >
                  {opt.val === '3d' ? (
                    <Box className="h-3 w-3 shrink-0" aria-hidden="true" />
                  ) : opt.val === '2.5d' ? (
                    <Layers className="h-3 w-3 shrink-0" aria-hidden="true" />
                  ) : (
                    <Grid2x2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                  )}
                  <span className="hidden xl:inline">{opt.label}</span>
                  <span className="xl:hidden">{opt.shortLabel}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-white/5 p-1">
            <Gauge className="ml-1 h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
            {SPEED_OPTIONS.map((opt) => (
              <button
                key={opt.val}
                type="button"
                onClick={() => controller.setAnimSpeed(opt.val)}
                className={`rounded-lg px-2 py-1 text-[11px] font-black transition ${
                  hud.animSpeed === opt.val
                    ? 'bg-amber-400 text-slate-950'
                    : 'text-slate-300 hover:bg-white/10'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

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

      {/* Centered 3-Column Arena Grid: Players/Theme | CENTER Board | Dice & Moves */}
      <div className="ludo-arena-grid">
        <aside className="ludo-left-rail space-y-2.5">
          {/* 4-Seat Player Progress Roster */}
          <div className="space-y-2 rounded-2xl border border-white/10 bg-slate-950/80 p-3">
            <p className="text-[11px] font-black uppercase tracking-wider text-slate-400">
              Tiến Độ 4 Vương Miện (6 · 5 · 4 · 3)
            </p>
            <div className="space-y-1.5">
              {hud.players.map((p) => {
                const pal = LUDO_COLOR_PALETTES[p.color];
                const isTurn = p.id === hud.currentPlayerId && hud.phase !== 'finished';
                return (
                  <div
                    key={p.id}
                    className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${
                      isTurn
                        ? 'border-amber-400/75 bg-amber-500/15'
                        : 'border-white/10 bg-white/5'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        className="h-3 w-3 shrink-0 rounded-full border border-white/60"
                        style={{ backgroundColor: pal.primary }}
                      />
                      <span className="truncate font-extrabold text-white">
                        {p.displayName}
                        {p.id === hud.myActorId ? ' (Bạn)' : ''}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-2 text-[11px]">
                      <span className="inline-flex items-center gap-0.5 font-black text-amber-300">
                        <Crown className="h-3 w-3" aria-hidden="true" />
                        {p.horsesFinished}/4
                      </span>
                      <span className="text-rose-300">
                        Đá: {p.captures}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Theme Switcher & Quick Emotes */}
          <div className="space-y-2.5 rounded-2xl border border-white/10 bg-slate-950/80 p-3 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-bold text-slate-300">
                <Palette className="h-3.5 w-3.5 text-violet-300" aria-hidden="true" />
                Chủ đề bàn cờ
              </span>
              <div className="flex items-center gap-1.5">
                {LUDO_THEME_LIST.map((th) => (
                  <button
                    key={th.id}
                    type="button"
                    title={th.nameVi}
                    aria-label={`Đổi chủ đề ${th.nameVi}`}
                    onClick={() => controller.setBoardTheme(th.id)}
                    className={`h-6 w-6 rounded-full border-2 transition ${
                      hud.boardTheme === th.id
                        ? 'scale-110 border-amber-300 ring-2 ring-amber-300/40'
                        : 'border-white/30 opacity-80 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: th.swatchHex }}
                  />
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 border-t border-white/10 pt-2">
              <Smile className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
              {LUDO_EMOTES.map((em) => (
                <button
                  key={em.id}
                  type="button"
                  onClick={() => controller.sendEmote(em.id, em.label)}
                  className="rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-[11px] font-bold text-slate-200 hover:border-amber-400/50 hover:bg-amber-500/20"
                >
                  {em.label}
                </button>
              ))}
            </div>
          </div>
        </aside>

        <div className="ludo-board-col relative">
          {hud.activeEmote ? (
            <div className="pointer-events-none absolute left-1/2 top-3 z-20 -translate-x-1/2 rounded-full border border-amber-300 bg-slate-950/90 px-4 py-1.5 text-xs font-black text-amber-200 shadow-xl">
              {hud.activeEmote.text}
            </div>
          ) : null}
          {webglFallbackNotice ? (
            <div className="mb-1.5 rounded-xl border border-amber-400/45 bg-amber-500/15 px-3 py-1.5 text-[11px] font-bold text-amber-200">
              Trình duyệt tạm chưa bật WebGL2, đã tự chuyển sang chế độ 2.5D Nghiêng mượt mà.
            </div>
          ) : null}
          <LudoCanvas
            controller={controller}
            cameraMode={activeCameraMode}
            onWebGLFallback={handleWebGLFallback}
          />
        </div>

        <aside className="ludo-right-rail space-y-3">
          {/* Primary Action Card: Roll Dice & Legal Move Picker */}
          <div className="space-y-3 rounded-2xl border border-violet-400/35 bg-slate-950/85 p-3.5 shadow-lg">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-black uppercase tracking-wider text-violet-200">
                Bảng Điều Khiển
              </span>
              {hud.dice.length > 0 ? (
                <div className="flex items-center gap-1.5">
                  {hud.dice.map((val, idx) => {
                    const spent = hud.usedDiceIndices.includes(idx);
                    return (
                      <span
                        key={`${idx}-${val}`}
                        className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border font-mono text-sm font-black ${
                          spent
                            ? 'border-white/10 bg-white/5 text-slate-500 line-through'
                            : 'border-amber-300 bg-amber-400 text-slate-950 shadow'
                        }`}
                      >
                        {val}
                      </span>
                    );
                  })}
                </div>
              ) : null}
            </div>

            {hud.bannerText ? (
              <p className="rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-1.5 text-xs font-bold text-amber-200">
                {hud.bannerText}
              </p>
            ) : null}

            <button
              type="button"
              disabled={!canRoll}
              onClick={() => void controller.rollDice()}
              className={`inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-amber-400 via-yellow-400 to-orange-400 px-5 text-sm font-black text-slate-950 shadow-lg transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-45 ${
                canRoll ? 'ludo-roll-cta-pulse' : ''
              }`}
            >
              <Dices className="h-5 w-5" aria-hidden="true" />
              <span>
                {canRoll
                  ? 'Tung Xúc Xắc (Space)'
                  : hud.isAnimating
                    ? 'Đang diễn hoạt...'
                    : hud.isMyTurn && hud.phase === 'waiting_move'
                      ? 'Chọn Quân Ngựa Di Chuyển'
                      : `Đang chờ ${activePlayer?.displayName ?? 'đối thủ'}...`}
              </span>
            </button>

            {canMove && hud.legalMoves.length > 0 ? (
              <div className="space-y-1.5">
                <p className="text-[11px] font-bold text-slate-300">
                  Bấm trực tiếp vào ngựa trên bàn cờ hoặc chọn nước đi (phím 1-4 /
                  Tab):
                </p>
                <div className="max-h-44 space-y-1.5 overflow-y-auto pr-1">
                  {hud.legalMoves.map((mv) => {
                    const selected = hud.selectedMoveId === mv.id;
                    return (
                      <button
                        key={mv.id}
                        type="button"
                        onMouseEnter={() => {
                          controller.selectMove(mv.id);
                          controller.setHoveredHorse(
                            `${hud.currentColor}:${mv.horseIndex}`,
                          );
                        }}
                        onMouseLeave={() => controller.setHoveredHorse(null)}
                        onClick={() => void controller.executeMove(mv.id)}
                        className={`flex min-h-[42px] w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs font-extrabold transition ${
                          mv.willCapture
                            ? 'border-rose-400/70 bg-rose-500/20 text-rose-100 hover:bg-rose-500/35'
                            : mv.willCrown
                              ? 'border-amber-400/80 bg-amber-500/25 text-amber-100 hover:bg-amber-500/40'
                              : selected
                                ? 'border-emerald-400 bg-emerald-500/25 text-emerald-100'
                                : 'border-white/15 bg-white/5 text-slate-100 hover:border-violet-400/60 hover:bg-violet-500/20'
                        }`}
                      >
                        <span className="inline-flex items-center gap-1.5">
                          {mv.willCapture ? (
                            <Swords className="h-3.5 w-3.5 text-rose-300" aria-hidden="true" />
                          ) : mv.willCrown ? (
                            <Crown className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                          ) : (
                            <Sparkles className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                          )}
                          <span>{mv.labelVi}</span>
                        </span>
                        <span className="rounded-md bg-black/30 px-2 py-0.5 font-mono text-[10px]">
                          {mv.targetHomeRank > 0
                            ? `Bậc ${mv.targetHomeRank}`
                            : mv.actionType === 'deploy'
                              ? 'Xuất'
                              : `+${mv.dieValue}`}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}
          </div>
        </aside>
      </div>

      <LudoVictoryModal
        open={hud.phase === 'finished'}
        hud={hud}
        verifiedEnvelope={verifiedEnvelope}
        replaying={replaying}
        onRematch={onRematch}
        onBackToLobby={() => void handleExit()}
      />
    </section>
  );
}
