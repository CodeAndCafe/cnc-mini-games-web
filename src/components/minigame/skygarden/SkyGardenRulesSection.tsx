'use client';

import {
  Cloud,
  Crown,
  Factory,
  FlaskConical,
  Gem,
  Heart,
  Sparkles,
  Sprout,
  Users,
} from 'lucide-react';
import React from 'react';

import {
  GEM_CATALOG,
  HYBRID_PLANTS,
  MACHINE_CATALOG,
  PET_CATALOG,
  PLANT_BY_ID,
  POT_CATALOG,
  PROP_SPRITES,
  SKYGARDEN_ASSETS,
  SKYGARDEN_MODE_LIST,
  TIER_CATALOG,
  TIER_SIGNATURE_PLANT_IDS,
  WEATHER_CATALOG,
} from '@/lib/minigame/skygarden/catalog';

import { SkyGardenSprite } from '@/components/minigame/skygarden/SkyGardenSprite';
import { SkyGardenFourStepGuide } from '@/components/minigame/skygarden/SkyGardenVisualGuide';

const SHOWCASE_POTS = [
  POT_CATALOG[0],
  POT_CATALOG[5],
  POT_CATALOG[9],
  POT_CATALOG[12],
  POT_CATALOG[14],
  POT_CATALOG[15],
];

export function SkyGardenRulesSection() {
  return (
    <div className="space-y-5">
      <section className="relative overflow-hidden rounded-3xl border border-emerald-500/40 bg-gradient-to-br from-emerald-950 via-teal-950 to-sky-950 p-5 text-white shadow-lg sm:p-6">
        <img
          src={SKYGARDEN_ASSETS.poster}
          alt="Cẩm nang Vườn Mây"
          width={1280}
          height={720}
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-20"
        />
        <div className="relative z-10 space-y-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/50 bg-emerald-500/20 px-3 py-1 text-xs font-black text-emerald-200">
            <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
            CẨM NANG VƯỜN MÂY · 10 TẦNG · 36 LOÀI CÂY · 24 ĐẶC SẢN · 18 MÀN HÀNH TRÌNH
          </span>
          <h2 className="text-xl font-black tracking-tight sm:text-2xl">
            Luật Chơi & Hệ Thống Vườn Mây 2.0 (Sky Garden)
          </h2>
          <p className="max-w-3xl text-xs leading-relaxed text-emerald-100/90 sm:text-sm">
            Xây dựng khu vườn thần tiên trên 10 tầng mây với 80 ô chậu, canh 6
            thời tiết động săn đột biến Hoàng Kim / Pha Lê / Tinh Vân / Lăng
            Kính 600%, lai tạo 12 giống bí mật, chế biến 24 đặc sản, đặt 8 trang
            trí tầng mây, chinh phục 18 màn Hành Trình và tranh tài Lễ Hội 12x!
          </p>
        </div>
      </section>

      {/* 4-Step Illustrated Guide */}
      <SkyGardenFourStepGuide />

      {/* 3 Illustrated Game Modes */}
      <section className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {SKYGARDEN_MODE_LIST.map((m) => (
          <div
            key={m.id}
            className="flex items-start gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 shadow-sm"
          >
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-emerald-500/25 bg-[var(--surface-elevated)]">
              <SkyGardenSprite cell={m.sprite} size={48} alt={m.nameVi} />
            </span>
            <div>
              <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] font-black text-emerald-700 dark:text-emerald-300">
                {m.badgeVi}
              </span>
              <h3 className="mt-1.5 text-sm font-black text-[var(--ink-primary)]">
                {m.nameVi}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
                {m.descVi}
              </p>
            </div>
          </div>
        ))}
      </section>

      {/* Core Mechanics Grid with Visual Sprite Previews */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4">
          <h3 className="inline-flex items-center gap-1.5 text-sm font-black text-emerald-700 dark:text-emerald-300">
            <Sprout className="h-4 w-4" aria-hidden="true" />
            1. 10 Tầng Mây (80 Ô) & 6 Thời Tiết Động
          </h3>
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {TIER_CATALOG.map((t) => {
              const sig =
                PLANT_BY_ID[TIER_SIGNATURE_PLANT_IDS[t.index] ?? 'sunflower'];
              return (
                <div
                  key={t.index}
                  className="flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-2 text-xs"
                >
                  {sig ? (
                    <SkyGardenSprite cell={sig.sprite} size={28} alt={t.nameVi} />
                  ) : null}
                  <div className="min-w-0">
                    <p className="truncate font-black text-[var(--ink-primary)]">
                      T{t.index + 1}: {t.nameVi}
                    </p>
                    <p className="text-[10px] text-[var(--ink-secondary)]">
                      Lv.{t.unlockLevel} hoặc {t.unlockGold.toLocaleString('vi-VN')}V
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="grid grid-cols-2 gap-2 pt-1">
            {Object.values(WEATHER_CATALOG).map((w) => (
              <div
                key={w.id}
                className="flex items-center gap-2 rounded-xl border border-sky-500/25 bg-sky-500/10 p-2 text-[11px]"
              >
                <SkyGardenSprite cell={w.sprite} size={30} alt={w.nameVi} />
                <div className="min-w-0">
                  <p className="truncate font-black text-[var(--ink-primary)]">
                    {w.nameVi}
                  </p>
                  <p className="text-[10px] text-[var(--ink-secondary)]">
                    Tốc {Math.round(w.speedBps / 100)}% · ĐB +
                    {(w.mutBonusBps / 100).toFixed(1)}%
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4">
          <h3 className="inline-flex items-center gap-1.5 text-sm font-black text-sky-700 dark:text-sky-300">
            <Gem className="h-4 w-4" aria-hidden="true" />
            2. 16 Chậu Phép (+0..+10) & 4 Ngọc Nguyên Tố
          </h3>
          <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
            Mỗi cấp cường hóa chậu (+1 đến +10) tăng <strong>+5% tốc độ lớn</strong>,{' '}
            <strong>+0.6% đột biến</strong>, <strong>+4% Vàng</strong> và{' '}
            <strong>+5% chống trộm</strong>. Thất bại <strong>không tụt cấp</strong>{' '}
            và cộng <strong>+20% bảo hiểm</strong>!
          </p>
          <div className="grid grid-cols-6 gap-1.5">
            {SHOWCASE_POTS.map((pot) => (
              <div
                key={pot.id}
                title={pot.nameVi}
                className="flex flex-col items-center rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-1.5"
              >
                <SkyGardenSprite cell={pot.sprite} size={36} alt={pot.nameVi} />
                <span className="mt-0.5 text-[9px] font-black text-[var(--ink-secondary)]">
                  T{pot.tier}
                </span>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2">
            {GEM_CATALOG.map((gem) => (
              <div
                key={gem.id}
                className="flex items-center gap-2 rounded-xl border border-violet-500/25 bg-violet-500/10 p-2 text-[11px]"
              >
                <SkyGardenSprite cell={gem.sprite} size={28} alt={gem.nameVi} />
                <div className="min-w-0">
                  <p className="truncate font-black text-[var(--ink-primary)]">
                    {gem.nameVi}
                  </p>
                  <p className="text-[10px] text-[var(--ink-secondary)]">
                    {gem.effectLabelVi}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4">
          <h3 className="inline-flex items-center gap-1.5 text-sm font-black text-violet-700 dark:text-violet-300">
            <FlaskConical className="h-4 w-4" aria-hidden="true" />
            3. Bàn Lai Tạo 12 Giống Bí Mật
          </h3>
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {HYBRID_PLANTS.map((h) => {
              const pa = PLANT_BY_ID[h.parentA ?? ''];
              const pb = PLANT_BY_ID[h.parentB ?? ''];
              return (
                <div
                  key={h.id}
                  className="flex items-center justify-between gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-2 text-[11px]"
                >
                  <div className="flex min-w-0 items-center gap-1.5">
                    <SkyGardenSprite cell={h.sprite} size={28} alt={h.nameVi} />
                    <span className="truncate font-black text-[var(--ink-primary)]">
                      {h.nameVi}
                    </span>
                  </div>
                  <span className="flex shrink-0 items-center gap-0.5">
                    {pa ? <SkyGardenSprite cell={pa.sprite} size={20} /> : null}
                    <span className="text-[10px] font-black text-[var(--ink-muted)]">+</span>
                    {pb ? <SkyGardenSprite cell={pb.sprite} size={20} /> : null}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="space-y-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4">
          <h3 className="inline-flex items-center gap-1.5 text-sm font-black text-emerald-700 dark:text-emerald-300">
            <Factory className="h-4 w-4" aria-hidden="true" />
            4. 8 Máy Chế Biến (24 Đặc Sản), Khinh Khí Cầu & Chợ 180%
          </h3>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {MACHINE_CATALOG.map((m) => (
              <div
                key={m.id}
                className="flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-2 text-[11px]"
              >
                <SkyGardenSprite cell={m.sprite} size={32} alt={m.nameVi} />
                <span className="font-black leading-tight text-[var(--ink-primary)]">
                  {m.nameVi}
                </span>
              </div>
            ))}
          </div>
          <div className="flex items-center gap-2.5 rounded-xl border border-sky-500/30 bg-sky-500/10 p-2.5 text-xs text-[var(--ink-secondary)]">
            <SkyGardenSprite cell={PROP_SPRITES.airship} size={40} alt="Khinh Khí Cầu" />
            <span>
              Giao đủ 3 kiện Khinh Khí Cầu nhận Rương Lớn (Vàng + Bụi Sao + Ngọc),
              hoặc canh Chợ Mây (70% - 155% mỗi 5 phút). Toàn bộ tiến độ tự lớn cả
              khi ngoại tuyến!
            </span>
          </div>
        </div>
      </section>

      {/* Pets & Neighbors */}
      <section className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="inline-flex items-center gap-1.5 text-sm font-black text-[var(--ink-primary)]">
            <Heart className="h-4 w-4 text-rose-500" aria-hidden="true" />
            5. 8 Linh Thú Sống Động & Ghé Thăm Hàng Xóm
          </h3>
          <span className="inline-flex items-center gap-1 text-xs font-bold text-sky-600 dark:text-sky-300">
            <Users className="h-3.5 w-3.5" aria-hidden="true" />
            4 NPC + Hàng xóm Online
          </span>
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {PET_CATALOG.map((pet) => (
            <div
              key={pet.id}
              className="flex items-center gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-2.5 text-xs"
            >
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-emerald-500/25 bg-[var(--surface-card)]">
                <SkyGardenSprite cell={pet.sprite} size={44} alt={pet.nameVi} />
              </span>
              <div className="min-w-0">
                <p className="font-black text-[var(--ink-primary)]">{pet.nameVi}</p>
                <p className="mt-0.5 text-[11px] leading-snug text-[var(--ink-secondary)]">
                  {pet.roleVi}
                </p>
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3 border-t border-[var(--border-subtle)] pt-3 text-xs text-[var(--ink-secondary)]">
          <span className="inline-flex items-center gap-1 font-bold text-[var(--ink-primary)]">
            <Crown className="h-3.5 w-3.5 text-yellow-500" aria-hidden="true" />
            Thịnh Vượng & Xếp Hạng:
          </span>
          <span>
            Tính từ Vàng, Cấp độ, Tầng mây, Cường hóa chậu, Thu hoạch, Đột biến, Giống lai, Đặc sản, Khinh Khí Cầu và Sổ Tay.
          </span>
          <span className="inline-flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-300">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Đồng bộ ELO & Bảng Vàng Tổng 8 Game!
          </span>
        </div>
      </section>
    </div>
  );
}
