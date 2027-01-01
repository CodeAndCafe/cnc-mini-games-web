import { createServerFn } from '@tanstack/react-start';
import { getRequestHeader } from '@tanstack/react-start/server';

import {
  fetchLatestMobileReleaseServer,
  type IMobileAppRelease,
  type IMobileAppSeoMeta,
  MOBILE_APP_SEO_META,
} from '@/lib/mobile-app/release';
import {
  getServerRuntimeConfig,
  type IRuntimeConfig,
} from '@/lib/runtime-config';
import { DEFAULT_SITE_URL, getSiteUrl } from '@/lib/seo/site';

import { decodeJwtUser, isValidUuid } from '@/utils/auth';

export interface IInitialAuthState {
  isAuthenticated: boolean;
  userId: string | null;
  username: string;
}

export interface IRootShellLoaderData {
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

export interface IMobileAppLoaderData {
  siteUrl: string;
  release: IMobileAppRelease;
  seoMeta: IMobileAppSeoMeta;
}

export const getMobileAppDataFn = createServerFn({ method: 'GET' }).handler(
  async (): Promise<IMobileAppLoaderData> => {
    const release = await fetchLatestMobileReleaseServer();

    return {
      siteUrl: getSiteUrl(),
      release,
      seoMeta: {
        title: MOBILE_APP_SEO_META.title,
        description: MOBILE_APP_SEO_META.description,
        keywords: [...MOBILE_APP_SEO_META.keywords],
      },
    };
  },
);
