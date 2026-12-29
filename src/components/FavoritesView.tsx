import { useState } from 'react';
import { Bookmark, Play, Trash2 } from 'lucide-react';
import type { MediaItem, WatchProgress } from '../types/media';
import { calculateProgressPercent, formatDuration } from '../utils/mediaLogic';
import { ConfirmDialog } from './ConfirmDialog';
import { MediaCard } from './MediaCard';
import { PosterArtwork } from './PosterArtwork';

interface FavoritesViewProps {
  items: MediaItem[];
  favorites: string[];
  progressMap: Record<string, WatchProgress>;
  onSelect: (item: MediaItem) => void;
  onQuickPlay: (item: MediaItem) => void;
  onToggleFavorite: (item: MediaItem) => void;
  onClearAllFavorites: () => void;
  onRemoveHistoryItem: (mediaId: string) => void;
  onClearHistory: () => void;
}

export function FavoritesView({
  items,
  favorites,
  progressMap,
  onSelect,
  onQuickPlay,
  onToggleFavorite,
  onClearAllFavorites,
  onRemoveHistoryItem,
  onClearHistory,
}: FavoritesViewProps) {
  const [tab, setTab] = useState<'favorites' | 'history'>('favorites');
  const [confirmClearFavs, setConfirmClearFavs] = useState(false);
  const [confirmClearHistory, setConfirmClearHistory] = useState(false);

  const favoriteItems = items.filter((item) => favorites.includes(item.id));
  const historyEntries = Object.values(progressMap)
    .filter((entry) => entry.currentTime > 1)
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .map((entry) => ({
      progress: entry,
      item: items.find((i) => i.id === entry.mediaId),
    }))
    .filter((pair): pair is { progress: WatchProgress; item: MediaItem } => Boolean(pair.item));

  return (
    <section className="animate-fade-in space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-950 dark:text-white sm:text-3xl">
            کتابخانه من
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            همه علاقه‌مندی‌ها و تاریخچه تماشا به‌صورت خصوصی در مرورگر شما ذخیره می‌شوند.
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-xl bg-slate-200/70 p-1 dark:bg-white/[0.06]">
          <button
            type="button"
            onClick={() => setTab('favorites')}
            className={`min-h-[38px] whitespace-nowrap rounded-lg px-4 text-xs font-semibold transition-colors ${
              tab === 'favorites'
                ? 'bg-white text-slate-950 shadow-sm dark:bg-[#1C202A] dark:text-white'
                : 'text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            علاقه‌مندی‌ها ({favoriteItems.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('history')}
            className={`min-h-[38px] whitespace-nowrap rounded-lg px-4 text-xs font-semibold transition-colors ${
              tab === 'history'
                ? 'bg-white text-slate-950 shadow-sm dark:bg-[#1C202A] dark:text-white'
                : 'text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            ادامه تماشا ({historyEntries.length})
          </button>
        </div>
      </div>

      {tab === 'favorites' ? (
        favoriteItems.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-black/15 py-16 text-center dark:border-white/15">
            <Bookmark className="mx-auto h-9 w-9 text-slate-400" aria-hidden="true" />
            <p className="mt-3 text-base font-semibold text-slate-900 dark:text-white">
              لیست علاقه‌مندی‌های شما خالی است
            </p>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              روی آیکون نشانک هر فیلم یا سریال بزنید تا اینجا ذخیره شود.
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="flex items-center justify-between border-b border-black/[0.07] pb-3 dark:border-white/[0.08]">
              <span className="text-sm text-slate-600 dark:text-slate-400">
                <span className="font-mono-nums font-semibold text-slate-900 dark:text-white">
                  {favoriteItems.length}
                </span>{' '}
                اثر ذخیره شده
              </span>
              <button
                type="button"
                onClick={() => setConfirmClearFavs(true)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 text-xs font-medium text-rose-600 transition-colors hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>پاکسازی همه علاقه‌مندی‌ها</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {favoriteItems.map((item) => (
                <MediaCard
                  key={item.id}
                  item={item}
                  isFavorite={true}
                  progress={progressMap[item.id]}
                  onSelect={onSelect}
                  onQuickPlay={onQuickPlay}
                  onToggleFavorite={onToggleFavorite}
                />
              ))}
            </div>
          </div>
        )
      ) : historyEntries.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-black/15 py-16 text-center dark:border-white/15">
          <Play className="mx-auto h-9 w-9 text-slate-400" aria-hidden="true" />
          <p className="mt-3 text-base font-semibold text-slate-900 dark:text-white">
            هنوز ویدیویی تماشا نکرده‌اید
          </p>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            پیشرفت تماشای فیلم‌ها و سریال‌ها به‌صورت خودکار اینجا ثبت می‌شود.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-center justify-between border-b border-black/[0.07] pb-3 dark:border-white/[0.08]">
            <span className="text-sm text-slate-600 dark:text-slate-400">
              <span className="font-mono-nums font-semibold text-slate-900 dark:text-white">
                {historyEntries.length}
              </span>{' '}
              مورد در تاریخچه
            </span>
            <button
              type="button"
              onClick={() => setConfirmClearHistory(true)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 text-xs font-medium text-rose-600 transition-colors hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>پاک کردن تاریخچه</span>
            </button>
          </div>

          <div className="divide-y divide-black/[0.07] dark:divide-white/[0.08]">
            {historyEntries.map(({ item, progress }) => {
              const pct = calculateProgressPercent(progress.currentTime, progress.duration);
              return (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-4 py-4"
                >
                  <button
                    type="button"
                    onClick={() => onQuickPlay(item)}
                    className="flex min-w-0 flex-1 items-center gap-4 text-right"
                  >
                    <div className="h-20 w-14 shrink-0 overflow-hidden rounded-lg bg-slate-200 dark:bg-white/10">
                      <PosterArtwork item={item} showTitleOnFallback={false} />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <p className="truncate text-sm font-bold text-slate-950 dark:text-white sm:text-base">
                        {item.title}
                      </p>
                      <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                        {progress.seasonNumber && progress.episodeNumber
                          ? `فصل ${progress.seasonNumber} · قسمت ${progress.episodeNumber}`
                          : item.type === 'movie'
                            ? 'فیلم سینمایی'
                            : 'سریال'}
                        {' · '}
                        <span className="font-mono-nums">
                          {formatDuration(progress.currentTime)} / {formatDuration(progress.duration)}
                        </span>
                      </p>
                      <div className="h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${pct}%`, backgroundColor: 'var(--ava-accent)' }}
                        />
                      </div>
                    </div>
                  </button>

                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onQuickPlay(item)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3.5 text-xs font-bold"
                      style={{
                        backgroundColor: 'var(--ava-accent)',
                        color: 'var(--ava-accent-contrast)',
                      }}
                    >
                      <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                      <span>ادامه</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveHistoryItem(item.id)}
                      aria-label={`حذف ${item.title} از تاریخچه`}
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:text-slate-400 dark:hover:bg-rose-500/10 dark:hover:text-rose-400"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmClearFavs}
        title="پاکسازی همه علاقه‌مندی‌ها"
        description="آیا از حذف تمام فیلم‌ها و سریال‌های ذخیره شده در لیست علاقه‌مندی‌ها مطمئن هستید؟"
        confirmLabel="بله، پاک شود"
        destructive
        onCancel={() => setConfirmClearFavs(false)}
        onConfirm={() => {
          onClearAllFavorites();
          setConfirmClearFavs(false);
        }}
      />

      <ConfirmDialog
        open={confirmClearHistory}
        title="پاک کردن تاریخچه تماشا"
        description="تمام اطلاعات زمان پخش و ادامه تماشا از مرورگر شما حذف خواهد شد."
        confirmLabel="پاک کردن تاریخچه"
        destructive
        onCancel={() => setConfirmClearHistory(false)}
        onConfirm={() => {
          onClearHistory();
          setConfirmClearHistory(false);
        }}
      />
    </section>
  );
}
