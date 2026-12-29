import { apiUrl } from '../config/api';
import type {
  Episode,
  LanguageMode,
  MediaItem,
  MediaSource,
  PosterTheme,
  Season,
  VideoQuality,
} from '../types/media';

export interface CCloudGenreRaw {
  id: number;
  title: string;
}

export interface CCloudCountryRaw {
  id: number;
  title: string;
  image?: string;
}

export interface CCloudSourceRaw {
  id?: number;
  quality?: string;
  type?: string;
  url?: string;
}

export interface CCloudPosterRaw {
  id: number;
  type?: string;
  title?: string;
  description?: string | null;
  year?: number;
  imdb?: number;
  rating?: number;
  duration?: string | null;
  classification?: string | null;
  image?: string | null;
  cover?: string | null;
  genres?: CCloudGenreRaw[];
  sources?: CCloudSourceRaw[];
  country?: CCloudCountryRaw[];
}

export interface CCloudEpisodeRaw {
  id: number;
  title?: string;
  description?: string | null;
  duration?: string | null;
  sources?: CCloudSourceRaw[];
}

export interface CCloudSeasonRaw {
  id: number;
  title?: string;
  episodes?: CCloudEpisodeRaw[];
}

export interface ParsedDescriptionMetadata {
  persianTitle: string;
  synopsis: string;
  director: string;
  cast: string[];
  language: string;
  languageMode: LanguageMode;
  ageRating: string;
  status?: string;
}

const FALLBACK_THEMES: PosterTheme[] = [
  { bgFrom: '#162436', bgVia: '#101824', bgTo: '#0A0D12', accent: '#E5A93C', motif: 'orbit' },
  { bgFrom: '#2C211B', bgVia: '#1A1617', bgTo: '#0D0E12', accent: '#F59E0B', motif: 'horizon' },
  { bgFrom: '#162B2A', bgVia: '#101D1E', bgTo: '#0A1012', accent: '#34D399', motif: 'waves' },
  { bgFrom: '#251B2E', bgVia: '#171420', bgTo: '#0C0B10', accent: '#38BDF8', motif: 'prism' },
  { bgFrom: '#2B181D', bgVia: '#1A1114', bgTo: '#0C090B', accent: '#FB7185', motif: 'arch' },
];

export function proxyUpstreamImage(url?: string | null, useDirect = false): string | undefined {
  const clean = (url || '').trim();
  if (!clean) return undefined;
  try {
    const parsed = new URL(clean);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return undefined;
    return useDirect ? clean : apiUrl(`/api/ccloud/image?url=${encodeURIComponent(clean)}`);
  } catch {
    return undefined;
  }
}

export function parseCCloudDescription(raw?: string | null): ParsedDescriptionMetadata {
  const text = (raw || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  if (!text) {
    return {
      persianTitle: '',
      synopsis: 'خلاصه داستانی برای این عنوان ثبت نشده است.',
      director: 'نامشخص',
      cast: [],
      language: 'نامشخص',
      languageMode: 'persian-sub',
      ageRating: '—',
    };
  }

  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);

  const pickValue = (regex: RegExp): string => {
    for (const line of lines) {
      const m = line.match(regex);
      if (m && m[1]) {
        return m[1].trim();
      }
    }
    return '';
  };

  const persianTitle = pickValue(/^(?:نام\s*(?:پارسی|فارسی)(?:\s*(?:سریال|فیلم|انیمه|انیمیشن))?)\s*[:：]\s*(.+)$/);
  const director = pickValue(/^کارگردان\s*[:：]\s*(.+)$/) || 'نامشخص';
  const rawCast = pickValue(/^(?:ستارگان|بازیگران)\s*[:：]\s*(.+)$/);
  const cast = rawCast
    ? rawCast
        .split(/[,،]/)
        .map((c) => c.trim())
        .filter(Boolean)
        .slice(0, 6)
    : [];
  const language = pickValue(/^زبان\s*[:：]\s*(.+)$/) || 'نامشخص';
  const ageRatingRaw = pickValue(/^رده\s*سنی\s*[:：]\s*(.+)$/);
  const ageRating = ageRatingRaw ? (ageRatingRaw.includes('+') ? ageRatingRaw : `${ageRatingRaw}+`) : '—';
  const status = pickValue(/^وضعیت[^:：]*[:：]\s*(.+)$/) || undefined;

  let synopsis = '';
  const synopsisIdx = lines.findIndex((l) => /^خلاصه(?:\s*(?:فیلم|سریال|داستان|انیمه|انیمیشن))?\s*[:：]/.test(l));
  if (synopsisIdx !== -1) {
    const inlinePart = lines[synopsisIdx].replace(/^خلاصه[^:：]*[:：]\s*/, '').trim();
    const collected: string[] = [];
    if (inlinePart) collected.push(inlinePart);
    for (let i = synopsisIdx + 1; i < lines.length; i += 1) {
      const line = lines[i];
      if (
        /^(?:زیرنویس|دوبله|برای\s*تماشای|وضعیت|پخش|کیفیت|حجم|فرمت|توجه|یادداشت)/.test(line)
      ) {
        break;
      }
      collected.push(line);
    }
    synopsis = collected.join(' ').trim();
  }

  if (!synopsis) {
    const fallbackLines = lines.filter(
      (l) =>
        !/^(?:نام|امتیاز|ژانر|کشور|محصول|تاریخ|رده|زبان|کارگردان|ستارگان|بازیگران|فرمت|کیفیت|حجم|تعداد|پخش|برای)/.test(
          l
        )
    );
    synopsis = fallbackLines.slice(0, 2).join(' ').trim() || 'خلاصه داستانی برای این عنوان ثبت نشده است.';
  }

  let languageMode: LanguageMode = 'persian-sub';
  if (/دوبله\s*(?:فارسی|پارسی)/.test(text)) {
    languageMode = 'persian-dub';
  } else if (/زیرنویس\s*(?:چسبیده|فارسی|پارسی)/.test(text)) {
    languageMode = 'persian-sub';
  } else if (/^فارسی|پارسی$/.test(language)) {
    languageMode = 'original';
  }

  return {
    persianTitle,
    synopsis,
    director,
    cast,
    language,
    languageMode,
    ageRating,
    status,
  };
}

function detectFormat(type?: string, url?: string): MediaSource['format'] {
  const t = (type || '').toLowerCase();
  const u = (url || '').toLowerCase();
  if (t.includes('m3u8') || t.includes('hls') || u.includes('.m3u8')) return 'HLS';
  if (t.includes('webm') || u.includes('.webm')) return 'WEBM';
  if (t.includes('mkv') || u.includes('.mkv')) return 'MKV';
  return 'MP4';
}

function normalizeQuality(raw?: string): VideoQuality {
  const q = raw || '';
  if (q.includes('1080') || q.includes('2160') || q.includes('4K')) return '1080p';
  if (q.includes('480') || q.includes('360')) return '480p';
  return '720p';
}

export function normalizeCCloudSources(rawSources?: CCloudSourceRaw[]): {
  sources: MediaSource[];
  trailerUrl?: string;
} {
  if (!Array.isArray(rawSources)) return { sources: [] };

  let trailerUrl: string | undefined;
  const sources: MediaSource[] = [];

  for (const s of rawSources) {
    const url = (s.url || '').trim();
    if (!url || (!url.startsWith('http://') && !url.startsWith('https://'))) continue;

    const rawQuality = (s.quality || '').trim();
    if (/تیزر|trailer|teaser/i.test(rawQuality)) {
      trailerUrl = url;
      continue;
    }

    const format = detectFormat(s.type, url);
    const quality = normalizeQuality(rawQuality);
    sources.push({
      quality,
      url,
      format,
      sizeLabel: rawQuality || format,
      rawQualityLabel: rawQuality || quality,
    });
  }

  // Prefer higher qualities first
  const rank: Record<VideoQuality, number> = { '1080p': 3, '720p': 2, '480p': 1 };
  sources.sort((a, b) => rank[b.quality] - rank[a.quality]);

  return { sources, trailerUrl };
}

function parseDurationMinutes(raw?: string | null): number {
  const match = (raw || '').match(/\d+/);
  return match ? Number(match[0]) : 45;
}

export function mapCCloudPosterToMediaItem(
  raw: CCloudPosterRaw,
  idx = 0,
  options?: { useDirectImages?: boolean }
): MediaItem {
  const useDirectImages = Boolean(options?.useDirectImages);
  const isSeries = raw.type === 'serie' || raw.type === 'series';
  const meta = parseCCloudDescription(raw.description);
  const { sources, trailerUrl } = normalizeCCloudSources(raw.sources);

  const rawTitle = (raw.title || '').trim() || 'بدون عنوان';
  const title = meta.persianTitle || rawTitle;
  const genres = Array.isArray(raw.genres) && raw.genres.length > 0
    ? raw.genres.map((g) => g.title.trim()).filter(Boolean)
    : [isSeries ? 'سریال' : 'فیلم'];

  const country = Array.isArray(raw.country) && raw.country[0]?.title
    ? raw.country[0].title.trim()
    : 'بین‌المللی';

  const imdbRating = Number.isFinite(raw.imdb) && (raw.imdb ?? 0) > 0
    ? Number(raw.imdb)
    : Number.isFinite(raw.rating)
      ? Number(raw.rating)
      : 0;

  const year = Number.isInteger(raw.year) && (raw.year ?? 0) > 1900 ? Number(raw.year) : 2025;
  const theme = FALLBACK_THEMES[Math.abs(raw.id || idx) % FALLBACK_THEMES.length];

  const durationRaw = (raw.duration || '').trim();
  const durationLabel =
    durationRaw && durationRaw !== 'null' && durationRaw !== 'N/A'
      ? durationRaw.replace(/min/i, 'دقیقه')
      : isSeries
        ? 'چند قسمتی'
        : '—';

  const ageRating =
    meta.ageRating !== '—'
      ? meta.ageRating
      : (raw.classification || '').trim() || '—';

  const hasDubSource = sources.some((s) => /دوبله/.test(s.rawQualityLabel || ''));
  const languageMode: LanguageMode = hasDubSource ? 'persian-dub' : meta.languageMode;

  return {
    id: `ccloud-${isSeries ? 's' : 'm'}-${raw.id}`,
    remoteId: raw.id,
    sourceOrigin: 'ccloud',
    hasLoadedSeasons: !isSeries,
    type: isSeries ? 'series' : 'movie',
    title,
    titleEn: rawTitle,
    year,
    imdbRating,
    durationLabel,
    genres,
    country,
    language: meta.language,
    languageMode,
    ageRating,
    director: meta.director,
    cast: meta.cast,
    synopsis: meta.synopsis,
    posterUrl: proxyUpstreamImage(raw.image, useDirectImages),
    backdropUrl: proxyUpstreamImage(raw.cover || raw.image, useDirectImages),
    posterTheme: theme,
    isTrending: idx < 5,
    status: meta.status,
    addedAt: String(raw.id),
    sources: isSeries ? undefined : sources,
    seasons: isSeries ? [] : undefined,
    subtitles: [],
    trailerUrl,
  };
}

export function mapCCloudSeasons(rawSeasons: CCloudSeasonRaw[], seriesYear = 2025): Season[] {
  if (!Array.isArray(rawSeasons)) return [];
  return rawSeasons.map((season, sIdx) => {
    const episodes: Episode[] = Array.isArray(season.episodes)
      ? season.episodes.map((ep, eIdx) => {
          const { sources } = normalizeCCloudSources(ep.sources);
          return {
            id: `ep-${ep.id || `${sIdx}-${eIdx}`}`,
            number: eIdx + 1,
            title: (ep.title || `قسمت ${eIdx + 1}`).trim(),
            durationMinutes: parseDurationMinutes(ep.duration),
            synopsis: (ep.description || '').trim() || 'برای پخش یا دانلود این قسمت از دکمه‌های روبه‌رو استفاده کنید.',
            sources,
            subtitles: [],
          };
        })
      : [];

    return {
      number: sIdx + 1,
      title: (season.title || `فصل ${sIdx + 1}`).trim(),
      year: seriesYear,
      episodes,
    };
  });
}
