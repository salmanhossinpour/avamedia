import type { AppSettings, MediaItem, WatchProgress } from '../types/media';
import { DEFAULT_APP_SETTINGS, DEFAULT_SUBTITLE_SETTINGS, isValidCatalogPayload } from './mediaLogic';

const KEYS = {
  favorites: 'ava_media_favorites_v1',
  favoriteItems: 'ava_media_favorite_items_v1',
  progress: 'ava_media_progress_v1',
  settings: 'ava_media_settings_v1',
  customCatalog: 'ava_media_custom_catalog_v1',
};

function safeReadJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWriteJson<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadFavorites(): string[] {
  const data = safeReadJson<unknown>(KEYS.favorites, []);
  return Array.isArray(data) ? data.filter((id): id is string => typeof id === 'string') : [];
}

export function saveFavorites(ids: string[]): void {
  safeWriteJson(KEYS.favorites, ids);
}

export function loadFavoriteItems(): Record<string, MediaItem> {
  const data = safeReadJson<unknown>(KEYS.favoriteItems, {});
  if (data && typeof data === 'object' && !Array.isArray(data)) {
    return data as Record<string, MediaItem>;
  }
  return {};
}

export function saveFavoriteItems(map: Record<string, MediaItem>): void {
  safeWriteJson(KEYS.favoriteItems, map);
}

export function loadWatchProgress(): Record<string, WatchProgress> {
  const data = safeReadJson<unknown>(KEYS.progress, {});
  if (data && typeof data === 'object' && !Array.isArray(data)) {
    return data as Record<string, WatchProgress>;
  }
  return {};
}

export function saveWatchProgress(map: Record<string, WatchProgress>): void {
  safeWriteJson(KEYS.progress, map);
}

export function loadSettings(): AppSettings {
  const raw = safeReadJson<Partial<AppSettings>>(KEYS.settings, {});
  return {
    ...DEFAULT_APP_SETTINGS,
    ...raw,
    subtitle: {
      ...DEFAULT_SUBTITLE_SETTINGS,
      ...(raw.subtitle ?? {}),
    },
  };
}

export function saveSettings(settings: AppSettings): void {
  safeWriteJson(KEYS.settings, settings);
}

export function loadCustomCatalog(): MediaItem[] {
  const raw = safeReadJson<unknown>(KEYS.customCatalog, []);
  return isValidCatalogPayload(raw) ? raw : [];
}

export function saveCustomCatalog(items: MediaItem[]): void {
  safeWriteJson(KEYS.customCatalog, items);
}

export function clearAllAppStorage(): void {
  try {
    Object.values(KEYS).forEach((key) => window.localStorage.removeItem(key));
  } catch {
    // Ignore errors
  }
}
