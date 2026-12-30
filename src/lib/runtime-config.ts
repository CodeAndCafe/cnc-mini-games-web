export interface IRuntimeConfig {
  apiUrl: string;
  appUrl: string;
  ssoAccountUrl: string;
}

declare global {
  interface Window {
    __CNC_RUNTIME_CONFIG__?: Partial<IRuntimeConfig>;
  }
}

const stripTrailingSlashes = (value?: string | null): string =>
  (value || '').trim().replace(/\/+$/, '');

// Build the prefixes at runtime so Vite / SWC / Rollup DefinePlugin can never
// statically fold `NEXT_PUBLIC_*` or `VITE_*` build-time `.env.local` values into bundles.
const PUBLIC_ENV_PREFIX = ['NEXT', 'PUBLIC'].join('_');
const VITE_ENV_PREFIX = ['VI', 'TE'].join('');

/**
 * Dynamically read a server environment variable at request time without allowing
 * compile-time constant folding. Checks `NEXT_PUBLIC_<suffix>`, `VITE_<suffix>`, then `<suffix>`.
 */
export function readServerRuntimeEnv(suffix: string): string {
  const env =
    (typeof process !== 'undefined' ? process.env : undefined) ??
    globalThis.process?.env;
  if (!env) {
    return '';
  }

  const publicKey = `${PUBLIC_ENV_PREFIX}_${suffix}`;
  const publicValue = Reflect.get(env, publicKey);
  if (typeof publicValue === 'string' && publicValue.trim()) {
    return publicValue.trim();
  }

  const viteKey = `${VITE_ENV_PREFIX}_${suffix}`;
  const viteValue = Reflect.get(env, viteKey);
  if (typeof viteValue === 'string' && viteValue.trim()) {
    return viteValue.trim();
  }

  const plainValue = Reflect.get(env, suffix);
  if (typeof plainValue === 'string' && plainValue.trim()) {
    return plainValue.trim();
  }

  return '';
}

/**
 * Resolve API base URL strictly from runtime environment configuration:
 * - Browser: injected synchronously by `__root.tsx` (and `/runtime-env.js`) into
 *   `window.__CNC_RUNTIME_CONFIG__`.
 * - Server: read dynamically from `process.env` via `Reflect.get` (never baked at build time).
 */
export function getRuntimeApiUrl(): string {
  if (typeof window !== 'undefined') {
    return stripTrailingSlashes(window.__CNC_RUNTIME_CONFIG__?.apiUrl);
  }

  return stripTrailingSlashes(readServerRuntimeEnv('API_URL'));
}

/**
 * Resolve optional private container-to-container API base URL for SSR server fetches,
 * falling back to the public runtime API URL when `INTERNAL_API_URL` is unset.
 */
export function getInternalApiUrl(): string {
  if (typeof window !== 'undefined') {
    return getRuntimeApiUrl();
  }
  const internal = stripTrailingSlashes(
    readServerRuntimeEnv('INTERNAL_API_URL'),
  );
  return internal || getRuntimeApiUrl();
}

/**
 * Resolve public App URL strictly from runtime environment configuration.
 */
export function getRuntimeAppUrl(): string {
  if (typeof window !== 'undefined') {
    return stripTrailingSlashes(window.__CNC_RUNTIME_CONFIG__?.appUrl);
  }

  return stripTrailingSlashes(readServerRuntimeEnv('APP_URL'));
}

export const DEFAULT_SSO_ACCOUNT_URL = 'https://sso.codeandcafe.com/';

/**
 * Resolve Rauthy SSO account portal URL from runtime environment configuration,
 * falling back cleanly to `https://sso.codeandcafe.com/`.
 */
export function getRuntimeSsoAccountUrl(): string {
  const configured =
    typeof window !== 'undefined'
      ? (window.__CNC_RUNTIME_CONFIG__?.ssoAccountUrl || '').trim()
      : readServerRuntimeEnv('SSO_ACCOUNT_URL');

  return configured || DEFAULT_SSO_ACCOUNT_URL;
}

/**
 * Resolve optional server-only mobile release manifest URL override from runtime
 * environment variables (`NEXT_PUBLIC_MOBILE_RELEASE_MANIFEST_URL`,
 * `VITE_MOBILE_RELEASE_MANIFEST_URL`, or `MOBILE_RELEASE_MANIFEST_URL`).
 */
export function getMobileReleaseManifestUrl(): string {
  if (typeof window !== 'undefined') {
    return '';
  }

  return readServerRuntimeEnv('MOBILE_RELEASE_MANIFEST_URL');
}

/**
 * Sanitize a relative return path so SSO redirects can never target external origins
 * or protocol-relative URLs.
 */
export function sanitizeSsoRedirectPath(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') return '/';
  const trimmed = raw.trim();
  if (
    !trimmed.startsWith('/') ||
    trimmed.startsWith('//') ||
    trimmed.startsWith('/\\') ||
    /[\r\n]/.test(trimmed)
  ) {
    return '/';
  }
  return trimmed;
}

/**
 * Resolve the standalone Rauthy OIDC SSO login URL for Mini-Games users.
 * Targets `{apiUrl}/auth/rauthy` (matching `cnc-mini-games-api` / `cnc-blog-backend`),
 * passing a sanitized relative `redirect` path when non-root, and falls back cleanly
 * to `/login` when runtime API URL is not yet configured.
 */
export function getRuntimeSsoLoginUrl(redirectPath = '/'): string {
  const apiUrl = getRuntimeApiUrl();
  const safePath = sanitizeSsoRedirectPath(redirectPath);

  if (apiUrl) {
    return safePath !== '/'
      ? `${apiUrl}/auth/rauthy?redirect=${encodeURIComponent(safePath)}`
      : `${apiUrl}/auth/rauthy`;
  }

  return safePath !== '/'
    ? `/login?redirect=${encodeURIComponent(safePath)}`
    : '/login';
}

/**
 * Resolve the complete runtime configuration object dynamically on the server.
 */
export function getServerRuntimeConfig(): IRuntimeConfig {
  return {
    apiUrl: getRuntimeApiUrl(),
    appUrl: getRuntimeAppUrl(),
    ssoAccountUrl: readServerRuntimeEnv('SSO_ACCOUNT_URL'),
  };
}
