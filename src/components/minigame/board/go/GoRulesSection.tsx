'use client';

import {
  AlertTriangle,
  Compass,
  Grid3X3,
  Scale,
  Shield,
  Sparkles,
} from 'lucide-react';
import React from 'react';

const GO_BOARD_PRESETS = [
  {
    size: '9x9 Nhanh',
    komi: 'Komi 6.5',
    badge: '5 Điểm Sao (Hoshi)',
    desc: 'Ván đấu tốc độ cao 5-10 phút, lý tưởng để rèn luyện đòn đánh cận chiến, tạo hai mắt và bắt quân Atari.',
  },
  {
    size: '13x13 Chiến Thuật',
    komi: 'Komi 6.5',
    badge: '5 Điểm Sao (Hoshi)',
    desc: 'Cân bằng hoàn hảo giữa chiến thuật trung bàn và tranh giành bốn góc, phù hợp các trận đấu giao hữu chiều sâu.',
  },
  {
    size: '19x19 Đại Sư',
    komi: 'Komi 7.5',
    badge: '9 Điểm Sao (Hoshi)',
    desc: 'Bàn cờ chuẩn thi đấu quốc tế 361 giao điểm với khai cuộc toàn cục, chuyển đổi ảnh hưởng và thu quan đỉnh cao.',
  },
] as const;

const GO_CORE_RULES = [
  {
    num: '01',
    title: 'Đặt Quân Giao Điểm & Tính Khí (Liberties)',
    body: 'Đen đi trước, Trắng đi sau và được bù điểm Komi. Quân đặt trên các giao điểm của lưới. Các giao điểm trống kề ngang/dọc với một nhóm quân cùng màu gọi là Khí của nhóm đó.',
  },
  {
    num: '02',
    title: 'Bắt Quân & Cảnh Báo Atari',
    body: 'Khi một nhóm quân đối phương bị bịt sạch toàn bộ Khí (còn 0 khí), toàn bộ nhóm quân đó bị nhấc khỏi bàn. Nhóm chỉ còn đúng 1 khí gọi là Atari và được viền hồng san hô cảnh báo.',
  },
  {
    num: '03',
    title: 'Cấm Tự Sát (Suicide Ban)',
    body: 'Không được đặt quân vào giao điểm khiến chính nhóm quân của mình còn 0 khí, trừ khi nước đi đó đồng thời bắt được ít nhất 1 quân của đối phương ngay lập tức.',
  },
  {
    num: '04',
    title: 'Luật Cướp Cờ (Simple Ko & Superko)',
    body: 'Cấm đi nước làm lặp lại y hệt hình cờ đã từng xuất hiện trước đó. Khi xảy ra thế Cướp Cờ (Ko), bàn cờ đánh dấu ô vuông đồng và bạn phải đi ít nhất một nước nơi khác trước khi đánh lại.',
  },
] as const;

export function GoRulesSection() {
  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-2xl border border-[#c8a45e]/45 bg-gradient-to-br from-[#1d1812] via-[#13161d] to-[#261c12] p-5 text-[#f7f0e4] shadow-lg sm:p-7">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl space-y-2.5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#d4b47c]/50 bg-[#d4b47c]/15 px-3 py-1 text-xs font-extrabold text-[#ecd4a0]">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Cẩm Nang Cờ Vây Kyoto Atelier 2027
            </span>
            <h2 className="text-2xl font-black tracking-tight sm:text-3xl">
              Luật Chơi Cờ Vây (9x9 · 13x13 · 19x19)
            </h2>
            <p className="text-sm leading-relaxed text-[#e6dfd2]/90">
              Nghệ thuật bao vây lãnh thổ bằng hai sắc đá Nachi Đen và Hamaguri
              Trắng. Hỗ trợ đầy đủ luật Khí, Cấm Tự Sát, Ko/Superko, bản đồ ước
              lượng Lãnh Thổ và pha đếm điểm Diện Tích chuẩn Trung Quốc.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2.5 lg:w-[340px]">
            {[
              { k: 'Lượt Đầu', v: 'Đen đi trước, Trắng Komi' },
              { k: 'Cỡ Bàn', v: '9x9 · 13x13 · 19x19' },
              { k: 'Kết Ván', v: '2 lần Bỏ Lượt liên tiếp' },
              { k: 'Tính Điểm', v: 'Diện Tích (Quân + Đất)' },
            ].map((item) => (
              <div
                key={item.k}
                className="rounded-xl border border-[#d4b47c]/25 bg-[#1b1a18] p-3"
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
        {GO_BOARD_PRESETS.map((preset) => (
          <article
            key={preset.size}
            className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 shadow-sm"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-[#c8a45e]/15 px-2.5 py-0.5 text-[11px] font-bold text-[#8c6a32] dark:text-[#d4b47c]">
                <Grid3X3 className="h-3 w-3" aria-hidden="true" />
                {preset.badge}
              </span>
              <span className="text-[11px] font-extrabold text-[#8c6a32] dark:text-[#d4b47c]">
                {preset.komi}
              </span>
            </div>
            <h3 className="mt-2.5 text-base font-black text-[var(--ink-primary)]">
              {preset.size}
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
              {preset.desc}
            </p>
          </article>
        ))}
      </section>

      <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {GO_CORE_RULES.map((rule) => (
          <article
            key={rule.num}
            className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 shadow-sm"
          >
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#2b2218] text-xs font-black text-[#ecd4a0]">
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
        <div className="flex items-center gap-2">
          <Scale className="h-5 w-5 text-[#c8a45e]" aria-hidden="true" />
          <h3 className="text-base font-black text-[var(--ink-primary)]">
            Pha Đếm Điểm Diện Tích (Chinese Area Scoring)
          </h3>
        </div>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {[
            {
              icon: Compass,
              title: 'Bỏ Lượt & Đánh Dấu Quân Chết',
              text: 'Khi cả hai bên liên tiếp chọn Bỏ Lượt, trận chuyển sang pha Đếm Điểm. Nhấn vào nhóm quân chết trên bàn để làm mờ và cập nhật lãnh thổ tức thì.',
            },
            {
              icon: Shield,
              title: 'Công Thức Tổng Điểm',
              text: 'Tổng điểm = Số quân sống trên bàn + Số giao điểm trống bao vây hoàn toàn. Bên Trắng được cộng thêm Komi (6.5 hoặc 7.5 điểm) để cân bằng lợi thế đi trước.',
            },
            {
              icon: AlertTriangle,
              title: 'Xác Nhận Hoặc Chơi Tiếp',
              text: 'Nếu còn tranh chấp nhóm quân sống/chết, bấm Chơi Tiếp để chứng minh trực tiếp trên bàn cờ. Khi cả hai bên bấm Xác Nhận Điểm, ván đấu chính thức kết thúc.',
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3.5"
              >
                <p className="flex items-center gap-1.5 text-xs font-extrabold text-[var(--ink-primary)]">
                  <Icon
                    className="h-3.5 w-3.5 text-[#c8a45e]"
                    aria-hidden="true"
                  />
                  {item.title}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
                  {item.text}
                </p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
