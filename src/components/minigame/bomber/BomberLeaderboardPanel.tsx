'use client';

import { RefreshCw, Search, Trophy } from 'lucide-react';
import React, { useCallback, useEffect, useState } from 'react';

import {
  fetchBomberHistory,
  fetchBomberLeaderboard,
} from '@/lib/minigame/bomber/api';
import type {
  BomberLeaderboardEntry,
  BomberMatchHistoryItem,
} from '@/lib/minigame/bomber/types';
import type { GuestProfile } from '@/lib/minigame/monopoly/types';

export interface BomberLeaderboardPanelProps {
  isAuthenticated: boolean;
  authToken?: string;
  username?: string;
  guestProfile: GuestProfile | null;
  refreshKey?: number;
}

export function BomberLeaderboardPanel({
  isAuthenticated,
  authToken,
  username,
  guestProfile,
  refreshKey = 0,
}: BomberLeaderboardPanelProps) {
  const [filter, setFilter] = useState<'all' | 'registered' | 'guest'>('all');
  const [sort, setSort] = useState<
    'elo' | 'wins' | 'campaign' | 'kills' | 'boss_kills'
  >('elo');
  const [search, setSearch] = useState('');
  const [entries, setEntries] = useState<BomberLeaderboardEntry[]>([]);
  const [myEntry, setMyEntry] = useState<BomberLeaderboardEntry | null>(null);
  const [history, setHistory] = useState<BomberMatchHistoryItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [offline, setOffline] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    const [lbRes, histRes] = await Promise.all([
      fetchBomberLeaderboard(
        { filter, sort, search, limit: 30 },
        { authToken },
      ),
      fetchBomberHistory({ authToken }),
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
    : guestProfile?.displayName || 'Khách Đặt Boom';

  return (
    <div className="space-y-5">
      <section className="flex flex-col gap-4 rounded-2xl border border-amber-500/35 bg-[var(--surface-card)] p-5 shadow-sm lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-3.5">
          <img
            src="/minigames/bomber/trophy.webp"
            alt="Cúp Đặt Boom Đại Chiến HD"
            width={56}
            height={56}
            className="h-14 w-14 shrink-0 rounded-2xl border border-amber-500/35 bg-slate-900 object-cover shadow-sm"
          />
          <div>
            <h2 className="text-lg font-black text-[var(--ink-primary)] sm:text-xl">
              Bảng Vàng Cao Thủ Đặt Boom HD
            </h2>
            <p className="text-xs text-[var(--ink-secondary)]">
              Vinh danh chiến binh ELO, tiến độ Chiến Dịch 10+1 màn, diệt Boss và
              săn Easter Egg
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2 text-xs">
            <p className="font-bold text-amber-800 dark:text-amber-200">
              Thứ hạng Đặt Boom của bạn ({viewerLabel})
            </p>
            <p className="mt-0.5 font-black text-[var(--ink-primary)]">
              {myEntry
                ? `#${myEntry.rank} · ${myEntry.eloRating} ELO · Màn ${myEntry.campaignBestStage}`
                : 'Chưa có hạng ở bộ lọc này'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadData()}
            disabled={loading}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3.5 text-xs font-bold text-[var(--ink-primary)] hover:border-amber-500/50"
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
                  ? 'bg-amber-500 text-slate-950 shadow-sm'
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
              { id: 'wins', label: 'Thắng' },
              { id: 'campaign', label: 'Màn Chiến Dịch' },
              { id: 'kills', label: 'Hạ gục' },
              { id: 'boss_kills', label: 'Diệt Boss' },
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
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tìm tên chiến binh..."
              aria-label="Tìm tên người chơi Đặt Boom"
              className="min-h-[40px] w-44 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] pl-8 pr-3 text-xs font-semibold text-[var(--ink-primary)] focus:border-amber-500 focus:outline-none"
            />
          </div>
        </div>
      </div>

      <section className="overflow-hidden rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] shadow-sm">
        {entries.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
            <Trophy
              className="h-9 w-9 text-amber-500/60"
              aria-hidden="true"
            />
            <p className="text-sm font-black text-[var(--ink-primary)]">
              {offline
                ? 'Máy chủ Bảng Xếp Hạng Đặt Boom tạm ngoại tuyến'
                : 'Chưa có chiến binh nào ghi danh ở bộ lọc này'}
            </p>
            <p className="text-xs text-[var(--ink-secondary)]">
              Hoàn thành một màn Chiến Dịch hoặc trận Đấu Trường để lên Bảng
              Vàng ngay!
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[11px] uppercase text-[var(--ink-muted)]">
                <tr>
                  <th className="px-4 py-3">Hạng</th>
                  <th className="px-4 py-3">Chiến Binh</th>
                  <th className="px-4 py-3">ELO</th>
                  <th className="px-4 py-3">Thắng / Trận</th>
                  <th className="px-4 py-3">Màn Max</th>
                  <th className="px-4 py-3">Diệt Boss</th>
                  <th className="px-4 py-3">Hạ Gục</th>
                  <th className="px-4 py-3">Điểm Đỉnh</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {entries.map((row) => (
                  <tr key={`${row.playerType}-${row.playerId}`}>
                    <td className="px-4 py-3 font-black">#{row.rank}</td>
                    <td className="px-4 py-3 font-bold text-[var(--ink-primary)]">
                      {row.displayName}
                      <span className="ml-1.5 rounded bg-[var(--surface-elevated)] px-1.5 py-0.5 text-[10px] text-[var(--ink-muted)]">
                        {row.playerType === 'user' ? 'TV' : 'Khách'}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-black text-amber-600 dark:text-amber-300">
                      {row.eloRating}
                    </td>
                    <td className="px-4 py-3">
                      {row.wins} / {row.matchesPlayed}
                    </td>
                    <td className="px-4 py-3 font-bold">
                      Màn {row.campaignBestStage}
                    </td>
                    <td className="px-4 py-3">{row.bossKills}</td>
                    <td className="px-4 py-3">{row.totalKills}</td>
                    <td className="px-4 py-3 font-mono font-bold">
                      {row.bestScore.toLocaleString('vi-VN')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 shadow-sm">
        <h3 className="text-sm font-black text-[var(--ink-primary)]">
          Lịch Sử Trận Đấu Gần Đây
        </h3>
        {history.length === 0 ? (
          <p className="mt-2 text-xs text-[var(--ink-secondary)]">
            Chưa có lịch sử trận đấu Đặt Boom nào.
          </p>
        ) : (
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {history.map((h) => (
              <div
                key={h.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3 py-2 text-xs"
              >
                <div>
                  <p className="font-bold text-[var(--ink-primary)]">
                    {h.mode === 'campaign'
                      ? `Chiến Dịch Màn ${h.stageReached}`
                      : `Đấu Trường (${h.mapId})`}
                  </p>
                  <p className="text-[11px] text-[var(--ink-secondary)]">
                    Hạng #{h.placement} · {h.score.toLocaleString('vi-VN')} điểm
                  </p>
                </div>
                <span
                  className={`font-mono font-black ${
                    h.eloDelta >= 0
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {h.eloDelta >= 0 ? '+' : ''}
                  {h.eloDelta} ELO
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
