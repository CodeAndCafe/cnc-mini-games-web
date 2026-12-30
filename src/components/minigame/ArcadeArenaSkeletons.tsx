'use client';

import { Bomb, Cloud, Crosshair, Crown, Dices, Flame, Sparkles } from 'lucide-react';
import React from 'react';

export function MonopolyArenaSkeleton() {
  return (
    <section
      aria-label="Đang tải bàn đấu Ai Là Tỷ Phú?"
      className="space-y-4 pb-24 lg:pb-6"
    >
      <div className="flex min-h-[64px] items-center justify-between gap-2 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-4 py-2.5 shadow-sm">
        <div className="flex items-center gap-2">
          <div className="h-6 w-28 animate-pulse rounded-lg bg-[var(--surface-elevated)]" />
          <div className="h-6 w-32 animate-pulse rounded-lg bg-[var(--surface-elevated)]" />
        </div>
        <div className="flex items-center gap-2">
          <div className="h-11 w-11 animate-pulse rounded-xl bg-[var(--surface-elevated)]" />
          <div className="h-11 w-28 animate-pulse rounded-xl bg-[var(--surface-elevated)]" />
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-12">
        <div className="order-2 space-y-2.5 lg:order-1 lg:col-span-3">
          {[0, 1, 2, 3].map((slot) => (
            <div
              key={slot}
              className="h-[132px] animate-pulse rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)]"
            />
          ))}
        </div>
        <div className="order-1 lg:order-2 lg:col-span-6">
          <div className="mx-auto aspect-square w-full max-w-[720px] rounded-3xl border-2 border-amber-500/35 bg-gradient-to-br from-emerald-950/90 via-emerald-900/80 to-slate-950/90 p-4 shadow-xl">
            <div className="flex h-full w-full flex-col items-center justify-center gap-3 rounded-2xl border border-amber-400/25 bg-slate-950/35 text-center">
              <Sparkles
                className="h-8 w-8 animate-pulse text-amber-300"
                aria-hidden="true"
              />
              <p className="text-sm font-extrabold tracking-wide text-amber-200">
                Đang chuẩn bị bàn cờ Tỷ Phú Việt Nam...
              </p>
              <p className="text-xs text-emerald-200/80">
                Khởi tạo 40 ô danh thắng & bộ xúc xắc 3D
              </p>
            </div>
          </div>
        </div>
        <div className="order-3 space-y-4 lg:col-span-3">
          <div className="h-[224px] animate-pulse rounded-2xl border-2 border-amber-500/25 bg-[var(--surface-card)]" />
          <div className="h-[340px] animate-pulse rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)]" />
        </div>
      </div>
    </section>
  );
}

export function GunnyArenaSkeleton() {
  return (
    <section
      aria-label="Đang nạp chiến trường Gunny II HD"
      className="space-y-3 pb-10"
    >
      <div className="flex min-h-[60px] items-center justify-between gap-2 rounded-2xl border border-sky-500/35 bg-[var(--surface-card)] px-4 py-2.5 shadow-sm">
        <div className="flex items-center gap-2">
          <div className="h-7 w-28 animate-pulse rounded-lg bg-[var(--surface-elevated)]" />
          <div className="h-7 w-24 animate-pulse rounded-lg bg-[var(--surface-elevated)]" />
        </div>
        <div className="h-11 w-24 animate-pulse rounded-xl bg-[var(--surface-elevated)]" />
      </div>

      <div className="relative aspect-[16/9] w-full overflow-hidden rounded-3xl border-2 border-sky-500/40 bg-gradient-to-br from-sky-950 via-indigo-950 to-slate-950 shadow-xl">
        <div className="flex h-full w-full flex-col items-center justify-center gap-3 p-6 text-center">
          <Crosshair
            className="h-9 w-9 animate-pulse text-amber-300"
            aria-hidden="true"
          />
          <p className="text-sm font-black tracking-wide text-white sm:text-base">
            Đang nạp chiến trường Gunny II HD...
          </p>
          <p className="text-xs text-sky-200/85">
            Khởi tạo địa hình phá hủy 2 lớp, vật lý gió và kho vũ khí
          </p>
        </div>
      </div>

      <div className="h-[136px] w-full animate-pulse rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)]" />
    </section>
  );
}

export function UnoArenaSkeleton() {
  return (
    <section
      aria-label="Đang trải thảm bàn đấu UNO Studio-HD"
      className="space-y-3 pb-10"
    >
      <div className="flex min-h-[60px] items-center justify-between gap-2 rounded-2xl border border-rose-500/35 bg-[var(--surface-card)] px-4 py-2.5 shadow-sm">
        <div className="flex items-center gap-2">
          <div className="h-7 w-28 animate-pulse rounded-lg bg-[var(--surface-elevated)]" />
          <div className="h-7 w-24 animate-pulse rounded-lg bg-[var(--surface-elevated)]" />
        </div>
        <div className="h-11 w-24 animate-pulse rounded-xl bg-[var(--surface-elevated)]" />
      </div>

      <div className="relative min-h-[540px] w-full overflow-hidden rounded-3xl border-2 border-rose-500/40 bg-gradient-to-br from-rose-950 via-slate-950 to-amber-950 shadow-xl">
        <div className="flex h-full min-h-[540px] w-full flex-col items-center justify-center gap-3 p-6 text-center">
          <Flame
            className="h-10 w-10 animate-pulse text-amber-300"
            aria-hidden="true"
          />
          <p className="text-sm font-black tracking-wide text-white sm:text-base">
            Đang trải thảm bàn đấu UNO Studio-HD...
          </p>
          <p className="text-xs text-rose-200/85">
            Khởi tạo bộ bài, nhân vật Chibi và hiệu ứng âm thanh
          </p>
        </div>
      </div>
    </section>
  );
}

export function KittensArenaSkeleton() {
  return (
    <section
      aria-label="Đang mở bàn đấu Mèo Nổ Đại Chiến HD"
      className="space-y-3 pb-10"
    >
      <div className="flex min-h-[60px] items-center justify-between gap-2 rounded-2xl border border-orange-500/35 bg-[var(--surface-card)] px-4 py-2.5 shadow-sm">
        <div className="flex items-center gap-2">
          <div className="h-7 w-28 animate-pulse rounded-lg bg-[var(--surface-elevated)]" />
          <div className="h-7 w-24 animate-pulse rounded-lg bg-[var(--surface-elevated)]" />
        </div>
        <div className="h-11 w-24 animate-pulse rounded-xl bg-[var(--surface-elevated)]" />
      </div>

      <div className="relative min-h-[540px] w-full overflow-hidden rounded-3xl border-2 border-orange-500/40 bg-gradient-to-br from-orange-950 via-slate-950 to-red-950 shadow-xl">
        <div className="flex h-full min-h-[540px] w-full flex-col items-center justify-center gap-3 p-6 text-center">
          <Bomb
            className="h-10 w-10 animate-pulse text-amber-300"
            aria-hidden="true"
          />
          <p className="text-sm font-black tracking-wide text-white sm:text-base">
            Đang mở bàn đấu Mèo Nổ Đại Chiến HD...
          </p>
          <p className="text-xs text-orange-200/85">
            Trộn bộ bài bom, nạp Mèo Chibi HD và hiệu ứng âm thanh
          </p>
        </div>
      </div>
    </section>
  );
}

export function BomberArenaSkeleton() {
  return (
    <section
      aria-label="Đang nạp đấu trường Đặt Boom Đại Chiến HD"
      className="space-y-3 pb-10"
    >
      <div className="flex min-h-[60px] items-center justify-between gap-2 rounded-2xl border border-amber-500/35 bg-[var(--surface-card)] px-4 py-2.5 shadow-sm">
        <div className="flex items-center gap-2">
          <div className="h-7 w-28 animate-pulse rounded-lg bg-[var(--surface-elevated)]" />
          <div className="h-7 w-24 animate-pulse rounded-lg bg-[var(--surface-elevated)]" />
        </div>
        <div className="h-11 w-24 animate-pulse rounded-xl bg-[var(--surface-elevated)]" />
      </div>

      <div className="relative min-h-[520px] w-full overflow-hidden rounded-3xl border-2 border-amber-500/40 bg-gradient-to-br from-amber-950 via-slate-950 to-orange-950 shadow-xl">
        <div className="flex h-full min-h-[520px] w-full flex-col items-center justify-center gap-3 p-6 text-center">
          <Bomb
            className="h-10 w-10 animate-pulse text-amber-300"
            aria-hidden="true"
          />
          <p className="text-sm font-black tracking-wide text-white sm:text-base">
            Đang nạp đấu trường Đặt Boom Đại Chiến HD...
          </p>
          <p className="text-xs text-amber-200/85">
            Khởi tạo lưới 15x11, địa hình tương tác và hiệu ứng Domino 60fps
          </p>
        </div>
      </div>
    </section>
  );
}

export function LudoArenaSkeleton() {
  return (
    <section
      aria-label="Đang mở bàn cờ Cờ Cá Ngựa HD"
      className="space-y-3 pb-10"
    >
      <div className="flex min-h-[60px] items-center justify-between gap-2 rounded-2xl border border-violet-500/35 bg-[var(--surface-card)] px-4 py-2.5 shadow-sm">
        <div className="flex items-center gap-2">
          <div className="h-7 w-28 animate-pulse rounded-lg bg-[var(--surface-elevated)]" />
          <div className="h-7 w-24 animate-pulse rounded-lg bg-[var(--surface-elevated)]" />
        </div>
        <div className="h-11 w-24 animate-pulse rounded-xl bg-[var(--surface-elevated)]" />
      </div>

      <div className="relative min-h-[540px] w-full overflow-hidden rounded-3xl border-2 border-violet-500/40 bg-gradient-to-br from-violet-950 via-indigo-950 to-slate-950 shadow-xl">
        <div className="flex h-full min-h-[540px] w-full flex-col items-center justify-center gap-3 p-6 text-center">
          <Dices
            className="h-10 w-10 animate-pulse text-amber-300"
            aria-hidden="true"
          />
          <p className="text-sm font-black tracking-wide text-white sm:text-base">
            Đang mở bàn cờ Cờ Cá Ngựa HD 60fps...
          </p>
          <p className="text-xs text-violet-200/85">
            Khởi tạo đường đua 56 ô, bộ xúc xắc 3D và hiệu ứng đá ngựa mượt mà
          </p>
        </div>
      </div>
    </section>
  );
}

export function BauCuaArenaSkeleton() {
  return (
    <section
      aria-label="Đang trải sòng Bầu Cua Tôm Cá 3D"
      className="space-y-3 pb-10"
    >
      <div className="flex min-h-[60px] items-center justify-between gap-2 rounded-2xl border border-rose-500/40 bg-[var(--surface-card)] px-4 py-2.5 shadow-sm">
        <div className="flex items-center gap-2">
          <div className="h-7 w-28 animate-pulse rounded-lg bg-[var(--surface-elevated)]" />
          <div className="h-7 w-24 animate-pulse rounded-lg bg-[var(--surface-elevated)]" />
        </div>
        <div className="h-11 w-24 animate-pulse rounded-xl bg-[var(--surface-elevated)]" />
      </div>

      <div className="relative min-h-[540px] w-full overflow-hidden rounded-3xl border-2 border-amber-400/45 bg-gradient-to-br from-rose-950 via-red-950 to-amber-950 shadow-xl">
        <div className="flex h-full min-h-[540px] w-full flex-col items-center justify-center gap-3 p-6 text-center">
          <Sparkles
            className="h-10 w-10 animate-pulse text-amber-300"
            aria-hidden="true"
          />
          <p className="text-sm font-black tracking-wide text-white sm:text-base">
            Đang khai sòng Bầu Cua Tôm Cá 3D...
          </p>
          <p className="text-xs text-amber-200/85">
            Khởi tạo bát gốm 3D, 3 xúc xắc 6 mặt và hiệu ứng hoa mai pháo tết
          </p>
        </div>
      </div>
    </section>
  );
}

export function SkyGardenArenaSkeleton() {
  return (
    <section
      aria-label="Đang mở Khu Vườn Trên Mây"
      className="space-y-3 pb-10"
    >
      <div className="flex min-h-[60px] items-center justify-between gap-2 rounded-2xl border border-emerald-500/40 bg-[var(--surface-card)] px-4 py-2.5 shadow-sm">
        <div className="flex items-center gap-2">
          <div className="h-7 w-28 animate-pulse rounded-lg bg-[var(--surface-elevated)]" />
          <div className="h-7 w-24 animate-pulse rounded-lg bg-[var(--surface-elevated)]" />
        </div>
        <div className="h-11 w-24 animate-pulse rounded-xl bg-[var(--surface-elevated)]" />
      </div>

      <div className="relative min-h-[540px] w-full overflow-hidden rounded-3xl border-2 border-emerald-400/45 bg-gradient-to-br from-emerald-950 via-teal-950 to-sky-950 shadow-xl">
        <div className="flex h-full min-h-[540px] w-full flex-col items-center justify-center gap-3 p-6 text-center">
          <Cloud
            className="h-10 w-10 animate-pulse text-sky-300"
            aria-hidden="true"
          />
          <p className="text-sm font-black tracking-wide text-white sm:text-base">
            Đang mở Khu Vườn Trên Mây 60fps...
          </p>
          <p className="text-xs text-emerald-200/85">
            Khởi tạo 6 tầng mây, 48 chậu phép, 24 loài cây và Khinh Khí Cầu
          </p>
        </div>
      </div>
    </section>
  );
}

export function BoardArenaSkeleton() {
  return (
    <section
      aria-label="Đang mở bàn cờ Atelier 2027"
      className="space-y-3 pb-10"
    >
      <div className="flex min-h-[60px] items-center justify-between gap-2 rounded-2xl border border-[#c8a45e]/40 bg-[var(--surface-card)] px-4 py-2.5 shadow-sm">
        <div className="flex items-center gap-2">
          <div className="h-7 w-28 animate-pulse rounded-lg bg-[var(--surface-elevated)]" />
          <div className="h-7 w-24 animate-pulse rounded-lg bg-[var(--surface-elevated)]" />
        </div>
        <div className="h-11 w-24 animate-pulse rounded-xl bg-[var(--surface-elevated)]" />
      </div>

      <div className="relative min-h-[540px] w-full overflow-hidden rounded-3xl border-2 border-[#c8a45e]/45 bg-gradient-to-br from-slate-950 via-stone-950 to-slate-900 shadow-xl">
        <div className="flex h-full min-h-[540px] w-full flex-col items-center justify-center gap-3 p-6 text-center">
          <Crown
            className="h-10 w-10 animate-pulse text-[#d4b47c]"
            aria-hidden="true"
          />
          <p className="text-sm font-black tracking-wide text-white sm:text-base">
            Đang trải bàn cờ Atelier 2027...
          </p>
          <p className="text-xs text-slate-300">
            Khởi tạo bàn cờ đá cẩm thạch, đồng hồ thi đấu và trí tuệ nhân tạo
          </p>
        </div>
      </div>
    </section>
  );
}
