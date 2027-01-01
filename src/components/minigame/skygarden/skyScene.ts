/**
 * Sky Garden scene renderer.
 *
 * This file is shared byte for byte by the web client and the Android web shell, so it only
 * imports its shared neighbours. Each client turns its own garden state into a SceneModel and passes
 * it in; layout, hit testing and drawing live here once.
 */

import {
  clamp,
  computeSceneLayout,
  DECORS,
  type Drifter,
  makeCanvas,
  makeClouds,
  makeCritters,
  makePetals,
  MUTATION_COLOR,
  PLOTS,
  type PlotSpot,
  PROP,
  ready,
  type SceneCell,
  type SceneFrame,
  type SceneHit,
  type SceneImage,
  type SceneImages,
  type SceneInsets,
  type SceneLayout,
  type SceneModel,
  type ScenePlot,
  type SceneTheme,
  SKY_FALLBACK,
} from './skyLayout';

const TIER_PAN_SEC = 0.45;
const THEME_FADE_SEC = 0.7;
const AIRSHIP_TRIP_SEC = 2.4;

/** The grass line sits this far down the shelf picture, and the picture this much wider than the pots. */
const SHELF_GRASS = 0.3;

export class SkyScene {
  public layout: SceneLayout;

  private readonly images: SceneImages;
  private dpr = 1;
  private insets: SceneInsets = { top: 60, bottom: 80 };
  private time = 0;

  /** Sprites scaled once to the size they are shown at: sharper and cheaper than scaling per frame. */
  private readonly spriteCache = new Map<string, HTMLCanvasElement>();
  private readonly glowCache = new Map<string, HTMLCanvasElement>();
  private readonly labelCache = new Map<string, HTMLCanvasElement>();
  private readonly skyCache = new Map<SceneTheme, { canvas: HTMLCanvasElement; painted: boolean }>();

  private theme: SceneTheme | null = null;
  private oldTheme: SceneTheme | null = null;
  private themeFade = 1;

  private shown: SceneModel | null = null;
  private oldTier: SceneModel | null = null;
  private tierPan = 1;
  private tierDir = 1;

  private airshipTrip = -1;
  private readonly petals: Drifter[];
  private readonly clouds: Drifter[];
  private readonly critters: Drifter[];
  private readonly pet = { x: 0.5, from: 0.5, to: 0.5, t: 1, dur: 1, pause: 0.6, facing: 1, row: 1, love: 0 };
  private readonly petSpot = { x: 0, y: 0, r: 0 };
  private readonly pop = new Float32Array(PLOTS).fill(1);
  private readonly lastStage = new Int8Array(PLOTS).fill(-1);
  private lift = 0;

  constructor(images: SceneImages) {
    this.images = images;
    this.layout = computeSceneLayout(390, 700, this.insets);
    this.petals = makePetals();
    this.clouds = makeClouds();
    this.critters = makeCritters();
  }

  public resize(w: number, h: number, dpr: number, insets: SceneInsets): void {
    const same =
      this.layout.w === w &&
      this.layout.h === h &&
      this.dpr === dpr &&
      this.insets.top === insets.top &&
      this.insets.bottom === insets.bottom;
    if (same) return;
    this.dpr = dpr;
    this.insets = insets;
    this.layout = computeSceneLayout(w, h, insets);
    this.clearCaches();
  }

  public clearCaches(): void {
    this.spriteCache.clear();
    this.glowCache.clear();
    this.labelCache.clear();
    this.skyCache.clear();
  }

  public launchAirship(): void {
    this.airshipTrip = 0;
  }

  public greetPet(): void {
    this.pet.love = 1.4;
  }

  /** Middle of the plant, where effects should start. */
  public plotPoint(slot: number): { x: number; y: number } {
    const p = this.layout.plots[slot] ?? this.layout.plots[0];
    return { x: p.x, y: p.y - p.cell * 0.62 + this.lift };
  }

  public decorPoint(slot: number): { x: number; y: number } {
    const p = this.layout.decors[slot] ?? this.layout.decors[1];
    return { x: p.x, y: p.y - p.cell * 0.5 + this.lift };
  }

  public airshipPoint(): { x: number; y: number } {
    return { x: this.layout.airship.x, y: this.layout.airship.y + this.lift };
  }

  public petPoint(): { x: number; y: number } {
    return { x: this.petSpot.x, y: this.petSpot.y };
  }

  public plotAt(x: number, y: number): number {
    let best = -1;
    let bestD = Number.POSITIVE_INFINITY;
    for (let i = 0; i < PLOTS; i += 1) {
      const p = this.layout.plots[i];
      const dx = Math.abs(x - p.x);
      const dy = y - this.lift - p.y;
      if (dx > Math.max(22, p.cell * 0.56) || dy < -p.cell * 1.25 || dy > p.cell * 0.3) continue;
      const d = dx + Math.abs(dy + p.cell * 0.4) * 0.5;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best;
  }

  public hit(x: number, y: number): SceneHit {
    const { decors, airship, visitor } = this.layout;
    const m = this.shown;
    const sy = y - this.lift;
    const pet = this.petSpot;
    if (m?.pet && pet.r > 0 && Math.hypot(x - pet.x, y - pet.y) < pet.r * 0.7) return { kind: 'pet' };
    // The decor buttons sit between two pots, so they win only when the finger is right on them.
    for (let s = 0; s < decors.length; s += 1) {
      const d = decors[s];
      const dyTop = d.y - d.cell * (m?.decors[s] ? 0.95 : 0.55);
      if (Math.hypot(x - d.x, sy - dyTop) < Math.max(16, d.cell * 0.36)) return { kind: 'decor', slot: s };
    }
    const slot = this.plotAt(x, y);
    if (slot >= 0) {
      const p = this.layout.plots[slot];
      return { kind: 'plot', slot, x: p.x, y: p.y - p.cell * 0.4 + this.lift };
    }
    if (m?.airship && Math.hypot(x - airship.x, sy - airship.y) < airship.size * 0.62) return { kind: 'airship' };
    if (m?.visitor && Math.hypot(x - visitor.x, sy - visitor.y) < visitor.size * 0.66) return { kind: 'visitor' };
    return { kind: 'sky' };
  }

  public draw(ctx: CanvasRenderingContext2D, f: SceneFrame): void {
    const { model, reducedMotion } = f;
    const dt = f.dt;
    if (!reducedMotion) this.time += dt;
    this.lift = f.lift;

    if (this.shown && this.shown.tier !== model.tier) {
      this.oldTier = this.shown;
      this.tierDir = model.tier > this.shown.tier ? 1 : -1;
      this.tierPan = reducedMotion ? 1 : 0;
      this.lastStage.fill(-1);
    }
    this.shown = model;
    if (this.tierPan < 1) this.tierPan = Math.min(1, this.tierPan + dt / TIER_PAN_SEC);
    if (this.tierPan >= 1) this.oldTier = null;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    this.drawSky(ctx, model, dt, reducedMotion);
    this.drawClouds(ctx, model, dt, reducedMotion);
    this.drawVisitors(ctx, model, dt, f.lift, reducedMotion);

    const ease = 1 - Math.pow(1 - this.tierPan, 3);
    const travel = this.layout.h * 0.9;
    if (this.oldTier) {
      ctx.save();
      ctx.translate(0, f.lift + this.tierDir * travel * ease);
      this.drawTier(ctx, this.oldTier, -1, 0);
      ctx.restore();
    }
    ctx.save();
    ctx.translate(0, f.lift - this.tierDir * travel * (1 - ease));
    this.drawTier(ctx, model, f.selectedSlot, dt);
    ctx.restore();

    this.drawCritters(ctx, model, dt, reducedMotion);
    this.drawWeather(ctx, model, dt, reducedMotion);
  }

  // Sky -----------------------------------------------------------------------------------

  private skyCanvas(theme: SceneTheme): HTMLCanvasElement {
    const cached = this.skyCache.get(theme);
    const img = this.images.backdrop(theme);
    if (cached && (cached.painted || !ready(img))) return cached.canvas;
    const { w, h } = this.layout;
    const margin = 16;
    const canvas = makeCanvas((w + margin * 2) * this.dpr, h * this.dpr);
    const g = canvas.getContext('2d');
    if (g) {
      const [c0, c1] = SKY_FALLBACK[theme];
      const grad = g.createLinearGradient(0, 0, 0, canvas.height);
      grad.addColorStop(0, c0);
      grad.addColorStop(1, c1);
      g.fillStyle = grad;
      g.fillRect(0, 0, canvas.width, canvas.height);
      if (ready(img)) {
        const s = Math.max(canvas.width / img.naturalWidth, canvas.height / img.naturalHeight);
        const dw = img.naturalWidth * s;
        const dh = img.naturalHeight * s;
        g.imageSmoothingQuality = 'high';
        g.drawImage(img, (canvas.width - dw) / 2, (canvas.height - dh) / 2, dw, dh);
        // A light veil pushes the painting back so that pots and plants stand out.
        const veil = g.createLinearGradient(0, 0, 0, canvas.height);
        const dark = theme === 'storm' || theme === 'aurora' || theme === 'starlight';
        const rgb = dark ? '10,18,44' : '236,248,255';
        veil.addColorStop(0, `rgba(${rgb},0)`);
        veil.addColorStop(0.45, `rgba(${rgb},${dark ? 0.22 : 0.26})`);
        veil.addColorStop(1, `rgba(${rgb},${dark ? 0.3 : 0.34})`);
        g.fillStyle = veil;
        g.fillRect(0, 0, canvas.width, canvas.height);
      }
    }
    this.skyCache.set(theme, { canvas, painted: ready(img) });
    return canvas;
  }

  private drawSky(ctx: CanvasRenderingContext2D, m: SceneModel, dt: number, still: boolean): void {
    if (this.theme !== m.theme) {
      this.oldTheme = this.theme;
      this.theme = m.theme;
      this.themeFade = this.oldTheme && !still ? 0 : 1;
    }
    if (this.themeFade < 1) this.themeFade = Math.min(1, this.themeFade + dt / THEME_FADE_SEC);
    const { w, h } = this.layout;
    const x = -16 + (still ? 0 : Math.sin(this.time * 0.14) * 14);
    if (this.oldTheme && this.themeFade < 1) {
      ctx.drawImage(this.skyCanvas(this.oldTheme), x, 0, w + 32, h);
      ctx.globalAlpha = this.themeFade;
    }
    ctx.drawImage(this.skyCanvas(m.theme), x, 0, w + 32, h);
    ctx.globalAlpha = 1;

    if (m.theme === 'starlight') {
      for (let i = 0; i < 22; i += 1) {
        ctx.globalAlpha = 0.3 + 0.7 * Math.abs(Math.sin(this.time * (1.1 + (i % 4) * 0.35) + i));
        ctx.fillStyle = i % 3 === 0 ? '#fde68a' : '#e0e7ff';
        const s = i % 5 === 0 ? 3 : 2;
        ctx.fillRect(((i * 197.3) % 100) * 0.01 * w, ((i * 83.7) % 52) * 0.01 * h, s, s);
      }
      ctx.globalAlpha = 1;
    }
    if (m.weatherId === 'rainy') {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.16)';
      ctx.fillRect(0, 0, w, h);
    } else if (m.weatherId === 'crystal_mist') {
      ctx.fillStyle = 'rgba(219, 240, 254, 0.18)';
      ctx.fillRect(0, 0, w, h);
    }
  }

  private drawClouds(ctx: CanvasRenderingContext2D, m: SceneModel, dt: number, still: boolean): void {
    const { w, h } = this.layout;
    const dark = m.theme === 'storm' || m.theme === 'aurora' || m.theme === 'starlight';
    ctx.globalAlpha = dark ? 0.24 : 0.6;
    for (const c of this.clouds) {
      if (!still) c.x += c.speed * dt;
      const size = clamp(w * c.size, 90, 260);
      if (c.x * w - size > w) c.x = -size / w;
      this.prop(ctx, c.kind, c.x * w, c.y * h, size);
    }
    ctx.globalAlpha = 1;
  }

  // Airship and travelling merchant ---------------------------------------------------------

  private drawVisitors(
    ctx: CanvasRenderingContext2D,
    m: SceneModel,
    dt: number,
    lift: number,
    still: boolean,
  ): void {
    const { airship, visitor, w, h } = this.layout;
    if (m.visitor) {
      const x = visitor.x + (still ? 0 : Math.sin(this.time * 0.65) * 5);
      const y = visitor.y + lift + (still ? 0 : Math.cos(this.time * 1.15) * 4);
      this.sprite(ctx, m.visitor.sprite, x, y - visitor.size * 0.08, visitor.size);
      this.label(ctx, m.visitor.label, x, y + visitor.size * 0.5, 'rgba(76, 29, 49, 0.92)', '#fef3c7');
    }
    if (!m.airship) return;
    let x = airship.x + (still ? 0 : Math.sin(this.time * 0.8) * 5);
    let y = airship.y + lift + (still ? 0 : Math.sin(this.time * 1.6) * 3.5);
    let away = false;
    if (this.airshipTrip >= 0) {
      this.airshipTrip += dt / AIRSHIP_TRIP_SEC;
      const t = this.airshipTrip;
      if (t >= 1 || still) this.airshipTrip = -1;
      else if (t < 0.55) {
        const e = Math.pow(t / 0.55, 2);
        x += e * w * 0.6;
        y -= e * h * 0.22;
        away = true;
      } else {
        const e = Math.pow(1 - (t - 0.55) / 0.45, 2);
        x += e * w * 0.6;
        y -= e * h * 0.1;
        away = true;
      }
    }
    if (m.airship.ready && !away) {
      this.glow(ctx, '#fde047', x, y, airship.size * (0.72 + Math.sin(this.time * 4) * 0.05), 0.75);
    }
    this.sprite(ctx, m.airship.sprite, x, y - airship.size * 0.08, airship.size);
    if (!away) {
      this.label(
        ctx,
        m.airship.label,
        x,
        y + airship.size * 0.46,
        m.airship.ready ? '#15803d' : 'rgba(15, 34, 58, 0.9)',
        m.airship.ready ? '#f0fdf4' : '#fde68a',
      );
    }
  }

  // Garden tier -----------------------------------------------------------------------------

  private drawTier(ctx: CanvasRenderingContext2D, m: SceneModel, selected: number, dt: number): void {
    const { shelves, plots, rows } = this.layout;
    const perRow = PLOTS / rows;
    for (let r = 0; r < rows; r += 1) {
      const bob = Math.sin(this.time * 1.1 + r * 1.8) * 2.4;
      ctx.save();
      ctx.translate(0, bob);
      this.drawShelf(ctx, shelves[r]);
      if (r === 0) this.drawDecors(ctx, m);
      if (m === this.shown && (rows === 1 || this.pet.row === r)) this.drawPet(ctx, m, r, dt, bob);
      for (let c = 0; c < perRow; c += 1) {
        const slot = r * perRow + c;
        const plot = m.plots[slot];
        if (plot) this.drawPlot(ctx, plots[slot], plot, slot, slot === selected, dt);
      }
      ctx.restore();
    }
  }

  private drawShelf(ctx: CanvasRenderingContext2D, s: { x: number; y: number; w: number }): void {
    const img = this.images.shelf();
    const width = s.w * 1.1;
    if (ready(img)) {
      const height = width * (img.naturalHeight / img.naturalWidth);
      const key = `shelf:${Math.round(width)}`;
      let scaled = this.spriteCache.get(key);
      if (!scaled) {
        scaled = makeCanvas(width * this.dpr, height * this.dpr);
        const g = scaled.getContext('2d');
        if (g) {
          g.imageSmoothingQuality = 'high';
          g.drawImage(img, 0, 0, scaled.width, scaled.height);
        }
        this.spriteCache.set(key, scaled);
      }
      ctx.drawImage(scaled, s.x - width / 2, s.y - height * SHELF_GRASS, width, height);
      return;
    }
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.ellipse(s.x, s.y + 16, s.w * 0.52, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7cc35a';
    ctx.beginPath();
    ctx.ellipse(s.x, s.y + 2, s.w * 0.5, 14, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawDecors(ctx: CanvasRenderingContext2D, m: SceneModel): void {
    for (let s = 0; s < DECORS; s += 1) {
      const d = this.layout.decors[s];
      const cell = m.decors[s];
      if (cell) {
        const sway = Math.sin(this.time * 1.6 + s) * 1.4;
        this.sprite(ctx, cell, d.x + sway, d.y - d.cell * 0.95, d.cell * 1.15);
        continue;
      }
      const y = d.y - d.cell * 0.55;
      ctx.globalAlpha = 0.72;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.beginPath();
      ctx.arc(d.x, y, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#3f7d3a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(d.x - 4, y);
      ctx.lineTo(d.x + 4, y);
      ctx.moveTo(d.x, y - 4);
      ctx.lineTo(d.x, y + 4);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  private drawPlot(
    ctx: CanvasRenderingContext2D,
    spot: PlotSpot,
    p: ScenePlot,
    slot: number,
    selected: boolean,
    dt: number,
  ): void {
    const { x, y, cell } = spot;
    const t = this.time;

    if (selected) {
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(x, y + cell * 0.02, cell * 0.43, cell * 0.13, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (!p.pot) {
      this.prop(ctx, PROP.patch, x, y - cell * 0.02, cell * 0.78);
      this.bubble(ctx, x, y - cell * 0.42 + Math.sin(t * 2.4 + slot) * 2, cell * 0.17, '#fff7e0', '#b45309');
      this.plus(ctx, x, y - cell * 0.42 + Math.sin(t * 2.4 + slot) * 2, cell * 0.08, '#b45309');
      return;
    }

    ctx.fillStyle = 'rgba(30, 58, 28, 0.28)';
    ctx.beginPath();
    ctx.ellipse(x, y + cell * 0.01, cell * 0.33, cell * 0.08, 0, 0, Math.PI * 2);
    ctx.fill();

    if (p.potLevel > 0) {
      const color = p.potLevel >= 10 ? '#f472b6' : p.potLevel >= 7 ? '#c084fc' : p.potLevel >= 4 ? '#38bdf8' : '#facc15';
      const strength = 0.4 + Math.min(10, p.potLevel) * 0.035;
      this.glow(ctx, color, x, y - cell * 0.26, cell * (0.58 + Math.sin(t * 3 + slot) * 0.03), strength);
    }

    const potSize = cell * 0.7;
    const potTop = y - potSize * 0.95;
    this.sprite(ctx, p.pot, x, y - potSize * 0.47, potSize);

    if (p.gemColor) {
      ctx.fillStyle = p.gemColor;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(x, y - potSize * 0.36, cell * 0.06, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    if (p.plant) this.drawPlant(ctx, p, p.plant, x, potTop + potSize * 0.17, y, cell, slot, dt);
    else {
      this.lastStage[slot] = -1;
      const by = potTop - cell * 0.2 + Math.sin(t * 2.4 + slot) * 2;
      this.bubble(ctx, x, by, cell * 0.16, '#f0fdf4', '#16a34a');
      this.plus(ctx, x, by, cell * 0.075, '#16a34a');
    }

    if (p.potLevel > 0) {
      const bg = p.potLevel >= 10 ? '#be185d' : p.potLevel >= 7 ? '#7e22ce' : p.potLevel >= 4 ? '#1d4ed8' : '#a16207';
      this.label(ctx, `+${p.potLevel}`, x - cell * 0.3, y - cell * 0.12, bg, '#ffffff');
    }
  }

  private drawPlant(
    ctx: CanvasRenderingContext2D,
    p: ScenePlot,
    plant: SceneCell,
    x: number,
    soilY: number,
    groundY: number,
    cell: number,
    slot: number,
    dt: number,
  ): void {
    const t = this.time;
    // A short springy pop whenever the plant reaches a new stage.
    if (this.lastStage[slot] !== p.stage) {
      this.pop[slot] = this.lastStage[slot] === -1 && dt === 0 ? 1 : 0;
      this.lastStage[slot] = p.stage;
    }
    if (this.pop[slot] < 1) this.pop[slot] = Math.min(1, this.pop[slot] + dt * 2.2);
    const k = this.pop[slot];
    const spring = k >= 1 ? 1 : 1 + Math.sin(k * Math.PI * 2.5) * 0.22 * (1 - k);

    if (p.ripe && p.mutation !== 'none') {
      const color = MUTATION_COLOR[p.mutation] ?? '#facc15';
      this.glow(ctx, color, x, soilY - cell * 0.36, cell * (0.66 + Math.sin(t * 3 + slot) * 0.04), 0.9);
    }
    if (p.boosted !== 'none' && !p.ripe) {
      ctx.strokeStyle = p.boosted === 'mut' ? '#d946ef' : '#eab308';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(x, soilY, cell * 0.31, cell * 0.08, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    const breathe = p.ripe ? 1 + Math.sin(t * 3.4 + slot) * 0.025 : 1;
    const size =
      cell *
      (p.stage === 0
        ? 0.66
        : p.stage === 1
          ? 0.74 + p.growth * 0.1
          : p.stage === 2
            ? 0.7 + p.growth * 0.14
            : 0.92) *
      breathe;
    ctx.save();
    ctx.translate(x, soilY);
    ctx.rotate(Math.sin(t * 1.7 + slot * 0.95) * (p.stage >= 2 ? 0.035 : 0.05));
    ctx.scale(2 - spring, spring);
    if (p.stage === 0) this.prop(ctx, PROP.seedling, 0, -size * 0.3, size);
    else if (p.stage === 1) this.prop(ctx, PROP.sprout, 0, -size * 0.32, size);
    else this.sprite(ctx, plant, 0, -size * 0.45, size);
    ctx.restore();

    const topY = soilY - size * (p.stage === 0 ? 0.4 : p.stage === 1 ? 0.6 : 0.92);
    if (p.pest !== 'none') {
      const px = x + cell * 0.24 + Math.sin(t * 3 + slot) * cell * 0.05;
      const py = soilY - cell * 0.36 + Math.abs(Math.sin(t * 5 + slot)) * -cell * 0.05;
      this.glow(ctx, '#ef4444', px, py, cell * 0.34, 0.6);
      const kind = p.pest === 'bug' ? PROP.bug : Math.sin(t * 4 + slot) > 0.55 ? PROP.crowFly : PROP.crow;
      this.prop(ctx, kind, px, py, cell * 0.46);
    }

    if (p.ripe) {
      const bounce = Math.abs(Math.sin(t * 3 + slot)) * 4;
      if (p.mutation !== 'none') {
        this.label(ctx, p.mutationLabel, x, topY + 2 - bounce, 'rgba(20, 24, 52, 0.88)', MUTATION_COLOR[p.mutation] ?? '#facc15');
      } else {
        const s = cell * (0.2 + Math.sin(t * 5 + slot) * 0.03);
        this.prop(ctx, PROP.sparkle, x + cell * 0.27, soilY - cell * 0.62, s);
        this.prop(ctx, PROP.sparkle, x - cell * 0.27, soilY - cell * 0.34, s * 0.8);
      }
      return;
    }

    const barW = cell * 0.58;
    const barY = groundY + cell * 0.07;
    ctx.fillStyle = 'rgba(15, 34, 58, 0.72)';
    ctx.beginPath();
    ctx.roundRect(x - barW / 2, barY, barW, 7, 3.5);
    ctx.fill();
    ctx.fillStyle = p.watered ? '#38bdf8' : '#4ade80';
    ctx.beginPath();
    ctx.roundRect(x - barW / 2 + 1, barY + 1, Math.max(5, (barW - 2) * p.growth), 5, 2.5);
    ctx.fill();

    if (!p.watered && p.pest === 'none') {
      const by = topY - cell * 0.12 + Math.sin(t * 2.6 + slot) * 2.5;
      this.bubble(ctx, x, by, cell * 0.16, '#eff6ff', '#0284c7');
      this.prop(ctx, PROP.drop, x, by, cell * 0.21);
    }
  }

  // Pet ---------------------------------------------------------------------------------------

  private drawPet(ctx: CanvasRenderingContext2D, m: SceneModel, row: number, dt: number, bob: number): void {
    const pet = this.pet;
    if (!m.pet) {
      this.petSpot.r = 0;
      return;
    }
    const { shelves, cell, rows, plots } = this.layout;
    if (pet.love > 0) pet.love = Math.max(0, pet.love - dt);
    if (pet.t < 1) {
      pet.t = Math.min(1, pet.t + dt / pet.dur);
      pet.x = pet.from + (pet.to - pet.from) * pet.t;
      if (pet.t >= 1) pet.pause = 0.9 + Math.random() * 1.6;
    } else if (dt > 0) {
      pet.pause -= dt;
      if (pet.pause <= 0) {
        // Trouble first: pets walk over to plots with pests, otherwise they stroll around.
        const pest = m.plots.findIndex((p) => p.pest !== 'none');
        const perRow = PLOTS / rows;
        if (pest >= 0) pet.row = Math.floor(pest / perRow);
        else if (rows > 1 && Math.random() < 0.3) pet.row = 1 - pet.row;
        const shelf = shelves[Math.min(pet.row, rows - 1)];
        pet.from = pet.x;
        pet.to =
          pest >= 0
            ? clamp((plots[pest].x - shelf.x) / shelf.w + 0.5 - 0.07, 0.06, 0.94)
            : 0.08 + Math.random() * 0.84;
        pet.facing = pet.to >= pet.from ? 1 : -1;
        pet.t = 0;
        pet.dur = 0.6 + Math.abs(pet.to - pet.from) * 4;
      }
    }
    const shelf = shelves[row];
    const size = cell * 0.62;
    const moving = pet.t < 1;
    const hop = m.pet.flies
      ? -cell * 0.6 + Math.sin(this.time * 3.4) * 5
      : moving
        ? -Math.abs(Math.sin(this.time * 9)) * cell * 0.09
        : 0;
    const x = shelf.x + (pet.x - 0.5) * shelf.w;
    const y = shelf.y - cell * 0.16 - size * 0.42 + hop;
    this.petSpot.x = x;
    this.petSpot.y = y + bob + this.lift;
    this.petSpot.r = size * 0.5;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(pet.facing, 1);
    this.sprite(ctx, m.pet.sprite, 0, 0, size);
    ctx.restore();
    if (pet.love > 0) {
      ctx.globalAlpha = Math.min(1, pet.love);
      ctx.fillStyle = '#f43f5e';
      ctx.font = `900 ${Math.round(cell * 0.24)}px system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText('\u2665', x, y - size * 0.5 - (1.4 - pet.love) * 16);
      ctx.globalAlpha = 1;
    }
  }

  // Air ---------------------------------------------------------------------------------------

  private drawCritters(ctx: CanvasRenderingContext2D, m: SceneModel, dt: number, still: boolean): void {
    const { w, h, cell } = this.layout;
    const night = m.theme === 'starlight' || m.theme === 'aurora' || m.theme === 'storm';
    if (m.weatherId === 'rainy' || m.weatherId === 'aurora_storm') return;
    for (const c of this.critters) {
      if (!still) {
        c.x += c.speed * dt;
        c.phase += dt * 6;
        if (c.x > 1.08) c.x = -0.08;
      }
      const x = c.x * w;
      const y = c.y * h + Math.sin(c.phase * 0.5) * 16;
      if (night) {
        this.glow(ctx, '#fde047', x, y, 9 + Math.sin(c.phase) * 3, 0.9);
        continue;
      }
      ctx.save();
      ctx.translate(x, y);
      if (c.kind !== PROP.bee) ctx.scale(0.45 + 0.55 * Math.abs(Math.sin(c.phase)), 1);
      this.prop(ctx, c.kind, 0, 0, clamp(cell * c.size, 16, 30));
      ctx.restore();
    }
  }

  private drawWeather(ctx: CanvasRenderingContext2D, m: SceneModel, dt: number, still: boolean): void {
    const { w, h } = this.layout;
    const id = m.weatherId;
    const step = still ? 0 : dt;
    if (id === 'rainy' || id === 'aurora_storm') {
      ctx.strokeStyle = id === 'rainy' ? 'rgba(186, 230, 253, 0.7)' : 'rgba(110, 231, 183, 0.75)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (const d of this.petals) {
        d.y = (d.y + step * d.speed) % 1;
        d.x = (d.x - step * 0.12 + 1) % 1;
        ctx.moveTo(d.x * w, d.y * h);
        ctx.lineTo(d.x * w - 4, d.y * h + 15);
      }
      ctx.stroke();
    } else if (id === 'meteor_shower') {
      ctx.strokeStyle = 'rgba(253, 230, 138, 0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < this.petals.length; i += 2) {
        const d = this.petals[i];
        d.y = (d.y + step * 0.5 * d.speed) % 1;
        d.x = (d.x + step * 0.42 * d.speed) % 1;
        ctx.moveTo(d.x * w, d.y * h);
        ctx.lineTo(d.x * w - 20, d.y * h - 15);
      }
      ctx.stroke();
    } else if (id === 'sakura_breeze') {
      for (const d of this.petals) {
        d.y = (d.y + step * 0.12 * d.speed) % 1;
        d.x = (d.x + step * 0.1) % 1;
        ctx.fillStyle = d.kind % 2 === 0 ? 'rgba(251, 182, 206, 0.9)' : 'rgba(255, 228, 236, 0.9)';
        ctx.beginPath();
        ctx.ellipse(d.x * w, d.y * h, d.size * 1.4, d.size * 0.75, this.time * 1.6 + d.phase, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.fillStyle = id === 'crystal_mist' ? 'rgba(240, 249, 255, 0.8)' : 'rgba(254, 249, 195, 0.6)';
      ctx.beginPath();
      for (let i = 0; i < this.petals.length; i += 2) {
        const d = this.petals[i];
        d.y = (d.y - step * 0.02 * d.speed + 1) % 1;
        const x = d.x * w + Math.sin(this.time * 0.7 + d.phase) * 10;
        const y = d.y * h;
        ctx.moveTo(x + d.size * 0.7, y);
        ctx.arc(x, y, d.size * 0.7, 0, Math.PI * 2);
      }
      ctx.fill();
    }
  }

  // Drawing helpers ----------------------------------------------------------------------------

  /** Draws one sheet cell centred on x, y. */
  public sprite(ctx: CanvasRenderingContext2D, cell: SceneCell, x: number, y: number, size: number): void {
    this.cell(ctx, this.images.sheet(cell.sheet), cell.sheet, cell.col, cell.row, cell.cols, cell.rows, x, y, size);
  }

  private prop(ctx: CanvasRenderingContext2D, index: number, x: number, y: number, size: number): void {
    this.cell(ctx, this.images.props(), 'props', index % 4, index >> 2, 4, 4, x, y, size);
  }

  private cell(
    ctx: CanvasRenderingContext2D,
    img: SceneImage,
    sheet: string,
    col: number,
    row: number,
    cols: number,
    rows: number,
    x: number,
    y: number,
    size: number,
  ): void {
    if (!ready(img)) return;
    // Cache in 16 px steps so that breathing and growing sprites reuse the same bitmap.
    const px = Math.max(16, Math.ceil((size * this.dpr) / 16) * 16);
    const key = `${sheet}:${col}:${row}:${px}`;
    let bmp = this.spriteCache.get(key);
    if (!bmp) {
      const sw = img.naturalWidth / cols;
      const sh = img.naturalHeight / rows;
      const s = px / Math.max(sw, sh);
      bmp = makeCanvas(px, px);
      const g = bmp.getContext('2d');
      if (g) {
        g.imageSmoothingQuality = 'high';
        // One source pixel is trimmed on each side so that neighbours never bleed in.
        g.drawImage(
          img,
          col * sw + 1,
          row * sh + 1,
          sw - 2,
          sh - 2,
          (px - sw * s) / 2,
          (px - sh * s) / 2,
          sw * s,
          sh * s,
        );
      }
      this.spriteCache.set(key, bmp);
    }
    ctx.drawImage(bmp, x - size / 2, y - size / 2, size, size);
  }

  private glow(ctx: CanvasRenderingContext2D, color: string, x: number, y: number, r: number, alpha: number): void {
    let bmp = this.glowCache.get(color);
    if (!bmp) {
      bmp = makeCanvas(96, 96);
      const g = bmp.getContext('2d');
      if (g) {
        const grad = g.createRadialGradient(48, 48, 4, 48, 48, 48);
        grad.addColorStop(0, color);
        grad.addColorStop(1, `${color}00`);
        g.fillStyle = grad;
        g.fillRect(0, 0, 96, 96);
      }
      this.glowCache.set(color, bmp);
    }
    const before = ctx.globalAlpha;
    ctx.globalAlpha = before * alpha;
    ctx.drawImage(bmp, x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = before;
  }

  /** Text is measured and painted once per label, then reused as a bitmap. */
  private label(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, bg: string, fg: string): void {
    const key = `${text}|${bg}`;
    let bmp = this.labelCache.get(key);
    const px = clamp(this.layout.cell * 0.13, 11, 14);
    if (!bmp) {
      if (this.labelCache.size > 60) this.labelCache.clear();
      const font = `800 ${px * this.dpr}px Nunito, system-ui, sans-serif`;
      ctx.save();
      ctx.font = font;
      const textW = ctx.measureText(text).width;
      ctx.restore();
      const width = textW + 14 * this.dpr;
      bmp = makeCanvas(width, (px + 8) * this.dpr);
      const g = bmp.getContext('2d');
      if (g) {
        g.fillStyle = bg;
        g.beginPath();
        g.roundRect(0, 0, bmp.width, bmp.height, bmp.height / 2);
        g.fill();
        g.fillStyle = fg;
        g.font = font;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(text, bmp.width / 2, bmp.height / 2 + this.dpr * 0.5);
      }
      this.labelCache.set(key, bmp);
    }
    const w = bmp.width / this.dpr;
    const hh = bmp.height / this.dpr;
    const left = clamp(x - w / 2, 4, Math.max(4, this.layout.w - w - 4));
    ctx.drawImage(bmp, left, y - hh / 2, w, hh);
  }

  private bubble(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string, rim: string): void {
    ctx.fillStyle = fill;
    ctx.strokeStyle = rim;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, r, Math.PI * 0.62, Math.PI * 2.38);
    ctx.lineTo(x, y + r * 1.45);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  private plus(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string): void {
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x - r, y);
    ctx.lineTo(x + r, y);
    ctx.moveTo(x, y - r);
    ctx.lineTo(x, y + r);
    ctx.stroke();
  }
}
