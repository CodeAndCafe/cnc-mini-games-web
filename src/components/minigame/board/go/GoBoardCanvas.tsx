'use client';

import {
  CheckCircle2,
  Eye,
  EyeOff,
  RotateCcw,
  SkipForward,
} from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import {
  estimateGoInfluence,
  getGoColLabel,
  getGoHoshiPoints,
  pointKey,
} from '@/lib/minigame/board/goLocal';
import type {
  GoColor,
  GoPoint,
  GoSnapshot,
  GoThemeSkin,
} from '@/lib/minigame/board/goTypes';

export type GoSoundCue =
  | 'place'
  | 'capture'
  | 'atari'
  | 'pass'
  | 'select'
  | 'win'
  | 'invalid';

export interface GoBoardCanvasProps {
  snapshot: GoSnapshot;
  mySeatIndex: number;
  themeSkin?: GoThemeSkin | string;
  polarity?: 'dark' | 'light';
  disabled?: boolean;
  onAction: (type: string, payload?: Record<string, unknown>) => void;
  onPlaySound?: (sound: GoSoundCue) => void;
}

interface GoSkinPalette {
  frameEdge: string;
  boardLight: string;
  boardMid: string;
  boardDark: string;
  grainColor: string;
  gridLine: string;
  gridOuter: string;
  hoshiFill: string;
  coordText: string;
}

const GO_SKINS: Record<GoThemeSkin, GoSkinPalette> = {
  kyoto_hinoki: {
    frameEdge: '#8c6a32',
    boardLight: '#e5be82',
    boardMid: '#d6a663',
    boardDark: '#c08c46',
    grainColor: 'rgba(122, 76, 30, 0.085)',
    gridLine: 'rgba(34, 22, 12, 0.84)',
    gridOuter: '#1f140a',
    hoshiFill: '#1a1109',
    coordText: '#4c3219',
  },
  obsidian_zen: {
    frameEdge: '#9b7b43',
    boardLight: '#242934',
    boardMid: '#1a1e26',
    boardDark: '#12151c',
    grainColor: 'rgba(212, 180, 124, 0.035)',
    gridLine: 'rgba(200, 164, 94, 0.56)',
    gridOuter: '#c8a45e',
    hoshiFill: '#d4b47c',
    coordText: '#cbb182',
  },
  celadon_mist: {
    frameEdge: '#8c6a32',
    boardLight: '#cedcd3',
    boardMid: '#b9ccc0',
    boardDark: '#a0b8a9',
    grainColor: 'rgba(37, 56, 48, 0.05)',
    gridLine: 'rgba(28, 44, 38, 0.78)',
    gridOuter: '#1c2c26',
    hoshiFill: '#1d2d27',
    coordText: '#2c4239',
  },
};

function resolveGoSkin(skin?: string): GoSkinPalette {
  if (
    skin === 'obsidian_zen' ||
    skin === 'celadon_mist' ||
    skin === 'kyoto_hinoki'
  ) {
    return GO_SKINS[skin];
  }
  return GO_SKINS.kyoto_hinoki;
}

function drawNachiBlackStone(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  alpha = 1,
): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.arc(x + r * 0.14, y + r * 0.18, r * 0.98, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
  ctx.fill();

  const grad = ctx.createRadialGradient(
    x - r * 0.3,
    y - r * 0.32,
    r * 0.08,
    x,
    y,
    r,
  );
  grad.addColorStop(0, '#505663');
  grad.addColorStop(0.32, '#242730');
  grad.addColorStop(0.78, '#101217');
  grad.addColorStop(1, '#07080b');
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.lineWidth = Math.max(0.7, r * 0.05);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.stroke();
  ctx.restore();
}

function drawHamaguriWhiteStone(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  alpha = 1,
): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.arc(x + r * 0.14, y + r * 0.18, r * 0.98, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.fill();

  const grad = ctx.createRadialGradient(
    x - r * 0.28,
    y - r * 0.3,
    r * 0.06,
    x,
    y,
    r,
  );
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.42, '#f6f2ea');
  grad.addColorStop(0.8, '#ddd6c9');
  grad.addColorStop(1, '#beb5a6');
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r * 0.92, 0, Math.PI * 2);
  ctx.clip();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = Math.max(0.6, r * 0.05);
  ctx.beginPath();
  ctx.arc(x - r * 0.15, y - r * 0.15, r * 0.62, 0.2, 2.2);
  ctx.stroke();
  ctx.restore();

  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.lineWidth = Math.max(0.8, r * 0.055);
  ctx.strokeStyle = 'rgba(72, 62, 48, 0.32)';
  ctx.stroke();
  ctx.restore();
}

export function GoBoardCanvas({
  snapshot,
  mySeatIndex,
  themeSkin = 'kyoto_hinoki',
  polarity = 'dark',
  disabled = false,
  onAction,
  onPlaySound,
}: GoBoardCanvasProps) {
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [boardPx, setBoardPx] = useState(520);
  const [hoverPoint, setHoverPoint] = useState<GoPoint | null>(null);
  const [showTerritory, setShowTerritory] = useState(false);
  const [pulsePhase, setPulsePhase] = useState(0);

  const skin = useMemo(() => resolveGoSkin(themeSkin), [themeSkin]);
  const myColor: GoColor = mySeatIndex === 0 ? 'black' : 'white';
  const isMyTurn =
    !disabled && snapshot.phase === 'playing' && snapshot.turn === myColor;
  const isScoring = snapshot.phase === 'scoring';

  const deadSet = useMemo(
    () => new Set(snapshot.deadStones.map((p) => pointKey(p.row, p.col))),
    [snapshot.deadStones],
  );
  const atariSet = useMemo(
    () => new Set(snapshot.atariPoints.map((p) => pointKey(p.row, p.col))),
    [snapshot.atariPoints],
  );

  const influenceMap = useMemo(() => {
    if (!showTerritory && !isScoring && snapshot.phase !== 'finished') {
      return null;
    }
    if (isScoring || snapshot.phase === 'finished') {
      return snapshot.territoryMap.map((row) =>
        row.map((cell) => (cell === 1 ? 1 : cell === 2 ? -1 : 0)),
      );
    }
    return estimateGoInfluence(snapshot.board, snapshot.territoryMap);
  }, [
    isScoring,
    showTerritory,
    snapshot.board,
    snapshot.phase,
    snapshot.territoryMap,
  ]);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (!rect) return;
      const side = Math.max(260, Math.min(640, Math.floor(rect.width)));
      setBoardPx((p) => (p === side ? p : side));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (snapshot.atariPoints.length === 0 || snapshot.phase !== 'playing') {
      setPulsePhase(0);
      return undefined;
    }
    let rafId = 0;
    const start = performance.now();
    const tick = (now: number) => {
      setPulsePhase(0.5 + 0.5 * Math.sin(((now - start) / 1000) * 3.8));
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [snapshot.atariPoints.length, snapshot.phase]);

  const geometry = useMemo(() => {
    const n = snapshot.boardSize;
    const margin = Math.max(26, Math.round(boardPx * (n === 19 ? 0.064 : 0.078)));
    const gridSpan = boardPx - margin * 2;
    const cell = gridSpan / (n - 1);
    return { n, margin, gridSpan, cell, stoneR: Math.max(6, cell * 0.455) };
  }, [boardPx, snapshot.boardSize]);

  const clientToGrid = useCallback(
    (clientX: number, clientY: number): GoPoint | null => {
      const rect = canvasRef.current?.getBoundingClientRect();
      if (!rect) return null;
      const x = ((clientX - rect.left) / rect.width) * boardPx;
      const y = ((clientY - rect.top) / rect.height) * boardPx;
      const col = Math.round((x - geometry.margin) / geometry.cell);
      const row = Math.round((y - geometry.margin) / geometry.cell);
      if (row < 0 || col < 0 || row >= geometry.n || col >= geometry.n) {
        return null;
      }
      const gx = geometry.margin + col * geometry.cell;
      const gy = geometry.margin + row * geometry.cell;
      return Math.hypot(x - gx, y - gy) <= geometry.cell * 0.48
        ? { row, col }
        : null;
    },
    [boardPx, geometry.cell, geometry.margin, geometry.n],
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    canvas.width = Math.floor(boardPx * dpr);
    canvas.height = Math.floor(boardPx * dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { n, margin, gridSpan, cell, stoneR } = geometry;
    ctx.save();
    ctx.scale(dpr, dpr);

    const bgGrad = ctx.createLinearGradient(0, 0, boardPx, boardPx);
    bgGrad.addColorStop(0, skin.boardLight);
    bgGrad.addColorStop(0.55, skin.boardMid);
    bgGrad.addColorStop(1, skin.boardDark);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, boardPx, boardPx);

    ctx.fillStyle = skin.grainColor;
    for (let i = 0; i < 28; i += 1) {
      ctx.fillRect(0, (i / 28) * boardPx, boardPx, 2 + ((i * 7) % 5));
    }
    ctx.strokeStyle = skin.frameEdge;
    ctx.lineWidth = 3;
    ctx.strokeRect(1.5, 1.5, boardPx - 3, boardPx - 3);

    const fontSize =
      n === 19
        ? Math.max(8, Math.round(cell * 0.38))
        : Math.max(9, Math.round(cell * 0.28));
    ctx.fillStyle = skin.coordText;
    ctx.font = `700 ${fontSize}px Inter, system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < n; i += 1) {
      const pos = margin + i * cell;
      const colLabel = getGoColLabel(i);
      const rowLabel = String(n - i);
      ctx.fillText(colLabel, pos, margin * 0.44);
      ctx.fillText(colLabel, pos, boardPx - margin * 0.44);
      ctx.fillText(rowLabel, margin * 0.44, pos);
      ctx.fillText(rowLabel, boardPx - margin * 0.44, pos);
    }

    ctx.strokeStyle = skin.gridLine;
    ctx.lineWidth = 1;
    for (let i = 0; i < n; i += 1) {
      const p = Math.round(margin + i * cell) + 0.5;
      ctx.beginPath();
      ctx.moveTo(margin, p);
      ctx.lineTo(margin + gridSpan, p);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(p, margin);
      ctx.lineTo(p, margin + gridSpan);
      ctx.stroke();
    }
    ctx.strokeStyle = skin.gridOuter;
    ctx.lineWidth = 1.8;
    ctx.strokeRect(margin, margin, gridSpan, gridSpan);

    const hoshiR = Math.max(2.6, Math.min(4.5, cell * 0.12));
    ctx.fillStyle = skin.hoshiFill;
    for (const pt of getGoHoshiPoints(snapshot.boardSize)) {
      ctx.beginPath();
      ctx.arc(margin + pt.col * cell, margin + pt.row * cell, hoshiR, 0, Math.PI * 2);
      ctx.fill();
    }

    if (influenceMap) {
      const marker = Math.max(5, cell * 0.34);
      for (let r = 0; r < n; r += 1) {
        for (let c = 0; c < n; c += 1) {
          const val = influenceMap[r]?.[c] ?? 0;
          if (Math.abs(val) < 0.24) continue;
          const x = margin + c * cell;
          const y = margin + r * cell;
          const alpha = Math.min(0.85, Math.abs(val) * 0.85);
          ctx.fillStyle =
            val > 0 ? `rgba(18, 20, 26, ${alpha})` : `rgba(250, 246, 238, ${alpha})`;
          ctx.strokeStyle =
            val > 0 ? 'rgba(212, 180, 124, 0.7)' : 'rgba(110, 86, 46, 0.65)';
          ctx.lineWidth = 1;
          ctx.fillRect(x - marker / 2, y - marker / 2, marker, marker);
          ctx.strokeRect(x - marker / 2, y - marker / 2, marker, marker);
        }
      }
    }

    if (snapshot.koPoint && snapshot.phase === 'playing') {
      const kx = margin + snapshot.koPoint.col * cell;
      const ky = margin + snapshot.koPoint.row * cell;
      const s = stoneR * 0.66;
      ctx.strokeStyle = '#d4b47c';
      ctx.lineWidth = 1.8;
      ctx.strokeRect(kx - s / 2, ky - s / 2, s, s);
    }

    for (let r = 0; r < n; r += 1) {
      for (let c = 0; c < n; c += 1) {
        const val = snapshot.board[r]?.[c] ?? 0;
        if (val === 0) continue;
        const x = margin + c * cell;
        const y = margin + r * cell;
        const pk = pointKey(r, c);
        const isDead = deadSet.has(pk);
        if (val === 1) drawNachiBlackStone(ctx, x, y, stoneR, isDead ? 0.36 : 1);
        else drawHamaguriWhiteStone(ctx, x, y, stoneR, isDead ? 0.36 : 1);

        if (isDead) {
          const d = stoneR * 0.38;
          ctx.strokeStyle = '#e15c6c';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(x - d, y - d);
          ctx.lineTo(x + d, y + d);
          ctx.moveTo(x + d, y - d);
          ctx.lineTo(x - d, y + d);
          ctx.stroke();
        }
        if (snapshot.phase === 'playing' && atariSet.has(pk)) {
          ctx.beginPath();
          ctx.arc(x, y, stoneR * (0.94 + pulsePhase * 0.1), 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(225, 92, 108, ${0.42 + pulsePhase * 0.45})`;
          ctx.lineWidth = Math.max(1.6, stoneR * 0.12);
          ctx.stroke();
        }
      }
    }

    if (snapshot.lastMove && !snapshot.lastMove.pass && snapshot.lastMove.row >= 0) {
      const lx = margin + snapshot.lastMove.col * cell;
      const ly = margin + snapshot.lastMove.row * cell;
      ctx.beginPath();
      ctx.arc(lx, ly, stoneR * 0.46, 0, Math.PI * 2);
      ctx.strokeStyle = '#d4b47c';
      ctx.lineWidth = Math.max(2, stoneR * 0.15);
      ctx.stroke();
    }

    if (isMyTurn && hoverPoint) {
      const occupied = snapshot.board[hoverPoint.row]?.[hoverPoint.col] !== 0;
      const isKo =
        snapshot.koPoint !== null &&
        snapshot.koPoint.row === hoverPoint.row &&
        snapshot.koPoint.col === hoverPoint.col;
      if (!occupied && !isKo) {
        const hx = margin + hoverPoint.col * cell;
        const hy = margin + hoverPoint.row * cell;
        if (myColor === 'black') drawNachiBlackStone(ctx, hx, hy, stoneR, 0.45);
        else drawHamaguriWhiteStone(ctx, hx, hy, stoneR, 0.5);
      }
    }
    ctx.restore();
  }, [
    atariSet,
    boardPx,
    deadSet,
    geometry,
    hoverPoint,
    influenceMap,
    isMyTurn,
    myColor,
    pulsePhase,
    skin,
    snapshot.board,
    snapshot.boardSize,
    snapshot.koPoint,
    snapshot.lastMove,
    snapshot.phase,
  ]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (disabled) return;
    const pt = clientToGrid(e.clientX, e.clientY);
    if (!pt) return;
    if (isScoring) {
      if (snapshot.board[pt.row]?.[pt.col] !== 0) {
        onPlaySound?.('select');
        onAction('toggle_dead', { row: pt.row, col: pt.col });
      }
      return;
    }
    if (!isMyTurn) return;
    const isKo =
      snapshot.koPoint &&
      snapshot.koPoint.row === pt.row &&
      snapshot.koPoint.col === pt.col;
    if (snapshot.board[pt.row]?.[pt.col] !== 0 || isKo) {
      onPlaySound?.('invalid');
      return;
    }
    onPlaySound?.('place');
    onAction('place', { row: pt.row, col: pt.col });
  };

  const isLight = polarity === 'light';
  const barSurface = isLight
    ? 'border-[#d7cab4] bg-[#f7f2e8] text-[#1f1a14]'
    : 'border-[#332c22] bg-[#13151b] text-[#f2eadc]';
  const chipSurface = isLight
    ? 'border-[#cbbba0] bg-[#fffaf0] text-[#2b2116]'
    : 'border-[#3a3327] bg-[#1b1f28] text-[#e7d6b5]';
  const breakdown = snapshot.scoreBreakdown;
  const myConfirmed = snapshot.scoreConfirmedBy[myColor];

  return (
    <div className="flex w-full select-none flex-col items-center gap-2.5">
      <div
        className={`flex w-full max-w-[640px] flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${barSurface}`}
      >
        <div className="flex flex-wrap items-center gap-2 font-semibold">
          <span className={`rounded-lg border px-2.5 py-1 ${chipSurface}`}>
            Bàn {snapshot.boardSize}x{snapshot.boardSize} · Komi {snapshot.komi}
          </span>
          <span className={`rounded-lg border px-2.5 py-1 ${chipSurface}`}>
            Bắt quân: Đen {snapshot.capturesBlack} · Trắng {snapshot.capturesWhite}
          </span>
          {snapshot.atariPoints.length > 0 && snapshot.phase === 'playing' ? (
            <span className="rounded-lg border border-rose-500/50 bg-rose-500/15 px-2.5 py-1 font-bold text-rose-500">
              Cảnh báo Atari
            </span>
          ) : null}
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              onPlaySound?.('select');
              setShowTerritory((v) => !v);
            }}
            className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-2.5 text-xs font-bold transition ${
              showTerritory
                ? 'border-[#c8a45e] bg-[#c8a45e] text-[#18130d]'
                : chipSurface
            }`}
          >
            {showTerritory ? (
              <EyeOff className="h-3.5 w-3.5" />
            ) : (
              <Eye className="h-3.5 w-3.5" />
            )}
            Lãnh thổ
          </button>
          {snapshot.phase === 'playing' ? (
            <button
              type="button"
              disabled={!isMyTurn}
              onClick={() => {
                onPlaySound?.('pass');
                onAction('pass', {});
              }}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-[#c8a45e] px-2.5 text-xs font-bold text-[#c8a45e] transition hover:bg-[#c8a45e]/15 disabled:opacity-40"
            >
              <SkipForward className="h-3.5 w-3.5" />
              Bỏ Lượt
            </button>
          ) : null}
        </div>
      </div>

      <div
        ref={wrapRef}
        className="w-full max-w-[640px] overflow-hidden rounded-2xl border border-[#8c6a32]/60 shadow-xl"
      >
        <canvas
          ref={canvasRef}
          onClick={handleCanvasClick}
          onPointerMove={(e) => {
            if (!isMyTurn) {
              if (hoverPoint) setHoverPoint(null);
              return;
            }
            const pt = clientToGrid(e.clientX, e.clientY);
            setHoverPoint((p) => (p?.row === pt?.row && p?.col === pt?.col ? p : pt));
          }}
          onPointerLeave={() => setHoverPoint(null)}
          style={{ width: `${boardPx}px`, height: `${boardPx}px` }}
          className={`mx-auto block touch-none ${
            isMyTurn || isScoring ? 'cursor-pointer' : 'cursor-default'
          }`}
          aria-label={`Bàn Cờ Vây ${snapshot.boardSize}x${snapshot.boardSize}`}
        />
      </div>

      {isScoring ? (
        <div
          className={`w-full max-w-[640px] space-y-3 rounded-2xl border border-[#c8a45e] p-4 shadow-md ${barSurface}`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-black text-[#c8a45e]">
                Pha Đếm Điểm Diện Tích (Luật Trung Quốc)
              </p>
              <p className="text-xs opacity-80">
                Nhấn trực tiếp vào nhóm quân chết trên bàn để đánh dấu/gỡ bỏ
                trước khi xác nhận.
              </p>
            </div>
            <span className="rounded-lg bg-[#c8a45e]/20 px-2.5 py-1 text-xs font-extrabold text-[#c8a45e]">
              {breakdown.leader === 'black' ? 'Đen' : 'Trắng'} dẫn +
              {breakdown.margin}đ
            </span>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div className={`rounded-xl border p-2.5 text-xs ${chipSurface}`}>
              <div className="flex items-center justify-between font-bold">
                <span>Quân Đen</span>
                <span>
                  {snapshot.scoreConfirmedBy.black ? 'Đã xác nhận' : 'Chờ duyệt'}
                </span>
              </div>
              <p className="mt-1 opacity-85">
                {breakdown.blackStones} quân + {breakdown.blackTerritory} đất ={' '}
                <strong className="text-[#c8a45e]">
                  {breakdown.blackTotal} điểm
                </strong>
              </p>
            </div>
            <div className={`rounded-xl border p-2.5 text-xs ${chipSurface}`}>
              <div className="flex items-center justify-between font-bold">
                <span>Quân Trắng</span>
                <span>
                  {snapshot.scoreConfirmedBy.white ? 'Đã xác nhận' : 'Chờ duyệt'}
                </span>
              </div>
              <p className="mt-1 opacity-85">
                {breakdown.whiteStones} quân + {breakdown.whiteTerritory} đất +
                Komi {breakdown.komi} ={' '}
                <strong className="text-[#c8a45e]">
                  {breakdown.whiteTotal} điểm
                </strong>
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              disabled={disabled}
              onClick={() => {
                onPlaySound?.('select');
                onAction('resume_play', {});
              }}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3.5 text-xs font-bold ${chipSurface}`}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Chơi Tiếp
            </button>
            <button
              type="button"
              disabled={disabled || myConfirmed}
              onClick={() => {
                onPlaySound?.('win');
                onAction('confirm_score', {});
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#c8a45e] px-4 text-xs font-black text-[#17130d] shadow hover:bg-[#d9bc82] disabled:opacity-50"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              {myConfirmed ? 'Đã Xác Nhận Điểm' : 'Xác Nhận Điểm'}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
