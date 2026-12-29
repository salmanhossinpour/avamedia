import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildExternalPlayerLink,
  buildSubtitleCss,
  calculateProgressPercent,
  filterAndSortCatalog,
  findActiveCue,
  formatDuration,
  isHlsUrl,
  isMixedContentUrl,
  isValidCatalogPayload,
  parseSubtitleText,
  searchCatalog,
  selectPreferredSource,
  toPersianDigits,
  validateStreamUrl,
} from './mediaLogic';
import type { MediaItem } from '../types/media';

const SAMPLE_ITEMS: MediaItem[] = [
  {
    id: 'm1',
    type: 'movie',
    title: 'رصدخانه شب',
    titleEn: 'Midnight Observatory',
    year: 2025,
    imdbRating: 8.6,
    durationLabel: '۱۱۸ دقیقه',
    genres: ['علمی-تخیلی', 'درام'],
    country: 'ایران',
    language: 'فارسی',
    languageMode: 'persian-dub',
    ageRating: '۱۵+',
    director: 'کیانوش مهرآرا',
    cast: ['آرش راد', 'سارا نوری'],
    synopsis: 'داستان یک معمار نجومی',
    posterTheme: { bgFrom: '#111', bgVia: '#222', bgTo: '#333', accent: '#E5A93C', motif: 'orbit' },
    isTrending: true,
    addedAt: '2026-02-01',
    sources: [
      { quality: '720p', url: 'https://example.com/720.mp4', sizeLabel: '700 MB', format: 'MP4' },
      { quality: '1080p', url: 'https://example.com/1080.mp4', sizeLabel: '1.4 GB', format: 'MP4' },
    ],
  },
  {
    id: 's1',
    type: 'series',
    title: 'مه خزر',
    titleEn: 'Caspian Fog',
    year: 2024,
    imdbRating: 8.1,
    durationLabel: '۲ فصل',
    genres: ['معمایی', 'هیجان‌انگیز'],
    country: 'نروژ',
    language: 'انگلیسی',
    languageMode: 'persian-sub',
    ageRating: '۱۶+',
    director: 'هنریک سال',
    cast: ['نیما فرهاد', 'النا کریمی'],
    synopsis: 'یک معمای ساحلی',
    posterTheme: { bgFrom: '#111', bgVia: '#222', bgTo: '#333', accent: '#38BDF8', motif: 'waves' },
    isTrending: false,
    addedAt: '2026-03-10',
  },
];

test('toPersianDigits converts ASCII digits to Persian numerals', () => {
  assert.equal(toPersianDigits('2026 / 8.7'), '۲۰۲۶ / ۸.۷');
});

test('formatDuration handles minutes and hours cleanly', () => {
  assert.equal(formatDuration(0), '00:00');
  assert.equal(formatDuration(125), '02:05');
  assert.equal(formatDuration(3665), '01:01:05');
  assert.equal(formatDuration(-5), '00:00');
});

test('calculateProgressPercent clamps between 0 and 100', () => {
  assert.equal(calculateProgressPercent(30, 120), 25);
  assert.equal(calculateProgressPercent(200, 100), 100);
  assert.equal(calculateProgressPercent(10, 0), 0);
});

test('parseSubtitleText parses both WebVTT and SRT formats accurately', () => {
  const srt = `1
00:00:01,000 --> 00:00:04,500
سلام به آوا مدیا خوش آمدید

2
00:00:06,200 --> 00:00:09,000
این یک <i>زیرنویس آزمایشی</i> است`;

  const cues = parseSubtitleText(srt);
  assert.equal(cues.length, 2);
  assert.equal(cues[0].start, 1);
  assert.equal(cues[0].end, 4.5);
  assert.equal(cues[0].text, 'سلام به آوا مدیا خوش آمدید');
  assert.equal(cues[1].text, 'این یک زیرنویس آزمایشی است');

  const vtt = `WEBVTT

00:01.000 --> 00:03.000 align:center
Welcome to Ava Media`;
  const vttCues = parseSubtitleText(vtt);
  assert.equal(vttCues.length, 1);
  assert.equal(vttCues[0].start, 1);
  assert.equal(vttCues[0].end, 3);
  assert.equal(findActiveCue(vttCues, 2)?.text, 'Welcome to Ava Media');
  assert.equal(findActiveCue(vttCues, 4), null);
});

test('buildSubtitleCss computes opacity, border, and font size constraints', () => {
  const css = buildSubtitleCss({
    fontSize: 40,
    textColor: '#FDE047',
    backgroundOpacity: 80,
    borderStyle: 'outline',
    verticalOffset: 20,
  });
  assert.equal(css.fontSize, '34px');
  assert.equal(css.color, '#FDE047');
  assert.equal(css.backgroundColor, 'rgba(8, 10, 14, 0.80)');
  assert.notEqual(css.textShadow, 'none');
});

test('searchCatalog handles Arabic/Persian character normalization and English titles', () => {
  assert.equal(searchCatalog(SAMPLE_ITEMS, 'رصدخانه').length, 1);
  assert.equal(searchCatalog(SAMPLE_ITEMS, 'caspian').length, 1);
  assert.equal(searchCatalog(SAMPLE_ITEMS, 'كیانوش').length, 1);
  assert.equal(searchCatalog(SAMPLE_ITEMS, 'ناموجود').length, 0);
});

test('filterAndSortCatalog filters by type, genre, minRating and sorts properly', () => {
  const filtered = filterAndSortCatalog(
    SAMPLE_ITEMS,
    { type: 'movie', genre: 'درام', country: 'all', languageMode: 'all', minRating: 8, query: '' },
    'rating'
  );
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].id, 'm1');

  const newest = filterAndSortCatalog(
    SAMPLE_ITEMS,
    { type: 'all', genre: 'all', country: 'all', languageMode: 'all', minRating: 0, query: '' },
    'newest'
  );
  assert.equal(newest[0].id, 's1');
});

test('validateStreamUrl rejects unsafe schemes and detects HLS', () => {
  assert.equal(validateStreamUrl('https://cdn.example.com/video.mp4').valid, true);
  assert.equal(validateStreamUrl('javascript:alert(1)').valid, false);
  assert.equal(validateStreamUrl('').valid, false);
  assert.equal(isHlsUrl('https://cdn.example.com/master.m3u8?token=abc'), true);
  assert.equal(isHlsUrl('https://cdn.example.com/movie.mp4'), false);
});

test('buildExternalPlayerLink creates VLC, PotPlayer, MX Player, and ADM links', () => {
  assert.equal(
    buildExternalPlayerLink('https://example.com/v.mp4', 'vlc'),
    'vlc://https://example.com/v.mp4'
  );
  assert.equal(
    buildExternalPlayerLink('https://example.com/v.mp4', 'potplayer'),
    'potplayer://https://example.com/v.mp4'
  );
  assert.equal(
    buildExternalPlayerLink('https://example.com/v.mp4', 'mxplayer'),
    'intent:https://example.com/v.mp4#Intent;package=com.mxtech.videoplayer.ad;type=video/*;end'
  );
  assert.equal(
    buildExternalPlayerLink('https://example.com/v.mp4', 'adm'),
    'intent:https://example.com/v.mp4#Intent;package=com.dv.adm;end'
  );
});

test('isMixedContentUrl detects http video URLs on https pages', () => {
  assert.equal(isMixedContentUrl('http://cdn.example.com/a.mkv', 'https:'), true);
  assert.equal(isMixedContentUrl('https://cdn.example.com/a.mkv', 'https:'), false);
  assert.equal(isMixedContentUrl('http://cdn.example.com/a.mkv', 'http:'), false);
  assert.equal(isMixedContentUrl('invalid-url', 'https:'), false);
});

test('selectPreferredSource selects matching quality or falls back', () => {
  const sources = SAMPLE_ITEMS[0].sources!;
  assert.equal(selectPreferredSource(sources, '1080p')?.quality, '1080p');
  assert.equal(selectPreferredSource(sources, '480p')?.quality, '720p');
  assert.equal(selectPreferredSource([], '1080p'), null);
});

test('isValidCatalogPayload verifies imported JSON schema', () => {
  assert.equal(isValidCatalogPayload(SAMPLE_ITEMS), true);
  assert.equal(isValidCatalogPayload([]), false);
  assert.equal(isValidCatalogPayload([{ foo: 'bar' }]), false);
});
