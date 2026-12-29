function normalizeBaseUrl(raw?: string): string {
  return (raw || '').trim().replace(/\/+$/, '');
}

const rawViteEnv =
  typeof import.meta !== 'undefined' && import.meta.env
    ? (import.meta.env.VITE_API_BASE_URL as string | undefined)
    : undefined;

/**
 * Base URL for backend API calls.
 * - Empty on same-origin deploys (AI Studio, Docker, VPS, local dev).
 * - Set VITE_API_BASE_URL on GitHub Pages when connecting to an external backend server.
 */
export const API_BASE_URL = normalizeBaseUrl(rawViteEnv);

export function apiUrl(path: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${API_BASE_URL}${normalizedPath}`;
}
