'use client';

import {
  Cloud,
  Crown,
  Factory,
  FlaskConical,
  Gem,
  Heart,
  Plane,
  Sparkles,
  Sprout,
  Users,
} from 'lucide-react';
import React from 'react';

import {
  HYBRID_PLANTS,
  PET_CATALOG,
  PLANT_BY_ID,
  SKYGARDEN_ASSETS,
  SKYGARDEN_MODE_LIST,
  TIER_CATALOG,
} from '@/lib/minigame/skygarden/catalog';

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
            CẨM NANG VƯỜN MÂY · 6 TẦNG · 24 LOÀI CÂY · 18 ĐẶC SẢN
          </span>
          <h2 className="text-xl font-black tracking-tight sm:text-2xl">
            Luật Chơi & Hệ Thống Vườn Mây (Sky Garden)
          </h2>
          <p className="max-w-3xl text-xs leading-relaxed text-emerald-100/90 sm:text-sm">
            Xây dựng khu vườn thần tiên trên 6 tầng mây với 48 ô chậu, canh thời
            tiết săn đột biến Hoàng Kim / Pha Lê / Tinh Vân, lai tạo 8 giống bí
            mật, chế biến 18 đặc sản, giao Khinh Khí Cầu và tranh tài Lễ Hội Thu
            Hoạch 12x cùng bạn bè!
          </p>
        </div>
      </section>

      {/* 3 Game Modes */}
      <section className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {SKYGARDEN_MODE_LIST.map((m) => (
          <div
            key={m.id}
            className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 shadow-sm"
          >
            <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] font-black text-emerald-700 dark:text-emerald-300">
              {m.badgeVi}
            </span>
            <h3 className="mt-2 text-sm font-black text-[var(--ink-primary)]">
              {m.nameVi}
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
              {m.descVi}
            </p>
          </div>
        ))}
      </section>

      {/* Core Mechanics Grid */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="space-y-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4">
          <h3 className="inline-flex items-center gap-1.5 text-sm font-black text-emerald-700 dark:text-emerald-300">
            <Sprout className="h-4 w-4" aria-hidden="true" />
            1. 6 Tầng Mây (48 Ô) & 4 Thời Tiết Động
          </h3>
          <ul className="space-y-1 text-xs text-[var(--ink-secondary)]">
            {TIER_CATALOG.map((t) => (
              <li key={t.index}>
                <strong className="text-[var(--ink-primary)]">
                  Tầng {t.index + 1} ({t.nameVi}):
                </strong>{' '}
                Mở miễn phí ở Lv.{t.unlockLevel} hoặc {t.unlockGold.toLocaleString('vi-VN')} Vàng.
              </li>
            ))}
          </ul>
          <p className="pt-1 text-xs text-[var(--ink-secondary)]">
            Thời tiết đổi mỗi <strong>180 giây</strong>: Nắng Vàng (+15% tốc), Mưa Rào (tự tưới +30% tốc), Sương Pha Lê (+5.5% đột biến), Mưa Sao Băng (+50% tốc, +14% đột biến Tinh Vân 450%!).
          </p>
        </div>

        <div className="space-y-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4">
          <h3 className="inline-flex items-center gap-1.5 text-sm font-black text-sky-700 dark:text-sky-300">
            <Gem className="h-4 w-4" aria-hidden="true" />
            2. 12 Chậu Phép (+0..+10) & 4 Ngọc Nguyên Tố
          </h3>
          <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
            Mỗi cấp cường hóa chậu (+1 đến +10) tăng <strong>+5% tốc độ lớn</strong>,{' '}
            <strong>+0.6% đột biến</strong>, <strong>+4% Vàng thưởng thu hoạch</strong> và{' '}
            <strong>+5% chống trộm</strong>. Khi cường hóa thất bại, cấp chậu{' '}
            <strong>không bao giờ giảm</strong> và tích lũy <strong>+20% bảo hiểm</strong> cho lần sau!
          </p>
          <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
            Khảm thêm 1 trong 4 viên Ngọc (Mặt Trời, Pha Lê, Bích Hộ Vườn, Khiên Mây) để tối ưu chiến thuật.
          </p>
        </div>

        <div className="space-y-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4">
          <h3 className="inline-flex items-center gap-1.5 text-sm font-black text-violet-700 dark:text-violet-300">
            <FlaskConical className="h-4 w-4" aria-hidden="true" />
            3. Bàn Lai Tạo 8 Giống Bí Mật
          </h3>
          <div className="grid grid-cols-1 gap-1 text-xs text-[var(--ink-secondary)] sm:grid-cols-2">
            {HYBRID_PLANTS.map((h) => (
              <p key={h.id}>
                <strong className="text-[var(--ink-primary)]">{h.nameVi}:</strong>{' '}
                {PLANT_BY_ID[h.parentA ?? '']?.nameVi} + {PLANT_BY_ID[h.parentB ?? '']?.nameVi}
              </p>
            ))}
          </div>
        </div>

        <div className="space-y-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4">
          <h3 className="inline-flex items-center gap-1.5 text-sm font-black text-emerald-700 dark:text-emerald-300">
            <Factory className="h-4 w-4" aria-hidden="true" />
            4. 6 Máy Chế Biến (18 Đặc Sản), Khinh Khí Cầu & Chợ Mây
          </h3>
          <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
            Chế biến nông sản thành 18 đặc sản cao cấp qua 6 xưởng máy (Máy Ép, Xưởng Trà, Nước Hoa, Lò Bánh, Giả Kim, Tiệm Kẹo). Giao đủ 3 kiện Khinh Khí Cầu để phóng tàu nhận Rương Lớn (Vàng + Bụi Sao + Ngọc), hoặc canh Chợ Mây (70% - 155% mỗi 5 phút) để bán giá đỉnh!
          </p>
          <p className="inline-flex items-center gap-1 text-xs font-bold text-sky-700 dark:text-sky-300">
            <Plane className="h-3.5 w-3.5" aria-hidden="true" />
            Tất cả tiến độ tự lớn mượt mà ngay cả khi bạn ngoại tuyến!
          </p>
        </div>
      </section>

      {/* Pets & Neighbors */}
      <section className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="inline-flex items-center gap-1.5 text-sm font-black text-[var(--ink-primary)]">
            <Heart className="h-4 w-4 text-rose-500" aria-hidden="true" />
            5. 4 Linh Thú Tiến Hóa & Ghé Thăm Hàng Xóm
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
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-2.5 text-xs"
            >
              <p className="font-black text-[var(--ink-primary)]">{pet.nameVi}</p>
              <p className="mt-0.5 text-[11px] text-[var(--ink-secondary)]">
                {pet.roleVi}
              </p>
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
