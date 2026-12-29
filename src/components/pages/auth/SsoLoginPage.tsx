'use client';

import { Link, useNavigate } from '@tanstack/react-router';
import {
  AlertCircle,
  ArrowLeft,
  ExternalLink,
  Gamepad2,
  KeyRound,
  Loader2,
  LogOut,
  ShieldCheck,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';

import {
  completeSsoCallbackSession,
  consumeSsoReturnPath,
  initiateRauthySsoLogin,
  performSsoLogout,
} from '@/lib/auth/sso';
import { useTranslation } from '@/lib/i18n/engine';
import {
  getRuntimeSsoAccountUrl,
  sanitizeSsoRedirectPath,
} from '@/lib/runtime-config';
import { useAuthViewer } from '@/hooks/useAuthViewer';

import { isValidUuid } from '@/utils/auth';

export interface SsoLoginPageProps {
  error?: string;
  token?: string;
  userId?: string;
  redirect?: string;
}

export default function SsoLoginPage({
  error: ssoError,
  token: ssoToken,
  userId: ssoUserId,
  redirect: redirectParam,
}: SsoLoginPageProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const viewer = useAuthViewer();

  const safeRedirectPath = sanitizeSsoRedirectPath(redirectParam);
  const ssoAccountUrl = getRuntimeSsoAccountUrl();

  const [isRedirecting, setIsRedirecting] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const [inlineError, setInlineError] = useState<string | null>(null);

  // Support legacy/direct token+userId callback landed on /login
  useEffect(() => {
    if (!ssoToken || !ssoUserId || !isValidUuid(ssoUserId)) return;
    let active = true;
    void completeSsoCallbackSession({
      token: ssoToken,
      userId: ssoUserId,
    }).finally(() => {
      if (!active) return;
      const dest = consumeSsoReturnPath(safeRedirectPath);
      if (typeof window !== 'undefined') {
        window.location.replace(dest);
      }
    });
    return () => {
      active = false;
    };
  }, [safeRedirectPath, ssoToken, ssoUserId]);

  useEffect(() => {
    if (!ssoError) return;
    setInlineError(
      ssoError === 'auth_failed'
        ? t(
            'auth.errorAuthFailed',
            'Đăng nhập SSO không thành công hoặc đã bị hủy. Vui lòng thử lại.',
          )
        : t(
            'auth.errorGeneric',
            'Không thể hoàn tất phiên đăng nhập. Vui lòng thử lại.',
          ),
    );
  }, [ssoError, t]);

  const handleStartSso = () => {
    setInlineError(null);
    setIsRedirecting(true);
    const launched = initiateRauthySsoLogin(safeRedirectPath);
    if (!launched) {
      setIsRedirecting(false);
      setInlineError(
        t(
          'auth.errorUnconfigured',
          'Chưa cấu hình máy chủ API cho đăng nhập SSO. Vui lòng thử lại sau.',
        ),
      );
    }
  };

  const handleLogout = async () => {
    if (isLoggingOut) return;
    setIsLoggingOut(true);
    try {
      await performSsoLogout(viewer.token);
      await navigate({ to: '/login', search: {}, replace: true });
    } finally {
      setIsLoggingOut(false);
    }
  };

  const isCompletingDirectCallback = Boolean(
    ssoToken && ssoUserId && isValidUuid(ssoUserId),
  );

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-10 sm:px-6">
      <Link
        to="/"
        className="mb-5 inline-flex min-h-[44px] items-center gap-2 text-sm font-semibold text-[var(--ink-secondary)] transition hover:text-[var(--ink-primary)]"
      >
        <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{t('auth.continueAsGuest', 'Quay lại Mini-Games Arcade')}</span>
      </Link>

      <section className="overflow-hidden rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 shadow-xl sm:p-8">
        <div className="flex flex-col items-center text-center">
          <span className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-500 to-emerald-600 text-white shadow-md">
            <Gamepad2 className="h-7 w-7" aria-hidden="true" />
          </span>
          <p className="mt-3 text-[11px] font-extrabold uppercase tracking-widest text-amber-600 dark:text-amber-300">
            Code &amp; Cafe Mini-Games
          </p>
          <h1 className="mt-1 text-2xl font-black tracking-tight text-[var(--ink-primary)]">
            {t('auth.title', 'Đăng nhập tài khoản')}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[var(--ink-secondary)]">
            {t(
              'auth.subtitle',
              'Sử dụng tài khoản Code & Cafe SSO (Rauthy) để lưu điểm ELO, bảng vàng và gộp toàn bộ thành tích phiên Khách trên cả 4 mini-game.',
            )}
          </p>
        </div>

        {inlineError ? (
          <div
            role="alert"
            className="mt-5 flex items-start gap-2.5 rounded-2xl border border-rose-500/40 bg-rose-500/10 p-3.5 text-left text-xs font-semibold text-rose-800 dark:text-rose-200"
          >
            <AlertCircle
              className="mt-0.5 h-4 w-4 shrink-0"
              aria-hidden="true"
            />
            <span>{inlineError}</span>
          </div>
        ) : null}

        {isCompletingDirectCallback ? (
          <div className="mt-6 flex flex-col items-center gap-3 rounded-2xl border border-emerald-500/35 bg-emerald-500/10 p-5 text-center">
            <Loader2
              className="h-6 w-6 animate-spin text-emerald-600 dark:text-emerald-300"
              aria-hidden="true"
            />
            <p className="text-sm font-bold text-[var(--ink-primary)]">
              {t('auth.processingTitle', 'Đang hoàn tất đăng nhập SSO...')}
            </p>
          </div>
        ) : viewer.mounted && viewer.isAuthenticated ? (
          <div className="mt-6 space-y-4">
            <div className="flex items-center gap-3 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-4">
              <ShieldCheck
                className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-300"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                  {t('auth.signedInAs', 'Đang đăng nhập với tài khoản')}
                </p>
                <p className="truncate text-sm font-black text-[var(--ink-primary)]">
                  {viewer.username || 'Thành viên Code & Cafe'}
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-2.5">
              <a
                href={safeRedirectPath}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-extrabold text-white shadow-sm transition hover:bg-emerald-500"
              >
                <Gamepad2 className="h-4 w-4" aria-hidden="true" />
                {t('auth.backToArcade', 'Vào Trung tâm Mini-Games')}
              </a>

              <button
                type="button"
                disabled={isLoggingOut}
                onClick={() => void handleLogout()}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-4 text-sm font-bold text-[var(--ink-primary)] transition hover:border-rose-500/50 hover:text-rose-600 disabled:opacity-60 dark:hover:text-rose-300"
              >
                {isLoggingOut ? (
                  <Loader2
                    className="h-4 w-4 animate-spin"
                    aria-hidden="true"
                  />
                ) : (
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                )}
                {t('header.logout', 'Đăng xuất')}
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-6 space-y-3">
            <button
              type="button"
              disabled={isRedirecting}
              onClick={handleStartSso}
              className="inline-flex min-h-[48px] w-full items-center justify-center gap-2.5 rounded-2xl bg-amber-500 px-5 text-sm font-black text-slate-950 shadow-md shadow-amber-500/20 transition hover:bg-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {isRedirecting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <KeyRound className="h-4 w-4" aria-hidden="true" />
              )}
              <span>
                {isRedirecting
                  ? t('auth.redirecting', 'Đang chuyển hướng tới Rauthy SSO...')
                  : t('auth.ssoButton', 'Đăng nhập với Code & Cafe SSO')}
              </span>
            </button>

            {ssoAccountUrl ? (
              <div className="pt-1 text-center">
                <a
                  href={ssoAccountUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[44px] items-center gap-1.5 text-xs font-semibold text-[var(--ink-secondary)] underline-offset-4 transition hover:text-[var(--ink-primary)] hover:underline"
                >
                  <span>
                    {t('auth.accountPortal', 'Quản lý tài khoản SSO')}
                  </span>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>
            ) : null}
          </div>
        )}
      </section>
    </main>
  );
}
