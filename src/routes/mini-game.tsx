import { createFileRoute } from '@tanstack/react-router';
import React, { lazy, Suspense } from 'react';

import { preloadRouteStylesheets } from '@/lib/preload-css';
import { buildSeoHead } from '@/lib/seo/head';
import { DEFAULT_SITE_URL, getSiteUrl, SITE_NAME } from '@/lib/seo/site';

import { MiniGameSkeleton, parseMiniGameSearch } from '@/routes/index';
import minigameMonopolyCss from '@/styles/minigame-monopoly.css?url';

const LazyMiniGamePage = lazy(
  () => import('@/components/minigame/MiniGamePage'),
);

/**
 * Legacy & deep-link compatible `/mini-game` route preserving
 * `?game=monopoly|gunny|uno|kittens|bomber|ludo|baucua|skygarden|chess|xiangqi|domino|go&room=CODE&tab=lobby|leaderboard|rules`.
 */
export const Route = createFileRoute('/mini-game')({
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
    const title = `Mini Game Arcade | ${SITE_NAME}`;
    const description =
      'Chơi Ai Là Tỷ Phú?, Gunny II HD, UNO Studio-HD, Mèo Nổ Đại Chiến HD, Đặt Boom Đại Chiến HD, Cờ Cá Ngựa HD, Bầu Cua Tôm Cá 3D & Vườn Mây trực tuyến trên Code & Cafe Mini-Games.';

    return buildSeoHead({
      title,
      description,
      canonical: `${siteUrl}/`,
      ogType: 'website',
      ogUrl: `${siteUrl}/mini-game`,
      ogLocale: 'vi_VN',
      extraLinks: includeMonopolyCss
        ? [{ rel: 'stylesheet', href: minigameMonopolyCss }]
        : [],
    });
  },
  component: MiniGameAliasRoutePage,
});

function MiniGameAliasRoutePage() {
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
