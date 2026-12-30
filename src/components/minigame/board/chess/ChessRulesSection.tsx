'use client';

import { BookOpen, Crown, Scale, Shield, Sparkles } from 'lucide-react';
import React from 'react';

import { BOARD_GAME_META } from '@/lib/minigame/board/boardThemes';

export function ChessRulesSection() {
  const meta = BOARD_GAME_META.chess;
  return (
    <div className="space-y-5">
      <section className="relative overflow-hidden rounded-3xl border border-[#c8a45e]/40 bg-gradient-to-br from-slate-950 via-slate-900 to-stone-950 p-5 text-white shadow-xl sm:p-6">
        <img
          src={meta.heroBanner}
          alt="Cẩm nang Cờ Vua Atelier 2027"
          width={1280}
          height={720}
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-25"
        />
        <div className="relative z-10 space-y-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#d4b47c]/50 bg-[#c8a45e]/20 px-3 py-1 text-xs font-black text-[#f3e3c2]">
            <Crown className="h-3.5 w-3.5" aria-hidden="true" />
            {meta.atelierTagVi}
          </span>
          <h2 className="text-xl font-black tracking-tight sm:text-2xl">
            Luật Chơi Cờ Vua Chuẩn FIDE
          </h2>
          <p className="max-w-3xl text-xs leading-relaxed text-slate-200 sm:text-sm">
            {meta.taglineVi}
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <article className="space-y-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 shadow-sm">
          <h3 className="inline-flex items-center gap-1.5 text-sm font-black text-[var(--ink-primary)]">
            <BookOpen className="h-4 w-4 text-[#8c6a32] dark:text-[#d4b47c]" aria-hidden="true" />
            1. Di Chuyển & Nước Đi Đặc Biệt FIDE
          </h3>
          <ul className="space-y-1.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
            <li>
              <strong className="text-[var(--ink-primary)]">Nhập Thành (O-O / O-O-O):</strong>{' '}
              Vua và Xe chưa từng di chuyển, các ô ở giữa trống, Vua không đang bị chiếu và không đi qua ô bị kiểm soát.
            </li>
            <li>
              <strong className="text-[var(--ink-primary)]">Bắt Tốt Qua Đường (En Passant):</strong>{' '}
              Khi Tốt đối thủ tiến 2 ô đứng ngang hàng Tốt bạn, bạn có quyền bắt chéo ngay lượt kế tiếp.
            </li>
            <li>
              <strong className="text-[var(--ink-primary)]">Phong Cấp Tốt:</strong>{' '}
              Tốt chạm hàng cuối được chọn phong thành Hậu, Xe, Tượng hoặc Mã.
            </li>
          </ul>
        </article>

        <article className="space-y-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 shadow-sm">
          <h3 className="inline-flex items-center gap-1.5 text-sm font-black text-[var(--ink-primary)]">
            <Scale className="h-4 w-4 text-[#8c6a32] dark:text-[#d4b47c]" aria-hidden="true" />
            2. Điều Kiện Thắng & Hòa Cờ
          </h3>
          <ul className="space-y-1.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
            <li>
              <strong className="text-[var(--ink-primary)]">Chiếu Hết (Checkmate):</strong>{' '}
              Vua bị chiếu và không có nước hợp lệ nào giải nguy.
            </li>
            <li>
              <strong className="text-[var(--ink-primary)]">Hòa Pat (Stalemate):</strong>{' '}
              Đến lượt nhưng không còn nước hợp lệ và Vua không bị chiếu.
            </li>
            <li>
              <strong className="text-[var(--ink-primary)]">Hòa Tự Động:</strong>{' '}
              Lặp thế cờ 3 lần, luật 50 nước không đi Tốt/ăn quân, hoặc thiếu lực lượng chiếu hết (Vua vs Vua, Vua+Mã/Tượng vs Vua).
            </li>
          </ul>
        </article>

        <article className="space-y-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 shadow-sm">
          <h3 className="inline-flex items-center gap-1.5 text-sm font-black text-[var(--ink-primary)]">
            <Shield className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            3. Đồng Hồ Thi Đấu & ELO
          </h3>
          <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
            Hỗ trợ 4 chế độ thời gian: Siêu Chớp 3+2, Cờ Nhanh 10+5, Tiêu Chuẩn 15+10 và Thư Giãn. Kết quả đấu Bot AI & PvP Online đều cập nhật trực tiếp lên Bảng Vàng ELO.
          </p>
        </article>

        <article className="space-y-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 shadow-sm">
          <h3 className="inline-flex items-center gap-1.5 text-sm font-black text-[var(--ink-primary)]">
            <Sparkles className="h-4 w-4 text-[#8c6a32] dark:text-[#d4b47c]" aria-hidden="true" />
            4. 3 Chất Liệu Bàn Atelier 2027
          </h3>
          <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
            Đổi ngay giữa Cẩm Thạch Đen, Óc Chó Hoàng Gia và Salon Ngọc Lục Bảo ngay trên thanh công cụ trong khi thi đấu.
          </p>
        </article>
      </div>
    </div>
  );
}
