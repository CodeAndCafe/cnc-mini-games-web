'use client';

import {
  Bomb,
  Crosshair,
  Flame,
  Gamepad2,
  ShieldCheck,
  Sparkles,
  Trophy,
  User,
  Users,
} from 'lucide-react';
import React from 'react';

import { useTranslation } from '@/lib/i18n/engine';
import { MINIGAME_BY_SLUG, MINIGAME_CATALOG } from '@/lib/minigame/registry';

export type PreviewTabId = 'hub' | 'monopoly' | 'gunny' | 'cards';

export default function MobilePhonePreview({
  previewTab,
}: {
  previewTab: PreviewTabId;
}) {
  const { t } = useTranslation();

  if (previewTab === 'monopoly') {
    const entry = MINIGAME_BY_SLUG.monopoly;
    return (
      <div className="flex h-full flex-col justify-between bg-gradient-to-b from-emerald-950 via-slate-950 to-slate-950 p-3 text-white">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 px-2.5 py-1 text-[10px] font-extrabold text-emerald-300">
            <Sparkles className="h-3 w-3" aria-hidden="true" />
            <span>{entry.liveBadgeVi}</span>
          </span>
          <span className="rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-semibold text-white/85">
            {entry.playerRangeVi}
          </span>
        </div>

        <div className="my-2.5 flex flex-1 flex-col gap-2.5 overflow-hidden">
          <div className="relative h-36 overflow-hidden rounded-2xl border border-emerald-400/30 bg-slate-900 shadow-lg">
            <img
              src={entry.heroBanner}
              alt={entry.titleVi}
              width={480}
              height={260}
              loading="lazy"
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/95 via-slate-950/55 to-transparent p-2.5">
              <p className="text-xs font-black text-white">{entry.titleVi}</p>
              <p className="text-[10px] text-emerald-200/90">
                {entry.subtitleVi}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-xl border border-white/10 bg-white/5 p-2.5">
              <p className="text-[9.5px] font-bold uppercase tracking-wide text-emerald-300">
                {t('mobileApp.previewMonopolyMode1Title')}
              </p>
              <p className="mt-1 text-[10.5px] leading-snug text-white/80">
                {t('mobileApp.previewMonopolyMode1Desc')}
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/5 p-2.5">
              <p className="text-[9.5px] font-bold uppercase tracking-wide text-amber-300">
                {t('mobileApp.previewMonopolyMode2Title')}
              </p>
              <p className="mt-1 text-[10.5px] leading-snug text-white/80">
                {t('mobileApp.previewMonopolyMode2Desc')}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {entry.featureChipsVi.map((chip) => (
              <span
                key={chip}
                className="rounded-full border border-emerald-400/25 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold text-emerald-200"
              >
                {chip}
              </span>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-amber-400/30 bg-amber-500/15 px-3 py-2 text-[11px] font-extrabold text-amber-200">
          <span>{t('mobileApp.previewMonopolyCta')}</span>
          <Trophy className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
        </div>
      </div>
    );
  }

  if (previewTab === 'gunny') {
    const entry = MINIGAME_BY_SLUG.gunny;
    return (
      <div className="flex h-full flex-col justify-between bg-gradient-to-b from-sky-950 via-indigo-950 to-slate-950 p-3 text-white">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-500/25 px-2.5 py-1 text-[10px] font-extrabold text-sky-200">
            <Crosshair className="h-3 w-3" aria-hidden="true" />
            <span>{entry.liveBadgeVi}</span>
          </span>
          <span className="rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-semibold text-white/85">
            {entry.playerRangeVi}
          </span>
        </div>

        <div className="my-2.5 flex flex-1 flex-col gap-2.5 overflow-hidden">
          <div className="relative h-36 overflow-hidden rounded-2xl border border-sky-400/35 bg-slate-900 shadow-lg">
            <img
              src={entry.heroBanner}
              alt={entry.titleVi}
              width={480}
              height={260}
              loading="lazy"
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/95 via-slate-950/55 to-transparent p-2.5">
              <p className="text-xs font-black text-white">{entry.titleVi}</p>
              <p className="text-[10px] text-sky-200/90">{entry.subtitleVi}</p>
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-white/5 p-2.5">
            <div className="flex items-center justify-between text-[10px] font-bold text-sky-200">
              <span>{t('mobileApp.previewGunnyWindLabel')}</span>
              <span className="font-mono text-amber-300">
                {t('mobileApp.previewGunnyAngleLabel')}
              </span>
            </div>
            <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-800">
              <div className="h-full w-[68%] rounded-full bg-gradient-to-r from-sky-400 via-amber-400 to-rose-500" />
            </div>
            <p className="mt-2 text-[10.5px] leading-snug text-white/80">
              {t('mobileApp.previewGunnyDesc')}
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {entry.featureChipsVi.map((chip) => (
              <span
                key={chip}
                className="rounded-full border border-sky-400/25 bg-sky-500/15 px-2.5 py-0.5 text-[10px] font-bold text-sky-200"
              >
                {chip}
              </span>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-sky-400/30 bg-sky-500/20 px-3 py-2 text-[11px] font-extrabold text-sky-100">
          <span>{t('mobileApp.previewGunnyCta')}</span>
          <Crosshair className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
        </div>
      </div>
    );
  }

  if (previewTab === 'cards') {
    const uno = MINIGAME_BY_SLUG.uno;
    const kittens = MINIGAME_BY_SLUG.kittens;
    return (
      <div className="flex h-full flex-col justify-between bg-gradient-to-b from-rose-950 via-slate-950 to-orange-950 p-3 text-white">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/25 px-2.5 py-1 text-[10px] font-extrabold text-rose-200">
            <Flame className="h-3 w-3" aria-hidden="true" />
            <span>UNO HD</span>
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-orange-500/25 px-2.5 py-1 text-[10px] font-extrabold text-orange-200">
            <Bomb className="h-3 w-3" aria-hidden="true" />
            <span>Mèo Nổ HD</span>
          </span>
        </div>

        <div className="my-2.5 flex flex-1 flex-col gap-2.5 overflow-hidden">
          <div className="relative h-[138px] overflow-hidden rounded-2xl border border-rose-400/35 bg-slate-900 shadow-md">
            <img
              src={uno.heroBanner}
              alt={uno.titleVi}
              width={480}
              height={260}
              loading="lazy"
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/95 via-slate-950/55 to-transparent p-2.5">
              <p className="text-xs font-black text-white">{uno.titleVi}</p>
              <p className="text-[10px] text-rose-200/90">{uno.subtitleVi}</p>
            </div>
          </div>

          <div className="relative h-[138px] overflow-hidden rounded-2xl border border-orange-400/35 bg-slate-900 shadow-md">
            <img
              src={kittens.heroBanner}
              alt={kittens.titleVi}
              width={480}
              height={260}
              loading="lazy"
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/95 via-slate-950/55 to-transparent p-2.5">
              <p className="text-xs font-black text-white">{kittens.titleVi}</p>
              <p className="text-[10px] text-orange-200/90">
                {kittens.subtitleVi}
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-white/15 bg-white/10 px-3 py-2 text-[11px] font-bold text-white/90">
          <span>{t('mobileApp.previewCardsCta')}</span>
          <Users className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col justify-between p-3">
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1 shadow-sm">
          <span className="inline-flex h-5 w-5 items-center justify-center rounded-lg bg-gradient-to-br from-amber-500 to-emerald-600 text-white">
            <Gamepad2 className="h-3 w-3" aria-hidden="true" />
          </span>
          <span className="text-[10.5px] font-black text-[var(--ink-primary)]">
            Mini-Games
          </span>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-1 text-[9.5px] font-extrabold text-emerald-700 dark:text-emerald-300">
          <ShieldCheck className="h-3 w-3" aria-hidden="true" />
          <span>{t('mobileApp.previewHubSyncBadge')}</span>
        </span>
      </div>

      <div className="my-2 flex flex-1 flex-col gap-1.5 overflow-hidden">
        <p className="px-0.5 text-[11px] font-extrabold text-[var(--ink-primary)]">
          {t('mobileApp.previewHubHeading')}
        </p>

        <div className="grid flex-1 grid-cols-2 gap-1.5">
          {MINIGAME_CATALOG.map((entry, idx) => {
            const spanFull =
              MINIGAME_CATALOG.length % 2 === 1 &&
              idx === MINIGAME_CATALOG.length - 1;
            return (
              <div
                key={entry.slug}
                className={`flex overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] shadow-sm ${
                  spanFull ? 'col-span-2 flex-row items-center' : 'flex-col'
                }`}
              >
                <div
                  className={`relative overflow-hidden bg-slate-900 ${
                    spanFull
                      ? 'h-[44px] w-[42%] shrink-0'
                      : 'h-[40px] w-full'
                  }`}
                >
                  <img
                    src={entry.heroBanner}
                    alt={entry.titleVi}
                    width={240}
                    height={130}
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                  <span className="absolute left-1 top-1 whitespace-nowrap rounded-full bg-slate-950/80 px-1.5 py-0.5 text-[7px] font-bold text-white backdrop-blur-sm">
                    {entry.liveBadgeVi}
                  </span>
                </div>
                <div className="flex min-w-0 flex-1 flex-col justify-between px-1.5 py-1">
                  <p className="line-clamp-1 text-[9px] font-extrabold leading-tight text-[var(--ink-primary)]">
                    {entry.titleVi}
                  </p>
                  <p className="whitespace-nowrap text-[7.5px] font-semibold text-[var(--ink-secondary)]">
                    {entry.playerRangeVi}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-4 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2 py-1.5 shadow-md">
        <div className="flex flex-col items-center gap-0.5 text-amber-600 dark:text-amber-300">
          <Gamepad2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="text-[9px] font-bold">
            {t('mobileApp.previewNavArcade')}
          </span>
        </div>
        <div className="flex flex-col items-center gap-0.5 text-[var(--ink-secondary)]">
          <Users className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="text-[9px] font-medium">
            {t('mobileApp.previewNavRooms')}
          </span>
        </div>
        <div className="flex flex-col items-center gap-0.5 text-[var(--ink-secondary)]">
          <Trophy className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="text-[9px] font-medium">
            {t('mobileApp.previewNavRank')}
          </span>
        </div>
        <div className="flex flex-col items-center gap-0.5 text-[var(--ink-secondary)]">
          <User className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="text-[9px] font-medium">
            {t('mobileApp.previewNavAccount')}
          </span>
        </div>
      </div>
    </div>
  );
}
