'use client';

import {
  Bomb,
  BookOpen,
  Flame,
  Gamepad2,
  Shield,
  Skull,
  Sparkles,
  Zap,
} from 'lucide-react';
import React from 'react';

import { BOMBER_STAGES } from '@/lib/minigame/bomber/stages';

const TERRAIN_GUIDE = [
  {
    name: 'Thùng Dầu Nổ Lan (TNT)',
    desc: 'Phát nổ lan rộng vùng 3x3 ngay lập tức khi dính tia lửa, tạo chuỗi phản ứng Domino siêu đã!',
  },
  {
    name: 'Sàn Băng Trơn',
    desc: 'Trượt tốc độ cao và tăng vận tốc bom khi bị đá xuyên dọc hành lang.',
  },
  {
    name: 'Băng Chuyền & Công Tắc Laser',
    desc: 'Băng chuyền tự động đẩy cả chiến binh lẫn bom đã đặt; dẫm Công Tắc để đóng/mở Cổng Laser.',
  },
  {
    name: 'Cổng Dịch Chuyển (A <-> B)',
    desc: 'Dịch chuyển tức thì cả người chơi lẫn quả bom đang trượt sau khi đá xuyên cổng!',
  },
  {
    name: 'Sàn Nứt & Mạch Dung Nham',
    desc: 'Sàn nứt sẽ sập thành hố dung nham sau khi bước qua; mạch dung nham cảnh báo đỏ trước khi phun.',
  },
  {
    name: 'Bẫy Mìn, Bụi Rậm & Cửa Một Chiều',
    desc: 'Bụi rậm che khuất chiến binh và quái; cửa một chiều chỉ cho phép đi theo đúng hướng mũi tên.',
  },
  {
    name: 'Tia Laser & Sudden Death',
    desc: 'Tia Laser nhấp nháy cảnh báo rồi quét dọc hành lang; cuối trận đấu trường thu hẹp vòng xoắn ốc.',
  },
] as const;

const POWERUP_GUIDE = [
  { tag: '+B', name: '+1 Bom', desc: 'Tăng số lượng bom đặt đồng thời (tối đa 7).' },
  { tag: '+F', name: '+1 Tầm Lửa', desc: 'Mở rộng phạm vi tia nổ theo 4 hướng.' },
  { tag: 'SPD', name: 'Giày Tốc Độ', desc: 'Tăng tốc độ chạy và hỗ trợ lướt góc cực mượt.' },
  { tag: 'SHD', name: 'Khiên Bảo Vệ', desc: 'Chặn đứng 1 lần trúng bom hoặc va chạm quái.' },
  { tag: 'KCK', name: 'Giày Đá Bom', desc: 'Đi húc vào quả bom để đá trượt xuyên làn, băng và cổng!' },
  { tag: 'THR', name: 'Găng Ném Bom (F)', desc: 'Nhấn F hoặc Shift để ném bom bay cầu vồng qua tường.' },
  { tag: 'RMT', name: 'Kích Nổ Từ Xa (E)', desc: 'Chủ động kích nổ bom bằng phím E đúng thời điểm.' },
  { tag: 'PRC', name: 'Bom Xuyên Gạch', desc: 'Tia lửa đâm xuyên nhiều lớp gạch và xuyên khiên Hiệp Sĩ.' },
  { tag: 'ICE', name: 'Bom Băng', desc: 'Đóng băng quái vật thường trong 3.5 giây.' },
  { tag: 'STR', name: 'Sao Bất Tử', desc: 'Miễn nhiễm hoàn toàn sát thương trong 7 giây.' },
  { tag: 'SKL', name: 'Đầu Lâu Nguyền Rủa', desc: 'Gây chậm/đảo phím/tự đặt bom nhưng truyền sang đối thủ khi chạm!' },
] as const;

export function BomberRulesSection() {
  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-amber-500/35 bg-gradient-to-br from-amber-950 via-orange-950 to-slate-950 p-5 text-white shadow-xl sm:p-7">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-400/15 px-3 py-1 text-xs font-extrabold text-amber-200">
          <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
          Cẩm Nang Đặt Boom Đại Chiến HD
        </span>
        <h2 className="mt-2.5 text-2xl font-black tracking-tight sm:text-3xl">
          Hướng Dẫn Điều Khiển, 10+1 Màn Chiến Dịch & 12 Bí Mật Ẩn
        </h2>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-amber-100/90">
          Làm chủ nghệ thuật đặt bom chuỗi Domino, đá bom xuyên Cổng Dịch Chuyển,
          né tia Laser, hạ gục 3 Trùm cuối (Golem Dung Nham, Vua Bom CNC, Deploy
          Thứ 6) và săn trọn bộ 12 Easter Egg độc bản của Code &amp; Cafe!
        </p>

        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {[
            { k: 'Di chuyển', v: 'WASD / Mũi tên' },
            { k: 'Đặt bom', v: 'Phím Space' },
            { k: 'Kích nổ / Ném', v: 'E (Nổ) · F/Shift (Ném)' },
            { k: 'Tạm dừng / Loa', v: 'P (Dừng) · M (Âm thanh)' },
          ].map((ctrl) => (
            <div
              key={ctrl.k}
              className="rounded-xl border border-white/15 bg-white/10 p-3 backdrop-blur-sm"
            >
              <p className="text-[11px] font-semibold text-amber-200">
                {ctrl.k}
              </p>
              <p className="mt-0.5 text-sm font-black text-white">{ctrl.v}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <Flame className="h-5 w-5 text-orange-500" aria-hidden="true" />
          <h3 className="text-lg font-black text-[var(--ink-primary)]">
            Địa Hình Tương Tác & Cơ Chế Bẫy
          </h3>
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {TERRAIN_GUIDE.map((item) => (
            <div
              key={item.name}
              className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 shadow-sm"
            >
              <h4 className="text-sm font-black text-[var(--ink-primary)]">
                {item.name}
              </h4>
              <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
                {item.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <Zap className="h-5 w-5 text-amber-500" aria-hidden="true" />
          <h3 className="text-lg font-black text-[var(--ink-primary)]">
            Vật Phẩm Tăng Sức Mạnh & Đầu Lâu Nguyền Rủa
          </h3>
        </div>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {POWERUP_GUIDE.map((pw) => (
            <div
              key={pw.tag}
              className="flex items-start gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-3 shadow-sm"
            >
              <span className="inline-flex h-9 w-11 shrink-0 items-center justify-center rounded-lg bg-amber-500/20 font-mono text-xs font-black text-amber-700 dark:text-amber-300">
                {pw.tag}
              </span>
              <div>
                <h4 className="text-xs font-black text-[var(--ink-primary)]">
                  {pw.name}
                </h4>
                <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
                  {pw.desc}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <Gamepad2 className="h-5 w-5 text-emerald-500" aria-hidden="true" />
          <h3 className="text-lg font-black text-[var(--ink-primary)]">
            Lộ Trình 10 Màn Chiến Dịch (+ Màn Bí Mật #11)
          </h3>
        </div>
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {BOMBER_STAGES.map((st) => (
            <div
              key={st.stageNumber}
              className={`rounded-xl border p-3.5 ${
                st.isSecret
                  ? 'border-emerald-500/45 bg-emerald-500/10'
                  : 'border-[var(--border-subtle)] bg-[var(--surface-card)]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-black text-amber-700 dark:text-amber-300">
                  {st.isSecret ? 'MÀN BÍ MẬT #11' : `MÀN ${st.stageNumber}`}
                </span>
                {st.bossNameVi ? (
                  <span className="rounded-full bg-rose-500/15 px-2 py-0.5 text-[10px] font-black text-rose-600 dark:text-rose-300">
                    BOSS
                  </span>
                ) : null}
              </div>
              <h4 className="mt-1 text-sm font-black text-[var(--ink-primary)]">
                {st.nameVi}
              </h4>
              <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                {st.mechanicSummaryVi}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-5">
        <div className="flex items-center gap-2 text-amber-800 dark:text-amber-200">
          <Sparkles className="h-5 w-5" aria-hidden="true" />
          <h3 className="text-base font-black">
            12 Easter Egg Bí Mật Đang Chờ Bạn Khám Phá!
          </h3>
        </div>
        <p className="mt-1.5 text-xs leading-relaxed text-[var(--ink-secondary)]">
          Từ Mật Mã Bất Tử cổ điển, Phin Cà Phê Phố Cổ, Vịt Cao Su Debug, quả
          bom Mèo Nổ, thẻ UNO Reverse, hộp Cơ Hội +200.000Đ, Pháo Gà Gunny II cho
          tới Phòng Server 404 lúc 3 giờ sáng. Mở Sổ Tay Bí Mật ngay tại Sảnh
          hoặc trong trận để theo dõi tiến độ săn lùng của bạn!
        </p>
        <div className="mt-3 flex flex-wrap gap-3 text-xs font-bold text-[var(--ink-secondary)]">
          <span className="inline-flex items-center gap-1">
            <Bomb className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
            Chuỗi nổ Domino x5+
          </span>
          <span className="inline-flex items-center gap-1">
            <Shield className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
            Vịt Cao Su đỡ đòn
          </span>
          <span className="inline-flex items-center gap-1">
            <Skull className="h-3.5 w-3.5 text-rose-600" aria-hidden="true" />
            Danh hiệu Deploy Chiều Thứ 6
          </span>
        </div>
      </section>
    </div>
  );
}
