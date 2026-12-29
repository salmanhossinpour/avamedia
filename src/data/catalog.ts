import type { MediaItem, MediaSource, SubtitleTrack } from '../types/media';

const OPEN_STREAMS = {
  tears: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/TearsOfSteel.mp4',
  sintel: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/Sintel.mp4',
  bunny: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
  elephants: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4',
  blazes: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4',
  escapes: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4',
  fun: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerFun.mp4',
  joyrides: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyrides.mp4',
  meltdowns: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerMeltdowns.mp4',
  subaru: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/SubaruOutbackOnStreetAndDirt.mp4',
};

function makeSources(primaryUrl: string, altUrl: string, baseGb = 1.4): MediaSource[] {
  return [
    {
      quality: '1080p',
      url: primaryUrl,
      sizeLabel: `${baseGb.toFixed(1)} GB`,
      format: 'MP4',
    },
    {
      quality: '720p',
      url: altUrl,
      sizeLabel: `${Math.round(baseGb * 540)} MB`,
      format: 'MP4',
    },
    {
      quality: '480p',
      url: primaryUrl,
      sizeLabel: `${Math.round(baseGb * 280)} MB`,
      format: 'MP4',
    },
  ];
}

function makeSubtitles(persianLines: string[], englishLines: string[]): SubtitleTrack[] {
  const step = 6;
  return [
    {
      id: 'sub-fa',
      label: 'زیرنویس فارسی',
      lang: 'fa',
      cues: persianLines.map((text, idx) => ({
        start: 1 + idx * step,
        end: 1 + idx * step + 5,
        text,
      })),
    },
    {
      id: 'sub-en',
      label: 'English',
      lang: 'en',
      cues: englishLines.map((text, idx) => ({
        start: 1 + idx * step,
        end: 1 + idx * step + 5,
        text,
      })),
    },
  ];
}

export const INITIAL_CATALOG: MediaItem[] = [
  {
    id: 'midnight-observatory',
    type: 'movie',
    title: 'رصدخانه شب',
    titleEn: 'Midnight Observatory',
    year: 2026,
    imdbRating: 8.7,
    durationLabel: '۱۲۴ دقیقه',
    genres: ['علمی-تخیلی', 'درام', 'معمایی'],
    country: 'ایران',
    language: 'فارسی',
    languageMode: 'persian-dub',
    ageRating: '۱۵+',
    director: 'کیانوش مهرآرا',
    cast: ['آرش راد', 'مهسا تهرانی', 'بهرام افشاری', 'نیلوفر شایگان'],
    synopsis:
      'پس از کشف یک سیگنال تکرارشونده از فراسوی منظومه خورشیدی، معمار و اخترشناس یک رصدخانه کوهستانی در شبی مه‌آلود متوجه می‌شود این پیام نه از آینده، بلکه از حافظه فراموش‌شده زمین مخابره شده است.',
    posterUrl: './src/assets/images/hero_observatory_night_1798532994107.jpg',
    backdropUrl: './src/assets/images/hero_observatory_night_1798532994107.jpg',
    posterTheme: {
      bgFrom: '#0F1B2D',
      bgVia: '#182A3E',
      bgTo: '#0B0D11',
      accent: '#E5A93C',
      motif: 'orbit',
    },
    isFeatured: true,
    isTrending: true,
    addedAt: '2026-12-20',
    sources: makeSources(OPEN_STREAMS.tears, OPEN_STREAMS.sintel, 1.8),
    subtitles: makeSubtitles(
      [
        'امشب مه همه دره را پوشانده، اما آسمان بالای گنبد کاملاً صاف است.',
        'این سیگنال هر چهل‌ویک ثانیه بدون کوچک‌ترین خطا تکرار می‌شود.',
        'اگر اشتباه نکنم، این مختصات به رصدخانه خودمان اشاره دارد.',
        'باید قبل از طلوع خورشید منبع ارسال را پیدا کنیم.',
        'در تنظیمات آوا مدیا می‌توانید اندازه، رنگ و پس‌زمینه زیرنویس را تغییر دهید.',
      ],
      [
        'The fog covers the entire valley tonight, yet the sky above the dome is clear.',
        'This signal repeats every forty-one seconds without a single deviation.',
        'If I am right, these coordinates point directly back to our own observatory.',
        'We have to locate the transmission source before sunrise.',
        'Customize subtitle size, color, and backdrop anytime in Ava Media settings.',
      ]
    ),
    trailerUrl: OPEN_STREAMS.blazes,
  },
  {
    id: 'desert-horizon',
    type: 'movie',
    title: 'جاده کویر',
    titleEn: 'The Desert Horizon',
    year: 2025,
    imdbRating: 8.4,
    durationLabel: '۱۰۹ دقیقه',
    genres: ['درام', 'ماجراجویی'],
    country: 'ایران',
    language: 'فارسی',
    languageMode: 'original',
    ageRating: '۱۳+',
    director: 'سعید فرهادی',
    cast: ['پیمان کریمی', 'سارا نوری', 'فریدون بهرامی'],
    synopsis:
      'سفر جاده‌ای دو برادر در میان تنگه‌های طلایی و جاده‌های خلوت کویر مرکزی برای رساندن یک نامه قدیمی پیش از پایان تابستان؛ سفری که خاطرات ناگفته کودکی‌شان را زنده می‌کند.',
    posterUrl: './src/assets/images/poster_desert_horizon_1798532994650.jpg',
    backdropUrl: './src/assets/images/poster_desert_horizon_1798532994650.jpg',
    posterTheme: {
      bgFrom: '#4A2B18',
      bgVia: '#221C1D',
      bgTo: '#0F131A',
      accent: '#F59E0B',
      motif: 'horizon',
    },
    isTrending: true,
    addedAt: '2026-12-18',
    sources: makeSources(OPEN_STREAMS.subaru, OPEN_STREAMS.escapes, 1.3),
    subtitles: makeSubtitles(
      [
        'تا آخرین گردنه کویر فقط چهل کیلومتر دیگر باقی مانده است.',
        'پدر همیشه می‌گفت این جاده در غروب آفتاب زیباترین مسیر دنیاست.',
        'پاکت نامه را دست‌نخورده نگه داشته‌ای؟',
        'گاهی مقصد مهم نیست؛ مهم حرف‌هایی است که در راه زده می‌شود.',
      ],
      [
        'Only forty kilometers left to the final desert ridge.',
        'Father always said this road is the finest place on earth at dusk.',
        'Did you keep the envelope sealed all these years?',
        'Sometimes the destination matters less than what is spoken along the way.',
      ]
    ),
  },
  {
    id: 'caspian-fog',
    type: 'series',
    title: 'مه خزر',
    titleEn: 'Caspian Fog',
    year: 2025,
    imdbRating: 8.8,
    durationLabel: '۲ فصل · ۶ قسمت',
    genres: ['معمایی', 'هیجان‌انگیز', 'جنایی'],
    country: 'نروژ',
    language: 'انگلیسی',
    languageMode: 'persian-sub',
    ageRating: '۱۶+',
    director: 'هنریک سال',
    cast: ['النا رادمهر', 'توماس برگر', 'امیر صابری', 'مایا لیند'],
    synopsis:
      'وقتی یک کشتی تحقیقاتی متروکه در مه غلیظ صبحگاهی کنار یک فانوس دریایی قدیمی پیدا می‌شود، یک بازرس ساحلی مجبور به بازگشایی پرونده‌ای می‌شود که بیست سال پیش مختومه شده بود.',
    posterUrl: './src/assets/images/poster_caspian_noir_1798532994722.jpg',
    backdropUrl: './src/assets/images/poster_caspian_noir_1798532994722.jpg',
    posterTheme: {
      bgFrom: '#1C2A2E',
      bgVia: '#111A1E',
      bgTo: '#090D10',
      accent: '#7DD3C0',
      motif: 'waves',
    },
    isTrending: true,
    status: 'در حال پخش',
    addedAt: '2026-12-22',
    seasons: [
      {
        number: 1,
        title: 'فصل اول — ساحل سکوت',
        year: 2025,
        episodes: [
          {
            id: 'cf-s1e1',
            number: 1,
            title: 'اسکله مه‌آلود',
            titleEn: 'The Fog Pier',
            durationMinutes: 52,
            synopsis: 'در سپیده‌دمی بارانی، صدای بوق یک کشتی قدیمی ساکنان بندر را بیدار می‌کند اما هیچ سرنشینی روی عرشه نیست.',
            sources: makeSources(OPEN_STREAMS.sintel, OPEN_STREAMS.bunny, 0.9),
            subtitles: makeSubtitles(
              [
                'چراغ فانوس درست ساعت چهار صبح خاموش شد.',
                'روی دفتر ثبت سفر، آخرین یادداشت مربوط به سال ۲۰۰۵ است.',
                'هیچ‌کس بدون مجوز نباید به انتهای اسکله نزدیک شود.',
              ],
              [
                'The lighthouse beacon went dark right at four in the morning.',
                'The last entry in the captain’s log dates back to 2005.',
                'Nobody is allowed near the end of the pier without clearance.',
              ]
            ),
          },
          {
            id: 'cf-s1e2',
            number: 2,
            title: 'چراغ کهربایی',
            titleEn: 'Amber Beacon',
            durationMinutes: 49,
            synopsis: 'بازرس با پیدا کردن یک دوربین فیلمبرداری قدیمی، متوجه حضور فردی ناشناس در شب حادثه می‌شود.',
            sources: makeSources(OPEN_STREAMS.elephants, OPEN_STREAMS.tears, 0.85),
            subtitles: makeSubtitles(
              [
                'این نگاتیو هنوز سالم است؛ باید امشب چاپش کنیم.',
                'چهره کسی که کنار پنجره ایستاده برایم آشناست.',
                'زمان ما رو به اتمام است.',
              ],
              [
                'This film roll is still intact; we need to develop it tonight.',
                'The silhouette by the window looks terribly familiar.',
                'We are running out of time.',
              ]
            ),
          },
          {
            id: 'cf-s1e3',
            number: 3,
            title: 'پایان جذر',
            titleEn: 'Low Tide',
            durationMinutes: 56,
            synopsis: 'با فرونشستن آب دریا، راز دفن‌شده زیر اسکله چوبی سرانجام نمایان می‌شود.',
            sources: makeSources(OPEN_STREAMS.escapes, OPEN_STREAMS.joyrides, 0.95),
            subtitles: makeSubtitles(
              [
                'همه شواهد از همین نقطه شروع شده‌اند.',
                'این پرونده هرگز قرار نبود بسته شود.',
              ],
              [
                'Every piece of evidence started right at this spot.',
                'This case was never meant to be closed.',
              ]
            ),
          },
        ],
      },
      {
        number: 2,
        title: 'فصل دوم — بازگشت امواج',
        year: 2026,
        episodes: [
          {
            id: 'cf-s2e1',
            number: 1,
            title: 'صدای زنگ بندر',
            titleEn: 'Harbor Bell',
            durationMinutes: 54,
            synopsis: 'یک سال پس از وقایع فصل اول، پیامی رمزگذاری‌شده از ایستگاه هواشناسی شمالی دریافت می‌شود.',
            sources: makeSources(OPEN_STREAMS.tears, OPEN_STREAMS.escapes, 1.0),
            subtitles: makeSubtitles(
              [
                'فکر می‌کردیم دریا رازها را نگه می‌دارد.',
                'فرستنده شمالی دوباره فعال شده است.',
              ],
              [
                'We thought the sea keeps its secrets forever.',
                'The northern transmitter just came back online.',
              ]
            ),
          },
          {
            id: 'cf-s2e2',
            number: 2,
            title: 'نقشه بی‌نام',
            titleEn: 'Unnamed Chart',
            durationMinutes: 51,
            synopsis: 'یک نقشه دریایی قدیمی مسیر جزیره‌ای را نشان می‌دهد که در هیچ اطلس مدرنی ثبت نشده است.',
            sources: makeSources(OPEN_STREAMS.bunny, OPEN_STREAMS.sintel, 0.9),
            subtitles: makeSubtitles(
              [
                'این نقطه فقط در مه کامل دیده می‌شود.',
                'مراقب جریان‌های عمقی شمال باش.',
              ],
              [
                'This ridge only appears in dense fog.',
                'Watch out for the northern undercurrents.',
              ]
            ),
          },
          {
            id: 'cf-s2e3',
            number: 3,
            title: 'سپیده‌دم شمالی',
            titleEn: 'Northern Dawn',
            durationMinutes: 58,
            synopsis: 'مواجهه نهایی در طبقه بالای فانوس دریایی حقیقت را برای همیشه آشکار می‌کند.',
            sources: makeSources(OPEN_STREAMS.meltdowns, OPEN_STREAMS.blazes, 1.1),
            subtitles: makeSubtitles(
              [
                'حالا نوبت توست که حقیقت را انتخاب کنی.',
                'سپیده‌دم نزدیک است.',
              ],
              [
                'Now it is your turn to choose the truth.',
                'Dawn is finally breaking.',
              ]
            ),
          },
        ],
      },
    ],
  },
  {
    id: 'clockwork-alley',
    type: 'movie',
    title: 'کوچه ساعت',
    titleEn: 'Clockwork Alley',
    year: 2026,
    imdbRating: 8.5,
    durationLabel: '۱۳۱ دقیقه',
    genres: ['معمایی', 'جنایی', 'هیجان‌انگیز'],
    country: 'ایران',
    language: 'فارسی',
    languageMode: 'persian-dub',
    ageRating: '۱۶+',
    director: 'مرتضی هدایتی',
    cast: ['حامد شریفی', 'ترلان کاظمی', 'رضا قاسمی'],
    synopsis:
      'در یک شب بارانی در دالان‌های تاریخی بازار، کارآگاه قدیمی که تنها یک هفته تا بازنشستگی فاصله دارد، به دنبال یک ساعت‌ساز مرموز می‌گردد که زمان تمام ساعت‌های شهر را متوقف کرده است.',
    posterUrl: './src/assets/images/poster_clockwork_alley_1798532995776.jpg',
    backdropUrl: './src/assets/images/poster_clockwork_alley_1798532995776.jpg',
    posterTheme: {
      bgFrom: '#1C2230',
      bgVia: '#151519',
      bgTo: '#0A0B0F',
      accent: '#E0A458',
      motif: 'arch',
    },
    isTrending: true,
    addedAt: '2026-12-25',
    sources: makeSources(OPEN_STREAMS.elephants, OPEN_STREAMS.tears, 1.6),
    subtitles: makeSubtitles(
      [
        'در این بازار هر طاقی هزار خاطره پنهان دارد.',
        'تمام ساعت‌ها درست سر ساعت یازده از کار افتاده‌اند.',
        'باران امشب تمام ردپاها را خواهد شست.',
      ],
      [
        'Every arch in this bazaar hides a thousand unspoken memories.',
        'Every clock in the district stopped at precisely eleven.',
        'Tonight’s rain will wash away the remaining tracks.',
      ]
    ),
  },
  {
    id: 'stellar-voyage',
    type: 'series',
    title: 'مدار صفر',
    titleEn: 'Zero Orbit',
    year: 2026,
    imdbRating: 8.9,
    durationLabel: '۲ فصل · ۶ قسمت',
    genres: ['علمی-تخیلی', 'ماجراجویی', 'درام'],
    country: 'آمریکا',
    language: 'انگلیسی',
    languageMode: 'persian-dub',
    ageRating: '۱۳+',
    director: 'کلارا بنس',
    cast: ['دیوید لارسن', 'مینا فرهادی', 'الکس چن', 'رزا مارتینز'],
    synopsis:
      'خدمه یک سفینه اکتشافی در مدار یک سیاره یخی حلقه‌دار، پس از قطع کامل ارتباط با زمین باید با استفاده از منابع محدود خود مسیر بازگشت را طراحی کنند.',
    posterUrl: './src/assets/images/poster_stellar_voyage_1798532995789.jpg',
    backdropUrl: './src/assets/images/poster_stellar_voyage_1798532995789.jpg',
    posterTheme: {
      bgFrom: '#0C1118',
      bgVia: '#151B24',
      bgTo: '#090A0D',
      accent: '#F6C453',
      motif: 'orbit',
    },
    isTrending: true,
    status: 'در حال پخش',
    addedAt: '2026-12-27',
    seasons: [
      {
        number: 1,
        title: 'فصل اول — افق یخی',
        year: 2026,
        episodes: [
          {
            id: 'sv-s1e1',
            number: 1,
            title: 'سایه حلقه',
            titleEn: 'Ring Shadow',
            durationMinutes: 48,
            synopsis: 'ورود سفینه به مدار نزدیک سیاره حلقه‌دار با نوسان غیرمنتظره میدان مغناطیسی همراه می‌شود.',
            sources: makeSources(OPEN_STREAMS.tears, OPEN_STREAMS.sintel, 1.2),
            subtitles: makeSubtitles(
              [
                'موتورهای فرعی را روی حالت پایدار تنظیم کنید.',
                'طلوع خورشید پشت حلقه یخی بی‌نظیر است.',
                'ارتباط با پایگاه زمین تا دوازده دقیقه دیگر قطع می‌شود.',
              ],
              [
                'Lock auxiliary thrusters onto orbital stabilization mode.',
                'Sunrise behind the ice rings is extraordinary.',
                'Ground contact with Earth drops in twelve minutes.',
              ]
            ),
          },
          {
            id: 'sv-s1e2',
            number: 2,
            title: 'تکانه دوم',
            titleEn: 'Second Burn',
            durationMinutes: 50,
            synopsis: 'تیم مهندسی برای حفظ مدار مجبور به انجام یک مانور پرریسک در سمت تاریک سیاره می‌شود.',
            sources: makeSources(OPEN_STREAMS.blazes, OPEN_STREAMS.fun, 1.1),
            subtitles: makeSubtitles(
              [
                'سوخت فقط برای یک مانور اصلاحی دیگر کافی است.',
                'همه کمربندها را محکم ببندید.',
              ],
              [
                'We have fuel for exactly one more correction burn.',
                'Straps locked, brace for acceleration.',
              ]
            ),
          },
          {
            id: 'sv-s1e3',
            number: 3,
            title: 'سیگنال بازگشت',
            titleEn: 'Return Echo',
            durationMinutes: 53,
            synopsis: 'پژواک ضعیفی از ماهواره قدیمی در مدار بیرونی امیدی تازه به خدمه می‌دهد.',
            sources: makeSources(OPEN_STREAMS.joyrides, OPEN_STREAMS.subaru, 1.15),
            subtitles: makeSubtitles(
              [
                'آنتن ثانویه یک پالس منظم دریافت کرده است.',
                'هنوز راهی برای برگشت وجود دارد.',
              ],
              [
                'The secondary dish just caught a steady pulse.',
                'There is still a way home.',
              ]
            ),
          },
        ],
      },
      {
        number: 2,
        title: 'فصل دوم — مدار تازه',
        year: 2026,
        episodes: [
          {
            id: 'sv-s2e1',
            number: 1,
            title: 'دروازه نوری',
            titleEn: 'Light Gate',
            durationMinutes: 55,
            synopsis: 'فصل جدید با رسیدن دومین مأموریت نجات و کشف سازه‌ای عجیب زیر یخ‌ها آغاز می‌شود.',
            sources: makeSources(OPEN_STREAMS.sintel, OPEN_STREAMS.tears, 1.3),
            subtitles: makeSubtitles(
              [
                'سیگنال نجات بالاخره روی رادار ظاهر شد.',
                'برای ورود به فاز جدید آماده باشید.',
              ],
              [
                'The rescue beacon finally lit up the scope.',
                'Prepare for the next orbital phase.',
              ]
            ),
          },
        ],
      },
    ],
  },
  {
    id: 'alpine-symphony',
    type: 'movie',
    title: 'سمفونی آلپ',
    titleEn: 'Alpine Symphony',
    year: 2024,
    imdbRating: 8.2,
    durationLabel: '۱۱۴ دقیقه',
    genres: ['درام', 'عاشقانه'],
    country: 'فرانسه',
    language: 'فرانسوی',
    languageMode: 'persian-sub',
    ageRating: '۱۲+',
    director: 'لوران دوپونت',
    cast: ['کلر مارتن', 'مارک وینر', 'سوفی بلان'],
    synopsis:
      'یک نوازنده ویولنسل برای آماده کردن آخرین کنسرت عمرش به تالاری چوبی در دل کوهستان‌های برفی آلپ می‌رود و آنجا با شاگرد قدیمی خود روبه‌رو می‌شود.',
    posterUrl: './src/assets/images/poster_alpine_symphony_1798532996433.jpg',
    backdropUrl: './src/assets/images/poster_alpine_symphony_1798532996433.jpg',
    posterTheme: {
      bgFrom: '#2C231A',
      bgVia: '#1F2429',
      bgTo: '#0F1115',
      accent: '#D4A373',
      motif: 'cinema',
    },
    isTrending: false,
    addedAt: '2026-11-30',
    sources: makeSources(OPEN_STREAMS.bunny, OPEN_STREAMS.escapes, 1.25),
    subtitles: makeSubtitles(
      [
        'صدای این تالار در زمستان کاملاً متفاوت است.',
        'بیایید بخش دوم را یک‌بار دیگر با آرامش بیشتری بنوازیم.',
        'موسیقی همیشه همان جایی می‌ماند که کلمات تمام می‌شوند.',
      ],
      [
        'The acoustics of this hall feel entirely different in winter.',
        'Let us take the second movement once more, a little softer.',
        'Music always begins where words quietly end.',
      ]
    ),
  },
  {
    id: 'silent-crossing',
    type: 'movie',
    title: 'گذر خاموش',
    titleEn: 'Silent Crossing',
    year: 2025,
    imdbRating: 7.9,
    durationLabel: '۱۰۳ دقیقه',
    genres: ['درام', 'ماجراجویی'],
    country: 'ژاپن',
    language: 'ژاپنی',
    languageMode: 'persian-sub',
    ageRating: '۱۳+',
    director: 'کنجی تاکاهاشی',
    cast: ['هاروکا ساتو', 'کن نیشیدا'],
    synopsis:
      'پس از تعطیلی یک خط قطار محلی در کوهستان‌های مه‌آلود، آخرین سوزن‌بان ایستگاه سفری آرام برای تحویل کلیدهای ایستگاه آغاز می‌کند.',
    posterTheme: {
      bgFrom: '#16262E',
      bgVia: '#22333B',
      bgTo: '#0B1014',
      accent: '#64B5F6',
      motif: 'horizon',
    },
    isTrending: false,
    addedAt: '2026-11-24',
    sources: makeSources(OPEN_STREAMS.escapes, OPEN_STREAMS.fun, 1.1),
    subtitles: makeSubtitles(
      [
        'آخرین قطار ساعت پنج از اینجا عبور می‌کند.',
        'برف روی ریل‌ها همه چیز را ساکت کرده است.',
      ],
      [
        'The last train passes through here at five.',
        'Snow on the rails has hushed the entire valley.',
      ]
    ),
  },
  {
    id: 'paper-shadow',
    type: 'movie',
    title: 'سایه کاغذی',
    titleEn: 'Paper Shadow',
    year: 2026,
    imdbRating: 8.0,
    durationLabel: '۹۸ دقیقه',
    genres: ['معمایی', 'جنایی'],
    country: 'آلمان',
    language: 'آلمانی',
    languageMode: 'persian-dub',
    ageRating: '۱۵+',
    director: 'فلوریان واگنر',
    cast: ['لوکاس میر', 'آنا اشمیت'],
    synopsis:
      'یک مرمت‌گر کتاب‌های خطی میان صفحات کتابی قرن نوزدهمی، نقشه دزدی از یک موزه بزرگ را کشف می‌کند که دقیقاً برای همین هفته برنامه‌ریزی شده است.',
    posterTheme: {
      bgFrom: '#23192D',
      bgVia: '#1A1822',
      bgTo: '#0D0C10',
      accent: '#D4B483',
      motif: 'prism',
    },
    addedAt: '2026-12-05',
    sources: makeSources(OPEN_STREAMS.fun, OPEN_STREAMS.blazes, 1.2),
    subtitles: makeSubtitles(
      [
        'این جوهر تنها زیر نور مستقیم دیده می‌شود.',
        'صفحه چهل‌وهفت کنده شده است.',
      ],
      [
        'This ink only reveals itself under direct angle light.',
        'Page forty-seven has been cleanly torn out.',
      ]
    ),
  },
  {
    id: 'northern-winds',
    type: 'movie',
    title: 'بادهای شمال',
    titleEn: 'Northern Winds',
    year: 2024,
    imdbRating: 7.8,
    durationLabel: '۹۵ دقیقه',
    genres: ['مستند', 'ماجراجویی'],
    country: 'ایسلند',
    language: 'انگلیسی',
    languageMode: 'persian-sub',
    ageRating: 'همه سنین',
    director: 'سیگورد هانسون',
    cast: ['اریک بولدسون'],
    synopsis:
      'روایت تصویری خیره‌کننده از گروهی عکاس طبیعت که یک زمستان کامل را در مرز یخچال‌های طبیعی و آتشفشان‌های خاموش سپری می‌کنند.',
    posterTheme: {
      bgFrom: '#0F2B26',
      bgVia: '#163530',
      bgTo: '#081211',
      accent: '#34D399',
      motif: 'forest',
    },
    addedAt: '2026-10-18',
    sources: makeSources(OPEN_STREAMS.subaru, OPEN_STREAMS.bunny, 1.45),
    subtitles: makeSubtitles(
      [
        'سرعت باد امشب از نود کیلومتر گذشته است.',
        'در سکوت یخچال‌ها حتی صدای نفس کشیدن هم طنین دارد.',
      ],
      [
        'Wind speed crossed ninety kilometers an hour tonight.',
        'Inside the glacier silence, even a breath echoes.',
      ]
    ),
  },
  {
    id: 'station-seven',
    type: 'series',
    title: 'ایستگاه هفتم',
    titleEn: 'Station Seven',
    year: 2025,
    imdbRating: 8.3,
    durationLabel: '۲ فصل · ۴ قسمت',
    genres: ['علمی-تخیلی', 'هیجان‌انگیز'],
    country: 'آمریکا',
    language: 'انگلیسی',
    languageMode: 'persian-dub',
    ageRating: '۱۵+',
    director: 'نیتن گودمن',
    cast: ['سوفیا رز', 'جیکوب هیل', 'پریسا احمدی'],
    synopsis:
      'در یک ایستگاه تحقیقاتی زیرزمینی، مهندسان کشف می‌کنند ساعت‌های آزمایشگاه هر شب چند ثانیه به عقب برمی‌گردند.',
    posterTheme: {
      bgFrom: '#171E34',
      bgVia: '#121520',
      bgTo: '#0A0B10',
      accent: '#38BDF8',
      motif: 'prism',
    },
    status: 'تکمیل شده',
    addedAt: '2026-12-09',
    seasons: [
      {
        number: 1,
        title: 'فصل اول — ناهماهنگی',
        year: 2025,
        episodes: [
          {
            id: 's7-s1e1',
            number: 1,
            title: 'هفت ثانیه',
            titleEn: 'Seven Seconds',
            durationMinutes: 46,
            synopsis: 'نخستین اختلاف زمانی میان دو سرور اتمی ثبت می‌شود.',
            sources: makeSources(OPEN_STREAMS.meltdowns, OPEN_STREAMS.tears, 0.9),
            subtitles: makeSubtitles(
              ['ساعت اتمی نباید حتی یک میلی‌ثانیه خطا داشته باشد.', 'دوباره آزمایش را تکرار کنید.'],
              ['An atomic clock cannot drift by even a millisecond.', 'Run the calibration once more.']
            ),
          },
          {
            id: 's7-s1e2',
            number: 2,
            title: 'اتاق بسته',
            titleEn: 'Sealed Room',
            durationMinutes: 44,
            synopsis: 'درهای بخش هفتم برای جلوگیری از نشت داده قفل می‌شوند.',
            sources: makeSources(OPEN_STREAMS.blazes, OPEN_STREAMS.escapes, 0.85),
            subtitles: makeSubtitles(
              ['سیستم امنیتی دسترسی را محدود کرده است.', 'کد دستی داخل دفترچه قدیمی است.'],
              ['Security lockdown has restricted access.', 'The manual override is in the old binder.']
            ),
          },
        ],
      },
      {
        number: 2,
        title: 'فصل دوم — بازتاب',
        year: 2026,
        episodes: [
          {
            id: 's7-s2e1',
            number: 1,
            title: 'صفر مطلق',
            titleEn: 'Absolute Zero',
            durationMinutes: 49,
            synopsis: 'آغاز دوباره آزمایش با پیامی غیرمنتظره از لایه پایین‌تر همراه است.',
            sources: makeSources(OPEN_STREAMS.sintel, OPEN_STREAMS.joyrides, 1.0),
            subtitles: makeSubtitles(
              ['این بار هیچ‌چیز مثل گذشته نخواهد بود.', 'مسیر تازه باز شده است.'],
              ['Nothing will remain the same this time.', 'The new channel is now open.']
            ),
          },
          {
            id: 's7-s2e2',
            number: 2,
            title: 'آغاز دوباره',
            titleEn: 'Reset',
            durationMinutes: 52,
            synopsis: 'تصمیم نهایی تیم درباره سرنوشت ایستگاه.',
            sources: makeSources(OPEN_STREAMS.joyrides, OPEN_STREAMS.fun, 1.0),
            subtitles: makeSubtitles(
              ['فقط یک شانس برای بازگرداندن تعادل داریم.', 'کلید را فشار بده.'],
              ['We have one single chance to restore balance.', 'Engage the relay now.']
            ),
          },
        ],
      },
    ],
  },
  {
    id: 'autumn-in-vienna',
    type: 'series',
    title: 'پاییز در وین',
    titleEn: 'Autumn in Vienna',
    year: 2024,
    imdbRating: 7.7,
    durationLabel: '۱ فصل · ۳ قسمت',
    genres: ['درام', 'عاشقانه'],
    country: 'اتریش',
    language: 'آلمانی',
    languageMode: 'persian-sub',
    ageRating: '۱۳+',
    director: 'ماری وایس',
    cast: ['هانا بائر', 'دنیل فیشر'],
    synopsis:
      'داستان دو نویسنده جوان که در یک کتابفروشی قدیمی در پاییز بارانی وین با هم آشنا می‌شوند و نامه‌نگاری‌هایشان زندگی هر دو را دگرگون می‌کند.',
    posterTheme: {
      bgFrom: '#3B1E1E',
      bgVia: '#26171A',
      bgTo: '#110D10',
      accent: '#FB7185',
      motif: 'arch',
    },
    status: 'تکمیل شده',
    addedAt: '2026-10-28',
    seasons: [
      {
        number: 1,
        title: 'فصل اول — برگ‌ریزان',
        year: 2024,
        episodes: [
          {
            id: 'av-s1e1',
            number: 1,
            title: 'کافه بارانی',
            titleEn: 'Rainy Café',
            durationMinutes: 42,
            synopsis: 'برخورد تصادفی دو دفترچه یادداشت در گوشه یک کتابفروشی دنج.',
            sources: makeSources(OPEN_STREAMS.bunny, OPEN_STREAMS.subaru, 0.75),
            subtitles: makeSubtitles(
              ['پاییز وین همیشه بهترین فصل برای نوشتن است.', 'فکر می‌کنم دفترچه من پیش شما مانده.'],
              ['Autumn in Vienna is always the finest season for writing.', 'I believe you took my notebook by mistake.']
            ),
          },
          {
            id: 'av-s1e2',
            number: 2,
            title: 'نامه دوم',
            titleEn: 'Second Letter',
            durationMinutes: 41,
            synopsis: 'دعوت به یک نمایشگاه عکاسی آغاز گفت‌وگویی عمیق‌تر می‌شود.',
            sources: makeSources(OPEN_STREAMS.escapes, OPEN_STREAMS.elephants, 0.75),
            subtitles: makeSubtitles(
              ['هر عکس یک جمله ناتمام دارد.', 'قرارمان ساعت شش کنار فواره.'],
              ['Every photograph carries an unfinished sentence.', 'Meet me at six by the fountain.']
            ),
          },
          {
            id: 'av-s1e3',
            number: 3,
            title: 'قطار شب',
            titleEn: 'Night Train',
            durationMinutes: 45,
            synopsis: 'در آستانه سفر، هر دو باید میان فاصله و ماندن انتخاب کنند.',
            sources: makeSources(OPEN_STREAMS.fun, OPEN_STREAMS.bunny, 0.8),
            subtitles: makeSubtitles(
              ['خداحافظی در ایستگاه قطار همیشه سخت است.', 'قول می‌دهم بنویسم.'],
              ['Goodbyes at train stations are never easy.', 'I promise to write.']
            ),
          },
        ],
      },
    ],
  },
  {
    id: 'red-line',
    type: 'series',
    title: 'خط قرمز',
    titleEn: 'Red Line',
    year: 2026,
    imdbRating: 8.1,
    durationLabel: '۱ فصل · ۳ قسمت',
    genres: ['اکشن', 'جنایی', 'هیجان‌انگیز'],
    country: 'ایران',
    language: 'فارسی',
    languageMode: 'original',
    ageRating: '۱۶+',
    director: 'بابک نادری',
    cast: ['فرهاد رضایی', 'شیوا کاظمی', 'مهدی سلطانی'],
    synopsis:
      'یک راننده امدادی که شب‌ها در شلوغ‌ترین مسیرهای شهر کار می‌کند، به طور ناخواسته شاهد انتقال یک بسته سری می‌شود و وارد تعقیب‌وگریزی پرشتاب تا سپیده‌دم می‌گردد.',
    posterTheme: {
      bgFrom: '#2F1117',
      bgVia: '#1A1114',
      bgTo: '#0A0A0D',
      accent: '#F43F5E',
      motif: 'waves',
    },
    isTrending: true,
    status: 'در حال پخش',
    addedAt: '2026-12-26',
    seasons: [
      {
        number: 1,
        title: 'فصل اول — تا سپیده‌دم',
        year: 2026,
        episodes: [
          {
            id: 'rl-s1e1',
            number: 1,
            title: 'تقاطع نیمه‌شب',
            titleEn: 'Midnight Junction',
            durationMinutes: 47,
            synopsis: 'در تماس اضطراری ساعت دو بامداد، یک نشانی اشتباه همه چیز را تغییر می‌دهد.',
            sources: makeSources(OPEN_STREAMS.joyrides, OPEN_STREAMS.blazes, 0.95),
            subtitles: makeSubtitles(
              ['این آدرس روی نقشه ثبت نشده است.', 'سریع‌تر حرکت کن؛ داریم تعقیب می‌شویم.'],
              ['This address does not exist on the map.', 'Move faster; someone is tailing us.']
            ),
          },
          {
            id: 'rl-s1e2',
            number: 2,
            title: 'تونل شرقی',
            titleEn: 'East Tunnel',
            durationMinutes: 45,
            synopsis: 'قطع دوربین‌های نظارتی باعث می‌شود قهرمان داستان فقط به حافظه خودش تکیه کند.',
            sources: makeSources(OPEN_STREAMS.blazes, OPEN_STREAMS.meltdowns, 0.9),
            subtitles: makeSubtitles(
              ['دوربین‌های تونل ده دقیقه پیش قطع شدند.', 'از خروجی فرعی خارج شو.'],
              ['Tunnel cameras went dark ten minutes ago.', 'Take the service exit ahead.']
            ),
          },
          {
            id: 'rl-s1e3',
            number: 3,
            title: 'اولین نور صبح',
            titleEn: 'First Light',
            durationMinutes: 51,
            synopsis: 'در پایانی نفس‌گیر، هویت واقعی فرستنده بسته آشکار می‌شود.',
            sources: makeSources(OPEN_STREAMS.meltdowns, OPEN_STREAMS.subaru, 1.0),
            subtitles: makeSubtitles(
              ['تمام این ماجرا یک امتحان بود.', 'نور صبح بالاخره به خیابان رسید.'],
              ['The entire night was a test.', 'First light finally hit the avenue.']
            ),
          },
        ],
      },
    ],
  },
];
