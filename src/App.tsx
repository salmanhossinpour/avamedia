import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronLeft, Play, RotateCw } from 'lucide-react';
import { INITIAL_CATALOG } from './data/catalog';
import { isStaticOnlyHost } from './config/api';
import { fetchCCloudMovies, fetchCCloudSeries } from './services/ccloudApi';
import { CatalogSection } from './components/CatalogSection';
import { DetailsView } from './components/DetailsView';
import { FavoritesView } from './components/FavoritesView';
import { HeroSpotlight } from './components/HeroSpotlight';
import { MediaCard } from './components/MediaCard';
import { PosterArtwork } from './components/PosterArtwork';
import { SearchOverlay } from './components/SearchOverlay';
import { SettingsView } from './components/SettingsView';
import { Toast } from './components/Toast';
import type { ToastMessage } from './components/Toast';
import { TopBar } from './components/TopBar';
import { VideoPlayerModal } from './components/VideoPlayerModal';
import type {
  ActivePlaybackTarget,
  AppSettings,
  AppView,
  Episode,
  MediaItem,
  MediaSource,
  WatchProgress,
} from './types/media';
import {
  calculateProgressPercent,
  DEFAULT_APP_SETTINGS,
  extractUniqueGenres,
  formatDuration,
} from './utils/mediaLogic';
import {
  clearAllAppStorage,
  loadCustomCatalog,
  loadFavoriteItems,
  loadFavorites,
  loadSettings,
  loadWatchProgress,
  saveCustomCatalog,
  saveFavoriteItems,
  saveFavorites,
  saveSettings,
  saveWatchProgress,
} from './utils/storage';

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('home');
  const [favorites, setFavorites] = useState<string[]>(() => loadFavorites());
  const [favoriteItemsMap, setFavoriteItemsMap] = useState<Record<string, MediaItem>>(() =>
    loadFavoriteItems()
  );
  const [progressMap, setProgressMap] = useState<Record<string, WatchProgress>>(() =>
    loadWatchProgress()
  );
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [customCatalog, setCustomCatalog] = useState<MediaItem[]>(() => loadCustomCatalog());

  // Live CCloud catalog state
  const [liveMovies, setLiveMovies] = useState<MediaItem[]>([]);
  const [liveSeries, setLiveSeries] = useState<MediaItem[]>([]);
  const [moviePage, setMoviePage] = useState(0);
  const [seriesPage, setSeriesPage] = useState(0);
  const [hasMoreMovies, setHasMoreMovies] = useState(false);
  const [hasMoreSeries, setHasMoreSeries] = useState(false);
  const [isLoadingLive, setIsLoadingLive] = useState(true);
  const [isLoadingMoreMovies, setIsLoadingMoreMovies] = useState(false);
  const [isLoadingMoreSeries, setIsLoadingMoreSeries] = useState(false);
  const [hasLiveApi, setHasLiveApi] = useState(false);
  const [liveError, setLiveError] = useState<string | null>(null);
  const [liveReloadToken, setLiveReloadToken] = useState(0);

  const [selectedGenreHome, setSelectedGenreHome] = useState<string>('all');
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [searchOpen, setSearchOpen] = useState(false);
  const [detailsItem, setDetailsItem] = useState<MediaItem | null>(null);
  const [playbackTarget, setPlaybackTarget] = useState<ActivePlaybackTarget | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  // Fetch live catalog from API proxy, or load static snapshot on GitHub Pages (zero 404s)
  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    const loadStaticSnapshot = async (): Promise<boolean> => {
      try {
        const res = await fetch('./data/ccloud-snapshot.json', { signal: controller.signal });
        if (!res.ok) return false;
        const snap = (await res.json()) as {
          movies?: MediaItem[];
          series?: MediaItem[];
        };
        const snapMovies = Array.isArray(snap?.movies) ? snap.movies : [];
        const snapSeries = Array.isArray(snap?.series) ? snap.series : [];
        if (snapMovies.length === 0 && snapSeries.length === 0) return false;
        if (!active) return true;
        setLiveMovies(snapMovies);
        setLiveSeries(snapSeries);
        setMoviePage(0);
        setSeriesPage(0);
        setHasMoreMovies(false);
        setHasMoreSeries(false);
        setHasLiveApi(false);
        return true;
      } catch (err: unknown) {
        if ((err as Error)?.name === 'AbortError') return true;
        return false;
      }
    };

    setIsLoadingLive(true);
    setLiveError(null);

    if (isStaticOnlyHost()) {
      loadStaticSnapshot()
        .then((ok) => {
          if (!active) return;
          if (!ok) {
            setLiveError('بارگذاری آرشیو آماده ناموفق بود؛ نسخه پیش‌فرض نمایش داده می‌شود.');
          }
        })
        .finally(() => {
          if (active) setIsLoadingLive(false);
        });
      return () => {
        active = false;
        controller.abort();
      };
    }

    Promise.all([
      fetchCCloudMovies({ page: 0, signal: controller.signal }),
      fetchCCloudSeries({ page: 0, signal: controller.signal }),
    ])
      .then(async ([movies, series]) => {
        if (!active) return;
        if (movies.length === 0 && series.length === 0) {
          const usedSnap = await loadStaticSnapshot();
          if (!usedSnap && active) {
            setLiveError('پاسخی از سرور آرشیو دریافت نشد؛ نسخه آفلاین نمایش داده می‌شود.');
          }
          return;
        }
        setLiveMovies(movies);
        setLiveSeries(series);
        setMoviePage(0);
        setSeriesPage(0);
        setHasMoreMovies(movies.length >= 20);
        setHasMoreSeries(series.length >= 20);
        setHasLiveApi(true);
      })
      .catch(async (err: unknown) => {
        if (!active || (err as Error)?.name === 'AbortError') return;
        const usedSnap = await loadStaticSnapshot();
        if (!usedSnap && active) {
          setLiveError('اتصال به آرشیو زنده برقرار نشد؛ آرشیو پیش‌فرض نمایش داده می‌شود.');
        }
      })
      .finally(() => {
        if (active) setIsLoadingLive(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [liveReloadToken]);

  const hasLiveData = liveMovies.length > 0 || liveSeries.length > 0;

  const catalog = useMemo(() => {
    const base = hasLiveData ? [...liveMovies, ...liveSeries] : INITIAL_CATALOG;
    if (customCatalog.length === 0) return base;
    const existingIds = new Set(base.map((i) => i.id));
    const uniqueCustom = customCatalog.filter((c) => !existingIds.has(c.id));
    return [...uniqueCustom, ...base];
  }, [hasLiveData, liveMovies, liveSeries, customCatalog]);

  const allKnownItems = useMemo(() => {
    const seen = new Set(catalog.map((i) => i.id));
    const savedExtras = Object.values(favoriteItemsMap).filter((i) => !seen.has(i.id));
    return savedExtras.length > 0 ? [...catalog, ...savedExtras] : catalog;
  }, [catalog, favoriteItemsMap]);

  // Apply theme & accent color to <html> root
  useEffect(() => {
    const root = document.documentElement;
    const applyTheme = () => {
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      const shouldUseDark =
        settings.theme === 'dark' || (settings.theme === 'system' && prefersDark);
      root.classList.toggle('dark', shouldUseDark);
    };
    applyTheme();
    root.setAttribute('data-accent', settings.accent);

    if (settings.theme === 'system') {
      const media = window.matchMedia('(prefers-color-scheme: dark)');
      media.addEventListener('change', applyTheme);
      return () => media.removeEventListener('change', applyTheme);
    }
  }, [settings.theme, settings.accent]);

  // Global keyboard shortcut for search (Ctrl+K or /)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      } else if (e.key === '/' && !playbackTarget) {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [playbackTarget]);

  const notify = useCallback((text: string, tone: 'success' | 'info' = 'success') => {
    setToast({ id: Date.now(), text, tone });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  const handleUpdateSettings = useCallback((next: AppSettings) => {
    setSettings(next);
    saveSettings(next);
  }, []);

  const handleToggleFavorite = useCallback(
    (item: MediaItem) => {
      setFavorites((prev) => {
        const exists = prev.includes(item.id);
        const updated = exists ? prev.filter((id) => id !== item.id) : [item.id, ...prev];
        saveFavorites(updated);

        setFavoriteItemsMap((prevMap) => {
          const nextMap = { ...prevMap };
          if (exists) {
            delete nextMap[item.id];
          } else {
            nextMap[item.id] = item;
          }
          saveFavoriteItems(nextMap);
          return nextMap;
        });

        notify(
          exists
            ? `«${item.title}» از علاقه‌مندی‌ها حذف شد.`
            : `«${item.title}» به علاقه‌مندی‌ها اضافه شد.`,
          exists ? 'info' : 'success'
        );
        return updated;
      });
    },
    [notify]
  );

  const handleLoadMoreMovies = useCallback(async () => {
    if (!hasLiveApi || isLoadingMoreMovies) return;
    setIsLoadingMoreMovies(true);
    try {
      const nextPage = moviePage + 1;
      const fetched = await fetchCCloudMovies({ page: nextPage });
      setLiveMovies((prev) => {
        const seen = new Set(prev.map((i) => i.id));
        return [...prev, ...fetched.filter((i) => !seen.has(i.id))];
      });
      setMoviePage(nextPage);
      setHasMoreMovies(fetched.length >= 20);
      if (fetched.length === 0) {
        notify('مورد جدیدتری برای بارگذاری وجود ندارد.', 'info');
      }
    } catch {
      notify('دریافت صفحه بعدی فیلم‌ها ناموفق بود.', 'info');
    } finally {
      setIsLoadingMoreMovies(false);
    }
  }, [hasLiveApi, isLoadingMoreMovies, moviePage, notify]);

  const handleLoadMoreSeries = useCallback(async () => {
    if (!hasLiveApi || isLoadingMoreSeries) return;
    setIsLoadingMoreSeries(true);
    try {
      const nextPage = seriesPage + 1;
      const fetched = await fetchCCloudSeries({ page: nextPage });
      setLiveSeries((prev) => {
        const seen = new Set(prev.map((i) => i.id));
        return [...prev, ...fetched.filter((i) => !seen.has(i.id))];
      });
      setSeriesPage(nextPage);
      setHasMoreSeries(fetched.length >= 20);
      if (fetched.length === 0) {
        notify('مورد جدیدتری برای بارگذاری وجود ندارد.', 'info');
      }
    } catch {
      notify('دریافت صفحه بعدی سریال‌ها ناموفق بود.', 'info');
    } finally {
      setIsLoadingMoreSeries(false);
    }
  }, [hasLiveApi, isLoadingMoreSeries, seriesPage, notify]);

  const handleSaveProgress = useCallback((progress: WatchProgress) => {
    setProgressMap((prev) => {
      const next = { ...prev, [progress.mediaId]: progress };
      saveWatchProgress(next);
      return next;
    });
  }, []);

  const handlePlayMovie = useCallback((item: MediaItem, preferredSource?: MediaSource) => {
    setDetailsItem(null);
    setPlaybackTarget({
      media: item,
      customStreamUrl: preferredSource?.url,
    });
  }, []);

  const handlePlayTrailer = useCallback((item: MediaItem, trailerUrl: string) => {
    setDetailsItem(null);
    setPlaybackTarget({
      media: item,
      customStreamUrl: trailerUrl,
      customStreamTitle: `تیزر ${item.title}`,
    });
  }, []);

  const handlePlayEpisode = useCallback(
    (item: MediaItem, seasonNumber: number, episode: Episode) => {
      setDetailsItem(null);
      setPlaybackTarget({ media: item, seasonNumber, episode });
    },
    []
  );

  const handleQuickPlay = useCallback(
    (item: MediaItem) => {
      const existing = progressMap[item.id];
      if (item.type === 'series') {
        if (item.seasons && item.seasons.length > 0) {
          if (existing?.seasonNumber && existing?.episodeId) {
            const matchedSeason = item.seasons.find((s) => s.number === existing.seasonNumber);
            const matchedEp = matchedSeason?.episodes.find((ep) => ep.id === existing.episodeId);
            if (matchedSeason && matchedEp) {
              handlePlayEpisode(item, matchedSeason.number, matchedEp);
              return;
            }
          }
          const firstSeason = item.seasons[0];
          const firstEp = firstSeason?.episodes[0];
          if (firstSeason && firstEp) {
            handlePlayEpisode(item, firstSeason.number, firstEp);
            return;
          }
        }
        // Live CCloud series load episodes lazily inside DetailsView
        setDetailsItem(item);
        return;
      }

      if (item.sourceOrigin === 'ccloud' && (!item.sources || item.sources.length === 0)) {
        if (item.trailerUrl) {
          handlePlayTrailer(item, item.trailerUrl);
        } else {
          setDetailsItem(item);
        }
        return;
      }

      setDetailsItem(null);
      setPlaybackTarget({
        media: item,
        customStreamUrl: item.sources?.[0]?.url,
      });
    },
    [progressMap, handlePlayEpisode, handlePlayTrailer]
  );

  const handlePlayDirectUrl = useCallback(
    (url: string, title: string) => {
      const pseudoItem = catalog[0] ?? INITIAL_CATALOG[0];
      setPlaybackTarget({
        media: pseudoItem,
        customStreamUrl: url,
        customStreamTitle: title,
      });
    },
    [catalog]
  );

  // Next episode resolver for series playback
  const nextEpisodeInfo = useMemo(() => {
    if (!playbackTarget?.episode || !playbackTarget.media.seasons) return null;
    const seasons = playbackTarget.media.seasons;
    const sIdx = seasons.findIndex((s) => s.number === playbackTarget.seasonNumber);
    if (sIdx === -1) return null;
    const curSeason = seasons[sIdx];
    const eIdx = curSeason.episodes.findIndex((e) => e.id === playbackTarget.episode?.id);
    if (eIdx === -1) return null;
    if (eIdx + 1 < curSeason.episodes.length) {
      return {
        seasonNumber: curSeason.number,
        episode: curSeason.episodes[eIdx + 1],
      };
    }
    if (sIdx + 1 < seasons.length && seasons[sIdx + 1].episodes.length > 0) {
      return {
        seasonNumber: seasons[sIdx + 1].number,
        episode: seasons[sIdx + 1].episodes[0],
      };
    }
    return null;
  }, [playbackTarget]);

  const featuredItem = useMemo(() => {
    if (hasLiveData) {
      const candidates = catalog.slice(0, 12).filter((i) => i.backdropUrl);
      if (candidates.length > 0) {
        return candidates.reduce((best, cur) =>
          cur.imdbRating > best.imdbRating ? cur : best
        );
      }
    }
    return catalog.find((i) => i.isFeatured) ?? catalog[0];
  }, [catalog, hasLiveData]);

  const allGenres = useMemo(() => extractUniqueGenres(catalog), [catalog]);

  const homeFiltered = useMemo(() => {
    if (selectedGenreHome === 'all') return catalog;
    return catalog.filter((i) => i.genres.includes(selectedGenreHome));
  }, [catalog, selectedGenreHome]);

  const trendingItems = useMemo(() => {
    const candidates = homeFiltered.filter((i) => i.id !== featuredItem.id);
    if (selectedGenreHome === 'all' && hasLiveData) {
      return [...candidates]
        .sort((a, b) => b.imdbRating - a.imdbRating)
        .slice(0, 5);
    }
    const picked = candidates.filter((i) => i.isTrending);
    return (picked.length >= 5 ? picked : candidates).slice(0, 5);
  }, [homeFiltered, featuredItem.id, selectedGenreHome, hasLiveData]);

  const movieRow = useMemo(() => {
    const movies = homeFiltered.filter((i) => i.type === 'movie');
    if (selectedGenreHome !== 'all') return movies;
    const trendingIds = new Set(trendingItems.map((i) => i.id));
    const distinct = movies.filter((i) => i.id !== featuredItem.id && !trendingIds.has(i.id));
    if (distinct.length >= 5) return distinct;
    const withoutFeatured = movies.filter((i) => i.id !== featuredItem.id);
    return withoutFeatured.length >= 5 ? withoutFeatured : movies;
  }, [homeFiltered, selectedGenreHome, featuredItem.id, trendingItems]);

  const seriesRow = useMemo(
    () => homeFiltered.filter((i) => i.type === 'series'),
    [homeFiltered]
  );

  const continueWatching = useMemo(() => {
    return Object.values(progressMap)
      .filter((entry) => entry.currentTime > 2)
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .map((entry) => ({
        progress: entry,
        item: allKnownItems.find((i) => i.id === entry.mediaId),
      }))
      .filter((pair): pair is { progress: WatchProgress; item: MediaItem } => Boolean(pair.item))
      .slice(0, 4);
  }, [progressMap, allKnownItems]);

  const catalogStats = useMemo(() => {
    const moviesCount = catalog.filter((i) => i.type === 'movie').length;
    const seriesCount = catalog.filter((i) => i.type === 'series').length;
    const rated = catalog.filter((i) => i.imdbRating > 0);
    const avgImdb =
      rated.length > 0
        ? (rated.reduce((sum, i) => sum + i.imdbRating, 0) / rated.length).toFixed(1)
        : '—';
    const dubCount = catalog.filter((i) => i.languageMode === 'persian-dub').length;
    const persianReadyCount = catalog.filter(
      (i) => i.languageMode === 'persian-dub' || i.languageMode === 'persian-sub'
    ).length;
    return [
      { value: String(catalog.length), label: 'عنوان فعال', accent: true },
      { value: String(moviesCount), label: 'فیلم سینمایی' },
      { value: String(seriesCount), label: 'سریال' },
      { value: String(allGenres.length), label: 'ژانر و دسته' },
      {
        value: String(dubCount > 0 ? dubCount : persianReadyCount),
        label: dubCount > 0 ? 'دوبله فارسی' : 'زیرنویس فارسی',
      },
      { value: avgImdb, label: 'میانگین IMDb' },
    ];
  }, [catalog, allGenres.length]);

  const FAQ_ITEMS = [
    {
      q: 'چرا بعضی فیلم‌ها و سریال‌ها داخل مرورگر به‌صورت مستقیم پخش نمی‌شوند؟',
      a: 'آرشیو فیلم و سریال از سرورهای دانلود داخلی ایران با فرمت MKV و پروتکل HTTP استفاده می‌کند. مرورگرها روی نسخه HTTPS پخش مستقیم HTTP را مسدود می‌کنند و کدک MKV/AC3 نیز در همه مرورگرها پشتیبانی نمی‌شود.',
    },
    {
      q: 'بهترین راه تماشای باکیفیت و بدون قطعی چیست؟',
      a: 'روی هر عنوان یا قسمت، دکمه‌های «باز کردن مستقیم»، «پخش در VLC»، «ADM» و «دانلود مستقیم» قرار گرفته تا روی دستگاه شما با سرعت کامل و بدون محدودیت مرورگر اجرا شوند. اگر سایت روی سرور داخلی میزبانی شود، پراکسی FFmpeg ما MKV را هم به‌صورت زنده به MP4 تبدیل می‌کند.',
    },
    {
      q: 'آیا استفاده از آوا مدیا رایگان است و نیاز به ثبت‌نام دارد؟',
      a: 'بله، کاملاً رایگان است و بدون نیاز به حساب کاربری کار می‌کند. علاقه‌مندی‌ها، ادامه تماشا و تنظیمات زیرنویس فقط در مرورگر خودتان ذخیره می‌شوند.',
    },
    {
      q: 'آیا می‌توانم ظاهر زیرنویس یا فایل SRT دلخواه را اضافه کنم؟',
      a: 'بله، در بخش «تنظیمات» می‌توانید اندازه، رنگ، شفافیت کادر و سایه زیرنویس را با پیش‌نمایش زنده تغییر دهید و داخل پخش‌کننده نیز فایل‌های SRT یا VTT را بارگذاری کنید.',
    },
  ];

  const navigate = (view: AppView) => {
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleTheme = () => {
    const nextTheme = settings.theme === 'light' ? 'dark' : 'light';
    handleUpdateSettings({ ...settings, theme: nextTheme });
  };

  return (
    <div className="min-h-screen bg-[#FAFAFB] text-zinc-950 transition-colors duration-200 dark:bg-[#050506] dark:text-[#F4F4F5]">
      <TopBar
        activeView={activeView}
        favoritesCount={favorites.length}
        theme={settings.theme}
        onNavigate={navigate}
        onOpenSearch={() => setSearchOpen(true)}
        onToggleTheme={handleToggleTheme}
      />

      <main className="mx-auto max-w-[1380px] px-4 pb-24 pt-6 sm:px-6 sm:pt-8 md:pb-16 lg:px-8">
        {liveError && (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-800 dark:text-amber-300">
            <span>{liveError}</span>
            <button
              type="button"
              onClick={() => setLiveReloadToken((t) => t + 1)}
              className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-amber-500/20 px-3 font-semibold text-amber-900 transition-colors hover:bg-amber-500/30 dark:text-amber-200"
            >
              <RotateCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>تلاش مجدد</span>
            </button>
          </div>
        )}

        {activeView === 'home' && isLoadingLive && !hasLiveData && (
          <div className="space-y-10" aria-busy="true" aria-label="در حال دریافت آرشیو زنده">
            <div className="h-[410px] w-full animate-pulse rounded-2xl bg-slate-200/80 dark:bg-white/[0.06] sm:h-[470px] lg:h-[540px]" />
            <div className="grid grid-cols-2 gap-x-4 gap-y-7 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {Array.from({ length: 10 }).map((_, idx) => (
                <div key={idx} className="space-y-2.5">
                  <div className="aspect-[2/3] w-full animate-pulse rounded-xl bg-slate-200/80 dark:bg-white/[0.06]" />
                  <div className="h-4 w-3/4 animate-pulse rounded bg-slate-200/80 dark:bg-white/[0.06]" />
                  <div className="h-3 w-1/2 animate-pulse rounded bg-slate-200/80 dark:bg-white/[0.06]" />
                </div>
              ))}
            </div>
          </div>
        )}

        {activeView === 'home' && !(isLoadingLive && !hasLiveData) && (
          <div className="animate-fade-in space-y-12">
            <HeroSpotlight
              item={featuredItem}
              isFavorite={favorites.includes(featuredItem.id)}
              onPlay={handleQuickPlay}
              onOpenDetails={setDetailsItem}
              onToggleFavorite={handleToggleFavorite}
            />

            {/* Vibefarsi-style hairline-divided live catalog stats strip */}
            <section
              aria-label="آمار آرشیو زنده"
              className="grid grid-cols-3 divide-y divide-black/[0.07] overflow-hidden rounded-2xl border border-black/[0.07] bg-white dark:divide-white/[0.07] dark:border-white/[0.07] dark:bg-[#090A0D] sm:grid-cols-6 sm:divide-x sm:divide-x-reverse sm:divide-y-0"
            >
              {catalogStats.map((stat) => (
                <div
                  key={stat.label}
                  className="flex flex-col items-center justify-center gap-1 px-3 py-4 text-center"
                >
                  <span
                    dir="ltr"
                    className={`font-mono-nums text-xl font-extrabold tracking-tight sm:text-2xl ${
                      stat.accent
                        ? 'text-amber-700 dark:text-[#F0B43E]'
                        : 'text-zinc-950 dark:text-white'
                    }`}
                  >
                    {stat.value}
                  </span>
                  <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                    {stat.label}
                  </span>
                </div>
              ))}
            </section>

            {/* Quick Genre Filter Bar */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 hide-scrollbar">
              <button
                type="button"
                onClick={() => setSelectedGenreHome('all')}
                className={`min-h-[36px] shrink-0 whitespace-nowrap rounded-full px-4 text-xs font-semibold transition-colors ${
                  selectedGenreHome === 'all'
                    ? 'bg-zinc-950 text-white dark:bg-white dark:text-[#050506]'
                    : 'border border-black/[0.08] bg-white text-zinc-600 hover:border-black/20 hover:text-zinc-950 dark:border-white/[0.08] dark:bg-[#0C0D10] dark:text-zinc-400 dark:hover:border-white/20 dark:hover:text-white'
                }`}
              >
                همه دسته‌ها
              </button>
              {allGenres.map((genre) => (
                <button
                  key={genre}
                  type="button"
                  onClick={() => setSelectedGenreHome(genre)}
                  className={`min-h-[36px] shrink-0 whitespace-nowrap rounded-full px-4 text-xs font-semibold transition-colors ${
                    selectedGenreHome === genre
                      ? 'bg-zinc-950 text-white dark:bg-white dark:text-[#050506]'
                      : 'border border-black/[0.08] bg-white text-zinc-600 hover:border-black/20 hover:text-zinc-950 dark:border-white/[0.08] dark:bg-[#0C0D10] dark:text-zinc-400 dark:hover:border-white/20 dark:hover:text-white'
                  }`}
                >
                  {genre}
                </button>
              ))}
            </div>

            {/* Continue Watching Row */}
            {continueWatching.length > 0 && selectedGenreHome === 'all' && (
              <section className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-xl font-bold text-slate-950 dark:text-white">
                    ادامه تماشا
                  </h2>
                  <button
                    type="button"
                    onClick={() => navigate('favorites')}
                    className="flex items-center gap-1 text-xs font-semibold text-slate-500 transition-colors hover:text-[var(--ava-accent)] dark:text-slate-400"
                  >
                    <span>مشاهده همه</span>
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {continueWatching.map(({ item, progress }) => {
                    const pct = calculateProgressPercent(progress.currentTime, progress.duration);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleQuickPlay(item)}
                        className="group flex items-center gap-3.5 overflow-hidden rounded-xl border border-black/[0.07] bg-white p-2.5 text-right transition-colors hover:border-[var(--ava-accent)]/40 dark:border-white/[0.08] dark:bg-[#13161E]"
                      >
                        <div className="h-20 w-14 shrink-0 overflow-hidden rounded-lg bg-slate-200 dark:bg-white/10">
                          <PosterArtwork item={item} showTitleOnFallback={false} />
                        </div>
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                            {item.title}
                          </p>
                          <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                            {progress.seasonNumber && progress.episodeNumber
                              ? `فصل ${progress.seasonNumber} · قسمت ${progress.episodeNumber}`
                              : formatDuration(progress.currentTime)}
                          </p>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-white/10">
                            <div
                              className="h-full rounded-full"
                              style={{ width: `${pct}%`, backgroundColor: 'var(--ava-accent)' }}
                            />
                          </div>
                        </div>
                        <span
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
                          style={{
                            backgroundColor: 'var(--ava-accent-soft)',
                            color: 'var(--ava-accent)',
                          }}
                        >
                          <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Trending Row */}
            {trendingItems.length > 0 && (
              <section className="space-y-4">
                <div>
                  <p className="text-[11px] font-semibold text-amber-700 dark:text-[#F0B43E]">
                    برگزیده امتیاز بالا
                  </p>
                  <h2 className="mt-0.5 text-xl font-extrabold text-zinc-950 dark:text-white">
                    پرطرفدارهای این هفته
                  </h2>
                </div>
                <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                  {trendingItems.map((item) => (
                    <MediaCard
                      key={item.id}
                      item={item}
                      isFavorite={favorites.includes(item.id)}
                      progress={progressMap[item.id]}
                      onSelect={setDetailsItem}
                      onQuickPlay={handleQuickPlay}
                      onToggleFavorite={handleToggleFavorite}
                    />
                  ))}
                </div>
              </section>
            )}

            {/* Movies Row */}
            {movieRow.length > 0 && (
              <section className="space-y-4 border-t border-black/[0.06] pt-10 dark:border-white/[0.06]">
                <div className="flex items-end justify-between">
                  <div>
                    <p className="text-[11px] font-semibold text-amber-700 dark:text-[#F0B43E]">
                      سینمای روز
                    </p>
                    <h2 className="mt-0.5 text-xl font-extrabold text-zinc-950 dark:text-white">
                      فیلم‌های سینمایی منتخب
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('movies')}
                    className="flex items-center gap-1 text-xs font-semibold text-zinc-500 transition-colors hover:text-[var(--ava-accent)] dark:text-zinc-400"
                  >
                    <span>همه فیلم‌ها</span>
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                  {movieRow.slice(0, 5).map((item) => (
                    <MediaCard
                      key={item.id}
                      item={item}
                      isFavorite={favorites.includes(item.id)}
                      progress={progressMap[item.id]}
                      onSelect={setDetailsItem}
                      onQuickPlay={handleQuickPlay}
                      onToggleFavorite={handleToggleFavorite}
                    />
                  ))}
                </div>
              </section>
            )}

            {/* Series Row */}
            {seriesRow.length > 0 && (
              <section className="space-y-4 border-t border-black/[0.06] pt-10 dark:border-white/[0.06]">
                <div className="flex items-end justify-between">
                  <div>
                    <p className="text-[11px] font-semibold text-amber-700 dark:text-[#F0B43E]">
                      اپیزودیک
                    </p>
                    <h2 className="mt-0.5 text-xl font-extrabold text-zinc-950 dark:text-white">
                      سریال‌های برتر
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('series')}
                    className="flex items-center gap-1 text-xs font-semibold text-zinc-500 transition-colors hover:text-[var(--ava-accent)] dark:text-zinc-400"
                  >
                    <span>همه سریال‌ها</span>
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-x-4 gap-y-6 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                  {seriesRow.slice(0, 5).map((item) => (
                    <MediaCard
                      key={item.id}
                      item={item}
                      isFavorite={favorites.includes(item.id)}
                      progress={progressMap[item.id]}
                      onSelect={setDetailsItem}
                      onQuickPlay={handleQuickPlay}
                      onToggleFavorite={handleToggleFavorite}
                    />
                  ))}
                </div>
              </section>
            )}

            {/* Vibefarsi-style bordered FAQ Accordion */}
            <section className="border-t border-black/[0.06] pt-12 dark:border-white/[0.06]">
              <div className="grid gap-8 lg:grid-cols-[1fr_1.4fr] lg:items-start">
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-amber-700 dark:text-[#F0B43E]">
                    پرسش‌های متداول
                  </p>
                  <h2 className="text-2xl font-extrabold text-zinc-950 dark:text-white sm:text-3xl">
                    راهنمای پخش آنلاین و دانلود
                  </h2>
                  <p className="max-w-sm text-sm leading-7 text-zinc-600 dark:text-zinc-400">
                    اگر هنگام پخش آنلاین فیلم‌ها سوالی دارید، پاسخ کوتاه و کاربردی آن را اینجا ببینید.
                  </p>
                </div>

                <div className="divide-y divide-black/[0.07] overflow-hidden rounded-2xl border border-black/[0.08] bg-white dark:divide-white/[0.07] dark:border-white/[0.08] dark:bg-[#090A0D]">
                  {FAQ_ITEMS.map((faq, idx) => {
                    const isOpen = openFaqIdx === idx;
                    return (
                      <div key={faq.q}>
                        <button
                          type="button"
                          onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                          aria-expanded={isOpen}
                          className="flex w-full items-center justify-between gap-4 px-5 py-4 text-right text-sm font-semibold text-zinc-900 transition-colors hover:bg-black/[0.02] dark:text-zinc-100 dark:hover:bg-white/[0.03]"
                        >
                          <span>{faq.q}</span>
                          <ChevronDown
                            className={`h-4 w-4 shrink-0 text-zinc-400 transition-transform duration-200 ${
                              isOpen ? 'rotate-180 text-[var(--ava-accent)]' : ''
                            }`}
                            aria-hidden="true"
                          />
                        </button>
                        {isOpen && (
                          <div className="px-5 pb-4 text-xs leading-7 text-zinc-600 dark:text-zinc-400">
                            {faq.a}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
          </div>
        )}

        {activeView === 'movies' && (
          <CatalogSection
            title="فیلم‌ها"
            subtitle="آرشیو فیلم‌های سینمایی ایرانی و بین‌المللی با دوبله و زیرنویس فارسی"
            type="movie"
            items={catalog}
            favorites={favorites}
            progressMap={progressMap}
            isLoadingMore={isLoadingMoreMovies}
            hasMore={hasLiveData && hasMoreMovies}
            onLoadMore={handleLoadMoreMovies}
            onSelect={setDetailsItem}
            onQuickPlay={handleQuickPlay}
            onToggleFavorite={handleToggleFavorite}
          />
        )}

        {activeView === 'series' && (
          <CatalogSection
            title="سریال‌ها"
            subtitle="مجموعه‌های تلویزیونی برگزیده با مدیریت فصل‌ها و قسمت‌ها"
            type="series"
            items={catalog}
            favorites={favorites}
            progressMap={progressMap}
            isLoadingMore={isLoadingMoreSeries}
            hasMore={hasLiveData && hasMoreSeries}
            onLoadMore={handleLoadMoreSeries}
            onSelect={setDetailsItem}
            onQuickPlay={handleQuickPlay}
            onToggleFavorite={handleToggleFavorite}
          />
        )}

        {activeView === 'favorites' && (
          <FavoritesView
            items={allKnownItems}
            favorites={favorites}
            progressMap={progressMap}
            onSelect={setDetailsItem}
            onQuickPlay={handleQuickPlay}
            onToggleFavorite={handleToggleFavorite}
            onClearAllFavorites={() => {
              setFavorites([]);
              saveFavorites([]);
              setFavoriteItemsMap({});
              saveFavoriteItems({});
              notify('تمام علاقه‌مندی‌ها پاک شدند.', 'info');
            }}
            onRemoveHistoryItem={(mediaId) => {
              setProgressMap((prev) => {
                const next = { ...prev };
                delete next[mediaId];
                saveWatchProgress(next);
                return next;
              });
              notify('مورد از تاریخچه حذف شد.', 'info');
            }}
            onClearHistory={() => {
              setProgressMap({});
              saveWatchProgress({});
              notify('تاریخچه تماشا پاک شد.', 'info');
            }}
          />
        )}

        {activeView === 'settings' && (
          <SettingsView
            settings={settings}
            customCatalogCount={customCatalog.length}
            onUpdateSettings={handleUpdateSettings}
            onPlayDirectUrl={handlePlayDirectUrl}
            onImportCatalog={(items) => {
              setCustomCatalog(items);
              saveCustomCatalog(items);
            }}
            onClearCustomCatalog={() => {
              setCustomCatalog([]);
              saveCustomCatalog([]);
              handleUpdateSettings({ ...settings, customApiUrl: '' });
              notify('کاتالوگ سفارشی حذف شد.', 'info');
            }}
            onResetAllData={() => {
              clearAllAppStorage();
              setFavorites([]);
              setFavoriteItemsMap({});
              setProgressMap({});
              setCustomCatalog([]);
              setSettings(DEFAULT_APP_SETTINGS);
              notify('تمامی داده‌ها و تنظیمات به حالت پیش‌فرض بازنشانی شد.', 'info');
            }}
            onNotify={notify}
          />
        )}
      </main>

      {/* Minimal architectural footer inspired by vibefarsi.ir */}
      <footer className="hidden border-t border-black/[0.06] py-8 dark:border-white/[0.07] md:block">
        <div className="mx-auto flex max-w-[1380px] items-center justify-between px-6 text-xs text-zinc-500 dark:text-zinc-400 lg:px-8">
          <div className="flex items-center gap-2.5">
            <span
              className="flex h-5 w-5 items-center justify-center rounded text-[10px] font-black"
              style={{
                backgroundColor: 'var(--ava-accent)',
                color: 'var(--ava-accent-contrast)',
              }}
              aria-hidden="true"
            >
              آ
            </span>
            <p className="font-bold text-zinc-900 dark:text-zinc-200">آوا مدیا</p>
          </div>
          <p>رایگان، سریع و بدون تبلیغات — ذخیره خصوصی اطلاعات فقط در مرورگر شما</p>
        </div>
      </footer>

      <SearchOverlay
        open={searchOpen}
        items={allKnownItems}
        liveEnabled={hasLiveApi}
        onClose={() => setSearchOpen(false)}
        onSelect={setDetailsItem}
      />

      <DetailsView
        item={detailsItem}
        isFavorite={detailsItem ? favorites.includes(detailsItem.id) : false}
        defaultQuality={settings.defaultQuality}
        progress={detailsItem ? progressMap[detailsItem.id] : undefined}
        liveApiEnabled={hasLiveApi}
        onClose={() => setDetailsItem(null)}
        onToggleFavorite={handleToggleFavorite}
        onPlayMovie={handlePlayMovie}
        onPlayEpisode={handlePlayEpisode}
        onPlayTrailer={handlePlayTrailer}
        onNotify={notify}
      />

      <VideoPlayerModal
        target={playbackTarget}
        settings={settings}
        initialProgress={playbackTarget ? progressMap[playbackTarget.media.id] : undefined}
        onClose={() => setPlaybackTarget(null)}
        onSaveProgress={handleSaveProgress}
        hasNextEpisode={Boolean(nextEpisodeInfo)}
        liveApiEnabled={hasLiveApi}
        onNextEpisode={() => {
          if (playbackTarget && nextEpisodeInfo) {
            handlePlayEpisode(
              playbackTarget.media,
              nextEpisodeInfo.seasonNumber,
              nextEpisodeInfo.episode
            );
          }
        }}
        onNotify={notify}
      />

      <Toast toast={toast} />
    </div>
  );
}
