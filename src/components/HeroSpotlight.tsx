import { Bookmark, BookmarkCheck, Info, Play } from 'lucide-react';
import type { MediaItem } from '../types/media';
import { getLanguageModeLabel } from '../utils/mediaLogic';
import { PosterArtwork } from './PosterArtwork';

interface HeroSpotlightProps {
  item: MediaItem;
  isFavorite: boolean;
  onPlay: (item: MediaItem) => void;
  onOpenDetails: (item: MediaItem) => void;
  onToggleFavorite: (item: MediaItem) => void;
}

export function HeroSpotlight({
  item,
  isFavorite,
  onPlay,
  onOpenDetails,
  onToggleFavorite,
}: HeroSpotlightProps) {
  const hasSeparateBackdrop =
    item.sourceOrigin !== 'ccloud' && Boolean(item.backdropUrl);

  return (
    <section
      aria-label={`پیشنهاد ویژه: ${item.title}`}
      className="relative overflow-hidden rounded-2xl border border-black/[0.08] bg-[#070709] dark:border-white/[0.08]"
    >
      {/* Subtle architectural corner ticks inspired by vibefarsi.ir */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute right-2 top-2 z-20 h-3 w-3 border-r border-t border-white/25"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute left-2 top-2 z-20 h-3 w-3 border-l border-t border-white/25"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-2 right-2 z-20 h-3 w-3 border-b border-r border-white/25"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-2 left-2 z-20 h-3 w-3 border-b border-l border-white/25"
      />

      {/* Ambient blurred backdrop so vertical CCloud posters look cinematic instead of stretched */}
      {item.backdropUrl || item.posterUrl ? (
        <img
          src={hasSeparateBackdrop ? item.backdropUrl : item.posterUrl || item.backdropUrl}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className={`pointer-events-none absolute inset-0 h-full w-full object-cover ${
            hasSeparateBackdrop
              ? '-scale-x-100 object-center opacity-70'
              : 'scale-110 object-center opacity-35 blur-2xl'
          }`}
        />
      ) : (
        <div
          aria-hidden="true"
          className="absolute inset-0"
          style={{
            background: `radial-gradient(circle at 25% 20%, ${item.posterTheme.accent}25, transparent 55%), linear-gradient(135deg, ${item.posterTheme.bgFrom}, #070709)`,
          }}
        />
      )}

      {/* Subtle warm amber atmospheric glow + deep obsidian scrim */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 65% 55% at 75% 18%, rgba(240, 180, 62, 0.12), transparent 70%)',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-l from-[#070709]/95 via-[#070709]/82 to-[#070709]/45"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#070709] via-transparent to-[#070709]/30"
      />

      <div className="relative z-10 grid items-center gap-8 p-6 sm:p-10 lg:min-h-[470px] lg:grid-cols-[1fr_250px] lg:gap-12 lg:p-14">
        {/* Editorial Content Column */}
        <div className="space-y-5">
          {/* Small warm-amber kicker line (no pill box) */}
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-zinc-400">
            <span className="font-semibold text-[#F0B43E]">پیشنهاد ویژه</span>
            <span aria-hidden="true">·</span>
            <span>{item.type === 'movie' ? 'فیلم سینمایی' : 'سریال'}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-nums text-zinc-300">{item.year}</span>
            <span aria-hidden="true">·</span>
            <span dir="ltr" className="font-mono-nums font-semibold text-[#F0B43E]">
              IMDb {item.imdbRating.toFixed(1)}
            </span>
            <span aria-hidden="true">·</span>
            <span>{getLanguageModeLabel(item.languageMode)}</span>
          </div>

          <div className="space-y-1.5">
            <h1
              className="text-3xl font-extrabold tracking-tight text-white sm:text-5xl sm:leading-[1.18]"
              style={{ textWrap: 'balance' }}
            >
              {item.title}
            </h1>
            <p className="font-latin text-sm font-medium text-zinc-400 sm:text-base">
              {item.titleEn}
            </p>
          </div>

          <p className="line-clamp-3 max-w-2xl text-sm leading-7 text-zinc-300 sm:text-[15px]">
            {item.synopsis}
          </p>

          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-zinc-400">
            <span>{item.genres.slice(0, 4).join(' · ')}</span>
            <span aria-hidden="true">·</span>
            <span>{item.durationLabel}</span>
            {item.director && item.director !== 'نامشخص' && (
              <>
                <span aria-hidden="true">·</span>
                <span>کارگردان: {item.director}</span>
              </>
            )}
          </div>

          {/* Vibefarsi-style high-contrast solid white primary CTA + bordered ghost secondary CTA */}
          <div className="flex flex-nowrap items-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => onPlay(item)}
              className="flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap rounded-full bg-white px-5 py-2.5 text-xs font-bold text-[#050506] shadow-lg shadow-black/25 transition-all duration-150 hover:bg-zinc-200 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F0B43E] sm:px-6 sm:text-sm"
            >
              <Play className="h-4 w-4 fill-current" aria-hidden="true" />
              <span>پخش اکنون</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenDetails(item)}
              className="flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap rounded-full border border-white/15 bg-white/[0.05] px-4 py-2.5 text-xs font-semibold text-white backdrop-blur-sm transition-colors hover:border-white/30 hover:bg-white/[0.1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white sm:px-5 sm:text-sm"
            >
              <Info className="h-4 w-4" aria-hidden="true" />
              <span>جزئیات و دانلود</span>
            </button>

            <button
              type="button"
              onClick={() => onToggleFavorite(item)}
              aria-label={
                isFavorite
                  ? `حذف ${item.title} از علاقه‌مندی‌ها`
                  : `افزودن ${item.title} به علاقه‌مندی‌ها`
              }
              aria-pressed={isFavorite}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/[0.05] text-white backdrop-blur-sm transition-colors hover:border-white/30 hover:bg-white/[0.1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              {isFavorite ? (
                <BookmarkCheck className="h-4 w-4 text-[#F0B43E]" aria-hidden="true" />
              ) : (
                <Bookmark className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Crisp Uncropped Portrait Poster Preview (desktop only) */}
        <button
          type="button"
          onClick={() => onOpenDetails(item)}
          aria-label={`مشاهده پوستر و جزئیات ${item.title}`}
          className="group relative hidden overflow-hidden rounded-xl border border-white/[0.12] bg-[#0C0D10] p-1.5 shadow-2xl shadow-black/60 transition-transform duration-300 hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F0B43E] lg:block"
        >
          <div className="aspect-[2/3] w-full overflow-hidden rounded-lg">
            <PosterArtwork item={item} priority />
          </div>
        </button>
      </div>
    </section>
  );
}
