export type MediaType = 'movie' | 'series';

export type VideoQuality = '1080p' | '720p' | '480p';

export type LanguageMode = 'persian-dub' | 'persian-sub' | 'original';

export type ThemeMode = 'dark' | 'light' | 'system';

export type AccentColor = 'amber' | 'ocean' | 'emerald' | 'crimson';

export type SubtitleBorderStyle = 'none' | 'shadow' | 'outline';

export type ExternalPlayerMethod = 'direct' | 'vlc' | 'potplayer' | 'mxplayer' | 'adm';

export type SortOption = 'trending' | 'newest' | 'rating' | 'year';

export type AppView = 'home' | 'movies' | 'series' | 'favorites' | 'settings';

export interface MediaSource {
  quality: VideoQuality;
  url: string;
  sizeLabel: string;
  format: 'MP4' | 'HLS' | 'WEBM' | 'MKV';
  rawQualityLabel?: string;
}

export interface SubtitleCue {
  start: number;
  end: number;
  text: string;
}

export interface SubtitleTrack {
  id: string;
  label: string;
  lang: 'fa' | 'en';
  cues: SubtitleCue[];
  url?: string;
}

export interface Episode {
  id: string;
  number: number;
  title: string;
  titleEn?: string;
  durationMinutes: number;
  synopsis: string;
  sources: MediaSource[];
  subtitles: SubtitleTrack[];
}

export interface Season {
  number: number;
  title: string;
  year: number;
  episodes: Episode[];
}

export interface PosterTheme {
  bgFrom: string;
  bgVia: string;
  bgTo: string;
  accent: string;
  motif: 'horizon' | 'orbit' | 'arch' | 'waves' | 'prism' | 'cinema' | 'forest';
}

export interface MediaItem {
  id: string;
  remoteId?: number;
  sourceOrigin?: 'ccloud' | 'local';
  hasLoadedSeasons?: boolean;
  type: MediaType;
  title: string;
  titleEn: string;
  year: number;
  imdbRating: number;
  durationLabel: string;
  genres: string[];
  country: string;
  language: string;
  languageMode: LanguageMode;
  ageRating: string;
  director: string;
  cast: string[];
  synopsis: string;
  posterUrl?: string;
  backdropUrl?: string;
  posterTheme: PosterTheme;
  isFeatured?: boolean;
  isTrending?: boolean;
  status?: string;
  addedAt: string;
  sources?: MediaSource[];
  subtitles?: SubtitleTrack[];
  seasons?: Season[];
  trailerUrl?: string;
}

export interface SubtitleSettings {
  fontSize: number; // 14 to 34 px
  textColor: string;
  backgroundOpacity: number; // 0 to 100
  borderStyle: SubtitleBorderStyle;
  verticalOffset: number; // 0 to 60 px above bottom bar
}

export interface AppSettings {
  theme: ThemeMode;
  accent: AccentColor;
  defaultQuality: VideoQuality;
  defaultPlaybackRate: number;
  autoplayNext: boolean;
  customApiUrl: string;
  subtitle: SubtitleSettings;
}

export interface WatchProgress {
  mediaId: string;
  episodeId?: string;
  seasonNumber?: number;
  episodeNumber?: number;
  episodeTitle?: string;
  currentTime: number;
  duration: number;
  updatedAt: number;
}

export interface ActivePlaybackTarget {
  media: MediaItem;
  episode?: Episode;
  seasonNumber?: number;
  customStreamUrl?: string;
  customStreamTitle?: string;
}

export interface CatalogFilters {
  type?: MediaType | 'all';
  genre: string;
  country: string;
  languageMode: LanguageMode | 'all';
  minRating: number;
  query: string;
}
