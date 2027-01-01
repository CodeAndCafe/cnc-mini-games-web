'use client';

import { Link } from '@tanstack/react-router';
import React, { useEffect, useState } from 'react';

import '@/styles/site-notice.css';

import {
  cacheRelease,
  formatMegabytes,
  isAndroid,
  isAppleMobile,
  markReleaseSeen,
  readCachedRelease,
  readSeenVersionCode,
  RELEASE_RECHECK_MS,
  type ReleaseNotice,
  shouldAnnounceRelease,
  toReleaseNotice,
} from '@/lib/site-notice/release-notice';

import { getMobileAppDataFn } from '@/server/loaders';

export interface ReleaseNoticeCardProps {
  /** False while a game is open, so the card never covers a board or its controls. */
  visible: boolean;
  isReleasePage: boolean;
}

export default function ReleaseNoticeCard({
  visible,
  isReleasePage,
}: ReleaseNoticeCardProps) {
  const [release, setRelease] = useState<ReleaseNotice | null>(null);

  useEffect(() => {
    const { userAgent, maxTouchPoints } = window.navigator;
    if (isAppleMobile(userAgent, maxTouchPoints)) return;
    let disposed = false;
    let lastCheckAt = 0;

    const check = async () => {
      const now = Date.now();
      if (document.hidden || now - lastCheckAt < RELEASE_RECHECK_MS) return;
      lastCheckAt = now;
      let latest = readCachedRelease(now);
      if (!latest) {
        try {
          const data = await getMobileAppDataFn();
          latest = toReleaseNotice(data.release);
          cacheRelease(latest, now);
        } catch {
          // Offline or the server is restarting: the next check tries again
          lastCheckAt = 0;
        }
      }
      if (disposed || !latest) return;
      if (shouldAnnounceRelease(latest, readSeenVersionCode(), now)) {
        setRelease(latest);
      }
    };

    void check();
    const handleVisible = () => void check();
    document.addEventListener('visibilitychange', handleVisible);
    return () => {
      disposed = true;
      document.removeEventListener('visibilitychange', handleVisible);
    };
  }, []);

  useEffect(() => {
    if (!isReleasePage || !release) return;
    // The download page already shows this version
    markReleaseSeen(release.versionCode);
    setRelease(null);
  }, [isReleasePage, release]);

  if (!visible || !release) return null;

  const close = () => {
    markReleaseSeen(release.versionCode);
    setRelease(null);
  };
  const onPhone = isAndroid(window.navigator.userAgent);

  return (
    <aside className="cnc-site-notice" aria-label="Thông báo của trang">
      <span className="cnc-site-notice__icon">
        <img src="/icon.png" alt="" width={40} height={40} />
      </span>
      <div>
        <p className="cnc-site-notice__title">Ứng dụng Android có bản mới</p>
        <p className="cnc-site-notice__meta">
          Phiên bản {release.versionName} · {formatMegabytes(release.sizeBytes)}
        </p>
        {release.highlight ? (
          <p className="cnc-site-notice__text">{release.highlight}</p>
        ) : null}
        <div className="cnc-site-notice__actions">
          {onPhone ? (
            <a
              className="cnc-site-notice__button"
              href={release.downloadUrl}
              onClick={close}
            >
              Tải về
            </a>
          ) : null}
          <Link
            to="/app"
            className={`cnc-site-notice__button ${
              onPhone ? 'cnc-site-notice__button--quiet' : ''
            }`}
            onClick={close}
          >
            {onPhone ? 'Có gì mới' : 'Xem bản mới'}
          </Link>
        </div>
      </div>
      <button
        type="button"
        className="cnc-site-notice__close"
        aria-label="Đóng thông báo"
        onClick={close}
      >
        <svg
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <path d="M18 6 6 18" />
          <path d="m6 6 12 12" />
        </svg>
      </button>
    </aside>
  );
}
