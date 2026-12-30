import {
  getInternalApiUrl,
  getMobileReleaseManifestUrl,
} from '@/lib/runtime-config';

export interface IMobileAppRelease {
  appName: string;
  packageId: string;
  versionName: string;
  versionCode: number;
  releaseDate: string;
  publishedAt: string;
  fileName: string;
  downloadUrl: string;
  latestUrl: string;
  manifestUrl: string;
  sizeBytes: number;
  sha256: string;
  signerSha256: string;
  minSdk: number;
  targetSdk: number;
  minAndroid: string;
  signingSchemes: string[];
  changelog: {
    vi: string[];
  };
}

export const ANDROID_RELEASE_BASE_URL =
  'https://s3.codeandcafe.com/cnc-blog/releases/android/mini-games';

export const ANDROID_RELEASE_MANIFEST_URL = `${ANDROID_RELEASE_BASE_URL}/latest.json`;

export const ANDROID_RELEASE_LATEST_APK_URL = `${ANDROID_RELEASE_BASE_URL}/cnc-mini-games-latest.apk`;

export const ANDROID_RELEASE_DEFAULT_APK_URL = `${ANDROID_RELEASE_BASE_URL}/cnc-mini-games-v1.0.4-release.apk`;

export const FALLBACK_MOBILE_RELEASE: IMobileAppRelease = {
  appName: 'Code & Cafe Mini-Games',
  packageId: 'com.codeandcafe.minigames',
  versionName: '1.0.4',
  versionCode: 5,
  releaseDate: '2026-12-30',
  publishedAt: '2026-12-30T07:48:21Z',
  fileName: 'cnc-mini-games-v1.0.4-release.apk',
  downloadUrl: ANDROID_RELEASE_DEFAULT_APK_URL,
  latestUrl: ANDROID_RELEASE_LATEST_APK_URL,
  manifestUrl: ANDROID_RELEASE_MANIFEST_URL,
  sizeBytes: 6_291_922,
  sha256: 'b5fb591ac46182063850a9050ae345256d50e1103e3705bbcbe09190e8cafa08',
  signerSha256:
    '6b48a12740a263cbd4002ba74d7b5562f179caa9fb4a87d0078b590d2252317f',
  minSdk: 26,
  targetSdk: 35,
  minAndroid: 'Android 8.0+',
  signingSchemes: ['v1', 'v2', 'v3'],
  changelog: {
    vi: [
      'Ra mắt tựa game thứ 7: Bầu Cua Tôm Cá 3D Studio-HD với 3 xúc xắc 3D, chạm kéo Nặn Bát chân thực, 3 chế độ chơi Tết (Tết Truyền Thống, Lễ Hội Nổ Hũ, Làm Cái Tranh Tài), Hũ Nổ Lì Xì Tam Bảo, 3 Thẻ Phép Tết, hỗ trợ 2-8 người chơi cùng 12 tài nguyên đồ họa .webp offline.',
      'Nâng cấp toàn diện Bảng Xếp Hạng & Bậc Hạng v2: ra mắt Bảng Vàng Tổng Arcade hợp nhất 7 tựa game theo Điểm Sức Mạnh, hệ thống 7 bậc hạng ELO từ Đồng đến Thách Đấu, lọc chế độ/tìm kiếm người chơi và hiển thị thứ hạng trực tiếp trong màn Tài khoản.',
      'Mở rộng Mèo Nổ Đại Chiến HD lên Party Pack 2-10 người chơi với bộ bài tự co giãn mượt mà trên điện thoại, đồng thời cân bằng lại 3 Boss cuối Gunny II (Vua Bom Mathias, Nữ Hoàng Băng Giá, Hắc Long Hủy Diệt) và hiển thị rõ ràng cơ chế Boss, hiệu ứng chiến trường, thanh trạng thái bất lợi cùng lý do mất máu/hạ gục chính xác (đóng gói offline trọn bộ 143 ảnh .webp).',
    ],
  },
};

export interface IMobileAppSeoMeta {
  title: string;
  description: string;
  keywords: string[];
}

export const MOBILE_APP_SEO_META: IMobileAppSeoMeta = {
  title: 'Tải Ứng Dụng Code & Cafe Mini-Games (Android APK)',
  description:
    'Tải bản phát hành Android APK chính thức mới nhất của Code & Cafe Mini-Games: chơi Ai Là Tỷ Phú?, Gunny II HD, UNO Đại Chiến HD, Mèo Nổ Đại Chiến HD, Đặt Boom Đại Chiến HD, Cờ Cá Ngựa HD và Bầu Cua Tôm Cá 3D với Bot AI ngoại tuyến, phòng Online thời gian thực và đồng bộ ELO cùng Web.',
  keywords: [
    'Code & Cafe Mini-Games',
    'tải Mini-Games APK',
    'Ai Là Tỷ Phú Android',
    'Gunny II HD APK',
    'UNO Đại Chiến HD Android',
    'Mèo Nổ Đại Chiến HD APK',
    'Đặt Boom Đại Chiến HD APK',
    'Cờ Cá Ngựa HD APK',
    'Bầu Cua Tôm Cá 3D APK',
    'Code & Cafe Android',
    'CNC SSO',
  ],
};

export function formatApkSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return '6.00 MB';
  }
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(2)} MB`;
}

function hasAsciiControlChar(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) {
      return true;
    }
  }
  return false;
}

export function isSafeHttpsUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed.startsWith('https://')) return false;
  if (hasAsciiControlChar(trimmed) || trimmed.includes('#')) {
    return false;
  }
  try {
    const parsed = new URL(trimmed);
    if (
      parsed.protocol !== 'https:' ||
      !parsed.hostname ||
      parsed.username ||
      parsed.password ||
      parsed.hash
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function normalizeSha256Hex(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const compact = raw.trim().replace(/:/g, '').toLowerCase();
  if (!/^[a-f0-9]{64}$/.test(compact)) {
    return null;
  }
  return compact;
}

function normalizeStringList(raw: unknown, fallback: string[]): string[] {
  if (!Array.isArray(raw)) return fallback;
  const cleaned = raw
    .filter((item): item is string => typeof item === 'string')
    .map((item) => item.trim())
    .filter(Boolean);
  return cleaned.length > 0 ? cleaned : fallback;
}

export function resolveMobileReleaseManifestUrl(): string {
  const configured = getMobileReleaseManifestUrl();
  if (isSafeHttpsUrl(configured)) {
    return configured.trim();
  }
  return ANDROID_RELEASE_MANIFEST_URL;
}

const MOBILE_RELEASE_FRESH_TTL_MS = 5 * 60_000;
const MOBILE_RELEASE_STALE_TTL_MS = 24 * 60 * 60_000;
const MOBILE_RELEASE_FETCH_TIMEOUT_MS = 1500;
const MOBILE_RELEASE_S3_HEDGE_DELAY_MS = 350;
export const MAX_MOBILE_RELEASE_BYTES = 64 * 1024;

async function readBoundedUtf8Text(
  res: Response,
  maxBytes: number,
): Promise<string | null> {
  const rawLength = res.headers.get('content-length');
  if (rawLength !== null) {
    const parsedLength = Number.parseInt(rawLength.trim(), 10);
    if (Number.isFinite(parsedLength) && parsedLength > maxBytes) {
      void res.body?.cancel();
      return null;
    }
  }

  if (res.body && typeof res.body.getReader === 'function') {
    const reader = res.body.getReader();
    const chunks: Uint8Array[] = [];
    let totalBytes = 0;
    try {
      let finished = false;
      while (!finished) {
        const { done, value } = await reader.read();
        if (done) {
          finished = true;
          break;
        }
        if (!value || value.byteLength === 0) continue;
        totalBytes += value.byteLength;
        if (totalBytes > maxBytes) {
          void reader.cancel();
          return null;
        }
        chunks.push(value);
      }
    } finally {
      reader.releaseLock();
    }

    const merged = new Uint8Array(totalBytes);
    let offset = 0;
    for (const chunk of chunks) {
      merged.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return new TextDecoder('utf-8').decode(merged);
  }

  const text = await res.text();
  if (new TextEncoder().encode(text).byteLength > maxBytes) {
    return null;
  }
  return text;
}

type MobileReleaseSource = 'api' | 's3';

interface IMobileReleaseCacheEntry {
  freshUntil: number;
  staleUntil: number;
  etag?: string;
  source?: MobileReleaseSource;
  manifestUrl: string;
  release: IMobileAppRelease;
}

let mobileReleaseCache: IMobileReleaseCacheEntry | null = null;
let inflightMobileReleaseRequest: Promise<IMobileAppRelease> | null = null;

/**
 * Reset in-memory mobile release cache (intended for unit tests).
 */
export function clearMobileReleaseCache(): void {
  mobileReleaseCache = null;
  inflightMobileReleaseRequest = null;
}

export function parseLiveManifestPayload(
  raw: Record<string, unknown>,
  manifestUrl = resolveMobileReleaseManifestUrl(),
): IMobileAppRelease {
  const versionName =
    typeof raw.versionName === 'string' && raw.versionName.trim()
      ? raw.versionName.trim()
      : FALLBACK_MOBILE_RELEASE.versionName;
  const versionCode =
    typeof raw.versionCode === 'number' &&
    Number.isFinite(raw.versionCode) &&
    raw.versionCode > 0
      ? Math.floor(raw.versionCode)
      : FALLBACK_MOBILE_RELEASE.versionCode;
  const sizeBytes =
    typeof raw.sizeBytes === 'number' &&
    Number.isFinite(raw.sizeBytes) &&
    raw.sizeBytes > 0
      ? Math.floor(raw.sizeBytes)
      : FALLBACK_MOBILE_RELEASE.sizeBytes;
  const sha256 =
    normalizeSha256Hex(raw.sha256) ?? FALLBACK_MOBILE_RELEASE.sha256;
  const signerSha256 =
    normalizeSha256Hex(raw.signerSha256) ??
    FALLBACK_MOBILE_RELEASE.signerSha256;
  const downloadUrl = isSafeHttpsUrl(raw.downloadUrl)
    ? raw.downloadUrl.trim()
    : FALLBACK_MOBILE_RELEASE.downloadUrl;
  const latestUrl = isSafeHttpsUrl(raw.latestUrl)
    ? raw.latestUrl.trim()
    : FALLBACK_MOBILE_RELEASE.latestUrl;
  const resolvedManifestUrl = isSafeHttpsUrl(raw.manifestUrl)
    ? raw.manifestUrl.trim()
    : manifestUrl;

  const rawChangelog =
    raw.changelog && typeof raw.changelog === 'object'
      ? (raw.changelog as Record<string, unknown>)
      : {};

  return {
    appName:
      typeof raw.appName === 'string' && raw.appName.trim()
        ? raw.appName.trim()
        : FALLBACK_MOBILE_RELEASE.appName,
    packageId:
      typeof raw.packageId === 'string' && raw.packageId.trim()
        ? raw.packageId.trim()
        : FALLBACK_MOBILE_RELEASE.packageId,
    versionName,
    versionCode,
    releaseDate:
      typeof raw.releaseDate === 'string' && raw.releaseDate.trim()
        ? raw.releaseDate.trim()
        : FALLBACK_MOBILE_RELEASE.releaseDate,
    publishedAt:
      typeof raw.publishedAt === 'string' && raw.publishedAt.trim()
        ? raw.publishedAt.trim()
        : FALLBACK_MOBILE_RELEASE.publishedAt,
    fileName:
      typeof raw.fileName === 'string' && raw.fileName.trim()
        ? raw.fileName.trim()
        : FALLBACK_MOBILE_RELEASE.fileName,
    downloadUrl,
    latestUrl,
    manifestUrl: resolvedManifestUrl,
    sizeBytes,
    sha256,
    signerSha256,
    minSdk:
      typeof raw.minSdk === 'number' && Number.isFinite(raw.minSdk)
        ? Math.floor(raw.minSdk)
        : FALLBACK_MOBILE_RELEASE.minSdk,
    targetSdk:
      typeof raw.targetSdk === 'number' && Number.isFinite(raw.targetSdk)
        ? Math.floor(raw.targetSdk)
        : FALLBACK_MOBILE_RELEASE.targetSdk,
    minAndroid:
      typeof raw.minAndroid === 'string' && raw.minAndroid.trim()
        ? raw.minAndroid.trim()
        : FALLBACK_MOBILE_RELEASE.minAndroid,
    signingSchemes: normalizeStringList(
      raw.signingSchemes,
      FALLBACK_MOBILE_RELEASE.signingSchemes,
    ),
    changelog: {
      vi: normalizeStringList(
        rawChangelog.vi,
        FALLBACK_MOBILE_RELEASE.changelog.vi,
      ),
    },
  };
}

type ManifestFetchOutcome =
  | { kind: 'not-modified'; etag?: string }
  | { kind: 'ok'; etag?: string; release: IMobileAppRelease }
  | { kind: 'error' };

async function fetchManifestFromSource(
  source: MobileReleaseSource,
  url: string,
  manifestUrl: string,
  existingEntry: IMobileReleaseCacheEntry | null,
  timeoutMs = MOBILE_RELEASE_FETCH_TIMEOUT_MS,
  externalSignal?: AbortSignal,
): Promise<ManifestFetchOutcome> {
  const controller = new AbortController();
  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      return { kind: 'error' };
    }
    externalSignal.addEventListener('abort', onExternalAbort, { once: true });
  }
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const headers: Record<string, string> = {
      Accept: 'application/json',
      'User-Agent': 'cnc-mini-games-web/1.0',
    };
    if (
      existingEntry?.etag &&
      existingEntry.source === source &&
      existingEntry.manifestUrl === manifestUrl
    ) {
      headers['If-None-Match'] = existingEntry.etag;
    }

    const res = await fetch(url, {
      method: 'GET',
      headers,
      cache: 'no-store',
      redirect: 'manual',
      signal: controller.signal,
    });

    const etag = res.headers.get('etag')?.trim() || undefined;
    if (res.status === 304 && existingEntry) {
      void res.body?.cancel();
      return {
        kind: 'not-modified',
        etag: etag || existingEntry.etag,
      };
    }

    if (
      res.type === 'opaqueredirect' ||
      (res.status >= 300 && res.status < 400) ||
      !res.ok
    ) {
      void res.body?.cancel();
      return { kind: 'error' };
    }

    const bodyText = await readBoundedUtf8Text(res, MAX_MOBILE_RELEASE_BYTES);
    if (!bodyText || !bodyText.trim()) {
      return { kind: 'error' };
    }

    const raw = JSON.parse(bodyText) as Record<string, unknown> | null;
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return { kind: 'error' };
    }

    return {
      kind: 'ok',
      etag,
      release: parseLiveManifestPayload(raw, manifestUrl),
    };
  } catch {
    return { kind: 'error' };
  } finally {
    clearTimeout(timeoutId);
    externalSignal?.removeEventListener('abort', onExternalAbort);
  }
}

function commitManifestOutcome(
  source: MobileReleaseSource,
  manifestUrl: string,
  outcome: ManifestFetchOutcome,
  existingEntry: IMobileReleaseCacheEntry | null,
): IMobileAppRelease | null {
  if (outcome.kind === 'not-modified' && existingEntry) {
    const now = Date.now();
    mobileReleaseCache = {
      freshUntil: now + MOBILE_RELEASE_FRESH_TTL_MS,
      staleUntil: now + MOBILE_RELEASE_STALE_TTL_MS,
      etag: outcome.etag || existingEntry.etag,
      source,
      manifestUrl,
      release: existingEntry.release,
    };
    return existingEntry.release;
  }
  if (outcome.kind === 'ok') {
    const now = Date.now();
    mobileReleaseCache = {
      freshUntil: now + MOBILE_RELEASE_FRESH_TTL_MS,
      staleUntil: now + MOBILE_RELEASE_STALE_TTL_MS,
      etag: outcome.etag,
      source,
      manifestUrl,
      release: outcome.release,
    };
    return outcome.release;
  }
  return null;
}

export interface IFetchMobileReleaseOptions {
  apiBaseUrl?: string;
  manifestUrl?: string;
  timeoutMs?: number;
  hedgeDelayMs?: number;
}

async function revalidateMobileReleaseServer(
  existingEntry: IMobileReleaseCacheEntry | null,
  options?: IFetchMobileReleaseOptions,
): Promise<IMobileAppRelease> {
  const apiUrl = (options?.apiBaseUrl ?? getInternalApiUrl())
    .trim()
    .replace(/\/+$/, '');
  const manifestUrl =
    options?.manifestUrl && isSafeHttpsUrl(options.manifestUrl)
      ? options.manifestUrl.trim()
      : resolveMobileReleaseManifestUrl();
  const timeoutMs = options?.timeoutMs ?? MOBILE_RELEASE_FETCH_TIMEOUT_MS;
  const hedgeDelayMs =
    options?.hedgeDelayMs ?? MOBILE_RELEASE_S3_HEDGE_DELAY_MS;

  const fallbackRelease: IMobileAppRelease =
    manifestUrl === FALLBACK_MOBILE_RELEASE.manifestUrl
      ? FALLBACK_MOBILE_RELEASE
      : { ...FALLBACK_MOBILE_RELEASE, manifestUrl };

  if (!apiUrl) {
    const s3Outcome = await fetchManifestFromSource(
      's3',
      manifestUrl,
      manifestUrl,
      existingEntry,
      timeoutMs,
    );
    const committed = commitManifestOutcome(
      's3',
      manifestUrl,
      s3Outcome,
      existingEntry,
    );
    if (committed) return committed;
    if (
      existingEntry &&
      existingEntry.manifestUrl === manifestUrl &&
      Date.now() < existingEntry.staleUntil
    ) {
      return existingEntry.release;
    }
    return fallbackRelease;
  }

  // Hedged non-serial fetch: hit internal/public API first; if API errors quickly
  // or takes longer than hedgeDelayMs, start S3 in parallel so worst-case latency
  // stays bounded by a single timeout window instead of 2x serial timeouts.
  const raceController = new AbortController();
  const resolved = await new Promise<IMobileAppRelease | null>((resolve) => {
    let settled = false;
    let remaining = 2;
    let s3Started = false;
    let hedgeTimer: ReturnType<typeof setTimeout> | null = null;

    const finish = (release: IMobileAppRelease | null) => {
      if (settled) return;
      settled = true;
      if (hedgeTimer !== null) {
        clearTimeout(hedgeTimer);
        hedgeTimer = null;
      }
      raceController.abort();
      resolve(release);
    };

    const startS3 = () => {
      if (s3Started || settled) return;
      s3Started = true;
      if (hedgeTimer !== null) {
        clearTimeout(hedgeTimer);
        hedgeTimer = null;
      }
      void fetchManifestFromSource(
        's3',
        manifestUrl,
        manifestUrl,
        existingEntry,
        timeoutMs,
        raceController.signal,
      ).then((outcome) => {
        const committed = commitManifestOutcome(
          's3',
          manifestUrl,
          outcome,
          existingEntry,
        );
        if (committed) {
          finish(committed);
          return;
        }
        remaining -= 1;
        if (remaining <= 0) {
          finish(null);
        }
      });
    };

    hedgeTimer = setTimeout(startS3, hedgeDelayMs);

    void fetchManifestFromSource(
      'api',
      `${apiUrl}/api/mobile-app/release`,
      manifestUrl,
      existingEntry,
      timeoutMs,
      raceController.signal,
    ).then((outcome) => {
      const committed = commitManifestOutcome(
        'api',
        manifestUrl,
        outcome,
        existingEntry,
      );
      if (committed) {
        finish(committed);
        return;
      }
      remaining -= 1;
      if (!s3Started) {
        startS3();
      } else if (remaining <= 0) {
        finish(null);
      }
    });
  });

  if (resolved) {
    return resolved;
  }
  if (
    existingEntry &&
    existingEntry.manifestUrl === manifestUrl &&
    Date.now() < existingEntry.staleUntil
  ) {
    return existingEntry.release;
  }
  return fallbackRelease;
}

/**
 * Fetch the live Android release manifest from the Mini-Games API hedged with
 * SeaweedFS S3 using an in-memory SWR cache with ETag revalidation and fallback
 * to `FALLBACK_MOBILE_RELEASE`.
 */
export async function fetchLatestMobileReleaseServer(
  options?: IFetchMobileReleaseOptions,
): Promise<IMobileAppRelease> {
  const manifestUrl =
    options?.manifestUrl && isSafeHttpsUrl(options.manifestUrl)
      ? options.manifestUrl.trim()
      : resolveMobileReleaseManifestUrl();
  const now = Date.now();

  if (mobileReleaseCache && mobileReleaseCache.manifestUrl === manifestUrl) {
    if (now < mobileReleaseCache.freshUntil) {
      return mobileReleaseCache.release;
    }
    if (now < mobileReleaseCache.staleUntil) {
      const staleRelease = mobileReleaseCache.release;
      if (!inflightMobileReleaseRequest) {
        inflightMobileReleaseRequest = revalidateMobileReleaseServer(
          mobileReleaseCache,
          options,
        )
          .catch(() => staleRelease)
          .finally(() => {
            inflightMobileReleaseRequest = null;
          });
      }
      return staleRelease;
    }
  }

  if (inflightMobileReleaseRequest) {
    return inflightMobileReleaseRequest;
  }

  const promise = revalidateMobileReleaseServer(
    mobileReleaseCache,
    options,
  ).finally(() => {
    inflightMobileReleaseRequest = null;
  });
  inflightMobileReleaseRequest = promise;
  return promise;
}
