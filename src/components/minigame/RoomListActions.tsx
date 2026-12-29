'use client';

import { Check, Copy, Trash2 } from 'lucide-react';
import React from 'react';

import { cn } from '@/lib/utils';

export interface RoomListActionsProps {
  roomCode: string;
  copied: boolean;
  isFull: boolean;
  isHost: boolean;
  busy: boolean;
  deleting: boolean;
  joinLabel: string;
  fullLabel?: string;
  joinButtonClassName: string;
  onCopyCode: () => void;
  onJoin: () => void;
  onDelete: () => void;
}

export function RoomListActions({
  roomCode,
  copied,
  isFull,
  isHost,
  busy,
  deleting,
  joinLabel,
  fullLabel = 'Đã đầy',
  joinButtonClassName,
  onCopyCode,
  onJoin,
  onDelete,
}: RoomListActionsProps) {
  return (
    <div className="flex items-center gap-1.5">
      <button
        type="button"
        onClick={onCopyCode}
        aria-label={`Sao chép mã phòng ${roomCode}`}
        className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
      >
        {copied ? (
          <Check className="h-4 w-4 text-emerald-600" aria-hidden="true" />
        ) : (
          <Copy className="h-4 w-4" aria-hidden="true" />
        )}
      </button>

      {isHost ? (
        <button
          type="button"
          disabled={busy || deleting}
          onClick={onDelete}
          aria-label={`Xóa phòng ${roomCode}`}
          className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-rose-500/45 bg-rose-500/10 px-3 text-xs font-extrabold text-rose-700 transition hover:bg-rose-500/20 disabled:opacity-45 dark:text-rose-300"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{deleting ? 'Đang xóa...' : 'Xóa phòng'}</span>
        </button>
      ) : null}

      <button
        type="button"
        disabled={busy || deleting || isFull}
        onClick={onJoin}
        className={cn(
          'inline-flex min-h-[44px] items-center rounded-xl px-3.5 text-xs font-extrabold text-white transition disabled:opacity-45',
          joinButtonClassName,
        )}
      >
        {isFull ? fullLabel : joinLabel}
      </button>
    </div>
  );
}
