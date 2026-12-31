import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, it } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

import {
  type IMobileAppRelease,
  ANDROID_RELEASE_DEFAULT_APK_URL,
  ANDROID_RELEASE_LATEST_APK_URL,
  ANDROID_RELEASE_MANIFEST_URL,
  clearMobileReleaseCache,
  FALLBACK_MOBILE_RELEASE,
  fetchLatestMobileReleaseServer,
  formatApkSize,
  isSafeHttpsUrl,
  MAX_MOBILE_RELEASE_BYTES,
  normalizeSha256Hex,
  parseLiveManifestPayload,
  resolveMobileReleaseManifestUrl,
} from '@/lib/mobile-app/release';
import {
  buildBreadcrumbJsonLd,
  buildMobileAppJsonLd,
} from '@/lib/seo/jsonld-app';
import { InitialAuthProvider } from '@/hooks/useAuthViewer';

import MobileAppClient from '@/components/pages/MobileAppClient';
import { serializeJsonLd } from '@/components/seo/JsonLd';

const ORIGINAL_FETCH = globalThis.fetch;
const ORIGINAL_MANIFEST_ENV = process.env.MOBILE_RELEASE_MANIFEST_URL;

const VALID_SHA =
  '1111111111111111111111111111111111111111111111111111111111111111';
const VALID_SIGNER =
  '2222222222222222222222222222222222222222222222222222222222222222';
const VALID_SIGNER_COLON =
  '22:22:22:22:22:22:22:22:22:22:22:22:22:22:22:22:22:22:22:22:22:22:22:22:22:22:22:22:22:22:22:22';

function buildManifestJson(overrides: Record<string, unknown> = {}) {
  return {
    appName: 'Code & Cafe Mini-Games',
    packageId: 'com.codeandcafe.minigames',
    versionName: '1.2.0',
    versionCode: 9,
    releaseDate: '2026-12-30',
    publishedAt: '2026-12-30T08:00:00Z',
    fileName: 'cnc-mini-games-v1.2.0-release.apk',
    downloadUrl:
      'https://s3.codeandcafe.com/cnc-blog/releases/android/mini-games/cnc-mini-games-v1.2.0-release.apk',
    latestUrl: ANDROID_RELEASE_LATEST_APK_URL,
    manifestUrl: ANDROID_RELEASE_MANIFEST_URL,
    sizeBytes: 4_012_345,
    sha256: VALID_SHA,
    signerSha256: VALID_SIGNER_COLON,
    minSdk: 26,
    targetSdk: 35,
    minAndroid: 'Android 8.0+',
    signingSchemes: ['v1', 'v2', 'v3'],
    changelog: {
      vi: ['Cai tien phong cho va dong bo SSE.'],
    },
    ...overrides,
  };
}

afterEach(() => {
  globalThis.fetch = ORIGINAL_FETCH;
  clearMobileReleaseCache();
  if (ORIGINAL_MANIFEST_ENV === undefined) {
    delete process.env.MOBILE_RELEASE_MANIFEST_URL;
  } else {
    process.env.MOBILE_RELEASE_MANIFEST_URL = ORIGINAL_MANIFEST_ENV;
  }
});

describe('Mobile App Release Manifest Parsing & Utilities', () => {
  it('formats APK sizes and normalizes SHA-256 hex (plain and colon-separated)', () => {
    assert.equal(formatApkSize(3_886_368), '3.71 MB');
    assert.equal(formatApkSize(10_408_081), '9.93 MB');
    assert.equal(formatApkSize(0), '9.93 MB');
    assert.equal(formatApkSize(Number.NaN), '9.93 MB');
    assert.equal(normalizeSha256Hex(VALID_SHA.toUpperCase()), VALID_SHA);
    assert.equal(normalizeSha256Hex(VALID_SIGNER_COLON), VALID_SIGNER);
    assert.equal(normalizeSha256Hex('not-a-sha'), null);
    assert.equal(FALLBACK_MOBILE_RELEASE.versionName, '1.0.17');
    assert.equal(FALLBACK_MOBILE_RELEASE.versionCode, 18);
    assert.equal(FALLBACK_MOBILE_RELEASE.sizeBytes, 10_408_081);
    assert.equal(
      FALLBACK_MOBILE_RELEASE.sha256,
      '6b4b2dcb3b7adbd37fd48d3c8fcc47c20ecd3c61919cc11d3c2a5ff2e84d677b',
    );
    assert.equal(
      FALLBACK_MOBILE_RELEASE.signerSha256,
      '6b48a12740a263cbd4002ba74d7b5562f179caa9fb4a87d0078b590d2252317f',
    );
  });

  it('parses valid live manifests and rejects unsafe non-HTTPS URLs or invalid hashes', () => {
    const parsed = parseLiveManifestPayload(buildManifestJson());
    assert.equal(parsed.versionName, '1.2.0');
    assert.equal(parsed.versionCode, 9);
    assert.equal(parsed.sizeBytes, 4_012_345);
    assert.equal(parsed.sha256, VALID_SHA);
    assert.equal(parsed.signerSha256, VALID_SIGNER);
    assert.deepEqual(parsed.changelog.vi, [
      'Cai tien phong cho va dong bo SSE.',
    ]);

    const sanitized = parseLiveManifestPayload({
      versionName: '   ',
      versionCode: -5,
      sizeBytes: 0,
      sha256: 'bad',
      signerSha256: 'bad',
      downloadUrl: 'javascript:alert(1)',
      latestUrl: 'http://insecure.example.com/a.apk',
      manifestUrl: 'http://insecure.example.com/latest.json',
      changelog: { vi: [] },
    });
    assert.equal(sanitized.versionName, FALLBACK_MOBILE_RELEASE.versionName);
    assert.equal(sanitized.versionCode, FALLBACK_MOBILE_RELEASE.versionCode);
    assert.equal(sanitized.sizeBytes, FALLBACK_MOBILE_RELEASE.sizeBytes);
    assert.equal(sanitized.sha256, FALLBACK_MOBILE_RELEASE.sha256);
    assert.equal(sanitized.signerSha256, FALLBACK_MOBILE_RELEASE.signerSha256);
    assert.equal(sanitized.downloadUrl, ANDROID_RELEASE_DEFAULT_APK_URL);
    assert.equal(sanitized.latestUrl, ANDROID_RELEASE_LATEST_APK_URL);
    assert.equal(sanitized.manifestUrl, ANDROID_RELEASE_MANIFEST_URL);
    assert.deepEqual(
      sanitized.changelog.vi,
      FALLBACK_MOBILE_RELEASE.changelog.vi,
    );
  });

  it('resolves runtime MOBILE_RELEASE_MANIFEST_URL override only for valid HTTPS URLs', () => {
    delete process.env.MOBILE_RELEASE_MANIFEST_URL;
    assert.equal(
      resolveMobileReleaseManifestUrl(),
      ANDROID_RELEASE_MANIFEST_URL,
    );

    process.env.MOBILE_RELEASE_MANIFEST_URL =
      'https://s3.codeandcafe.com/custom/releases/android/latest.json';
    assert.equal(
      resolveMobileReleaseManifestUrl(),
      'https://s3.codeandcafe.com/custom/releases/android/latest.json',
    );

    process.env.MOBILE_RELEASE_MANIFEST_URL = 'http://unsafe.local/latest.json';
    assert.equal(
      resolveMobileReleaseManifestUrl(),
      ANDROID_RELEASE_MANIFEST_URL,
    );
  });

  it('rejects credentialed, fragment, control-char, and non-HTTPS URLs', () => {
    assert.equal(isSafeHttpsUrl(ANDROID_RELEASE_MANIFEST_URL), true);
    assert.equal(
      isSafeHttpsUrl('https://user:pass@s3.codeandcafe.com/latest.json'),
      false,
    );
    assert.equal(
      isSafeHttpsUrl('https://user@s3.codeandcafe.com/latest.json'),
      false,
    );
    assert.equal(
      isSafeHttpsUrl('https://s3.codeandcafe.com/latest.json#frag'),
      false,
    );
    assert.equal(
      isSafeHttpsUrl('https://s3.codeandcafe.com/latest.json#'),
      false,
    );
    assert.equal(
      isSafeHttpsUrl('https://s3.codeandcafe.com/latest.json\r\nX-Test: 1'),
      false,
    );
    assert.equal(
      isSafeHttpsUrl('https://s3.codeandcafe.com/latest\x00.json'),
      false,
    );
    assert.equal(isSafeHttpsUrl('https://'), false);
    assert.equal(
      isSafeHttpsUrl('http://s3.codeandcafe.com/latest.json'),
      false,
    );
  });
});

describe('Server Hedged Fetch, SWR Cache & ETag 304 Handling', () => {
  it('fetches from primary API and serves subsequent calls from in-memory cache', async () => {
    let fetchCalls = 0;
    globalThis.fetch = (async (input: string | URL | Request) => {
      fetchCalls += 1;
      const url = String(input);
      assert.equal(url, 'https://api-test.example.com/api/mobile-app/release');
      return new Response(JSON.stringify(buildManifestJson()), {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          ETag: '"etag-v1"',
        },
      });
    }) as typeof fetch;

    const first = await fetchLatestMobileReleaseServer({
      apiBaseUrl: 'https://api-test.example.com',
      hedgeDelayMs: 500,
    });
    const second = await fetchLatestMobileReleaseServer({
      apiBaseUrl: 'https://api-test.example.com',
      hedgeDelayMs: 500,
    });

    assert.equal(first.versionName, '1.2.0');
    assert.equal(second.versionName, '1.2.0');
    assert.equal(fetchCalls, 1);
  });

  it('hedges immediately to S3 manifest when API returns 404', async () => {
    const requestedUrls: string[] = [];
    globalThis.fetch = (async (input: string | URL | Request) => {
      const url = String(input);
      requestedUrls.push(url);
      if (url.includes('/api/mobile-app/release')) {
        return new Response('Not Found', { status: 404 });
      }
      return new Response(
        JSON.stringify(buildManifestJson({ versionName: '1.2.2' })),
        {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        },
      );
    }) as typeof fetch;

    const release = await fetchLatestMobileReleaseServer({
      apiBaseUrl: 'https://api-test.example.com',
      hedgeDelayMs: 500,
    });

    assert.equal(release.versionName, '1.2.2');
    assert.deepEqual(requestedUrls, [
      'https://api-test.example.com/api/mobile-app/release',
      ANDROID_RELEASE_MANIFEST_URL,
    ]);
  });

  it('hedges to S3 when API is slow and completes before timeout', async () => {
    const requestedUrls: string[] = [];
    globalThis.fetch = (async (
      input: string | URL | Request,
      init?: RequestInit,
    ) => {
      const url = String(input);
      requestedUrls.push(url);
      if (url.includes('/api/mobile-app/release')) {
        return new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            reject(new Error('aborted'));
          });
        });
      }
      return new Response(
        JSON.stringify(buildManifestJson({ versionName: '1.0.3' })),
        {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        },
      );
    }) as typeof fetch;

    const release = await fetchLatestMobileReleaseServer({
      apiBaseUrl: 'https://api-test.example.com',
      hedgeDelayMs: 25,
      timeoutMs: 400,
    });

    assert.equal(release.versionName, '1.0.3');
    assert.ok(requestedUrls.includes(ANDROID_RELEASE_MANIFEST_URL));
  });

  it('handles ETag 304 Not Modified cleanly on revalidation', async () => {
    let callCount = 0;
    let observedIfNoneMatch: string | null = null;
    const origNow = Date.now;
    let fakeNow = origNow();
    Date.now = () => fakeNow;

    try {
      globalThis.fetch = (async (
        _input: string | URL | Request,
        init?: RequestInit,
      ) => {
        callCount += 1;
        const headers = new Headers(init?.headers);
        if (callCount === 1) {
          return new Response(
            JSON.stringify(buildManifestJson({ versionName: '1.0.4' })),
            {
              status: 200,
              headers: {
                'Content-Type': 'application/json',
                ETag: '"rel-104"',
              },
            },
          );
        }
        observedIfNoneMatch = headers.get('if-none-match');
        return new Response(null, {
          status: 304,
          headers: { ETag: '"rel-104"' },
        });
      }) as typeof fetch;

      const first = await fetchLatestMobileReleaseServer({ apiBaseUrl: '' });
      assert.equal(first.versionName, '1.0.4');

      // Advance past stale TTL (25h) to force synchronous revalidation
      fakeNow += 25 * 60 * 60 * 1000;
      const second = await fetchLatestMobileReleaseServer({ apiBaseUrl: '' });
      assert.equal(second.versionName, '1.0.4');
      assert.equal(observedIfNoneMatch, '"rel-104"');
      assert.equal(callCount, 2);
    } finally {
      Date.now = origNow;
    }
  });

  it('falls back cleanly to FALLBACK_MOBILE_RELEASE when both API and S3 fail', async () => {
    globalThis.fetch = (async () => {
      throw new Error('network down');
    }) as typeof fetch;

    const release = await fetchLatestMobileReleaseServer({
      apiBaseUrl: 'https://api-test.example.com',
      hedgeDelayMs: 10,
      timeoutMs: 100,
    });

    assert.equal(release.packageId, FALLBACK_MOBILE_RELEASE.packageId);
    assert.equal(release.downloadUrl, FALLBACK_MOBILE_RELEASE.downloadUrl);
    assert.equal(release.latestUrl, FALLBACK_MOBILE_RELEASE.latestUrl);
  });

  it('enforces redirect: manual and rejects HTTP 302 redirects without following', async () => {
    const observedRedirects: Array<RequestRedirect | undefined> = [];
    globalThis.fetch = (async (
      input: string | URL | Request,
      init?: RequestInit,
    ) => {
      observedRedirects.push(init?.redirect);
      const url = String(input);
      if (url.includes('/api/mobile-app/release')) {
        return new Response(null, {
          status: 302,
          headers: { Location: 'http://169.254.169.254/latest/meta-data/' },
        });
      }
      return new Response(
        JSON.stringify(buildManifestJson({ versionName: '1.0.13' })),
        {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        },
      );
    }) as typeof fetch;

    const release = await fetchLatestMobileReleaseServer({
      apiBaseUrl: 'https://api-test.example.com',
      hedgeDelayMs: 500,
    });

    assert.equal(release.versionName, '1.0.13');
    assert.deepEqual(observedRedirects, ['manual', 'manual']);
  });

  it('rejects oversized manifest responses exceeding 64 KiB via header or streamed body', async () => {
    const oversizedPayload = JSON.stringify(
      buildManifestJson({
        versionName: '9.9.9',
        changelog: { vi: ['x'.repeat(MAX_MOBILE_RELEASE_BYTES + 1024)] },
      }),
    );

    // Case 1: oversized Content-Length header
    globalThis.fetch = (async () => {
      return new Response(oversizedPayload, {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': String(Buffer.byteLength(oversizedPayload, 'utf8')),
        },
      });
    }) as typeof fetch;

    const fromHeaderReject = await fetchLatestMobileReleaseServer({
      apiBaseUrl: '',
    });
    assert.equal(
      fromHeaderReject.versionName,
      FALLBACK_MOBILE_RELEASE.versionName,
    );

    clearMobileReleaseCache();

    // Case 2: chunked streamed response with no Content-Length header
    globalThis.fetch = (async () => {
      const encoder = new TextEncoder();
      const bytes = encoder.encode(oversizedPayload);
      const stream = new ReadableStream<Uint8Array>({
        start(controller) {
          const mid = Math.floor(bytes.byteLength / 2);
          controller.enqueue(bytes.subarray(0, mid));
          controller.enqueue(bytes.subarray(mid));
          controller.close();
        },
      });
      return new Response(stream, {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }) as typeof fetch;

    const fromStreamReject = await fetchLatestMobileReleaseServer({
      apiBaseUrl: '',
    });
    assert.equal(
      fromStreamReject.versionName,
      FALLBACK_MOBILE_RELEASE.versionName,
    );
  });
});

describe('MobileAppClient SSR, JSON-LD & Repository Invariants', () => {
  it('renders MobileAppClient SSR markup with APK specs, QR code, SHA-256, public-only games for guests, and all 12 games when signed in', () => {
    const mockRelease: IMobileAppRelease = {
      ...FALLBACK_MOBILE_RELEASE,
      versionName: '1.0.13',
      versionCode: 14,
      sizeBytes: 8_521_163,
      sha256: VALID_SHA,
      signerSha256: VALID_SIGNER,
    };

    const guestHtml = renderToStaticMarkup(
      React.createElement(MobileAppClient, { release: mockRelease }),
    );

    assert.ok(guestHtml.includes('Code &amp; Cafe Mini-Games'));
    assert.ok(guestHtml.includes('Tải APK v1.0.13'));
    assert.ok(guestHtml.includes('8.13 MB'));
    assert.ok(guestHtml.includes('com.codeandcafe.minigames'));
    assert.ok(guestHtml.includes(VALID_SHA));
    assert.ok(guestHtml.includes('/brand/app-apk-qr.svg'));
    assert.ok(
      guestHtml.includes('Mã QR tải trực tiếp Code &amp; Cafe Mini-Games'),
    );
    assert.ok(guestHtml.includes('159 tài nguyên'));
    assert.ok(guestHtml.includes(ANDROID_RELEASE_DEFAULT_APK_URL));
    assert.ok(guestHtml.includes(ANDROID_RELEASE_LATEST_APK_URL));
    assert.ok(guestHtml.includes(ANDROID_RELEASE_MANIFEST_URL));
    assert.ok(guestHtml.includes('Cờ Vua'));
    assert.ok(guestHtml.includes('Cờ Tướng'));
    assert.ok(guestHtml.includes('Cờ Domino'));
    assert.ok(guestHtml.includes('Cờ Vây'));
    assert.ok(guestHtml.includes('Cờ Cá Ngựa HD'));
    assert.equal(guestHtml.includes('Ai Là Tỷ Phú?'), false);
    assert.equal(guestHtml.includes('Gunny II'), false);
    assert.equal(guestHtml.includes('UNO Đại Chiến HD'), false);
    assert.equal(guestHtml.includes('Mèo Nổ Đại Chiến HD'), false);
    assert.equal(guestHtml.includes('Đặt Boom Đại Chiến HD'), false);
    assert.equal(guestHtml.includes('Bầu Cua Tôm Cá 3D'), false);
    assert.equal(guestHtml.includes('Vườn Mây'), false);
    assert.ok(guestHtml.includes('id="install-guide"'));

    const memberHtml = renderToStaticMarkup(
      React.createElement(
        InitialAuthProvider,
        {
          value: {
            isAuthenticated: true,
            userId: '01950000-0000-7000-8000-000000000001',
            username: 'member1',
          },
        },
        React.createElement(MobileAppClient, { release: mockRelease }),
      ),
    );
    assert.ok(memberHtml.includes('Ai Là Tỷ Phú?'));
    assert.ok(memberHtml.includes('Gunny II: Huyền Thoại Gà'));
    assert.ok(memberHtml.includes('UNO Đại Chiến HD'));
    assert.ok(memberHtml.includes('Mèo Nổ Đại Chiến HD'));
    assert.ok(memberHtml.includes('Đặt Boom Đại Chiến HD'));
    assert.ok(memberHtml.includes('Cờ Cá Ngựa HD'));
    assert.ok(memberHtml.includes('Bầu Cua Tôm Cá 3D'));
    assert.ok(memberHtml.includes('Vườn Mây'));
  });

  it('builds valid SoftwareApplication & BreadcrumbList JSON-LD and escapes script chars', () => {
    const appLd = buildMobileAppJsonLd(
      'https://mini-games.codeandcafe.com/',
      FALLBACK_MOBILE_RELEASE,
    );
    assert.equal(appLd['@type'], 'SoftwareApplication');
    assert.equal(appLd.applicationCategory, 'GameApplication');
    assert.equal(appLd.url, 'https://mini-games.codeandcafe.com/app');
    assert.equal(appLd.downloadUrl, FALLBACK_MOBILE_RELEASE.downloadUrl);

    const crumbLd = buildBreadcrumbJsonLd([
      { name: 'Trang chủ', url: 'https://mini-games.codeandcafe.com/' },
      {
        name: 'Ứng dụng Android',
        url: 'https://mini-games.codeandcafe.com/app',
      },
    ]);
    assert.equal(crumbLd['@type'], 'BreadcrumbList');

    const serialized = serializeJsonLd({ note: '</script>&test' });
    assert.equal(serialized.includes('</script>'), false);
    assert.ok(serialized.includes('\\u003c/script\\u003e\\u0026test'));
  });

  it('enforces <= 900 lines, zero em/en-dashes, and QR SVG presence across mobile download files', () => {
    const ownedFiles = [
      'src/lib/mobile-app/release.ts',
      'src/lib/seo/jsonld-app.ts',
      'src/components/seo/JsonLd.tsx',
      'src/components/pages/MobileAppClient.tsx',
      'src/components/pages/MobilePhonePreview.tsx',
      'src/routes/app.tsx',
      'src/routes/download.tsx',
      'src/styles/app-page.css',
      'src/components/ArcadeShellLayout.tsx',
      'src/server/loaders.ts',
      'src/lib/runtime-config.ts',
    ];

    for (const rel of ownedFiles) {
      const fullPath = path.resolve(process.cwd(), rel);
      const raw = fs.readFileSync(fullPath, 'utf8');
      const lineCount = raw.split(/\r?\n/).length;
      assert.ok(
        lineCount <= 900,
        `${rel} has ${lineCount} lines (must be <= 900)`,
      );
      assert.equal(
        raw.includes('\u2014') || raw.includes('\u2013'),
        false,
        `${rel} must not contain Unicode em-dash or en-dash`,
      );
    }

    const qrPath = path.resolve(process.cwd(), 'public/brand/app-apk-qr.svg');
    assert.equal(fs.existsSync(qrPath), true, 'QR SVG asset must exist');
    const qrRaw = fs.readFileSync(qrPath, 'utf8');
    assert.ok(qrRaw.includes('<svg'));
  });
});
