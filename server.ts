import 'dotenv/config';
import { spawn } from 'child_process';
import type { ChildProcess } from 'child_process';
import crypto from 'crypto';
import express from 'express';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { Readable } from 'stream';
import { fileURLToPath } from 'url';
import type { Request, Response } from 'express';
import type { ReadableStream as NodeReadableStream } from 'stream/web';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const PRIMARY_HOST = (process.env.CCLOUD_PRIMARY_HOST || 'https://server-hi-speed-iran.info').replace(/\/+$/, '');
const FALLBACK_HOST = (process.env.CCLOUD_FALLBACK_HOST || 'https://hostinnegar.com').replace(/\/+$/, '');
const API_KEY = (process.env.CCLOUD_API_KEY || '').trim();

const ALLOWED_IMAGE_HOSTS = new Set<string>([
  'server-hi-speed-iran.info',
  'hostinnegar.com',
  'windowsdiba.info',
]);

try {
  ALLOWED_IMAGE_HOSTS.add(new URL(PRIMARY_HOST).hostname);
  ALLOWED_IMAGE_HOSTS.add(new URL(FALLBACK_HOST).hostname);
} catch {
  // Ignore invalid env host URL
}

const ALLOWED_STREAM_SUFFIXES = [
  'dlserver8080.info',
  'dlserver9090.info',
  'dl150m.info',
  'cdnzo.com',
];

function isAllowedStreamUrl(rawUrl: string): URL | null {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return null;
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
  if (parsed.username || parsed.password) return null;
  const host = parsed.hostname.toLowerCase();
  if (!host || host === 'localhost' || /^\d+\.\d+\.\d+\.\d+$/.test(host) || host.includes(':')) {
    return null;
  }
  if (ALLOWED_IMAGE_HOSTS.has(host)) return parsed;
  const matchedSuffix = ALLOWED_STREAM_SUFFIXES.some(
    (suffix) => host === suffix || host.endsWith(`.${suffix}`)
  );
  return matchedSuffix ? parsed : null;
}

const VALID_SORTS = new Set<string>(['created', 'year', 'imdb']);

interface CacheEntry {
  expiresAt: number;
  data: unknown;
}

const cache = new Map<string, CacheEntry>();

function getCached(key: string): unknown | null {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    cache.delete(key);
    return null;
  }
  return entry.data;
}

function setCached(key: string, data: unknown, ttlMs: number): void {
  if (cache.size > 300) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey) cache.delete(oldestKey);
  }
  cache.set(key, { expiresAt: Date.now() + ttlMs, data });
}

function parseNonNegativeInt(raw: unknown, fallback = 0): number {
  const num = Number(raw);
  if (!Number.isInteger(num) || num < 0 || num > 1_000_000) return fallback;
  return num;
}

function sanitizeSort(raw: unknown): string {
  const str = String(raw || 'created');
  return VALID_SORTS.has(str) ? str : 'created';
}

async function fetchFromUpstream(apiPath: string, ttlMs = 60_000): Promise<unknown> {
  if (!API_KEY) {
    const err = new Error('Upstream API key is not configured');
    (err as Error & { statusCode?: number }).statusCode = 503;
    throw err;
  }

  const cached = getCached(apiPath);
  if (cached !== null) {
    return cached;
  }

  const hosts = [PRIMARY_HOST, FALLBACK_HOST].filter(Boolean);
  let lastError: unknown = null;

  for (const host of hosts) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10_000);
    try {
      const targetUrl = `${host}${apiPath}`;
      const res = await fetch(targetUrl, {
        signal: controller.signal,
        headers: {
          Accept: 'application/json',
          'User-Agent': 'AvaMediaWeb/1.0',
        },
      });
      if (!res.ok) {
        throw new Error(`Upstream returned HTTP ${res.status}`);
      }
      const text = await res.text();
      const parsed: unknown = JSON.parse(text);
      setCached(apiPath, parsed, ttlMs);
      return parsed;
    } catch (err) {
      lastError = err;
    } finally {
      clearTimeout(timer);
    }
  }

  throw lastError instanceof Error ? lastError : new Error('All upstream servers failed');
}

function handleUpstreamError(res: Response, err: unknown): void {
  const statusCode =
    err && typeof err === 'object' && 'statusCode' in err && typeof err.statusCode === 'number'
      ? err.statusCode
      : 502;
  res.status(statusCode).json({
    error: statusCode === 503 ? 'سرویس کاتالوگ هنوز پیکربندی نشده است.' : 'ارتباط با سرورهای منبع فیلم و سریال موقتاً برقرار نشد.',
  });
}

const app = express();
app.disable('x-powered-by');

// Allow cross-origin requests from GitHub Pages or configured frontend origins
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS || '*').trim();
app.use('/api', (req, res, next) => {
  const origin = req.headers.origin;
  if (ALLOWED_ORIGINS === '*') {
    res.setHeader('Access-Control-Allow-Origin', '*');
  } else if (origin) {
    const allowList = ALLOWED_ORIGINS.split(',').map((s) => s.trim()).filter(Boolean);
    if (allowList.includes(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
    }
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Range');
  res.setHeader('Access-Control-Expose-Headers', 'Content-Range, Accept-Ranges, Content-Length, X-Ava-Stream-Mode');
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
});

// Health check (never exposes credentials)
app.get('/api/ccloud/health', (_req: Request, res: Response) => {
  res.json({
    configured: Boolean(API_KEY),
    source: 'ccloud',
  });
});

// Movies catalog
app.get('/api/ccloud/movies', async (req: Request, res: Response) => {
  try {
    const genreId = parseNonNegativeInt(req.query.genreId, 0);
    const page = parseNonNegativeInt(req.query.page, 0);
    const sort = sanitizeSort(req.query.sort);
    const data = await fetchFromUpstream(`/api/movie/by/filtres/${genreId}/${sort}/${page}/${API_KEY}/`, 60_000);
    res.json(data);
  } catch (err) {
    handleUpstreamError(res, err);
  }
});

// Series catalog
app.get('/api/ccloud/series', async (req: Request, res: Response) => {
  try {
    const genreId = parseNonNegativeInt(req.query.genreId, 0);
    const page = parseNonNegativeInt(req.query.page, 0);
    const sort = sanitizeSort(req.query.sort);
    const data = await fetchFromUpstream(`/api/serie/by/filtres/${genreId}/${sort}/${page}/${API_KEY}/`, 60_000);
    res.json(data);
  } catch (err) {
    handleUpstreamError(res, err);
  }
});

// Seasons and episodes for a TV series
app.get('/api/ccloud/series/:id/seasons', async (req: Request, res: Response) => {
  const seriesId = Number(req.params.id);
  if (!Number.isInteger(seriesId) || seriesId <= 0) {
    res.status(400).json({ error: 'شناسه سریال نامعتبر است.' });
    return;
  }
  try {
    const data = await fetchFromUpstream(`/api/season/by/serie/${seriesId}/${API_KEY}/`, 300_000);
    res.json(data);
  } catch (err) {
    handleUpstreamError(res, err);
  }
});

// Combined search across movies & series
app.get('/api/ccloud/search', async (req: Request, res: Response) => {
  const rawQuery = String(req.query.q || '').trim().slice(0, 100);
  if (!rawQuery) {
    res.json({ posters: [] });
    return;
  }
  try {
    const encoded = encodeURIComponent(rawQuery);
    const data = await fetchFromUpstream(`/api/search/${encoded}/${API_KEY}/`, 60_000);
    res.json(data);
  } catch (err) {
    handleUpstreamError(res, err);
  }
});

// Genres
app.get('/api/ccloud/genres', async (_req: Request, res: Response) => {
  try {
    const data = await fetchFromUpstream(`/api/genre/all/${API_KEY}/`, 600_000);
    res.json(data);
  } catch (err) {
    handleUpstreamError(res, err);
  }
});

// Countries
app.get('/api/ccloud/countries', async (_req: Request, res: Response) => {
  try {
    const data = await fetchFromUpstream(`/api/country/all/${API_KEY}/`, 600_000);
    res.json(data);
  } catch (err) {
    handleUpstreamError(res, err);
  }
});

// Posters filtered by country
app.get('/api/ccloud/posters/by-country', async (req: Request, res: Response) => {
  const countryId = parseNonNegativeInt(req.query.countryId, 0);
  if (countryId <= 0) {
    res.status(400).json({ error: 'شناسه کشور نامعتبر است.' });
    return;
  }
  try {
    const page = parseNonNegativeInt(req.query.page, 0);
    const sort = sanitizeSort(req.query.sort);
    const data = await fetchFromUpstream(`/api/poster/by/filtres/0/${countryId}/${sort}/${page}/${API_KEY}/`, 60_000);
    res.json(data);
  } catch (err) {
    handleUpstreamError(res, err);
  }
});

// Strictly allowlisted image proxy for upstream posters/covers (prevents CORS/hotlink issues & SSRF)
app.get('/api/ccloud/image', async (req: Request, res: Response) => {
  const rawUrl = String(req.query.url || '').trim();
  if (!rawUrl) {
    res.status(400).end();
    return;
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(rawUrl);
  } catch {
    res.status(400).end();
    return;
  }

  if (
    (parsedUrl.protocol !== 'https:' && parsedUrl.protocol !== 'http:') ||
    !ALLOWED_IMAGE_HOSTS.has(parsedUrl.hostname)
  ) {
    res.status(403).end();
    return;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8_000);
  try {
    const imgRes = await fetch(parsedUrl.toString(), {
      signal: controller.signal,
      headers: { 'User-Agent': 'AvaMediaWeb/1.0' },
    });
    if (!imgRes.ok) {
      res.status(imgRes.status).end();
      return;
    }
    const contentType = imgRes.headers.get('content-type') || 'image/jpeg';
    if (!contentType.startsWith('image/')) {
      res.status(415).end();
      return;
    }
    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'public, max-age=86400');
    const buf = Buffer.from(await imgRes.arrayBuffer());
    res.send(buf);
  } catch {
    res.status(502).end();
  } finally {
    clearTimeout(timer);
  }
});

// Fast stream reachability probe for player diagnostics
app.get('/api/ccloud/stream-probe', async (req: Request, res: Response) => {
  const rawUrl = String(req.query.url || '').trim();
  const parsedUrl = isAllowedStreamUrl(rawUrl);
  if (!parsedUrl) {
    res.status(403).json({ reachable: false, reason: 'DISALLOWED_HOST' });
    return;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4_500);
  try {
    const upstream = await fetch(parsedUrl.toString(), {
      method: 'GET',
      signal: controller.signal,
      headers: {
        Range: 'bytes=0-1',
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36',
      },
    });
    const reachable = upstream.ok || upstream.status === 206;
    res.json({
      reachable,
      status: upstream.status,
      contentType: upstream.headers.get('content-type') || '',
      acceptRanges: (upstream.headers.get('accept-ranges') || '').toLowerCase().includes('bytes'),
    });
    controller.abort();
  } catch {
    res.json({
      reachable: false,
      reason: 'UPSTREAM_UNREACHABLE',
    });
  } finally {
    clearTimeout(timer);
  }
});

// Allowlisted streaming proxy with Range forwarding + optional FFmpeg MKV -> fragmented MP4 remux
app.get('/api/ccloud/stream', async (req: Request, res: Response) => {
  const rawUrl = String(req.query.url || '').trim();
  const mode = String(req.query.mode || 'proxy').toLowerCase();
  const parsedUrl = isAllowedStreamUrl(rawUrl);
  if (!parsedUrl) {
    res.status(403).json({
      code: 'DISALLOWED_HOST',
      error: 'دامنه این لینک ویدیویی مجاز به عبور از پراکسی نیست.',
    });
    return;
  }

  const isMkv = parsedUrl.pathname.toLowerCase().endsWith('.mkv');
  const shouldRemux = mode === 'remux' || (mode === 'auto' && isMkv);
  const userAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36';

  if (shouldRemux) {
    // Fast pre-flight check so we fail cleanly in <5s if CDN is geo-blocked / offline
    const probeCtrl = new AbortController();
    const probeTimer = setTimeout(() => probeCtrl.abort(), 5_500);
    try {
      const probe = await fetch(parsedUrl.toString(), {
        method: 'GET',
        signal: probeCtrl.signal,
        headers: { Range: 'bytes=0-1', 'User-Agent': userAgent },
      });
      if (!probe.ok && probe.status !== 206) {
        res.status(502).json({
          code: 'UPSTREAM_ERROR',
          error: `سرور فایل ویدیو پاسخ نامعتبر داد (${probe.status}).`,
        });
        return;
      }
      probeCtrl.abort();
    } catch {
      res.status(504).json({
        code: 'UPSTREAM_UNREACHABLE',
        error: 'سرور دانلود این فایل از شبکه فعلی در دسترس نیست (محدودیت جغرافیایی یا تایم‌اوت CDN).',
      });
      return;
    } finally {
      clearTimeout(probeTimer);
    }

    res.setHeader('Content-Type', 'video/mp4');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Ava-Stream-Mode', 'remux');

    const ffmpeg = spawn('ffmpeg', [
      '-hide_banner',
      '-loglevel',
      'error',
      '-user_agent',
      userAgent,
      '-reconnect',
      '1',
      '-reconnect_streamed',
      '1',
      '-reconnect_delay_max',
      '4',
      '-i',
      parsedUrl.toString(),
      '-map',
      '0:v:0',
      '-map',
      '0:a:0?',
      '-c:v',
      'copy',
      '-c:a',
      'aac',
      '-ac',
      '2',
      '-b:a',
      '128k',
      '-movflags',
      'frag_keyframe+empty_moov+default_base_moof',
      '-f',
      'mp4',
      'pipe:1',
    ]);

    ffmpeg.stdout.pipe(res);
    ffmpeg.on('error', () => {
      if (!res.headersSent) {
        res.status(500).json({ code: 'REMUX_FAILED', error: 'تبدیل فرمت MKV ناموفق بود.' });
      } else {
        res.end();
      }
    });
    req.on('close', () => {
      if (!ffmpeg.killed) ffmpeg.kill('SIGKILL');
    });
    return;
  }

  // Standard HTTP Range streaming proxy
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6_500);
  req.on('close', () => controller.abort());

  try {
    const reqHeaders: Record<string, string> = { 'User-Agent': userAgent };
    const range = req.headers.range;
    if (typeof range === 'string' && range.trim()) {
      reqHeaders.Range = range;
    }

    const upstream = await fetch(parsedUrl.toString(), {
      method: 'GET',
      signal: controller.signal,
      headers: reqHeaders,
    });
    clearTimeout(timer);

    if (!upstream.ok && upstream.status !== 206) {
      res.status(upstream.status).json({
        code: 'UPSTREAM_ERROR',
        error: `سرور فایل پاسخ ${upstream.status} برگرداند.`,
      });
      return;
    }

    const contentType = upstream.headers.get('content-type') || (isMkv ? 'video/x-matroska' : 'video/mp4');
    res.status(upstream.status);
    res.setHeader('Content-Type', contentType);
    const contentLength = upstream.headers.get('content-length');
    if (contentLength) res.setHeader('Content-Length', contentLength);
    const contentRange = upstream.headers.get('content-range');
    if (contentRange) res.setHeader('Content-Range', contentRange);
    const acceptRanges = upstream.headers.get('accept-ranges') || 'bytes';
    res.setHeader('Accept-Ranges', acceptRanges);
    res.setHeader('Cache-Control', 'no-store');

    if (upstream.body) {
      Readable.fromWeb(upstream.body as unknown as NodeReadableStream<Uint8Array>).pipe(res);
    } else {
      res.end();
    }
  } catch {
    clearTimeout(timer);
    if (!res.headersSent) {
      res.status(504).json({
        code: 'UPSTREAM_UNREACHABLE',
        error: 'سرور دانلود این فایل از شبکه فعلی در دسترس نیست (محدودیت جغرافیایی یا تایم‌اوت CDN).',
      });
    } else {
      res.end();
    }
  }
});

// Revayato-style HLS remux session manager (FFmpeg -> index.m3u8 + .ts + extracted .vtt subtitle)
interface HlsSession {
  id: string;
  dir: string;
  sourceUrl: string;
  proc: ChildProcess | null;
  lastAccess: number;
  failed: boolean;
}

const HLS_ROOT = path.join(os.tmpdir(), 'ava-hls-sessions');
const hlsSessions = new Map<string, HlsSession>();
const MAX_HLS_SESSIONS = 4;
const HLS_IDLE_MS = 120_000;

function cleanupHlsSession(id: string): void {
  const session = hlsSessions.get(id);
  if (!session) return;
  hlsSessions.delete(id);
  try {
    if (session.proc && !session.proc.killed) session.proc.kill('SIGKILL');
  } catch {
    // Ignore kill errors
  }
  try {
    fs.rmSync(session.dir, { recursive: true, force: true });
  } catch {
    // Ignore cleanup errors
  }
}

setInterval(() => {
  const now = Date.now();
  for (const [id, session] of hlsSessions.entries()) {
    if (now - session.lastAccess > HLS_IDLE_MS) {
      cleanupHlsSession(id);
    }
  }
}, 30_000).unref();

app.use('/api/stream', express.json({ limit: '16kb' }));

app.post('/api/stream/open', async (req: Request, res: Response) => {
  const rawUrl = String((req.body as { url?: string } | undefined)?.url || '').trim();
  const parsedUrl = isAllowedStreamUrl(rawUrl);
  if (!parsedUrl) {
    res.status(403).json({
      ok: false,
      code: 'DISALLOWED_HOST',
      error: 'دامنه این لینک ویدیویی در لیست مجاز سرور قرار ندارد.',
    });
    return;
  }

  const userAgent =
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120.0.0.0 Safari/537.36';

  // Fast reachability probe before spawning FFmpeg (fails cleanly in <4.5s on non-Iranian servers)
  const probeCtrl = new AbortController();
  const probeTimer = setTimeout(() => probeCtrl.abort(), 4_500);
  try {
    const probe = await fetch(parsedUrl.toString(), {
      method: 'GET',
      signal: probeCtrl.signal,
      headers: { Range: 'bytes=0-1', 'User-Agent': userAgent },
    });
    if (!probe.ok && probe.status !== 206) {
      res.status(502).json({
        ok: false,
        code: 'UPSTREAM_ERROR',
        error: `سرور فایل پاسخ نامعتبر داد (${probe.status}).`,
      });
      return;
    }
    probeCtrl.abort();
  } catch {
    res.status(504).json({
      ok: false,
      code: 'UPSTREAM_UNREACHABLE',
      error: 'سرورهای پخش فقط به آی‌پی ایران پاسخ می‌دهند یا ارتباط موقتاً تایم‌اوت شد.',
    });
    return;
  } finally {
    clearTimeout(probeTimer);
  }

  // Reuse an active session for the exact same URL if available
  for (const existing of hlsSessions.values()) {
    if (existing.sourceUrl === parsedUrl.toString() && !existing.failed) {
      existing.lastAccess = Date.now();
      const subReady = fs.existsSync(path.join(existing.dir, 'sub0.vtt'));
      res.json({
        ok: true,
        id: existing.id,
        playlistUrl: `/api/stream/${existing.id}/index.m3u8`,
        subtitleUrl: subReady ? `/api/stream/${existing.id}/sub0.vtt` : null,
      });
      return;
    }
  }

  // Evict oldest session if at cap
  if (hlsSessions.size >= MAX_HLS_SESSIONS) {
    const oldest = [...hlsSessions.values()].sort((a, b) => a.lastAccess - b.lastAccess)[0];
    if (oldest) cleanupHlsSession(oldest.id);
  }

  const id = crypto.randomBytes(8).toString('hex');
  const dir = path.join(HLS_ROOT, id);
  fs.mkdirSync(dir, { recursive: true });
  const playlistPath = path.join(dir, 'index.m3u8');
  const segPattern = path.join(dir, 'seg_%04d.ts');
  const subPath = path.join(dir, 'sub0.vtt');

  const ffmpegArgs = [
    '-hide_banner',
    '-loglevel',
    'error',
    '-user_agent',
    userAgent,
    '-reconnect',
    '1',
    '-reconnect_streamed',
    '1',
    '-reconnect_delay_max',
    '4',
    '-i',
    parsedUrl.toString(),
    // Main HLS output (copy video for instant start, transcode AC3/EAC3 audio -> stereo AAC)
    '-map',
    '0:v:0',
    '-map',
    '0:a:0?',
    '-c:v',
    'copy',
    '-c:a',
    'aac',
    '-ac',
    '2',
    '-b:a',
    '128k',
    '-f',
    'hls',
    '-hls_time',
    '4',
    '-hls_list_size',
    '0',
    '-hls_playlist_type',
    'event',
    '-hls_segment_filename',
    segPattern,
    playlistPath,
    // Extract first embedded text subtitle track into WebVTT when available
    '-map',
    '0:s:0?',
    '-c:s',
    'webvtt',
    subPath,
  ];

  const proc = spawn('ffmpeg', ffmpegArgs);
  const session: HlsSession = {
    id,
    dir,
    sourceUrl: parsedUrl.toString(),
    proc,
    lastAccess: Date.now(),
    failed: false,
  };
  hlsSessions.set(id, session);

  proc.on('error', () => {
    session.failed = true;
  });
  proc.on('exit', (code) => {
    if (code && code !== 0 && !fs.existsSync(playlistPath)) {
      session.failed = true;
    }
  });

  // Wait up to 10s for first HLS segment/manifest to appear
  const deadline = Date.now() + 10_000;
  while (Date.now() < deadline) {
    if (session.failed) break;
    if (fs.existsSync(playlistPath)) {
      const content = fs.readFileSync(playlistPath, 'utf8');
      if (content.includes('.ts')) break;
    }
    await new Promise((r) => setTimeout(r, 250));
  }

  if (session.failed || !fs.existsSync(playlistPath)) {
    cleanupHlsSession(id);
    res.status(502).json({
      ok: false,
      code: 'REMUX_FAILED',
      error: 'آماده‌سازی استریم HLS ناموفق بود.',
    });
    return;
  }

  const subReady = fs.existsSync(subPath) && fs.statSync(subPath).size > 16;
  res.json({
    ok: true,
    id,
    playlistUrl: `/api/stream/${id}/index.m3u8`,
    subtitleUrl: subReady ? `/api/stream/${id}/sub0.vtt` : null,
  });
});

app.get('/api/stream/:id/:file', (req: Request, res: Response) => {
  const id = String(req.params.id || '');
  const file = String(req.params.file || '');
  if (!/^[a-f0-9]{16}$/.test(id) || !/^[a-zA-Z0-9_-]+\.(m3u8|ts|vtt)$/.test(file)) {
    res.status(400).end();
    return;
  }
  const session = hlsSessions.get(id);
  if (!session) {
    res.status(404).end();
    return;
  }
  session.lastAccess = Date.now();
  const fullPath = path.join(session.dir, file);
  const resolved = path.resolve(fullPath);
  if (!resolved.startsWith(path.resolve(session.dir) + path.sep) || !fs.existsSync(resolved)) {
    res.status(404).end();
    return;
  }
  if (file.endsWith('.m3u8')) {
    res.setHeader('Content-Type', 'application/vnd.apple.mpegurl');
    res.setHeader('Cache-Control', 'no-store');
  } else if (file.endsWith('.ts')) {
    res.setHeader('Content-Type', 'video/mp2t');
    res.setHeader('Cache-Control', 'public, max-age=300');
  } else {
    res.setHeader('Content-Type', 'text/vtt; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
  }
  fs.createReadStream(resolved).pipe(res);
});

async function startServer(): Promise<void> {
  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get(/^(?!\/api\/).*/, (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Ava Media server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
