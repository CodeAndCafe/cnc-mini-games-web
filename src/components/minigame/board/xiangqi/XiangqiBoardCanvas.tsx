'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';

import { getBoardSkin } from '@/lib/minigame/board/boardThemes';
import type {
  BoardCanvasProps,
  XiangqiLegalMove,
  XiangqiSnapshot,
} from '@/lib/minigame/board/boardTypes';

const HANZI_FACE: Record<string, string> = {
  rK: '帥',
  rA: '仕',
  rE: '相',
  rH: '傌',
  rR: '俥',
  rC: '炮',
  rP: '兵',
  bK: '將',
  bA: '士',
  bE: '象',
  bH: '馬',
  bR: '車',
  bC: '砲',
  bP: '卒',
};

const VIET_FACE: Record<string, string> = {
  rK: 'Soái',
  rA: 'Sĩ',
  rE: 'Tượng',
  rH: 'Mã',
  rR: 'Xe',
  rC: 'Pháo',
  rP: 'Binh',
  bK: 'Tướng',
  bA: 'Sĩ',
  bE: 'Tịnh',
  bH: 'Mã',
  bR: 'Xe',
  bC: 'Pháo',
  bP: 'Tốt',
};

const STAR_MARKS: ReadonlyArray<[number, number]> = [
  [2, 1],
  [2, 7],
  [7, 1],
  [7, 7],
  [3, 0],
  [3, 2],
  [3, 4],
  [3, 6],
  [3, 8],
  [6, 0],
  [6, 2],
  [6, 4],
  [6, 6],
  [6, 8],
];

function drawStarCorner(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  col: number,
  gap: number,
  len: number,
): void {
  const sides = col === 0 ? [1] : col === 8 ? [-1] : [-1, 1];
  for (const sx of sides) {
    for (const sy of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(x + sx * (gap + len), y + sy * gap);
      ctx.lineTo(x + sx * gap, y + sy * gap);
      ctx.lineTo(x + sx * gap, y + sy * (gap + len));
      ctx.stroke();
    }
  }
}

function drawXiangqiDisc(
  ctx: CanvasRenderingContext2D,
  piece: string,
  x: number,
  y: number,
  radius: number,
  useViet: boolean,
  isDarkTheme: boolean,
  lifted = false,
): void {
  const isRed = piece[0] === 'r';
  const liftY = lifted ? -radius * 0.2 : 0;

  ctx.save();
  ctx.translate(x, y + liftY);

  // Soft 3D drop shadow
  ctx.fillStyle = lifted ? 'rgba(0, 0, 0, 0.42)' : 'rgba(0, 0, 0, 0.32)';
  ctx.beginPath();
  ctx.arc(1.5, 3 - liftY * 0.5, radius * 1.02, 0, Math.PI * 2);
  ctx.fill();

  // Outer sculpted ivory or obsidian-jade disc
  const grad = ctx.createRadialGradient(
    -radius * 0.3,
    -radius * 0.35,
    radius * 0.1,
    0,
    0,
    radius,
  );
  if (isDarkTheme && !isRed) {
    grad.addColorStop(0, '#2a4a42');
    grad.addColorStop(0.65, '#152924');
    grad.addColorStop(1, '#0b1613');
  } else {
    grad.addColorStop(0, '#fffcf2');
    grad.addColorStop(0.7, '#efe2c7');
    grad.addColorStop(1, '#c8b28c');
  }
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();

  // Outer bevel rim
  ctx.strokeStyle = isRed ? '#9f1d1d' : isDarkTheme ? '#d4b47c' : '#262b33';
  ctx.lineWidth = Math.max(1.5, radius * 0.1);
  ctx.stroke();

  // Inner carved gold/crimson ring
  ctx.strokeStyle = isRed ? '#b91c1c' : isDarkTheme ? '#c8a45e' : '#1f2937';
  ctx.lineWidth = Math.max(1, radius * 0.055);
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.8, 0, Math.PI * 2);
  ctx.stroke();

  // Engraved character
  const label = useViet
    ? (VIET_FACE[piece] ?? piece)
    : (HANZI_FACE[piece] ?? piece);
  ctx.fillStyle = isRed ? '#b91c1c' : isDarkTheme ? '#f3ece0' : '#111827';
  ctx.font = useViet
    ? `900 ${Math.round(radius * 0.56)}px system-ui, sans-serif`
    : `900 ${Math.round(radius * 1.05)}px "Noto Serif SC", "Songti SC", Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 0, useViet ? 0.5 : 1);

  ctx.restore();
}

export interface XiangqiBoardCanvasProps extends BoardCanvasProps<XiangqiSnapshot> {
  useVietLabels?: boolean;
  onToggleVietLabels?: () => void;
}

export function XiangqiBoardCanvas({
  snapshot,
  mySeatIndex,
  themeSkin,
  disabled = false,
  flipped = false,
  useVietLabels: controlledVietLabels,
  onToggleVietLabels,
  onAction,
  onPlaySound,
}: XiangqiBoardCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [selected, setSelected] = useState<{ row: number; col: number } | null>(
    null,
  );
  const [localVietLabels, setLocalVietLabels] = useState(false);
  const useVietLabels = controlledVietLabels ?? localVietLabels;
  const dragOriginRef = useRef<{ row: number; col: number } | null>(null);
  const animRef = useRef<{
    key: string;
    fr: number;
    fc: number;
    tr: number;
    tc: number;
    piece: string;
    startMs: number;
  } | null>(null);

  const skin = useMemo(() => getBoardSkin('xiangqi', themeSkin), [themeSkin]);
  const mySide = mySeatIndex === 1 ? 'black' : 'red';
  const isFlipped = mySeatIndex === 1 ? !flipped : flipped;
  const canInteract =
    !disabled &&
    !snapshot.outcome &&
    (mySeatIndex < 0 || snapshot.turn === mySide);

  const legalByFrom = useMemo(() => {
    const map = new Map<string, XiangqiLegalMove[]>();
    for (const m of snapshot.legalMoves) {
      const k = `${m.fromRow},${m.fromCol}`;
      const list = map.get(k) ?? [];
      list.push(m);
      map.set(k, list);
    }
    return map;
  }, [snapshot.legalMoves]);

  // Primitive move signature prevents 1s clock ticks or SSE heartbeats (which clone
  // snapshot.lastMove into a new object reference) from clearing the selected piece.
  const lastMoveKey = snapshot.lastMove
    ? `${snapshot.moves.length}:${snapshot.lastMove.fromRow},${snapshot.lastMove.fromCol}-${snapshot.lastMove.toRow},${snapshot.lastMove.toCol}`
    : `${snapshot.moves.length}:none`;
  const latestLastMoveRef = useRef(snapshot.lastMove);
  latestLastMoveRef.current = snapshot.lastMove;

  useEffect(() => {
    setSelected(null);
    dragOriginRef.current = null;
    const lm = latestLastMoveRef.current;
    if (lm) {
      if (animRef.current?.key !== lastMoveKey) {
        animRef.current = {
          key: lastMoveKey,
          fr: lm.fromRow,
          fc: lm.fromCol,
          tr: lm.toRow,
          tc: lm.toCol,
          piece: lm.piece,
          startMs: performance.now(),
        };
      }
    } else {
      animRef.current = null;
    }
  }, [lastMoveKey, snapshot.turn]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof window === 'undefined') return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;

    const render = (now: number) => {
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const cssW = Math.max(260, Math.floor(canvas.clientWidth || 480));
      const cssH = Math.round((cssW * 10.6) / 9.6);
      const targetW = Math.round(cssW * dpr);
      const targetH = Math.round(cssH * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      const padX = cssW * 0.085;
      const padY = cssH * 0.075;
      const cellX = (cssW - padX * 2) / 8;
      const cellY = (cssH - padY * 2) / 9;
      const toXY = (r: number, c: number): [number, number] => {
        const vr = isFlipped ? 9 - r : r;
        const vc = isFlipped ? 8 - c : c;
        return [padX + vc * cellX, padY + vr * cellY];
      };

      // 1. Frame + Imperial Rosewood / Jade / Alabaster board surface
      ctx.fillStyle = skin.frameColor;
      ctx.fillRect(0, 0, cssW, cssH);

      const boardGrad = ctx.createLinearGradient(0, 0, cssW, cssH);
      boardGrad.addColorStop(0, skin.lightSquare);
      boardGrad.addColorStop(1, skin.darkSquare);
      ctx.fillStyle = boardGrad;
      ctx.fillRect(
        padX * 0.45,
        padY * 0.45,
        cssW - padX * 0.9,
        cssH - padY * 0.9,
      );

      ctx.strokeStyle = skin.frameTrim;
      ctx.lineWidth = 2.2;
      ctx.strokeRect(
        padX * 0.45,
        padY * 0.45,
        cssW - padX * 0.9,
        cssH - padY * 0.9,
      );

      // 2. 9x10 Grid Lines (split across the River)
      ctx.strokeStyle = skin.gridLine;
      ctx.lineWidth = 1.3;
      for (let r = 0; r < 10; r += 1) {
        const y = padY + r * cellY;
        ctx.beginPath();
        ctx.moveTo(padX, y);
        ctx.lineTo(padX + 8 * cellX, y);
        ctx.stroke();
      }
      for (let c = 0; c < 9; c += 1) {
        const x = padX + c * cellX;
        if (c === 0 || c === 8) {
          ctx.beginPath();
          ctx.moveTo(x, padY);
          ctx.lineTo(x, padY + 9 * cellY);
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.moveTo(x, padY);
          ctx.lineTo(x, padY + 4 * cellY);
          ctx.moveTo(x, padY + 5 * cellY);
          ctx.lineTo(x, padY + 9 * cellY);
          ctx.stroke();
        }
      }

      // Palaces diagonals
      const drawPalace = (topR: number) => {
        ctx.beginPath();
        ctx.moveTo(padX + 3 * cellX, padY + topR * cellY);
        ctx.lineTo(padX + 5 * cellX, padY + (topR + 2) * cellY);
        ctx.moveTo(padX + 5 * cellX, padY + topR * cellY);
        ctx.lineTo(padX + 3 * cellX, padY + (topR + 2) * cellY);
        ctx.stroke();
      };
      drawPalace(0);
      drawPalace(7);

      // Star position corner marks
      for (const [sr, sc] of STAR_MARKS) {
        const [sx, sy] = toXY(sr, sc);
        drawStarCorner(ctx, sx, sy, isFlipped ? 8 - sc : sc, 4, 6);
      }

      // River Calligraphy (Sở Hà · Hán Giới)
      ctx.fillStyle = skin.gridLine;
      ctx.globalAlpha = 0.72;
      ctx.font = `800 ${Math.round(cellY * 0.44)}px Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        useVietLabels ? 'SỞ HÀ' : '楚 河',
        padX + 2 * cellX,
        padY + 4.5 * cellY,
      );
      ctx.fillText(
        useVietLabels ? 'HÁN GIỚI' : '漢 界',
        padX + 6 * cellX,
        padY + 4.5 * cellY,
      );
      ctx.globalAlpha = 1;

      // 3. Last move & check markers
      if (snapshot.lastMove) {
        for (const [lr, lc] of [
          [snapshot.lastMove.fromRow, snapshot.lastMove.fromCol],
          [snapshot.lastMove.toRow, snapshot.lastMove.toCol],
        ]) {
          const [lx, ly] = toXY(lr, lc);
          ctx.fillStyle = skin.lastMoveFill;
          ctx.beginPath();
          ctx.arc(lx, ly, cellX * 0.44, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      if (snapshot.checkPos) {
        const [kx, ky] = toXY(snapshot.checkPos.row, snapshot.checkPos.col);
        const rad = ctx.createRadialGradient(kx, ky, 4, kx, ky, cellX * 0.62);
        rad.addColorStop(0, 'rgba(220, 38, 38, 0.75)');
        rad.addColorStop(1, 'rgba(220, 38, 38, 0)');
        ctx.fillStyle = rad;
        ctx.beginPath();
        ctx.arc(kx, ky, cellX * 0.62, 0, Math.PI * 2);
        ctx.fill();
      }

      // 4. Legal moves & Gilded Cannon Jump-Arc preview over screenPos
      const selMoves = selected
        ? (legalByFrom.get(`${selected.row},${selected.col}`) ?? [])
        : [];
      for (const m of selMoves) {
        const [tx, ty] = toXY(m.toRow, m.toCol);
        if (m.screenPos) {
          const [fx, fy] = toXY(m.fromRow, m.fromCol);
          const [mx, my] = toXY(m.screenPos.row, m.screenPos.col);
          ctx.save();
          ctx.strokeStyle = skin.accentBrass;
          ctx.lineWidth = 2.2;
          ctx.setLineDash([5, 4]);
          ctx.beginPath();
          ctx.moveTo(fx, fy);
          ctx.quadraticCurveTo(mx, my - cellY * 0.42, tx, ty);
          ctx.stroke();
          ctx.restore();
        }
        if (m.isCapture) {
          ctx.strokeStyle = '#dc2626';
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.arc(tx, ty, cellX * 0.46, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          ctx.fillStyle = skin.legalDot;
          ctx.beginPath();
          ctx.arc(tx, ty, cellX * 0.16, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 5. Sculpted 3D discs (with smooth slide animation)
      const isDarkSkin = themeSkin === 'obsidian_jade';
      const discR = Math.min(cellX, cellY) * 0.43;
      const anim = animRef.current;
      const animT = anim ? Math.min(1, (now - anim.startMs) / 160) : 1;

      for (let r = 0; r < 10; r += 1) {
        for (let c = 0; c < 9; c += 1) {
          const p = snapshot.board[r]?.[c];
          if (!p) continue;
          if (anim && animT < 1 && anim.tr === r && anim.tc === c) continue;
          const [px, py] = toXY(r, c);
          const isSel = selected?.row === r && selected?.col === c;
          if (isSel) {
            ctx.save();
            ctx.strokeStyle = skin.accentBrass;
            ctx.lineWidth = Math.max(2.4, discR * 0.14);
            ctx.beginPath();
            ctx.arc(px, py - discR * 0.2, discR * 1.12, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }
          drawXiangqiDisc(
            ctx,
            p,
            px,
            py,
            discR,
            useVietLabels,
            isDarkSkin,
            isSel,
          );
        }
      }

      if (anim && animT < 1) {
        const ease = 1 - Math.pow(1 - animT, 3);
        const [fx, fy] = toXY(anim.fr, anim.fc);
        const [tx, ty] = toXY(anim.tr, anim.tc);
        drawXiangqiDisc(
          ctx,
          anim.piece,
          fx + (tx - fx) * ease,
          fy + (ty - fy) * ease,
          discR,
          useVietLabels,
          isDarkSkin,
          true,
        );
        rafId = window.requestAnimationFrame(render);
      }

      ctx.restore();
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, [
    isFlipped,
    legalByFrom,
    selected,
    skin,
    snapshot,
    themeSkin,
    useVietLabels,
  ]);

  const pointerToCell = (
    e: React.PointerEvent<HTMLCanvasElement>,
  ): { row: number; col: number } | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const padX = rect.width * 0.085;
    const padY = rect.height * 0.075;
    const cellX = (rect.width - padX * 2) / 8;
    const cellY = (rect.height - padY * 2) / 9;
    const vc = Math.round((e.clientX - rect.left - padX) / cellX);
    const vr = Math.round((e.clientY - rect.top - padY) / cellY);
    if (vc < 0 || vc > 8 || vr < 0 || vr > 9) return null;
    return {
      row: isFlipped ? 9 - vr : vr,
      col: isFlipped ? 8 - vc : vc,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!canInteract) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const cell = pointerToCell(e);
    if (!cell) return;
    const { row: r, col: c } = cell;

    if (selected) {
      const candidates =
        legalByFrom.get(`${selected.row},${selected.col}`) ?? [];
      const found = candidates.find((m) => m.toRow === r && m.toCol === c);
      if (found) {
        onAction({
          type: 'move',
          payload: {
            fromRow: selected.row,
            fromCol: selected.col,
            toRow: r,
            toCol: c,
          },
        });
        setSelected(null);
        dragOriginRef.current = null;
        return;
      }
    }

    if ((legalByFrom.get(`${r},${c}`)?.length ?? 0) > 0) {
      setSelected({ row: r, col: c });
      dragOriginRef.current = { row: r, col: c };
      onPlaySound?.('ui_click');
    } else {
      setSelected(null);
      dragOriginRef.current = null;
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const origin = dragOriginRef.current;
    dragOriginRef.current = null;
    if (!canInteract || !origin) return;
    const cell = pointerToCell(e);
    if (!cell || (cell.row === origin.row && cell.col === origin.col)) return;
    const candidates = legalByFrom.get(`${origin.row},${origin.col}`) ?? [];
    const found = candidates.find(
      (m) => m.toRow === cell.row && m.toCol === cell.col,
    );
    if (found) {
      onAction({
        type: 'move',
        payload: {
          fromRow: origin.row,
          fromCol: origin.col,
          toRow: cell.row,
          toCol: cell.col,
        },
      });
      setSelected(null);
    }
  };

  const showInlineToolbar = controlledVietLabels === undefined;

  return (
    <div className="bg-xq-stage-wrap">
      {showInlineToolbar ? (
        <div className="bg-xq-toolbar">
          <span className="text-[11px] font-bold text-[var(--bg-muted)]">
            Mặt quân Cờ Tướng
          </span>
          <button
            type="button"
            onClick={() => {
              if (onToggleVietLabels) onToggleVietLabels();
              else setLocalVietLabels((prev) => !prev);
            }}
            className="bg-salon-pill"
            title="Đổi mặt chữ trên quân Cờ Tướng"
          >
            {useVietLabels ? 'Chữ Hán' : 'Hán-Việt'}
          </button>
        </div>
      ) : null}
      <div className="bg-board-stage-frame bg-board-stage-frame--tall">
        <canvas
          ref={canvasRef}
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUp}
          aria-label="Bàn Cờ Tướng Hoàng Gia 2027"
          className="bg-board-canvas bg-board-canvas--xiangqi"
        />
      </div>
    </div>
  );
}
