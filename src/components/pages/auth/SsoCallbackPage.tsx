'use client';

import { useNavigate } from '@tanstack/react-router';
import { Gamepad2, Loader2 } from 'lucide-react';
import React, { useEffect, useRef } from 'react';

import {
  completeSsoCallbackSession,
  consumeSsoReturnPath,
} from '@/lib/auth/sso';
import { useTranslation } from '@/lib/i18n/engine';

import { isValidUuid } from '@/utils/auth';

export interface SsoCallbackPageProps {
  token?: string;
  userId?: string;
  error?: string;
  redirect?: string;
}

export default function SsoCallbackPage({
  token,
  userId,
  error,
  redirect: redirectParam,
}: SsoCallbackPageProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const handledRef = useRef(false);

  useEffect(() => {
    if (handledRef.current) return;
    handledRef.current = true;

    const cleanToken = typeof token === 'string' ? token.trim() : '';
    const cleanUserId = typeof userId === 'string' ? userId.trim() : '';

    if (error || !cleanToken || !isValidUuid(cleanUserId)) {
      void navigate({
        to: '/login',
        search: { error: 'auth_failed' },
        replace: true,
      });
      return;
    }

    const destination = consumeSsoReturnPath(redirectParam);

    void completeSsoCallbackSession({
      token: cleanToken,
      userId: cleanUserId,
    }).finally(() => {
      if (typeof window !== 'undefined') {
        // Use location.replace so the query string token is scrubbed from session history
        window.location.replace(destination);
      }
    });
  }, [error, navigate, redirectParam, token, userId]);

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-4 px-4 py-12 text-center sm:px-6">
      <span className="inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-500 to-emerald-600 text-white shadow-lg">
        <Gamepad2 className="h-8 w-8" aria-hidden="true" />
      </span>
      <div className="flex items-center gap-2 text-lg font-extrabold tracking-tight text-[var(--ink-primary)]">
        <Loader2
          className="h-5 w-5 animate-spin text-amber-500"
          aria-hidden="true"
        />
        <h1>{t('auth.processingTitle', 'Đang hoàn tất đăng nhập SSO...')}</h1>
      </div>
      <p className="max-w-xs text-sm text-[var(--ink-secondary)]">
        {t(
          'auth.processingDesc',
          'Đang đồng bộ hồ sơ Code & Cafe và đưa bạn quay lại đấu trường Mini-Games.',
        )}
      </p>
    </main>
  );
}
