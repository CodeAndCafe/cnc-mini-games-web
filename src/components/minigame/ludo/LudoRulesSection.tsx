'use client';

import {
  BookOpen,
  Crown,
  Dices,
  Shield,
  Sparkles,
  Swords,
  Zap,
} from 'lucide-react';
import React from 'react';

export function LudoRulesSection() {
  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-violet-500/35 bg-gradient-to-br from-violet-950 via-indigo-950 to-slate-950 p-5 text-white shadow-xl sm:p-7">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-400/40 bg-violet-400/15 px-3 py-1 text-xs font-extrabold text-violet-200">
          <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
          Cẩm Nang Cờ Cá Ngựa HD
        </span>
        <h2 className="mt-2.5 text-2xl font-black tracking-tight sm:text-3xl">
          Luật Cổ Điển Việt Nam 2 Xúc Xắc & Siêu Tốc Turbo Arcade
        </h2>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-violet-100/90">
          Nắm vững toàn bộ quy tắc Cờ Cá Ngựa Việt Nam chuẩn ngược chiều kim
          đồng hồ trên đường đua 56 ô: tung Đôi hoặc 1-6 để xuất chuồng, đi
          ngang qua đối thủ trên đường chạy đá thẳng về chuồng và khóa trọn 4
          vương miện bậc 6-5-4-3 để vô địch!
        </p>

        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {[
            { k: 'Tung / Đi nhanh', v: 'Phím Space' },
            { k: 'Chọn quân ngựa', v: 'Phím 1 - 4 hoặc Click' },
            { k: 'Chuyển nước đi', v: 'Phím Tab' },
            { k: 'Đồ họa 3D/2.5D/2D', v: 'Đổi trực tiếp trên thanh HUD' },
          ].map((ctrl) => (
            <div
              key={ctrl.k}
              className="rounded-xl border border-white/15 bg-white/10 p-3"
            >
              <p className="text-[11px] font-semibold text-violet-200">
                {ctrl.k}
              </p>
              <p className="mt-0.5 text-xs font-black text-white">{ctrl.v}</p>
            </div>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <section className="space-y-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-sm">
          <h3 className="inline-flex items-center gap-2 text-base font-black text-[var(--ink-primary)]">
            <Dices className="h-4 w-4 text-violet-500" aria-hidden="true" />
            1. Chế Độ Cổ Điển Việt Nam (2 Xúc Xắc)
          </h3>
          <ul className="list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-[var(--ink-secondary)]">
            <li>
              <strong>Xuất chuồng:</strong> Tung ra <strong>Đôi</strong> (hai
              viên giống nhau) hoặc cặp <strong>1-6</strong> để đưa 1 quân ngựa
              lên ô xuất phát.
            </li>
            <li>
              <strong>Di chuyển linh hoạt:</strong> Có thể đi tách từng viên xúc
              xắc cho 2 quân ngựa khác nhau hoặc cộng gộp 2 viên cho 1 quân ngựa
              duy nhất.
            </li>
            <li>
              <strong>Thêm lượt & Tam Đôi:</strong> Tung Đôi, 1-6, Đá Ngựa hoặc
              Khóa Vương Miện đều được thưởng <strong>+1 lượt</strong>. Riêng
              tung <strong>3 lần Đôi liên tiếp</strong> sẽ bị Tam Đôi mất lượt!
            </li>
          </ul>
        </section>

        <section className="space-y-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-sm">
          <h3 className="inline-flex items-center gap-2 text-base font-black text-[var(--ink-primary)]">
            <Zap className="h-4 w-4 text-sky-500" aria-hidden="true" />
            2. Chế Độ Siêu Tốc Turbo Arcade (1 Xúc Xắc)
          </h3>
          <ul className="list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-[var(--ink-secondary)]">
            <li>
              <strong>Xuất chuồng nhanh:</strong> Chỉ cần tung ra <strong>1</strong>{' '}
              hoặc <strong>6</strong> là được xuất chuồng ngay (tung 6 được
              thưởng +1 lượt).
            </li>
            <li>
              <strong>Ô Tăng Tốc (+3):</strong> Dừng chân trên các ô Boost sẽ
              tự động phi vọt thêm 3 bước liên tiếp.
            </li>
            <li>
              <strong>Ô Bí Ẩn (?):</strong> Kích hoạt ngẫu nhiên 1 trong 4 hiệu
              ứng: Khiên bảo vệ chống bị đá, +1 Lượt, Phi vọt +2 bước hoặc
              Jackpot +300 điểm!
            </li>
          </ul>
        </section>

        <section className="space-y-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-sm">
          <h3 className="inline-flex items-center gap-2 text-base font-black text-[var(--ink-primary)]">
            <Swords className="h-4 w-4 text-rose-500" aria-hidden="true" />
            3. Luật Đá Ngựa Trên Đường Đi & Ô Ngôi Sao An Toàn
          </h3>
          <ul className="list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-[var(--ink-secondary)]">
            <li>
              <strong>Đi ngang qua đá thẳng về chuồng:</strong> Trên vòng đua 56
              ô ngược chiều kim đồng hồ, khi quân ngựa phi qua hoặc đáp trúng ô
              có ngựa đối thủ sẽ <strong>đá bay toàn bộ đối thủ trên đường đi</strong>{' '}
              về lại chuồng gốc và thưởng ngay +1 lượt!
            </li>
            <li>
              <strong>Quân đồng minh & Cột chuồng 1-6:</strong> Được phép chạy
              vượt qua quân cùng màu trên đường đua (nhưng không dừng đè lên
              cùng ô). Riêng trong <strong>cột chuồng 6 bậc</strong> vẫn giữ luật
              không nhảy vượt quân phía trước.
            </li>
            <li>
              <strong>Ô Ngôi Sao An Toàn:</strong> 4 ô Ngôi Sao Vàng ở 4 góc
              ngoặt (ô 6, 20, 34, 48) và quân có Khiên bảo vệ không thể bị đá!
            </li>
          </ul>
        </section>

        <section className="space-y-2.5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-sm">
          <h3 className="inline-flex items-center gap-2 text-base font-black text-[var(--ink-primary)]">
            <Crown className="h-4 w-4 text-amber-500" aria-hidden="true" />
            4. Leo Chuồng Khóa Vương Miện (6 -&gt; 5 -&gt; 4 -&gt; 3)
          </h3>
          <ul className="list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-[var(--ink-secondary)]">
            <li>
              Đi hết 56 ô sẽ rẽ vào cột chuồng 6 bậc màu riêng của bạn (bậc 1
              đến bậc 6).
            </li>
            <li>
              Quân đầu tiên chạm <strong>bậc 6</strong> sẽ khóa Vương Miện vĩnh
              viễn; các quân tiếp theo khóa lần lượt <strong>bậc 5</strong>,{' '}
              <strong>bậc 4</strong> và <strong>bậc 3</strong>.
            </li>
            <li>
              Người đầu tiên khóa đủ <strong>4/4 Vương Miện</strong> sẽ kích
              hoạt pháo hoa chiến thắng và cộng điểm ELO!
            </li>
          </ul>
        </section>
      </div>

      <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/35 bg-amber-500/10 p-4 text-xs">
        <div className="flex items-center gap-2 text-amber-900 dark:text-amber-200">
          <Shield className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="font-bold">
            Mọi ván đấu Cờ Cá Ngựa HD đều được kiểm chứng kết quả minh bạch qua
            Result Verifier và đồng bộ Bảng Vàng ELO giữa Web & Mobile!
          </span>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-violet-600 px-3 py-1 font-black text-white">
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          4 Chủ Đề Bàn Cờ HD
        </span>
      </section>
    </div>
  );
}
