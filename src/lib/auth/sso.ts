import { getBrowserCookies } from '@/lib/cookies';
import {
  getRuntimeApiUrl,
  getRuntimeSsoLoginUrl,
  sanitizeSsoRedirectPath,
} from '@/lib/runtime-config';
import {
  clearProfileSyncRecord,
  writeProfileSyncRecord,
} from '@/hooks/useAuthViewer';

import {
  login as loginAction,
  logout as logoutAction,
  setProfileMeta,
  setUsername,
  store,
} from '@/store/auth.store';

import { clearAuthCookies, decodeJwtUser, isValidUuid } from '@/utils/auth';

export const SSO_AUTH_START_PATH = '/auth/rauthy';
export const SSO_PROFILE_PATH = '/api/users/profile';
export const SSO_LOGOUT_PATH = '/auth/logout';
export const SSO_RETURN_STORAGE_KEY = 'cnc_sso_return_to';
export const AUTH_COOKIE_MAX_AGE_SECS = 30 * 24 * 60 * 60;

export interface IAuthProfile {
  id: string;
  username: string;
  email?: string;
  fullName?: string;
  avatarImageUrl?: string;
  emailVerified?: boolean;
}

export interface IAuthProfileFetchResult {
  ok: boolean;
  status: number;
  unauthorized: boolean;
  profile: IAuthProfile | null;
}

export function rememberSsoReturnPath(rawPath?: string | null): string {
  const safePath = sanitizeSsoRedirectPath(rawPath);
  if (typeof window !== 'undefined') {
    try {
      if (safePath === '/') {
        window.sessionStorage.removeItem(SSO_RETURN_STORAGE_KEY);
      } else {
        window.sessionStorage.setItem(SSO_RETURN_STORAGE_KEY, safePath);
      }
    } catch {
      // Ignore storage access errors in private/restricted browsers
    }
  }
  return safePath;
}

export function consumeSsoReturnPath(explicitRedirect?: string | null): string {
  const explicit =
    typeof explicitRedirect === 'string' && explicitRedirect.trim()
      ? sanitizeSsoRedirectPath(explicitRedirect)
      : '';

  let stored = '';
  if (typeof window !== 'undefined') {
    try {
      const raw = window.sessionStorage.getItem(SSO_RETURN_STORAGE_KEY);
      window.sessionStorage.removeItem(SSO_RETURN_STORAGE_KEY);
      if (raw) {
        stored = sanitizeSsoRedirectPath(raw);
      }
    } catch {
      // Ignore storage access errors
    }
  }

  if (explicit && explicit !== '/') return explicit;
  if (stored && stored !== '/') return stored;
  return explicit || stored || '/';
}

export function buildRauthySsoLoginUrl(redirectPath = '/'): string {
  return getRuntimeSsoLoginUrl(redirectPath);
}

export function initiateRauthySsoLogin(redirectPath = '/'): boolean {
  const safePath = rememberSsoReturnPath(redirectPath);
  const apiUrl = getRuntimeApiUrl();
  if (!apiUrl) {
    return false;
  }
  const targetUrl = getRuntimeSsoLoginUrl(safePath);
  if (typeof window !== 'undefined') {
    window.location.href = targetUrl;
  }
  return true;
}

function getAuthCookieOptions(): {
  path: string;
  maxAge: number;
  sameSite: 'lax';
  secure?: boolean;
} {
  const isHttps =
    typeof window !== 'undefined' && window.location?.protocol === 'https:';
  return {
    path: '/',
    maxAge: AUTH_COOKIE_MAX_AGE_SECS,
    sameSite: 'lax',
    ...(isHttps ? { secure: true } : {}),
  };
}

export function persistAuthSessionCookies(params: {
  token: string;
  userId: string;
  username?: string | null;
}): void {
  const cookies = getBrowserCookies();
  if (!cookies) return;
  const opts = getAuthCookieOptions();
  cookies.set('userId', params.userId, opts);
  cookies.set('ssoToken', params.token, opts);
  cookies.set('accessToken', params.token, opts);
  cookies.set('isLoggedIn', 'true', opts);
  if (params.username && params.username.trim()) {
    cookies.set('username', params.username.trim(), opts);
  }
}

function parseProfilePayload(raw: unknown): IAuthProfile | null {
  if (!raw || typeof raw !== 'object') return null;
  const rec = raw as Record<string, unknown>;
  const id = typeof rec.id === 'string' ? rec.id.trim() : '';
  const username = typeof rec.username === 'string' ? rec.username.trim() : '';
  if (!id && !username) return null;

  return {
    id,
    username,
    email: typeof rec.email === 'string' ? rec.email.trim() : undefined,
    fullName:
      typeof rec.fullName === 'string' ? rec.fullName.trim() : undefined,
    avatarImageUrl:
      typeof rec.avatarImageUrl === 'string'
        ? rec.avatarImageUrl.trim()
        : undefined,
    emailVerified:
      typeof rec.emailVerified === 'boolean' ? rec.emailVerified : undefined,
  };
}

export async function fetchAuthProfile(
  token?: string,
  signal?: AbortSignal,
): Promise<IAuthProfileFetchResult> {
  const apiBase = getRuntimeApiUrl();
  const cookies = getBrowserCookies();
  const resolvedToken = (
    token ||
    String(cookies?.get('accessToken') || cookies?.get('ssoToken') || '')
  ).trim();

  if (!apiBase || !resolvedToken || typeof fetch !== 'function') {
    return {
      ok: false,
      status: 0,
      unauthorized: false,
      profile: null,
    };
  }

  try {
    const res = await fetch(`${apiBase}${SSO_PROFILE_PATH}`, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${resolvedToken}`,
      },
      credentials: 'include',
      signal,
    });

    if (res.status === 401) {
      return {
        ok: false,
        status: 401,
        unauthorized: true,
        profile: null,
      };
    }

    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        unauthorized: false,
        profile: null,
      };
    }

    const data: unknown = await res.json().catch(() => null);
    const profile = parseProfilePayload(data);
    return {
      ok: Boolean(profile),
      status: res.status,
      unauthorized: false,
      profile,
    };
  } catch {
    return {
      ok: false,
      status: 0,
      unauthorized: false,
      profile: null,
    };
  }
}

export function clearLocalAuthSession(): void {
  clearAuthCookies();
  clearProfileSyncRecord();
  store.dispatch(logoutAction());
}

/**
 * Complete Rauthy OIDC SSO callback on the client:
 * 1. Persist `accessToken`, `ssoToken`, `userId`, and `isLoggedIn` cookies.
 * 2. Hydrate `auth.store` immediately (using JWT payload fallback for username).
 * 3. Fetch canonical user profile from `GET /api/users/profile` to populate
 *    `username`, `fullName`, `avatarImageUrl`, and the profile sync cache.
 */
export async function completeSsoCallbackSession(params: {
  token: string;
  userId: string;
}): Promise<IAuthProfile | null> {
  const token = params.token.trim();
  const userId = params.userId.trim();
  if (!token || !isValidUuid(userId)) {
    return null;
  }

  const jwtUser = decodeJwtUser(token);
  const initialUsername = jwtUser?.username || null;

  persistAuthSessionCookies({
    token,
    userId,
    username: initialUsername,
  });
  store.dispatch(loginAction(userId));
  if (initialUsername) {
    store.dispatch(setUsername(initialUsername));
  }

  const profileRes = await fetchAuthProfile(token);
  if (profileRes.profile) {
    const canonicalId = isValidUuid(profileRes.profile.id)
      ? profileRes.profile.id
      : userId;
    const canonicalUsername =
      profileRes.profile.username || initialUsername || '';

    persistAuthSessionCookies({
      token,
      userId: canonicalId,
      username: canonicalUsername || null,
    });
    store.dispatch(loginAction(canonicalId));
    if (canonicalUsername) {
      store.dispatch(setUsername(canonicalUsername));
    }
    store.dispatch(
      setProfileMeta({
        username: canonicalUsername || null,
        fullName: profileRes.profile.fullName ?? null,
        avatarImageUrl: profileRes.profile.avatarImageUrl ?? null,
      }),
    );
    if (canonicalId && canonicalUsername) {
      writeProfileSyncRecord(canonicalId, canonicalUsername, token);
    }
    return profileRes.profile;
  }

  if (initialUsername) {
    writeProfileSyncRecord(userId, initialUsername, token);
  }
  return null;
}

/**
 * Revoke the active session on the API (`GET /auth/logout`) and always clear
 * all local cookies, profile sync cache, and `auth.store` state.
 */
export async function performSsoLogout(token?: string): Promise<void> {
  const apiBase = getRuntimeApiUrl();
  const cookies = getBrowserCookies();
  const resolvedToken = (
    token ||
    String(cookies?.get('accessToken') || cookies?.get('ssoToken') || '')
  ).trim();

  if (apiBase && typeof fetch === 'function') {
    try {
      await fetch(`${apiBase}${SSO_LOGOUT_PATH}`, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          ...(resolvedToken
            ? { Authorization: `Bearer ${resolvedToken}` }
            : {}),
        },
        credentials: 'include',
      });
    } catch {
      // Always finish local logout even if API is unreachable
    }
  }

  clearLocalAuthSession();
}
