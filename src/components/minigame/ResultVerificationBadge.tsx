'use client';

import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ShieldCheck,
} from 'lucide-react';
import React, { useState } from 'react';

import type { GameResultEnvelope } from '@/lib/minigame/verifier';
import { cn } from '@/lib/utils';

export interface ResultVerificationBadgeProps {
  envelope: GameResultEnvelope | null;
  darkSurface?: boolean;
  className?: string;
}

export function ResultVerificationBadge({
  envelope,
  darkSurface = false,
  className,
}: ResultVerificationBadgeProps) {
  const [expanded, setExpanded] = useState(false);

  if (!envelope) return null;

  const passedCount = envelope.checks.filter((c) => c.passed).length;
  const totalCount = envelope.checks.length;
  const isServer = envelope.verificationSource === 'server_verified';
  const ok = envelope.integrityPassed;

  return (
    <div
      className={cn(
        'rounded-xl border text-left transition-colors',
        ok
          ? darkSurface
            ? 'border-emerald-400/35 bg-emerald-500/10 text-emerald-100'
            : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-900 dark:text-emerald-100'
          : darkSurface
            ? 'border-amber-400/45 bg-amber-500/15 text-amber-100'
            : 'border-amber-500/45 bg-amber-500/15 text-amber-900 dark:text-amber-100',
        className,
      )}
    >
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => setExpanded((prev) => !prev)}
        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-xs font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
      >
        <span className="flex min-w-0 items-center gap-2">
          {ok ? (
            <ShieldCheck
              className="h-4 w-4 shrink-0 text-emerald-500"
              aria-hidden="true"
            />
          ) : (
            <AlertTriangle
              className="h-4 w-4 shrink-0 text-amber-500"
              aria-hidden="true"
            />
          )}
          <span className="truncate">
            {ok
              ? 'Kết quả đã kiểm nghiệm chuẩn'
              : 'Phát hiện sai lệch kiểm nghiệm'}
          </span>
          <span
            className={cn(
              'shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wide',
              isServer
                ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-300'
                : 'bg-sky-500/20 text-sky-600 dark:text-sky-300',
            )}
          >
            {isServer ? 'Máy chủ' : 'Cục bộ'} · {passedCount}/{totalCount}
          </span>
        </span>
        {expanded ? (
          <ChevronUp className="h-4 w-4 shrink-0 opacity-75" aria-hidden="true" />
        ) : (
          <ChevronDown
            className="h-4 w-4 shrink-0 opacity-75"
            aria-hidden="true"
          />
        )}
      </button>

      {expanded ? (
        <div className="space-y-1.5 border-t border-current/15 px-3 py-2 text-[11px]">
          <div className="flex flex-wrap items-center justify-between gap-2 opacity-80">
            <span className="font-mono">
              Mã SHA: {envelope.digest.slice(0, 16)}…
            </span>
            <span>
              {envelope.rankedEligible
                ? 'Hợp lệ tính hạng ELO'
                : `Không tính ELO (${envelope.rankedIneligibleReason || 'giao hữu'})`}
            </span>
          </div>
          <ul className="space-y-1 pt-0.5">
            {envelope.checks.map((check) => (
              <li key={check.code} className="flex items-start gap-1.5">
                {check.passed ? (
                  <CheckCircle2
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500"
                    aria-hidden="true"
                  />
                ) : (
                  <AlertTriangle
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500"
                    aria-hidden="true"
                  />
                )}
                <span>
                  <strong className="font-mono text-[10px]">
                    {check.code}
                  </strong>
                  : {check.detail}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
