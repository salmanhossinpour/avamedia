import { useEffect, useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  Copy,
  Download,
  ExternalLink,
  Film,
  Loader2,
  Play,
  X,
} from 'lucide-react';
import { fetchCCloudSeasons } from '../services/ccloudApi';
import type { Episode, MediaItem, MediaSource, Season, VideoQuality, WatchProgress } from '../types/media';
import {
  buildExternalPlayerLink,
  calculateProgressPercent,
  getLanguageModeLabel,
  selectPreferredSource,
} from '../utils/mediaLogic';
import { PosterArtwork } from './PosterArtwork';

interface DetailsViewProps {
  item: MediaItem | null;
  isFavorite: boolean;
  defaultQuality: VideoQuality;
  progress?: WatchProgress;
  liveApiEnabled?: boolean;
  onClose: () => void;
  onToggleFavorite: (item: MediaItem) => void;
  onPlayMovie: (item: MediaItem, preferredSource?: MediaSource) => void;
  onPlayEpisode: (item: MediaItem, seasonNumber: number, episode: Episode) => void;
  onPlayTrailer?: (item: MediaItem, trailerUrl: string) => void;
  onNotify: (message: string, tone?: 'success' | 'info') => void;
}

export function DetailsView({
  item,
  isFavorite,
  defaultQuality,
  progress,
  liveApiEnabled = true,
  onClose,
  onToggleFavorite,
  onPlayMovie,
  onPlayEpisode,
  onPlayTrailer,
  onNotify,
}: DetailsViewProps) {
  const [selectedSeasonNum, setSelectedSeasonNum] = useState<number>(1);
  const [selectedQuality, setSelectedQuality] = useState<VideoQuality>(defaultQuality);
  const [showDownloads, setShowDownloads] = useState(false);
  const [loadedSeasons, setLoadedSeasons] = useState<Season[]>([]);
  const [isLoadingSeasons, setIsLoadingSeasons] = useState(false);
  const [seasonsError, setSeasonsError] = useState<string | null>(null);
  const [retrySeasonToken, setRetrySeasonToken] = useState(0);

  useEffect(() => {
    if (!item) return;
    setSelectedSeasonNum(item.seasons?.[0]?.number ?? 1);
    setSelectedQuality(defaultQuality);
    setShowDownloads(false);
    setLoadedSeasons(item.seasons ?? []);
    setSeasonsError(null);
    setIsLoadingSeasons(false);
  }, [item, defaultQuality]);

  // Lazy-load live seasons & episodes for CCloud series when backend API is available
  useEffect(() => {
    if (!item || item.type !== 'series') return;
    if (!liveApiEnabled) return;
    if (item.sourceOrigin !== 'ccloud' || !item.remoteId) return;
    if (item.seasons && item.seasons.length > 0) return;

    let active = true;
    setIsLoadingSeasons(true);
    setSeasonsError(null);

    fetchCCloudSeasons(item.remoteId, item.year)
      .then((seasons) => {
        if (!active) return;
        setLoadedSeasons(seasons);
        setSelectedSeasonNum(seasons[0]?.number ?? 1);
      })
      .catch(() => {
        if (!active) return;
        setSeasonsError('دریافت لیست فصل‌ها و قسمت‌ها ناموفق بود.');
      })
      .finally(() => {
        if (active) setIsLoadingSeasons(false);
      });

    return () => {
      active = false;
    };
  }, [item, retrySeasonToken, liveApiEnabled]);

  useEffect(() => {
    if (!item) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [item, onClose]);

  if (!item) return null;

  const isSeries = item.type === 'series';
  const effectiveItem: MediaItem = isSeries ? { ...item, seasons: loadedSeasons } : item;
  const activeSeason = loadedSeasons.find((s) => s.number === selectedSeasonNum) ?? loadedSeasons[0];
  const movieSources = item.sources ?? [];
  const activeMovieSource = selectPreferredSource(movieSources, selectedQuality);

  const handleCopyLink = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      onNotify('لینک مستقیم در حافظه کپی شد.');
    } catch {
      onNotify('امکان کپی خودکار وجود ندارد؛ لینک آماده استفاده است.', 'info');
    }
  };

  const handleOpenExternal = (url: string, label: string) => {
    const link = document.createElement('a');
    link.href = url;
    link.rel = 'noopener noreferrer';
    link.click();
    onNotify(`درخواست باز کردن در ${label} ارسال شد.`, 'info');
  };

  const handlePrimaryPlay = () => {
    if (isSeries) {
      const targetEp = activeSeason?.episodes[0];
      if (activeSeason && targetEp) {
        onPlayEpisode(effectiveItem, activeSeason.number, targetEp);
      } else if (!isLoadingSeasons) {
        onNotify('قسمتی برای پخش یافت نشد.', 'info');
      }
      return;
    }
    if (!activeMovieSource && item.trailerUrl && onPlayTrailer) {
      onPlayTrailer(item, item.trailerUrl);
      return;
    }
    onPlayMovie(item, activeMovieSource ?? undefined);
  };

  const progressPct = progress
    ? calculateProgressPercent(progress.currentTime, progress.duration)
    : 0;

  return (
    <div
      className="fixed inset-0 z-[65] flex items-center justify-center bg-black/75 p-0 backdrop-blur-sm sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="details-title"
      onClick={onClose}
    >
      <div
        className="animate-fade-in relative flex h-full w-full max-w-4xl flex-col overflow-hidden bg-white shadow-2xl dark:bg-[#0A0B0E] sm:max-h-[90vh] sm:rounded-2xl sm:border sm:border-white/[0.08]"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="بستن جزئیات"
          className="absolute left-4 top-4 z-20 flex h-10 w-10 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur-sm transition-colors hover:bg-black/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>

        <div className="flex-1 overflow-y-auto">
          {/* Backdrop Banner */}
          <div className="relative h-56 w-full overflow-hidden bg-[#050506] sm:h-72">
            {item.backdropUrl || item.posterUrl ? (
              <img
                src={item.sourceOrigin === 'ccloud' ? (item.posterUrl || item.backdropUrl) : (item.backdropUrl || item.posterUrl)}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                className={`h-full w-full object-cover ${
                  item.sourceOrigin === 'ccloud' ? 'scale-110 object-center opacity-50 blur-xl' : 'object-top'
                }`}
              />
            ) : (
              <div
                className="h-full w-full"
                style={{
                  background: `linear-gradient(135deg, ${item.posterTheme.bgFrom}, ${item.posterTheme.bgTo})`,
                }}
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-white via-black/35 to-black/25 dark:from-[#0A0B0E] dark:via-[#0A0B0E]/45 dark:to-black/25" />
          </div>

          <div className="relative z-10 -mt-20 space-y-8 px-5 pb-10 sm:-mt-24 sm:px-8">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-end">
              <div className="h-48 w-36 shrink-0 overflow-hidden rounded-xl border border-black/10 shadow-xl dark:border-white/10 sm:h-56 sm:w-40">
                <PosterArtwork item={item} />
              </div>

              <div className="min-w-0 flex-1 space-y-3 pb-1">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs font-medium text-slate-600 dark:text-slate-300">
                  <span>{isSeries ? 'سریال' : 'فیلم سینمایی'}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-nums">{item.year}</span>
                  <span aria-hidden="true">·</span>
                  <span dir="ltr" className="font-mono-nums font-semibold text-amber-700 dark:text-[#F6C453]">
                    IMDb {item.imdbRating.toFixed(1)}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{item.durationLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    رده سنی <span dir="ltr" className="inline-block font-mono-nums">{item.ageRating}</span>
                  </span>
                </div>

                <div>
                  <h2
                    id="details-title"
                    className="text-2xl font-extrabold text-slate-950 dark:text-white sm:text-3xl"
                  >
                    {item.title}
                  </h2>
                  <p className="font-latin text-sm text-slate-500 dark:text-slate-400">
                    {item.titleEn}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
                  <span>{item.genres.join(' · ')}</span>
                  <span aria-hidden="true">·</span>
                  <span>{item.country}</span>
                  <span aria-hidden="true">·</span>
                  <span>{getLanguageModeLabel(item.languageMode)}</span>
                  {item.status && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{item.status}</span>
                    </>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={handlePrimaryPlay}
                    disabled={isSeries && isLoadingSeasons}
                    className="flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-full bg-zinc-950 px-6 text-sm font-bold text-white transition-all hover:bg-zinc-800 active:scale-[0.98] disabled:opacity-60 dark:bg-white dark:text-[#050506] dark:hover:bg-zinc-200"
                  >
                    <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                    <span>
                      {isSeries && isLoadingSeasons
                        ? 'در حال بارگذاری...'
                        : progressPct > 2
                          ? 'ادامه تماشا'
                          : isSeries
                            ? 'پخش قسمت اول'
                            : 'پخش آنلاین'}
                    </span>
                  </button>

                  {item.trailerUrl && onPlayTrailer && (
                    <button
                      type="button"
                      onClick={() => onPlayTrailer(item, item.trailerUrl!)}
                      className="flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-xl border border-black/10 bg-slate-100 px-4 text-sm font-semibold text-slate-900 transition-colors hover:bg-slate-200 dark:border-white/15 dark:bg-white/[0.07] dark:text-white dark:hover:bg-white/[0.12]"
                    >
                      <Film className="h-4 w-4" aria-hidden="true" />
                      <span>تیزر</span>
                    </button>
                  )}

                  {!isSeries && movieSources.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowDownloads((prev) => !prev)}
                      aria-expanded={showDownloads}
                      className="flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-xl border border-black/10 bg-slate-100 px-4 text-sm font-semibold text-slate-900 transition-colors hover:bg-slate-200 dark:border-white/15 dark:bg-white/[0.07] dark:text-white dark:hover:bg-white/[0.12]"
                    >
                      <Download className="h-4 w-4" aria-hidden="true" />
                      <span>دانلود و لینک‌ها ({movieSources.length})</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => onToggleFavorite(item)}
                    aria-pressed={isFavorite}
                    className="flex min-h-[44px] items-center gap-2 whitespace-nowrap rounded-xl border border-black/10 px-4 text-sm font-medium text-slate-800 transition-colors hover:bg-slate-100 dark:border-white/15 dark:text-slate-100 dark:hover:bg-white/10"
                  >
                    {isFavorite ? (
                      <>
                        <BookmarkCheck className="h-4 w-4 text-[var(--ava-accent)]" aria-hidden="true" />
                        <span>ذخیره شده</span>
                      </>
                    ) : (
                      <>
                        <Bookmark className="h-4 w-4" aria-hidden="true" />
                        <span>علاقه‌مندی</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* Movie Download / Quality Selector */}
            {!isSeries && (showDownloads || item.sourceOrigin === 'ccloud') && movieSources.length > 0 && (
              <div className="space-y-3 rounded-xl border border-black/[0.08] bg-slate-50 p-4 dark:border-white/[0.08] dark:bg-white/[0.03]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    کیفیت‌ها، دانلود مستقیم و پخش‌کننده خارجی
                  </h3>
                  <div className="flex items-center gap-1.5">
                    {(['1080p', '720p', '480p'] as VideoQuality[]).map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => setSelectedQuality(q)}
                        className={`min-h-[32px] rounded-md px-2.5 text-xs font-semibold transition-colors ${
                          selectedQuality === q
                            ? 'text-[var(--ava-accent-contrast)]'
                            : 'bg-white text-slate-700 hover:bg-slate-200 dark:bg-white/10 dark:text-slate-200'
                        }`}
                        style={
                          selectedQuality === q
                            ? { backgroundColor: 'var(--ava-accent)' }
                            : undefined
                        }
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="divide-y divide-black/[0.06] dark:divide-white/[0.07]">
                  {movieSources.map((src, idx) => (
                    <div
                      key={`${src.url}-${idx}`}
                      className="flex flex-wrap items-center justify-between gap-3 py-3"
                    >
                      <div className="text-sm">
                        <span className="font-bold text-slate-900 dark:text-white">
                          {src.rawQualityLabel || src.quality}
                        </span>
                        <span className="mx-2 text-slate-400">·</span>
                        <span className="font-mono-nums text-xs text-slate-500 dark:text-slate-400">
                          {src.format}
                          {src.sizeLabel && src.sizeLabel !== src.rawQualityLabel ? ` · ${src.sizeLabel}` : ''}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onPlayMovie(item, src)}
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 text-xs font-bold transition-opacity hover:opacity-90"
                          style={{
                            backgroundColor: 'var(--ava-accent)',
                            color: 'var(--ava-accent-contrast)',
                          }}
                        >
                          <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                          <span>پخش</span>
                        </button>
                        <a
                          href={src.url}
                          download
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-white dark:text-slate-950"
                        >
                          <Download className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>دانلود</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => handleCopyLink(src.url)}
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-black/10 px-3 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-white/15 dark:text-slate-200 dark:hover:bg-white/10"
                        >
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>کپی لینک</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleOpenExternal(buildExternalPlayerLink(src.url, 'vlc'), 'VLC')
                          }
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-black/10 px-3 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-white/15 dark:text-slate-200 dark:hover:bg-white/10"
                        >
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>VLC</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleOpenExternal(buildExternalPlayerLink(src.url, 'adm'), 'ADM')
                          }
                          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-black/10 px-3 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-white/15 dark:text-slate-200 dark:hover:bg-white/10"
                        >
                          <span>ADM</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Synopsis & Credits */}
            <div className="grid gap-6 border-t border-black/[0.07] pt-6 dark:border-white/[0.08] md:grid-cols-3">
              <div className="space-y-2 md:col-span-2">
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">خلاصه داستان</h3>
                <p className="text-sm leading-7 text-slate-600 dark:text-slate-300">
                  {item.synopsis}
                </p>
              </div>
              <div className="space-y-3 text-sm">
                <div>
                  <span className="block text-xs text-slate-500 dark:text-slate-400">کارگردان</span>
                  <span className="font-medium text-slate-900 dark:text-white">
                    {item.director}
                  </span>
                </div>
                {item.cast.length > 0 && (
                  <div>
                    <span className="block text-xs text-slate-500 dark:text-slate-400">بازیگران</span>
                    <span className="leading-6 text-slate-800 dark:text-slate-200">
                      {item.cast.join('، ')}
                    </span>
                  </div>
                )}
                <div>
                  <span className="block text-xs text-slate-500 dark:text-slate-400">زبان</span>
                  <span className="text-slate-800 dark:text-slate-200">{item.language}</span>
                </div>
              </div>
            </div>

            {/* Seasons & Episodes Manager (for Series) */}
            {isSeries && (
              <div className="space-y-4 border-t border-black/[0.07] pt-6 dark:border-white/[0.08]">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3 className="text-base font-bold text-slate-950 dark:text-white">
                    فصل‌ها و قسمت‌ها
                  </h3>
                  {loadedSeasons.length > 0 && (
                    <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar">
                      {loadedSeasons.map((season) => {
                        const active = season.number === selectedSeasonNum;
                        return (
                          <button
                            key={season.number}
                            type="button"
                            onClick={() => setSelectedSeasonNum(season.number)}
                            className={`min-h-[38px] shrink-0 whitespace-nowrap rounded-lg px-3.5 text-xs font-semibold transition-colors ${
                              active
                                ? 'text-[var(--ava-accent-contrast)]'
                                : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-white/[0.06] dark:text-slate-300 dark:hover:bg-white/[0.12]'
                            }`}
                            style={active ? { backgroundColor: 'var(--ava-accent)' } : undefined}
                          >
                            {season.title || `فصل ${season.number}`}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {isLoadingSeasons ? (
                  <div className="flex items-center justify-center gap-2.5 py-10 text-sm text-slate-500 dark:text-slate-400">
                    <Loader2 className="h-5 w-5 animate-spin text-[var(--ava-accent)]" aria-hidden="true" />
                    <span>در حال دریافت فصل‌ها و قسمت‌ها...</span>
                  </div>
                ) : seasonsError ? (
                  <div className="rounded-xl border border-dashed border-black/15 py-8 text-center dark:border-white/15">
                    <p className="text-sm text-slate-700 dark:text-slate-300">{seasonsError}</p>
                    <button
                      type="button"
                      onClick={() => setRetrySeasonToken((t) => t + 1)}
                      className="mt-3 min-h-[38px] rounded-lg px-4 text-xs font-bold"
                      style={{
                        backgroundColor: 'var(--ava-accent)',
                        color: 'var(--ava-accent-contrast)',
                      }}
                    >
                      تلاش مجدد
                    </button>
                  </div>
                ) : activeSeason && activeSeason.episodes.length > 0 ? (
                  <div className="divide-y divide-black/[0.07] dark:divide-white/[0.08]">
                    {activeSeason.episodes.map((ep) => {
                      const epSource = selectPreferredSource(ep.sources, defaultQuality) ?? ep.sources[0];
                      return (
                        <div
                          key={ep.id}
                          className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="flex items-start gap-3.5">
                            <span className="font-mono-nums flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-sm font-bold text-slate-700 dark:bg-white/[0.07] dark:text-slate-200">
                              {String(ep.number).padStart(2, '0')}
                            </span>
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-baseline gap-2">
                                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                                  {ep.title}
                                </h4>
                                <span className="font-mono-nums text-xs text-slate-500 dark:text-slate-400">
                                  {ep.durationMinutes} دقیقه
                                </span>
                                {ep.sources.length > 0 && (
                                  <span className="font-mono-nums text-xs text-slate-400">
                                    · {ep.sources.map((s) => s.quality).filter((v, i, a) => a.indexOf(v) === i).join(' / ')}
                                  </span>
                                )}
                              </div>
                              <p className="max-w-xl text-xs leading-6 text-slate-600 dark:text-slate-400">
                                {ep.synopsis}
                              </p>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-2 sm:mr-4">
                            <button
                              type="button"
                              onClick={() => onPlayEpisode(effectiveItem, activeSeason.number, ep)}
                              className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-lg px-4 text-xs font-bold transition-opacity hover:opacity-90"
                              style={{
                                backgroundColor: 'var(--ava-accent)',
                                color: 'var(--ava-accent-contrast)',
                              }}
                            >
                              <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                              <span>پخش</span>
                            </button>
                            {epSource && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleCopyLink(epSource.url)}
                                  aria-label={`کپی لینک قسمت ${ep.number}`}
                                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-black/10 text-slate-600 hover:bg-slate-100 dark:border-white/15 dark:text-slate-300 dark:hover:bg-white/10"
                                >
                                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                                <a
                                  href={epSource.url}
                                  download
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  aria-label={`دانلود قسمت ${ep.number}`}
                                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-black/10 text-slate-600 hover:bg-slate-100 dark:border-white/15 dark:text-slate-300 dark:hover:bg-white/10"
                                >
                                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                                </a>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">
                    {liveApiEnabled
                      ? 'هنوز قسمتی برای این فصل ثبت نشده است.'
                      : 'فصل‌ها و قسمت‌های این سریال هنوز در نسخه استاتیک بارگذاری نشده‌اند. برای دریافت لحظه‌ای کل آرشیو، بک‌اند API را متصل کنید.'}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
