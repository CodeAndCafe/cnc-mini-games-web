import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, it } from 'node:test';

import {
  AUTH_LOGIN_PATH,
  buildRauthySsoLoginUrl,
  completeSsoCallbackSession,
  consumeSsoReturnPath,
  fetchAuthProfile,
  loginWithBlogCredentials,
  performSsoLogout,
  rememberSsoReturnPath,
  SSO_AUTH_START_PATH,
  SSO_LOGOUT_PATH,
  SSO_PROFILE_PATH,
  SSO_RETURN_STORAGE_KEY,
} from '@/lib/auth/sso';
import {
  DEFAULT_SSO_ACCOUNT_URL,
  getRuntimeSsoAccountUrl,
  getRuntimeSsoLoginUrl,
  sanitizeSsoRedirectPath,
} from '@/lib/runtime-config';

import { store } from '@/store/auth.store';

function createFakeJwt(payload: Record<string, unknown>): string {
  const encode = (obj: Record<string, unknown>) =>
    Buffer.from(JSON.stringify(obj), 'utf8').toString('base64url');
  return `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode(payload)}.signature`;
}

const VALID_UUID = '0195f8d0-1234-7000-8000-abcdef123456';

interface MockEnvSnapshot {
  hadWindow: boolean;
  origWindow: unknown;
  hadFetch: boolean;
  origFetch: unknown;
  origApiEnv: string | undefined;
  origAppEnv: string | undefined;
  origSsoEnv: string | undefined;
}

function saveGlobals(): MockEnvSnapshot {
  const g = globalThis as Record<string, unknown>;
  return {
    hadWindow: 'window' in g,
    origWindow: g.window,
    hadFetch: 'fetch' in g,
    origFetch: g.fetch,
    origApiEnv: process.env.NEXT_PUBLIC_API_URL,
    origAppEnv: process.env.NEXT_PUBLIC_APP_URL,
    origSsoEnv: process.env.NEXT_PUBLIC_SSO_ACCOUNT_URL,
  };
}

function restoreGlobals(snap: MockEnvSnapshot): void {
  const g = globalThis as Record<string, unknown>;
  if (snap.hadWindow) g.window = snap.origWindow;
  else delete g.window;
  if (snap.hadFetch) g.fetch = snap.origFetch;
  else delete g.fetch;
  if (snap.origApiEnv === undefined) delete process.env.NEXT_PUBLIC_API_URL;
  else process.env.NEXT_PUBLIC_API_URL = snap.origApiEnv;
  if (snap.origAppEnv === undefined) delete process.env.NEXT_PUBLIC_APP_URL;
  else process.env.NEXT_PUBLIC_APP_URL = snap.origAppEnv;
  if (snap.origSsoEnv === undefined)
    delete process.env.NEXT_PUBLIC_SSO_ACCOUNT_URL;
  else process.env.NEXT_PUBLIC_SSO_ACCOUNT_URL = snap.origSsoEnv;
}

describe('Auth & Rauthy OIDC SSO helpers (cnc-mini-games-web <-> cnc-mini-games-api)', () => {
  let snap: MockEnvSnapshot | null = null;

  afterEach(() => {
    if (snap) {
      restoreGlobals(snap);
      snap = null;
    }
    store.dispatch({ type: 'user/logout' });
  });

  it('sanitizes redirect paths strictly against open redirects and control chars', () => {
    assert.equal(sanitizeSsoRedirectPath('/'), '/');
    assert.equal(sanitizeSsoRedirectPath('/?game=gunny'), '/?game=gunny');
    assert.equal(
      sanitizeSsoRedirectPath('/mini-game?game=uno&room=UN1234'),
      '/mini-game?game=uno&room=UN1234',
    );
    assert.equal(sanitizeSsoRedirectPath('//evil.example.com'), '/');
    assert.equal(sanitizeSsoRedirectPath('/\\evil.example.com'), '/');
    assert.equal(sanitizeSsoRedirectPath('https://evil.example.com/x'), '/');
    assert.equal(sanitizeSsoRedirectPath('javascript:alert(1)'), '/');
    assert.equal(sanitizeSsoRedirectPath('/ok\r\nSet-Cookie: bad=1'), '/');
    assert.equal(sanitizeSsoRedirectPath(''), '/');
    assert.equal(sanitizeSsoRedirectPath(null), '/');
  });

  it('defaults SSO portal URL cleanly to https://sso.codeandcafe.com/ and builds /auth/rauthy URL', () => {
    snap = saveGlobals();
    const g = globalThis as Record<string, unknown>;
    delete g.window;
    delete process.env.NEXT_PUBLIC_SSO_ACCOUNT_URL;

    assert.equal(DEFAULT_SSO_ACCOUNT_URL, 'https://sso.codeandcafe.com/');
    assert.equal(getRuntimeSsoAccountUrl(), 'https://sso.codeandcafe.com/');

    process.env.NEXT_PUBLIC_API_URL = 'https://api-mini-games.codeandcafe.com';
    assert.equal(
      getRuntimeSsoLoginUrl('/'),
      `https://api-mini-games.codeandcafe.com${SSO_AUTH_START_PATH}`,
    );
    assert.equal(
      buildRauthySsoLoginUrl('/?game=kittens'),
      'https://api-mini-games.codeandcafe.com/auth/rauthy?redirect=%2F%3Fgame%3Dkittens',
    );
    assert.equal(
      buildRauthySsoLoginUrl('//evil.com'),
      'https://api-mini-games.codeandcafe.com/auth/rauthy',
    );

    delete process.env.NEXT_PUBLIC_API_URL;
    assert.equal(getRuntimeSsoLoginUrl('/'), '/login');
    assert.equal(
      getRuntimeSsoLoginUrl('/?game=monopoly'),
      '/login?redirect=%2F%3Fgame%3Dmonopoly',
    );
  });

  it('remembers and consumes return path cleanly via sessionStorage', () => {
    snap = saveGlobals();
    const storageMap = new Map<string, string>();
    (globalThis as Record<string, unknown>).window = {
      sessionStorage: {
        getItem: (k: string) => storageMap.get(k) ?? null,
        setItem: (k: string, v: string) => {
          storageMap.set(k, v);
        },
        removeItem: (k: string) => {
          storageMap.delete(k);
        },
      },
    };

    assert.equal(rememberSsoReturnPath('/?game=gunny'), '/?game=gunny');
    assert.equal(storageMap.get(SSO_RETURN_STORAGE_KEY), '/?game=gunny');
    assert.equal(consumeSsoReturnPath(undefined), '/?game=gunny');
    assert.equal(storageMap.has(SSO_RETURN_STORAGE_KEY), false);

    // Explicit redirect query overrides stored path
    rememberSsoReturnPath('/?game=gunny');
    assert.equal(consumeSsoReturnPath('/?game=uno'), '/?game=uno');
  });

  it('authenticates existing cnc-blog accounts via POST /api/users/login and hydrates profile', async () => {
    snap = saveGlobals();
    const calls: Array<{ url: string; method: string; body?: string }> = [];
    const lsMap = new Map<string, string>();
    const jwt = createFakeJwt({
      user: {
        id: VALID_UUID,
        username: 'hieulm',
        email: 'hieu@codeandcafe.com',
      },
    });

    (globalThis as Record<string, unknown>).window = {
      __CNC_RUNTIME_CONFIG__: {
        apiUrl: 'https://api-mini-games.codeandcafe.com',
        appUrl: 'https://mini-games.codeandcafe.com',
        ssoAccountUrl: 'https://sso.codeandcafe.com/',
      },
      location: {
        protocol: 'https:',
        origin: 'https://mini-games.codeandcafe.com',
      },
      localStorage: {
        getItem: (k: string) => lsMap.get(k) ?? null,
        setItem: (k: string, v: string) => {
          lsMap.set(k, v);
        },
        removeItem: (k: string) => {
          lsMap.delete(k);
        },
      },
    };

    (globalThis as Record<string, unknown>).fetch = async (
      input: string | URL,
      init?: RequestInit,
    ) => {
      const url = String(input);
      calls.push({
        url,
        method: init?.method || 'GET',
        body: typeof init?.body === 'string' ? init.body : undefined,
      });

      if (url.endsWith(AUTH_LOGIN_PATH)) {
        return new Response(
          JSON.stringify({
            token: jwt,
            userId: VALID_UUID,
            username: 'hieulm',
            fullName: 'Lương Minh Hiếu',
            avatarImageUrl: 'https://cdn.example.com/a.webp',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.endsWith(SSO_PROFILE_PATH)) {
        return new Response(
          JSON.stringify({
            id: VALID_UUID,
            username: 'hieulm',
            email: 'hieu@codeandcafe.com',
            fullName: 'Lương Minh Hiếu',
            avatarImageUrl: 'https://cdn.example.com/a.webp',
            emailVerified: true,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response('not found', { status: 404 });
    };

    const res = await loginWithBlogCredentials({
      username: ' hieulm ',
      password: 'secret-password',
    });

    assert.equal(res.ok, true);
    assert.equal(res.status, 200);
    assert.equal(res.userId, VALID_UUID);
    assert.equal(res.username, 'hieulm');
    assert.equal(calls.length, 2);
    assert.equal(
      calls[0].url,
      `https://api-mini-games.codeandcafe.com${AUTH_LOGIN_PATH}`,
    );
    assert.equal(calls[0].method, 'POST');
    assert.deepEqual(JSON.parse(calls[0].body || '{}'), {
      username: 'hieulm',
      password: 'secret-password',
    });
    assert.equal(store.getState().user.userId, VALID_UUID);
    assert.equal(store.getState().user.username, 'hieulm');
    assert.equal(store.getState().user.fullName, 'Lương Minh Hiếu');
  });

  it('handles 401 invalid credentials and 403 unverified email cleanly on POST /api/users/login', async () => {
    snap = saveGlobals();
    (globalThis as Record<string, unknown>).window = {
      __CNC_RUNTIME_CONFIG__: {
        apiUrl: 'https://api-mini-games.codeandcafe.com',
      },
    };

    (globalThis as Record<string, unknown>).fetch = async () =>
      new Response(
        JSON.stringify({
          status: 401,
          message: 'Username or password is not valid',
        }),
        { status: 401, headers: { 'Content-Type': 'application/json' } },
      );

    const bad = await loginWithBlogCredentials({
      username: 'hieulm',
      password: 'wrong',
    });
    assert.equal(bad.ok, false);
    assert.equal(bad.status, 401);
    assert.equal(bad.unverified, undefined);

    (globalThis as Record<string, unknown>).fetch = async () =>
      new Response(
        JSON.stringify({
          status: 403,
          code: 'EMAIL_NOT_VERIFIED',
          requiresVerification: true,
          email: 'hi***@codeandcafe.com',
          message: 'Please activate your account.',
        }),
        { status: 403, headers: { 'Content-Type': 'application/json' } },
      );

    const unverified = await loginWithBlogCredentials({
      username: 'hieulm',
      password: 'correct',
    });
    assert.equal(unverified.ok, false);
    assert.equal(unverified.status, 403);
    assert.equal(unverified.unverified, true);
    assert.equal(unverified.maskedEmail, 'hi***@codeandcafe.com');
  });

  it('completes SSO callback session, fetches /api/users/profile with Bearer token, and revokes on /auth/logout', async () => {
    snap = saveGlobals();
    const calls: Array<{ url: string; method: string; auth: string | null }> =
      [];
    const lsMap = new Map<string, string>();

    (globalThis as Record<string, unknown>).window = {
      __CNC_RUNTIME_CONFIG__: {
        apiUrl: 'https://api-mini-games.codeandcafe.com',
        appUrl: 'https://mini-games.codeandcafe.com',
        ssoAccountUrl: 'https://sso.codeandcafe.com/',
      },
      location: {
        protocol: 'https:',
        origin: 'https://mini-games.codeandcafe.com',
      },
      localStorage: {
        getItem: (k: string) => lsMap.get(k) ?? null,
        setItem: (k: string, v: string) => {
          lsMap.set(k, v);
        },
        removeItem: (k: string) => {
          lsMap.delete(k);
        },
      },
    };

    (globalThis as Record<string, unknown>).fetch = async (
      input: string | URL,
      init?: RequestInit,
    ) => {
      const url = String(input);
      const headers = (init?.headers ?? {}) as Record<string, string>;
      calls.push({
        url,
        method: init?.method || 'GET',
        auth: headers.Authorization ?? null,
      });

      if (url.endsWith(SSO_PROFILE_PATH)) {
        return new Response(
          JSON.stringify({
            id: VALID_UUID,
            username: 'hieulm',
            email: 'hieu@codeandcafe.com',
            fullName: 'Lương Minh Hiếu',
            avatarImageUrl: 'https://cdn.example.com/a.webp',
            emailVerified: true,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      if (url.endsWith(SSO_LOGOUT_PATH)) {
        return new Response(
          JSON.stringify({ message: 'Logged out successfully' }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response('not found', { status: 404 });
    };

    const jwt = createFakeJwt({
      user: {
        id: VALID_UUID,
        username: 'hieulm',
        email: 'hieu@codeandcafe.com',
      },
    });

    const profile = await completeSsoCallbackSession({
      token: jwt,
      userId: VALID_UUID,
    });
    assert.ok(profile);
    assert.equal(profile?.username, 'hieulm');
    assert.equal(store.getState().user.userId, VALID_UUID);
    assert.equal(store.getState().user.username, 'hieulm');
    assert.equal(store.getState().user.fullName, 'Lương Minh Hiếu');
    assert.equal(calls.length, 1);
    assert.equal(
      calls[0].url,
      `https://api-mini-games.codeandcafe.com${SSO_PROFILE_PATH}`,
    );
    assert.equal(calls[0].auth, `Bearer ${jwt}`);

    // Invalid userId is rejected cleanly
    const invalid = await completeSsoCallbackSession({
      token: jwt,
      userId: 'not-a-uuid',
    });
    assert.equal(invalid, null);

    // Logout invokes GET /auth/logout with Bearer token and clears store
    await performSsoLogout(jwt);
    assert.equal(calls.length, 2);
    assert.equal(
      calls[1].url,
      `https://api-mini-games.codeandcafe.com${SSO_LOGOUT_PATH}`,
    );
    assert.equal(calls[1].auth, `Bearer ${jwt}`);
    assert.equal(store.getState().user.userId, null);
    assert.equal(store.getState().user.username, null);
  });

  it('flags 401 unauthorized cleanly from fetchAuthProfile so stale sessions are cleared', async () => {
    snap = saveGlobals();
    (globalThis as Record<string, unknown>).window = {
      __CNC_RUNTIME_CONFIG__: {
        apiUrl: 'https://api-mini-games.codeandcafe.com',
      },
    };
    (globalThis as Record<string, unknown>).fetch = async () =>
      new Response(JSON.stringify({ message: 'Unauthorized' }), {
        status: 401,
      });

    const res = await fetchAuthProfile('expired.jwt.token');
    assert.equal(res.ok, false);
    assert.equal(res.status, 401);
    assert.equal(res.unauthorized, true);
    assert.equal(res.profile, null);
  });

  it('guards that all Login CTAs navigate to /login and zero legacy /auth/v1/account?v=info links remain', () => {
    const root = process.cwd();
    const headerBarSrc = fs.readFileSync(
      path.join(root, 'src/components/minigame/ArcadeHeaderBar.tsx'),
      'utf8',
    );
    assert.equal(headerBarSrc.includes('to="/login"'), true);
    assert.equal(headerBarSrc.includes('getRuntimeSsoLoginUrl'), false);

    const victorySrc = fs.readFileSync(
      path.join(root, 'src/components/minigame/monopoly/VictorySummaryModal.tsx'),
      'utf8',
    );
    assert.equal(victorySrc.includes('to="/login"'), true);
    assert.equal(victorySrc.includes('getRuntimeSsoLoginUrl'), false);

    const shellSrc = fs.readFileSync(
      path.join(root, 'src/components/ArcadeShellLayout.tsx'),
      'utf8',
    );
    assert.equal(shellSrc.includes('to="/login"'), true);
    assert.equal(shellSrc.includes('getRuntimeSsoLoginUrl'), false);

    const envExample = fs.readFileSync(path.join(root, '.env.example'), 'utf8');
    assert.equal(envExample.includes('/auth/v1/account?v=info'), false);
    assert.equal(
      envExample.includes(
        'NEXT_PUBLIC_SSO_ACCOUNT_URL=https://sso.codeandcafe.com/',
      ),
      true,
    );
  });
});
