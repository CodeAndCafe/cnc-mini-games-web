'use client';

import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
} from 'react';

export interface BauCuaVfxHandle {
  spawnChipArc: (fromX: number, fromY: number, toX: number, toY: number, label?: string) => void;
  spawnCoinFountain: (originX: number, originY: number, count?: number) => void;
  spawnFireworks: (bursts?: number) => void;
  spawnFloatingText: (x: number, y: number, text: string, color?: string) => void;
}

interface Petal {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  size: number;
  color: string;
  alpha: number;
}

interface ChipArc {
  sx: number;
  sy: number;
  cx: number;
  cy: number;
  ex: number;
  ey: number;
  t: number;
  dur: number;
  label?: string;
}

interface CoinParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  spin: number;
  life: number;
  maxLife: number;
}

interface FireworkSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  life: number;
  maxLife: number;
}

interface FloatingPopup {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

const PETAL_COLORS = ['#facc15', '#fde047', '#fb7185', '#fda4af'];
const FIREWORK_COLORS = ['#facc15', '#f97316', '#ef4444', '#fde047', '#34d399', '#fffbeb'];

export const BauCuaVfxCanvas = forwardRef<BauCuaVfxHandle>(
  function BauCuaVfxCanvas(_props, ref) {
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const chipArcsRef = useRef<ChipArc[]>([]);
    const coinsRef = useRef<CoinParticle[]>([]);
    const sparksRef = useRef<FireworkSpark[]>([]);
    const popupsRef = useRef<FloatingPopup[]>([]);
    const petalsRef = useRef<Petal[]>([]);

    useImperativeHandle(ref, () => ({
      spawnChipArc(fromX, fromY, toX, toY, label) {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const rect = canvas.getBoundingClientRect();
        const sx = fromX - rect.left;
        const sy = fromY - rect.top;
        const ex = toX - rect.left;
        const ey = toY - rect.top;
        chipArcsRef.current.push({
          sx,
          sy,
          cx: (sx + ex) * 0.5,
          cy: Math.min(sy, ey) - 70,
          ex,
          ey,
          t: 0,
          dur: 0.36,
          label,
        });
      },
      spawnCoinFountain(originX, originY, count = 22) {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const rect = canvas.getBoundingClientRect();
        const ox = originX - rect.left;
        const oy = originY - rect.top;
        for (let i = 0; i < count; i += 1) {
          const angle = -Math.PI * 0.5 + (Math.random() - 0.5) * 1.35;
          const speed = 220 + Math.random() * 290;
          coinsRef.current.push({
            x: ox + (Math.random() - 0.5) * 32,
            y: oy + (Math.random() - 0.5) * 16,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 60,
            size: 6 + Math.random() * 5,
            spin: Math.random() * Math.PI * 2,
            life: 0,
            maxLife: 0.95 + Math.random() * 0.55,
          });
        }
      },
      spawnFireworks(bursts = 4) {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const w = canvas.clientWidth || 800;
        const h = canvas.clientHeight || 540;
        for (let b = 0; b < bursts; b += 1) {
          const bx = w * (0.2 + Math.random() * 0.6);
          const by = h * (0.14 + Math.random() * 0.34);
          const n = 26;
          for (let i = 0; i < n; i += 1) {
            const ang = (i / n) * Math.PI * 2 + Math.random() * 0.15;
            const spd = 95 + Math.random() * 230;
            sparksRef.current.push({
              x: bx,
              y: by,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd,
              color: FIREWORK_COLORS[(b + i) % FIREWORK_COLORS.length],
              size: 2.5 + Math.random() * 2.5,
              life: 0,
              maxLife: 0.8 + Math.random() * 0.55,
            });
          }
        }
      },
      spawnFloatingText(x, y, text, color = '#fde047') {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const rect = canvas.getBoundingClientRect();
        popupsRef.current.push({
          x: x - rect.left,
          y: y - rect.top,
          text,
          color,
          life: 0,
          maxLife: 1.35,
        });
      },
    }));

    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas || typeof window === 'undefined') return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')
        .matches;

      let width = canvas.clientWidth || 800;
      let height = canvas.clientHeight || 600;
      const syncSize = () => {
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        width = canvas.clientWidth || 800;
        height = canvas.clientHeight || 600;
        canvas.width = Math.max(1, Math.floor(width * dpr));
        canvas.height = Math.max(1, Math.floor(height * dpr));
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      };
      syncSize();

      const ro =
        typeof ResizeObserver !== 'undefined'
          ? new ResizeObserver(() => syncSize())
          : null;
      ro?.observe(canvas);

      // Initialize subtle ambient Tet hoa mai / hoa dao petals
      if (!reduced && petalsRef.current.length === 0) {
        for (let i = 0; i < 16; i += 1) {
          petalsRef.current.push({
            x: Math.random() * width,
            y: Math.random() * height,
            vx: -10 + Math.random() * 24,
            vy: 16 + Math.random() * 22,
            rot: Math.random() * Math.PI * 2,
            vrot: (Math.random() - 0.5) * 2.2,
            size: 4 + Math.random() * 4,
            color: PETAL_COLORS[i % PETAL_COLORS.length],
            alpha: 0.28 + Math.random() * 0.3,
          });
        }
      }

      let rafId = 0;
      let lastTs = performance.now();

      const frame = (ts: number) => {
        // Falling petals alone only need about 30 fps.
        const idle =
          chipArcsRef.current.length === 0 &&
          coinsRef.current.length === 0 &&
          sparksRef.current.length === 0 &&
          popupsRef.current.length === 0;
        if (idle && ts - lastTs < 30) {
          rafId = window.requestAnimationFrame(frame);
          return;
        }
        const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
        lastTs = ts;
        ctx.clearRect(0, 0, width, height);

        // 1. Ambient petals
        if (!reduced) {
          for (const p of petalsRef.current) {
            p.x += p.vx * dt + Math.sin(ts * 0.0012 + p.rot) * 6 * dt;
            p.y += p.vy * dt;
            p.rot += p.vrot * dt;
            if (p.y > height + 12) {
              p.y = -12;
              p.x = Math.random() * width;
            }
            if (p.x < -12) p.x = width + 12;
            if (p.x > width + 12) p.x = -12;

            ctx.save();
            ctx.translate(p.x, p.y);
            ctx.rotate(p.rot);
            ctx.globalAlpha = p.alpha;
            ctx.fillStyle = p.color;
            ctx.beginPath();
            ctx.ellipse(0, 0, p.size, p.size * 0.55, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }

        // 2. Flying gold chip toss arcs
        const nextArcs: ChipArc[] = [];
        for (const arc of chipArcsRef.current) {
          arc.t += dt;
          const u = Math.min(1, arc.t / arc.dur);
          const inv = 1 - u;
          const x = inv * inv * arc.sx + 2 * inv * u * arc.cx + u * u * arc.ex;
          const y = inv * inv * arc.sy + 2 * inv * u * arc.cy + u * u * arc.ey;
          const scale = 1.15 - u * 0.25;

          ctx.save();
          ctx.translate(x, y);
          ctx.scale(scale, scale);
          ctx.fillStyle = '#d97706';
          ctx.strokeStyle = '#fef08a';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(0, 0, 14, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          if (arc.label) {
            ctx.fillStyle = '#451a03';
            ctx.font = '800 9px system-ui, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(arc.label, 0, 0.5);
          }
          ctx.restore();

          if (u < 1) nextArcs.push(arc);
        }
        chipArcsRef.current = nextArcs;

        // 3. Coin fountain bursts
        const nextCoins: CoinParticle[] = [];
        for (const c of coinsRef.current) {
          c.life += dt;
          if (c.life >= c.maxLife) continue;
          c.vy += 580 * dt;
          c.x += c.vx * dt;
          c.y += c.vy * dt;
          c.spin += 11 * dt;
          const alpha = 1 - c.life / c.maxLife;
          const rx = Math.max(2, Math.abs(Math.cos(c.spin)) * c.size);

          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.fillStyle = '#facc15';
          ctx.strokeStyle = '#b45309';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.ellipse(c.x, c.y, rx, c.size, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
          nextCoins.push(c);
        }
        coinsRef.current = nextCoins;

        // 4. Fireworks / Tam Bao sparks
        const nextSparks: FireworkSpark[] = [];
        for (const s of sparksRef.current) {
          s.life += dt;
          if (s.life >= s.maxLife) continue;
          const drag = Math.pow(0.96, dt * 60);
          s.vx *= drag;
          s.vy = s.vy * drag + 210 * dt;
          s.x += s.vx * dt;
          s.y += s.vy * dt;
          const alpha = 1 - s.life / s.maxLife;

          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.fillStyle = s.color;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          nextSparks.push(s);
        }
        sparksRef.current = nextSparks;

        // 5. Floating +Xu popups
        const nextPopups: FloatingPopup[] = [];
        for (const pop of popupsRef.current) {
          pop.life += dt;
          if (pop.life >= pop.maxLife) continue;
          const prog = pop.life / pop.maxLife;
          const y = pop.y - prog * 54;
          const alpha = prog < 0.7 ? 1 : 1 - (prog - 0.7) / 0.3;

          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.font = '900 18px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.strokeStyle = 'rgba(0,0,0,0.75)';
          ctx.lineWidth = 4;
          ctx.strokeText(pop.text, pop.x, y);
          ctx.fillStyle = pop.color;
          ctx.fillText(pop.text, pop.x, y);
          ctx.restore();
          nextPopups.push(pop);
        }
        popupsRef.current = nextPopups;

        rafId = window.requestAnimationFrame(frame);
      };

      rafId = window.requestAnimationFrame(frame);
      return () => {
        window.cancelAnimationFrame(rafId);
        ro?.disconnect();
      };
    }, []);

    return (
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-30 h-full w-full"
      />
    );
  },
);
