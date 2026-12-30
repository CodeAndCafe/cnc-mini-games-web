'use client';

import { Maximize2, Minimize2 } from 'lucide-react';
import React, { memo, useCallback, useEffect, useState } from 'react';

export interface ArenaFullscreenButtonProps {
  className?: string;
  showLabel?: boolean;
  labelClassName?: string;
}

/**
 * 1-tap Focus / Fullscreen Arena toggle shared across all 7 games.
 * Attempts native browser Fullscreen API and always syncs `data-arcade-focus="on"`
 * on `<html>` so short/mobile/embedded viewports immediately hide site chrome
 * and expand the game stage to full `100dvh`.
 */
export const ArenaFullscreenButton = memo(function ArenaFullscreenButton({
  className,
  showLabel = false,
  labelClassName = 'hidden md:inline',
}: ArenaFullscreenButtonProps) {
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    const syncNative = () => {
      if (typeof document === 'undefined') return;
      const isNativeFs = Boolean(document.fullscreenElement);
      if (!isNativeFs && document.documentElement.dataset.arcadeFsNative === '1') {
        delete document.documentElement.dataset.arcadeFsNative;
        delete document.documentElement.dataset.arcadeFocus;
        setFocused(false);
      }
    };
    document.addEventListener('fullscreenchange', syncNative);
    return () => {
      document.removeEventListener('fullscreenchange', syncNative);
      if (typeof document !== 'undefined') {
        delete document.documentElement.dataset.arcadeFocus;
        delete document.documentElement.dataset.arcadeFsNative;
        if (document.fullscreenElement && document.exitFullscreen) {
          void document.exitFullscreen().catch(() => undefined);
        }
      }
    };
  }, []);

  const handleToggle = useCallback(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    const next = !focused;
    setFocused(next);
    if (next) {
      root.dataset.arcadeFocus = 'on';
      if (typeof root.requestFullscreen === 'function' && !document.fullscreenElement) {
        root.dataset.arcadeFsNative = '1';
        void root.requestFullscreen().catch(() => {
          delete root.dataset.arcadeFsNative;
        });
      }
    } else {
      delete root.dataset.arcadeFocus;
      delete root.dataset.arcadeFsNative;
      if (document.fullscreenElement && typeof document.exitFullscreen === 'function') {
        void document.exitFullscreen().catch(() => undefined);
      }
    }
  }, [focused]);

  const title = focused
    ? 'Thoát chế độ toàn màn hình'
    : 'Mở rộng toàn màn hình để nhìn rõ hơn';

  return (
    <button
      type="button"
      onClick={handleToggle}
      aria-pressed={focused}
      aria-label={title}
      title={title}
      className={
        className ??
        'inline-flex h-10 min-w-[40px] items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-2.5 text-xs font-bold text-current transition hover:bg-white/20'
      }
    >
      {focused ? (
        <Minimize2 className="h-4 w-4 shrink-0" aria-hidden="true" />
      ) : (
        <Maximize2 className="h-4 w-4 shrink-0" aria-hidden="true" />
      )}
      {showLabel ? (
        <span className={labelClassName}>
          {focused ? 'Thu gọn' : 'Toàn màn'}
        </span>
      ) : null}
    </button>
  );
});
