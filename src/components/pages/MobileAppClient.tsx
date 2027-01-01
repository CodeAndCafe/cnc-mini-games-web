'use client';

import {
  BookOpen,
  Gamepad2,
  KeyRound,
  type LucideIcon,
  QrCode,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trophy,
  Wifi,
} from 'lucide-react';
import React, { useCallback, useEffect, useRef, useState } from 'react';

import { useTranslation } from '@/lib/i18n/engine';
import { getVisibleMiniGameCatalog } from '@/lib/minigame/registry';
import {
  FALLBACK_MOBILE_RELEASE,
  formatApkSize,
  type IMobileAppRelease,
} from '@/lib/mobile-app/release';
import { useAuthViewer } from '@/hooks/useAuthViewer';

import BrandLogo from '@/components/brand/BrandLogo';
import MobilePhonePreview, {
  type PreviewTabId,
} from '@/components/pages/MobilePhonePreview';

function SpriteIcon({ id, className }: { id: string; className: string }) {
  return (
    <svg className={className} aria-hidden="true">
      <use href={`/s.svg#${id}`} />
    </svg>
  );
}

export interface MobileAppClientProps {
  release: IMobileAppRelease;
}

function truncateDigest(digest: string): string {
  if (digest.length <= 24) return digest;
  return `${digest.slice(0, 14)}...${digest.slice(-12)}`;
}

const PUBLIC_CHANGELOG_HIGHLIGHTS: readonly string[] = [
  'Trọn bộ 5 trò chơi cờ truyền thống: Cờ Vua, Cờ Tướng, Cờ Domino, Cờ Vây và Cờ Cá Ngựa HD với đồ họa sắc nét 60fps.',
  'Hỗ trợ đấu Bot AI ngoại tuyến, lập phòng Online mã 6 ký tự và đồng bộ Bảng Vàng ELO giữa Web và Android.',
  'Đăng nhập tài khoản thành viên Code & Cafe SSO để đồng bộ hồ sơ và mở khóa thêm thư viện trò chơi thành viên.',
];

export default function MobileAppClient({ release }: MobileAppClientProps) {
  const { t } = useTranslation();
  const viewer = useAuthViewer();
  const isAuthenticated = viewer.isAuthenticated;
  const visibleCatalog = getVisibleMiniGameCatalog(isAuthenticated);
  const [previewTab, setPreviewTab] = useState<PreviewTabId>('hub');
  const [mounted, setMounted] = useState(false);
  const [copiedKey, setCopiedKey] = useState<'link' | 'sha256' | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    setMounted(true);
    return () => {
      if (copyTimerRef.current !== null) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleCopy = useCallback(
    async (kind: 'link' | 'sha256', value: string) => {
      try {
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(value);
        } else {
          const textarea = document.createElement('textarea');
          textarea.value = value;
          textarea.style.position = 'fixed';
          textarea.style.opacity = '0';
          document.body.appendChild(textarea);
          textarea.select();
          document.execCommand('copy');
          document.body.removeChild(textarea);
        }
        setCopiedKey(kind);
        if (copyTimerRef.current !== null) {
          clearTimeout(copyTimerRef.current);
        }
        copyTimerRef.current = setTimeout(() => {
          setCopiedKey(null);
          copyTimerRef.current = null;
        }, 2200);
      } catch {
        // Ignore clipboard denial gracefully
      }
    },
    [],
  );

  const sizeLabel = formatApkSize(release.sizeBytes);
  const signingLabel = release.signingSchemes.join(' / ');
  const currentChangelog = isAuthenticated
    ? release.changelog.vi && release.changelog.vi.length > 0
      ? release.changelog.vi
      : FALLBACK_MOBILE_RELEASE.changelog.vi
    : PUBLIC_CHANGELOG_HIGHLIGHTS;

  const platformHighlightsRaw = t('mobileApp.platformHighlights', {
    returnObjects: true,
  });
  const platformHighlights = Array.isArray(platformHighlightsRaw)
    ? platformHighlightsRaw.filter(
        (item): item is string => typeof item === 'string',
      )
    : [];

  const features: Array<{
    id: string;
    icon: LucideIcon;
    title: string;
    desc: string;
  }> = [
    {
      id: 'four-games',
      icon: Gamepad2,
      title: t('mobileApp.features.fourGamesTitle'),
      desc: t('mobileApp.features.fourGamesDesc'),
    },
    {
      id: 'offline-ai',
      icon: Sparkles,
      title: t('mobileApp.features.offlineAiTitle'),
      desc: t('mobileApp.features.offlineAiDesc'),
    },
    {
      id: 'realtime-rooms',
      icon: Wifi,
      title: t('mobileApp.features.realtimeRoomsTitle'),
      desc: t('mobileApp.features.realtimeRoomsDesc'),
    },
    {
      id: 'cnc-sso',
      icon: KeyRound,
      title: t('mobileApp.features.cncSsoTitle'),
      desc: t('mobileApp.features.cncSsoDesc'),
    },
    {
      id: 'elo-sync',
      icon: Trophy,
      title: t('mobileApp.features.eloSyncTitle'),
      desc: t('mobileApp.features.eloSyncDesc'),
    },
    {
      id: 'android-native',
      icon: Smartphone,
      title: t('mobileApp.features.androidNativeTitle'),
      desc: t('mobileApp.features.androidNativeDesc'),
    },
  ];

  const installSteps = [
    {
      step: '01',
      title: t('mobileApp.installSteps.step1Title', {
        version: release.versionName,
      }),
      desc: t('mobileApp.installSteps.step1Desc'),
    },
    {
      step: '02',
      title: t('mobileApp.installSteps.step2Title'),
      desc: t('mobileApp.installSteps.step2Desc'),
    },
    {
      step: '03',
      title: t('mobileApp.installSteps.step3Title'),
      desc: t('mobileApp.installSteps.step3Desc'),
    },
  ];

  return (
    <main className="relative flex-1 overflow-x-clip bg-[var(--surface-page)] text-[var(--ink-primary)]">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[440px] opacity-65"
        style={{
          background:
            'radial-gradient(62% 72% at 22% 0%, rgba(245, 158, 11, 0.14) 0%, transparent 72%), radial-gradient(48% 60% at 84% 12%, rgba(16, 185, 129, 0.12) 0%, transparent 75%)',
        }}
      />

      <section className="relative mx-auto w-full max-w-[1200px] px-4 pb-16 pt-10 sm:px-6 sm:pt-14 lg:px-10 lg:pb-24 lg:pt-16">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-10">
          <div className="flex flex-col gap-6 lg:col-span-7">
            <div className="inline-flex w-fit items-center gap-2 rounded-full border border-amber-500/35 bg-[var(--surface-card)] px-3.5 py-1.5 text-xs font-extrabold text-amber-700 shadow-sm dark:text-amber-300">
              <Smartphone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{t('mobileApp.badge')}</span>
              <span
                aria-hidden="true"
                className="text-[var(--ink-muted)] opacity-60"
              >
                ·
              </span>
              <span className="font-mono text-[11px] text-[var(--ink-primary)]">
                v{release.versionName}
              </span>
            </div>

            <div className="space-y-4">
              <h1 className="text-4xl font-black tracking-tight text-[var(--ink-primary)] sm:text-5xl lg:text-[52px] lg:leading-[1.08]">
                {t('mobileApp.title')}
              </h1>
              <p className="max-w-2xl text-base leading-relaxed text-[var(--ink-secondary)] sm:text-lg">
                {t('mobileApp.subtitle')}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <a
                href={release.downloadUrl}
                download={release.fileName}
                className="inline-flex min-h-[48px] items-center justify-center gap-2.5 rounded-full bg-amber-500 px-6 py-3 text-sm font-black text-slate-950 shadow-md shadow-amber-500/20 transition-[background-color,transform] hover:bg-amber-400 active:scale-[0.98]"
              >
                <SpriteIcon id="dl" className="h-4 w-4 shrink-0" />
                <span>
                  {t('mobileApp.downloadCta', { version: release.versionName })}
                </span>
                <span className="rounded-full bg-slate-950/15 px-2 py-0.5 text-[11px] font-bold text-slate-950">
                  {sizeLabel}
                </span>
              </a>

              <a
                href="#install-guide"
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] px-5 py-3 text-sm font-bold text-[var(--ink-primary)] transition-colors hover:border-amber-500/50"
              >
                <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t('mobileApp.installGuideCta')}</span>
              </a>

              <button
                type="button"
                onClick={() => void handleCopy('link', release.latestUrl)}
                className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-full border border-[var(--border-subtle)] bg-transparent px-4 py-3 text-sm font-semibold text-[var(--ink-secondary)] transition-colors hover:border-amber-500/50 hover:text-[var(--ink-primary)]"
              >
                {copiedKey === 'link' ? (
                  <>
                    <SpriteIcon
                      id="ck"
                      className="h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400"
                    />
                    <span className="text-emerald-700 dark:text-emerald-300">
                      {t('mobileApp.copied')}
                    </span>
                  </>
                ) : (
                  <>
                    <SpriteIcon id="cp" className="h-4 w-4 shrink-0" />
                    <span>{t('mobileApp.copyLinkCta')}</span>
                  </>
                )}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2 sm:grid-cols-4">
              <div className="ma-card-sm">
                <p className="ma-sk">{t('mobileApp.specVersion')}</p>
                <p className="ma-sv">
                  v{release.versionName}{' '}
                  <span className="text-xs font-normal text-[var(--ink-secondary)]">
                    ({t('mobileApp.buildLabel', { code: release.versionCode })})
                  </span>
                </p>
              </div>
              <div className="ma-card-sm">
                <p className="ma-sk">{t('mobileApp.specSize')}</p>
                <p className="ma-sv">{sizeLabel}</p>
              </div>
              <div className="ma-card-sm">
                <p className="ma-sk">{t('mobileApp.specAndroid')}</p>
                <p className="ma-sv">{release.minAndroid}</p>
              </div>
              <div className="ma-card-sm">
                <p className="ma-sk">{t('mobileApp.specUpdated')}</p>
                <p className="ma-sv">{release.releaseDate}</p>
              </div>
            </div>
          </div>

          <div className="flex flex-col items-center lg:col-span-5">
            <div
              role="tablist"
              aria-label={t('mobileApp.previewTitle')}
              className="mb-4 inline-flex max-w-full flex-wrap items-center justify-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] p-1 shadow-sm"
            >
              {(
                [
                  { id: 'hub', label: t('mobileApp.previewTabHub') },
                  { id: 'chess', label: t('mobileApp.previewTabChess') },
                  { id: 'xiangqi', label: t('mobileApp.previewTabXiangqi') },
                  { id: 'boardMix', label: t('mobileApp.previewTabBoardMix') },
                ] as const
              ).map((tab) => {
                const active = previewTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setPreviewTab(tab.id)}
                    className={`whitespace-nowrap rounded-full px-2.5 py-1.5 text-[11px] font-bold transition-colors sm:px-3 sm:text-xs ${
                      active
                        ? 'bg-amber-500 text-slate-950 shadow-sm'
                        : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="relative w-full max-w-[324px] rounded-[42px] border-[7px] border-[#1c1f26] bg-[#111318] p-2.5 shadow-[0_26px_70px_rgba(0,0,0,0.28)]">
              <div
                aria-hidden="true"
                className="mx-auto mb-2 h-4 w-24 rounded-full bg-black/85"
              />
              <div className="relative flex h-[520px] flex-col overflow-hidden rounded-[30px] border border-white/10 bg-[var(--surface-page)] text-[var(--ink-primary)]">
                {mounted ? (
                  <MobilePhonePreview
                    previewTab={previewTab}
                    isAuthenticated={isAuthenticated}
                  />
                ) : (
                  <div className="flex h-full flex-col items-center justify-center gap-2 p-6 text-center text-xs text-[var(--ink-secondary)]">
                    <BrandLogo variant="mark" size="lg" />
                    <p className="font-extrabold text-[var(--ink-primary)]">
                      {release.appName}
                    </p>
                    <p>v{release.versionName}</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="ma-sec">
        <div className="mb-8 max-w-2xl">
          <p className="ma-ey">{t('mobileApp.qrSectionEyebrow')}</p>
          <h2 className="ma-h2">{t('mobileApp.qrSectionTitle')}</h2>
          <p className="ma-sub">{t('mobileApp.qrSectionSubtitle')}</p>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="ma-card flex flex-col items-center justify-between gap-5 text-center sm:flex-row sm:text-left lg:col-span-5">
            <div className="shrink-0 rounded-2xl border border-black/10 bg-white p-3 shadow-sm">
              <img
                src="/brand/app-apk-qr.svg"
                alt={t('mobileApp.qrAlt')}
                width={156}
                height={156}
                className="block h-[156px] w-[156px]"
              />
            </div>
            <div className="flex min-w-0 flex-1 flex-col gap-2.5">
              <div className="inline-flex items-center justify-center gap-1.5 text-xs font-extrabold text-amber-700 sm:justify-start dark:text-amber-300">
                <QrCode className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{t('mobileApp.qrCardTitle')}</span>
              </div>
              <p className="text-xs leading-relaxed text-[var(--ink-secondary)]">
                {t('mobileApp.qrCardDesc')}
              </p>
              <div className="pt-1">
                <p className="text-[11px] font-semibold text-[var(--ink-secondary)]">
                  {t('mobileApp.directLinkLabel')}
                </p>
                <a
                  href={release.latestUrl}
                  download={release.fileName}
                  className="mt-0.5 inline-flex max-w-full items-center gap-1 break-all font-mono text-[11px] font-semibold text-amber-700 underline-offset-2 hover:underline dark:text-amber-300"
                >
                  <span>cnc-mini-games-latest.apk</span>
                  <SpriteIcon id="dl" className="h-3 w-3 shrink-0" />
                </a>
              </div>
            </div>
          </div>

          <div className="ma-card flex flex-col justify-between gap-4 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2 text-sm font-extrabold text-[var(--ink-primary)]">
                <ShieldCheck
                  className="h-5 w-5 text-emerald-600 dark:text-emerald-400"
                  aria-hidden="true"
                />
                <span>{t('mobileApp.verifyCardTitle')}</span>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-3 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                <SpriteIcon id="cc" className="h-3.5 w-3.5" />
                <span>{t('mobileApp.verifiedBadge')}</span>
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="ma-box">
                <p className="text-[11px] font-semibold text-[var(--ink-secondary)]">
                  {t('mobileApp.packageIdLabel')}
                </p>
                <p className="mt-0.5 font-mono text-xs font-bold text-[var(--ink-primary)]">
                  {release.packageId}
                </p>
              </div>
              <div className="ma-box">
                <p className="text-[11px] font-semibold text-[var(--ink-secondary)]">
                  {t('mobileApp.specSignature')}
                </p>
                <p className="mt-0.5 font-mono text-xs font-bold text-[var(--ink-primary)]">
                  APK {signingLabel} · API {release.minSdk}-{release.targetSdk}
                </p>
              </div>
            </div>

            <div className="ma-box">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] font-semibold text-[var(--ink-secondary)]">
                  {t('mobileApp.sha256Label')} ({release.fileName})
                </p>
                <button
                  type="button"
                  onClick={() => void handleCopy('sha256', release.sha256)}
                  className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold text-amber-700 transition-colors hover:bg-amber-500/15 dark:text-amber-300"
                >
                  {copiedKey === 'sha256' ? (
                    <>
                      <SpriteIcon id="ck" className="h-3 w-3" />
                      <span>{t('mobileApp.copied')}</span>
                    </>
                  ) : (
                    <>
                      <SpriteIcon id="cp" className="h-3 w-3" />
                      <span>{t('mobileApp.copySha256')}</span>
                    </>
                  )}
                </button>
              </div>
              <code className="mt-1 block break-all font-mono text-[11.5px] leading-relaxed text-[var(--ink-primary)]">
                {release.sha256}
              </code>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-secondary)]">
              <span>
                {t('mobileApp.signerLabel')}:{' '}
                <code className="font-mono text-[11px] text-[var(--ink-primary)]">
                  {truncateDigest(release.signerSha256)}
                </code>
              </span>
              <a
                href={release.manifestUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-amber-700 hover:underline dark:text-amber-300"
              >
                <span>{t('mobileApp.viewManifest')}</span>
                <SpriteIcon id="ex" className="h-3 w-3" />
              </a>
            </div>
          </div>
        </div>
      </section>

      <section className="ma-sec">
        <div className="mb-8 max-w-2xl">
          <p className="ma-ey">{t('mobileApp.featuresEyebrow')}</p>
          <h2 className="ma-h2">{t('mobileApp.featuresTitle')}</h2>
          <p className="ma-sub">{t('mobileApp.featuresSubtitle')}</p>
        </div>

        <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visibleCatalog.map((entry) => (
            <a
              key={entry.slug}
              href={`/?game=${entry.slug}`}
              className="group flex flex-col overflow-hidden rounded-3xl border border-[var(--border-subtle)] bg-[var(--surface-card)] shadow-sm transition hover:border-amber-500/55"
            >
              <div className="relative h-32 w-full overflow-hidden bg-slate-900">
                <img
                  src={entry.heroBanner}
                  alt={entry.titleVi}
                  width={480}
                  height={260}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
                <span className="absolute left-2.5 top-2.5 rounded-full bg-slate-950/75 px-2.5 py-0.5 text-[10px] font-black text-white backdrop-blur-sm">
                  {entry.liveBadgeVi}
                </span>
              </div>
              <div className="flex flex-1 flex-col justify-between gap-2 p-4">
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-[var(--ink-muted)]">
                    {entry.playerRangeVi}
                  </p>
                  <h3 className="mt-0.5 text-sm font-black text-[var(--ink-primary)]">
                    {entry.titleVi}
                  </h3>
                  <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[var(--ink-secondary)]">
                    {entry.taglineVi}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1 pt-1">
                  {entry.featureChipsVi.map((chip) => (
                    <span
                      key={chip}
                      className="rounded-md bg-[var(--surface-elevated)] px-2 py-0.5 text-[10px] font-bold text-[var(--ink-secondary)]"
                    >
                      {chip}
                    </span>
                  ))}
                </div>
              </div>
            </a>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((feature) => {
            const Icon = feature.icon;
            return (
              <article key={feature.id} className="ma-card flex flex-col gap-3">
                <span className="ma-icon">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <h3 className="ma-fh">{feature.title}</h3>
                <p className="ma-fp">{feature.desc}</p>
              </article>
            );
          })}
        </div>
      </section>

      <section className="ma-sec">
        <div className="mb-8 max-w-2xl">
          <p className="ma-ey">{t('mobileApp.changelogEyebrow')}</p>
          <h2 className="ma-h2">{t('mobileApp.changelogTitle')}</h2>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="ma-card lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-4">
              <div className="flex items-center gap-2.5">
                <span className="text-lg font-black text-[var(--ink-primary)]">
                  v{release.versionName}
                </span>
                <span className="rounded-full bg-amber-500 px-2.5 py-0.5 text-[11px] font-black text-slate-950">
                  {t('mobileApp.latestTag')}
                </span>
                <span className="rounded-full bg-[var(--surface-elevated)] px-2.5 py-0.5 font-mono text-[11px] text-[var(--ink-secondary)]">
                  {t('mobileApp.buildLabel', { code: release.versionCode })}
                </span>
              </div>
              <time
                dateTime={release.releaseDate}
                className="text-xs font-semibold text-[var(--ink-secondary)]"
              >
                {release.releaseDate}
              </time>
            </div>
            <ul className="mt-4 space-y-2.5">
              {currentChangelog.map((item, idx) => (
                <li key={idx} className="ma-li text-[var(--ink-primary)]">
                  <SpriteIcon id="cc" className="ma-ic-cc" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="ma-card lg:col-span-5">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-4">
              <span className="text-base font-extrabold text-[var(--ink-primary)]">
                {t('mobileApp.platformSummaryTitle')}
              </span>
              <span className="rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                API {release.minSdk}-{release.targetSdk}
              </span>
            </div>
            <ul className="mt-4 space-y-2.5">
              {platformHighlights.map((item, idx) => (
                <li key={idx} className="ma-li text-[var(--ink-secondary)]">
                  <span
                    aria-hidden="true"
                    className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section id="install-guide" className="ma-sec scroll-mt-24 pb-20">
        <div className="mb-8 max-w-2xl">
          <p className="ma-ey">{t('mobileApp.installEyebrow')}</p>
          <h2 className="ma-h2">{t('mobileApp.installTitle')}</h2>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {installSteps.map((item) => (
            <div key={item.step} className="ma-card flex flex-col gap-3">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/15 font-mono text-xs font-extrabold text-amber-700 dark:text-amber-300">
                {item.step}
              </span>
              <h3 className="ma-fh">{item.title}</h3>
              <p className="ma-fp">{item.desc}</p>
            </div>
          ))}
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="ma-card-sm p-5">
            <h3 className="text-sm font-extrabold text-[var(--ink-primary)]">
              {t('mobileApp.upgradeNoteTitle')}
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--ink-secondary)]">
              {t('mobileApp.upgradeNoteDesc', { version: release.versionName })}
            </p>
          </div>
          <div className="ma-card-sm p-5">
            <h3 className="text-sm font-extrabold text-[var(--ink-primary)]">
              {t('mobileApp.iosNoteTitle')}
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-[var(--ink-secondary)]">
              {t('mobileApp.iosNoteDesc')}
            </p>
            <a
              href="/"
              className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-extrabold text-amber-700 underline-offset-4 hover:underline dark:text-amber-300"
            >
              <span>{t('mobileApp.playOnWebCta')}</span>
              <SpriteIcon id="au" className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </section>
    </main>
  );
}
