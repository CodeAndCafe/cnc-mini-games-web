import { Cookies } from '@/lib/cookies';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_REGEX.test(value.trim());
}

export interface IDecodedJwtUser {
  id?: string;
  username?: string;
  email?: string;
}

function decodeBase64UrlUtf8(input: string): string | null {
  if (!input || typeof atob !== 'function') {
    return null;
  }
  try {
    const base64 = input.replace(/-/g, '+').replace(/_/g, '/');
    const padLength = (4 - (base64.length % 4)) % 4;
    const padded = base64 + '='.repeat(padLength);
    const binary = atob(padded);
    if (typeof TextDecoder !== 'undefined') {
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i += 1) {
        bytes[i] = binary.charCodeAt(i);
      }
      return new TextDecoder().decode(bytes);
    }
    return binary;
  } catch {
    return null;
  }
}

/**
 * Best-effort client-only JWT payload extractor for UI display (never used for authorization,
 * which is strictly enforced by the backend).
 */
export function decodeJwtUser(
  token: string | null | undefined,
): IDecodedJwtUser | null {
  if (!token || typeof token !== 'string') {
    return null;
  }
  const parts = token.trim().split('.');
  if (parts.length !== 3 || !parts[1]) {
    return null;
  }

  const decoded = decodeBase64UrlUtf8(parts[1]);
  if (!decoded) {
    return null;
  }

  try {
    const payload = JSON.parse(decoded) as {
      user?: { id?: unknown; username?: unknown; email?: unknown };
      id?: unknown;
      sub?: unknown;
      username?: unknown;
      email?: unknown;
    };
    const userObj = payload?.user ?? payload;
    if (!userObj || typeof userObj !== 'object') {
      return null;
    }
    const rawId =
      typeof userObj.id === 'string'
        ? userObj.id
        : typeof payload.sub === 'string'
          ? payload.sub
          : '';
    const id = isValidUuid(rawId) ? rawId.trim() : undefined;
    const username =
      typeof userObj.username === 'string' && userObj.username.trim()
        ? userObj.username.trim()
        : undefined;
    const email =
      typeof userObj.email === 'string' && userObj.email.trim()
        ? userObj.email.trim()
        : undefined;

    if (!id && !username && !email) {
      return null;
    }

    return { id, username, email };
  } catch {
    return null;
  }
}

export function clearAuthCookies() {
  if (typeof window === 'undefined') return;
  const cookies = new Cookies();
  const opts = { path: '/' };
  cookies.remove('accessToken', opts);
  cookies.remove('ssoToken', opts);
  cookies.remove('refreshToken', opts);
  cookies.remove('userId', opts);
  cookies.remove('userRole', opts);
  cookies.remove('username', opts);
  cookies.remove('isLoggedIn', opts);
}

export const logoutAndRedirect = () => {
  clearAuthCookies();
  if (typeof window !== 'undefined') {
    window.location.href = '/login';
  }
};
