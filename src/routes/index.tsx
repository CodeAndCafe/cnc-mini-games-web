import { createFileRoute } from '@tanstack/react-router';
import React, { lazy, Suspense } from 'react';

import {
  type MiniGameHubTab,
  type MiniGameSlug,
  isValidMiniGameHubTab,
  isValidMiniGameSlug,
} from '@/lib/minigame/registry';
import { preloadRouteStylesheets } from '@/lib/preload-css';
import { buildSeoHead } from '@/lib/seo/head';
import { DEFAULT_SITE_URL, getSiteUrl, SITE_NAME } from '@/lib/seo/site';

import minigameMonopolyCss from '@/styles/minigame-monopoly.css?url';

const LazyMiniGamePage = lazy(
  () => import('@/components/minigame/MiniGamePage'),
);

export type MiniGameRouteSearch = {
  game?: MiniGameSlug;
  room?: string;
  tab?: MiniGameHubTab;
};

export function parseMiniGameSearch(
  search: Record<string, unknown>,
): MiniGameRouteSearch {
  const rawGame =
    typeof search.game === 'string' ? search.game.trim().toLowerCase() : '';
  const rawRoom = typeof search.room === 'string' ? search.room.trim() : '';
  const rawTab =
    typeof search.tab === 'string' ? search.tab.trim().toLowerCase() : '';
  return {
    game: isValidMiniGameSlug(rawGame) ? rawGame : undefined,
    room: rawRoom ? rawRoom.toUpperCase() : undefined,
    tab: isValidMiniGameHubTab(rawTab) ? rawTab : undefined,
  };
}

export function MiniGameSkeleton() {
  return (
    <section
      aria-label="Đang tải Trung tâm Mini Game"
      className="mx-auto flex min-h-[calc(100dvh-140px)] w-full max-w-[1440px] flex-col gap-5 px-4 py-6 sm:px-6 lg:px-8"
    >
      <div className="h-16 w-full animate-pulse rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)]" />
      <div className="h-36 w-full animate-pulse rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface-card)]" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="h-72 animate-pulse rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface-card)]" />
        <div className="h-72 animate-pulse rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface-card)]" />
        <div className="h-72 animate-pulse rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface-card)]" />
        <div className="h-72 animate-pulse rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface-card)]" />
        <div className="h-72 animate-pulse rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface-card)]" />
        <div className="h-72 animate-pulse rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface-card)]" />
        <div className="h-72 animate-pulse rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface-card)]" />
        <div className="h-72 animate-pulse rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface-card)]" />
      </div>
    </section>
  );
}

export const Route = createFileRoute('/')({
  validateSearch: parseMiniGameSearch,
  loaderDeps: ({ search }) => ({ game: search.game, room: search.room }),
  loader: async ({ deps }) => {
    const includeMonopolyCss =
      deps.game === 'monopoly' || (!deps.game && Boolean(deps.room));
    if (typeof window !== 'undefined' && includeMonopolyCss) {
      await preloadRouteStylesheets([minigameMonopolyCss]);
    }
    return {
      siteUrl: getSiteUrl(),
      includeMonopolyCss,
    };
  },
  staleTime: 5 * 60_000,
  preloadStaleTime: 5 * 60_000,
  gcTime: 30 * 60_000,
  head: ({ loaderData }) => {
    const siteUrl = (loaderData?.siteUrl ?? DEFAULT_SITE_URL).replace(
      /\/+$/,
      '',
    );
    const includeMonopolyCss = loaderData?.includeMonopolyCss ?? true;
    const title = `Mini Game Arcade - Ai Là Tỷ Phú?, Gunny II, UNO HD, Mèo Nổ HD, Đặt Boom HD, Cờ Cá Ngựa HD, Bầu Cua 3D & Vườn Mây | ${SITE_NAME}`;
    const description =
      'Trung tâm Mini Game trực tuyến Code & Cafe: chơi Ai Là Tỷ Phú? (Cờ Tỷ Phú Việt Nam 40 ô 3D/2.5D), Gunny II: Huyền Thoại Gà (Bắn tọa độ HD), UNO Studio-HD, Mèo Nổ Đại Chiến HD, Đặt Boom Đại Chiến HD, Cờ Cá Ngựa HD 60fps, Bầu Cua Tôm Cá 3D và Vườn Mây cùng Bảng Xếp Hạng ELO.';

    return buildSeoHead({
      title,
      description,
      canonical: `${siteUrl}/`,
      robots:
        'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
      ogType: 'website',
      ogUrl: `${siteUrl}/`,
      ogLocale: 'vi_VN',
      image: {
        url: `${siteUrl}/minigames/monopoly/hero-banner.webp`,
        width: 1200,
        height: 630,
        alt: title,
      },
      extraLinks: includeMonopolyCss
        ? [{ rel: 'stylesheet', href: minigameMonopolyCss }]
        : [],
    });
  },
  component: HomeArcadeRoutePage,
});

function HomeArcadeRoutePage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  return (
    <Suspense fallback={<MiniGameSkeleton />}>
      <LazyMiniGamePage
        initialGame={search.game}
        initialTab={search.tab}
        initialRoom={search.room}
        onNavigateSearch={(next, opts) => {
          void navigate({
            search: () => next,
            replace: Boolean(opts?.replace),
          });
        }}
      />
    </Suspense>
  );
}
