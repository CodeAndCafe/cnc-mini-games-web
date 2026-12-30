'use client';

import { RefreshCw, Search, Trophy } from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';

import {
  fetchLudoHistory,
  fetchLudoLeaderboard,
} from '@/lib/minigame/ludo/api';
import type {
  LudoLeaderboardEntry,
  LudoMatchHistoryItem,
} from '@/lib/minigame/ludo/types';
import type { GuestProfile } from '@/lib/minigame/monopoly/types';

export interface LudoLeaderboardPanelProps {
  isAuthenticated: boolean;
  authToken?: string;
  username?: string;
  guestProfile: GuestProfile | null;
  refreshKey?: number;
}

export function LudoLeaderboardPanel({
  isAuthenticated,
  authToken,
  username,
  guestProfile,
  refreshKey = 0,
}: LudoLeaderboardPanelProps) {
  const [filter, setFilter] = useState<'all' | 'registered' | 'guest'>('all');
  const [sort, setSort] = useState<'elo' | 'wins' | 'captures' | 'horses'>(
    'elo',
  );
  const [search, setSearch] = useState('');
  const [entries, setEntries] = useState<LudoLeaderboardEntry[]>([]);
  const [myEntry, setMyEntry] = useState<LudoLeaderboardEntry | null>(null);
  const [history, setHistory] = useState<LudoMatchHistoryItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [offline, setOffline] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    const [lbRes, histRes] = await Promise.all([
      fetchLudoLeaderboard({ filter, sort, search, limit: 30 }, { authToken }),
      fetchLudoHistory({ authToken }),
    ]);
    setEntries(lbRes.entries);
    setMyEntry(lbRes.myEntry);
    setOffline(lbRes.offline);
    setHistory(histRes.items.slice(0, 8));
    setLoading(false);
  }, [authToken, filter, search, sort]);

  useEffect(() => {
    void loadData();
  }, [loadData, refreshKey]);

  const viewerLabel = isAuthenticated
    ? username || 'Thành viên'
    : guestProfile?.displayName || 'Khách Cờ Cá Ngựa';

  return (
    <div className="space-y-5">
      <section className="flex flex-col gap-4 rounded-2xl border border-violet-500/35 bg-[var(--surface-card)] p-5 shadow-sm lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-3.5">
          <img
            src="/minigames/ludo/trophy.webp"
            alt="Cúp Cờ Cá Ngựa HD"
            width={56}
            height={56}
            className="h-14 w-14 shrink-0 rounded-2xl border border-amber-500/35 bg-slate-900 object-cover shadow-sm"
          />
          <div>
            <h2 className="text-lg font-black text-[var(--ink-primary)] sm:text-xl">
              Bảng Vàng Kỵ Sĩ Cờ Cá Ngựa HD
            </h2>
            <p className="text-xs text-[var(--ink-secondary)]">
              Vinh danh cao thủ ELO, số lần Đá Ngựa, số Vương Miện về đích và
              chuỗi thắng liên tiếp
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="rounded-xl border border-violet-500/35 bg-violet-500/10 px-3.5 py-2 text-xs">
            <p className="font-bold text-violet-800 dark:text-violet-200">
              Thứ hạng Cờ Cá Ngựa của bạn ({viewerLabel})
            </p>
            <p className="mt-0.5 font-black text-[var(--ink-primary)]">
              {myEntry
                ? `#${myEntry.rank} · ${myEntry.eloRating} ELO · ${myEntry.totalCaptures} đá ngựa`
                : 'Chưa có hạng ở bộ lọc này'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadData()}
            disabled={loading}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3.5 text-xs font-bold text-[var(--ink-primary)] hover:border-violet-500/50"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>Làm mới</span>
          </button>
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { id: 'all', label: 'Tất cả' },
              { id: 'registered', label: 'Thành viên' },
              { id: 'guest', label: 'Khách' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`min-h-[40px] rounded-xl px-3 text-xs font-bold transition ${
                filter === f.id
                  ? 'bg-violet-600 text-white shadow-sm'
                  : 'border border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-secondary)]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'elo', label: 'ELO' },
              { id: 'wins', label: 'Trận thắng' },
              { id: 'captures', label: 'Đá Ngựa' },
              { id: 'horses', label: 'Vương Miện' },
            ] as const
          ).map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setSort(s.id)}
              className={`min-h-[40px] rounded-xl px-3 text-xs font-bold transition ${
                sort === s.id
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'border border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--ink-secondary)]'
              }`}
            >
              {s.label}
            </button>
          ))}

          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ink-muted)]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm tên kỳ thủ..."
              aria-label="Tìm kỳ thủ Cờ Cá Ngựa"
              className="min-h-[40px] w-44 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] pl-8 pr-3 text-xs font-semibold text-[var(--ink-primary)]"
            />
          </div>
        </div>
      </div>

      <section className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] shadow-sm">
        {entries.length === 0 ? (
          <div className="p-8 text-center">
            <Trophy
              className="mx-auto h-9 w-9 text-amber-500/60"
              aria-hidden="true"
            />
            <p className="mt-2 text-sm font-extrabold text-[var(--ink-primary)]">
              {offline
                ? 'Chưa kết nối được máy chủ Bảng Xếp Hạng Cờ Cá Ngựa'
                : 'Chưa có kỳ thủ nào ghi danh ở bộ lọc này'}
            </p>
            <p className="mt-1 text-xs text-[var(--ink-secondary)]">
              Hoàn thành một ván Cờ Cá Ngựa Online để ghi danh lên Bảng Vàng ELO
              ngay!
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-xs">
              <thead className="border-b border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[11px] font-extrabold uppercase tracking-wider text-[var(--ink-secondary)]">
                <tr>
                  <th className="px-4 py-3">#</th>
                  <th className="px-4 py-3">Kỳ Thủ</th>
                  <th className="px-4 py-3">ELO</th>
                  <th className="px-4 py-3">Thắng / Trận</th>
                  <th className="px-4 py-3">Đá Ngựa</th>
                  <th className="px-4 py-3">Vương Miện</th>
                  <th className="px-4 py-3">Chuỗi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {entries.map((row) => (
                  <tr
                    key={`${row.playerType}-${row.playerId}`}
                    className="hover:bg-[var(--surface-elevated)]/60"
                  >
                    <td className="px-4 py-3 font-mono font-black text-amber-600 dark:text-amber-300">
                      #{row.rank}
                    </td>
                    <td className="px-4 py-3 font-bold text-[var(--ink-primary)]">
                      {row.displayName}{' '}
                      <span className="ml-1 rounded bg-[var(--surface-elevated)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--ink-secondary)]">
                        {row.playerType === 'user' ? 'Thành viên' : 'Khách'}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono font-black text-emerald-600 dark:text-emerald-300">
                      {row.eloRating}
                    </td>
                    <td className="px-4 py-3 font-mono">
                      {row.wins} / {row.matchesPlayed}
                    </td>
                    <td className="px-4 py-3 font-mono font-bold text-rose-500">
                      {row.totalCaptures}
                    </td>
                    <td className="px-4 py-3 font-mono font-bold text-amber-500">
                      {row.totalHorsesFinished}
                    </td>
                    <td className="px-4 py-3 font-mono">{row.bestStreak}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-sm">
        <h3 className="text-sm font-black text-[var(--ink-primary)]">
          Lịch Sử Trận Đấu Gần Đây
        </h3>
        {history.length === 0 ? (
          <p className="mt-2 text-xs text-[var(--ink-secondary)]">
            Chưa có lịch sử ván Cờ Cá Ngựa nào.
          </p>
        ) : (
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {history.map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3.5 py-2.5 text-xs"
              >
                <div>
                  <p className="font-black text-[var(--ink-primary)]">
                    Hạng #{item.placement} ·{' '}
                    {item.mode === 'classic_vn'
                      ? 'Cổ Điển 2 Xúc Xắc'
                      : 'Siêu Tốc Arcade'}
                  </p>
                  <p className="text-[11px] text-[var(--ink-secondary)]">
                    {item.horsesFinished}/4 vương miện · {item.captures} đá ngựa
                  </p>
                </div>
                <span
                  className={`font-mono text-xs font-black ${
                    item.eloDelta >= 0 ? 'text-emerald-500' : 'text-rose-500'
                  }`}
                >
                  {item.eloDelta >= 0 ? `+${item.eloDelta}` : item.eloDelta} ELO
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
