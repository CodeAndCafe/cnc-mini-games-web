import type {
  GunnyBallStyle,
  GunnyBossEvent,
  GunnyBossEventKind,
  GunnyHazardZone,
  GunnyProjectileReplay,
  GunnyShotHit,
  GunnyShotReplay,
  GunnyStatusTickEvent,
  ItemId,
  WeaponId,
} from '@/lib/minigame/gunny/types';

type AnyRec = Record<string, unknown>;

const VALID_BALL_STYLES = new Set<GunnyBallStyle>([
  'normal',
  'pow',
  'fly',
  'frost',
  'acid',
  'boss_cannon',
  'meteor',
  'cryo',
  'dragon_fire',
]);

function asRec(val: unknown): AnyRec | null {
  return val && typeof val === 'object' && !Array.isArray(val)
    ? (val as AnyRec)
    : null;
}

function asStr(val: unknown, fallback = ''): string {
  return typeof val === 'string' ? val : fallback;
}

function asNum(val: unknown, fallback = 0): number {
  const n = typeof val === 'number' ? val : Number(val);
  return Number.isFinite(n) ? n : fallback;
}

function asBool(val: unknown, fallback = false): boolean {
  return typeof val === 'boolean' ? val : fallback;
}

function normalizeHazardKind(raw: unknown): GunnyHazardZone['kind'] | undefined {
  const s = asStr(raw);
  if (s === 'laser' || s === 'laser_line') return 'laser';
  if (s === 'flame_sweep') return 'flame_sweep';
  if (s === 'frost_nova' || s === 'subzero_nova') return 'frost_nova';
  if (s === 'dragon_breath') return 'dragon_breath';
  if (s === 'meteor') return 'meteor';
  return undefined;
}

export function normalizeHazardZones(raw: unknown): GunnyHazardZone[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((item, idx) => {
    const r = asRec(item) ?? {};
    const kind = normalizeHazardKind(r.kind) ?? 'meteor';
    return {
      id: asStr(r.id, `hz_${idx}`),
      kind,
      x: asNum(r.x, 400),
      y: asNum(r.y, 480),
      radius: asNum(r.radius, 72),
      ...(typeof r.width === 'number' ? { width: r.width } : {}),
      turnsLeft: Math.max(0, Math.floor(asNum(r.turnsLeft, 1))),
      damage: asNum(r.damage, 420),
      ownerId: asStr(r.ownerId),
      label: asStr(r.label, 'Vùng Nguy Hiểm'),
    };
  });
}

export function normalizeShotHit(raw: unknown): GunnyShotHit {
  const hr = asRec(raw) ?? {};
  const shieldAbsorbedRaw = hr.shieldAbsorbed ?? hr.shield_absorbed;
  const staggerAddedRaw = hr.staggerAdded ?? hr.stagger_added;
  const rageInterruptedRaw = hr.rageInterrupted ?? hr.rage_interrupted;
  const sourceLabelRaw = hr.sourceLabelVi ?? hr.source_label_vi;
  const reasonRaw = hr.reason;

  return {
    targetId: asStr(hr.targetId ?? hr.target_id),
    damage: asNum(hr.damage, 0),
    isCrit: asBool(hr.isCrit ?? hr.is_crit, false),
    ...(typeof reasonRaw === 'string' && reasonRaw.length > 0
      ? { reason: reasonRaw }
      : {}),
    ...(typeof sourceLabelRaw === 'string' && sourceLabelRaw.length > 0
      ? { sourceLabelVi: sourceLabelRaw }
      : {}),
    ...(typeof shieldAbsorbedRaw === 'number' && shieldAbsorbedRaw > 0
      ? { shieldAbsorbed: Math.round(shieldAbsorbedRaw) }
      : {}),
    ...(typeof staggerAddedRaw === 'number' && staggerAddedRaw > 0
      ? { staggerAdded: Math.round(staggerAddedRaw) }
      : {}),
    ...(rageInterruptedRaw === true ? { rageInterrupted: true } : {}),
    thawed: hr.thawed === true ? true : undefined,
    froze: hr.froze === true ? true : undefined,
    burned: hr.burned === true ? true : undefined,
    sealed: hr.sealed === true ? true : undefined,
    killed: hr.killed === true ? true : undefined,
    abyssKo: hr.abyssKo === true || hr.abyss_ko === true ? true : undefined,
    weakPointHit:
      hr.weakPointHit === true || hr.weak_point_hit === true ? true : undefined,
    shieldBroken:
      hr.shieldBroken === true || hr.shield_broken === true ? true : undefined,
    newHp: asNum(hr.newHp ?? hr.new_hp, 0),
    newX: asNum(hr.newX ?? hr.new_x, 0),
    newY: asNum(hr.newY ?? hr.new_y, 0),
  };
}

export function normalizeStatusTick(raw: unknown): GunnyStatusTickEvent | null {
  const r = asRec(raw);
  if (!r) return null;
  const kindRaw = asStr(r.kind);
  const kind: GunnyStatusTickEvent['kind'] =
    kindRaw === 'frozen_skip' ? 'frozen_skip' : 'burn';
  const actorId = asStr(r.actorId ?? r.actor_id);
  if (!actorId) return null;
  const damage = Math.max(0, Math.round(asNum(r.damage, 0)));
  const actorName = asStr(
    r.actorName ?? r.displayName ?? r.actor_name,
    'Xạ Thủ',
  );
  const labelVi = asStr(
    r.labelVi ?? r.label_vi,
    kind === 'frozen_skip'
      ? 'Đóng Băng - Mất Lượt!'
      : `-${damage} HP - Thiêu Đốt`,
  );
  return {
    actorId,
    actorName,
    kind,
    damage,
    newHp: Math.max(0, Math.round(asNum(r.newHp ?? r.new_hp, 0))),
    labelVi,
  };
}

export function normalizeStatusTicks(raw: unknown): GunnyStatusTickEvent[] {
  if (!Array.isArray(raw)) return [];
  const out: GunnyStatusTickEvent[] = [];
  for (const item of raw) {
    const tick = normalizeStatusTick(item);
    if (tick) out.push(tick);
  }
  return out;
}

export function normalizeBossEvent(raw: unknown): GunnyBossEvent {
  const er = asRec(raw) ?? {};
  const intRaw = asStr(er.intensity);
  const rawKind = asStr(er.kind, 'quake');
  const mappedKind = (
    rawKind === 'timed_raid_expired' ? 'rage_wipe' : rawKind
  ) as GunnyBossEventKind;

  // Go backend serializes per-target hits as `targetHits`; local engine uses `hits`.
  const rawHits = Array.isArray(er.targetHits)
    ? er.targetHits
    : Array.isArray(er.hits)
      ? er.hits
      : Array.isArray(er.target_hits)
        ? er.target_hits
        : null;
  const hits =
    rawHits && rawHits.length > 0
      ? rawHits.map((h) => normalizeShotHit(h))
      : undefined;

  const hazardKind = normalizeHazardKind(er.hazardKind ?? er.hazard_kind);
  const sourceLabelRaw = er.sourceLabelVi ?? er.source_label_vi;
  const mechanicSummaryRaw = er.mechanicSummaryVi ?? er.mechanic_summary_vi;

  return {
    kind: mappedKind,
    label: asStr(er.label, ''),
    ...(hazardKind ? { hazardKind } : {}),
    ...(typeof er.reason === 'string' && er.reason.length > 0
      ? { reason: er.reason }
      : {}),
    ...(typeof sourceLabelRaw === 'string' && sourceLabelRaw.length > 0
      ? { sourceLabelVi: sourceLabelRaw }
      : {}),
    ...(typeof mechanicSummaryRaw === 'string' && mechanicSummaryRaw.length > 0
      ? { mechanicSummaryVi: mechanicSummaryRaw }
      : {}),
    ...(hits ? { hits } : {}),
    x: typeof er.x === 'number' ? er.x : undefined,
    y: typeof er.y === 'number' ? er.y : undefined,
    damage: typeof er.damage === 'number' ? er.damage : undefined,
    targetIds: Array.isArray(er.targetIds)
      ? er.targetIds.map((id) => String(id))
      : undefined,
    phase: typeof er.phase === 'number' ? er.phase : undefined,
    targetX: typeof er.targetX === 'number' ? er.targetX : undefined,
    targetY: typeof er.targetY === 'number' ? er.targetY : undefined,
    radius: typeof er.radius === 'number' ? er.radius : undefined,
    width: typeof er.width === 'number' ? er.width : undefined,
    intensity:
      intRaw === 'heavy' || intRaw === 'ultimate'
        ? intRaw
        : intRaw === 'normal'
          ? 'normal'
          : undefined,
    sfxCue: typeof er.sfxCue === 'string' ? er.sfxCue : undefined,
  };
}

export function normalizeShotReplay(
  raw: unknown,
  deps: {
    normalizeWeaponId: (val: unknown) => WeaponId;
    normalizeItemList: (val: unknown) => ItemId[];
  },
): GunnyShotReplay | null {
  const r = asRec(raw);
  if (!r) return null;
  const projectilesRaw = Array.isArray(r.projectiles) ? r.projectiles : [];
  const projectiles: GunnyProjectileReplay[] = projectilesRaw.map((p, idx) => {
    const pr = asRec(p) ?? {};
    const imp = asRec(pr.impact) ?? {};
    const ptsRaw = Array.isArray(pr.points) ? pr.points : [];
    const hitsRaw = Array.isArray(imp.hits) ? imp.hits : [];
    const styleRaw = asStr(pr.ballStyle, 'normal') as GunnyBallStyle;
    const hitTypeRaw = asStr(imp.hitType, 'terrain');
    return {
      index: asNum(pr.index, idx),
      delayMs: asNum(pr.delayMs, idx * 240),
      ballStyle: VALID_BALL_STYLES.has(styleRaw) ? styleRaw : 'normal',
      guidedLock: asBool(pr.guidedLock, false),
      points: ptsRaw.map((pt) => {
        const ptr = asRec(pt) ?? {};
        return {
          x: asNum(ptr.x, 0),
          y: asNum(ptr.y, 0),
          t: asNum(ptr.t, 0),
        };
      }),
      impact: {
        x: asNum(imp.x, 0),
        y: asNum(imp.y, 0),
        hitType:
          hitTypeRaw === 'entity' ||
          hitTypeRaw === 'out_of_bounds' ||
          hitTypeRaw === 'wall'
            ? hitTypeRaw
            : 'terrain',
        craterRadius: asNum(imp.craterRadius, 0),
        dug: asBool(imp.dug, false),
        hits: hitsRaw.map((h) => normalizeShotHit(h)),
      },
    };
  });

  const bossEventsRaw = Array.isArray(r.bossEvents) ? r.bossEvents : [];
  const bossEvents: GunnyBossEvent[] | undefined =
    bossEventsRaw.length > 0
      ? bossEventsRaw.map((ev) => normalizeBossEvent(ev))
      : undefined;

  const statusTicks = normalizeStatusTicks(r.statusTicks ?? r.status_ticks);

  return {
    seq: asNum(r.seq, 0),
    shooterId: asStr(r.shooterId),
    shooterName: asStr(r.shooterName),
    weaponId: deps.normalizeWeaponId(r.weaponId),
    usedItems: deps.normalizeItemList(r.usedItems),
    isPow: asBool(r.isPow, false),
    isFly: asBool(r.isFly, false),
    isFrost: asBool(r.isFrost, false),
    angle: asNum(r.angle, 45),
    power: asNum(r.power, 50),
    facing: asNum(r.facing, 1) < 0 ? -1 : 1,
    windBefore: asNum(r.windBefore, 0),
    projectiles,
    bossEvents,
    ...(statusTicks.length > 0 ? { statusTicks } : {}),
  };
}
