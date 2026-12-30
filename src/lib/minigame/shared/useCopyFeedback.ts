'use client';

import { useCallback, useState } from 'react';

import { useManagedTimeouts } from '@/hooks/useManagedTimeouts';

export interface UseCopyFeedbackResult {
  copiedKey: string | null;
  copyText: (key: string, text: string) => Promise<void>;
}

/**
 * Shared clipboard copy feedback hook backed by useManagedTimeouts
 * so copied UI pills reset reliably with zero leaked raw setTimeout timers.
 */
export function useCopyFeedback(durationMs = 1800): UseCopyFeedbackResult {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const scheduleTimeout = useManagedTimeouts();

  const copyText = useCallback(
    async (key: string, text: string) => {
      try {
        if (
          typeof navigator !== 'undefined' &&
          navigator.clipboard &&
          typeof navigator.clipboard.writeText === 'function'
        ) {
          await navigator.clipboard.writeText(text);
        }
      } catch {
        // Ignore clipboard permission denials in headless or restricted contexts
      }
      setCopiedKey(key);
      scheduleTimeout('copy_feedback', () => setCopiedKey(null), durationMs);
    },
    [durationMs, scheduleTimeout],
  );

  return { copiedKey, copyText };
}
