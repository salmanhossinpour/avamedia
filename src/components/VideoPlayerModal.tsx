import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import Hls from 'hls.js';
import { apiUrl, isStaticOnlyHost } from '../config/api';
import {
  Captions,
  Copy,
  Download,
  ExternalLink,
  Globe,
  Loader2,
  Maximize2,
  Minimize2,
  Pause,
  PictureInPicture2,
  Play,
  RotateCcw,
  RotateCw,
  Settings,
  SkipBack,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  ActivePlaybackTarget,
  AppSettings,
  MediaSource,
  SubtitleTrack,
  VideoQuality,
  WatchProgress,
} from '../types/media';
import {
  buildExternalPlayerLink,
  buildSubtitleCss,
  findActiveCue,
  formatDuration,
  isHlsUrl,
  parseSubtitleText,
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

const SPEED_OPTIONS = [0.75, 1, 1.25, 1.5, 2];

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
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const hlsRef = useRef<Hls | null>(null);
  const hideTimerRef = useRef<number | null>(null);
  const pendingSeekRef = useRef<number | null>(null);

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

  const [customSubTrack, setCustomSubTrack] = useState<SubtitleTrack | null>(null);
  const allSubtitles = useMemo(
    () => (customSubTrack ? [...baseSubtitles, customSubTrack] : baseSubtitles),
    [baseSubtitles, customSubTrack]
  );

  const [selectedQuality, setSelectedQuality] = useState<VideoQuality>(settings.defaultQuality);
  const [selectedSubId, setSelectedSubId] = useState<string>('sub-fa');
  const [playbackRate, setPlaybackRate] = useState<number>(settings.defaultPlaybackRate);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(true);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [bufferedPct, setBufferedPct] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [openMenu, setOpenMenu] = useState<'none' | 'settings' | 'subtitles' | 'download'>('none');
  const [retryToken, setRetryToken] = useState(0);
  const [useDirectMode, setUseDirectMode] = useState(false);
  const [probeStatusText, setProbeStatusText] = useState<string | null>(null);
  const [isGeoBlocked, setIsGeoBlocked] = useState(false);

  const activeSource = useMemo(
    () => selectPreferredSource(sources, selectedQuality),
    [sources, selectedQuality]
  );

  const activeSubTrack = useMemo(
    () => allSubtitles.find((t) => t.id === selectedSubId) ?? null,
    [allSubtitles, selectedSubId]
  );

  const activeCue = useMemo(
    () => (activeSubTrack ? findActiveCue(activeSubTrack.cues, currentTime) : null),
    [activeSubTrack, currentTime]
  );

  const subtitleCss = useMemo(() => buildSubtitleCss(settings.subtitle), [settings.subtitle]);

  // Reset per playback target
  useEffect(() => {
    if (!target) return;
    setSelectedQuality(settings.defaultQuality);
    setPlaybackRate(settings.defaultPlaybackRate);
    setCustomSubTrack(null);
    const defaultSub = (target.episode?.subtitles ?? target.media.subtitles ?? [])[0]?.id ?? 'off';
    setSelectedSubId(defaultSub);
    setErrorText(null);
    setIsGeoBlocked(false);
    setProbeStatusText(null);
    setIsBuffering(true);
    setOpenMenu('none');
    setCurrentTime(0);
    setDuration(0);
    setUseDirectMode(false);

    if (
      initialProgress &&
      initialProgress.mediaId === target.media.id &&
      initialProgress.episodeId === target.episode?.id &&
      initialProgress.currentTime > 3 &&
      initialProgress.currentTime < initialProgress.duration - 10
    ) {
      pendingSeekRef.current = initialProgress.currentTime;
    } else {
      pendingSeekRef.current = null;
    }
  }, [target, settings.defaultQuality, settings.defaultPlaybackRate, initialProgress]);

  // Attach video stream (HLS, proxied CCloud stream w/ FFmpeg MKV->MP4 remux, or direct MP4/WebM)
  useEffect(() => {
    const video = videoRef.current;
    if (!target || !video || !activeSource) return;

    let cancelled = false;
    const probeController = new AbortController();

    setErrorText(null);
    setIsGeoBlocked(false);
    setIsBuffering(true);

    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    const rawUrl = activeSource.url;
    const canUseServerProxy = liveApiEnabled && !isStaticOnlyHost();
    const shouldUseProxy = !useDirectMode && isProxyableCCloudUrl(rawUrl) && !isHlsUrl(rawUrl);

    const attachDirectUrl = (playUrl: string) => {
      if (cancelled) return;
      setProbeStatusText(null);
      if (isHlsUrl(playUrl) && Hls.isSupported()) {
        const hls = new Hls({ enableWorker: true, lowLatencyMode: false });
        hlsRef.current = hls;
        hls.loadSource(playUrl);
        hls.attachMedia(video);
        hls.on(Hls.Events.MANIFEST_PARSED, () => {
          video.playbackRate = playbackRate;
          video.play().catch(() => {});
        });
        hls.on(Hls.Events.ERROR, (_event, data) => {
          if (data.fatal) {
            setIsBuffering(false);
            setErrorText('بارگذاری جریان HLS با خطا مواجه شد. لینک یا اتصال اینترنت خود را بررسی کنید.');
          }
        });
      } else {
        video.src = playUrl;
        video.load();
        video.playbackRate = playbackRate;
        video.play().catch(() => {
          setIsBuffering(false);
        });
      }
    };

    if (shouldUseProxy) {
      if (!canUseServerProxy) {
        setProbeStatusText(null);
        setIsBuffering(false);
        setIsGeoBlocked(true);
        setErrorText(
          'پخش مستقیم لینک‌های HTTP/MKV در نسخه استاتیک (GitHub Pages) محدود است؛ از دکمه‌های زیر برای تماشا یا دانلود مستقیم استفاده کنید.'
        );
        return () => {
          cancelled = true;
          probeController.abort();
        };
      }

      setProbeStatusText('در حال بررسی دسترسی به سرور پخش...');
      fetch(apiUrl(`/api/ccloud/stream-probe?url=${encodeURIComponent(rawUrl)}`), {
        signal: probeController.signal,
      })
        .then(async (res) => {
          if (cancelled) return;
          const data = (await res.json()) as { reachable?: boolean; reason?: string };
          if (!data.reachable) {
            setProbeStatusText(null);
            setIsBuffering(false);
            setIsGeoBlocked(true);
            setErrorText(
              'سرور دانلود این فایل (CDN داخلی ایران) از سرور ابری فعلی قابل دسترس نیست.'
            );
            return;
          }
          const proxyUrl = apiUrl(`/api/ccloud/stream?url=${encodeURIComponent(rawUrl)}&mode=auto`);
          attachDirectUrl(proxyUrl);
        })
        .catch((err: unknown) => {
          if (cancelled || (err as Error)?.name === 'AbortError') return;
          setProbeStatusText(null);
          setIsBuffering(false);
          setIsGeoBlocked(true);
          setErrorText('بررسی ارتباط با سرور پخش با خطا مواجه شد.');
        });
    } else {
      attachDirectUrl(rawUrl);
    }

    return () => {
      cancelled = true;
      probeController.abort();
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
    };
  }, [target, activeSource, retryToken, useDirectMode, liveApiEnabled]);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  // Auto-hide controls while playing
  const showControlsBriefly = useCallback(() => {
    setControlsVisible(true);
    if (hideTimerRef.current) {
      window.clearTimeout(hideTimerRef.current);
    }
    hideTimerRef.current = window.setTimeout(() => {
      if (isPlaying && openMenu === 'none') {
        setControlsVisible(false);
      }
    }, 3200);
  }, [isPlaying, openMenu]);

  useEffect(() => {
    return () => {
      if (hideTimerRef.current) window.clearTimeout(hideTimerRef.current);
    };
  }, []);

  // Save progress periodically
  const commitProgress = useCallback(
    (timeVal: number, durVal: number) => {
      if (!target || target.customStreamUrl || !Number.isFinite(durVal) || durVal <= 0) return;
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
    [target, onSaveProgress]
  );

  const togglePlay = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      video.play().catch(() => {});
    } else {
      video.pause();
    }
    showControlsBriefly();
  }, [showControlsBriefly]);

  const skipBy = useCallback(
    (seconds: number) => {
      const video = videoRef.current;
      if (!video) return;
      const next = Math.max(0, Math.min(video.duration || 0, video.currentTime + seconds));
      video.currentTime = next;
      setCurrentTime(next);
      showControlsBriefly();
    },
    [showControlsBriefly]
  );

  const toggleMute = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = !video.muted;
    setIsMuted(video.muted);
    showControlsBriefly();
  }, [showControlsBriefly]);

  const toggleFullscreen = useCallback(async () => {
    const el = containerRef.current;
    if (!el) return;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
        setIsFullscreen(false);
      } else {
        await el.requestFullscreen();
        setIsFullscreen(true);
      }
    } catch {
      // Ignore fullscreen denial in restricted iframes
    }
  }, []);

  const togglePiP = useCallback(async () => {
    const video = videoRef.current;
    if (!video || !document.pictureInPictureEnabled) return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else {
        await video.requestPictureInPicture();
      }
    } catch {
      onNotify('حالت تصویر در تصویر توسط مرورگر پشتیبانی نمی‌شود.', 'info');
    }
  }, [onNotify]);

  // Keyboard shortcuts
  useEffect(() => {
    if (!target) return;
    const handleKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;

      if (e.key === 'Escape') {
        if (openMenu !== 'none') {
          setOpenMenu('none');
        } else {
          const v = videoRef.current;
          if (v) commitProgress(v.currentTime, v.duration);
          onClose();
        }
      } else if (e.key === ' ' || e.key.toLowerCase() === 'k') {
        e.preventDefault();
        togglePlay();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        skipBy(10);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        skipBy(-10);
      } else if (e.key.toLowerCase() === 'm') {
        toggleMute();
      } else if (e.key.toLowerCase() === 'f') {
        toggleFullscreen();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [target, openMenu, onClose, togglePlay, skipBy, toggleMute, toggleFullscreen, commitProgress]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  if (!target) return null;

  const displayTitle = target.customStreamTitle
    ? target.customStreamTitle
    : target.episode
      ? `${target.media.title} — فصل ${target.seasonNumber}، قسمت ${target.episode.number}: ${target.episode.title}`
      : target.media.title;

  const handleQualityChange = (q: VideoQuality) => {
    if (videoRef.current) {
      pendingSeekRef.current = videoRef.current.currentTime;
    }
    setSelectedQuality(q);
    setOpenMenu('none');
    onNotify(`کیفیت پخش به ${q} تغییر یافت.`);
  };

  const handleSubtitleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const cues = parseSubtitleText(text);
    if (cues.length === 0) {
      onNotify('فایل زیرنویس معتبر نبود یا خطی یافت نشد.', 'info');
      return;
    }
    const track: SubtitleTrack = {
      id: 'sub-custom',
      label: file.name.replace(/\.(srt|vtt)$/i, ''),
      lang: 'fa',
      cues,
    };
    setCustomSubTrack(track);
    setSelectedSubId('sub-custom');
    setOpenMenu('none');
    onNotify(`زیرنویس «${track.label}» بارگذاری شد.`);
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

  const handleClose = () => {
    if (videoRef.current) {
      commitProgress(videoRef.current.currentTime, videoRef.current.duration);
    }
    onClose();
  };

  return (
    <div
      ref={containerRef}
      role="dialog"
      aria-modal="true"
      aria-label={`پخش‌کننده ویدیو: ${displayTitle}`}
      className="fixed inset-0 z-[80] flex flex-col bg-black select-none"
      onMouseMove={showControlsBriefly}
      onClick={() => {
        if (openMenu !== 'none') setOpenMenu('none');
      }}
    >
      {/* Hidden subtitle file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".srt,.vtt"
        className="sr-only"
        onChange={handleSubtitleFileUpload}
      />

      {/* Video Canvas */}
      <div className="relative flex-1 overflow-hidden bg-black">
        <video
          ref={videoRef}
          className="h-full w-full object-contain"
          playsInline
          onClick={togglePlay}
          onDoubleClick={toggleFullscreen}
          onLoadedMetadata={(e) => {
            const v = e.currentTarget;
            setDuration(v.duration || 0);
            if (pendingSeekRef.current && pendingSeekRef.current < (v.duration || 0)) {
              v.currentTime = pendingSeekRef.current;
              setCurrentTime(pendingSeekRef.current);
              pendingSeekRef.current = null;
            }
            setIsBuffering(false);
          }}
          onTimeUpdate={(e) => {
            const v = e.currentTarget;
            setCurrentTime(v.currentTime);
            if (v.buffered.length > 0 && v.duration > 0) {
              const end = v.buffered.end(v.buffered.length - 1);
              setBufferedPct(Math.min(100, (end / v.duration) * 100));
            }
            if (Math.floor(v.currentTime) % 5 === 0) {
              commitProgress(v.currentTime, v.duration);
            }
          }}
          onPlay={() => {
            setIsPlaying(true);
            setIsBuffering(false);
          }}
          onPause={() => {
            setIsPlaying(false);
            if (videoRef.current) {
              commitProgress(videoRef.current.currentTime, videoRef.current.duration);
            }
          }}
          onWaiting={() => setIsBuffering(true)}
          onCanPlay={() => setIsBuffering(false)}
          onEnded={() => {
            setIsPlaying(false);
            if (settings.autoplayNext && hasNextEpisode && onNextEpisode) {
              onNextEpisode();
            }
          }}
          onError={() => {
            setIsBuffering(false);
            setErrorText('امکان پخش این فایل وجود ندارد. می‌توانید لینک را کپی کرده یا دوباره تلاش کنید.');
          }}
        />

        {/* Custom Styled Subtitle Overlay (synced with CCloud Settings) */}
        {activeCue && (
          <div
            className="pointer-events-none absolute inset-x-0 z-20 flex justify-center px-4 text-center transition-all duration-150"
            style={{
              bottom: `${controlsVisible ? 104 + settings.subtitle.verticalOffset : 28 + settings.subtitle.verticalOffset}px`,
            }}
          >
            <div
              dir={activeSubTrack?.lang === 'fa' ? 'rtl' : 'ltr'}
              className="max-w-3xl rounded-lg px-4 py-1.5 font-medium leading-relaxed"
              style={subtitleCss}
            >
              {activeCue.text}
            </div>
          </div>
        )}

        {/* Buffering Spinner */}
        {isBuffering && !errorText && (
          <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-black/35">
            <Loader2 className="h-11 w-11 animate-spin text-amber-400" aria-label="در حال بارگذاری" />
            {probeStatusText && (
              <p className="text-xs font-medium text-white/85">{probeStatusText}</p>
            )}
          </div>
        )}

        {/* Error / Unreachable CDN State (leaves top close bar and bottom controls interactive) */}
        {errorText && (
          <div className="absolute inset-x-0 bottom-24 top-16 z-30 flex flex-col items-center justify-center bg-[#070709]/92 p-6 text-center backdrop-blur-md">
            <div className="max-w-xl rounded-2xl border border-white/[0.09] bg-[#0D0E12] p-6 shadow-2xl sm:p-8">
              <p className="text-base font-bold leading-7 text-white">{errorText}</p>
              <p className="mt-2 text-xs leading-6 text-zinc-400">
                {isGeoBlocked
                  ? 'آدرس‌های ویدیویی آرشیو روی سرورهای داخلی ایران (HTTP) قرار دارند و مرورگر روی نسخه HTTPS نیز پخش مستقیم HTTP را محدود می‌کند. از دستگاه خودتان با یکی از روش‌های زیر بلافاصله تماشا یا دانلود کنید:'
                  : activeSource?.format === 'MKV'
                    ? 'مرورگرها معمولاً فرمت MKV یا کدک صدای AC3 را به‌صورت مستقیم پخش نمی‌کنند؛ از پخش در VLC یا دانلود مستقیم استفاده کنید.'
                    : 'لینک یا اتصال اینترنت را بررسی کرده و دوباره تلاش کنید یا فایل را در پخش‌کننده خارجی باز کنید.'}
              </p>

              <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
                {activeSource && (
                  <>
                    <a
                      href={activeSource.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-white px-5 text-xs font-bold text-black transition-colors hover:bg-zinc-200 sm:text-sm"
                    >
                      <Globe className="h-4 w-4" aria-hidden="true" />
                      <span>باز کردن مستقیم</span>
                    </a>
                    <a
                      href={buildExternalPlayerLink(activeSource.url, 'vlc')}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.06] px-4 text-xs font-semibold text-white transition-colors hover:bg-white/[0.12] sm:text-sm"
                    >
                      <ExternalLink className="h-4 w-4" aria-hidden="true" />
                      <span>پخش در VLC</span>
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

              <div className="mt-4 flex flex-wrap items-center justify-center gap-2 border-t border-white/[0.07] pt-4">
                <button
                  type="button"
                  onClick={handleCopyStream}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 text-xs font-medium text-zinc-300 hover:bg-white/[0.08] hover:text-white"
                >
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>کپی لینک</span>
                </button>
                {activeSource &&
                  isProxyableCCloudUrl(activeSource.url) &&
                  (liveApiEnabled && !isStaticOnlyHost() ? (
                    <button
                      type="button"
                      onClick={() => {
                        setUseDirectMode((prev) => !prev);
                        setRetryToken((t) => t + 1);
                      }}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 text-xs font-medium text-amber-400 hover:bg-amber-500/10"
                    >
                      <span>{useDirectMode ? 'تلاش با پراکسی سرور' : 'تلاش مستقیم در مرورگر'}</span>
                    </button>
                  ) : (
                    !useDirectMode && (
                      <button
                        type="button"
                        onClick={() => {
                          setUseDirectMode(true);
                          setRetryToken((t) => t + 1);
                        }}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 text-xs font-medium text-amber-400 hover:bg-amber-500/10"
                      >
                        <span>تلاش مستقیم در مرورگر</span>
                      </button>
                    )
                  ))}
                {((liveApiEnabled && !isStaticOnlyHost()) || useDirectMode) && (
                  <button
                    type="button"
                    onClick={() => setRetryToken((t) => t + 1)}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 text-xs font-medium text-zinc-300 hover:bg-white/[0.08] hover:text-white"
                  >
                    <span>تلاش مجدد</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleClose}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 text-xs font-medium text-zinc-400 hover:bg-white/[0.08] hover:text-white"
                >
                  <span>بستن</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Top Player Bar */}
        <div
          className={`absolute inset-x-0 top-0 z-40 flex items-center justify-between gap-4 bg-gradient-to-b from-black/85 via-black/45 to-transparent px-4 py-4 transition-opacity duration-200 sm:px-6 ${
            controlsVisible || !isPlaying || errorText
              ? 'opacity-100'
              : 'pointer-events-none opacity-0'
          }`}
        >
          <div className="min-w-0">
            <h2 className="truncate text-sm font-bold text-white sm:text-base">{displayTitle}</h2>
            <p className="mt-0.5 text-xs text-white/65">
              کیفیت {activeSource?.quality ?? '1080p'} · سرعت{' '}
              <span className="font-mono-nums">{playbackRate}x</span>
              {activeSubTrack ? ` · ${activeSubTrack.label}` : ' · بدون زیرنویس'}
            </p>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="بستن پخش‌کننده"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Bottom Player Controls */}
        <div
          onClick={(e) => e.stopPropagation()}
          className={`absolute inset-x-0 bottom-0 z-40 space-y-2.5 bg-gradient-to-t from-black/95 via-black/70 to-transparent px-4 pb-4 pt-12 transition-opacity duration-200 sm:px-6 sm:pb-5 ${
            controlsVisible || !isPlaying || errorText
              ? 'opacity-100'
              : 'pointer-events-none opacity-0'
          }`}
        >
          {/* Progress Bar (always LTR for media timeline familiarity) */}
          <div dir="ltr" className="group/bar flex items-center gap-3">
            <span className="font-mono-nums w-12 text-right text-xs text-white/85">
              {formatDuration(currentTime)}
            </span>
            <div className="relative flex flex-1 items-center py-2">
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/25 transition-all group-hover/bar:h-2">
                <div
                  className="h-full bg-white/35"
                  style={{ width: `${bufferedPct}%` }}
                />
                <div
                  className="relative -mt-full h-full"
                  style={{
                    width: `${duration > 0 ? (currentTime / duration) * 100 : 0}%`,
                    backgroundColor: 'var(--ava-accent)',
                  }}
                />
              </div>
              <input
                type="range"
                min={0}
                max={duration || 0}
                step={0.5}
                value={currentTime}
                aria-label="نوار زمان پخش"
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (videoRef.current) videoRef.current.currentTime = val;
                  setCurrentTime(val);
                }}
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
              />
            </div>
            <span className="font-mono-nums w-12 text-left text-xs text-white/65">
              {formatDuration(duration)}
            </span>
          </div>

          {/* Control Buttons Row */}
          <div dir="ltr" className="flex flex-wrap items-center justify-between gap-2">
            {/* Left group: Play, Skip, Volume */}
            <div className="flex items-center gap-1 sm:gap-2">
              <button
                type="button"
                onClick={togglePlay}
                aria-label={isPlaying ? 'توقف پخش' : 'شروع پخش'}
                className="flex h-10 w-10 items-center justify-center rounded-lg text-white hover:bg-white/15"
              >
                {isPlaying ? (
                  <Pause className="h-5 w-5 fill-current" aria-hidden="true" />
                ) : (
                  <Play className="h-5 w-5 fill-current" aria-hidden="true" />
                )}
              </button>

              <button
                type="button"
                onClick={() => skipBy(-10)}
                aria-label="۱۰ ثانیه عقب"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-white/90 hover:bg-white/15"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => skipBy(10)}
                aria-label="۱۰ ثانیه جلو"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-white/90 hover:bg-white/15"
              >
                <RotateCw className="h-4 w-4" aria-hidden="true" />
              </button>

              <div className="flex items-center gap-1.5 pl-1">
                <button
                  type="button"
                  onClick={toggleMute}
                  aria-label={isMuted ? 'وصل صدا' : 'قطع صدا'}
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-white/90 hover:bg-white/15"
                >
                  {isMuted || volume === 0 ? (
                    <VolumeX className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Volume2 className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={isMuted ? 0 : volume}
                  aria-label="میزان صدا"
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setVolume(val);
                    setIsMuted(val === 0);
                    if (videoRef.current) {
                      videoRef.current.volume = val;
                      videoRef.current.muted = val === 0;
                    }
                  }}
                  className="hidden h-1 w-20 cursor-pointer accent-amber-400 sm:block"
                />
              </div>

              {hasNextEpisode && onNextEpisode && (
                <button
                  type="button"
                  dir="rtl"
                  onClick={onNextEpisode}
                  className="ml-2 flex min-h-[34px] items-center gap-1 rounded-lg bg-white/15 px-3 text-xs font-semibold text-white hover:bg-white/25"
                >
                  <span>قسمت بعدی</span>
                  <SkipBack className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            {/* Right group: Subtitles, Quality/Speed, Download, PiP, Fullscreen */}
            <div className="relative flex items-center gap-1 sm:gap-1.5">
              {/* Subtitles popover trigger */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setOpenMenu(openMenu === 'subtitles' ? 'none' : 'subtitles')}
                  aria-label="تنظیم زیرنویس"
                  className={`flex h-9 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold transition-colors hover:bg-white/15 ${
                    activeSubTrack ? 'text-[#F6C453]' : 'text-white/90'
                  }`}
                >
                  <Captions className="h-4 w-4" aria-hidden="true" />
                  <span className="hidden sm:inline">زیرنویس</span>
                </button>
                {openMenu === 'subtitles' && (
                  <div
                    dir="rtl"
                    className="absolute bottom-12 right-0 w-56 rounded-xl border border-white/15 bg-[#151923]/95 p-2 text-right shadow-2xl backdrop-blur-md"
                  >
                    <p className="px-2.5 py-1.5 text-[11px] font-semibold text-white/55">
                      انتخاب زیرنویس
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedSubId('off');
                        setOpenMenu('none');
                      }}
                      className={`w-full rounded-lg px-2.5 py-2 text-right text-xs font-medium ${
                        selectedSubId === 'off'
                          ? 'bg-white/15 text-white'
                          : 'text-white/80 hover:bg-white/10'
                      }`}
                    >
                      بدون زیرنویس
                    </button>
                    {allSubtitles.map((track) => (
                      <button
                        key={track.id}
                        type="button"
                        onClick={() => {
                          setSelectedSubId(track.id);
                          setOpenMenu('none');
                        }}
                        className={`w-full rounded-lg px-2.5 py-2 text-right text-xs font-medium ${
                          selectedSubId === track.id
                            ? 'bg-white/15 text-[#F6C453]'
                            : 'text-white/80 hover:bg-white/10'
                        }`}
                      >
                        {track.label}
                      </button>
                    ))}
                    <div className="my-1.5 h-px bg-white/10" />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-white/85 hover:bg-white/10"
                    >
                      <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>بارگذاری فایل SRT / VTT</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Quality & Speed popover trigger */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setOpenMenu(openMenu === 'settings' ? 'none' : 'settings')}
                  aria-label="کیفیت و سرعت پخش"
                  className="flex h-9 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold text-white/90 hover:bg-white/15"
                >
                  <Settings className="h-4 w-4" aria-hidden="true" />
                  <span className="font-mono-nums hidden sm:inline">{selectedQuality}</span>
                </button>
                {openMenu === 'settings' && (
                  <div
                    dir="rtl"
                    className="absolute bottom-12 right-0 w-52 space-y-2 rounded-xl border border-white/15 bg-[#151923]/95 p-3 text-right shadow-2xl backdrop-blur-md"
                  >
                    <div>
                      <p className="mb-1.5 text-[11px] font-semibold text-white/55">کیفیت تصویر</p>
                      <div className="flex flex-wrap gap-1">
                        {sources.map((src, idx) => (
                          <button
                            key={`${src.url}-${idx}`}
                            type="button"
                            onClick={() => handleQualityChange(src.quality)}
                            className={`font-mono-nums rounded-md px-2.5 py-1 text-xs font-semibold ${
                              activeSource?.url === src.url
                                ? 'text-[var(--ava-accent-contrast)]'
                                : 'bg-white/10 text-white/85 hover:bg-white/20'
                            }`}
                            style={
                              activeSource?.url === src.url
                                ? { backgroundColor: 'var(--ava-accent)' }
                                : undefined
                            }
                          >
                            {src.rawQualityLabel || src.quality}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="h-px bg-white/10" />
                    <div>
                      <p className="mb-1.5 text-[11px] font-semibold text-white/55">سرعت پخش</p>
                      <div className="flex flex-wrap gap-1">
                        {SPEED_OPTIONS.map((rate) => (
                          <button
                            key={rate}
                            type="button"
                            onClick={() => {
                              setPlaybackRate(rate);
                              setOpenMenu('none');
                            }}
                            className={`font-mono-nums rounded-md px-2 py-1 text-xs font-medium ${
                              playbackRate === rate
                                ? 'bg-white text-slate-950'
                                : 'bg-white/10 text-white/85 hover:bg-white/20'
                            }`}
                          >
                            {rate}x
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Download & External Player menu */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setOpenMenu(openMenu === 'download' ? 'none' : 'download')}
                  aria-label="گزینه‌های دانلود و پخش‌کننده خارجی"
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-white/90 hover:bg-white/15"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                </button>
                {openMenu === 'download' && activeSource && (
                  <div
                    dir="rtl"
                    className="absolute bottom-12 right-0 w-52 rounded-xl border border-white/15 bg-[#151923]/95 p-2 text-right shadow-2xl backdrop-blur-md"
                  >
                    <a
                      href={activeSource.url}
                      download
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-white hover:bg-white/10"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>دانلود مستقیم ({activeSource.quality})</span>
                    </a>
                    <button
                      type="button"
                      onClick={handleCopyStream}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-white hover:bg-white/10"
                    >
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>کپی لینک مستقیم</span>
                    </button>
                    <a
                      href={buildExternalPlayerLink(activeSource.url, 'vlc')}
                      className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-white hover:bg-white/10"
                    >
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>باز کردن در VLC</span>
                    </a>
                    <a
                      href={buildExternalPlayerLink(activeSource.url, 'adm')}
                      className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium text-white hover:bg-white/10"
                    >
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>دانلود با ADM</span>
                    </a>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={togglePiP}
                aria-label="تصویر در تصویر"
                className="hidden h-9 w-9 items-center justify-center rounded-lg text-white/90 hover:bg-white/15 sm:flex"
              >
                <PictureInPicture2 className="h-4 w-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={toggleFullscreen}
                aria-label={isFullscreen ? 'خروج از تمام‌صفحه' : 'تمام‌صفحه'}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-white/90 hover:bg-white/15"
              >
                {isFullscreen ? (
                  <Minimize2 className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Maximize2 className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
