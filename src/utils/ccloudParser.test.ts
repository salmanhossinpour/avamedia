import test from 'node:test';
import assert from 'node:assert/strict';
import {
  mapCCloudPosterToMediaItem,
  mapCCloudSeasons,
  normalizeCCloudSources,
  parseCCloudDescription,
  proxyUpstreamImage,
} from './ccloudParser';

test('parseCCloudDescription extracts Persian title, synopsis, cast, director, and sub/dub mode', () => {
  const sample = `نام اصلی:       Dragon Ball Z Bardock
امتیاز:  7.8/10
نام پارسی:      رقص اژدها بردوک
کارگردان:      Mitsuo Hashimoto
ستارگان:     Kazuyuki Sogabe , Masako Nozawa
زبان:  ژاپنی
رده سنی:  15
خلاصه فیلم:
بارداک علیه استاد توانا شورش می‌کند.
زیرنویس چسبیده پارسی`;

  const parsed = parseCCloudDescription(sample);
  assert.equal(parsed.persianTitle, 'رقص اژدها بردوک');
  assert.equal(parsed.director, 'Mitsuo Hashimoto');
  assert.deepEqual(parsed.cast, ['Kazuyuki Sogabe', 'Masako Nozawa']);
  assert.equal(parsed.language, 'ژاپنی');
  assert.equal(parsed.ageRating, '15+');
  assert.equal(parsed.languageMode, 'persian-sub');
  assert.match(parsed.synopsis, /بارداک/);
});

test('normalizeCCloudSources separates trailers and orders qualities descending', () => {
  const result = normalizeCCloudSources([
    { quality: 'تیزر', type: 'mp4', url: 'https://cdn.example.com/trailer.mp4' },
    { quality: '480 زیرنویس', type: 'mkv', url: 'https://cdn.example.com/480.mkv' },
    { quality: '1080 دوبله', type: 'mkv', url: 'https://cdn.example.com/1080.mkv' },
  ]);

  assert.equal(result.trailerUrl, 'https://cdn.example.com/trailer.mp4');
  assert.equal(result.sources.length, 2);
  assert.equal(result.sources[0].quality, '1080p');
  assert.equal(result.sources[0].format, 'MKV');
  assert.equal(result.sources[1].quality, '480p');
});

test('proxyUpstreamImage encodes safe HTTP/HTTPS image URLs and rejects javascript URLs', () => {
  assert.equal(
    proxyUpstreamImage('https://server-hi-speed-iran.info/a.jpg'),
    '/api/ccloud/image?url=https%3A%2F%2Fserver-hi-speed-iran.info%2Fa.jpg'
  );
  assert.equal(proxyUpstreamImage('javascript:alert(1)'), undefined);
  assert.equal(proxyUpstreamImage(''), undefined);
});

test('mapCCloudPosterToMediaItem and mapCCloudSeasons normalize movie and series payloads', () => {
  const movie = mapCCloudPosterToMediaItem({
    id: 101,
    type: 'movie',
    title: 'Sample Film',
    description: 'نام پارسی: فیلم نمونه\nدوبله فارسی\nخلاصه فیلم:\nداستان کوتاه',
    year: 2026,
    imdb: 8.2,
    duration: '110 min',
    genres: [{ id: 1, title: 'درام' }],
    country: [{ id: 2, title: 'ایران' }],
    image: 'https://server-hi-speed-iran.info/poster.jpg',
    sources: [{ quality: '720 دوبله', type: 'mp4', url: 'https://cdn.example.com/m.mp4' }],
  });

  assert.equal(movie.id, 'ccloud-m-101');
  assert.equal(movie.title, 'فیلم نمونه');
  assert.equal(movie.languageMode, 'persian-dub');
  assert.equal(movie.durationLabel, '110 دقیقه');
  assert.equal(movie.sources?.length, 1);

  const seasons = mapCCloudSeasons(
    [
      {
        id: 10,
        title: 'فصل اول',
        episodes: [
          {
            id: 200,
            title: 'قسمت 1',
            duration: '50 min',
            sources: [{ quality: '1080', type: 'mkv', url: 'https://cdn.example.com/e1.mkv' }],
          },
        ],
      },
    ],
    2026
  );

  assert.equal(seasons.length, 1);
  assert.equal(seasons[0].episodes[0].durationMinutes, 50);
  assert.equal(seasons[0].episodes[0].sources[0].quality, '1080p');
});
