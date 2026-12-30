'use client';

import { BookOpen, Crown, Scale, Shield, Sparkles } from 'lucide-react';
import React from 'react';

import { BOARD_GAME_META } from '@/lib/minigame/board/boardThemes';

export function XiangqiRulesSection() {
  const meta = BOARD_GAME_META.xiangqi;
  return (
    <div className="space-y-5">
      <section className="relative overflow-hidden rounded-3xl border border-[#c8a45e]/40 bg-gradient-to-br from-stone-950 via-red-950 to-slate-950 p-5 text-white shadow-xl sm:p-6">
        <img
          src={meta.heroBanner}
          alt="Cẩm nang Cờ Tướng Hoàng Gia 2027"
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
            Luật Chơi Cờ Tướng Chuẩn Quốc Tế (9x10)
          </h2>
          <p className="max-w-3xl text-xs leading-relaxed text-stone-200 sm:text-sm">
            {meta.taglineVi}
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <article className="space-y-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 shadow-sm">
          <h3 className="inline-flex items-center gap-1.5 text-sm font-black text-[var(--ink-primary)]">
            <BookOpen className="h-4 w-4 text-[#8c6a32] dark:text-[#d4b47c]" aria-hidden="true" />
            1. 7 Loại Quân & Luật Cản Chuẩn
          </h3>
          <ul className="space-y-1.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
            <li>
              <strong className="text-[var(--ink-primary)]">Tướng & Sĩ:</strong>{' '}
              Hoạt động trong Cửu Cung 3x3 (Tướng đi ngang dọc 1 ô, Sĩ đi chéo 1 ô).
            </li>
            <li>
              <strong className="text-[var(--ink-primary)]">Tượng / Tịnh:</strong>{' '}
              Đi chéo 2 ô, không được qua sông và bị <strong>Cản Mắt Tượng</strong> nếu ô giữa có quân.
            </li>
            <li>
              <strong className="text-[var(--ink-primary)]">Mã:</strong>{' '}
              Đi chữ Nhật (1 thẳng + 1 chéo), bị <strong>Cản Chân Mã</strong> nếu ô liền kề phương thẳng có quân.
            </li>
            <li>
              <strong className="text-[var(--ink-primary)]">Xe & Pháo:</strong>{' '}
              Xe đi/ăn thẳng tự do; Pháo đi thẳng không cản, nhưng khi ăn quân bắt buộc nhảy qua <strong>đúng 1 quân làm ngòi</strong>.
            </li>
            <li>
              <strong className="text-[var(--ink-primary)]">Tốt / Binh:</strong>{' '}
              Chưa qua sông chỉ tiến 1 ô; qua sông được tiến hoặc đi ngang 1 ô, không bao giờ lùi.
            </li>
          </ul>
        </article>

        <article className="space-y-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 shadow-sm">
          <h3 className="inline-flex items-center gap-1.5 text-sm font-black text-[var(--ink-primary)]">
            <Scale className="h-4 w-4 text-[#8c6a32] dark:text-[#d4b47c]" aria-hidden="true" />
            2. Lộ Mặt Tướng & Khốn Tướng
          </h3>
          <ul className="space-y-1.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
            <li>
              <strong className="text-[var(--ink-primary)]">Cấm Lộ Mặt Tướng:</strong>{' '}
              Hai Tướng tuyệt đối không được đứng đối diện trên cùng một cột mà không có quân chắn ở giữa.
            </li>
            <li>
              <strong className="text-[var(--ink-primary)]">Khốn Tướng = Thua:</strong>{' '}
              Khác với Cờ Vua, bên đến lượt mà không còn nước đi hợp lệ (dù không bị chiếu) bị xử <strong>THUA</strong>.
            </li>
            <li>
              <strong className="text-[var(--ink-primary)]">Hòa 120 Nước:</strong>{' '}
              Ván đấu hòa nếu trải qua 120 nửa nước liên tiếp không ăn quân.
            </li>
          </ul>
        </article>

        <article className="space-y-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 shadow-sm">
          <h3 className="inline-flex items-center gap-1.5 text-sm font-black text-[var(--ink-primary)]">
            <Shield className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
            3. Quân Đỏ Đi Trước & Đổi Chữ Hán / Hán-Việt
          </h3>
          <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
            Theo luật chuẩn, Quân Đỏ luôn đi nước đầu tiên. Bạn có thể bấm nút góc phải bàn cờ để đổi ngay giữa mặt Chữ Hán cổ điển và chữ Hán-Việt dễ đọc.
          </p>
        </article>

        <article className="space-y-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 shadow-sm">
          <h3 className="inline-flex items-center gap-1.5 text-sm font-black text-[var(--ink-primary)]">
            <Sparkles className="h-4 w-4 text-[#8c6a32] dark:text-[#d4b47c]" aria-hidden="true" />
            4. 3 Bàn Cờ Hoàng Gia
          </h3>
          <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
            Chuyển đổi tức thì giữa Gỗ Trắc Hoàng Gia, Hắc Ngọc Phỉ Thúy và Bạch Ngọc Ánh Kim với âm thanh đặt quân gỗ trắc sống động.
          </p>
        </article>
      </div>
    </div>
  );
}
