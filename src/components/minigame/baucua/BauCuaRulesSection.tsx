'use client';

import {
  Award,
  BookOpen,
  Coins,
  Crown,
  Flame,
  Shield,
  Sparkles,
  Wand2,
  Zap,
} from 'lucide-react';
import React from 'react';

import {
  BAU_CUA_CHARM_LIST,
  BAU_CUA_FACE_LIST,
  BAU_CUA_MODE_LIST,
} from '@/lib/minigame/baucua/rules';

export function BauCuaRulesSection() {
  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-rose-500/35 bg-gradient-to-br from-rose-950 via-red-950 to-amber-950 p-5 text-white shadow-xl sm:p-7">
        <div className="space-y-2.5">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/45 bg-amber-400/15 px-3 py-1 text-xs font-black text-amber-200">
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Cẩm Nang Bầu Cua Tôm Cá 3D</span>
          </span>
          <h2 className="text-2xl font-black tracking-tight sm:text-3xl">
            Luật Lắc Bát 3D, 3 Thẻ Phép Tết, Hũ Nổ Lì Xì &amp; Làm Cái
          </h2>
          <p className="max-w-3xl text-sm leading-relaxed text-amber-100/90">
            Bầu Cua Tôm Cá 3D kết hợp trọn vẹn nét xuân dân gian Việt Nam cùng
            chiều sâu chiến thuật hiện đại: tự tay kéo nặn bát 3D, 3 chế độ chơi
            độc đáo, 3 Thẻ Phép Tết xoay chuyển cục diện, chuỗi thắng Hot Streak
            và cơ chế Phát Lộc Cứu Trợ chống cháy túi.
          </p>
        </div>
      </section>

      {/* 6 Illustrated Mascots */}
      <section className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-sm">
        <h3 className="text-base font-black text-[var(--ink-primary)]">
          1. Sáu Linh Vật Dân Gian (Thứ Tự Chuẩn)
        </h3>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
          {BAU_CUA_FACE_LIST.map((face, idx) => (
            <div
              key={face.id}
              className="flex flex-col items-center gap-1.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3 text-center"
            >
              <img
                src={face.imageUrl}
                alt={face.nameVi}
                width={56}
                height={56}
                className="h-14 w-14 rounded-xl bg-amber-50/90 object-contain p-1"
              />
              <p className="text-xs font-black text-[var(--ink-primary)]">
                #{idx + 1} · {face.nameVi}
              </p>
              <p className="text-[11px] text-[var(--ink-secondary)]">
                {face.folkHintVi}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 3 Game Modes */}
      <section className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-sm">
        <h3 className="text-base font-black text-[var(--ink-primary)]">
          2. Ba Chế Độ Chơi &amp; Hạn Mức Cược
        </h3>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {BAU_CUA_MODE_LIST.map((m) => (
            <article
              key={m.id}
              className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-4"
            >
              <span className="rounded-full bg-rose-500/15 px-2.5 py-0.5 text-[10px] font-black text-rose-700 dark:text-rose-300">
                {m.badgeVi}
              </span>
              <h4 className="mt-2 text-sm font-black text-[var(--ink-primary)]">
                {m.nameVi}
              </h4>
              <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
                {m.descVi}
              </p>
              <ul className="mt-2.5 space-y-1 border-t border-[var(--border-subtle)] pt-2 text-[11px] text-[var(--ink-secondary)]">
                <li>Vốn khởi đầu: {m.startingCoins.toLocaleString('vi-VN')} Xu</li>
                <li>Cược tối thiểu / tối đa: {m.minBet} / {m.maxBetPerRound} Xu</li>
                <li>Hệ số ELO: x{m.eloMult.toFixed(2)}</li>
              </ul>
            </article>
          ))}
        </div>
      </section>

      {/* Payout Formula & Special Events */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-sm">
          <h3 className="flex items-center gap-2 text-base font-black text-[var(--ink-primary)]">
            <Coins className="h-5 w-5 text-amber-500" aria-hidden="true" />
            <span>3. Tỷ Lệ Trả Thưởng &amp; Thưởng Cộng Dồn</span>
          </h3>
          <ul className="space-y-2 text-xs leading-relaxed text-[var(--ink-secondary)]">
            <li>
              <strong className="text-[var(--ink-primary)]">
                Trúng 1 / 2 / 3 mặt:
              </strong>{' '}
              nhận lại vốn đặt + tiền lãi gấp 1x / 2x / 3x mức cược trên ô đó.
            </li>
            <li>
              <strong className="text-[var(--ink-primary)]">
                Tam Bảo (3 mặt giống hệt nhau):
              </strong>{' '}
              thưởng thêm <strong>+2x tiền cược</strong> cho ai đặt đúng mặt Tam
              Bảo (tổng lãi cơ bản lên tới 5x!).
            </li>
            <li>
              <strong className="text-[var(--ink-primary)]">
                Linh Vật May Mắn mỗi ván:
              </strong>{' '}
              mỗi ván chọn ngẫu nhiên 1 Linh Vật Vàng (+1x lãi thưởng khi nổ).
            </li>
            <li>
              <strong className="text-[var(--ink-primary)]">
                Chuỗi Thắng (Hot Streak):
              </strong>{' '}
              thắng lãi ròng liên tiếp 2 / 3 / 4+ ván nhận thưởng thêm +10% /
              +20% / +35% trên tiền lãi cơ bản.
            </li>
            <li>
              <strong className="text-[var(--ink-primary)]">
                Phát Lộc Cứu Trợ:
              </strong>{' '}
              trước các ván chưa phải ván cuối, ai còn dưới 50 Xu tự động nhận
              +200 Xu lộc để tiếp tục tranh tài (tính riêng vào lợi nhuận ròng).
            </li>
          </ul>
        </div>

        <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-sm">
          <h3 className="flex items-center gap-2 text-base font-black text-[var(--ink-primary)]">
            <Sparkles className="h-5 w-5 text-rose-500" aria-hidden="true" />
            <span>4. Sự Kiện Lễ Hội Nổ Hũ &amp; Làm Cái</span>
          </h3>
          <ul className="space-y-2 text-xs leading-relaxed text-[var(--ink-secondary)]">
            <li>
              <strong className="text-[var(--ink-primary)]">
                Ván 3 &amp; Ván 9 - Mưa Lì Xì:
              </strong>{' '}
              mọi người chơi trúng ít nhất 1 mặt được tặng thêm +150 Xu (Ván 3)
              và +200 Xu (Ván 9).
            </li>
            <li>
              <strong className="text-[var(--ink-primary)]">
                Ván 6 - Xúc Xắc Vàng:
              </strong>{' '}
              viên xúc xắc số 3 phát ánh kim hoàng kim và được tính bằng{' '}
              <strong>2 mặt trúng</strong>!
            </li>
            <li>
              <strong className="text-[var(--ink-primary)]">
                Ván Cuối - Chung Kết Siêu Cấp:
              </strong>{' '}
              nhân đôi toàn bộ tiền lãi thắng (x2) và mở rộng hạn mức cược tối
              đa x2!
            </li>
            <li>
              <strong className="text-[var(--ink-primary)]">
                Hũ Nổ Lì Xì:
              </strong>{' '}
              khởi điểm 500 Xu, tích lũy 10% tổng cược thua mỗi ván (tối thiểu
              +20 Xu). Khi ra Tam Bảo, toàn bộ Hũ chia theo tỷ lệ cược cho người
              trúng rồi đặt lại 500 Xu.
            </li>
            <li>
              <strong className="text-[var(--ink-primary)]">
                Làm Cái Luân Phiên:
              </strong>{' '}
              mỗi ván 1 người làm Nhà Cái thu toàn bộ cược thua và trả lãi cơ
              bản cho người thắng; nếu ván Cái lời ròng sẽ nhận thêm +100 Xu lộc
              nhà.
            </li>
          </ul>
        </div>
      </section>

      {/* 3 Tet Charms */}
      <section className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-sm">
        <h3 className="flex items-center gap-2 text-base font-black text-[var(--ink-primary)]">
          <Award className="h-5 w-5 text-amber-500" aria-hidden="true" />
          <span>5. Ba Thẻ Phép Tết Chiến Thuật (1 Lần Dùng / Trận)</span>
        </h3>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {BAU_CUA_CHARM_LIST.map((ch) => {
            const Icon =
              ch.id === 'double_kim_bai'
                ? Zap
                : ch.id === 'lucky_shield'
                  ? Shield
                  : Wand2;
            return (
              <div
                key={ch.id}
                className="rounded-2xl border border-amber-500/30 bg-[var(--surface-elevated)] p-4"
              >
                <div className="flex items-center gap-2 text-sm font-black text-[var(--ink-primary)]">
                  <Icon className="h-4 w-4 text-rose-500" aria-hidden="true" />
                  <span>{ch.nameVi}</span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
                  {ch.descVi}
                </p>
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-3 border-t border-[var(--border-subtle)] pt-3 text-xs text-[var(--ink-secondary)]">
          <span className="inline-flex items-center gap-1 font-bold text-[var(--ink-primary)]">
            <Crown className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
            Tiêu chí phân hạng cuối trận:
          </span>
          <span>
            1. Tổng Xu cuối -&gt; 2. Lãi ròng (không tính Xu cứu trợ) -&gt; 3.
            Số lần Tam Bảo -&gt; 4. Số ván thắng -&gt; 5. Vị trí ghế.
          </span>
          <span className="inline-flex items-center gap-1 font-semibold text-rose-600 dark:text-rose-300">
            <Flame className="h-3.5 w-3.5" aria-hidden="true" />
            Đồng bộ ELO &amp; Bảng Vàng Tổng 7 Game!
          </span>
        </div>
      </section>
    </div>
  );
}
