'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import {
  type ArcadeLobbySummary,
  createEmptyArcadeLobbySummary,
  fetchArcadeLobbySummary,
  subscribeArcadeLobbyStream,
} from '@/lib/minigame/shared/lobbyApi';

export interface UseArcadeLobbySummaryOptions {
  enabled: boolean;
  authToken?: string;
  guestToken?: string;
}

export interface UseArcadeLobbySummaryResult {
  summary: ArcadeLobbySummary;
  lobbyVersion: number;
  loading: boolean;
  refresh: () => Promise<void>;
}

/**
 * Maintains live multi-game lobby counts & `myRooms` via `/api/minigames/lobby`
 * and `/api/minigames/lobby/stream`. Automatically pauses in hidden tabs and
 * gracefully degrades to a quiet no-op on older backends lacking `/lobby`.
 */
export function useArcadeLobbySummary({
  enabled,
  authToken,
  guestToken,
}: UseArcadeLobbySummaryOptions): UseArcadeLobbySummaryResult {
  const [summary, setSummary] = useState<ArcadeLobbySummary>(() =>
    createEmptyArcadeLobbySummary(),
  );
  const [lobbyVersion, setLobbyVersion] = useState(0);
  const [loading, setLoading] = useState(false);

  const unsupportedRef = useRef(false);
  const sseUnsupportedRef = useRef(false);
  const lastUpdatedAtRef = useRef('');

  const refresh = useCallback(async () => {
    if (unsupportedRef.current) return;
    setLoading(true);
    try {
      const res = await fetchArcadeLobbySummary({ authToken, guestToken });
      if (res.unsupported) {
        unsupportedRef.current = true;
        return;
      }
      if (!res.offline) {
        setSummary(res.summary);
        if (
          res.summary.updatedAt &&
          res.summary.updatedAt !== lastUpdatedAtRef.current
        ) {
          lastUpdatedAtRef.current = res.summary.updatedAt;
          setLobbyVersion((v) => v + 1);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [authToken, guestToken]);

  useEffect(() => {
    if (!enabled) return;
    unsupportedRef.current = false;
    sseUnsupportedRef.current = false;

    void refresh();

    const unsubscribe = subscribeArcadeLobbyStream({
      authToken,
      guestToken,
      onUpdate: (nextSummary) => {
        if (nextSummary) {
          setSummary(nextSummary);
          lastUpdatedAtRef.current = nextSummary.updatedAt;
          setLobbyVersion((v) => v + 1);
        } else {
          void refresh();
        }
      },
      onUnsupported: () => {
        sseUnsupportedRef.current = true;
      },
    });

    // Gentle 20s fallback poll ONLY when SSE is unavailable and /lobby is supported
    const pollTimer = setInterval(() => {
      if (
        unsupportedRef.current ||
        !sseUnsupportedRef.current ||
        (typeof document !== 'undefined' && document.hidden)
      ) {
        return;
      }
      void refresh();
    }, 20_000);

    return () => {
      unsubscribe();
      clearInterval(pollTimer);
    };
  }, [authToken, enabled, guestToken, refresh]);

  return {
    summary,
    lobbyVersion,
    loading,
    refresh,
  };
}
