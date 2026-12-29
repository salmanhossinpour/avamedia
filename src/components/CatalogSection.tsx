import { useMemo, useState } from 'react';
import { RotateCcw, SlidersHorizontal } from 'lucide-react';
import type { LanguageMode, MediaItem, MediaType, SortOption, WatchProgress } from '../types/media';
import {
  extractUniqueCountries,
  extractUniqueGenres,
  filterAndSortCatalog,
} from '../utils/mediaLogic';
import { MediaCard } from './MediaCard';

interface CatalogSectionProps {
  title: string;
  subtitle: string;
  type: MediaType;
  items: MediaItem[];
  favorites: string[];
  progressMap: Record<string, WatchProgress>;
  isLoadingMore?: boolean;
  hasMore?: boolean;
  onLoadMore?: () => void;
  onSelect: (item: MediaItem) => void;
  onQuickPlay: (item: MediaItem) => void;
  onToggleFavorite: (item: MediaItem) => void;
}

export function CatalogSection({
  title,
  subtitle,
  type,
  items,
  favorites,
  progressMap,
  isLoadingMore = false,
  hasMore = false,
  onLoadMore,
  onSelect,
  onQuickPlay,
  onToggleFavorite,
}: CatalogSectionProps) {
  const [genre, setGenre] = useState('all');
  const [country, setCountry] = useState('all');
  const [languageMode, setLanguageMode] = useState<LanguageMode | 'all'>('all');
  const [minRating, setMinRating] = useState(0);
  const [sort, setSort] = useState<SortOption>('trending');
  const [inlineQuery, setInlineQuery] = useState('');

  const typeItems = useMemo(() => items.filter((i) => i.type === type), [items, type]);
  const genres = useMemo(() => extractUniqueGenres(typeItems), [typeItems]);
  const countries = useMemo(() => extractUniqueCountries(typeItems), [typeItems]);

  const filtered = useMemo(
    () =>
      filterAndSortCatalog(
        typeItems,
        { type, genre, country, languageMode, minRating, query: inlineQuery },
        sort
      ),
    [typeItems, type, genre, country, languageMode, minRating, inlineQuery, sort]
  );

  const hasFilters =
    genre !== 'all' ||
    country !== 'all' ||
    languageMode !== 'all' ||
    minRating > 0 ||
    inlineQuery.trim().length > 0;

  const resetFilters = () => {
    setGenre('all');
    setCountry('all');
    setLanguageMode('all');
    setMinRating(0);
    setInlineQuery('');
    setSort('trending');
  };

  return (
    <section className="animate-fade-in space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-950 dark:text-white sm:text-3xl">
            {title}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {subtitle} · <span className="font-mono-nums">{filtered.length}</span> عنوان
          </p>
        </div>

        <input
          type="search"
          value={inlineQuery}
          onChange={(e) => setInlineQuery(e.target.value)}
          placeholder={type === 'movie' ? 'فیلتر سریع فیلم‌ها...' : 'فیلتر سریع سریال‌ها...'}
          aria-label="فیلتر سریع بر اساس نام"
          className="min-h-[42px] w-full rounded-xl border border-black/[0.09] bg-white px-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[var(--ava-accent)] focus:outline-none dark:border-white/[0.1] dark:bg-[#13161E] dark:text-white sm:w-64"
        />
      </div>

      {/* Genre segmented filter bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 hide-scrollbar">
        <button
          type="button"
          onClick={() => setGenre('all')}
          className={`min-h-[38px] shrink-0 whitespace-nowrap rounded-lg px-3.5 text-xs font-semibold transition-colors ${
            genre === 'all'
              ? 'text-[var(--ava-accent-contrast)]'
              : 'bg-slate-200/70 text-slate-700 hover:bg-slate-200 dark:bg-white/[0.06] dark:text-slate-300 dark:hover:bg-white/[0.12]'
          }`}
          style={genre === 'all' ? { backgroundColor: 'var(--ava-accent)' } : undefined}
        >
          همه ژانرها
        </button>
        {genres.map((g) => (
          <button
            key={g}
            type="button"
            onClick={() => setGenre(g)}
            className={`min-h-[38px] shrink-0 whitespace-nowrap rounded-lg px-3.5 text-xs font-semibold transition-colors ${
              genre === g
                ? 'text-[var(--ava-accent-contrast)]'
                : 'bg-slate-200/70 text-slate-700 hover:bg-slate-200 dark:bg-white/[0.06] dark:text-slate-300 dark:hover:bg-white/[0.12]'
            }`}
            style={genre === g ? { backgroundColor: 'var(--ava-accent)' } : undefined}
          >
            {g}
          </button>
        ))}
      </div>

      {/* Secondary filter toolbar */}
      <div className="flex flex-wrap items-center gap-3 border-y border-black/[0.07] py-3.5 dark:border-white/[0.08]">
        <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
          <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
          <span>مرتب‌سازی و فیلتر</span>
        </div>

        <label className="sr-only" htmlFor={`${type}-sort`}>
          مرتب‌سازی بر اساس
        </label>
        <select
          id={`${type}-sort`}
          value={sort}
          onChange={(e) => setSort(e.target.value as SortOption)}
          className="min-h-[38px] rounded-lg border border-black/[0.09] bg-white px-3 text-xs font-medium text-slate-800 focus:border-[var(--ava-accent)] focus:outline-none dark:border-white/[0.1] dark:bg-[#13161E] dark:text-slate-100"
        >
          <option value="trending">محبوب‌ترین</option>
          <option value="newest">جدیدترین اضافه‌شده</option>
          <option value="rating">بالاترین امتیاز IMDb</option>
          <option value="year">جدیدترین سال ساخت</option>
        </select>

        <label className="sr-only" htmlFor={`${type}-country`}>
          کشور سازنده
        </label>
        <select
          id={`${type}-country`}
          value={country}
          onChange={(e) => setCountry(e.target.value)}
          className="min-h-[38px] rounded-lg border border-black/[0.09] bg-white px-3 text-xs font-medium text-slate-800 focus:border-[var(--ava-accent)] focus:outline-none dark:border-white/[0.1] dark:bg-[#13161E] dark:text-slate-100"
        >
          <option value="all">همه کشورها</option>
          {countries.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>

        <label className="sr-only" htmlFor={`${type}-lang`}>
          نوع صدا و زیرنویس
        </label>
        <select
          id={`${type}-lang`}
          value={languageMode}
          onChange={(e) => setLanguageMode(e.target.value as LanguageMode | 'all')}
          className="min-h-[38px] rounded-lg border border-black/[0.09] bg-white px-3 text-xs font-medium text-slate-800 focus:border-[var(--ava-accent)] focus:outline-none dark:border-white/[0.1] dark:bg-[#13161E] dark:text-slate-100"
        >
          <option value="all">دوبله و زیرنویس</option>
          <option value="persian-dub">دوبله فارسی</option>
          <option value="persian-sub">زیرنویس فارسی</option>
          <option value="original">زبان اصلی</option>
        </select>

        <label className="sr-only" htmlFor={`${type}-rating`}>
          حداقل امتیاز IMDb
        </label>
        <select
          id={`${type}-rating`}
          value={String(minRating)}
          onChange={(e) => setMinRating(Number(e.target.value))}
          className="min-h-[38px] rounded-lg border border-black/[0.09] bg-white px-3 text-xs font-medium text-slate-800 focus:border-[var(--ava-accent)] focus:outline-none dark:border-white/[0.1] dark:bg-[#13161E] dark:text-slate-100"
        >
          <option value="0">همه امتیازها</option>
          <option value="7.5">IMDb بالای ۷.۵</option>
          <option value="8">IMDb بالای ۸.۰</option>
          <option value="8.5">IMDb بالای ۸.۵</option>
        </select>

        {hasFilters && (
          <button
            type="button"
            onClick={resetFilters}
            className="mr-auto flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-200/70 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>حذف فیلترها</span>
          </button>
        )}
      </div>

      {/* Results Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-black/15 py-16 text-center dark:border-white/15">
          <p className="text-base font-semibold text-slate-900 dark:text-white">
            هیچ عنوانی با فیلترهای انتخاب‌شده پیدا نشد
          </p>
          <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
            می‌توانید فیلترها را بازنشانی کنید تا همه آثار نمایش داده شوند.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-5 inline-flex min-h-[42px] items-center gap-2 rounded-xl px-5 text-sm font-semibold transition-opacity hover:opacity-90"
            style={{
              backgroundColor: 'var(--ava-accent)',
              color: 'var(--ava-accent-contrast)',
            }}
          >
            نمایش همه عناوین
          </button>
        </div>
      ) : (
        <div className="space-y-8">
          <div className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {filtered.map((item) => (
              <MediaCard
                key={item.id}
                item={item}
                isFavorite={favorites.includes(item.id)}
                progress={progressMap[item.id]}
                onSelect={onSelect}
                onQuickPlay={onQuickPlay}
                onToggleFavorite={onToggleFavorite}
              />
            ))}
          </div>

          {hasMore && onLoadMore && !hasFilters && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                disabled={isLoadingMore}
                onClick={onLoadMore}
                className="min-h-[44px] rounded-xl border border-black/10 bg-white px-7 text-sm font-semibold text-slate-900 transition-colors hover:bg-slate-100 disabled:opacity-60 dark:border-white/15 dark:bg-[#14171F] dark:text-white dark:hover:bg-white/10"
              >
                {isLoadingMore ? 'در حال دریافت صفحه بعد...' : 'بارگذاری عناوین بیشتر'}
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
