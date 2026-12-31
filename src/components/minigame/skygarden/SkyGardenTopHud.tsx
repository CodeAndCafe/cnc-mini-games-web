'use client';

import {
  HelpCircle,
  LogOut,
  ShieldCheck,
  Sparkles,
  Timer,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import React, { useState } from 'react';

import {
  BOOSTER_BY_ID,
  CAMPAIGN_PROP_SPRITES,
  getMasteryRank,
  PET_BY_ID,
  SKYGARDEN_MODE_CONFIGS,
  UI_ICON_SPRITES,
  WEATHER_CATALOG,
} from '@/lib/minigame/skygarden/catalog';
import { weatherAt } from '@/lib/minigame/skygarden/engine';
import {
  type CampaignRunState,
  type GardenActionPayload,
  type SkyGardenMode,
  type SkyGardenRoomGameState,
  type SkyGardenState,
  WEATHER_CYCLE_SEC,
} from '@/lib/minigame/skygarden/types';

import type { HudTargetKey } from '@/components/minigame/skygarden/skyEffects';
import { SkyGardenSprite } from '@/components/minigame/skygarden/SkyGardenSprite';
import {
  type SkyGardenGuidedHint,
  SkyGardenFourStepGuide,
  SkyGardenGuidedHintBar,
} from '@/components/minigame/skygarden/SkyGardenVisualGuide';

export interface SkyGardenTopHudProps {
  mode: SkyGardenMode;
  roomCode?: string;
  myGarden: SkyGardenState;
  nowSec?: number;
  remainingSec: number | null;
  campaignRun?: CampaignRunState | null;
  roomGame?: SkyGardenRoomGameState | null;
  resolvedActorId?: string;
  toast?: { text: string; tone: 'ok' | 'error' } | null;
  canFinishSoloEarly: boolean;
  muted: boolean;
  showGuide: boolean;
  busy?: boolean;
  nextHint?: SkyGardenGuidedHint;
  hudBounces?: Record<HudTargetKey, number>;
  onHudTargetNode?: (key: HudTargetKey, el: HTMLSpanElement | null) => void;
  onToggleGuide: () => void;
  onToggleMute: () => void;
  onFinishSoloEarly: () => void;
  onFinishCampaignEarly?: () => void;
  onExit: () => void;
  onFollowHint?: (hint: SkyGardenGuidedHint) => void;
  visitingName?: string | null;
  onLeaveVisit?: () => void;
  onOpenPetTab: () => void;
  onAction?: (payload: GardenActionPayload) => void;
  fullscreenButton?: React.ReactNode;
}

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

function formatCompact(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2).replace(/\.00$/, '')}M`;
  if (n >= 10_000) return `${(n / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(2).replace(/0$/, '').replace(/\.$/, '')}K`;
  return String(n);
}

export function SkyGardenTopHud({
  mode,
  roomCode,
  myGarden,
  nowSec = Math.floor(Date.now() / 1000),
  remainingSec,
  campaignRun = null,
  roomGame = null,
  resolvedActorId = '',
  toast = null,
  canFinishSoloEarly,
  muted,
  showGuide,
  busy = false,
  nextHint,
  hudBounces = { gold: 0, dust: 0, gem: 0, level: 0 },
  onHudTargetNode,
  onToggleGuide,
  onToggleMute,
  onFinishSoloEarly,
  onFinishCampaignEarly,
  onExit,
  onFollowHint,
  visitingName = null,
  onLeaveVisit,
  onOpenPetTab,
  onAction,
  fullscreenButton,
}: SkyGardenTopHudProps) {
  const [weatherOpen, setWeatherOpen] = useState(false);

  const modeCfg = SKYGARDEN_MODE_CONFIGS[mode];
  const weatherSpec = WEATHER_CATALOG[myGarden.weather.id] ?? WEATHER_CATALOG.sunny;
  const nextWeather = weatherAt(myGarden.gardenSeed, nowSec + WEATHER_CYCLE_SEC);
  const overrideUntil = myGarden.activeBuffs?.weatherOverrideUntilSec ?? 0;
  const weatherRemainSec =
    overrideUntil > nowSec
      ? overrideUntil - nowSec
      : WEATHER_CYCLE_SEC - (nowSec % WEATHER_CYCLE_SEC);
  const pestWardRemainSec = Math.max(
    0,
    (myGarden.activeBuffs?.pestWardUntilSec ?? 0) - nowSec,
  );

  const activePet = PET_BY_ID[myGarden.activePetId];
  const xpPct = Math.min(
    100,
    Math.round((myGarden.xp * 100) / Math.max(1, myGarden.nextLevelXp)),
  );
  const masteryRank = getMasteryRank(myGarden.gardenPass?.points ?? 0);
  const rainScrollSpec = BOOSTER_BY_ID.rain_caller_scroll;
  const meteorCharmSpec = BOOSTER_BY_ID.meteor_charm;
  const rainStock = myGarden.boostersBag?.rain_caller_scroll ?? 0;
  const meteorStock = myGarden.boostersBag?.meteor_charm ?? 0;

  return (
    <div className="sg-hud-layer">
      <div className="sg-hud-bar">
        {/* Left Cluster: Exit + Level/XP Crest + Mode/Room Badge */}
        <div className="sg-hud-cluster">
          <button
            type="button"
            onClick={onExit}
            title="Rời Vườn Mây"
            aria-label="Rời Vườn Mây"
            className="sg-hud-icon-btn sg-hud-icon-btn--danger"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
          </button>

          <span
            ref={(el) => onHudTargetNode?.('level', el)}
            key={`lv-${hudBounces.level}`}
            title={`Cấp ${myGarden.level} (${myGarden.xp}/${myGarden.nextLevelXp} XP) · ${masteryRank.titleVi} · ${myGarden.prosperityScore.toLocaleString('vi-VN')} Thịnh Vượng`}
            className={`sg-hud-pill ${hudBounces.level > 0 ? 'sg-hud-pill--bounce' : ''}`}
          >
            <SkyGardenSprite
              cell={CAMPAIGN_PROP_SPRITES.mastery_crown}
              size={18}
              alt="Cấp độ"
            />
            <span>Lv.{myGarden.level}</span>
            <span className="hidden h-2 w-12 overflow-hidden rounded-full bg-slate-950/70 sm:inline-block">
              <span
                className="block h-full rounded-full bg-emerald-400 transition-all"
                style={{ width: `${xpPct}%` }}
              />
            </span>
            <span className="hidden text-[10px] text-emerald-200 lg:inline">
              {myGarden.prosperityScore.toLocaleString('vi-VN')} TV
            </span>
          </span>

          <span className="hidden items-center gap-1 rounded-full border border-emerald-400/50 bg-emerald-700/90 px-2.5 py-1 text-[11px] font-black text-white shadow md:inline-flex">
            <SkyGardenSprite cell={modeCfg.sprite} size={18} />
            <span>{campaignRun ? `Ải ${campaignRun.stage.id}` : modeCfg.nameVi}</span>
            {roomCode ? <span className="font-mono text-yellow-200">#{roomCode}</span> : null}
          </span>
        </div>

        {/* Center/Right Cluster: Currency Pills + Unified Weather Chip + Tools */}
        <div className="sg-hud-cluster">
          <span
            ref={(el) => onHudTargetNode?.('gold', el)}
            key={`gold-${hudBounces.gold}`}
            title={`Vàng: ${myGarden.gold.toLocaleString('vi-VN')}`}
            className={`sg-hud-pill ${hudBounces.gold > 0 ? 'sg-hud-pill--bounce' : ''}`}
          >
            <SkyGardenSprite cell={UI_ICON_SPRITES.icon_gold} size={16} alt="Vàng" />
            <span className="sm:hidden">{formatCompact(myGarden.gold)}</span>
            <span className="hidden sm:inline">{myGarden.gold.toLocaleString('vi-VN')}</span>
          </span>

          <span
            ref={(el) => onHudTargetNode?.('dust', el)}
            key={`dust-${hudBounces.dust}`}
            title={`Bụi Sao: ${myGarden.starDust.toLocaleString('vi-VN')}`}
            className={`sg-hud-pill ${hudBounces.dust > 0 ? 'sg-hud-pill--bounce' : ''}`}
          >
            <SkyGardenSprite cell={UI_ICON_SPRITES.icon_stardust} size={16} alt="Bụi Sao" />
            <span>{formatCompact(myGarden.starDust)}</span>
          </span>

          <span
            ref={(el) => onHudTargetNode?.('gem', el)}
            key={`gem-${hudBounces.gem}`}
            title={`Ngọc Trời: ${myGarden.gems.toLocaleString('vi-VN')}`}
            className={`sg-hud-pill ${hudBounces.gem > 0 ? 'sg-hud-pill--bounce' : ''}`}
          >
            <SkyGardenSprite cell={UI_ICON_SPRITES.icon_sky_gem} size={16} alt="Ngọc Trời" />
            <span>{formatCompact(myGarden.gems)}</span>
          </span>

          {/* Unified Single Weather Chip */}
          <button
            type="button"
            onClick={() => setWeatherOpen((v) => !v)}
            aria-expanded={weatherOpen}
            title={`Thời tiết: ${weatherSpec.nameVi} (Nhấn xem dự báo & bùa thời tiết)`}
            className="sg-hud-pill sg-hud-pill--btn"
          >
            <SkyGardenSprite cell={weatherSpec.sprite} size={18} alt={weatherSpec.nameVi} />
            <span className="hidden md:inline">{weatherSpec.nameVi}</span>
            <span className="sg-hide-xs text-[10px] text-sky-200">
              {Math.round(weatherSpec.speedBps / 100)}%
            </span>
          </button>

          {activePet ? (
            <button
              type="button"
              onClick={onOpenPetTab}
              title={`Linh thú đang canh: ${activePet.nameVi}`}
              className="sg-hud-icon-btn sg-hide-sm"
            >
              <SkyGardenSprite cell={activePet.sprite} size={24} alt={activePet.nameVi} />
            </button>
          ) : null}

          {remainingSec !== null ? (
            <span className="sg-hud-pill border-rose-300/70 bg-rose-600/95 font-mono">
              <Timer className="h-3 w-3" aria-hidden="true" />
              {formatClock(remainingSec)}
            </span>
          ) : null}

          {canFinishSoloEarly ? (
            <button
              type="button"
              onClick={onFinishSoloEarly}
              className="sg-btn-3d sg-btn-3d--emerald min-h-[30px] px-2 py-1 text-[10.5px]"
            >
              Chốt điểm
            </button>
          ) : null}

          <button
            type="button"
            aria-label={showGuide ? 'Ẩn hướng dẫn nhanh' : 'Xem hướng dẫn nhanh 4 bước'}
            aria-expanded={showGuide}
            onClick={onToggleGuide}
            className="sg-hud-icon-btn"
          >
            <HelpCircle className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            aria-label={muted ? 'Bật âm thanh Vườn Mây' : 'Tắt âm thanh Vườn Mây'}
            onClick={onToggleMute}
            className="sg-hud-icon-btn"
          >
            {muted ? (
              <VolumeX className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Volume2 className="h-4 w-4" aria-hidden="true" />
            )}
          </button>

          {fullscreenButton ? <div className="sg-hide-sm">{fullscreenButton}</div> : null}
        </div>
      </div>

      {/* Live Campaign Stage Star Progress Strip */}
      {campaignRun ? (
        <div className="sg-objective-ribbon sg-top-strip">
          <span className="inline-flex items-center gap-1 rounded-full bg-yellow-400/20 px-2 py-0.5 text-yellow-200">
            <Sparkles className="h-3 w-3" aria-hidden="true" />
            Ải {campaignRun.stage.id}: {campaignRun.stage.titleVi}
          </span>
          <span className="inline-flex items-center gap-0.5">
            {[1, 2, 3].map((st) => (
              <SkyGardenSprite
                key={st}
                cell={
                  campaignRun.earnedStars >= st
                    ? CAMPAIGN_PROP_SPRITES.star_lit
                    : CAMPAIGN_PROP_SPRITES.star_empty
                }
                size={18}
              />
            ))}
          </span>
          <span className="text-[11px] text-sky-100">
            {campaignRun.earnedStars < 1
              ? `1★: ${campaignRun.stage.star1LabelVi}`
              : campaignRun.earnedStars < 2
                ? `2★: ${campaignRun.stage.star2LabelVi}`
                : `3★: ${campaignRun.stage.star3LabelVi}`}
          </span>
          {onFinishCampaignEarly ? (
            <button
              type="button"
              onClick={onFinishCampaignEarly}
              className="rounded-full border border-emerald-300/60 bg-emerald-600/90 px-2.5 py-0.5 text-[10px] font-black text-white hover:bg-emerald-500"
            >
              {campaignRun.earnedStars >= 1 ? 'Hoàn thành ải' : 'Thoát ải'}
            </button>
          ) : null}
        </div>
      ) : null}

      {/* Co-op / Festival Live Standings Ribbon */}
      {!campaignRun && roomGame ? (
        <div className="sg-objective-ribbon sg-top-strip">
          {roomGame.mode === 'coop_beanstalk' ? (
            <span>
              Cây Đậu Co-op:{' '}
              {(roomGame.coopTotalScore ?? 0).toLocaleString('vi-VN')} /{' '}
              {(roomGame.coopGoalScore ?? 0).toLocaleString('vi-VN')} TV
            </span>
          ) : (
            [...roomGame.players]
              .sort((a, b) => b.garden.prosperityScore - a.garden.prosperityScore)
              .map((p, idx) => (
                <span
                  key={p.id}
                  className={
                    p.id === resolvedActorId ? 'text-yellow-300' : 'text-sky-100'
                  }
                >
                  #{idx + 1} {p.displayName}:{' '}
                  {p.garden.prosperityScore.toLocaleString('vi-VN')}
                </span>
              ))
          )}
        </div>
      ) : null}

      {visitingName ? (
        <div className="sg-objective-ribbon sg-top-strip">
          <span>Đang thăm vườn {visitingName}</span>
          <button type="button" onClick={onLeaveVisit} className="sg-btn-3d sg-btn-3d--sky min-h-[32px] px-3 py-1">
            Về vườn mình
          </button>
        </div>
      ) : nextHint && onFollowHint ? (
        <SkyGardenGuidedHintBar hint={nextHint} onFollowHint={onFollowHint} />
      ) : null}

      {/* Ephemeral Top Sky Toast cleanly stacked BELOW objective ribbon */}
      {toast ? (
        <div className="sg-sky-toast" data-tone={toast.tone} role="status">
          {toast.text}
        </div>
      ) : null}

      {/* Weather Forecast & Quick Weather Boosters Popover */}
      {weatherOpen ? (
        <div className="sg-weather-popover" role="dialog" aria-label="Dự báo thời tiết Vườn Mây">
          <div className="flex items-center justify-between gap-2 border-b border-[var(--sg-sheet-border)] pb-2">
            <div className="flex items-center gap-2">
              <SkyGardenSprite cell={weatherSpec.sprite} size={32} alt={weatherSpec.nameVi} />
              <div>
                <p className="text-xs font-black">{weatherSpec.nameVi}</p>
                <p className="sg-muted text-[10px] font-bold">
                  Còn {formatClock(weatherRemainSec)} · Tốc {Math.round(weatherSpec.speedBps / 100)}% · ĐB +
                  {(weatherSpec.mutBonusBps / 100).toFixed(1)}%
                  {weatherSpec.autoWater ? ' · Tự tưới' : ''}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setWeatherOpen(false)}
              aria-label="Đóng dự báo thời tiết"
              className="rounded-lg p-1 opacity-75 hover:opacity-100"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-2 flex items-center justify-between rounded-xl border border-[var(--sg-sheet-border)] bg-[var(--sg-sheet-card)] px-2.5 py-1.5 text-[11px]">
            <span className="sg-muted font-bold">Đợt kế tiếp:</span>
            <span className="inline-flex items-center gap-1.5 font-black">
              <SkyGardenSprite cell={nextWeather.sprite} size={20} />
              {nextWeather.nameVi}
            </span>
          </div>

          {pestWardRemainSec > 0 ? (
            <div className="mt-1.5 flex items-center gap-1.5 rounded-xl bg-emerald-500/15 px-2.5 py-1 text-[11px] font-extrabold text-emerald-700 dark:text-emerald-300">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Chuông Đuổi Sâu đang bảo vệ: {formatClock(pestWardRemainSec)}
            </div>
          ) : null}

          {onAction ? (
            <div className="mt-2.5 grid grid-cols-2 gap-1.5">
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  onAction({ type: 'use_booster', boosterId: 'rain_caller_scroll' });
                  setWeatherOpen(false);
                }}
                className="sg-btn-3d sg-btn-3d--sky flex-col py-1.5 text-[10px]"
              >
                <span className="inline-flex items-center gap-1">
                  <SkyGardenSprite cell={rainScrollSpec.sprite} size={18} />
                  Gọi Mưa Rào
                </span>
                <span className="text-[9px] opacity-90">
                  {rainStock > 0 ? `Sẵn có x${rainStock}` : `${rainScrollSpec.costGold}V`}
                </span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  onAction({ type: 'use_booster', boosterId: 'meteor_charm' });
                  setWeatherOpen(false);
                }}
                className="sg-btn-3d sg-btn-3d--violet flex-col py-1.5 text-[10px]"
              >
                <span className="inline-flex items-center gap-1">
                  <SkyGardenSprite cell={meteorCharmSpec.sprite} size={18} />
                  Mưa Sao Băng
                </span>
                <span className="text-[9px] opacity-90">
                  {meteorStock > 0 ? `Sẵn có x${meteorStock}` : `${meteorCharmSpec.costGold}V`}
                </span>
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      {showGuide ? (
        <div className="pointer-events-auto mx-auto mt-1 w-full max-w-3xl rounded-2xl border-2 border-[var(--sg-sheet-border)] bg-[var(--sg-sheet-bg)] p-3 text-[var(--sg-sheet-ink)] shadow-xl">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-xs font-black">Hướng Dẫn Nhanh Vườn Mây 2.0 (4 Bước)</p>
            <button
              type="button"
              onClick={onToggleGuide}
              className="rounded-lg p-1 opacity-75 hover:opacity-100"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <SkyGardenFourStepGuide compact />
        </div>
      ) : null}

    </div>
  );
}
