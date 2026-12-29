import { apiUrl } from '../config/api';
import type { MediaItem, Season } from '../types/media';
import {
  mapCCloudPosterToMediaItem,
  mapCCloudSeasons,
  type CCloudCountryRaw,
  type CCloudGenreRaw,
  type CCloudPosterRaw,
  type CCloudSeasonRaw,
} from '../utils/ccloudParser';

export type CCloudSortParam = 'created' | 'year' | 'imdb';

export interface CCloudHealth {
  configured: boolean;
  source: string;
}

async function fetchJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(url, { signal });
  if (!res.ok) {
    let msg = 'دریافت اطلاعات از سرور ناموفق بود.';
    try {
      const errBody = (await res.json()) as { error?: string };
      if (errBody?.error) msg = errBody.error;
    } catch {
      // Keep default error message
    }
    throw new Error(msg);
  }
  return (await res.json()) as T;
}

export async function fetchCCloudHealth(): Promise<CCloudHealth> {
  return fetchJson<CCloudHealth>(apiUrl('/api/ccloud/health'));
}

export async function fetchCCloudGenres(): Promise<CCloudGenreRaw[]> {
  const list = await fetchJson<CCloudGenreRaw[]>(apiUrl('/api/ccloud/genres'));
  return Array.isArray(list) ? list : [];
}

export async function fetchCCloudCountries(): Promise<CCloudCountryRaw[]> {
  const list = await fetchJson<CCloudCountryRaw[]>(apiUrl('/api/ccloud/countries'));
  return Array.isArray(list) ? list : [];
}

export async function fetchCCloudMovies(params: {
  genreId?: number;
  sort?: CCloudSortParam;
  page?: number;
  signal?: AbortSignal;
}): Promise<MediaItem[]> {
  const genreId = params.genreId ?? 0;
  const sort = params.sort ?? 'created';
  const page = params.page ?? 0;
  const list = await fetchJson<CCloudPosterRaw[]>(
    apiUrl(`/api/ccloud/movies?genreId=${genreId}&sort=${sort}&page=${page}`),
    params.signal
  );
  if (!Array.isArray(list)) return [];
  return list.map((entry, idx) => mapCCloudPosterToMediaItem({ ...entry, type: 'movie' }, idx));
}

export async function fetchCCloudSeries(params: {
  genreId?: number;
  sort?: CCloudSortParam;
  page?: number;
  signal?: AbortSignal;
}): Promise<MediaItem[]> {
  const genreId = params.genreId ?? 0;
  const sort = params.sort ?? 'created';
  const page = params.page ?? 0;
  const list = await fetchJson<CCloudPosterRaw[]>(
    apiUrl(`/api/ccloud/series?genreId=${genreId}&sort=${sort}&page=${page}`),
    params.signal
  );
  if (!Array.isArray(list)) return [];
  return list.map((entry, idx) => mapCCloudPosterToMediaItem({ ...entry, type: 'serie' }, idx));
}

export async function fetchCCloudSeasons(seriesRemoteId: number, year = 2025): Promise<Season[]> {
  const list = await fetchJson<CCloudSeasonRaw[]>(
    apiUrl(`/api/ccloud/series/${seriesRemoteId}/seasons`)
  );
  return mapCCloudSeasons(list, year);
}

export async function searchCCloud(query: string, signal?: AbortSignal): Promise<MediaItem[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];
  const res = await fetchJson<{ posters?: CCloudPosterRaw[] }>(
    apiUrl(`/api/ccloud/search?q=${encodeURIComponent(trimmed)}`),
    signal
  );
  if (!Array.isArray(res?.posters)) return [];
  return res.posters.map((entry, idx) => mapCCloudPosterToMediaItem(entry, idx));
}
