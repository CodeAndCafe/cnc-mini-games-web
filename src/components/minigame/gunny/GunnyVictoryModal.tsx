'use client';

import { Award, RotateCcw, ShieldCheck, Skull, Trophy, X } from 'lucide-react';
import React, { useRef } from 'react';
import { createPortal } from 'react-dom';

import { GUNNY_BOSSES } from '@/lib/minigame/gunny/bossCatalog';
import { GUNNY_PVE_MODES } from '@/lib/minigame/gunny/bossModes';
import { GUNNY_MAPS } from '@/lib/minigame/gunny/maps';
import type { GunnyMatchFinishSummary } from '@/lib/minigame/gunny/types';
import { GUNNY_TEAM_COLORS } from '@/lib/minigame/gunny/types';
import { resolveGunnyAssetUrl } from '@/lib/minigame/gunny/weapons';
import { useAccessibleDialog } from '@/hooks/useAccessibleDialog';

import { ResultVerificationBadge } from '@/components/minigame/ResultVerificationBadge';

export interface GunnyVictoryModalProps {
  open: boolean;
  summary: GunnyMatchFinishSummary | null;
  replaying?: boolean;
  onPlayAgain: () => void;
  onBackToHub: () => void;
}

export function GunnyVictoryModal({
  open,
  summary,
  replaying = false,
  onPlayAgain,
  onBackToHub,
}: GunnyVictoryModalProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const isOpen = Boolean(open && summary);

  useAccessibleDialog({
    open: isOpen,
    containerRef: dialogRef,
    onClose: onBackToHub,
    disableEscape: replaying,
  });

  if (!isOpen || !summary || typeof document === 'undefined') return null;

  const mapSpec = GUNNY_MAPS[summary.mapId];
  const bossSpec = summary.bossId ? GUNNY_BOSSES[summary.bossId] : null;
  const pveModeSpec = summary.pveMode
    ? GUNNY_PVE_MODES[summary.pveMode]
    : null;
  const trophyUrl = resolveGunnyAssetUrl('trophy.webp');

  const isDraw = summary.isDraw || summary.winnerTeam === null;
  const statusClass = isDraw
    ? 'is-draw'
    : summary.won
      ? 'is-win'
      : 'is-loss';
  const titleText = isDraw
    ? 'HÒA TRẬN!'
    : summary.won
      ? 'CHIẾN THẮNG HUY HOÀNG!'
      : 'THẤT BẠI ĐÁNG TIẾC!';

  const isServerElo =
    summary.verifiedResult?.verificationSource === 'server_verified' &&
    summary.verifiedResult.rankedEligible;

  return createPortal(
    <div
      className="gn-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Kết quả trận đấu Gunny II"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div
        ref={dialogRef}
        className={`gn-modal-card gn-victory-card ${statusClass}`}
      >
        <button
          type="button"
          className="gn-modal-close gn-victory-close"
          onClick={onBackToHub}
          aria-label="Về sảnh"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="gn-victory-hero">
          <div className="gn-trophy-wrap">
            <img
              src={trophyUrl}
              alt="Cúp Vô Địch Gunny II"
              className="gn-trophy-img"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
            />
            <Trophy className="gn-trophy-fallback h-14 w-14 text-amber-400" />
          </div>
          <h2 className="gn-victory-title">{titleText}</h2>
          <p className="gn-victory-sub">
            {mapSpec.nameVi}
            {bossSpec ? ` • Boss ${bossSpec.nameVi}` : ''}
            {pveModeSpec ? ` • ${pveModeSpec.shortLabel}` : ''}
            {summary.pvpFormat === 'ffa' && summary.mode !== 'boss_raid'
              ? ' • Hỗn Chiến FFA'
              : ''}
            {` • ${summary.totalTurns} lượt`}
            {isDraw ? ' • Đồng Quy Vu Tận' : ''}
          </p>
          <div className="gn-victory-badges">
            <span className="gn-vbadge gn-vbadge--mvp">
              <Award className="h-4 w-4" /> MVP: {summary.mvpName}
            </span>
            {summary.bossCleared ? (
              <span className="gn-vbadge gn-vbadge--boss">
                <ShieldCheck className="h-4 w-4" /> Hạ Gục Boss!
              </span>
            ) : null}
            {summary.myPitKos > 0 ? (
              <span className="gn-vbadge gn-vbadge--pit">
                <Skull className="h-4 w-4" /> Đào Hố KO x{summary.myPitKos}
              </span>
            ) : null}
          </div>
          {!summary.won && !isDraw && summary.defeatReasonVi ? (
            <div className="gn-victory-defeat-reason" role="status">
              Nguyên nhân thất bại: {summary.defeatReasonVi}
            </div>
          ) : null}
        </div>

        <ResultVerificationBadge
          envelope={summary.verifiedResult ?? null}
          darkSurface
          className="my-3"
        />

        <div className="gn-victory-stats">
          <div className="gn-vstat">
            <span>Tổng Sát Thương</span>
            <strong>{summary.myDamageDealt.toLocaleString('vi-VN')}</strong>
          </div>
          <div className="gn-vstat">
            <span>Đòn Mạnh Nhất</span>
            <strong>{summary.myBestHit.toLocaleString('vi-VN')}</strong>
          </div>
          <div className="gn-vstat">
            <span>Hạ Gục / Đào Hố</span>
            <strong>
              {summary.myKills} / {summary.myPitKos}
            </strong>
          </div>
          <div className="gn-vstat">
            <span>Điểm Trận</span>
            <strong>+{summary.score.toLocaleString('vi-VN')}</strong>
          </div>
          <div className="gn-vstat">
            <span>Biến Động ELO</span>
            {isServerElo ? (
              <strong
                className={
                  summary.eloDelta > 0
                    ? 'text-emerald-400'
                    : summary.eloDelta < 0
                      ? 'text-rose-400'
                      : 'text-amber-300'
                }
              >
                {summary.eloDelta > 0
                  ? `+${summary.eloDelta}`
                  : summary.eloDelta}
              </strong>
            ) : (
              <strong className="text-slate-300">
                {summary.isOffline ? '0 (Offline)' : '0'}
              </strong>
            )}
          </div>
        </div>

        {summary.standings && summary.standings.length > 1 ? (
          <div className="gn-standings-list" aria-label="Bảng thành tích đấu sĩ">
            {summary.standings.map((row) => (
              <div key={row.actorId} className="gn-standing-row">
                <div className="gn-standing-left">
                  <span className="font-mono text-xs font-black text-amber-300">
                    #{row.rank}
                  </span>
                  <span
                    className="gn-standing-dot"
                    style={{
                      backgroundColor: GUNNY_TEAM_COLORS[row.team] ?? '#38bdf8',
                    }}
                  />
                  <span className="truncate font-bold text-white">
                    {row.displayName}
                  </span>
                </div>
                <div className="gn-standing-metrics">
                  <span>{row.damageDealt.toLocaleString('vi-VN')} DMG</span>
                  <span>{row.kills} KO</span>
                </div>
              </div>
            ))}
          </div>
        ) : null}

        <div className="gn-victory-actions">
          <button
            type="button"
            disabled={replaying}
            className="gn-btn-primary disabled:cursor-not-allowed disabled:opacity-60"
            onClick={onPlayAgain}
          >
            <RotateCcw
              className={`h-4 w-4 ${replaying ? 'animate-spin' : ''}`}
            />{' '}
            {replaying ? 'Đang tạo trận mới...' : 'Chơi Lại / Tái Đấu'}
          </button>
          <button
            type="button"
            disabled={replaying}
            className="gn-btn-secondary disabled:opacity-60"
            onClick={onBackToHub}
          >
            Về Sảnh Gunny
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
