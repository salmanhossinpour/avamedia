import { useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, Search, X } from 'lucide-react';
import { searchCCloud } from '../services/ccloudApi';
import type { MediaItem } from '../types/media';
import { extractUniqueGenres, getLanguageModeLabel, searchCatalog } from '../utils/mediaLogic';
import { PosterArtwork } from './PosterArtwork';

interface SearchOverlayProps {
  open: boolean;
  items: MediaItem[];
  liveEnabled?: boolean;
  onClose: () => void;
  onSelect: (item: MediaItem) => void;
}

export function SearchOverlay({
  open,
  items,
  liveEnabled = true,
  onClose,
  onSelect,
}: SearchOverlayProps) {
  const [query, setQuery] = useState('');
  const [remoteResults, setRemoteResults] = useState<MediaItem[] | null>(null);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const genres = useMemo(() => extractUniqueGenres(items).slice(0, 7), [items]);
  const localResults = useMemo(() => searchCatalog(items, query), [items, query]);

  const results = useMemo(() => {
    if (!query.trim() || !remoteResults) return localResults;
    const seen = new Set(remoteResults.map((i) => i.id));
    return [...remoteResults, ...localResults.filter((i) => !seen.has(i.id))];
  }, [query, remoteResults, localResults]);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 40);
    } else {
      setQuery('');
      setRemoteResults(null);
      setSearchError(null);
      setIsSearching(false);
    }
  }, [open]);

  useEffect(() => {
    if (!open || !liveEnabled) return;
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setRemoteResults(null);
      setSearchError(null);
      setIsSearching(false);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setIsSearching(true);
      setSearchError(null);
      try {
        const fetched = await searchCCloud(trimmed, controller.signal);
        setRemoteResults(fetched);
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setSearchError('جستجوی زنده موقتاً در دسترس نیست؛ نتایج محلی نمایش داده می‌شود.');
        }
      } finally {
        setIsSearching(false);
      }
    }, 320);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, open, liveEnabled]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-start justify-center bg-black/70 px-4 pt-14 backdrop-blur-sm sm:pt-20"
      role="dialog"
      aria-modal="true"
      aria-label="جستجوی فیلم و سریال"
      onClick={onClose}
    >
      <div
        className="animate-fade-in flex max-h-[78vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-black/[0.08] bg-white shadow-2xl dark:border-white/[0.1] dark:bg-[#13161E]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-black/[0.07] px-4 py-3.5 dark:border-white/[0.08]">
          {isSearching ? (
            <Loader2 className="h-5 w-5 shrink-0 animate-spin text-[var(--ava-accent)]" aria-hidden="true" />
          ) : (
            <Search className="h-5 w-5 shrink-0 text-slate-400" aria-hidden="true" />
          )}
          <input
            ref={inputRef}
            type="text"
            role="searchbox"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="نام فیلم، سریال، کارگردان، بازیگر یا ژانر..."
            aria-label="عبارت جستجو"
            className="w-full bg-transparent text-sm text-slate-950 placeholder:text-slate-400 focus:outline-none dark:text-white sm:text-base"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="shrink-0 whitespace-nowrap rounded-md px-2 py-1 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
            >
              پاک کردن
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="بستن جستجو"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/10 dark:hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Quick genre filter buttons */}
        <div className="flex items-center gap-1.5 overflow-x-auto border-b border-black/[0.06] px-4 py-2.5 hide-scrollbar dark:border-white/[0.06]">
          <span className="ml-1 shrink-0 text-xs text-slate-500 dark:text-slate-400">سریع:</span>
          {genres.map((genre) => (
            <button
              key={genre}
              type="button"
              onClick={() => setQuery(genre)}
              className="shrink-0 whitespace-nowrap rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-200 dark:bg-white/[0.06] dark:text-slate-200 dark:hover:bg-white/[0.12]"
            >
              {genre}
            </button>
          ))}
        </div>

        {/* Results */}
        <div className="flex-1 overflow-y-auto p-3">
          {searchError && (
            <p className="mb-2 px-2 text-xs text-amber-600 dark:text-amber-400">{searchError}</p>
          )}

          {isSearching && results.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
              در حال جستجو در آرشیو زنده...
            </div>
          ) : results.length === 0 ? (
            <div className="py-12 text-center">
              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                نتیجه‌ای برای «{query}» پیدا نشد
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                عبارت دیگری امتحان کنید یا نام انگلیسی اثر را جستجو نمایید.
              </p>
            </div>
          ) : (
            <div className="space-y-1">
              <p className="px-2 pb-1.5 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-mono-nums">{results.length}</span> عنوان یافت شد
              </p>
              {results.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onSelect(item);
                    onClose();
                  }}
                  className="flex w-full items-center gap-3.5 rounded-xl p-2 text-right transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ava-accent)] dark:hover:bg-white/[0.06]"
                >
                  <div className="h-16 w-12 shrink-0 overflow-hidden rounded-lg bg-slate-200 dark:bg-white/10">
                    <PosterArtwork item={item} showTitleOnFallback={false} priority={idx < 8} />
                  </div>
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                        {item.title}
                      </p>
                      <span dir="ltr" className="font-mono-nums shrink-0 text-xs font-medium text-amber-700 dark:text-[#F6C453]">
                        IMDb {item.imdbRating.toFixed(1)}
                      </span>
                    </div>
                    <p className="font-latin truncate text-xs text-slate-500 dark:text-slate-400">
                      {item.titleEn}
                    </p>
                    <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                      {item.type === 'movie' ? 'فیلم' : 'سریال'} ·{' '}
                      <span className="font-mono-nums">{item.year}</span> ·{' '}
                      {getLanguageModeLabel(item.languageMode)} · {item.genres.slice(0, 2).join('، ')}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
