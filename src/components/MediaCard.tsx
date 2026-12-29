import { Bookmark, BookmarkCheck, Play } from 'lucide-react';
import type { MediaItem, WatchProgress } from '../types/media';
import { calculateProgressPercent, getLanguageModeLabel } from '../utils/mediaLogic';
import { PosterArtwork } from './PosterArtwork';

interface MediaCardProps {
  item: MediaItem;
  isFavorite: boolean;
  progress?: WatchProgress;
  onSelect: (item: MediaItem) => void;
  onQuickPlay?: (item: MediaItem) => void;
  onToggleFavorite: (item: MediaItem) => void;
}

export function MediaCard({
  item,
  isFavorite,
  progress,
  onSelect,
  onQuickPlay,
  onToggleFavorite,
}: MediaCardProps) {
  const progressPct = progress
    ? calculateProgressPercent(progress.currentTime, progress.duration)
    : 0;

  return (
    <article className="group flex flex-col gap-2.5 rounded-xl border border-black/[0.07] bg-white p-1.5 transition-colors duration-200 hover:border-black/20 dark:border-white/[0.07] dark:bg-[#0C0D10] dark:hover:border-white/[0.18]">
      <div className="relative aspect-[2/3] w-full overflow-hidden rounded-lg bg-zinc-200 dark:bg-[#14161B]">
        <button
          type="button"
          onClick={() => onSelect(item)}
          aria-label={`مشاهده جزئیات ${item.title}`}
          className="block h-full w-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ava-accent)]"
        >
          <div className="h-full w-full transition-transform duration-300 ease-out group-hover:scale-[1.04]">
            <PosterArtwork item={item} />
          </div>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent opacity-0 transition-opacity duration-200 group-hover:opacity-100"
          />
        </button>

        {/* Crisp white circular play button on hover (vibefarsi monochrome contrast) */}
        {onQuickPlay && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onQuickPlay(item);
            }}
            aria-label={`پخش سریع ${item.title}`}
            className="absolute bottom-2.5 left-2.5 flex h-10 w-10 items-center justify-center rounded-full bg-white text-[#050506] opacity-0 shadow-xl transition-all duration-200 hover:scale-105 hover:bg-zinc-200 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F0B43E] group-hover:opacity-100"
          >
            <Play className="h-4 w-4 fill-current" aria-hidden="true" />
          </button>
        )}

        {/* Bookmark toggle */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleFavorite(item);
          }}
          aria-label={
            isFavorite
              ? `حذف ${item.title} از علاقه‌مندی‌ها`
              : `افزودن ${item.title} به علاقه‌مندی‌ها`
          }
          aria-pressed={isFavorite}
          className={`absolute left-2 top-2 flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-black/60 text-white backdrop-blur-md transition-opacity duration-150 hover:bg-black/80 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white ${
            isFavorite ? 'opacity-100' : 'opacity-100 sm:opacity-0 sm:group-hover:opacity-100'
          }`}
        >
          {isFavorite ? (
            <BookmarkCheck className="h-3.5 w-3.5 text-[#F0B43E]" aria-hidden="true" />
          ) : (
            <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>

        {/* Resume watch progress bar */}
        {progressPct > 0 && (
          <div className="absolute inset-x-0 bottom-0 h-1 bg-black/60">
            <div
              className="h-full transition-all"
              style={{ width: `${progressPct}%`, backgroundColor: 'var(--ava-accent)' }}
            />
          </div>
        )}
      </div>

      {/* Framed unboxed metadata footer */}
      <div className="flex flex-col gap-1 px-1.5 pb-1.5">
        <button
          type="button"
          onClick={() => onSelect(item)}
          className="truncate text-right text-[14px] font-bold text-zinc-900 transition-colors hover:text-[var(--ava-accent)] dark:text-zinc-100"
        >
          {item.title}
        </button>
        <div className="flex items-center gap-1.5 truncate text-[11.5px] text-zinc-500 dark:text-zinc-400">
          <span className="font-mono-nums font-semibold text-amber-700 dark:text-[#F0B43E]">
            {item.imdbRating.toFixed(1)}
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-nums">{item.year}</span>
          <span aria-hidden="true">·</span>
          <span className="truncate">{item.genres[0]}</span>
          <span aria-hidden="true">·</span>
          <span className="shrink-0">{getLanguageModeLabel(item.languageMode)}</span>
        </div>
      </div>
    </article>
  );
}
