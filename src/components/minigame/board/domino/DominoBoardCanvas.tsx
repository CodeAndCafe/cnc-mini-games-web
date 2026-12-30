'use client';

import {
  Layers,
  Maximize2,
  Minus,
  Play,
  Plus,
  SkipForward,
  Sparkles,
} from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { computeDominoChainLayout } from '@/lib/minigame/board/dominoLocal';
import type {
  DominoDropAnchor,
  DominoLayoutSlot,
  DominoSide,
  DominoSnapshot,
  DominoThemeSkin,
  DominoTile,
} from '@/lib/minigame/board/dominoTypes';

export type DominoSoundCue =
  | 'place'
  | 'draw'
  | 'pass'
  | 'select'
  | 'win'
  | 'invalid';

export interface DominoBoardCanvasProps {
  snapshot: DominoSnapshot;
  mySeatIndex: number;
  themeSkin?: DominoThemeSkin | string;
  polarity?: 'dark' | 'light';
  disabled?: boolean;
  onAction: (type: string, payload?: Record<string, unknown>) => void;
  onPlaySound?: (sound: DominoSoundCue) => void;
}

interface DominoSkinPalette {
  frameOuter: string;
  baizeCenter: string;
  baizeEdge: string;
  weaveStroke: string;
  brassLight: string;
  brassMid: string;
  brassDark: string;
  tileTop: string;
  tileBottom: string;
  tileSide: string;
  tileBorder: string;
  pipFill: string;
  pipHighlight: string;
  dividerStroke: string;
  spinnerFill: string;
  anchorFill: string;
  anchorStroke: string;
  emptyText: string;
}

const DOMINO_SKINS: Record<DominoThemeSkin, DominoSkinPalette> = {
  monte_carlo_emerald: {
    frameOuter: '#1a1410', baizeCenter: '#145340', baizeEdge: '#092b21',
    weaveStroke: 'rgba(212, 180, 124, 0.05)', brassLight: '#ecd4a0',
    brassMid: '#c8a45e', brassDark: '#7b5d2b', tileTop: '#fcf9f2',
    tileBottom: '#e5dbc7', tileSide: '#bdb096', tileBorder: '#cbbd9f',
    pipFill: '#1d1b18', pipHighlight: 'rgba(255, 255, 255, 0.35)',
    dividerStroke: '#b99756', spinnerFill: '#d4b47c',
    anchorFill: 'rgba(212, 180, 124, 0.16)', anchorStroke: '#e2c58a',
    emptyText: 'rgba(236, 212, 160, 0.68)',
  },
  obsidian_velvet: {
    frameOuter: '#0b0d12', baizeCenter: '#1c202a', baizeEdge: '#0e1016',
    weaveStroke: 'rgba(212, 180, 124, 0.045)', brassLight: '#f0d9a8',
    brassMid: '#d4b47c', brassDark: '#6e5324', tileTop: '#2c313e',
    tileBottom: '#181b23', tileSide: '#0e1015', tileBorder: '#495062',
    pipFill: '#e8cb92', pipHighlight: 'rgba(255, 245, 220, 0.45)',
    dividerStroke: '#c8a45e', spinnerFill: '#e2c58a',
    anchorFill: 'rgba(212, 180, 124, 0.14)', anchorStroke: '#d4b47c',
    emptyText: 'rgba(212, 180, 124, 0.64)',
  },
  ivory_walnut: {
    frameOuter: '#2d1f15', baizeCenter: '#ebe1cf', baizeEdge: '#d3c4aa',
    weaveStroke: 'rgba(110, 79, 38, 0.06)', brassLight: '#d8b97e',
    brassMid: '#a78242', brassDark: '#63491f', tileTop: '#2c221b',
    tileBottom: '#1b1410', tileSide: '#0f0b08', tileBorder: '#5a4536',
    pipFill: '#f3e5c7', pipHighlight: 'rgba(255, 250, 238, 0.45)',
    dividerStroke: '#c8a45e', spinnerFill: '#d4b47c',
    anchorFill: 'rgba(140, 106, 50, 0.18)', anchorStroke: '#8c6a32',
    emptyText: 'rgba(76, 52, 35, 0.68)',
  },
};

const PIP_OFFSETS: Record<number, readonly [number, number][]> = {
  0: [],
  1: [[0, 0]],
  2: [[-0.55, -0.55], [0.55, 0.55]],
  3: [[-0.55, -0.55], [0, 0], [0.55, 0.55]],
  4: [[-0.55, -0.55], [0.55, -0.55], [-0.55, 0.55], [0.55, 0.55]],
  5: [[-0.55, -0.55], [0.55, -0.55], [0, 0], [-0.55, 0.55], [0.55, 0.55]],
  6: [
    [-0.55, -0.58], [0.55, -0.58], [-0.55, 0],
    [0.55, 0], [-0.55, 0.58], [0.55, 0.58],
  ],
};

function resolveSkin(skin?: string): DominoSkinPalette {
  if (
    skin === 'obsidian_velvet' ||
    skin === 'ivory_walnut' ||
    skin === 'monte_carlo_emerald'
  ) {
    return DOMINO_SKINS[skin];
  }
  return DOMINO_SKINS.monte_carlo_emerald;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawPipHalf(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  halfSpan: number,
  pips: number,
  skin: DominoSkinPalette,
): void {
  const pipR = Math.max(2.6, halfSpan * 0.165);
  const spread = halfSpan * 0.52;
  for (const [ox, oy] of PIP_OFFSETS[pips] ?? []) {
    const px = cx + ox * spread;
    const py = cy + oy * spread;
    ctx.beginPath();
    ctx.arc(px, py + 0.7, pipR, 0, Math.PI * 2);
    ctx.fillStyle = skin.pipHighlight;
    ctx.fill();
    ctx.beginPath();
    ctx.arc(px, py, pipR, 0, Math.PI * 2);
    ctx.fillStyle = skin.pipFill;
    ctx.fill();
  }
}

function drawSculptedTile(
  ctx: CanvasRenderingContext2D,
  slot: DominoLayoutSlot,
  skin: DominoSkinPalette,
  isRecent: boolean,
  animProgress: number,
): void {
  const scale = isRecent ? 1 + (1 - animProgress) * 0.14 : 1;
  ctx.save();
  ctx.translate(slot.cx, slot.cy);
  ctx.scale(scale, scale);

  const { width: w, height: h } = slot;
  const x = -w / 2;
  const y = -h / 2;

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.44)';
  ctx.shadowBlur = isRecent ? 16 : 10;
  ctx.shadowOffsetX = 3;
  ctx.shadowOffsetY = 6;
  drawRoundedRect(ctx, x, y + 5, w, h, 8);
  ctx.fillStyle = skin.tileSide;
  ctx.fill();
  ctx.restore();

  const grad = ctx.createLinearGradient(x, y, x + w * 0.25, y + h);
  grad.addColorStop(0, skin.tileTop);
  grad.addColorStop(1, skin.tileBottom);
  drawRoundedRect(ctx, x, y, w, h, 8);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.lineWidth = isRecent ? 2.2 : 1.15;
  ctx.strokeStyle = isRecent ? skin.brassLight : skin.tileBorder;
  ctx.stroke();

  drawRoundedRect(ctx, x + 2, y + 2, w - 4, h - 4, 6);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
  ctx.lineWidth = 0.8;
  ctx.stroke();

  ctx.beginPath();
  if (slot.orientation === 'horizontal') {
    ctx.moveTo(0, y + 5);
    ctx.lineTo(0, y + h - 5);
  } else {
    ctx.moveTo(x + 5, 0);
    ctx.lineTo(x + w - 5, 0);
  }
  ctx.strokeStyle = skin.dividerStroke;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, 3.1, 0, Math.PI * 2);
  ctx.fillStyle = skin.spinnerFill;
  ctx.fill();
  ctx.strokeStyle = skin.brassDark;
  ctx.lineWidth = 0.8;
  ctx.stroke();

  const halfSpan = Math.min(w, h) * 0.86;
  if (slot.orientation === 'horizontal') {
    drawPipHalf(ctx, -w * 0.25, 0, halfSpan, slot.firstPip, skin);
    drawPipHalf(ctx, w * 0.25, 0, halfSpan, slot.secondPip, skin);
  } else {
    drawPipHalf(ctx, 0, -h * 0.25, halfSpan, slot.firstPip, skin);
    drawPipHalf(ctx, 0, h * 0.25, halfSpan, slot.secondPip, skin);
  }
  ctx.restore();
}

function drawDropAnchor(
  ctx: CanvasRenderingContext2D,
  anchor: DominoDropAnchor,
  skin: DominoSkinPalette,
  hovered: boolean,
  isEmptyBoard: boolean,
): void {
  const x = anchor.cx - anchor.width / 2;
  const y = anchor.cy - anchor.height / 2;
  ctx.save();
  drawRoundedRect(ctx, x, y, anchor.width, anchor.height, 9);
  ctx.fillStyle = hovered ? 'rgba(212, 180, 124, 0.32)' : skin.anchorFill;
  ctx.fill();
  ctx.setLineDash([6, 4]);
  ctx.lineWidth = hovered ? 2.6 : 2.1;
  ctx.strokeStyle = skin.anchorStroke;
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = skin.brassLight;
  ctx.font = '700 12px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const label = isEmptyBoard
    ? 'Đặt quân'
    : anchor.side === 'left'
      ? `Trái (${anchor.requiredPip})`
      : `Phải (${anchor.requiredPip})`;
  ctx.fillText(label, anchor.cx, anchor.cy);
  ctx.restore();
}

function MiniHandTileSvg({ tile, darkTile }: { tile: DominoTile; darkTile: boolean }) {
  const bg = darkTile ? '#232834' : '#faf6ee';
  const border = darkTile ? '#545d72' : '#cbbca0';
  const pipColor = darkTile ? '#e8cb92' : '#1d1b18';
  const half = (pips: number, offsetY: number) =>
    (PIP_OFFSETS[pips] ?? []).map(([ox, oy], idx) => (
      <circle key={`${offsetY}-${idx}`} cx={22 + ox * 13} cy={offsetY + oy * 13} r={3.1} fill={pipColor} />
    ));

  return (
    <svg viewBox="0 0 44 82" className="h-[68px] w-[36px] sm:h-[78px] sm:w-[42px]" aria-hidden="true">
      <rect x={1.5} y={1.5} width={41} height={79} rx={7} fill={bg} stroke={border} strokeWidth={1.6} />
      <line x1={7} y1={41} x2={37} y2={41} stroke="#c8a45e" strokeWidth={1.5} />
      <circle cx={22} cy={41} r={2.6} fill="#d4b47c" />
      {half(tile.a, 21)}
      {half(tile.b, 61)}
    </svg>
  );
}

export function DominoBoardCanvas({
  snapshot,
  mySeatIndex,
  themeSkin = 'monte_carlo_emerald',
  polarity = 'dark',
  disabled = false,
  onAction,
  onPlaySound,
}: DominoBoardCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [viewport, setViewport] = useState({ width: 680, height: 360 });
  const [camera, setCamera] = useState({ zoom: 1, panX: 0, panY: 0 });
  const [userMovedCamera, setUserMovedCamera] = useState(false);
  const [selectedTileId, setSelectedTileId] = useState<string | null>(null);
  const [hoveredAnchor, setHoveredAnchor] = useState<DominoSide | null>(null);
  const dragRef = useRef({ active: false, moved: false, startX: 0, startY: 0, originPanX: 0, originPanY: 0 });
  const prevChainLenRef = useRef(snapshot.chain.length);
  const [animProgress, setAnimProgress] = useState(1);

  const skin = useMemo(() => resolveSkin(themeSkin), [themeSkin]);
  const darkTileStyle = themeSkin === 'obsidian_velvet' || themeSkin === 'ivory_walnut';
  const layout = useMemo(() => computeDominoChainLayout(snapshot.chain, 500), [snapshot.chain]);
  const isMyTurn = !disabled && snapshot.phase === 'playing' && snapshot.turnSeat === mySeatIndex;

  const myHand = useMemo(
    () => snapshot.hands.find((h) => h.seatIndex === mySeatIndex)?.tiles ?? [],
    [snapshot.hands, mySeatIndex],
  );

  const legalByTile = useMemo(() => {
    const map = new Map<string, DominoSide[]>();
    for (const play of snapshot.legalPlays) {
      const list = map.get(play.tileId) ?? [];
      list.push(play.side);
      map.set(play.tileId, list);
    }
    return map;
  }, [snapshot.legalPlays]);

  useEffect(() => {
    if (!isMyTurn || (selectedTileId && !legalByTile.has(selectedTileId))) setSelectedTileId(null);
  }, [isMyTurn, legalByTile, selectedTileId]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (!rect) return;
      const w = Math.max(280, Math.floor(rect.width));
      const h = Math.max(240, Math.floor(rect.height));
      setViewport((p) => (p.width === w && p.height === h ? p : { width: w, height: h }));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const computeAutoCamera = useCallback(() => {
    const availW = Math.max(120, viewport.width - 152);
    const availH = Math.max(120, viewport.height - 128);
    const fitZoom = Math.min(1.22, Math.max(0.42, Math.min(availW / layout.bounds.width, availH / layout.bounds.height)));
    const cx = (layout.bounds.minX + layout.bounds.maxX) / 2;
    const cy = (layout.bounds.minY + layout.bounds.maxY) / 2;
    return { zoom: fitZoom, panX: -cx * fitZoom, panY: -cy * fitZoom };
  }, [layout.bounds, viewport.height, viewport.width]);

  useEffect(() => {
    if (!userMovedCamera) setCamera(computeAutoCamera());
  }, [computeAutoCamera, userMovedCamera]);

  useEffect(() => {
    if (snapshot.chain.length > prevChainLenRef.current) {
      const start = performance.now();
      setAnimProgress(0);
      let rafId = 0;
      const tick = (now: number) => {
        const t = Math.min(1, (now - start) / 280);
        setAnimProgress(1 - Math.pow(1 - t, 3));
        if (t < 1) rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);
      prevChainLenRef.current = snapshot.chain.length;
      return () => cancelAnimationFrame(rafId);
    }
    prevChainLenRef.current = snapshot.chain.length;
    return undefined;
  }, [snapshot.chain.length]);

  const activeSides = useMemo<DominoSide[]>(
    () => (isMyTurn && selectedTileId ? (legalByTile.get(selectedTileId) ?? []) : []),
    [isMyTurn, legalByTile, selectedTileId],
  );

  const screenToWorld = useCallback(
    (clientX: number, clientY: number) => {
      const rect = canvasRef.current?.getBoundingClientRect();
      if (!rect) return { wx: 0, wy: 0 };
      return {
        wx: (clientX - rect.left - viewport.width / 2 - camera.panX) / camera.zoom,
        wy: (clientY - rect.top - viewport.height / 2 - camera.panY) / camera.zoom,
      };
    },
    [camera.panX, camera.panY, camera.zoom, viewport.height, viewport.width],
  );

  const hitTestAnchor = useCallback(
    (wx: number, wy: number): DominoSide | null => {
      if (activeSides.length === 0) return null;
      const anchors: DominoDropAnchor[] = [];
      if (snapshot.chain.length === 0) anchors.push(layout.rightAnchor);
      else {
        if (activeSides.includes('left')) anchors.push(layout.leftAnchor);
        if (activeSides.includes('right')) anchors.push(layout.rightAnchor);
      }
      for (const a of anchors) {
        if (Math.abs(wx - a.cx) <= a.width / 2 + 12 && Math.abs(wy - a.cy) <= a.height / 2 + 12) {
          return a.side;
        }
      }
      return null;
    },
    [activeSides, layout.leftAnchor, layout.rightAnchor, snapshot.chain.length],
  );

  const submitPlay = useCallback(
    (tileId: string, side: DominoSide) => {
      if (!isMyTurn) return;
      onPlaySound?.('place');
      setSelectedTileId(null);
      setHoveredAnchor(null);
      onAction('play', { tileId, side });
    },
    [isMyTurn, onAction, onPlaySound],
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    canvas.width = Math.floor(viewport.width * dpr);
    canvas.height = Math.floor(viewport.height * dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.fillStyle = skin.frameOuter;
    ctx.fillRect(0, 0, viewport.width, viewport.height);

    const pad = 10;
    const innerW = viewport.width - pad * 2;
    const innerH = viewport.height - pad * 2;
    drawRoundedRect(ctx, pad, pad, innerW, innerH, 16);
    const bg = ctx.createRadialGradient(
      viewport.width * 0.5, viewport.height * 0.44, 20,
      viewport.width * 0.5, viewport.height * 0.5, Math.max(viewport.width, viewport.height) * 0.72,
    );
    bg.addColorStop(0, skin.baizeCenter);
    bg.addColorStop(1, skin.baizeEdge);
    ctx.fillStyle = bg;
    ctx.fill();

    ctx.save();
    ctx.clip();
    ctx.strokeStyle = skin.weaveStroke;
    ctx.lineWidth = 1;
    for (let x = -innerH; x < viewport.width + innerH; x += 28) {
      ctx.beginPath();
      ctx.moveTo(x, pad);
      ctx.lineTo(x + innerH, pad + innerH);
      ctx.stroke();
    }
    ctx.restore();

    drawRoundedRect(ctx, pad, pad, innerW, innerH, 16);
    ctx.strokeStyle = skin.brassMid;
    ctx.lineWidth = 2.2;
    ctx.stroke();
    drawRoundedRect(ctx, pad + 7, pad + 7, innerW - 14, innerH - 14, 12);
    ctx.strokeStyle = 'rgba(212, 180, 124, 0.34)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.save();
    ctx.translate(viewport.width / 2 + camera.panX, viewport.height / 2 + camera.panY);
    ctx.scale(camera.zoom, camera.zoom);

    if (layout.slots.length === 0) {
      if (activeSides.length > 0) {
        drawDropAnchor(ctx, layout.rightAnchor, skin, hoveredAnchor !== null, true);
      } else {
        ctx.fillStyle = skin.emptyText;
        ctx.font = '600 14px Inter, system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(
          isMyTurn ? 'Chọn một quân bài ở khay bên dưới để mở bàn' : 'Đang chờ quân Domino mở màn...',
          0, 0,
        );
      }
    } else {
      const lastId = snapshot.lastAction?.tileId;
      for (const slot of layout.slots) {
        const isRecent = slot.tile.id === lastId && snapshot.lastAction?.type === 'play';
        drawSculptedTile(ctx, slot, skin, isRecent, animProgress);
      }
      if (activeSides.includes('left')) drawDropAnchor(ctx, layout.leftAnchor, skin, hoveredAnchor === 'left', false);
      if (activeSides.includes('right')) drawDropAnchor(ctx, layout.rightAnchor, skin, hoveredAnchor === 'right', false);
    }
    ctx.restore();
    ctx.restore();
  }, [activeSides, animProgress, camera.panX, camera.panY, camera.zoom, hoveredAnchor, isMyTurn, layout, skin, snapshot.lastAction, viewport.height, viewport.width]);

  const handleTileClick = (tile: DominoTile) => {
    if (!isMyTurn) return;
    const sides = legalByTile.get(tile.id);
    if (!sides || sides.length === 0) {
      onPlaySound?.('invalid');
      return;
    }
    if (snapshot.chain.length === 0 || sides.length === 1) {
      submitPlay(tile.id, sides[0]);
      return;
    }
    if (selectedTileId === tile.id) {
      setSelectedTileId(null);
      return;
    }
    onPlaySound?.('select');
    setSelectedTileId(tile.id);
  };

  const isLight = polarity === 'light';
  const traySurface = isLight ? 'border-[#d8cbb4] bg-[#f7f2e8] text-[#1f1a14]' : 'border-[#332c22] bg-[#13151b] text-[#f3ece0]';
  const pillSurface = isLight ? 'border-[#cbbba0] bg-[#fffaf0] text-[#2a2117]' : 'border-[#3b3326] bg-[#1b1e26] text-[#e7d6b5]';
  const opponents = snapshot.hands.filter((h) => h.seatIndex !== mySeatIndex);

  return (
    <div className="flex w-full select-none flex-col gap-2.5">
      <div className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${traySurface}`}>
        <div className="flex flex-wrap items-center gap-2">
          {opponents.map((opp) => {
            const active = snapshot.phase === 'playing' && snapshot.turnSeat === opp.seatIndex;
            return (
              <div
                key={opp.seatIndex}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-semibold ${
                  active ? 'border-[#c8a45e] bg-[#c8a45e]/20' : isLight ? 'border-[#dfd3be] bg-[#efe7d7]' : 'border-[#2b2f3a] bg-[#1c202a]'
                }`}
              >
                <span className={`h-2 w-2 rounded-full ${active ? 'bg-[#d4b47c]' : 'bg-emerald-500/60'}`} />
                <span>Ghế {opp.seatIndex + 1}</span>
                <span className="opacity-75">· {opp.count} quân</span>
                <span className="font-bold text-[#c8a45e]">{snapshot.scores[opp.seatIndex] ?? 0}đ</span>
              </div>
            );
          })}
        </div>
        <div className="flex flex-wrap items-center gap-2 font-semibold">
          <span className={`rounded-lg border px-2.5 py-1 ${pillSurface}`}>Ván {snapshot.roundNumber} · Mục tiêu {snapshot.targetScore}đ</span>
          <span className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 ${pillSurface}`}>
            <Layers className="h-3.5 w-3.5 text-[#c8a45e]" />
            Kho: {snapshot.boneyardCount}
          </span>
          {snapshot.chain.length > 0 ? (
            <span className={`rounded-lg border px-2.5 py-1 ${pillSurface}`}>Đầu: {snapshot.leftEnd} | {snapshot.rightEnd}</span>
          ) : null}
        </div>
      </div>

      <div ref={containerRef} className="relative h-[300px] w-full overflow-hidden rounded-2xl border border-[#8c6a32]/50 shadow-lg sm:h-[360px] lg:h-[400px]">
        <canvas
          ref={canvasRef}
          onPointerDown={(e) => {
            dragRef.current = { active: true, moved: false, startX: e.clientX, startY: e.clientY, originPanX: camera.panX, originPanY: camera.panY };
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (dragRef.current.active) {
              const dx = e.clientX - dragRef.current.startX;
              const dy = e.clientY - dragRef.current.startY;
              if (Math.hypot(dx, dy) > 5) {
                dragRef.current.moved = true;
                setUserMovedCamera(true);
                setCamera((p) => ({ ...p, panX: dragRef.current.originPanX + dx, panY: dragRef.current.originPanY + dy }));
              }
              return;
            }
            const { wx, wy } = screenToWorld(e.clientX, e.clientY);
            setHoveredAnchor(hitTestAnchor(wx, wy));
          }}
          onPointerUp={(e) => {
            const wasMoved = dragRef.current.moved;
            dragRef.current.active = false;
            if (!wasMoved && selectedTileId) {
              const { wx, wy } = screenToWorld(e.clientX, e.clientY);
              const hit = hitTestAnchor(wx, wy);
              if (hit) submitPlay(selectedTileId, hit);
            }
          }}
          onPointerCancel={() => { dragRef.current.active = false; }}
          onWheel={(e) => {
            e.preventDefault();
            setUserMovedCamera(true);
            setCamera((p) => ({ ...p, zoom: Math.min(2.1, Math.max(0.4, p.zoom * (e.deltaY < 0 ? 1.12 : 0.89))) }));
          }}
          className={`block h-full w-full touch-none ${hoveredAnchor ? 'cursor-pointer' : 'cursor-grab active:cursor-grabbing'}`}
          aria-label="Bàn Cờ Domino Monte Carlo"
        />

        <div className="absolute right-3 top-3 flex items-center gap-1.5">
          <button type="button" onClick={() => { setUserMovedCamera(true); setCamera((p) => ({ ...p, zoom: Math.max(0.4, p.zoom * 0.85) })); }} className={`flex h-8 w-8 items-center justify-center rounded-lg border shadow ${pillSurface}`} aria-label="Thu nhỏ bàn Domino"><Minus className="h-3.5 w-3.5" /></button>
          <button type="button" onClick={() => { setUserMovedCamera(true); setCamera((p) => ({ ...p, zoom: Math.min(2.1, p.zoom * 1.18) })); }} className={`flex h-8 w-8 items-center justify-center rounded-lg border shadow ${pillSurface}`} aria-label="Phóng to bàn Domino"><Plus className="h-3.5 w-3.5" /></button>
          <button type="button" onClick={() => { setUserMovedCamera(false); setCamera(computeAutoCamera()); }} className={`flex h-8 items-center gap-1 rounded-lg border px-2 text-[11px] font-bold shadow ${pillSurface}`}><Maximize2 className="h-3 w-3" />Căn giữa</button>
        </div>

        {snapshot.lastAction ? (
          <div className={`pointer-events-none absolute bottom-3 left-3 max-w-[80%] truncate rounded-lg border px-2.5 py-1 text-[11px] font-semibold shadow ${pillSurface}`}>
            {snapshot.lastAction.message}
          </div>
        ) : null}
      </div>

      {snapshot.phase === 'round_end' && snapshot.roundResult ? (
        <div className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#c8a45e] p-3.5 ${traySurface}`}>
          <div className="space-y-0.5 text-xs">
            <p className="inline-flex items-center gap-1.5 text-sm font-black text-[#c8a45e]">
              <Sparkles className="h-4 w-4" />
              {snapshot.roundResult.winnerSeat >= 0
                ? `Ghế ${snapshot.roundResult.winnerSeat + 1} thắng ván ${snapshot.roundNumber} (+${snapshot.roundResult.pointsAwarded} điểm)`
                : `Ván ${snapshot.roundNumber} hòa thế chặn (0 điểm)`}
            </p>
            <p className="opacity-80">Điểm nút còn lại: {snapshot.roundResult.seatPips.map((p, idx) => `Ghế ${idx + 1}: ${p}`).join(' · ')}</p>
          </div>
          <button
            type="button"
            disabled={disabled}
            onClick={() => { onPlaySound?.('select'); onAction('next_round', {}); }}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#c8a45e] px-4 text-xs font-black text-[#17130d] shadow hover:bg-[#d8b878] disabled:opacity-50"
          >
            <Play className="h-3.5 w-3.5" />
            Ván Tiếp Theo
          </button>
        </div>
      ) : null}

      <div className={`flex flex-col gap-2.5 rounded-2xl border p-3 shadow-sm ${traySurface}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold">
            <span>Bài của bạn ({myHand.length} quân)</span>
            {isMyTurn ? (
              <span className="rounded-full bg-[#c8a45e]/20 px-2.5 py-0.5 text-[11px] font-extrabold text-[#c8a45e]">Lượt của bạn</span>
            ) : (
              <span className="opacity-65">Chờ đối thủ</span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {selectedTileId && activeSides.length > 0 ? (
              snapshot.chain.length === 0 ? (
                <button type="button" onClick={() => submitPlay(selectedTileId, 'right')} className="min-h-[38px] rounded-xl bg-[#c8a45e] px-3.5 text-xs font-black text-[#17130d] shadow hover:bg-[#d9bc82]">Đặt Quân Mở Bàn</button>
              ) : (
                <>
                  {activeSides.includes('left') ? (
                    <button type="button" onClick={() => submitPlay(selectedTileId, 'left')} className="min-h-[38px] rounded-xl bg-[#c8a45e] px-3.5 text-xs font-black text-[#17130d] shadow hover:bg-[#d9bc82]">Đánh Đầu Trái ({snapshot.leftEnd})</button>
                  ) : null}
                  {activeSides.includes('right') ? (
                    <button type="button" onClick={() => submitPlay(selectedTileId, 'right')} className="min-h-[38px] rounded-xl bg-emerald-700 px-3.5 text-xs font-black text-white shadow hover:bg-emerald-600">Đánh Đầu Phải ({snapshot.rightEnd})</button>
                  ) : null}
                </>
              )
            ) : null}
            {snapshot.canDraw && isMyTurn ? (
              <button type="button" onClick={() => { onPlaySound?.('draw'); onAction('draw', {}); }} className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#c8a45e] px-3.5 text-xs font-black text-[#17130d] shadow hover:bg-[#d9bc82]">
                <Layers className="h-3.5 w-3.5" />
                Rút Bài ({snapshot.boneyardCount})
              </button>
            ) : null}
            {snapshot.canPass && isMyTurn ? (
              <button type="button" onClick={() => { onPlaySound?.('pass'); onAction('pass', {}); }} className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-[#c8a45e] px-3.5 text-xs font-black text-[#c8a45e] hover:bg-[#c8a45e]/15">
                <SkipForward className="h-3.5 w-3.5" />
                Bỏ Lượt
              </button>
            ) : null}
          </div>
        </div>

        <div className="flex items-end justify-center gap-1.5 overflow-x-auto pb-1 pt-2 sm:gap-2">
          {myHand.length === 0 ? (
            <p className="py-3 text-xs opacity-70">Không còn quân bài nào.</p>
          ) : (
            myHand.map((tile, idx) => {
              const playable = isMyTurn && legalByTile.has(tile.id);
              const selected = selectedTileId === tile.id;
              const tiltDeg = Math.max(-7, Math.min(7, (idx - (myHand.length - 1) / 2) * 1.6));
              return (
                <button
                  key={tile.id}
                  type="button"
                  disabled={!isMyTurn}
                  onClick={() => handleTileClick(tile)}
                  style={{ transform: selected ? 'translateY(-10px) scale(1.06)' : `rotate(${tiltDeg}deg)` }}
                  className={`relative shrink-0 rounded-xl p-1 transition duration-150 ${
                    selected ? 'shadow-lg ring-2 ring-[#d4b47c]' : playable ? 'ring-1 ring-[#c8a45e]/75 hover:-translate-y-1.5' : isMyTurn ? 'opacity-45' : 'opacity-85'
                  }`}
                  aria-label={`Quân Domino ${tile.a}-${tile.b}${playable ? ', có thể đánh' : ''}`}
                >
                  <MiniHandTileSvg tile={tile} darkTile={darkTileStyle} />
                  {playable ? <span className="absolute -top-1 right-1 h-2 w-2 rounded-full bg-[#d4b47c]" /> : null}
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
