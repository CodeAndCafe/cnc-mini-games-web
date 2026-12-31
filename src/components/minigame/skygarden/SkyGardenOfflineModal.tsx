'use client';

import { ArrowRight, RotateCcw, ShieldCheck, Sparkles, X } from 'lucide-react';
import React, { useRef } from 'react';
import { createPortal } from 'react-dom';

import {
  CAMPAIGN_PROP_SPRITES,
  CAMPAIGN_STAGES,
  UI_ICON_SPRITES,
} from '@/lib/minigame/skygarden/catalog';
import type {
  CampaignRunState,
  OfflineCatchupSummary,
} from '@/lib/minigame/skygarden/types';
import { useAccessibleDialog } from '@/hooks/useAccessibleDialog';

import { SkyGardenSprite } from '@/components/minigame/skygarden/SkyGardenSprite';

function formatElapsedVi(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h >= 24) {
    const d = Math.floor(h / 24);
    const remH = h % 24;
    return `${d} ngày ${remH} giờ`;
  }
  if (h > 0) return `${h} giờ ${m} phút`;
  return `${m} phút`;
}

export interface SkyGardenOfflineModalProps {
  open: boolean;
  summary: OfflineCatchupSummary | null;
  busy: boolean;
  onCollectAll: () => void;
  onClose: () => void;
}

/**
 * Cozy Offline Catch-Up Harvest Summary Modal shown when returning after >= 10 minutes away.
 */
export function SkyGardenOfflineModal({
  open,
  summary,
  busy,
  onCollectAll,
  onClose,
}: SkyGardenOfflineModalProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useAccessibleDialog({ open, containerRef: dialogRef, onClose });

  if (!open || !summary || typeof document === 'undefined') return null;

  return createPortal(
    <div className="fixed inset-0 z-[115] flex items-center justify-center bg-slate-950/80 p-4">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="sg-offline-title"
        tabIndex={-1}
        className="max-h-[calc(100dvh-32px)] w-full max-w-md overflow-y-auto overscroll-contain rounded-3xl border-2 border-[#d5bc92] bg-[#fdf6e7] text-[#3b2615] shadow-2xl"
      >
        <div className="relative bg-gradient-to-br from-[#0e4f7a] via-[#1b7499] to-[#15803d] p-5 text-white">
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng bảng tổng kết ngoại tuyến"
            className="absolute right-3 top-3 inline-flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 text-white hover:bg-white/25"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
          <div className="flex items-center gap-3">
            <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border-2 border-yellow-300/65 bg-slate-950/35">
              <SkyGardenSprite
                cell={CAMPAIGN_PROP_SPRITES.offline_sun_clock}
                size={52}
                alt="Tổng kết ngoại tuyến"
              />
            </span>
            <div>
              <span className="rounded-full bg-yellow-300/20 px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-yellow-200">
                Vắng mặt {formatElapsedVi(summary.elapsedSec)}
              </span>
              <h2 id="sg-offline-title" className="mt-1 text-lg font-black">
                Chào Mừng Trở Lại Vườn Mây!
              </h2>
            </div>
          </div>
        </div>

        <div className="space-y-3 p-5 text-xs">
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-2xl border border-[#d5bc92] bg-[#f3e6cc] p-3 text-center">
              <p className="text-xl font-black text-emerald-700">
                {summary.ripePlotIndices.length}
              </p>
              <p className="text-[11px] font-bold text-[#7a5c3e]">
                Hoa chín sẵn sàng thu
              </p>
            </div>
            <div className="rounded-2xl border border-[#d5bc92] bg-[#f3e6cc] p-3 text-center">
              <p className="inline-flex flex-wrap items-center justify-center gap-1 text-base font-black text-yellow-700">
                <SkyGardenSprite cell={UI_ICON_SPRITES.icon_gold} size={18} />~
                {summary.estimatedGoldValue.toLocaleString('vi-VN')} vàng
              </p>
              <p className="text-[11px] font-bold text-[#7a5c3e]">
                Ước tính giá trị hoa
              </p>
            </div>
          </div>

          <div className="space-y-1.5 rounded-2xl border border-[#d5bc92] bg-[#fffaf0] p-3 font-bold">
            <p>
              • Xưởng máy chế biến xong:{' '}
              <span className="font-black text-sky-700">{summary.readyCrafts} đặc sản</span>
            </p>
            <p>
              • Bàn Lai Tạo bí mật:{' '}
              <span className="font-black text-violet-700">
                {summary.readyHybrid ? 'Đã xong 2 hạt giống lai!' : 'Đang nghỉ'}
              </span>
            </p>
            <p className="inline-flex items-center gap-1 text-emerald-700">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Linh thú hộ vườn đã chặn khoảng {summary.pestsBlockedEstimate} đợt sâu/quạ!
            </p>
          </div>

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="sg-btn-3d sg-btn-3d--parchment px-3.5 py-2 text-xs"
            >
              Vào vườn
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={onCollectAll}
              className="sg-btn-3d sg-btn-3d--emerald flex-1 py-2 text-xs"
            >
              <Sparkles className="h-4 w-4" aria-hidden="true" />
              <span>
                {summary.ripePlotIndices.length > 0
                  ? `Thu Hoạch ${summary.ripePlotIndices.length} Hoa & Tiếp Tục!`
                  : 'Tiếp Tục Chăm Vườn!'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

export interface SkyGardenCampaignVictoryModalProps {
  open: boolean;
  run: CampaignRunState | null;
  /** Best stars before this run: rewards are only given once. */
  previousStars: number;
  busy: boolean;
  onClaimAndExit: () => void;
  onReplay: () => void;
  onNextStage: (nextStageId: string) => void;
}

/**
 * Portaled Campaign Stage Completion / Star Summary Modal (1-3 glossy stars).
 */
export function SkyGardenCampaignVictoryModal({
  open,
  run,
  previousStars,
  busy,
  onClaimAndExit,
  onReplay,
  onNextStage,
}: SkyGardenCampaignVictoryModalProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useAccessibleDialog({ open, containerRef: dialogRef, onClose: onClaimAndExit });

  if (!open || !run || typeof document === 'undefined') return null;

  const stars = run.earnedStars;
  const passed = stars >= 1;
  const rewards = [
    previousStars === 0
      ? `+${run.stage.firstClearGold} vàng, +${run.stage.firstClearDust} bụi sao${
          run.stage.firstClearGems > 0 ? `, +${run.stage.firstClearGems} ngọc` : ''
        }`
      : '',
    stars === 3 && previousStars < 3 ? run.stage.masteryRewardLabelVi : '',
  ].filter(Boolean);
  const rewardText =
    rewards.length > 0
      ? `Phần thưởng: ${rewards.join(' · ')}`
      : 'Đã nhận thưởng ải này trước đó, lần này chỉ nhận kinh nghiệm.';
  const nextStage =
    passed && run.stage.index < CAMPAIGN_STAGES.length
      ? CAMPAIGN_STAGES[run.stage.index]
      : null;

  return createPortal(
    <div className="fixed inset-0 z-[116] flex items-center justify-center bg-slate-950/85 p-4">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="sg-campaign-victory-title"
        tabIndex={-1}
        className="max-h-[calc(100dvh-32px)] w-full max-w-md overflow-y-auto overscroll-contain rounded-3xl border-2 border-yellow-400/70 bg-[#fdf6e7] text-[#3b2615] shadow-2xl"
      >
        <div className="bg-gradient-to-br from-[#1b4965] via-[#2b5876] to-[#15803d] p-5 text-center text-white">
          <span className="rounded-full bg-white/15 px-3 py-0.5 font-mono text-[11px] font-black">
            Hành Trình Mây · Ải {run.stage.id}
          </span>
          <h2 id="sg-campaign-victory-title" className="mt-1.5 text-xl font-black">
            {passed ? `${run.stage.titleVi} - Đạt ${stars} Sao!` : 'Chưa Đạt 1 Sao!'}
          </h2>
          <div className="mt-3 flex items-center justify-center gap-2">
            {[1, 2, 3].map((k) => (
              <SkyGardenSprite
                key={k}
                cell={
                  stars >= k
                    ? CAMPAIGN_PROP_SPRITES.star_lit
                    : CAMPAIGN_PROP_SPRITES.star_empty
                }
                size={46}
              />
            ))}
          </div>
        </div>

        <div className="space-y-3 p-5 text-xs">
          <div className="space-y-1.5 rounded-2xl border border-[#d5bc92] bg-[#f3e6cc] p-3 font-bold">
            <p className={stars >= 1 ? 'text-emerald-700' : 'opacity-70'}>
              {stars >= 1 ? '✓' : '○'} 1★: {run.stage.star1LabelVi}
            </p>
            <p className={stars >= 2 ? 'text-emerald-700' : 'opacity-70'}>
              {stars >= 2 ? '✓' : '○'} 2★: {run.stage.star2LabelVi}
            </p>
            <p className={stars >= 3 ? 'text-emerald-700' : 'opacity-70'}>
              {stars >= 3 ? '✓' : '○'} 3★: {run.stage.star3LabelVi}
            </p>
          </div>

          <div className="rounded-2xl border border-[#d5bc92] bg-[#fffaf0] p-3">
            <p className="font-black">Thành tích màn chơi:</p>
            <p className="mt-1 text-[11px] font-bold text-[#7a5c3e]">
              Thịnh Vượng: {run.metrics.prosperityScore.toLocaleString('vi-VN')} · Thu hoạch:{' '}
              {run.metrics.harvests} · Đặc sản: {run.metrics.productsCrafted} · Khí Cầu:{' '}
              {run.metrics.airshipsLaunched}
            </p>
            {passed ? (
              <p className="mt-1.5 text-[11px] font-black text-emerald-700">
                {rewardText}
              </p>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={onReplay}
              className="sg-btn-3d sg-btn-3d--parchment px-3 py-2 text-xs"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Chơi Lại</span>
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={onClaimAndExit}
              className="sg-btn-3d sg-btn-3d--sky px-3.5 py-2 text-xs"
            >
              <span>Về Vườn</span>
            </button>
            {nextStage ? (
              <button
                type="button"
                disabled={busy}
                onClick={() => onNextStage(nextStage.id)}
                className="sg-btn-3d sg-btn-3d--emerald px-3.5 py-2 text-xs"
              >
                <span>Ải {nextStage.id}</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
