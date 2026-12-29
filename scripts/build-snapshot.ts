import 'dotenv/config';
import fs from 'fs';
import path from 'path';
import {
  mapCCloudPosterToMediaItem,
  mapCCloudSeasons,
  type CCloudPosterRaw,
  type CCloudSeasonRaw,
} from '../src/utils/ccloudParser.ts';
import type { MediaItem } from '../src/types/media.ts';

const PRIMARY_HOST = (process.env.CCLOUD_PRIMARY_HOST || 'https://server-hi-speed-iran.info').replace(/\/+$/, '');
const FALLBACK_HOST = (process.env.CCLOUD_FALLBACK_HOST || 'https://hostinnegar.com').replace(/\/+$/, '');
const API_KEY = (process.env.CCLOUD_API_KEY || '').trim();

const MOVIE_PAGES = 3; // ~90 real movies
const SERIES_PAGES = 3; // ~90 real series
const PRELOAD_SEASONS_COUNT = 25; // preload seasons/episodes for top 25 series

async function fetchUpstream<T>(apiPath: string): Promise<T> {
  const hosts = [PRIMARY_HOST, FALLBACK_HOST].filter(Boolean);
  let lastErr: unknown = null;
  for (const host of hosts) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12_000);
    try {
      const res = await fetch(`${host}${apiPath}`, {
        signal: controller.signal,
        headers: {
          Accept: 'application/json',
          'User-Agent': 'AvaMediaSnapshot/1.0',
        },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return (await res.json()) as T;
    } catch (err) {
      lastErr = err;
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error(`Failed fetching ${apiPath}`);
}

async function run(): Promise<void> {
  const outPath = path.resolve(process.cwd(), 'public/data/ccloud-snapshot.json');
  if (!API_KEY) {
    console.log('[snapshot] CCLOUD_API_KEY not set — keeping existing snapshot if present.');
    if (!fs.existsSync(outPath)) {
      fs.mkdirSync(path.dirname(outPath), { recursive: true });
      fs.writeFileSync(outPath, JSON.stringify({ generatedAt: null, movies: [], series: [] }));
    }
    return;
  }

  console.log('[snapshot] Fetching real CCloud catalog...');
  const moviePromises: Promise<CCloudPosterRaw[]>[] = [];
  for (let p = 0; p < MOVIE_PAGES; p += 1) {
    moviePromises.push(fetchUpstream<CCloudPosterRaw[]>(`/api/movie/by/filtres/0/created/${p}/${API_KEY}/`));
  }
  const seriesPromises: Promise<CCloudPosterRaw[]>[] = [];
  for (let p = 0; p < SERIES_PAGES; p += 1) {
    seriesPromises.push(fetchUpstream<CCloudPosterRaw[]>(`/api/serie/by/filtres/0/created/${p}/${API_KEY}/`));
  }

  const [moviePages, seriesPages] = await Promise.all([
    Promise.all(moviePromises),
    Promise.all(seriesPromises),
  ]);

  const seenMovies = new Set<number>();
  const movies: MediaItem[] = [];
  for (const list of moviePages) {
    if (!Array.isArray(list)) continue;
    for (const raw of list) {
      if (!raw?.id || seenMovies.has(raw.id)) continue;
      seenMovies.add(raw.id);
      movies.push(mapCCloudPosterToMediaItem({ ...raw, type: 'movie' }, movies.length, { useDirectImages: true }));
    }
  }

  const seenSeries = new Set<number>();
  const series: MediaItem[] = [];
  for (const list of seriesPages) {
    if (!Array.isArray(list)) continue;
    for (const raw of list) {
      if (!raw?.id || seenSeries.has(raw.id)) continue;
      seenSeries.add(raw.id);
      series.push(mapCCloudPosterToMediaItem({ ...raw, type: 'serie' }, series.length, { useDirectImages: true }));
    }
  }

  // Preload seasons & episodes for the first PRELOAD_SEASONS_COUNT series in small batches
  const toPreload = series.slice(0, PRELOAD_SEASONS_COUNT);
  let loadedCount = 0;
  for (let i = 0; i < toPreload.length; i += 5) {
    const batch = toPreload.slice(i, i + 5);
    await Promise.all(
      batch.map(async (item) => {
        if (!item.remoteId) return;
        try {
          const rawSeasons = await fetchUpstream<CCloudSeasonRaw[]>(
            `/api/season/by/serie/${item.remoteId}/${API_KEY}/`
          );
          const mapped = mapCCloudSeasons(rawSeasons, item.year);
          item.seasons = mapped;
          item.hasLoadedSeasons = true;
          loadedCount += 1;
        } catch {
          // Leave unloaded if a single series fails
        }
      })
    );
  }

  const payload = {
    generatedAt: new Date().toISOString(),
    movies,
    series,
  };

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(payload));
  const sizeKb = Math.round(fs.statSync(outPath).size / 1024);
  console.log(
    `[snapshot] Saved ${movies.length} movies + ${series.length} series (${loadedCount} with seasons) -> ${outPath} (${sizeKb} KB)`
  );
}

run().catch((err) => {
  console.error('[snapshot] Failed:', err);
  process.exit(0); // Do not break static deploys if upstream is temporarily unavailable
});
