'use client';

import {
  Bomb,
  BookOpen,
  Gamepad2,
  Lock,
  Play,
  Sparkles,
  Star,
  Swords,
  Trophy,
  Unlock,
  Users,
} from 'lucide-react';
import React, { useCallback, useEffect, useRef, useState } from 'react';

import {
  deleteBomberRoom,
  listBomberRooms,
} from '@/lib/minigame/bomber/api';
import { BOMBER_CHARACTER_LIST } from '@/lib/minigame/bomber/characters';
import {
  BOMBER_EASTER_EGGS,
  isStage11Unlocked,
  KONAMI_SEQUENCE,
  readBomberCampaignProgress,
  readBomberEggProgress,
  setBomberFreeMode,
  unlockBomberEgg,
  unlockStage11Direct,
} from '@/lib/minigame/bomber/easterEggs';
import { BOMBER_MAP_LIST } from '@/lib/minigame/bomber/maps';
import { playBomberSfx } from '@/lib/minigame/bomber/soundFx';
import { BOMBER_STAGES } from '@/lib/minigame/bomber/stages';
import type {
  BomberCharacterId,
  BomberDifficulty,
  BomberMapId,
  BomberRoomSnapshot,
} from '@/lib/minigame/bomber/types';
import type { GuestProfile } from '@/lib/minigame/monopoly/types';
import type { MiniGameHubTab } from '@/lib/minigame/registry';
import { useHubOpenRooms } from '@/lib/minigame/shared/roomLifecycle';
import { useManagedTimeouts } from '@/hooks/useManagedTimeouts';

import { BomberEasterEggCodex } from '@/components/minigame/bomber/BomberEasterEggCodex';
import { BomberHubOnlineSection } from '@/components/minigame/bomber/BomberHubOnlineSection';
import { BomberLeaderboardPanel } from '@/components/minigame/bomber/BomberLeaderboardPanel';
import { BomberRulesSection } from '@/components/minigame/bomber/BomberRulesSection';

const RED_BOMB_WARNINGS = [
  'Này! Đừng bấm vào quả bom đó!',
  'Đã bảo là đừng bấm mà... ngòi đang cháy kìa!',
  'Bấm thêm phát nữa là nổ sảnh bây giờ!',
  'Cảnh báo cấp 4: Ngòi nổ còn 3 nhịp!',
  'Thôi đừng nghịch nữa, anh dev vừa mới deploy!',
  'PHÁT CUỐI CÙNG ĐẤY NHÉ!!',
] as const;

export interface BomberCampaignLaunchRequest {
  stageNumber: number;
  characterId: BomberCharacterId;
  difficulty: BomberDifficulty;
}

export interface BomberAiBattleLaunchRequest {
  mapId: BomberMapId;
  botCount: 1 | 2 | 3;
  characterId: BomberCharacterId;
  difficulty: BomberDifficulty;
}

export interface BomberOnlineCreateRequest {
  name?: string;
  mapId: BomberMapId;
  maxPlayers: 2 | 3 | 4;
  characterId: BomberCharacterId;
  botDifficulty: BomberDifficulty;
  isPrivate: boolean;
  password?: string;
}

export interface BomberHubViewProps {
  activeTab: MiniGameHubTab;
  onTabChange: (tab: MiniGameHubTab) => void;
  isAuthenticated: boolean;
  authToken?: string;
  username?: string;
  viewerIdentityId?: string | null;
  guestProfile: GuestProfile | null;
  initialOpenRooms?: BomberRoomSnapshot[];
  initialModeTab?: 'campaign' | 'ai_battle' | 'online';
  busyAction: string | null;
  leaderboardRefreshKey: number;
  lobbyRefreshTrigger?: number;
  selectedCharacter: BomberCharacterId;
  onSelectCharacter: (id: BomberCharacterId) => void;
  onLaunchCampaign: (req: BomberCampaignLaunchRequest) => void;
  onLaunchAiBattle: (req: BomberAiBattleLaunchRequest) => void;
  onCreateOnlineRoom: (req: BomberOnlineCreateRequest) => void;
  onJoinOnlineRoom: (
    code: string,
    characterId: BomberCharacterId,
    password?: string,
  ) => void;
  onQuickJoinOnline?: () => void;
}

export function BomberHubView({
  activeTab,
  onTabChange,
  isAuthenticated,
  authToken,
  username,
  viewerIdentityId,
  guestProfile,
  initialOpenRooms,
  initialModeTab = 'campaign',
  busyAction,
  leaderboardRefreshKey,
  lobbyRefreshTrigger,
  selectedCharacter,
  onSelectCharacter,
  onLaunchCampaign,
  onLaunchAiBattle,
  onCreateOnlineRoom,
  onJoinOnlineRoom,
  onQuickJoinOnline,
}: BomberHubViewProps) {
  const [modeTab, setModeTab] = useState<'campaign' | 'ai_battle' | 'online'>(
    initialModeTab,
  );
  const [selectedStage, setSelectedStage] = useState(1);
  const [selectedMap, setSelectedMap] = useState<BomberMapId>('cafe_plaza');
  const [onlineMap, setOnlineMap] = useState<BomberMapId>('cafe_plaza');
  const [difficulty, setDifficulty] = useState<BomberDifficulty>('medium');
  const [onlineDifficulty, setOnlineDifficulty] =
    useState<BomberDifficulty>('medium');
  const [botCount, setBotCount] = useState<1 | 2 | 3>(3);
  const [maxPlayers, setMaxPlayers] = useState<2 | 3 | 4>(4);
  const [isPrivate, setIsPrivate] = useState(false);
  const [onlineRoomName, setOnlineRoomName] = useState('');
  const [onlinePassword, setOnlinePassword] = useState('');

  const scheduleTimeout = useManagedTimeouts();

  const [campaignProgress, setCampaignProgress] = useState(() =>
    readBomberCampaignProgress(),
  );
  const [eggProgress, setEggProgress] = useState(() => readBomberEggProgress());
  const [codexOpen, setCodexOpen] = useState(false);
  const [bombClicks, setBombClicks] = useState(0);
  const [secretBanner, setSecretBanner] = useState<string | null>(null);
  const [heroShake, setHeroShake] = useState(false);

  const typedBufferRef = useRef('');
  const konamiIdxRef = useRef(0);

  useEffect(() => {
    setCampaignProgress(readBomberCampaignProgress());
    setEggProgress(readBomberEggProgress());
  }, [leaderboardRefreshKey]);

  // Listen for secret Hub keyboard codes (`404`, `boom`, and Konami code)
  useEffect(() => {
    if (typeof window === 'undefined' || activeTab !== 'lobby') return;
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

      // Konami sequence on Hub
      const expected = KONAMI_SEQUENCE[konamiIdxRef.current];
      const norm = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (norm === expected) {
        konamiIdxRef.current += 1;
        if (konamiIdxRef.current >= KONAMI_SEQUENCE.length) {
          konamiIdxRef.current = 0;
          const { progress } = unlockBomberEgg('konami_gold');
          setEggProgress(progress);
          onSelectCharacter('golden');
          playBomberSfx('konami_fanfare');
          setSecretBanner(
            'MẬT MÃ KONAMI! Đã mở khóa skin Golden Bomber & tia nổ cầu vồng!',
          );
        }
      } else {
        konamiIdxRef.current = norm === KONAMI_SEQUENCE[0] ? 1 : 0;
      }

      if (e.key.length === 1) {
        typedBufferRef.current = (typedBufferRef.current + e.key.toLowerCase()).slice(-8);
        if (typedBufferRef.current.endsWith('404')) {
          const next = unlockStage11Direct();
          setEggProgress(next);
          playBomberSfx('egg_unlock');
          setSecretBanner(
            'MẬT MÃ 404! Đã mở khóa Màn Bí Mật #11 - Phòng Server 404 & skin Glitch 404!',
          );
          setSelectedStage(11);
        } else if (typedBufferRef.current.endsWith('boom')) {
          setHeroShake(true);
          playBomberSfx('barrel_boom');
          setSecretBanner('BOOM!! Sảnh Đặt Boom rung chuyển dữ dội!');
          scheduleTimeout('hero_shake', () => setHeroShake(false), 500);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTab, onSelectCharacter, scheduleTimeout]);

  const listRoomsCb = useCallback(
    () => listBomberRooms({ authToken }),
    [authToken],
  );
  const deleteRoomCb = useCallback(
    (roomId: string) => deleteBomberRoom(roomId, { authToken }),
    [authToken],
  );

  const {
    openRooms,
    loadingRooms,
    roomsOffline,
    deletingRoomId,
    roomActionError,
    fetchOpenRooms,
    handleDeleteRoom,
  } = useHubOpenRooms<BomberRoomSnapshot>({
    enabled: activeTab === 'lobby' && modeTab === 'online',
    initialRooms: initialOpenRooms,
    refreshTrigger: lobbyRefreshTrigger,
    listRooms: listRoomsCb,
    deleteRoom: deleteRoomCb,
    fallbackDeleteError: 'Không thể xóa phòng Đặt Boom lúc này.',
  });

  const stage11Open = isStage11Unlocked(eggProgress);
  const goldenUnlocked = eggProgress.unlocked.includes('konami_gold');
  const glitchUnlocked = stage11Open;

  const handleClickRedBomb = () => {
    const nextClicks = bombClicks + 1;
    setBombClicks(nextClicks);
    setHeroShake(true);
    scheduleTimeout('hero_shake', () => setHeroShake(false), 450);

    if (nextClicks < 7) {
      playBomberSfx('bomb_tick');
      setSecretBanner(
        RED_BOMB_WARNINGS[Math.min(nextClicks - 1, RED_BOMB_WARNINGS.length - 1)],
      );
      return;
    }

    const { progress } = unlockBomberEgg('dont_press_red');
    setEggProgress(progress);
    playBomberSfx('barrel_boom');
    setSecretBanner(
      'BÙM!! Easter Egg "Đừng Bấm Quả Bom Đỏ!" đã mở khóa + Hé mở Màn Bí Mật #11 (Phòng Server 404)!',
    );
  };

  const handleToggleFreeMode = () => {
    const next = setBomberFreeMode(!campaignProgress.freeMode);
    setCampaignProgress(next);
  };

  return (
    <div className="space-y-5">
      {/* Hero Banner with 7x Clickable Bomb Badge Easter Egg */}
      <section
        className={`relative overflow-hidden rounded-3xl border border-amber-500/35 bg-gradient-to-br from-amber-950 via-orange-950 to-slate-950 p-5 text-white shadow-xl sm:p-7 ${
          heroShake ? 'bomber-hub-shake' : ''
        }`}
      >
        <img
          src="/minigames/bomber/hero-banner.webp"
          alt="Đặt Boom Đại Chiến HD"
          width={1200}
          height={630}
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-25 mix-blend-luminosity"
        />
        <div className="relative z-10 flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleClickRedBomb}
                title="Đừng bấm vào quả bom này!"
                className="inline-flex items-center gap-1.5 rounded-full border border-rose-400/50 bg-rose-500/20 px-3 py-1 text-xs font-black text-rose-200 transition hover:scale-105 hover:bg-rose-500/35 active:scale-95"
              >
                <Bomb className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                <span>BOMBER HD ARENA</span>
                {bombClicks > 0 && bombClicks < 7 ? (
                  <span className="rounded bg-rose-600 px-1.5 text-[10px] text-white">
                    {bombClicks}/7
                  </span>
                ) : null}
              </button>
              <button
                type="button"
                onClick={() => setCodexOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/45 bg-amber-400/20 px-3 py-1 text-xs font-black text-amber-100 transition hover:bg-amber-400/30"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  Sổ Tay Bí Mật ({eggProgress.unlocked.length}/
                  {BOMBER_EASTER_EGGS.length})
                </span>
              </button>
            </div>

            <h1 className="text-2xl font-black tracking-tight sm:text-3xl">
              Đặt Boom Đại Chiến HD
            </h1>
            <p className="text-sm leading-relaxed text-amber-100/90">
              Chinh phục 10 Màn Chiến Dịch (+ Màn Bí Mật #11 Server 404), nổ dây
              chuyền Domino x5+, đá bom xuyên cổng, săn 12 Easter Egg và đại
              chiến PvP Online 2-4 người!
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: 'lobby', label: 'Sảnh Đặt Boom', icon: Gamepad2 },
                { id: 'leaderboard', label: 'Bảng Xếp Hạng', icon: Trophy },
                { id: 'rules', label: 'Cẩm Nang Luật', icon: BookOpen },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onTabChange(t.id)}
                  className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl px-4 text-xs font-extrabold transition ${
                    activeTab === t.id
                      ? 'bg-amber-400 text-slate-950 shadow-md'
                      : 'border border-white/20 bg-white/10 text-white hover:bg-white/20'
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {secretBanner ? (
          <div className="relative z-10 mt-4 flex items-center justify-between gap-2 rounded-xl border border-amber-300/50 bg-slate-950/75 px-3.5 py-2 text-xs font-extrabold text-amber-200">
            <span>{secretBanner}</span>
            <button
              type="button"
              onClick={() => setSecretBanner(null)}
              className="text-[11px] text-amber-300 underline"
            >
              Đóng
            </button>
          </div>
        ) : null}
      </section>

      {activeTab === 'leaderboard' ? (
        <BomberLeaderboardPanel
          isAuthenticated={isAuthenticated}
          authToken={authToken}
          username={username}
          guestProfile={guestProfile}
          refreshKey={leaderboardRefreshKey}
          onStartQuickPlay={() => onTabChange('lobby')}
        />
      ) : activeTab === 'rules' ? (
        <BomberRulesSection />
      ) : (
        <div className="space-y-5">
          {/* Skin Picker */}
          <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-black uppercase tracking-wider text-amber-700 dark:text-amber-300">
                  Chọn Chiến Binh Đặt Boom
                </h2>
                <p className="text-xs text-[var(--ink-secondary)]">
                  4 nhân vật cơ bản + 2 skin Easter Egg bí mật (Golden Bomber &amp; Glitch 404)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCodexOpen(true)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 text-xs font-extrabold text-amber-800 dark:text-amber-200"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Mở Sổ Tay Bí Mật</span>
              </button>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
              {BOMBER_CHARACTER_LIST.map((ch) => {
                const locked =
                  (ch.id === 'golden' && !goldenUnlocked) ||
                  (ch.id === 'glitch' && !glitchUnlocked);
                const active = selectedCharacter === ch.id;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    disabled={locked}
                    onClick={() => onSelectCharacter(ch.id)}
                    className={`group flex flex-col items-start gap-1.5 rounded-2xl border p-3 text-left transition ${
                      active
                        ? 'border-amber-500 bg-amber-500/15 ring-2 ring-amber-500/30'
                        : locked
                          ? 'cursor-not-allowed border-[var(--border-subtle)] bg-[var(--surface-elevated)] opacity-60'
                          : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] hover:border-amber-500/50'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span
                        className="relative inline-flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 border-white/25 shadow-md"
                        style={{
                          background: `radial-gradient(circle at 35% 25%, ${ch.bodyHex}, #0f172a 85%)`,
                        }}
                      >
                        <img
                          src={ch.spriteUrl}
                          alt={ch.nameVi}
                          width={56}
                          height={56}
                          loading="lazy"
                          className={`h-full w-full object-contain p-0.5 transition-transform duration-200 ${
                            locked ? 'brightness-0 opacity-45' : 'group-hover:scale-105'
                          }`}
                        />
                        {locked ? (
                          <span className="absolute inset-0 flex items-center justify-center bg-slate-950/45">
                            <Lock
                              className="h-4 w-4 text-amber-200"
                              aria-hidden="true"
                            />
                          </span>
                        ) : null}
                      </span>
                      {active ? (
                        <span className="rounded-full bg-amber-500 px-2 py-0.5 text-[9px] font-black text-slate-950">
                          Chọn
                        </span>
                      ) : null}
                    </div>
                    <p className="text-xs font-black text-[var(--ink-primary)]">
                      {ch.nameVi}
                    </p>
                    <p className="line-clamp-2 text-[10px] text-[var(--ink-secondary)]">
                      {locked ? ch.unlockRequirementVi : ch.perkVi}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Mode Switcher */}
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: 'campaign', label: 'Chiến Dịch (10+1 Màn)', icon: Play },
                { id: 'ai_battle', label: 'Đấu Trường AI (1v3)', icon: Swords },
                { id: 'online', label: 'Phòng Online (2-4 Người)', icon: Users },
              ] as const
            ).map((m) => {
              const Icon = m.icon;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setModeTab(m.id)}
                  className={`inline-flex min-h-[44px] items-center gap-2 rounded-2xl border px-4 text-xs font-black transition ${
                    modeTab === m.id
                      ? 'border-amber-500 bg-amber-500 text-slate-950 shadow-sm'
                      : 'border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-primary)] hover:border-amber-500/50'
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span>{m.label}</span>
                </button>
              );
            })}
          </div>

          {modeTab === 'campaign' ? (
            <section className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-black text-[var(--ink-primary)]">
                    Chọn Màn Chiến Dịch (10 Màn + Màn Bí Mật #11)
                  </h2>
                  <p className="text-xs text-[var(--ink-secondary)]">
                    Mỗi màn có cơ chế địa hình, quái vật, Trùm cuối và rương
                    Easter Egg riêng biệt
                  </p>
                </div>

                <button
                  type="button"
                  aria-pressed={campaignProgress.freeMode}
                  onClick={handleToggleFreeMode}
                  className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl border px-3.5 text-xs font-extrabold transition ${
                    campaignProgress.freeMode
                      ? 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--ink-secondary)]'
                  }`}
                >
                  {campaignProgress.freeMode ? (
                    <Unlock className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>Chế Độ Tự Do (Chọn mọi màn 1-10)</span>
                </button>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {BOMBER_STAGES.map((st) => {
                  const isUnlocked = st.isSecret
                    ? stage11Open
                    : campaignProgress.freeMode ||
                      st.stageNumber <= campaignProgress.highestUnlockedStage;
                  const stars = campaignProgress.stageStars[st.stageNumber] ?? 0;
                  const active = selectedStage === st.stageNumber;
                  return (
                    <button
                      key={st.stageNumber}
                      type="button"
                      disabled={!isUnlocked}
                      onClick={() => setSelectedStage(st.stageNumber)}
                      className={`flex flex-col justify-between gap-2 rounded-2xl border p-3.5 text-left transition ${
                        active
                          ? 'border-amber-500 bg-amber-500/15 ring-2 ring-amber-500/30'
                          : !isUnlocked
                            ? 'cursor-not-allowed border-[var(--border-subtle)] bg-[var(--surface-elevated)] opacity-55'
                            : st.isSecret
                              ? 'border-emerald-500/45 bg-emerald-500/10 hover:border-emerald-400'
                              : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] hover:border-amber-500/50'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-black text-amber-700 dark:text-amber-300">
                            {st.isSecret
                              ? 'BÍ MẬT #11'
                              : `MÀN ${st.stageNumber}`}
                          </span>
                          {!isUnlocked ? (
                            <Lock
                              className="h-3.5 w-3.5 text-[var(--ink-muted)]"
                              aria-hidden="true"
                            />
                          ) : (
                            <span className="inline-flex items-center gap-0.5">
                              {[1, 2, 3].map((n) => (
                                <Star
                                  key={n}
                                  className={`h-3 w-3 ${
                                    n <= stars
                                      ? 'fill-amber-400 text-amber-400'
                                      : 'text-slate-500/35'
                                  }`}
                                  aria-hidden="true"
                                />
                              ))}
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-xs font-black text-[var(--ink-primary)]">
                          {st.isSecret && !isUnlocked
                            ? '??? (Phòng Server 404)'
                            : st.nameVi}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[var(--ink-secondary)]">
                          {st.isSecret && !isUnlocked
                            ? `Tìm 3 Mảnh Bug 404 (${eggProgress.bugShards}/3) hoặc mở >= 4 Easter Egg`
                            : st.mechanicSummaryVi}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-4">
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-bold text-[var(--ink-secondary)]">
                    Độ khó:
                  </span>
                  {(['easy', 'medium', 'hard'] as const).map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setDifficulty(d)}
                      className={`min-h-[38px] rounded-xl px-3 font-bold ${
                        difficulty === d
                          ? 'bg-emerald-600 text-white'
                          : 'border border-[var(--border-subtle)] bg-[var(--surface-elevated)]'
                      }`}
                    >
                      {d === 'easy' ? 'Dễ' : d === 'medium' ? 'Vừa' : 'Khó'}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() =>
                    onLaunchCampaign({
                      stageNumber: selectedStage,
                      characterId: selectedCharacter,
                      difficulty,
                    })
                  }
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl bg-amber-500 px-6 text-sm font-black text-slate-950 shadow-md transition hover:bg-amber-400"
                >
                  <Play className="h-4 w-4" aria-hidden="true" />
                  <span>Vào Màn {selectedStage} Ngay</span>
                </button>
              </div>
            </section>
          ) : modeTab === 'ai_battle' ? (
            <section className="space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-sm">
              <div>
                <h2 className="text-base font-black text-[var(--ink-primary)]">
                  Đấu Trường AI Sinh Tồn (Battle Royale 1v3)
                </h2>
                <p className="text-xs text-[var(--ink-secondary)]">
                  Chọn 1 trong 7 bản đồ chủ đề, đấu trực diện Bot AI tránh bom
                  thông minh và Sudden Death thu hẹp tường!
                </p>
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                {BOMBER_MAP_LIST.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSelectedMap(m.id)}
                    className={`group overflow-hidden rounded-2xl border text-left transition ${
                      selectedMap === m.id
                        ? 'border-amber-500 bg-amber-500/15 ring-2 ring-amber-500/30'
                        : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] hover:border-amber-500/50'
                    }`}
                  >
                    <div className="relative h-20 w-full overflow-hidden bg-slate-950">
                      <img
                        src={m.backdropUrl}
                        alt={m.nameVi}
                        width={240}
                        height={176}
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-transparent to-transparent" />
                      <span className="absolute bottom-1.5 left-2 rounded-md bg-slate-950/85 px-2 py-0.5 text-[10px] font-black text-amber-300">
                        {m.mechanicTagVi}
                      </span>
                    </div>
                    <div className="p-3">
                      <p className="text-xs font-black text-[var(--ink-primary)]">
                        {m.nameVi}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[var(--ink-secondary)]">
                        {m.subtitleVi}
                      </p>
                    </div>
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] pt-4">
                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <div className="flex items-center gap-1.5">
                    <span className="font-bold text-[var(--ink-secondary)]">
                      Số Bot AI:
                    </span>
                    {([1, 2, 3] as const).map((cnt) => (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => setBotCount(cnt)}
                        className={`min-h-[38px] rounded-xl px-3 font-bold ${
                          botCount === cnt
                            ? 'bg-amber-500 text-slate-950'
                            : 'border border-[var(--border-subtle)] bg-[var(--surface-elevated)]'
                        }`}
                      >
                        1v{cnt}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="font-bold text-[var(--ink-secondary)]">
                      Độ khó:
                    </span>
                    {(['easy', 'medium', 'hard'] as const).map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => setDifficulty(d)}
                        className={`min-h-[38px] rounded-xl px-3 font-bold ${
                          difficulty === d
                            ? 'bg-emerald-600 text-white'
                            : 'border border-[var(--border-subtle)] bg-[var(--surface-elevated)]'
                        }`}
                      >
                        {d === 'easy' ? 'Dễ' : d === 'medium' ? 'Vừa' : 'Khó'}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() =>
                    onLaunchAiBattle({
                      mapId: selectedMap,
                      botCount,
                      characterId: selectedCharacter,
                      difficulty,
                    })
                  }
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-2xl bg-amber-500 px-6 text-sm font-black text-slate-950 shadow-md transition hover:bg-amber-400"
                >
                  <Swords className="h-4 w-4" aria-hidden="true" />
                  <span>Xuất Trận Battle Royale</span>
                </button>
              </div>
            </section>
          ) : (
            <BomberHubOnlineSection
              roomName={onlineRoomName}
              onRoomNameChange={setOnlineRoomName}
              password={onlinePassword}
              onPasswordChange={setOnlinePassword}
              selectedMap={onlineMap}
              onSelectMap={setOnlineMap}
              botDifficulty={onlineDifficulty}
              onBotDifficultyChange={setOnlineDifficulty}
              maxPlayers={maxPlayers}
              onMaxPlayersChange={setMaxPlayers}
              isPrivate={isPrivate}
              onPrivateChange={setIsPrivate}
              busyAction={busyAction}
              viewerIdentityId={viewerIdentityId}
              openRooms={openRooms}
              loadingRooms={loadingRooms}
              roomsOffline={roomsOffline}
              deletingRoomId={deletingRoomId}
              roomActionError={roomActionError}
              onFetchOpenRooms={() => void fetchOpenRooms()}
              onDeleteRoom={(id) => void handleDeleteRoom(id)}
              onCreateOnlineRoom={() =>
                onCreateOnlineRoom({
                  name: onlineRoomName.trim() || undefined,
                  mapId: onlineMap,
                  maxPlayers,
                  characterId: selectedCharacter,
                  botDifficulty: onlineDifficulty,
                  isPrivate,
                  password: onlinePassword.trim() || undefined,
                })
              }
              onJoinOnlineRoom={(code, pwd) =>
                onJoinOnlineRoom(code, selectedCharacter, pwd)
              }
              onQuickJoin={onQuickJoinOnline}
            />
          )}
        </div>
      )}

      <BomberEasterEggCodex
        open={codexOpen}
        progress={eggProgress}
        onClose={() => setCodexOpen(false)}
      />
    </div>
  );
}
