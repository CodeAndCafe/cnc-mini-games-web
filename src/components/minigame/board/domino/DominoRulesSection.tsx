'use client';

import {
  Award,
  Crown,
  Layers,
  Lock,
  Sparkles,
  Users,
} from 'lucide-react';
import React from 'react';

const DOMINO_MODES = [
  {
    badge: 'Mặc Định · 2-4 Người',
    title: 'Chế Độ Rút Bài (Draw)',
    desc: 'Khi không có quân khớp hai đầu chuỗi, người chơi rút thêm từ Kho Rút (Boneyard) cho tới khi có quân đánh được hoặc cạn kho rồi mới bỏ lượt.',
  },
  {
    badge: 'Chiến Thuật Khóa Chuỗi',
    title: 'Chế Độ Chặn Bài (Block)',
    desc: 'Không rút thêm bài từ kho. Mọi nước đi đều nhằm khóa chặt hai đầu nút để ép đối thủ bỏ lượt liên tiếp và thắng bằng tổng điểm nút thấp hơn.',
  },
  {
    badge: '1 Ván / 50đ / 100đ',
    title: 'Đấu Nhiều Ván Tích Điểm',
    desc: 'Chọn đánh nhanh 1 ván hoặc đua chạm mốc 50 điểm / 100 điểm. Người thắng mỗi ván đi trước ván tiếp theo và cộng tổng điểm nút còn lại của mọi đối thủ.',
  },
] as const;

const DOMINO_RULES = [
  {
    num: '01',
    title: 'Bộ 28 Quân Double-6 Chuẩn Quốc Tế',
    body: 'Gồm đầy đủ 28 quân từ [0|0] đến [6|6]. Bàn 2 người chia mỗi bên 7 quân (14 quân ở kho), bàn 3 người chia 7 quân (7 quân kho), bàn 4 người chia trọn 28 quân.',
  },
  {
    num: '02',
    title: 'Quy Tắc Mở Bàn Quân Đôi Cao Nhất',
    body: 'Ở ván đầu tiên, người giữ quân đôi (Double) lớn nhất từ [6|6] trở xuống đi trước. Nếu không ai giữ quân đôi, người có quân tổng nút cao nhất mở màn.',
  },
  {
    num: '03',
    title: 'Nối Chuỗi Trái / Phải & Đánh Hết Bài',
    body: 'Quân đặt xuống phải khớp số nút với đầu trái hoặc đầu phải chuỗi. Quân đôi đặt vuông góc trang trọng. Ai đánh sạch bài trên tay trước lập tức thắng Domino!',
  },
  {
    num: '04',
    title: 'Thế Bế Tắc (Blocked) & Cách Tính Điểm',
    body: 'Khi tất cả người chơi bỏ lượt liên tiếp, ván bị khóa. Người có tổng nút trên tay thấp nhất thắng (hòa tổng nút xét quân đơn thấp nhất; vẫn hòa tính 0 điểm) và ăn toàn bộ nút của các đối thủ.',
  },
] as const;

export function DominoRulesSection() {
  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-2xl border border-[#c8a45e]/45 bg-gradient-to-br from-[#0b2f24] via-[#11191a] to-[#1a1510] p-5 text-[#f6efe2] shadow-lg sm:p-7">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl space-y-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#d4b47c]/50 bg-[#d4b47c]/15 px-3 py-1 text-xs font-extrabold text-[#ecd4a0]">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Cẩm Nang Cờ Domino Monte Carlo 2027
            </span>
            <h2 className="text-2xl font-black tracking-tight sm:text-3xl">
              Luật Chơi Cờ Domino Double-6 (2-4 Người)
            </h2>
            <p className="text-sm leading-relaxed text-[#e6dfd2]/90">
              Trò chơi trí tuệ cổ điển của các phòng trà Monte Carlo: đọc xác
              suất 7 đầu nút, xả quân nặng đúng nhịp, kiểm soát cả hai đầu chuỗi
              và khóa chặt đường thoát của đối thủ.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5 lg:w-[340px]">
            {[
              { k: 'Bộ Quân', v: '28 quân [0|0]..[6|6]' },
              { k: 'Số Người', v: '2, 3 hoặc 4 người' },
              { k: 'Chế Độ', v: 'Rút Bài & Chặn Bài' },
              { k: 'Mốc Thắng', v: '1 Ván · 50đ · 100đ' },
            ].map((item) => (
              <div
                key={item.k}
                className="rounded-xl border border-[#d4b47c]/25 bg-[#0e201b] p-3"
              >
                <p className="text-[11px] font-semibold text-[#cbbba0]">
                  {item.k}
                </p>
                <p className="mt-0.5 text-xs font-extrabold text-[#ecd4a0]">
                  {item.v}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {DOMINO_MODES.map((m) => (
          <article
            key={m.title}
            className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 shadow-sm"
          >
            <span className="inline-flex items-center gap-1 rounded-full bg-[#c8a45e]/15 px-2.5 py-0.5 text-[11px] font-bold text-[#8c6a32] dark:text-[#d4b47c]">
              <Layers className="h-3 w-3" aria-hidden="true" />
              {m.badge}
            </span>
            <h3 className="mt-2.5 text-base font-black text-[var(--ink-primary)]">
              {m.title}
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
              {m.desc}
            </p>
          </article>
        ))}
      </section>

      <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {DOMINO_RULES.map((rule) => (
          <article
            key={rule.num}
            className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 shadow-sm"
          >
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#145340] text-xs font-black text-[#ecd4a0]">
                {rule.num}
              </span>
              <h3 className="text-sm font-black text-[var(--ink-primary)]">
                {rule.title}
              </h3>
            </div>
            <p className="mt-2.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
              {rule.body}
            </p>
          </article>
        ))}
      </section>

      <section className="rounded-2xl border border-[#c8a45e]/35 bg-[var(--surface-card)] p-5 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <Crown className="h-5 w-5 text-[#c8a45e]" aria-hidden="true" />
          <h3 className="text-base font-black text-[var(--ink-primary)]">
            Mẹo Chiến Thuật Monte Carlo
          </h3>
        </div>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {[
            {
              icon: Award,
              title: 'Xả Quân Đôi Sớm',
              text: 'Quân đôi như [6|6], [5|5] chỉ khớp một đầu duy nhất. Nên đánh sớm để tránh bị kẹt lại 10-12 nút khi ván kết thúc.',
            },
            {
              icon: Users,
              title: 'Đếm 7 Quân Mỗi Đầu',
              text: 'Mỗi con số từ 0 đến 6 chỉ xuất hiện đúng 7 lần trong toàn bộ 28 quân. Đếm chuỗi giúp bạn biết đối thủ đang thiếu số nào.',
            },
            {
              icon: Lock,
              title: 'Khống Chế Hai Đầu',
              text: 'Giữ các quân có số nút khớp cả đầu trái và đầu phải giúp bạn chủ động đổi nhịp và ép đối thủ phải rút bài liên tục.',
            },
          ].map((tip) => {
            const Icon = tip.icon;
            return (
              <div
                key={tip.title}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3.5"
              >
                <p className="flex items-center gap-1.5 text-xs font-extrabold text-[var(--ink-primary)]">
                  <Icon
                    className="h-3.5 w-3.5 text-[#c8a45e]"
                    aria-hidden="true"
                  />
                  {tip.title}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
                  {tip.text}
                </p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
