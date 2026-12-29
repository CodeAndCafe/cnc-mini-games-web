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

export const AUTH_LOGIN_PATH = '/api/users/login';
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

export interface ILoginCredentialsResult {
  ok: boolean;
  status: number;
  userId?: string;
  username?: string;
  unverified?: boolean;
  maskedEmail?: string;
  error?: string;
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
  userRole?: string | null;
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
  if (params.userRole && params.userRole.trim()) {
    cookies.set('userRole', params.userRole.trim(), opts);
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
 * Complete authenticated session hydration (shared by both Rauthy SSO callback
 * and `cnc-blog` username/email + password login):
 * 1. Persist `accessToken`, `ssoToken`, `userId`, optional `userRole`, and `isLoggedIn` cookies.
 * 2. Hydrate `auth.store` immediately (using JWT payload or fallback username).
 * 3. Fetch canonical user profile from `GET /api/users/profile` to populate
 *    `username`, `fullName`, `avatarImageUrl`, and the profile sync cache.
 */
export async function completeSsoCallbackSession(params: {
  token: string;
  userId: string;
  fallbackUsername?: string | null;
  userRole?: string | null;
}): Promise<IAuthProfile | null> {
  const token = params.token.trim();
  const userId = params.userId.trim();
  if (!token || !isValidUuid(userId)) {
    return null;
  }

  const jwtUser = decodeJwtUser(token);
  const initialUsername =
    jwtUser?.username ||
    (typeof params.fallbackUsername === 'string' &&
    params.fallbackUsername.trim()
      ? params.fallbackUsername.trim()
      : null);

  persistAuthSessionCookies({
    token,
    userId,
    username: initialUsername,
    userRole: params.userRole,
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
      userRole: params.userRole,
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
 * Authenticate with an existing Code & Cafe (`cnc-blog`) username/email and password
 * via `POST /api/users/login`, hydrating cookies + `auth.store` + `/api/users/profile`.
 */
export async function loginWithBlogCredentials(params: {
  username: string;
  password: string;
}): Promise<ILoginCredentialsResult> {
  const apiBase = getRuntimeApiUrl();
  if (!apiBase || typeof fetch !== 'function') {
    return {
      ok: false,
      status: 0,
      error: 'Chưa cấu hình máy chủ API.',
    };
  }

  const trimmedUsername = params.username.trim();
  const password = params.password;
  if (!trimmedUsername || !password) {
    return {
      ok: false,
      status: 400,
      error: 'Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu.',
    };
  }

  try {
    const res = await fetch(`${apiBase}${AUTH_LOGIN_PATH}`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      credentials: 'include',
      body: JSON.stringify({
        username: trimmedUsername,
        password,
      }),
    });

    const data: unknown = await res.json().catch(() => null);
    const rec =
      data && typeof data === 'object'
        ? (data as Record<string, unknown>)
        : null;

    if (!res.ok) {
      const code = typeof rec?.code === 'string' ? rec.code : '';
      const requiresVerification = Boolean(
        rec?.requiresVerification || code === 'EMAIL_NOT_VERIFIED',
      );
      const maskedEmail =
        typeof rec?.email === 'string' && rec.email.trim()
          ? rec.email.trim()
          : undefined;
      const errMsg =
        typeof rec?.message === 'string' && rec.message.trim()
          ? rec.message.trim()
          : typeof rec?.error === 'string' && rec.error.trim()
            ? rec.error.trim()
            : `HTTP ${res.status}`;

      return {
        ok: false,
        status: res.status,
        ...(requiresVerification ? { unverified: true, maskedEmail } : {}),
        error: errMsg,
      };
    }

    const token = typeof rec?.token === 'string' ? rec.token.trim() : '';
    const userId = typeof rec?.userId === 'string' ? rec.userId.trim() : '';
    const userRole =
      typeof rec?.userRole === 'string' && rec.userRole.trim()
        ? rec.userRole.trim()
        : undefined;
    const responseUsername =
      typeof rec?.username === 'string' && rec.username.trim()
        ? rec.username.trim()
        : undefined;
    const responseFullName =
      typeof rec?.fullName === 'string' && rec.fullName.trim()
        ? rec.fullName.trim()
        : undefined;
    const responseAvatarUrl =
      typeof rec?.avatarImageUrl === 'string' && rec.avatarImageUrl.trim()
        ? rec.avatarImageUrl.trim()
        : undefined;

    if (!token || !isValidUuid(userId)) {
      return {
        ok: false,
        status: res.status,
        error: 'Phản hồi đăng nhập từ máy chủ không hợp lệ.',
      };
    }

    if (responseFullName || responseAvatarUrl || responseUsername) {
      store.dispatch(
        setProfileMeta({
          ...(responseUsername ? { username: responseUsername } : {}),
          ...(responseFullName ? { fullName: responseFullName } : {}),
          ...(responseAvatarUrl ? { avatarImageUrl: responseAvatarUrl } : {}),
        }),
      );
    }

    const profile = await completeSsoCallbackSession({
      token,
      userId,
      fallbackUsername: responseUsername || trimmedUsername,
      userRole,
    });

    return {
      ok: true,
      status: res.status,
      userId: profile?.id && isValidUuid(profile.id) ? profile.id : userId,
      username: profile?.username || responseUsername || trimmedUsername,
    };
  } catch (err: unknown) {
    return {
      ok: false,
      status: 0,
      error:
        err instanceof Error && err.message
          ? err.message
          : 'Không thể kết nối tới máy chủ.',
    };
  }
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
