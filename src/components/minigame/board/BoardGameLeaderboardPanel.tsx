'use client';

import { History, Play, Trophy } from 'lucide-react';
import React, { useEffect, useState } from 'react';

import {
  fetchBoardHistory,
  fetchBoardLeaderboard,
} from '@/lib/minigame/board/boardApi';
import { BOARD_GAME_META } from '@/lib/minigame/board/boardThemes';
import type {
  BoardGameSlug,
  BoardLeaderboardEntry,
  BoardMatchHistoryItem,
} from '@/lib/minigame/board/boardTypes';

export interface BoardGameLeaderboardPanelProps {
  game: BoardGameSlug;
  authToken?: string;
  refreshKey?: number;
  onPlayQuick?: () => void;
}

export function BoardGameLeaderboardPanel({
  game,
  authToken,
  refreshKey = 0,
  onPlayQuick,
}: BoardGameLeaderboardPanelProps) {
  const [entries, setEntries] = useState<BoardLeaderboardEntry[]>([]);
  const [history, setHistory] = useState<BoardMatchHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState(false);

  const meta = BOARD_GAME_META[game];

  useEffect(() => {
    let alive = true;
    setLoading(true);
    void Promise.all([
      fetchBoardLeaderboard(game, { authToken }),
      fetchBoardHistory(game, { authToken }),
    ]).then(([lb, hist]) => {
      if (!alive) return;
      setEntries(lb.entries);
      setHistory(hist.items);
      setOffline(lb.offline);
      setLoading(false);
    });
    return () => {
      alive = false;
    };
  }, [authToken, game, refreshKey]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 shadow-sm">
        <div className="flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#c8a45e]/20 text-[#8c6a32] dark:text-[#d4b47c]">
            <Trophy className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-base font-black text-[var(--ink-primary)]">
              Bảng Vàng Kỳ Thủ {meta.nameVi}
            </h2>
            <p className="text-xs text-[var(--ink-secondary)]">
              Xếp hạng ELO đồng bộ giữa Web và Ứng dụng Android
            </p>
          </div>
        </div>
        {onPlayQuick ? (
          <button
            type="button"
            onClick={onPlayQuick}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#8c6a32] px-4 text-xs font-black text-white dark:bg-[#c8a45e] dark:text-slate-950"
          >
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
            Vào Đấu Ngay
          </button>
        ) : null}
      </div>

      {loading ? (
        <div className="space-y-2">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-14 animate-pulse rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)]"
            />
          ))}
        </div>
      ) : offline ? (
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 text-center text-xs text-[var(--ink-secondary)]">
          Đang tạm ngắt kết nối máy chủ Bảng Xếp Hạng. Bạn vẫn có thể đấu Solo vs Bot AI ngay lập tức!
        </div>
      ) : entries.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-6 text-center text-xs text-[var(--ink-secondary)]">
          Chưa có kỳ thủ nào lên bảng vàng {meta.nameVi}. Hãy là người đầu tiên khai cuộc!
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] shadow-sm">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[11px] font-black uppercase text-[var(--ink-secondary)]">
              <tr>
                <th className="px-4 py-3">Hạng</th>
                <th className="px-4 py-3">Kỳ Thủ</th>
                <th className="px-4 py-3 text-right">ELO</th>
                <th className="px-4 py-3 text-right">Thắng / Trận</th>
                <th className="px-4 py-3 text-right">Tỉ Lệ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {entries.map((e) => (
                <tr key={e.actorId} className="hover:bg-[var(--surface-elevated)]/60">
                  <td className="px-4 py-3 font-mono font-black text-[#8c6a32] dark:text-[#d4b47c]">
                    #{e.rank}
                  </td>
                  <td className="px-4 py-3 font-bold text-[var(--ink-primary)]">
                    {e.displayName}
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-black text-[var(--ink-primary)]">
                    {e.elo}
                  </td>
                  <td className="px-4 py-3 text-right text-[var(--ink-secondary)]">
                    {e.wins}/{e.matches}
                  </td>
                  <td className="px-4 py-3 text-right font-bold text-emerald-700 dark:text-emerald-400">
                    {e.winRate}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {history.length > 0 ? (
        <div className="space-y-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 shadow-sm">
          <h3 className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-[var(--ink-secondary)]">
            <History className="h-4 w-4" aria-hidden="true" />
            Lịch Sử Thi Đấu Gần Đây
          </h3>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {history.map((h) => (
              <div
                key={h.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3 py-2 text-xs"
              >
                <div>
                  <p className="font-black text-[var(--ink-primary)]">
                    vs {h.opponentName} · {h.mode}
                  </p>
                  <p className="text-[11px] text-[var(--ink-secondary)]">
                    {h.reason || h.result}
                  </p>
                </div>
                <span
                  className={`rounded-lg px-2 py-0.5 font-mono text-[11px] font-black ${
                    h.result === 'win'
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      : h.result === 'loss'
                        ? 'bg-rose-500/15 text-rose-700 dark:text-rose-300'
                        : 'bg-slate-500/15 text-[var(--ink-secondary)]'
                  }`}
                >
                  {h.eloDelta >= 0 ? `+${h.eloDelta}` : h.eloDelta} ELO
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
