import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent, DragEvent } from 'react';
import 'movi-player/element/slim';
import type { MoviElement } from 'movi-player/element';
import {
  Copy,
  Download,
  ExternalLink,
  FolderOpen,
  Globe,
  Loader2,
  SkipBack,
  X,
} from 'lucide-react';
import { apiUrl, isStaticOnlyHost } from '../config/api';
import type {
  AccentColor,
  ActivePlaybackTarget,
  AppSettings,
  MediaSource,
  SubtitleCue,
  SubtitleTrack,
  VideoQuality,
  WatchProgress,
} from '../types/media';
import {
  buildExternalPlayerLink,
  isHlsUrl,
  isMixedContentUrl,
  selectPreferredSource,
} from '../utils/mediaLogic';

interface VideoPlayerModalProps {
  target: ActivePlaybackTarget | null;
  settings: AppSettings;
  initialProgress?: WatchProgress;
  onClose: () => void;
  onSaveProgress: (progress: WatchProgress) => void;
  onNextEpisode?: () => void;
  hasNextEpisode?: boolean;
  liveApiEnabled?: boolean;
  onNotify: (message: string, tone?: 'success' | 'info') => void;
}

const ACCENT_HEX: Record<AccentColor, string> = {
  amber: '#F0B43E',
  ocean: '#38BDF8',
  emerald: '#34D399',
  crimson: '#F43F5E',
};

const PROXYABLE_HOST_SUFFIXES = [
  'dlserver8080.info',
  'dlserver9090.info',
  'cdnzo.com',
  'server-hi-speed-iran.info',
  'hostinnegar.com',
  'windowsdiba.info',
];

function isProxyableCCloudUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    return PROXYABLE_HOST_SUFFIXES.some((s) => host === s || host.endsWith(`.${s}`));
  } catch {
    return false;
  }
}

function formatVttTimestamp(seconds: number): string {
  const safe = Math.max(0, seconds);
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = Math.floor(safe % 60);
  const ms = Math.floor((safe % 1) * 1000);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
}

function cuesToVtt(cues: SubtitleCue[]): string {
  const lines = ['WEBVTT', ''];
  for (const cue of cues) {
    lines.push(`${formatVttTimestamp(cue.start)} --> ${formatVttTimestamp(cue.end)}`);
    lines.push(cue.text);
    lines.push('');
  }
  return lines.join('\n');
}

interface PlayerErrorState {
  title: string;
  message: string;
  kind: 'mixed-content' | 'geo-blocked' | 'engine';
  canRetry: boolean;
  canTrySoftware: boolean;
}

interface NativeMoviHostProps {
  playerRef: React.MutableRefObject<MoviElement | null>;
  wasmurl: string;
  src?: string;
  localFile?: File | null;
  themeColor: string;
  title: string;
  playbackRate: number;
  startAt?: number;
  subtitleSizePct: number;
  subtitleColor: string;
  subtitleBg: number;
  subtitleEdge: 'none' | 'shadow' | 'outline';
  tracks: Array<{ id: string; label: string; lang: 'fa' | 'en'; url: string }>;
  onTimeUpdate: (time: number) => void;
  onPause: () => void;
  onEnded: () => void;
  onErrorDisplay: (info: {
    title: string | null;
    message: string | null;
    canRetry: boolean;
    canTrySoftware: boolean;
  }) => void;
}

function NativeMoviHost({
  playerRef,
  wasmurl,
  src,
  localFile,
  themeColor,
  title,
  playbackRate,
  startAt,
  subtitleSizePct,
  subtitleColor,
  subtitleBg,
  subtitleEdge,
  tracks,
  onTimeUpdate,
  onPause,
  onEnded,
  onErrorDisplay,
}: NativeMoviHostProps) {
  const mountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const el = document.createElement('movi-player') as MoviElement;
    el.className = 'block h-full w-full';
    el.style.width = '100%';
    el.style.height = '100%';
    el.style.backgroundColor = '#000';

    // Set wasmurl BEFORE appending so connectedCallback reads it immediately
    el.setAttribute('wasmurl', wasmurl);
    el.setAttribute('controls', '');
    el.setAttribute('autoplay', '');
    el.setAttribute('playsinline', '');
    el.setAttribute('theme', 'dark');
    el.setAttribute('themecolor', themeColor);
    el.setAttribute('title', title);
    el.setAttribute('playbackrate', String(playbackRate));
    el.setAttribute('subtitlepicker', '');
    el.setAttribute('subtitlesize', String(subtitleSizePct));
    el.setAttribute('subtitlecolor', subtitleColor);
    el.setAttribute('subtitlebg', String(subtitleBg));
    el.setAttribute('subtitleedge', subtitleEdge);
    el.setAttribute('fastseek', '');
    el.setAttribute('doubletap', '');
    el.setAttribute('hdr', '');
    el.setAttribute('fallback', 'native');
    if (startAt !== undefined && startAt > 0) {
      el.setAttribute('startat', String(startAt));
    }

    // Attach external VTT/SRT tracks before connecting
    tracks.forEach((track, idx) => {
      const tr = document.createElement('track');
      tr.setAttribute('src', track.url);
      tr.setAttribute('kind', 'subtitles');
      tr.setAttribute('srclang', track.lang);
      tr.setAttribute('label', track.label);
      tr.setAttribute('data-format', 'vtt');
      if (idx === 0) tr.setAttribute('data-default', '');
      el.appendChild(tr);
    });

    if (!localFile && src) {
      el.setAttribute('src', src);
    }

    const handleTime = (e: Event) => onTimeUpdate(Number((e as CustomEvent).detail ?? 0));
    const handlePauseEv = () => onPause();
    const handleEndedEv = () => onEnded();
    const handleErrDisplay = (e: Event) => {
      const detail = (e as CustomEvent).detail as {
        title?: string | null;
        message?: string | null;
        canRetry?: boolean;
        canTrySoftware?: boolean;
      };
      onErrorDisplay({
        title: detail?.title ?? null,
        message: detail?.message ?? null,
        canRetry: Boolean(detail?.canRetry),
        canTrySoftware: Boolean(detail?.canTrySoftware),
      });
    };

    el.addEventListener('timeupdate', handleTime);
    el.addEventListener('pause', handlePauseEv);
    el.addEventListener('ended', handleEndedEv);
    el.addEventListener('errordisplay', handleErrDisplay);

    playerRef.current = el;
    container.replaceChildren(el);

    if (localFile) {
      el.src = localFile;
      Promise.resolve(el.play?.()).catch(() => {});
    }

    return () => {
      el.removeEventListener('timeupdate', handleTime);
      el.removeEventListener('pause', handlePauseEv);
      el.removeEventListener('ended', handleEndedEv);
      el.removeEventListener('errordisplay', handleErrDisplay);
      try {
        el.pause?.();
      } catch {
        // Ignore teardown errors
      }
      if (playerRef.current === el) {
        playerRef.current = null;
      }
      container.replaceChildren();
    };
  }, [
    playerRef,
    wasmurl,
    src,
    localFile,
    themeColor,
    title,
    playbackRate,
    startAt,
    subtitleSizePct,
    subtitleColor,
    subtitleBg,
    subtitleEdge,
    tracks,
    onTimeUpdate,
    onPause,
    onEnded,
    onErrorDisplay,
  ]);

  return <div ref={mountRef} dir="ltr" className="h-full w-full bg-black" />;
}

export function VideoPlayerModal({
  target,
  settings,
  initialProgress,
  onClose,
  onSaveProgress,
  onNextEpisode,
  hasNextEpisode = false,
  liveApiEnabled = true,
  onNotify,
}: VideoPlayerModalProps) {
  const playerRef = useRef<MoviElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const lastSavedSecRef = useRef<number>(-1);

  const sources: MediaSource[] = useMemo(() => {
    if (!target) return [];
    if (target.customStreamUrl) {
      return [
        {
          quality: '1080p',
          url: target.customStreamUrl,
          sizeLabel: 'پخش مستقیم',
          format: isHlsUrl(target.customStreamUrl)
            ? 'HLS'
            : target.customStreamUrl.toLowerCase().includes('.mkv')
              ? 'MKV'
              : 'MP4',
        },
      ];
    }
    return target.episode?.sources ?? target.media.sources ?? [];
  }, [target]);

  const baseSubtitles: SubtitleTrack[] = useMemo(() => {
    if (!target || target.customStreamUrl) return [];
    return target.episode?.subtitles ?? target.media.subtitles ?? [];
  }, [target]);

  const [selectedQuality, setSelectedQuality] = useState<VideoQuality>(settings.defaultQuality);
  const [localFile, setLocalFile] = useState<File | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [openMenu, setOpenMenu] = useState<'none' | 'download'>('none');
  const [forceDirectMovi, setForceDirectMovi] = useState(false);
  const [isProbing, setIsProbing] = useState(false);
  const [resolvedUrl, setResolvedUrl] = useState<string | null>(null);
  const [errorState, setErrorState] = useState<PlayerErrorState | null>(null);
  const [retryToken, setRetryToken] = useState(0);
  const [subBlobTracks, setSubBlobTracks] = useState<
    Array<{ id: string; label: string; lang: 'fa' | 'en'; url: string }>
  >([]);

  const activeSource = useMemo(
    () => selectPreferredSource(sources, selectedQuality),
    [sources, selectedQuality]
  );

  const canUseServerProxy = liveApiEnabled && !isStaticOnlyHost();

  const initialStartAt = useMemo(() => {
    if (
      !target ||
      !initialProgress ||
      initialProgress.mediaId !== target.media.id ||
      initialProgress.episodeId !== target.episode?.id
    ) {
      return undefined;
    }
    if (initialProgress.currentTime > 3 && initialProgress.currentTime < initialProgress.duration - 10) {
      return Math.floor(initialProgress.currentTime);
    }
    return undefined;
  }, [target, initialProgress]);

  // Reset state whenever the target media changes
  useEffect(() => {
    if (!target) return;
    setSelectedQuality(settings.defaultQuality);
    setLocalFile(null);
    setForceDirectMovi(false);
    setOpenMenu('none');
    setErrorState(null);
    setResolvedUrl(null);
    lastSavedSecRef.current = -1;
  }, [target, settings.defaultQuality]);

  // Build temporary VTT blob URLs for any attached subtitle tracks (for MoviTrack)
  useEffect(() => {
    if (baseSubtitles.length === 0) {
      setSubBlobTracks([]);
      return;
    }
    const created: Array<{ id: string; label: string; lang: 'fa' | 'en'; url: string }> = [];
    for (const track of baseSubtitles) {
      if (track.url) {
        created.push({ id: track.id, label: track.label, lang: track.lang, url: track.url });
      } else if (track.cues && track.cues.length > 0) {
        const blob = new Blob([cuesToVtt(track.cues)], { type: 'text/vtt;charset=utf-8' });
        created.push({
          id: track.id,
          label: track.label,
          lang: track.lang,
          url: URL.createObjectURL(blob),
        });
      }
    }
    setSubBlobTracks(created);
    return () => {
      for (const item of created) {
        if (item.url.startsWith('blob:')) URL.revokeObjectURL(item.url);
      }
    };
  }, [baseSubtitles]);

  // Resolve active remote stream URL cleanly (local file bypasses remote probing entirely)
  useEffect(() => {
    if (!target) return;
    if (localFile) {
      setIsProbing(false);
      setErrorState(null);
      setResolvedUrl(null);
      return;
    }
    if (!activeSource) return;

    let cancelled = false;
    const controller = new AbortController();
    const rawUrl = activeSource.url;
    const proxyable = isProxyableCCloudUrl(rawUrl) && !isHlsUrl(rawUrl);

    setErrorState(null);

    if (!forceDirectMovi && proxyable) {
      if (canUseServerProxy) {
        setIsProbing(true);
        setResolvedUrl(null);
        fetch(apiUrl(`/api/ccloud/stream-probe?url=${encodeURIComponent(rawUrl)}`), {
          signal: controller.signal,
        })
          .then(async (res) => {
            if (cancelled) return;
            const data = (await res.json()) as { reachable?: boolean };
            setIsProbing(false);
            if (!data.reachable) {
              setErrorState({
                kind: 'geo-blocked',
                title: 'سرور ویدیو از این سرور ابری در دسترس نیست',
                message:
                  'این فایل روی سرور داخلی ایران (HTTP/MKV) قرار دارد. می‌توانید با IDM دانلود کنید و سپس همان فایل MKV را با دکمه زیر مستقیم در پلیر متن‌باز Movi (با زیرنویس فارسی و صدای AC3) پخش کنید، یا در VLC/PotPlayer باز نمایید.',
                canRetry: true,
                canTrySoftware: false,
              });
              return;
            }
            setResolvedUrl(apiUrl(`/api/ccloud/stream?url=${encodeURIComponent(rawUrl)}&mode=auto`));
          })
          .catch((err: unknown) => {
            if (cancelled || (err as Error)?.name === 'AbortError') return;
            setIsProbing(false);
            setErrorState({
              kind: 'geo-blocked',
              title: 'ارتباط با سرور پراکسی برقرار نشد',
              message:
                'می‌توانید فایل را با دکمه‌های زیر دانلود یا در VLC/PotPlayer پخش کنید، یا فایل دانلودشده را مستقیماً در پلیر Movi باز نمایید.',
              canRetry: true,
              canTrySoftware: false,
            });
          });
        return () => {
          cancelled = true;
          controller.abort();
        };
      }

      if (isMixedContentUrl(rawUrl)) {
        setIsProbing(false);
        setResolvedUrl(null);
        setErrorState({
          kind: 'mixed-content',
          title: 'مرورگر روی GitHub Pages لینک‌های HTTP را مسدود می‌کند',
          message:
            'سایت روی HTTPS اجرا می‌شود و فایل‌های ویدیویی روی HTTP هستند، بنابراین همه مرورگرها درخواست مستقیم را به‌طور خودکار مسدود می‌کنند. با یک کلیک فایل را در VLC / PotPlayer / MX Player باز کنید یا با IDM دانلود کرده و مستقیماً داخل پلیر متن‌باز Movi (با پشتیبانی کامل MKV، صدای AC3 و زیرنویس چسبیده فارسی) تماشا کنید.',
          canRetry: false,
          canTrySoftware: false,
        });
        return () => {
          cancelled = true;
          controller.abort();
        };
      }
    }

    setIsProbing(false);
    setResolvedUrl(rawUrl);

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [target, activeSource, localFile, canUseServerProxy, forceDirectMovi, retryToken]);

  const commitProgress = useCallback(
    (timeVal: number, durVal: number) => {
      if (!target || target.customStreamUrl || localFile || !Number.isFinite(durVal) || durVal <= 0) {
        return;
      }
      onSaveProgress({
        mediaId: target.media.id,
        episodeId: target.episode?.id,
        seasonNumber: target.seasonNumber,
        episodeNumber: target.episode?.number,
        episodeTitle: target.episode?.title,
        currentTime: timeVal,
        duration: durVal,
        updatedAt: Date.now(),
      });
    },
    [target, localFile, onSaveProgress]
  );

  const handleTimeUpdate = useCallback(
    (time: number) => {
      const sec = Math.floor(time);
      if (sec > 0 && sec % 5 === 0 && sec !== lastSavedSecRef.current) {
        lastSavedSecRef.current = sec;
        const dur = playerRef.current?.duration ?? 0;
        commitProgress(time, dur);
      }
    },
    [commitProgress]
  );

  const handlePause = useCallback(() => {
    const el = playerRef.current;
    if (el) {
      commitProgress(el.currentTime, el.duration);
    }
  }, [commitProgress]);

  const handleEnded = useCallback(() => {
    if (!localFile && settings.autoplayNext && hasNextEpisode && onNextEpisode) {
      onNextEpisode();
    }
  }, [localFile, settings.autoplayNext, hasNextEpisode, onNextEpisode]);

  const handleErrorDisplay = useCallback(
    (info: {
      title: string | null;
      message: string | null;
      canRetry: boolean;
      canTrySoftware: boolean;
    }) => {
      if (localFile) {
        setErrorState({
          kind: 'engine',
          title: info.title || 'خطا در پخش فایل محلی',
          message:
            info.message ||
            'می‌توانید حالت دیکد نرم‌افزاری (FFmpeg WASM) را فعال کنید یا فایل دیگری انتخاب نمایید.',
          canRetry: info.canRetry,
          canTrySoftware: info.canTrySoftware,
        });
        return;
      }
      setErrorState({
        kind: 'engine',
        title: 'پخش آنلاین این لینک توسط مرورگر یا سرور CDN مسدود شد',
        message:
          info.message ||
          'پلیر متن‌باز Movi نتوانست مستقیم به این فایل دسترسی پیدا کند (احتمالاً محدودیت CORS یا HTTP روی صفحه HTTPS). می‌توانید فایل را با IDM دانلود کرده و اینجا باز کنید یا با VLC / PotPlayer ببینید.',
        canRetry: info.canRetry,
        canTrySoftware: info.canTrySoftware,
      });
    },
    [localFile]
  );

  const handleClose = useCallback(() => {
    const el = playerRef.current;
    if (el) {
      commitProgress(el.currentTime, el.duration);
    }
    onClose();
  }, [commitProgress, onClose]);

  useEffect(() => {
    if (!target) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (openMenu !== 'none') setOpenMenu('none');
        else handleClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [target, openMenu, handleClose]);

  const handleLocalFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorState(null);
    setLocalFile(file);
    onNotify(`فایل «${file.name}» در پلیر Movi بارگذاری شد.`);
    e.target.value = '';
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingFile(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    setErrorState(null);
    setLocalFile(file);
    onNotify(`فایل «${file.name}» در پلیر Movi بارگذاری شد.`);
  };

  const handleCopyStream = async () => {
    if (!activeSource) return;
    try {
      await navigator.clipboard.writeText(activeSource.url);
      onNotify('لینک مستقیم ویدیو کپی شد.');
    } catch {
      onNotify('کپی خودکار انجام نشد.', 'info');
    }
    setOpenMenu('none');
  };

  if (!target) return null;

  const displayTitle = localFile
    ? localFile.name
    : target.customStreamTitle
      ? target.customStreamTitle
      : target.episode
        ? `${target.media.title} — فصل ${target.seasonNumber}، قسمت ${target.episode.number}: ${target.episode.title}`
        : target.media.title;

  const playerKey = localFile
    ? `local-${localFile.name}-${localFile.size}-${localFile.lastModified}`
    : `${target.media.id}-${target.episode?.id ?? 'main'}-${resolvedUrl ?? 'none'}-${retryToken}`;

  const showMovi = Boolean(localFile || (resolvedUrl && !isProbing && !errorState));
  const accentHex = ACCENT_HEX[settings.accent] ?? '#F0B43E';
  const subtitleSizePct = Math.round((Math.max(14, Math.min(34, settings.subtitle.fontSize)) / 20) * 100);
  const subtitleEdge =
    settings.subtitle.borderStyle === 'outline'
      ? 'outline'
      : settings.subtitle.borderStyle === 'shadow'
        ? 'shadow'
        : 'none';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`پخش‌کننده ویدیو: ${displayTitle}`}
      className="fixed inset-0 z-[80] flex flex-col bg-[#050506]"
      onDragOver={(e) => {
        e.preventDefault();
        if (!isDraggingFile) setIsDraggingFile(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setIsDraggingFile(false);
      }}
      onDrop={handleDrop}
      onClick={() => {
        if (openMenu !== 'none') setOpenMenu('none');
      }}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept=".mkv,.mp4,.webm,.mov,.avi,.m4v,video/*"
        className="sr-only"
        onChange={handleLocalFileChange}
      />

      {/* Sleek top control bar above MoviPlayer so controls never collide */}
      <header
        onClick={(e) => e.stopPropagation()}
        className="flex min-h-[58px] shrink-0 flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] bg-[#08090C] px-4 py-2 sm:px-5"
      >
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h2 className="truncate text-sm font-bold text-white sm:text-base">{displayTitle}</h2>
            <span className="hidden shrink-0 rounded border border-white/[0.1] bg-white/[0.04] px-1.5 py-0.5 font-mono-nums text-[10px] font-semibold text-amber-400 sm:inline-block">
              Movi WASM
            </span>
          </div>
          <p className="mt-0.5 truncate text-[11px] text-zinc-400">
            {localFile
              ? 'پخش محلی با پشتیبانی MKV، صدای AC3 و زیرنویس چسبیده'
              : `کیفیت ${activeSource?.rawQualityLabel || activeSource?.quality || '1080p'} · موتور متن‌باز WebCodecs + FFmpeg WASM`}
          </p>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Quality selector when multiple qualities exist */}
          {!localFile && sources.length > 1 && (
            <div className="hidden items-center gap-1 rounded-lg border border-white/[0.08] bg-white/[0.03] p-0.5 md:flex">
              {sources.map((src, idx) => {
                const isSelected = activeSource?.url === src.url;
                return (
                  <button
                    key={`${src.url}-${idx}`}
                    type="button"
                    onClick={() => {
                      setForceDirectMovi(false);
                      setSelectedQuality(src.quality);
                      setErrorState(null);
                      onNotify(`کیفیت پخش به ${src.rawQualityLabel || src.quality} تغییر یافت.`);
                    }}
                    className={`font-mono-nums rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                      isSelected
                        ? 'bg-white text-black'
                        : 'text-zinc-300 hover:bg-white/[0.08] hover:text-white'
                    }`}
                  >
                    {src.rawQualityLabel || src.quality}
                  </button>
                );
              })}
            </div>
          )}

          {/* Local MKV/MP4 file opener for offline zero-error playback */}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg border border-white/[0.1] bg-white/[0.05] px-3 text-xs font-semibold text-zinc-100 transition-colors hover:bg-white/[0.11]"
            title="انتخاب فایل ویدیو دانلودشده (MKV / MP4) از سیستم"
          >
            <FolderOpen className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
            <span className="hidden sm:inline">باز کردن فایل MKV</span>
          </button>

          {/* External player / download dropdown */}
          {activeSource && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setOpenMenu((m) => (m === 'download' ? 'none' : 'download'))}
                className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg border border-white/[0.1] bg-white/[0.05] px-3 text-xs font-semibold text-zinc-100 transition-colors hover:bg-white/[0.11]"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">دانلود و پلیرها</span>
              </button>
              {openMenu === 'download' && (
                <div
                  dir="rtl"
                  className="absolute left-0 top-11 z-50 w-56 rounded-xl border border-white/[0.1] bg-[#0F1117]/98 p-2 text-right shadow-2xl backdrop-blur-md"
                >
                  <a
                    href={activeSource.url}
                    download
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-white hover:bg-white/10"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>دانلود مستقیم / IDM ({activeSource.quality})</span>
                  </a>
                  <a
                    href={buildExternalPlayerLink(activeSource.url, 'vlc')}
                    className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-white hover:bg-white/10"
                  >
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>پخش در VLC</span>
                  </a>
                  <a
                    href={buildExternalPlayerLink(activeSource.url, 'potplayer')}
                    className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-white hover:bg-white/10"
                  >
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>پخش در PotPlayer (ویندوز)</span>
                  </a>
                  <a
                    href={buildExternalPlayerLink(activeSource.url, 'mxplayer')}
                    className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-white hover:bg-white/10"
                  >
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>پخش در MX Player (اندروید)</span>
                  </a>
                  <a
                    href={buildExternalPlayerLink(activeSource.url, 'adm')}
                    className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-white hover:bg-white/10"
                  >
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>دانلود با ADM (اندروید)</span>
                  </a>
                  <div className="my-1 h-px bg-white/[0.08]" />
                  <button
                    type="button"
                    onClick={handleCopyStream}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-zinc-200 hover:bg-white/10"
                  >
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>کپی لینک مستقیم</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {hasNextEpisode && onNextEpisode && !localFile && (
            <button
              type="button"
              onClick={onNextEpisode}
              className="hidden min-h-[36px] shrink-0 items-center gap-1 rounded-lg bg-white/10 px-3 text-xs font-semibold text-white transition-colors hover:bg-white/20 sm:inline-flex"
            >
              <span>قسمت بعدی</span>
              <SkipBack className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}

          <button
            type="button"
            onClick={handleClose}
            aria-label="بستن پخش‌کننده"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/[0.1] bg-white/[0.06] text-white transition-colors hover:bg-white/[0.16]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Main Player Canvas */}
      <div className="relative flex-1 overflow-hidden bg-black">
        {showMovi && (
          <NativeMoviHost
            key={playerKey}
            playerRef={playerRef}
            wasmurl="./movi.wasm"
            src={localFile ? undefined : resolvedUrl ?? undefined}
            localFile={localFile}
            themeColor={accentHex}
            title={displayTitle}
            playbackRate={settings.defaultPlaybackRate}
            startAt={localFile ? undefined : initialStartAt}
            subtitleSizePct={subtitleSizePct}
            subtitleColor={settings.subtitle.textColor}
            subtitleBg={settings.subtitle.backgroundOpacity / 100}
            subtitleEdge={subtitleEdge}
            tracks={localFile ? [] : subBlobTracks}
            onTimeUpdate={handleTimeUpdate}
            onPause={handlePause}
            onEnded={handleEnded}
            onErrorDisplay={handleErrorDisplay}
          />
        )}

        {/* Probing indicator (only when server proxy exists) */}
        {isProbing && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-[#050506]">
            <Loader2 className="h-10 w-10 animate-spin text-amber-400" aria-label="در حال آماده‌سازی" />
            <p className="text-xs font-medium text-zinc-300">
              در حال آماده‌سازی پلیر متن‌باز Movi و بررسی دسترسی سرور...
            </p>
          </div>
        )}

        {/* Honest fallback / Mixed-Content / Local MKV drop-in panel */}
        {!isProbing && errorState && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#070709] p-5 text-center sm:p-8">
            <div className="w-full max-w-3xl rounded-2xl border border-white/[0.09] bg-[#0D0E12] p-6 shadow-2xl sm:p-8">
              <h3 className="text-base font-bold leading-7 text-white sm:text-lg">
                {errorState.title}
              </h3>
              <p className="mx-auto mt-2 max-w-2xl text-xs leading-6 text-zinc-400 sm:text-[13px]">
                {errorState.message}
              </p>

              {/* Primary actions: Open in external open-source player OR download & drop into Movi */}
              <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-full bg-white px-5 text-xs font-bold text-black transition-colors hover:bg-zinc-200 sm:text-sm"
                >
                  <FolderOpen className="h-4 w-4" aria-hidden="true" />
                  <span>پخش فایل MKV در Movi</span>
                </button>

                {activeSource && (
                  <>
                    <a
                      href={buildExternalPlayerLink(activeSource.url, 'vlc')}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-4 text-xs font-semibold text-white transition-colors hover:bg-white/[0.12] sm:text-sm"
                    >
                      <ExternalLink className="h-4 w-4" aria-hidden="true" />
                      <span>پخش در VLC</span>
                    </a>
                    <a
                      href={buildExternalPlayerLink(activeSource.url, 'potplayer')}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-4 text-xs font-semibold text-white transition-colors hover:bg-white/[0.12] sm:text-sm"
                    >
                      <ExternalLink className="h-4 w-4" aria-hidden="true" />
                      <span>PotPlayer</span>
                    </a>
                    <a
                      href={activeSource.url}
                      download
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-4 text-xs font-semibold text-white transition-colors hover:bg-white/[0.12] sm:text-sm"
                    >
                      <Download className="h-4 w-4" aria-hidden="true" />
                      <span>دانلود مستقیم</span>
                    </a>
                  </>
                )}
              </div>

              {/* Secondary utilities */}
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2 border-t border-white/[0.07] pt-4">
                {activeSource && (
                  <>
                    <a
                      href={activeSource.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 text-xs font-medium text-zinc-300 hover:bg-white/[0.08] hover:text-white"
                    >
                      <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>باز کردن مستقیم</span>
                    </a>
                    <a
                      href={buildExternalPlayerLink(activeSource.url, 'mxplayer')}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 text-xs font-medium text-zinc-300 hover:bg-white/[0.08] hover:text-white"
                    >
                      <span>MX Player</span>
                    </a>
                    <button
                      type="button"
                      onClick={handleCopyStream}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 text-xs font-medium text-zinc-300 hover:bg-white/[0.08] hover:text-white"
                    >
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>کپی لینک</span>
                    </button>
                  </>
                )}

                {!localFile && activeSource && !forceDirectMovi && (
                  <button
                    type="button"
                    onClick={() => {
                      setErrorState(null);
                      setForceDirectMovi(true);
                      setRetryToken((t) => t + 1);
                    }}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 text-xs font-medium text-amber-400 hover:bg-amber-500/10"
                  >
                    <span>تلاش پخش آنلاین با Movi</span>
                  </button>
                )}

                {errorState.canTrySoftware && (
                  <button
                    type="button"
                    onClick={() => {
                      setErrorState(null);
                      playerRef.current?.enableSoftwareDecoding?.();
                    }}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 text-xs font-medium text-amber-400 hover:bg-amber-500/10"
                  >
                    <span>تلاش با دیکد نرم‌افزاری</span>
                  </button>
                )}

                {(errorState.canRetry || forceDirectMovi) && (
                  <button
                    type="button"
                    onClick={() => {
                      setErrorState(null);
                      setRetryToken((t) => t + 1);
                    }}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 text-xs font-medium text-zinc-300 hover:bg-white/[0.08] hover:text-white"
                  >
                    <span>تلاش مجدد</span>
                  </button>
                )}
              </div>

              <p className="mt-4 text-[11px] text-zinc-500">
                می‌توانید فایل MKV دانلودشده را مستقیم با Drag &amp; Drop داخل همین پنجره رها کنید تا با زیرنویس چسبیده و تمام ترک‌های صوتی پخش شود.
              </p>
            </div>
          </div>
        )}

        {/* Drag & drop overlay */}
        {isDraggingFile && (
          <div className="pointer-events-none absolute inset-0 z-50 flex items-center justify-center border-2 border-dashed border-amber-400 bg-black/80 backdrop-blur-sm">
            <div className="rounded-2xl border border-amber-400/40 bg-[#0F1117] px-8 py-6 text-center">
              <FolderOpen className="mx-auto h-10 w-10 text-amber-400" aria-hidden="true" />
              <p className="mt-3 text-sm font-bold text-white">
                فایل MKV / MP4 را اینجا رها کنید
              </p>
              <p className="mt-1 text-xs text-zinc-400">
                پخش فوری با پلیر متن‌باز Movi همراه با زیرنویس و صدا
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
