import { createFileRoute } from '@tanstack/react-router';
import React, { lazy, Suspense } from 'react';

type LoginSearch = {
  error?: string;
  token?: string;
  userId?: string;
  redirect?: string;
};

const LazySsoLoginPage = lazy(
  () => import('@/components/pages/auth/SsoLoginPage'),
);

export const Route = createFileRoute('/login')({
  validateSearch: (search: Record<string, unknown>): LoginSearch => ({
    error: typeof search.error === 'string' ? search.error : undefined,
    token: typeof search.token === 'string' ? search.token : undefined,
    userId: typeof search.userId === 'string' ? search.userId : undefined,
    redirect: typeof search.redirect === 'string' ? search.redirect : undefined,
  }),
  head: () => ({
    meta: [
      { title: 'Đăng nhập SSO | Code & Cafe Mini-Games' },
      { name: 'robots', content: 'noindex, nofollow' },
    ],
  }),
  component: LoginRouteComponent,
});

function LoginRouteComponent() {
  const search = Route.useSearch();
  return (
    <Suspense
      fallback={
        <main className="mx-auto flex w-full max-w-md flex-1 items-center justify-center px-4 py-12 text-sm text-[var(--ink-secondary)]">
          Đang tải trang đăng nhập...
        </main>
      }
    >
      <LazySsoLoginPage
        error={search.error}
        token={search.token}
        userId={search.userId}
        redirect={search.redirect}
      />
    </Suspense>
  );
}
