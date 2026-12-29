import handler, { createServerEntry } from '@tanstack/react-start/server-entry';

import {
  COMPRESSION_MIN_BYTES,
  createCompressionTransformStream,
  isCompressibleContentType,
  negotiateAcceptEncoding,
} from '@/server/http-compression';
import {
  buildDocumentCsp,
  COOP_HEADER_VALUE,
  createHtmlNonceTransformStream,
  generateCspNonce,
  HSTS_HEADER_VALUE,
  isHttpsRequest,
  NON_HTML_CSP_VALUE,
  XFO_HEADER_VALUE,
} from '@/server/security-headers';

const NOINDEX_EXACT = new Set(['/runtime-env.js', '/api/health', '/login']);
const NOINDEX_PREFIXES = ['/api/', '/auth/'];

function shouldSetNoIndex(normalizedPath: string): boolean {
  if (NOINDEX_EXACT.has(normalizedPath)) return true;
  return NOINDEX_PREFIXES.some((prefix) => normalizedPath.startsWith(prefix));
}

function mergeVaryTokens(headers: Headers, tokens: string[]): void {
  const existing = headers.get('Vary') || '';
  const parts = existing
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
  const seen = new Set(parts.map((item) => item.toLowerCase()));
  for (const token of tokens) {
    if (!seen.has(token.toLowerCase())) {
      parts.push(token);
      seen.add(token.toLowerCase());
    }
  }
  if (parts.length > 0) {
    headers.set('Vary', parts.join(', '));
  }
}

function withSecurityHeaders(
  response: Response,
  normalizedPath: string,
  request: Request,
  url: URL,
): Response {
  const headers = new Headers(response.headers);
  headers.set('Strict-Transport-Security', HSTS_HEADER_VALUE);
  headers.set('Cross-Origin-Opener-Policy', COOP_HEADER_VALUE);
  headers.set('X-Frame-Options', XFO_HEADER_VALUE);
  headers.set('X-Content-Type-Options', 'nosniff');
  if (!headers.has('Referrer-Policy')) {
    headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  }
  if (response.status >= 400 || shouldSetNoIndex(normalizedPath)) {
    headers.set('X-Robots-Tag', 'noindex, nofollow');
  }

  const contentType = (headers.get('content-type') || '').toLowerCase();
  const isHtml = contentType.includes('text/html');
  const isNoBodyStatus = response.status === 304 || response.status === 204;

  let body: BodyInit | null = response.body;
  if (!isNoBodyStatus) {
    if (isHtml) {
      const nonce = generateCspNonce();
      const isHttps = isHttpsRequest(request, url);
      headers.set(
        'Content-Security-Policy',
        buildDocumentCsp({ nonce, isHttps }),
      );
      if (!headers.has('content-encoding')) {
        if (request.method === 'HEAD') {
          headers.delete('content-length');
        } else if (response.body) {
          headers.delete('content-length');
          body = response.body.pipeThrough(
            createHtmlNonceTransformStream(nonce),
          );
        }
      }
    } else if (!headers.has('content-security-policy')) {
      headers.set('Content-Security-Policy', NON_HTML_CSP_VALUE);
    }

    if (
      !headers.has('content-encoding') &&
      isCompressibleContentType(contentType)
    ) {
      mergeVaryTokens(headers, ['Accept-Encoding']);
      const rawLength = headers.get('content-length');
      const knownLength = rawLength ? Number.parseInt(rawLength, 10) : NaN;
      const meetsMinSize =
        !Number.isFinite(knownLength) || knownLength >= COMPRESSION_MIN_BYTES;

      if (
        meetsMinSize &&
        request.method !== 'HEAD' &&
        body instanceof ReadableStream
      ) {
        const encoding = negotiateAcceptEncoding(
          request.headers.get('accept-encoding'),
        );
        if (encoding !== 'identity') {
          headers.set('Content-Encoding', encoding);
          headers.delete('content-length');
          body = body.pipeThrough(createCompressionTransformStream(encoding));
        }
      }
    }
  }

  return new Response(body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export default createServerEntry({
  async fetch(request, opts) {
    const url = new URL(request.url);
    const normalizedPath =
      url.pathname.toLowerCase().replace(/\/+$/, '') || '/';
    const response = await handler.fetch(request, opts);
    return withSecurityHeaders(response, normalizedPath, request, url);
  },
});
