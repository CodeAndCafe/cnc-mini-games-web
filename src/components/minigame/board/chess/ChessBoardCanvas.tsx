'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';

import { getBoardSkin } from '@/lib/minigame/board/boardThemes';
import type {
  BoardCanvasProps,
  ChessLegalMove,
  ChessSnapshot,
} from '@/lib/minigame/board/boardTypes';
import { parseSq, sqName } from '@/lib/minigame/board/chessLocal';

const FILES = 'abcdefgh';

const PROMO_CHOICES: ReadonlyArray<{
  code: 'q' | 'r' | 'b' | 'n';
  labelVi: string;
  glyphW: string;
  glyphB: string;
}> = [
  { code: 'q', labelVi: 'Hậu', glyphW: '♕', glyphB: '♛' },
  { code: 'r', labelVi: 'Xe', glyphW: '♖', glyphB: '♜' },
  { code: 'b', labelVi: 'Tượng', glyphW: '♗', glyphB: '♝' },
  { code: 'n', labelVi: 'Mã', glyphW: '♘', glyphB: '♞' },
];

/**
 * Draws a sculpted Atelier 2027 Staunton chess piece with layered metallic/ivory
 * gradients, specular rim highlight, and soft board drop shadow.
 */
function drawSculptedPiece(
  ctx: CanvasRenderingContext2D,
  piece: string,
  cx: number,
  cy: number,
  sq: number,
  lifted = false,
): void {
  const isWhite = piece[0] === 'w';
  const kind = piece[1];
  const r = sq * 0.4;
  const liftY = lifted ? -sq * 0.08 : 0;

  ctx.save();
  ctx.translate(cx, cy + liftY);

  // Soft cast shadow on marble/wood square
  ctx.fillStyle = lifted ? 'rgba(0, 0, 0, 0.36)' : 'rgba(0, 0, 0, 0.28)';
  ctx.beginPath();
  ctx.ellipse(0, r * 0.78 - liftY * 0.6, r * 0.72, r * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();

  // Pedestal + body gradient (sculpted ivory vs polished obsidian + brass rim)
  const bodyGrad = ctx.createLinearGradient(-r * 0.7, -r, r * 0.7, r);
  if (isWhite) {
    bodyGrad.addColorStop(0, '#fffdf7');
    bodyGrad.addColorStop(0.5, '#ede4d2');
    bodyGrad.addColorStop(1, '#c7b89c');
  } else {
    bodyGrad.addColorStop(0, '#495264');
    bodyGrad.addColorStop(0.45, '#1e2430');
    bodyGrad.addColorStop(1, '#0d1017');
  }

  const strokeColor = isWhite ? '#5a4932' : '#d4b47c';
  const trimColor = isWhite ? '#a88952' : '#d4b47c';

  ctx.fillStyle = bodyGrad;
  ctx.strokeStyle = strokeColor;
  ctx.lineWidth = Math.max(1.2, sq * 0.025);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Sculpted Staunton silhouette per piece type
  ctx.beginPath();
  if (kind === 'P') {
    // Base + stem + orb head
    ctx.moveTo(-r * 0.56, r * 0.72);
    ctx.lineTo(r * 0.56, r * 0.72);
    ctx.quadraticCurveTo(r * 0.44, r * 0.4, r * 0.22, r * 0.14);
    ctx.lineTo(r * 0.28, -r * 0.06);
    ctx.lineTo(-r * 0.28, -r * 0.06);
    ctx.lineTo(-r * 0.22, r * 0.14);
    ctx.quadraticCurveTo(-r * 0.44, r * 0.4, -r * 0.56, r * 0.72);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, -r * 0.34, r * 0.31, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (kind === 'R') {
    // Crenellated fortress tower
    ctx.moveTo(-r * 0.62, r * 0.74);
    ctx.lineTo(r * 0.62, r * 0.74);
    ctx.lineTo(r * 0.48, r * 0.44);
    ctx.lineTo(r * 0.4, -r * 0.26);
    ctx.lineTo(r * 0.52, -r * 0.42);
    ctx.lineTo(r * 0.52, -r * 0.72);
    ctx.lineTo(r * 0.26, -r * 0.72);
    ctx.lineTo(r * 0.26, -r * 0.54);
    ctx.lineTo(r * 0.1, -r * 0.54);
    ctx.lineTo(r * 0.1, -r * 0.72);
    ctx.lineTo(-r * 0.1, -r * 0.72);
    ctx.lineTo(-r * 0.1, -r * 0.54);
    ctx.lineTo(-r * 0.26, -r * 0.54);
    ctx.lineTo(-r * 0.26, -r * 0.72);
    ctx.lineTo(-r * 0.52, -r * 0.72);
    ctx.lineTo(-r * 0.52, -r * 0.42);
    ctx.lineTo(-r * 0.4, -r * 0.26);
    ctx.lineTo(-r * 0.48, r * 0.44);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (kind === 'N') {
    // Sculpted Knight crest
    ctx.moveTo(-r * 0.6, r * 0.74);
    ctx.lineTo(r * 0.6, r * 0.74);
    ctx.quadraticCurveTo(r * 0.58, r * 0.12, r * 0.36, -r * 0.34);
    ctx.quadraticCurveTo(r * 0.2, -r * 0.78, -r * 0.12, -r * 0.78);
    ctx.lineTo(-r * 0.22, -r * 0.9);
    ctx.lineTo(-r * 0.32, -r * 0.66);
    ctx.lineTo(-r * 0.62, -r * 0.26);
    ctx.quadraticCurveTo(-r * 0.64, -r * 0.04, -r * 0.34, -r * 0.04);
    ctx.lineTo(-r * 0.12, -r * 0.18);
    ctx.quadraticCurveTo(-r * 0.36, r * 0.24, -r * 0.6, r * 0.74);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Sculpted eye accent
    ctx.fillStyle = trimColor;
    ctx.beginPath();
    ctx.arc(-r * 0.2, -r * 0.44, r * 0.075, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'B') {
    // Mitered Bishop
    ctx.moveTo(-r * 0.62, r * 0.74);
    ctx.lineTo(r * 0.62, r * 0.74);
    ctx.quadraticCurveTo(r * 0.42, r * 0.36, r * 0.34, -r * 0.12);
    ctx.quadraticCurveTo(r * 0.38, -r * 0.56, 0, -r * 0.78);
    ctx.quadraticCurveTo(-r * 0.38, -r * 0.56, -r * 0.34, -r * 0.12);
    ctx.quadraticCurveTo(-r * 0.42, r * 0.36, -r * 0.62, r * 0.74);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, -r * 0.84, r * 0.11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Diagonal miter slash
    ctx.strokeStyle = trimColor;
    ctx.beginPath();
    ctx.moveTo(-r * 0.1, -r * 0.46);
    ctx.lineTo(r * 0.18, -r * 0.18);
    ctx.stroke();
  } else if (kind === 'Q') {
    // 5-point Imperial Crown Queen
    ctx.moveTo(-r * 0.64, r * 0.74);
    ctx.lineTo(r * 0.64, r * 0.74);
    ctx.lineTo(r * 0.52, r * 0.32);
    ctx.lineTo(r * 0.7, -r * 0.44);
    ctx.lineTo(r * 0.34, -r * 0.12);
    ctx.lineTo(r * 0.3, -r * 0.68);
    ctx.lineTo(r * 0.08, -r * 0.18);
    ctx.lineTo(0, -r * 0.78);
    ctx.lineTo(-r * 0.08, -r * 0.18);
    ctx.lineTo(-r * 0.3, -r * 0.68);
    ctx.lineTo(-r * 0.34, -r * 0.12);
    ctx.lineTo(-r * 0.7, -r * 0.44);
    ctx.lineTo(-r * 0.52, r * 0.32);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = trimColor;
    for (const [px, py] of [
      [-r * 0.7, -r * 0.48],
      [-r * 0.3, -r * 0.72],
      [0, -r * 0.82],
      [r * 0.3, -r * 0.72],
      [r * 0.7, -r * 0.48],
    ]) {
      ctx.beginPath();
      ctx.arc(px, py, r * 0.085, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Sovereign King with champagne finial cross
    ctx.moveTo(-r * 0.64, r * 0.74);
    ctx.lineTo(r * 0.64, r * 0.74);
    ctx.quadraticCurveTo(r * 0.56, r * 0.25, r * 0.46, -r * 0.26);
    ctx.quadraticCurveTo(r * 0.54, -r * 0.56, 0, -r * 0.54);
    ctx.quadraticCurveTo(-r * 0.54, -r * 0.56, -r * 0.46, -r * 0.26);
    ctx.quadraticCurveTo(-r * 0.56, r * 0.25, -r * 0.64, r * 0.74);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = trimColor;
    ctx.lineWidth = Math.max(2, sq * 0.045);
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.54);
    ctx.lineTo(0, -r * 0.96);
    ctx.moveTo(-r * 0.2, -r * 0.78);
    ctx.lineTo(r * 0.2, -r * 0.78);
    ctx.stroke();
  }

  // Champagne-gold collar inlay band
  ctx.strokeStyle = trimColor;
  ctx.lineWidth = Math.max(1.2, sq * 0.025);
  ctx.beginPath();
  ctx.moveTo(-r * 0.46, r * 0.54);
  ctx.lineTo(r * 0.46, r * 0.54);
  ctx.stroke();

  ctx.restore();
}

export function ChessBoardCanvas({
  snapshot,
  mySeatIndex,
  themeSkin,
  disabled = false,
  flipped = false,
  onAction,
  onPlaySound,
}: BoardCanvasProps<ChessSnapshot>) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [selectedSq, setSelectedSq] = useState<string | null>(null);
  const [pendingPromo, setPendingPromo] = useState<{
    from: string;
    to: string;
  } | null>(null);
  const dragOriginRef = useRef<string | null>(null);
  const animRef = useRef<{
    key: string;
    from: [number, number];
    to: [number, number];
    piece: string;
    startMs: number;
  } | null>(null);

  const skin = useMemo(() => getBoardSkin('chess', themeSkin), [themeSkin]);
  const mySide = mySeatIndex === 1 ? 'black' : 'white';
  const isFlipped = mySeatIndex === 1 ? !flipped : flipped;
  const canInteract =
    !disabled &&
    !snapshot.outcome &&
    (mySeatIndex < 0 || snapshot.turn === mySide);

  const legalByFrom = useMemo(() => {
    const map = new Map<string, ChessLegalMove[]>();
    for (const m of snapshot.legalMoves) {
      const arr = map.get(m.from) ?? [];
      arr.push(m);
      map.set(m.from, arr);
    }
    return map;
  }, [snapshot.legalMoves]);

  // Clear selection only when a move actually happens or the turn changes (ignore
  // 1s clock ticks or SSE heartbeats that clone snapshot.lastMove).
  const lastMoveKey = snapshot.lastMove
    ? `${snapshot.moves.length}:${snapshot.lastMove.from}-${snapshot.lastMove.to}`
    : `${snapshot.moves.length}:none`;
  const latestLastMoveRef = useRef(snapshot.lastMove);
  latestLastMoveRef.current = snapshot.lastMove;

  useEffect(() => {
    setSelectedSq(null);
    setPendingPromo(null);
    dragOriginRef.current = null;
    const lm = latestLastMoveRef.current;
    if (lm) {
      const f = parseSq(lm.from);
      const t = parseSq(lm.to);
      if (f && t && animRef.current?.key !== lastMoveKey) {
        animRef.current = {
          key: lastMoveKey,
          from: f,
          to: t,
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
      const sizeCss = Math.max(260, Math.floor(canvas.clientWidth || 520));
      const targetPx = Math.round(sizeCss * dpr);
      if (canvas.width !== targetPx || canvas.height !== targetPx) {
        canvas.width = targetPx;
        canvas.height = targetPx;
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      const pad = Math.round(sizeCss * 0.055);
      const boardPx = sizeCss - pad * 2;
      const sq = boardPx / 8;

      // 1. Luxury beveled outer frame
      ctx.fillStyle = skin.frameColor;
      ctx.fillRect(0, 0, sizeCss, sizeCss);
      ctx.strokeStyle = skin.frameTrim;
      ctx.lineWidth = 2;
      ctx.strokeRect(pad - 3, pad - 3, boardPx + 6, boardPx + 6);

      const lastFrom = snapshot.lastMove
        ? parseSq(snapshot.lastMove.from)
        : null;
      const lastTo = snapshot.lastMove ? parseSq(snapshot.lastMove.to) : null;
      const checkCoord = snapshot.checkSquare
        ? parseSq(snapshot.checkSquare)
        : null;
      const selectedMoves = selectedSq
        ? (legalByFrom.get(selectedSq) ?? [])
        : [];

      // 2. Squares
      for (let vr = 0; vr < 8; vr += 1) {
        for (let vc = 0; vc < 8; vc += 1) {
          const r = isFlipped ? 7 - vr : vr;
          const c = isFlipped ? 7 - vc : vc;
          const x = pad + vc * sq;
          const y = pad + vr * sq;
          const isLight = (r + c) % 2 === 0;

          ctx.fillStyle = isLight ? skin.lightSquare : skin.darkSquare;
          ctx.fillRect(x, y, sq, sq);

          // Last move warm brass tint
          if (
            (lastFrom && lastFrom[0] === r && lastFrom[1] === c) ||
            (lastTo && lastTo[0] === r && lastTo[1] === c)
          ) {
            ctx.fillStyle = skin.lastMoveFill;
            ctx.fillRect(x, y, sq, sq);
          }

          // Selected square highlight
          if (selectedSq === sqName(r, c)) {
            ctx.fillStyle = 'rgba(212, 180, 124, 0.45)';
            ctx.fillRect(x, y, sq, sq);
            ctx.strokeStyle = skin.accentBrass;
            ctx.lineWidth = 2.5;
            ctx.strokeRect(x + 1.5, y + 1.5, sq - 3, sq - 3);
          }

          // Check crimson radial halo
          if (checkCoord && checkCoord[0] === r && checkCoord[1] === c) {
            const g = ctx.createRadialGradient(
              x + sq / 2,
              y + sq / 2,
              sq * 0.1,
              x + sq / 2,
              y + sq / 2,
              sq * 0.56,
            );
            g.addColorStop(0, 'rgba(220, 38, 38, 0.72)');
            g.addColorStop(1, 'rgba(220, 38, 38, 0)');
            ctx.fillStyle = g;
            ctx.fillRect(x, y, sq, sq);
          }
        }
      }

      // 3. Coordinates on beveled margin
      ctx.fillStyle = skin.accentBrass;
      ctx.font = `700 ${Math.max(10, Math.round(pad * 0.46))}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = 0; i < 8; i += 1) {
        const fileIdx = isFlipped ? 7 - i : i;
        const rankNum = isFlipped ? i + 1 : 8 - i;
        ctx.fillText(FILES[fileIdx], pad + i * sq + sq / 2, sizeCss - pad / 2);
        ctx.fillText(String(rankNum), pad / 2, pad + i * sq + sq / 2);
      }

      // 4. Legal target indicators
      const drawnTargets = new Set<string>();
      for (const m of selectedMoves) {
        if (drawnTargets.has(m.to)) continue;
        drawnTargets.add(m.to);
        const dest = parseSq(m.to);
        if (!dest) continue;
        const vr = isFlipped ? 7 - dest[0] : dest[0];
        const vc = isFlipped ? 7 - dest[1] : dest[1];
        const cx = pad + vc * sq + sq / 2;
        const cy = pad + vr * sq + sq / 2;
        if (m.isCapture) {
          ctx.strokeStyle = '#dc2626';
          ctx.lineWidth = Math.max(2.5, sq * 0.06);
          ctx.beginPath();
          ctx.arc(cx, cy, sq * 0.42, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          ctx.fillStyle = skin.legalDot;
          ctx.beginPath();
          ctx.arc(cx, cy, sq * 0.16, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // 5. Sculpted pieces (with 160ms glide animation for lastMove)
      const anim = animRef.current;
      const animT = anim ? Math.min(1, (now - anim.startMs) / 160) : 1;
      const animatingDest = anim && animT < 1 ? anim.to : null;

      for (let r = 0; r < 8; r += 1) {
        for (let c = 0; c < 8; c += 1) {
          const piece = snapshot.board[r]?.[c];
          if (!piece) continue;
          if (
            animatingDest &&
            animatingDest[0] === r &&
            animatingDest[1] === c
          ) {
            continue;
          }
          const vr = isFlipped ? 7 - r : r;
          const vc = isFlipped ? 7 - c : c;
          const isSel = selectedSq === sqName(r, c);
          drawSculptedPiece(
            ctx,
            piece,
            pad + vc * sq + sq / 2,
            pad + vr * sq + sq / 2,
            sq,
            isSel,
          );
        }
      }

      if (anim && animT < 1) {
        const ease = 1 - Math.pow(1 - animT, 3);
        const fvr = isFlipped ? 7 - anim.from[0] : anim.from[0];
        const fvc = isFlipped ? 7 - anim.from[1] : anim.from[1];
        const tvr = isFlipped ? 7 - anim.to[0] : anim.to[0];
        const tvc = isFlipped ? 7 - anim.to[1] : anim.to[1];
        const cx = pad + (fvc + (tvc - fvc) * ease) * sq + sq / 2;
        const cy = pad + (fvr + (tvr - fvr) * ease) * sq + sq / 2;
        drawSculptedPiece(ctx, anim.piece, cx, cy, sq, true);
        rafId = window.requestAnimationFrame(render);
      }

      ctx.restore();
    };

    rafId = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(rafId);
  }, [isFlipped, legalByFrom, selectedSq, skin, snapshot]);

  const pointerToSquare = (
    e: React.PointerEvent<HTMLCanvasElement>,
  ): string | null => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const pad = rect.width * 0.055;
    const boardPx = rect.width - pad * 2;
    const sq = boardPx / 8;
    const vc = Math.floor((e.clientX - rect.left - pad) / sq);
    const vr = Math.floor((e.clientY - rect.top - pad) / sq);
    if (vc < 0 || vc > 7 || vr < 0 || vr > 7) return null;
    const r = isFlipped ? 7 - vr : vr;
    const c = isFlipped ? 7 - vc : vc;
    return sqName(r, c);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!canInteract || pendingPromo) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const clicked = pointerToSquare(e);
    if (!clicked) return;

    if (selectedSq) {
      const candidates = (legalByFrom.get(selectedSq) ?? []).filter(
        (m) => m.to === clicked,
      );
      if (candidates.length > 0) {
        if (candidates.some((m) => Boolean(m.promotion))) {
          setPendingPromo({ from: selectedSq, to: clicked });
          dragOriginRef.current = null;
          onPlaySound?.('ui_click');
          return;
        }
        onAction({ type: 'move', payload: { from: selectedSq, to: clicked } });
        setSelectedSq(null);
        dragOriginRef.current = null;
        return;
      }
    }

    if ((legalByFrom.get(clicked)?.length ?? 0) > 0) {
      setSelectedSq(clicked);
      dragOriginRef.current = clicked;
      onPlaySound?.('ui_click');
    } else {
      setSelectedSq(null);
      dragOriginRef.current = null;
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const origin = dragOriginRef.current;
    dragOriginRef.current = null;
    if (!canInteract || pendingPromo || !origin) return;
    const target = pointerToSquare(e);
    if (!target || target === origin) return;
    const candidates = (legalByFrom.get(origin) ?? []).filter(
      (m) => m.to === target,
    );
    if (candidates.length > 0) {
      if (candidates.some((m) => Boolean(m.promotion))) {
        setPendingPromo({ from: origin, to: target });
        onPlaySound?.('ui_click');
        return;
      }
      onAction({ type: 'move', payload: { from: origin, to: target } });
      setSelectedSq(null);
    }
  };

  return (
    <div className="bg-board-stage-frame">
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        aria-label="Bàn Cờ Vua Atelier 2027"
        className="bg-board-canvas"
      />
      {pendingPromo ? (
        <div
          className="bg-promo-overlay"
          role="dialog"
          aria-label="Chọn quân phong cấp"
        >
          <div className="bg-promo-card">
            <p className="text-xs font-black uppercase tracking-wider text-[var(--bg-brass)]">
              Chọn quân phong cấp
            </p>
            <div className="mt-2.5 grid grid-cols-4 gap-2">
              {PROMO_CHOICES.map((ch) => (
                <button
                  key={ch.code}
                  type="button"
                  onClick={() => {
                    onAction({
                      type: 'move',
                      payload: {
                        from: pendingPromo.from,
                        to: pendingPromo.to,
                        promotion: ch.code,
                      },
                    });
                    setPendingPromo(null);
                    setSelectedSq(null);
                  }}
                  className="border-[var(--bg-brass)]/40 flex flex-col items-center rounded-xl border bg-[var(--bg-surface)] px-3 py-2.5 text-[var(--bg-ink)] hover:border-[var(--bg-brass)]"
                >
                  <span className="text-2xl leading-none">
                    {snapshot.turn === 'white' ? ch.glyphW : ch.glyphB}
                  </span>
                  <span className="mt-1 text-[11px] font-black">
                    {ch.labelVi}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
