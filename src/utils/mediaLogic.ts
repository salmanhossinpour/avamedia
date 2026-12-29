import type {
  AppSettings,
  CatalogFilters,
  ExternalPlayerMethod,
  MediaItem,
  MediaSource,
  SortOption,
  SubtitleCue,
  SubtitleSettings,
  VideoQuality,
} from '../types/media';

export const DEFAULT_SUBTITLE_SETTINGS: SubtitleSettings = {
  fontSize: 20,
  textColor: '#FFFFFF',
  backgroundOpacity: 62,
  borderStyle: 'shadow',
  verticalOffset: 24,
};

export const DEFAULT_APP_SETTINGS: AppSettings = {
  theme: 'dark',
  accent: 'amber',
  defaultQuality: '1080p',
  defaultPlaybackRate: 1,
  autoplayNext: true,
  customApiUrl: '',
  subtitle: DEFAULT_SUBTITLE_SETTINGS,
};

const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

export function toPersianDigits(input: string | number): string {
  return String(input).replace(/\d/g, (digit) => PERSIAN_DIGITS[Number(digit)] ?? digit);
}

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const totalSeconds = Math.floor(seconds);
  const hours = Math.floor(totalSeconds / 3600);
  const mins = Math.floor((totalSeconds % 3600) / 60);
  const secs = totalSeconds % 60;
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  if (hours > 0) {
    return `${String(hours).padStart(2, '0')}:${mm}:${ss}`;
  }
  return `${mm}:${ss}`;
}

export function calculateProgressPercent(currentTime: number, duration: number): number {
  if (!Number.isFinite(currentTime) || !Number.isFinite(duration) || duration <= 0) {
    return 0;
  }
  const pct = (currentTime / duration) * 100;
  return Math.max(0, Math.min(100, Math.round(pct * 10) / 10));
}

export function parseTimestampToSeconds(raw: string): number {
  const cleaned = raw.trim().replace(',', '.');
  const parts = cleaned.split(':');
  if (parts.length === 3) {
    const h = Number(parts[0]);
    const m = Number(parts[1]);
    const s = Number(parts[2]);
    if ([h, m, s].some(Number.isNaN)) return 0;
    return h * 3600 + m * 60 + s;
  }
  if (parts.length === 2) {
    const m = Number(parts[0]);
    const s = Number(parts[1]);
    if ([m, s].some(Number.isNaN)) return 0;
    return m * 60 + s;
  }
  return 0;
}

/**
 * Parses WebVTT (.vtt) or SubRip (.srt) subtitle text into sorted cue entries.
 */
export function parseSubtitleText(rawText: string): SubtitleCue[] {
  const normalized = rawText.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  if (!normalized) return [];

  const blocks = normalized
    .replace(/^WEBVTT[^\n]*\n+/i, '')
    .split(/\n{2,}/);

  const cues: SubtitleCue[] = [];
  for (const block of blocks) {
    const lines = block
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) continue;

    const timingLineIndex = lines.findIndex((line) => line.includes('-->'));
    if (timingLineIndex === -1) continue;

    const timingParts = lines[timingLineIndex].split('-->');
    if (timingParts.length !== 2) continue;

    const start = parseTimestampToSeconds(timingParts[0]);
    const endToken = timingParts[1].trim().split(/\s+/)[0];
    const end = parseTimestampToSeconds(endToken);
    const text = lines
      .slice(timingLineIndex + 1)
      .join('\n')
      .replace(/<[^>]+>/g, '')
      .trim();

    if (end > start && text) {
      cues.push({ start, end, text });
    }
  }

  return cues.sort((a, b) => a.start - b.start);
}

export function findActiveCue(cues: SubtitleCue[], currentTime: number): SubtitleCue | null {
  for (let i = 0; i < cues.length; i += 1) {
    const cue = cues[i];
    if (currentTime >= cue.start && currentTime <= cue.end) {
      return cue;
    }
  }
  return null;
}

export function buildSubtitleCss(settings: SubtitleSettings): {
  fontSize: string;
  color: string;
  backgroundColor: string;
  textShadow: string;
  border: string;
} {
  const alpha = Math.max(0, Math.min(100, settings.backgroundOpacity)) / 100;
  let textShadow = 'none';
  let border = '1px solid transparent';

  if (settings.borderStyle === 'shadow') {
    textShadow = '0 2px 6px rgba(0,0,0,0.92), 0 0 2px rgba(0,0,0,0.95)';
  } else if (settings.borderStyle === 'outline') {
    textShadow =
      '-1px -1px 0 #000, 1px -1px 0 #000, -1px 1px 0 #000, 1px 1px 0 #000, 0 2px 4px rgba(0,0,0,0.8)';
    border = '1px solid rgba(255,255,255,0.22)';
  }

  return {
    fontSize: `${Math.max(14, Math.min(34, settings.fontSize))}px`,
    color: settings.textColor || '#FFFFFF',
    backgroundColor: `rgba(8, 10, 14, ${alpha.toFixed(2)})`,
    textShadow,
    border,
  };
}

export function selectPreferredSource(
  sources: MediaSource[],
  preferredQuality: VideoQuality
): MediaSource | null {
  if (sources.length === 0) return null;
  const exact = sources.find((s) => s.quality === preferredQuality);
  if (exact) return exact;
  return sources[0];
}

export function validateStreamUrl(url: string): { valid: boolean; normalized: string; error?: string } {
  const trimmed = url.trim();
  if (!trimmed) {
    return { valid: false, normalized: '', error: 'لطفاً آدرس لینک پخش را وارد کنید.' };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return {
        valid: false,
        normalized: '',
        error: 'فقط لینک‌های با پروتکل http یا https پشتیبانی می‌شوند.',
      };
    }
    return { valid: true, normalized: parsed.toString() };
  } catch {
    return { valid: false, normalized: '', error: 'فرمت آدرس وارد شده معتبر نیست.' };
  }
}

export function isHlsUrl(url: string): boolean {
  return /\.m3u8(\?.*)?$/i.test(url.trim());
}

export function isMixedContentUrl(rawUrl: string, pageProtocol?: string): boolean {
  const proto =
    pageProtocol ?? (typeof window !== 'undefined' ? window.location.protocol : '');
  if (proto !== 'https:') return false;
  try {
    return new URL(rawUrl).protocol === 'http:';
  } catch {
    return false;
  }
}

export function buildExternalPlayerLink(url: string, method: ExternalPlayerMethod): string {
  const cleanUrl = url.trim();
  if (method === 'vlc') {
    return `vlc://${cleanUrl}`;
  }
  if (method === 'potplayer') {
    return `potplayer://${cleanUrl}`;
  }
  if (method === 'mxplayer') {
    return `intent:${cleanUrl}#Intent;package=com.mxtech.videoplayer.ad;type=video/*;end`;
  }
  if (method === 'adm') {
    return `intent:${cleanUrl}#Intent;package=com.dv.adm;end`;
  }
  return cleanUrl;
}

export function normalizeSearchText(text: string): string {
  return text
    .toLowerCase()
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/\s+/g, ' ')
    .trim();
}

export function searchCatalog(items: MediaItem[], query: string): MediaItem[] {
  const normalizedQuery = normalizeSearchText(query);
  if (!normalizedQuery) return items;

  const tokens = normalizedQuery.split(' ').filter(Boolean);
  return items.filter((item) => {
    const haystack = normalizeSearchText(
      [
        item.title,
        item.titleEn,
        item.director,
        item.country,
        String(item.year),
        ...item.genres,
        ...item.cast,
      ].join(' ')
    );
    return tokens.every((token) => haystack.includes(token));
  });
}

export function filterAndSortCatalog(
  items: MediaItem[],
  filters: CatalogFilters,
  sort: SortOption
): MediaItem[] {
  let result = items;

  if (filters.type && filters.type !== 'all') {
    result = result.filter((item) => item.type === filters.type);
  }

  if (filters.genre && filters.genre !== 'all') {
    result = result.filter((item) => item.genres.includes(filters.genre));
  }

  if (filters.country && filters.country !== 'all') {
    result = result.filter((item) => item.country === filters.country);
  }

  if (filters.languageMode && filters.languageMode !== 'all') {
    result = result.filter((item) => item.languageMode === filters.languageMode);
  }

  if (filters.minRating > 0) {
    result = result.filter((item) => item.imdbRating >= filters.minRating);
  }

  if (filters.query.trim()) {
    result = searchCatalog(result, filters.query);
  }

  const sorted = [...result];
  sorted.sort((a, b) => {
    if (sort === 'rating') return b.imdbRating - a.imdbRating;
    if (sort === 'year') return b.year - a.year || b.imdbRating - a.imdbRating;
    if (sort === 'newest') return b.addedAt.localeCompare(a.addedAt);
    // trending
    const trendScoreA = (a.isTrending ? 10 : 0) + a.imdbRating;
    const trendScoreB = (b.isTrending ? 10 : 0) + b.imdbRating;
    return trendScoreB - trendScoreA;
  });

  return sorted;
}

export function extractUniqueGenres(items: MediaItem[]): string[] {
  const set = new Set<string>();
  for (const item of items) {
    for (const genre of item.genres) {
      set.add(genre);
    }
  }
  return Array.from(set);
}

export function extractUniqueCountries(items: MediaItem[]): string[] {
  const set = new Set<string>();
  for (const item of items) {
    set.add(item.country);
  }
  return Array.from(set);
}

export function getLanguageModeLabel(mode: MediaItem['languageMode']): string {
  if (mode === 'persian-dub') return 'دوبله فارسی';
  if (mode === 'persian-sub') return 'زیرنویس فارسی';
  return 'زبان اصلی';
}

export function isValidCatalogPayload(payload: unknown): payload is MediaItem[] {
  if (!Array.isArray(payload) || payload.length === 0) return false;
  return payload.every(
    (entry) =>
      entry &&
      typeof entry === 'object' &&
      typeof (entry as MediaItem).id === 'string' &&
      typeof (entry as MediaItem).title === 'string' &&
      ((entry as MediaItem).type === 'movie' || (entry as MediaItem).type === 'series') &&
      typeof (entry as MediaItem).year === 'number' &&
      typeof (entry as MediaItem).imdbRating === 'number' &&
      Array.isArray((entry as MediaItem).genres)
  );
}
