'use client';

import { useLocation } from '@tanstack/react-router';
import React, { lazy, Suspense, useEffect, useState } from 'react';

const LazyReleaseNoticeCard = lazy(
  () => import('@/components/site-notice/ReleaseNoticeCard'),
);

const SHOW_AFTER_MS = 2500;
const RELEASE_PATHS = ['/app', '/download'];
const CATALOG_PATHS = ['/', '/mini-game'];

/** Waits until the page has settled, so the notice never competes with the first load. */
export function ReleaseNoticeGate() {
  const pathname = useLocation({ select: (location) => location.pathname });
  const hasGame = useLocation({
    select: (location) => {
      const search = location.search as { game?: string; room?: string };
      return Boolean(search.game || search.room);
    },
  });
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let idleId: number | null = null;
    const timer = window.setTimeout(() => {
      if (typeof window.requestIdleCallback === 'function') {
        idleId = window.requestIdleCallback(() => setReady(true), {
          timeout: 3000,
        });
      } else {
        setReady(true);
      }
    }, SHOW_AFTER_MS);
    return () => {
      window.clearTimeout(timer);
      if (idleId !== null) window.cancelIdleCallback(idleId);
    };
  }, []);

  if (!ready) return null;

  return (
    <Suspense fallback={null}>
      <LazyReleaseNoticeCard
        visible={CATALOG_PATHS.includes(pathname) && !hasGame}
        isReleasePage={RELEASE_PATHS.includes(pathname)}
      />
    </Suspense>
  );
}
