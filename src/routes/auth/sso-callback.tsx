import { createFileRoute } from '@tanstack/react-router';
import React, { lazy, Suspense } from 'react';

type SsoCallbackSearch = {
  token?: string;
  userId?: string;
  error?: string;
  redirect?: string;
};

const LazySsoCallbackPage = lazy(
  () => import('@/components/pages/auth/SsoCallbackPage'),
);

export const Route = createFileRoute('/auth/sso-callback')({
  validateSearch: (search: Record<string, unknown>): SsoCallbackSearch => ({
    token: typeof search.token === 'string' ? search.token : undefined,
    userId: typeof search.userId === 'string' ? search.userId : undefined,
    error: typeof search.error === 'string' ? search.error : undefined,
    redirect: typeof search.redirect === 'string' ? search.redirect : undefined,
  }),
  head: () => ({
    meta: [
      { title: 'Đang đăng nhập SSO | Code & Cafe Mini-Games' },
      { name: 'robots', content: 'noindex, nofollow, nocache' },
      { name: 'referrer', content: 'no-referrer' },
    ],
  }),
  component: SsoCallbackRouteComponent,
});

function SsoCallbackRouteComponent() {
  const search = Route.useSearch();
  return (
    <Suspense
      fallback={
        <main className="mx-auto flex w-full max-w-md flex-1 items-center justify-center px-4 py-12 text-sm text-[var(--ink-secondary)]">
          Đang hoàn tất đăng nhập SSO...
        </main>
      }
    >
      <LazySsoCallbackPage
        token={search.token}
        userId={search.userId}
        error={search.error}
        redirect={search.redirect}
      />
    </Suspense>
  );
}
