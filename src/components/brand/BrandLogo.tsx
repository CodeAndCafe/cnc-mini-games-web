'use client';

import React, { useId } from 'react';

import { cn } from '@/lib/utils';

export type BrandLogoVariant = 'horizontal' | 'mark' | 'lockup' | 'monochrome';
export type BrandLogoSize = 'sm' | 'md' | 'lg';

export interface BrandLogoProps {
  variant?: BrandLogoVariant;
  size?: BrandLogoSize;
  showSubBrand?: boolean;
  subBrandLabel?: string;
  className?: string;
}

const LEFT_BRACKET_PATH = 'M 16.2 13.64 L 5.64 25.96 L 16.2 38.28';
const RIGHT_BRACKET_PATH = 'M 41.72 13.64 L 52.28 25.96 L 48.85 29.96';
const BEAN_LEFT_PATH =
  'M 33.1 10.45 C 28.01 9.81 24.08 15.81 21.47 23.38 C 18.87 30.95 18.27 38.1 22.67 40.74 C 22.56 35.21 24.31 30.13 27.88 25.59 C 31.44 21.04 33.19 15.97 33.1 10.45 Z';
const BEAN_RIGHT_PATH =
  'M 35.25 11.18 C 39.65 13.82 39.05 20.97 36.45 28.54 C 33.84 36.11 29.91 42.11 24.82 41.47 C 24.73 35.95 26.48 30.88 30.04 26.33 C 33.61 21.79 35.36 16.71 35.25 11.18 Z';
const GAMEPAD_BODY_PATH =
  'M 41.3 39.6 H 52.3 C 55.9 39.6 58.6 42.2 59.3 45.9 L 59.8 50.4 C 60.2 53.3 58.0 55.8 55.1 55.8 C 53.3 55.8 51.8 54.8 51.0 53.2 L 49.8 51.3 H 43.8 L 42.6 53.2 C 41.8 54.8 40.3 55.8 38.5 55.8 C 35.6 55.8 33.4 53.3 33.8 50.4 L 34.3 45.9 C 35.0 42.2 37.7 39.6 41.3 39.6 Z';
const GAMEPAD_DPAD_STROKE = 'M 41.6 42.8 V 48.4 M 38.8 45.6 H 44.4';
const GAMEPAD_MONO_CUTOUT =
  `${GAMEPAD_BODY_PATH} ` +
  'M 40.7 42.7 H 42.5 V 44.7 H 44.5 V 46.5 H 42.5 V 48.5 H 40.7 V 46.5 H 38.7 V 44.7 H 40.7 Z ' +
  'M 50.8 45.45 A 1.45 1.45 0 1 0 50.8 48.35 A 1.45 1.45 0 1 0 50.8 45.45 Z ' +
  'M 54.0 42.85 A 1.45 1.45 0 1 0 54.0 45.75 A 1.45 1.45 0 1 0 54.0 42.85 Z';

const MARK_SIZE_CLASSES: Record<BrandLogoSize, string> = {
  sm: 'h-7 w-7',
  md: 'h-9 w-9',
  lg: 'h-14 w-14',
};

const HORIZONTAL_CONFIG: Record<
  BrandLogoSize,
  { wrapper: string; icon: string; wordmark: string; subBrand: string }
> = {
  sm: {
    wrapper: 'gap-2',
    icon: 'h-7 w-7',
    wordmark: 'text-sm leading-none',
    subBrand: 'text-[9px] leading-none',
  },
  md: {
    wrapper: 'gap-2 sm:gap-2.5',
    icon: 'h-8 w-8 sm:h-9 sm:w-9',
    wordmark: 'text-base leading-none sm:text-[17px]',
    subBrand: 'text-[9.5px] leading-none',
  },
  lg: {
    wrapper: 'gap-3',
    icon: 'h-11 w-11',
    wordmark: 'text-2xl leading-none',
    subBrand: 'text-[11px] leading-none',
  },
};

const LOCKUP_CONFIG: Record<
  BrandLogoSize,
  { wrapper: string; icon: string; wordmark: string; subBrand: string }
> = {
  sm: {
    wrapper: 'gap-1.5',
    icon: 'h-10 w-10',
    wordmark: 'text-lg leading-tight',
    subBrand: 'text-[10px]',
  },
  md: {
    wrapper: 'gap-2',
    icon: 'h-14 w-14',
    wordmark: 'text-2xl leading-tight',
    subBrand: 'text-[11px]',
  },
  lg: {
    wrapper: 'gap-2.5',
    icon: 'h-16 w-16',
    wordmark: 'text-3xl leading-tight',
    subBrand: 'text-xs',
  },
};

function BrandEmblemSvg({
  monochrome = false,
  decorative = false,
  className,
}: {
  monochrome?: boolean;
  decorative?: boolean;
  className?: string;
}) {
  const rawId = useId();
  const uid = rawId.replace(/[^a-zA-Z0-9_-]/g, '');

  if (monochrome) {
    return (
      <svg
        viewBox="0 0 64 64"
        fill="none"
        className={cn('shrink-0', className)}
        role={decorative ? undefined : 'img'}
        aria-label={decorative ? undefined : 'Code & Cafe Mini-Games'}
        aria-hidden={decorative ? true : undefined}
      >
        <path
          d={LEFT_BRACKET_PATH}
          stroke="currentColor"
          strokeWidth="5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d={RIGHT_BRACKET_PATH}
          stroke="currentColor"
          strokeWidth="5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path d={BEAN_LEFT_PATH} fill="currentColor" />
        <path d={BEAN_RIGHT_PATH} fill="currentColor" />
        <path
          d={GAMEPAD_MONO_CUTOUT}
          fill="currentColor"
          fillRule="evenodd"
        />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      className={cn('shrink-0', className)}
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : 'Code & Cafe Mini-Games'}
      aria-hidden={decorative ? true : undefined}
    >
      <defs>
        <linearGradient
          id={`${uid}-br`}
          x1="5"
          y1="14"
          x2="54"
          y2="40"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="var(--brand-bracket-start,#0f172a)" />
          <stop offset="100%" stopColor="var(--brand-bracket-end,#334155)" />
        </linearGradient>
        <linearGradient
          id={`${uid}-bn`}
          x1="18"
          y1="10"
          x2="40"
          y2="43"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="var(--brand-bean-start,#d98032)" />
          <stop offset="100%" stopColor="var(--brand-bean-end,#8f4212)" />
        </linearGradient>
        <linearGradient
          id={`${uid}-bs`}
          x1="20"
          y1="10"
          x2="40"
          y2="43"
          gradientUnits="userSpaceOnUse"
        >
          <stop
            offset="0%"
            stopColor="var(--brand-bean-shade-start,#c46d22)"
          />
          <stop offset="100%" stopColor="var(--brand-bean-shade-end,#7b360d)" />
        </linearGradient>
        <linearGradient
          id={`${uid}-gm`}
          x1="34"
          y1="40"
          x2="60"
          y2="56"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="var(--brand-game-start,#0071e3)" />
          <stop offset="100%" stopColor="var(--brand-game-end,#059669)" />
        </linearGradient>
      </defs>
      <path
        d={LEFT_BRACKET_PATH}
        stroke={`url(#${uid}-br)`}
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d={RIGHT_BRACKET_PATH}
        stroke={`url(#${uid}-br)`}
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path d={BEAN_LEFT_PATH} fill={`url(#${uid}-bn)`} />
      <path d={BEAN_RIGHT_PATH} fill={`url(#${uid}-bs)`} />
      <path d={GAMEPAD_BODY_PATH} fill={`url(#${uid}-gm)`} />
      <path
        d={GAMEPAD_DPAD_STROKE}
        stroke="#ffffff"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle cx="50.8" cy="46.9" r="1.45" fill="#ffffff" />
      <circle cx="54" cy="44.3" r="1.45" fill="#ffffff" />
    </svg>
  );
}

function BrandWordmarkText({ className }: { className: string }) {
  return (
    <span className={className}>
      <span>Code</span>{' '}
      <span className="font-semibold text-[var(--brand-amp,#a85218)]">
        &amp;
      </span>{' '}
      <span>Cafe</span>
    </span>
  );
}

export default function BrandLogo({
  variant = 'horizontal',
  size = 'md',
  showSubBrand = true,
  subBrandLabel = 'Mini-Games',
  className,
}: BrandLogoProps) {
  if (variant === 'mark') {
    return (
      <span className="inline-flex shrink-0">
        <BrandEmblemSvg className={cn(MARK_SIZE_CLASSES[size], className)} />
      </span>
    );
  }

  if (variant === 'monochrome') {
    return (
      <BrandEmblemSvg
        monochrome
        className={cn(MARK_SIZE_CLASSES[size], className)}
      />
    );
  }

  if (variant === 'lockup') {
    const cfg = LOCKUP_CONFIG[size];
    return (
      <span
        className={cn(
          'inline-flex flex-col items-center text-center text-[var(--color-01)]',
          cfg.wrapper,
          className,
        )}
      >
        <BrandEmblemSvg decorative className={cfg.icon} />
        <span className="flex flex-col items-center gap-0.5">
          <BrandWordmarkText
            className={cn(
              'font-sans font-extrabold tracking-tight text-current',
              cfg.wordmark,
            )}
          />
          {showSubBrand ? (
            <span
              className={cn(
                'font-extrabold uppercase tracking-[0.14em] text-[var(--brand-game-end,#059669)]',
                cfg.subBrand,
              )}
              style={{
                backgroundImage:
                  'linear-gradient(90deg, var(--brand-game-start, #0071e3), var(--brand-game-end, #059669))',
                WebkitBackgroundClip: 'text',
                backgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
              }}
            >
              {subBrandLabel}
            </span>
          ) : null}
        </span>
      </span>
    );
  }

  const cfg = HORIZONTAL_CONFIG[size];
  return (
    <span
      className={cn(
        'inline-flex min-w-0 items-center text-[var(--color-01)]',
        cfg.wrapper,
        className,
      )}
    >
      <BrandEmblemSvg decorative className={cfg.icon} />
      <span className="flex min-w-0 flex-col gap-0.5">
        <BrandWordmarkText
          className={cn(
            'truncate whitespace-nowrap font-sans font-extrabold tracking-tight text-current',
            cfg.wordmark,
          )}
        />
        {showSubBrand ? (
          <span
            className={cn(
              'truncate whitespace-nowrap font-extrabold uppercase tracking-[0.14em] text-[var(--brand-game-end,#059669)]',
              cfg.subBrand,
            )}
            style={{
              backgroundImage:
                'linear-gradient(90deg, var(--brand-game-start, #0071e3), var(--brand-game-end, #059669))',
              WebkitBackgroundClip: 'text',
              backgroundClip: 'text',
              WebkitTextFillColor: 'transparent',
            }}
          >
            {subBrandLabel}
          </span>
        ) : null}
      </span>
    </span>
  );
}
