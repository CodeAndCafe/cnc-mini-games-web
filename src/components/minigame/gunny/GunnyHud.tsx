'use client';

import {
  AlertTriangle,
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Eye,
  Flame,
  Heart,
  LogOut,
  ScrollText,
  Shield,
  SkipForward,
  Swords,
  Volume2,
  VolumeX,
  Wind,
} from 'lucide-react';
import React, { memo, useMemo, useState } from 'react';

import { GUNNY_BOSSES } from '@/lib/minigame/gunny/bossCatalog';
import {
  GUNNY_MUTATORS,
  GUNNY_PVE_MODES,
} from '@/lib/minigame/gunny/bossModes';
import { GUNNY_MAPS } from '@/lib/minigame/gunny/maps';
import type { GunnyMatchController } from '@/lib/minigame/gunny/matchController';
import type {
  GunnyActorState,
  GunnyGameState,
} from '@/lib/minigame/gunny/types';
import { GUNNY_WORLD } from '@/lib/minigame/gunny/types';
import { GUNNY_WEAPONS } from '@/lib/minigame/gunny/weapons';

import { isActorInHazardZone } from '@/components/minigame/gunny/GunnyBossVfx';
import { GunnyItemBar } from '@/components/minigame/gunny/GunnyItemBar';
import {
  AngleDial,
  EnergyMeter,
  FireButton,
  PowerMeter,
  TurnTimer,
} from '@/components/minigame/gunny/GunnyMeters';
import { ArenaFullscreenButton } from '@/components/minigame/shared/ArenaFullscreenButton';

const GUNNY_DEFAULT_ENERGY = 240;

export interface GunnyTopBarProps {
  gameState: GunnyGameState;
  turnStartedAtMs: number;
  timerPaused: boolean;
  isOffline: boolean;
  roomCode?: string;
  muted: boolean;
  overviewMode: boolean;
  windChangedPulse: boolean;
  onToggleMute: () => void;
  onToggleOverview: () => void;
  onOpenArmory: () => void;
  onOpenRules: () => void;
  onExit: () => void;
}

export const GunnyTopBar = memo(function GunnyTopBar({
  gameState,
  turnStartedAtMs,
  timerPaused,
  isOffline,
  roomCode,
  muted,
  overviewMode,
  windChangedPulse,
  onToggleMute,
  onToggleOverview,
  onOpenArmory,
  onOpenRules,
  onExit,
}: GunnyTopBarProps) {
  const [logOpen, setLogOpen] = useState(false);
  const mapSpec = GUNNY_MAPS[gameState.mapId];
  const bossActor = useMemo(() => {
    const bosses = gameState.actors.filter((a) => a.playerType === 'boss');
    return bosses.find((b) => b.alive) ?? bosses[bosses.length - 1];
  }, [gameState.actors]);
  const bossSpec = bossActor?.bossId ? GUNNY_BOSSES[bossActor.bossId] : null;
  const pveModeSpec = gameState.pveMode
    ? GUNNY_PVE_MODES[gameState.pveMode]
    : null;
  const recentLogs = useMemo(
    () => gameState.battleLog.slice(-12).reverse(),
    [gameState.battleLog],
  );
  const activeMechanicSummary = useMemo(() => {
    const evs = gameState.lastShotReplay?.bossEvents;
    if (!evs || evs.length === 0) return null;
    for (let i = evs.length - 1; i >= 0; i -= 1) {
      if (evs[i].mechanicSummaryVi) return evs[i].mechanicSummaryVi ?? null;
    }
    return null;
  }, [gameState.lastShotReplay]);

  // Prioritize active actor + all alive players + boss so 4P squad never hides behind minions
  const turnOrder = useMemo(() => {
    const alive = [...gameState.actors]
      .filter((a) => a.alive)
      .sort((a, b) => a.delay - b.delay);
    const nonMinions = alive.filter((a) => a.playerType !== 'minion');
    const minions = alive.filter((a) => a.playerType === 'minion');
    const merged = [...nonMinions, ...minions.slice(0, Math.max(0, 7 - nonMinions.length))];
    return merged.sort((a, b) => a.delay - b.delay);
  }, [gameState.actors]);

  const windAbs = Math.abs(gameState.wind);
  const windDir =
    gameState.wind > 0.05 ? 'right' : gameState.wind < -0.05 ? 'left' : 'calm';
  const windSeverity =
    windAbs >= 2.6 ? 'strong' : windAbs >= 1.2 ? 'medium' : 'calm';

  const bossHpPct = bossActor
    ? Math.max(0, Math.min(100, (bossActor.hp / Math.max(1, bossActor.maxHp)) * 100))
    : 0;
  const bossShieldHp = bossActor?.bossShieldHp ?? 0;
  const bossShieldMax = bossActor?.bossShieldMaxHp ?? 0;
  const bossShieldLabel =
    bossActor?.bossId === 'frost_empress'
      ? 'Khiên Pha Lê'
      : bossActor?.bossId === 'sky_dragon'
        ? 'Giáp Vảy Rồng'
        : 'Giáp Nham Thạch';
  const bossVulnTurns = bossActor?.bossVulnerableTurns ?? 0;
  const frostWindLocked =
    bossActor?.alive &&
    bossActor.bossId === 'frost_empress' &&
    windAbs >= 3.9;
  const bossRageCharging = bossActor?.bossRageState === 'charging';
  const bossRageThreshold = bossActor?.bossRageThreshold ?? 650;
  const bossRageTaken = bossActor?.bossRageDamageTaken ?? 0;
  const phaseNotches =
    bossActor?.bossPhaseThresholds ?? bossSpec?.phaseThresholds ?? [];

  return (
    <header className="gn-topbar">
      <div className="gn-topbar-row">
        {/* Left: Arena Badge & Mode */}
        <div className="gn-arena-badge">
          <span className="gn-arena-title">{mapSpec.nameVi}</span>
          <span className="gn-arena-meta">
            Vòng {gameState.roundNumber}
            {gameState.pvpFormat === 'ffa' && gameState.mode !== 'boss_raid'
              ? ' • Hỗn Chiến FFA'
              : ''}
            {roomCode ? ` • Phòng ${roomCode}` : ''}
            {isOffline ? ' • Offline AI' : ' • Trực Tuyến'}
          </span>
        </div>

        {/* Center: Classic Gunny II Wind Gauge */}
        <div
          className={`gn-wind-gauge gn-wind-gauge--${windSeverity} ${
            windChangedPulse ? 'gn-wind-gauge--pulse' : ''
          }`}
          title="Gió ảnh hưởng trực tiếp tới quỹ đạo đạn (-4.0 đến +4.0)"
        >
          <span className="gn-wind-arrow gn-wind-arrow--left">
            {windDir === 'left' ? '◄◄' : '·'}
          </span>
          <div className="gn-wind-center">
            <Wind className="h-3.5 w-3.5" />
            <span className="gn-wind-val">{windAbs.toFixed(1)}</span>
          </div>
          <span className="gn-wind-arrow gn-wind-arrow--right">
            {windDir === 'right' ? '►►' : '·'}
          </span>
        </div>

        {/* Right: Utility Controls */}
        <div className="gn-topbar-actions">
          <TurnTimer
            startedAtMs={turnStartedAtMs}
            limitSec={gameState.turnTimeLimitSec || 20}
            paused={timerPaused}
          />
          <button
            type="button"
            className={`gn-icon-btn ${logOpen ? 'is-active' : ''}`}
            onClick={() => setLogOpen((v) => !v)}
            title="Nhật Ký Chiến Đấu (Lý do mất máu & chiêu Boss)"
            aria-label="Mở nhật ký chiến đấu"
            aria-expanded={logOpen}
          >
            <ScrollText className="h-4 w-4" />
          </button>
          <button
            type="button"
            className={`gn-icon-btn ${overviewMode ? 'is-active' : ''}`}
            onClick={onToggleOverview}
            title={overviewMode ? 'Chế độ Cận Cảnh' : 'Xem Toàn Bản Đồ'}
            aria-label="Đổi góc nhìn camera"
          >
            <Eye className="h-4 w-4" />
          </button>
          <button
            type="button"
            className="gn-icon-btn"
            onClick={onOpenArmory}
            title="Kho Vũ Khí & Thông Số"
            aria-label="Mở kho vũ khí"
          >
            <Swords className="h-4 w-4" />
          </button>
          <button
            type="button"
            className="gn-icon-btn"
            onClick={onOpenRules}
            title="Hướng Dẫn & Luật Chơi"
            aria-label="Mở luật chơi"
          >
            <BookOpen className="h-4 w-4" />
          </button>
          <ArenaFullscreenButton className="gn-icon-btn" />
          <button
            type="button"
            className="gn-icon-btn"
            onClick={onToggleMute}
            title={muted ? 'Bật Âm Thanh' : 'Tắt Âm Thanh'}
            aria-label={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
          >
            {muted ? (
              <VolumeX className="h-4 w-4" />
            ) : (
              <Volume2 className="h-4 w-4" />
            )}
          </button>
          <button
            type="button"
            className="gn-icon-btn gn-icon-btn--danger"
            onClick={onExit}
            title="Thoát Trận Đấu"
            aria-label="Thoát trận đấu"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* CTB 4-Team Turn Order Timeline Strip */}
      <div className="gn-ctb-strip">
        <span className="gn-ctb-label">Lượt:</span>
        <div className="gn-ctb-list">
          {turnOrder.map((actor, idx) => {
            const isActive = actor.id === gameState.activeActorId;
            return (
              <div
                key={actor.id}
                className={`gn-ctb-chip gn-ctb-chip--team${actor.team} ${
                  isActive ? 'is-active' : ''
                }`}
              >
                <span className="gn-ctb-order">{idx + 1}</span>
                <span className="gn-ctb-name">{actor.displayName}</span>
                <span className="gn-ctb-hp">
                  {Math.ceil((actor.hp / Math.max(1, actor.maxHp)) * 100)}%
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Upgraded Multi-Phase Boss Raid Health Bar */}
      {bossActor && bossSpec ? (
        <div
          className={`gn-boss-bar ${bossActor.bossEnraged ? 'is-enraged' : ''}`}
        >
          <div className="gn-boss-bar-head">
            <div className="gn-boss-title-wrap">
              <span className="gn-boss-name">
                BOSS: {bossActor.displayName}
              </span>
              <span className="gn-boss-pill">
                Pha {bossActor.bossPhase ?? 1}/{bossActor.bossMaxPhases ?? phaseNotches.length + 1}
              </span>
              {bossActor.bossEnraged ? (
                <span className="gn-boss-pill gn-boss-pill--enrage">
                  CUỒNG NỘ
                </span>
              ) : null}
              {bossVulnTurns > 0 ? (
                <span className="gn-boss-pill gn-boss-pill--vuln">
                  Yếu Thế +25% ST ({bossVulnTurns}L)
                </span>
              ) : null}
              {frostWindLocked ? (
                <span className="gn-boss-pill gn-boss-pill--wind">
                  Bão Gió {gameState.wind > 0 ? '+' : ''}
                  {gameState.wind.toFixed(1)}
                </span>
              ) : null}
              {pveModeSpec && gameState.pveMode !== 'campaign' ? (
                <span className="gn-boss-pill gn-boss-pill--mode">
                  {pveModeSpec.shortLabel}
                </span>
              ) : null}
              {gameState.bossWaveTotal && gameState.bossWaveTotal > 1 ? (
                <span className="gn-boss-pill gn-boss-pill--mode">
                  Đợt {gameState.bossWaveIndex ?? 1}/{gameState.bossWaveTotal}
                </span>
              ) : null}
              {gameState.raidTurnLimit ? (
                <span className="gn-boss-pill gn-boss-pill--timer">
                  Lượt {gameState.raidTurnsUsed ?? 0}/{gameState.raidTurnLimit}
                </span>
              ) : null}
              {(gameState.activeMutators ?? []).map((mutId) => (
                <span key={mutId} className="gn-boss-pill gn-boss-pill--mutator">
                  {GUNNY_MUTATORS[mutId]?.shortLabel ?? mutId}
                </span>
              ))}
            </div>
            <span className="gn-boss-hp-num">
              {bossActor.hp.toLocaleString('vi-VN')} /{' '}
              {bossActor.maxHp.toLocaleString('vi-VN')} HP
            </span>
          </div>

          <div className="gn-boss-hp-track">
            <div
              className="gn-boss-hp-fill"
              style={{ width: `${bossHpPct}%` }}
            />
            {phaseNotches.map((pct) => (
              <span
                key={pct}
                className="gn-boss-phase-notch"
                style={{ left: `${pct}%` }}
                title={`Ngưỡng chuyển pha ${pct}% HP`}
              />
            ))}
          </div>

          {bossShieldHp > 0 || bossRageCharging ? (
            <div className="gn-boss-subbars">
              {bossShieldHp > 0 && bossShieldMax > 0 ? (
                <div className="gn-boss-subbar text-sky-200">
                  <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {bossShieldLabel} {bossShieldHp}/{bossShieldMax}
                  </span>
                  <div className="gn-boss-subbar-track">
                    <div
                      className="gn-boss-shield-fill"
                      style={{
                        width: `${Math.min(100, (bossShieldHp / bossShieldMax) * 100)}%`,
                      }}
                    />
                  </div>
                </div>
              ) : null}
              {bossRageCharging ? (
                <div className="gn-boss-subbar text-amber-200">
                  <Flame className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    Phá Tụ Lực: {bossRageTaken}/{bossRageThreshold}
                  </span>
                  <div className="gn-boss-subbar-track">
                    <div
                      className="gn-boss-rage-fill"
                      style={{
                        width: `${Math.min(100, (bossRageTaken / Math.max(1, bossRageThreshold)) * 100)}%`,
                      }}
                    />
                  </div>
                  <span className="gn-boss-rage-hint">
                    Điểm Yếu x2 · Đạn Băng +400
                  </span>
                </div>
              ) : null}
            </div>
          ) : null}

          {gameState.bossBannerAlert || activeMechanicSummary ? (
            <div className="gn-boss-alert-wrap">
              {gameState.bossBannerAlert ? (
                <div className="gn-boss-alert">{gameState.bossBannerAlert}</div>
              ) : null}
              {activeMechanicSummary ? (
                <div className="gn-boss-mechanic-note">
                  Cơ chế: {activeMechanicSummary}
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}

      {logOpen ? (
        <div
          className="gn-battle-log-drawer"
          role="region"
          aria-label="Nhật ký chiến đấu gần đây"
        >
          <div className="gn-battle-log-head">
            <span>Nhật Ký Chiến Đấu ({gameState.battleLog.length})</span>
            <button
              type="button"
              className="gn-battle-log-close"
              onClick={() => setLogOpen(false)}
            >
              Thu gọn
            </button>
          </div>
          {recentLogs.length === 0 ? (
            <div className="gn-battle-log-empty">Chưa có diễn biến nào.</div>
          ) : (
            <ul className="gn-battle-log-list">
              {recentLogs.map((entry) => (
                <li
                  key={entry.seq}
                  className={`gn-battle-log-item gn-battle-log-item--${entry.kind}`}
                >
                  <span className="gn-battle-log-turn">L{entry.turn}</span>
                  <span>{entry.text}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </header>
  );
});

export interface GunnyBottomConsoleProps {
  controller: GunnyMatchController;
  gameState: GunnyGameState;
  myActor: GunnyActorState | null;
  activeActor: GunnyActorState | null;
  isMyTurn: boolean;
  isReplayPlaying: boolean;
  canAct: boolean;
}

function HoldButton({
  disabled,
  label,
  hint,
  onHold,
  onRelease,
  children,
}: {
  disabled: boolean;
  label: string;
  hint: string;
  onHold: () => void;
  onRelease: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      className="gn-ctrl-btn"
      disabled={disabled}
      aria-label={label}
      title={hint}
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        onHold();
      }}
      onPointerUp={onRelease}
      onPointerCancel={onRelease}
      onLostPointerCapture={onRelease}
      onContextMenu={(e) => e.preventDefault()}
      onClick={(e) => {
        if (e.detail !== 0) return;
        onHold();
        onRelease();
      }}
    >
      {children}
    </button>
  );
}

export const GunnyBottomConsole = memo(function GunnyBottomConsole({
  controller,
  gameState,
  myActor,
  activeActor,
  isMyTurn,
  isReplayPlaying,
  canAct,
}: GunnyBottomConsoleProps) {
  const { aim, walker } = controller;
  const weapon = myActor ? GUNNY_WEAPONS[myActor.weaponId] : GUNNY_WEAPONS.luudan;
  const danderPct = myActor
    ? Math.min(100, (myActor.dander / GUNNY_WORLD.MAX_DANDER) * 100)
    : 0;
  const powReady = (myActor?.dander ?? 0) >= GUNNY_WORLD.MAX_DANDER;
  const lastLog =
    gameState.battleLog.length > 0
      ? gameState.battleLog[gameState.battleLog.length - 1]
      : null;

  const activeBuffSummary = useMemo(() => {
    if (!myActor) return [];
    const tags: string[] = [];
    if (myActor.powActive) tags.push('POW');
    if (myActor.turnBuffs.ballMode === 'fly') tags.push('BAY');
    if (myActor.turnBuffs.ballMode === 'frost') tags.push('ĐẠN BĂNG');
    if (myActor.turnBuffs.shootCount > 1) {
      tags.push(`x${myActor.turnBuffs.shootCount} LOẠT`);
    }
    if (myActor.turnBuffs.ballCount > 1) tags.push('CHÙM 3');
    if (myActor.turnBuffs.damagePlus > 1.01) {
      tags.push(`+${Math.round((myActor.turnBuffs.damagePlus - 1) * 100)}%`);
    }
    if (myActor.turnBuffs.controlBall) tags.push('DẪN ĐƯỜNG');
    if (myActor.turnBuffs.ignoreArmor) tags.push('XUYÊN GIÁP');
    return tags;
  }, [myActor]);

  const aliveBoss = useMemo(
    () => gameState.actors.find((a) => a.playerType === 'boss' && a.alive),
    [gameState.actors],
  );
  const myDangerWarning = useMemo(() => {
    if (!myActor || !myActor.alive) return null;
    const hitZone = (gameState.hazardZones ?? []).find((z) =>
      isActorInHazardZone(myActor, z, aliveBoss),
    );
    if (hitZone) {
      return `Đang trong ${hitZone.label} (-${hitZone.damage} HP) - NÉ NGAY!`;
    }
    if (aliveBoss?.bossId) {
      const spec = GUNNY_BOSSES[aliveBoss.bossId];
      if (spec && Math.abs(myActor.x - aliveBoss.x) <= spec.proximityRange) {
        return `Quá gần Boss ${aliveBoss.displayName} - Lùi ra để tránh Đập Cận Chiến!`;
      }
    }
    return null;
  }, [aliveBoss, gameState.hazardZones, myActor]);

  const myHpPct = myActor
    ? Math.max(0, Math.min(100, (myActor.hp / Math.max(1, myActor.maxHp)) * 100))
    : 0;
  const myHpTone =
    myHpPct <= 25 ? 'critical' : myHpPct <= 55 ? 'warn' : 'healthy';

  return (
    <section className="gn-console" aria-label="Bảng điều khiển pháo thủ">
      <div className="gn-console-ticker">
        <span className="gn-turn-indicator">
          {isReplayPlaying
            ? 'Đang bay đạn...'
            : isMyTurn
              ? 'LƯỢT CỦA BẠN!'
              : `Đang chờ ${activeActor?.displayName ?? 'đối thủ'}...`}
        </span>
        {activeBuffSummary.length > 0 ? (
          <div className="gn-buff-pills">
            {activeBuffSummary.map((tag) => (
              <span key={tag} className="gn-buff-pill">
                {tag}
              </span>
            ))}
          </div>
        ) : null}
        {lastLog ? (
          <span className="gn-log-latest" title={lastLog.text}>
            {lastLog.text}
          </span>
        ) : null}
      </div>

      {myActor ? (
        <div
          className="gn-player-status-strip"
          aria-label="Trạng thái máu và hiệu ứng của bạn"
        >
          <div className={`gn-hp-pill gn-hp-pill--${myHpTone}`}>
            <Heart className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              HP {myActor.hp.toLocaleString('vi-VN')}/
              {myActor.maxHp.toLocaleString('vi-VN')}
            </span>
            <span className="gn-hp-pill-bar">
              <span
                className="gn-hp-pill-fill"
                style={{ width: `${myHpPct}%` }}
              />
            </span>
          </div>

          {myDangerWarning ? (
            <span className="gn-status-pill gn-status-pill--danger" role="alert">
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
              {myDangerWarning}
            </span>
          ) : null}

          {myActor.statuses.burnTurns > 0 ? (
            <span className="gn-status-pill gn-status-pill--burn">
              Thiêu Đốt -{myActor.statuses.burnDamage}/L (
              {myActor.statuses.burnTurns}L)
            </span>
          ) : null}
          {myActor.statuses.frozenTurns > 0 ? (
            <span className="gn-status-pill gn-status-pill--frost">
              Đóng Băng ({myActor.statuses.frozenTurns}L)
            </span>
          ) : null}
          {myActor.statuses.sealTurns > 0 ? (
            <span className="gn-status-pill gn-status-pill--seal">
              Phong Ấn ({myActor.statuses.sealTurns}L)
            </span>
          ) : null}
          {myActor.statuses.fatigueTurns > 0 ? (
            <span className="gn-status-pill gn-status-pill--fatigue">
              Mệt Mỏi -40E ({myActor.statuses.fatigueTurns}L)
            </span>
          ) : null}
          {myActor.statuses.noHoleTurns > 0 ? (
            <span className="gn-status-pill gn-status-pill--buff">
              Miễn Hố ({myActor.statuses.noHoleTurns}L)
            </span>
          ) : null}
          {myActor.statuses.hideTurns > 0 ? (
            <span className="gn-status-pill gn-status-pill--buff">
              Ẩn Thân ({myActor.statuses.hideTurns}L)
            </span>
          ) : null}
          {myActor.statuses.armorBuffTurns > 0 ? (
            <span className="gn-status-pill gn-status-pill--buff">
              Tăng Giáp ({myActor.statuses.armorBuffTurns}L)
            </span>
          ) : null}

          {myActor.lastDamageReason && myActor.hp < myActor.maxHp ? (
            <span
              className="gn-last-dmg-reason"
              title={myActor.lastDamageReason}
            >
              Mất máu gần nhất: {myActor.lastDamageReason}
            </span>
          ) : null}
        </div>
      ) : null}

      <GunnyItemBar
        actor={myActor}
        canAct={canAct}
        onUseItem={controller.useItem}
      />

      <div className="gn-cockpit">
        <div className="gn-cockpit-cluster">
          <AngleDial
            aim={aim}
            minAngle={weapon.minAngle}
            maxAngle={weapon.maxAngle}
          />

          <div className="gn-dpad">
            <HoldButton
              disabled={!canAct}
              label="Tăng góc bắn"
              hint="Tăng góc (Mũi tên Lên / W)"
              onHold={() => aim.holdAngle(1, performance.now())}
              onRelease={() => aim.holdAngle(0, performance.now())}
            >
              <ChevronUp className="h-5 w-5" />
            </HoldButton>
            <div className="gn-dpad-mid">
              <HoldButton
                disabled={!canAct}
                label="Di chuyển trái"
                hint="Di chuyển trái (A / Mũi tên Trái)"
                onHold={() => controller.holdWalk(-1)}
                onRelease={() => controller.releaseWalk(-1)}
              >
                <ChevronLeft className="h-5 w-5" />
              </HoldButton>
              <HoldButton
                disabled={!canAct}
                label="Di chuyển phải"
                hint="Di chuyển phải (D / Mũi tên Phải)"
                onHold={() => controller.holdWalk(1)}
                onRelease={() => controller.releaseWalk(1)}
              >
                <ChevronRight className="h-5 w-5" />
              </HoldButton>
            </div>
            <HoldButton
              disabled={!canAct}
              label="Giảm góc bắn"
              hint="Giảm góc (Mũi tên Xuống / S)"
              onHold={() => aim.holdAngle(-1, performance.now())}
              onRelease={() => aim.holdAngle(0, performance.now())}
            >
              <ChevronDown className="h-5 w-5" />
            </HoldButton>
          </div>
        </div>

        <div className="gn-gauges">
          <PowerMeter aim={aim} lastPower={myActor?.lastPower ?? null} />
          <EnergyMeter
            walker={walker}
            maxEnergy={myActor?.maxEnergy ?? GUNNY_DEFAULT_ENERGY}
          />
        </div>

        <div className="gn-fire-cluster">
          <button
            type="button"
            className={`gn-pow-orb ${powReady ? 'is-ready' : ''} ${
              myActor?.powActive ? 'is-active' : ''
            }`}
            disabled={!canAct || (!powReady && !myActor?.powActive)}
            onClick={controller.togglePow}
            title={`Nộ khí POW (${myActor?.dander ?? 0}/200) - Phím B`}
          >
            <span className="gn-pow-fill" style={{ height: `${danderPct}%` }} />
            <span className="gn-pow-text">
              <Flame className="h-4 w-4" />
              <span>POW</span>
              <small>{myActor?.dander ?? 0}</small>
            </span>
          </button>

          <FireButton aim={aim} canAct={canAct} />

          <button
            type="button"
            className="gn-skip-btn"
            disabled={!canAct}
            onClick={controller.skipTurn}
            title="Bỏ lượt (+20 Nộ, tốn trọn 1 lượt) - Phím P"
          >
            <SkipForward className="h-4 w-4" />
            <span>Bỏ (P)</span>
          </button>
        </div>
      </div>
    </section>
  );
});
