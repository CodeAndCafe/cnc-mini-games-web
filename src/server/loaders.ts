import { createServerFn } from '@tanstack/react-start';
import { getRequestHeader } from '@tanstack/react-start/server';

import {
  type IRuntimeConfig,
  getServerRuntimeConfig,
} from '@/lib/runtime-config';
import { DEFAULT_SITE_URL, normalizeSeoLocale } from '@/lib/seo/site';

import { decodeJwtUser, isValidUuid } from '@/utils/auth';

export interface IInitialAuthState {
  isAuthenticated: boolean;
  userId: string | null;
  username: string;
}

export interface IRootShellLoaderData {
  initialLang: string;
  siteUrl: string;
  runtimeConfig: IRuntimeConfig;
  initialAuth: IInitialAuthState;
}

function parseCookieHeader(
  headerValue: string | undefined,
): Record<string, string> {
  const out: Record<string, string> = {};
  if (!headerValue) return out;
  for (const part of headerValue.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = part.slice(0, eqIdx).trim();
    const rawVal = part.slice(eqIdx + 1).trim();
    if (!key) continue;
    try {
      out[key] = decodeURIComponent(rawVal);
    } catch {
      out[key] = rawVal;
    }
  }
  return out;
}

export const getRootShellDataFn = createServerFn({ method: 'GET' }).handler(
  async (): Promise<IRootShellLoaderData> => {
    const cookieHeader = getRequestHeader('cookie');
    const cookies = parseCookieHeader(cookieHeader);

    const rawLang = cookies.locale || cookies.i18next || cookies.NEXT_LOCALE;
    const initialLang = normalizeSeoLocale(rawLang);
    const runtimeConfig = getServerRuntimeConfig();
    const siteUrl = (runtimeConfig.appUrl || DEFAULT_SITE_URL).replace(
      /\/+$/,
      '',
    );

    const rawToken = cookies.accessToken || cookies.ssoToken || '';
    const token = rawToken.trim();
    const isAuthenticated = Boolean(token);
    const jwtUser = isAuthenticated ? decodeJwtUser(token) : null;
    const cookieUserId = isValidUuid(cookies.userId)
      ? cookies.userId.trim()
      : null;
    const userId = jwtUser?.id || cookieUserId || null;
    const username = jwtUser?.username || (cookies.username || '').trim() || '';

    return {
      initialLang,
      siteUrl,
      runtimeConfig,
      initialAuth: {
        isAuthenticated,
        userId,
        username,
      },
    };
  },
);
