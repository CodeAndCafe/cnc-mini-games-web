'use client';

import { Link, useLocation } from '@tanstack/react-router';
import {
  ExternalLink,
  Loader2,
  LogIn,
  LogOut,
  Moon,
  Smartphone,
  Snowflake,
  Sun,
} from 'lucide-react';
import React, { startTransition, useEffect, useRef, useState } from 'react';

import {
  clearLocalAuthSession,
  fetchAuthProfile,
  performSsoLogout,
  persistAuthSessionCookies,
} from '@/lib/auth/sso';
import { useTranslation } from '@/lib/i18n/engine';
import { getRuntimeSsoAccountUrl } from '@/lib/runtime-config';
import {
  hasFreshProfileSync,
  useAuthViewer,
  writeProfileSyncRecord,
} from '@/hooks/useAuthViewer';

import BrandLogo from '@/components/brand/BrandLogo';

import {
  login as loginAction,
  setProfileMeta,
  setUsername,
  useDispatch,
  useSelector,
} from '@/store/auth.store';

import { useTheme } from '@/providers/theme-provider';
import { isValidUuid } from '@/utils/auth';

import type { IUserState } from '@/types/store';

function getInitials(label: string): string {
  const clean = label.trim();
  if (!clean) return 'U';
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  return clean.slice(0, 2).toUpperCase();
}

export function ArcadeShellLayout({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation();
  const {
    resolvedTheme,
    setTheme,
    isWinterSeason,
    snowfallEnabled,
    setSnowfallEnabled,
  } = useTheme();
  const viewer = useAuthViewer();
  const dispatch = useDispatch();
  const authUser = useSelector((state: IUserState) => state.user);
  const pathName = useLocation({ select: (location) => location.pathname });
  const hydratedTokenRef = useRef<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);

  const isDark = resolvedTheme === 'dark';
  const isAppRoute = pathName === '/app' || pathName === '/download';
  const ssoAccountUrl = getRuntimeSsoAccountUrl();
  const displayName =
    authUser.fullName || viewer.username || authUser.username || 'Thành viên';
  const avatarImageUrl = authUser.avatarImageUrl || '';

  // Background profile hydration + stale/revoked JWT detection (matches cnc-blog-frontend Header)
  useEffect(() => {
    if (!viewer.mounted) return;
    const token = viewer.token;
    if (!token) {
      hydratedTokenRef.current = null;
      return;
    }

    const existingId = viewer.userId || '';
    const existingUsername = viewer.username || '';
    if (
      existingId &&
      existingUsername &&
      hasFreshProfileSync(existingId, existingUsername, token)
    ) {
      hydratedTokenRef.current = token;
      return;
    }

    if (hydratedTokenRef.current === token) {
      return;
    }

    hydratedTokenRef.current = token;
    const controller = new AbortController();

    void fetchAuthProfile(token, controller.signal).then((res) => {
      if (controller.signal.aborted) return;
      if (res.unauthorized) {
        hydratedTokenRef.current = null;
        clearLocalAuthSession();
        return;
      }
      if (!res.profile) return;

      const canonicalId = isValidUuid(res.profile.id)
        ? res.profile.id
        : existingId;
      const canonicalUsername = res.profile.username || existingUsername;

      startTransition(() => {
        if (canonicalId) {
          persistAuthSessionCookies({
            token,
            userId: canonicalId,
            username: canonicalUsername || null,
          });
          dispatch(loginAction(canonicalId));
        }
        if (canonicalUsername) {
          dispatch(setUsername(canonicalUsername));
        }
        dispatch(
          setProfileMeta({
            username: canonicalUsername || null,
            fullName: res.profile?.fullName ?? null,
            avatarImageUrl: res.profile?.avatarImageUrl ?? null,
          }),
        );
        if (canonicalId && canonicalUsername) {
          writeProfileSyncRecord(canonicalId, canonicalUsername, token);
        }
      });
    });

    return () => {
      controller.abort();
    };
  }, [dispatch, viewer.mounted, viewer.token, viewer.userId, viewer.username]);

  const handleToggleTheme = () => {
    setTheme(isDark ? 'light' : 'dark');
  };

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await performSsoLogout(viewer.token);
    } finally {
      hydratedTokenRef.current = null;
      setLoggingOut(false);
    }
  };

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--surface-page)] text-[var(--ink-primary)]">
      <header className="cnc-arcade-hdr sticky top-0 z-40 border-b border-[var(--border-subtle)] bg-[var(--surface-glass)] backdrop-blur-md">
        <div className="mx-auto flex h-14 w-full max-w-[1440px] items-center justify-between gap-2 px-3 sm:gap-3 sm:px-6">
          <Link
            to="/"
            search={{}}
            aria-label="Code & Cafe Mini-Games"
            className="inline-flex min-w-0 items-center rounded-xl py-1 transition hover:opacity-90"
          >
            <BrandLogo variant="horizontal" size="md" />
          </Link>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <Link
              to="/app"
              aria-current={isAppRoute ? 'page' : undefined}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-2.5 text-xs font-extrabold transition ${
                isAppRoute
                  ? 'border-amber-500/60 bg-amber-500/15 text-amber-800 dark:text-amber-200'
                  : 'border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-primary)] hover:border-amber-500/50'
              }`}
            >
              <Smartphone
                className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-300"
                aria-hidden="true"
              />
              <span className="sm:hidden">
                {t('header.downloadAppShort', 'Tải App')}
              </span>
              <span className="hidden sm:inline">
                {t('header.mobileApp', 'Ứng dụng')}
              </span>
            </Link>

            {isWinterSeason ? (
              <button
                type="button"
                aria-pressed={snowfallEnabled}
                onClick={() => setSnowfallEnabled(!snowfallEnabled)}
                aria-label={t(
                  'theme.snowfallToggleAria',
                  'Bật hoặc tắt hiệu ứng tuyết rơi',
                )}
                title={
                  snowfallEnabled
                    ? t('theme.snowfallTitle', 'Hiệu ứng tuyết rơi') + ' (Đang bật)'
                    : t('theme.snowfallTitle', 'Hiệu ứng tuyết rơi') + ' (Đang tắt)'
                }
                className={`inline-flex h-9 w-9 items-center justify-center rounded-xl border transition ${
                  snowfallEnabled
                    ? 'border-sky-500/60 bg-sky-500/15 text-sky-700 hover:bg-sky-500/25 dark:border-sky-400/50 dark:bg-sky-400/15 dark:text-sky-300'
                    : 'border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-muted)] hover:border-sky-500/50 hover:text-[var(--ink-primary)]'
                }`}
              >
                <Snowflake className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : null}

            <button
              type="button"
              onClick={handleToggleTheme}
              aria-label={
                isDark
                  ? t('header.switchToLight', 'Chuyển giao diện sáng')
                  : t('header.switchToDark', 'Chuyển giao diện tối')
              }
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-primary)] transition hover:border-amber-500/50"
            >
              {isDark ? (
                <Sun className="h-4 w-4 text-amber-400" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4 text-slate-700" aria-hidden="true" />
              )}
            </button>

            {viewer.mounted && viewer.isAuthenticated ? (
              <div className="flex items-center gap-1.5">
                {ssoAccountUrl ? (
                  <a
                    href={ssoAccountUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    title={t('auth.accountPortal', 'Quản lý tài khoản SSO')}
                    className="inline-flex min-h-[36px] max-w-[160px] items-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-2.5 text-xs font-extrabold text-emerald-800 transition hover:bg-emerald-500/20 dark:text-emerald-200"
                  >
                    {avatarImageUrl ? (
                      <img
                        src={avatarImageUrl}
                        alt={displayName}
                        width={20}
                        height={20}
                        className="h-5 w-5 shrink-0 rounded-full border border-emerald-500/40 object-cover"
                      />
                    ) : (
                      <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-[10px] font-black text-white">
                        {getInitials(displayName)}
                      </span>
                    )}
                    <span className="hidden truncate sm:inline">
                      {viewer.username || displayName}
                    </span>
                    <ExternalLink
                      className="hidden h-3 w-3 shrink-0 opacity-70 md:inline"
                      aria-hidden="true"
                    />
                  </a>
                ) : (
                  <span className="inline-flex min-h-[36px] max-w-[160px] items-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-2.5 text-xs font-extrabold text-emerald-800 dark:text-emerald-200">
                    <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-[10px] font-black text-white">
                      {getInitials(displayName)}
                    </span>
                    <span className="hidden truncate sm:inline">
                      {viewer.username || displayName}
                    </span>
                  </span>
                )}

                <button
                  type="button"
                  disabled={loggingOut}
                  onClick={() => void handleLogout()}
                  aria-label={t('header.logout', 'Đăng xuất')}
                  title={t('header.logout', 'Đăng xuất')}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 text-xs font-bold text-[var(--ink-secondary)] transition hover:border-rose-500/50 hover:text-rose-600 disabled:opacity-60 dark:hover:text-rose-300"
                >
                  {loggingOut ? (
                    <Loader2
                      className="h-3.5 w-3.5 animate-spin"
                      aria-hidden="true"
                    />
                  ) : (
                    <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span className="hidden md:inline">
                    {t('header.logout', 'Đăng xuất')}
                  </span>
                </button>
              </div>
            ) : (
              <Link
                to="/login"
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-amber-500 px-3 text-xs font-extrabold text-slate-950 shadow-sm transition hover:bg-amber-400"
              >
                <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t('header.login', 'Đăng nhập')}</span>
              </Link>
            )}
          </div>
        </div>
      </header>

      <div className="flex flex-1 flex-col">{children}</div>

      <footer className="cnc-arcade-ftr border-t border-[var(--border-subtle)] bg-[var(--surface-card)]/60 py-4 text-center text-xs text-[var(--ink-muted)]">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-center gap-x-3 gap-y-2 px-4">
          <Link
            to="/"
            search={{}}
            aria-label="Code & Cafe Mini-Games"
            className="inline-flex items-center transition hover:opacity-90"
          >
            <BrandLogo variant="horizontal" size="sm" />
          </Link>
          <span aria-hidden="true" className="hidden sm:inline">
            ·
          </span>
          <span>
            {viewer.mounted && viewer.isAuthenticated
              ? 'Cờ Vua · Cờ Tướng · Cờ Domino · Cờ Vây · Cờ Cá Ngựa HD · Ai Là Tỷ Phú? · Gunny II HD · UNO Studio-HD · Mèo Nổ Đại Chiến HD · Đặt Boom Đại Chiến HD · Bầu Cua Tôm Cá 3D · Vườn Mây'
              : 'Cờ Vua · Cờ Tướng · Cờ Domino · Cờ Vây · Cờ Cá Ngựa HD'}
          </span>
          <span aria-hidden="true" className="hidden sm:inline">
            ·
          </span>
          <Link
            to="/app"
            className="inline-flex items-center gap-1 font-bold text-amber-700 underline-offset-4 transition hover:underline dark:text-amber-300"
          >
            <Smartphone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              {t('footer.downloadAndroidApp', 'Tải ứng dụng Android (APK)')}
            </span>
          </Link>
        </div>
      </footer>
    </div>
  );
}
