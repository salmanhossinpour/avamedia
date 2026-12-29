# آوا مدیا (Ava Media)

وب‌اپلیکیشن مدرن، سریع و راست‌به‌چپ (RTL) برای مرور، جستجو، مدیریت علاقه‌مندی‌ها، شخصی‌سازی زیرنویس و پخش/دانلود فیلم و سریال، با پراکسی سروری کش‌شده و قابلیت تبدیل زنده MKV به MP4.

## ویژگی‌ها

- رابط کاربری تاریک/روشن الهام‌گرفته از طراحی مدرن فارسی با فونت `Vazirmatn`
- پراکسی سروری سریع با کش در حافظه و سوییچ خودکار بین سرور اصلی و پشتیبان
- پراکسی امن استریم ویدیو با پشتیبانی `HTTP Range` و تبدیل زنده `MKV → MP4` از طریق `ffmpeg`
- جستجوی زنده همراه با نتایج محلی و فیلتر بر اساس ژانر، کشور، سال، زبان و امتیاز IMDb
- مدیریت فصل‌ها و قسمت‌های سریال، لینک‌های دانلود مستقیم، کپی لینک، `VLC` و `ADM`
- شخصی‌سازی کامل زیرنویس با پیش‌نمایش زنده و پشتیبانی فایل‌های `SRT` / `VTT`
- ذخیره علاقه‌مندی‌ها و ادامه تماشا به‌صورت خصوصی در `localStorage` مرورگر

## اجرا روی سیستم محلی

پیش‌نیازها: **Node.js 22.6+** (و اختیاری: `ffmpeg` برای تبدیل زنده فرمت MKV)

```bash
npm install
cp .env.example .env
# مقدار CCLOUD_API_KEY را در فایل .env وارد کنید
npm run dev
```

برنامه روی `http://localhost:3000` اجرا می‌شود.

## متغیرهای محیطی (`.env`)

| نام متغیر | توضیح |
| --- | --- |
| `PORT` | پورت اجرا (پیش‌فرض: `3000`) |
| `CCLOUD_PRIMARY_HOST` | آدرس سرور اصلی کاتالوگ (مثال: `https://server-hi-speed-iran.info`) |
| `CCLOUD_FALLBACK_HOST` | آدرس سرور جایگزین (مثال: `https://hostinnegar.com`) |
| `CCLOUD_API_KEY` | کلید API سمت سرور (فقط در `.env` یا تنظیمات Secrets هاست قرار گیرد) |

> **نکته امنیتی:** فایل `.env` در `.gitignore` قرار دارد و نباید در گیتهاب کامیت شود.

## ساخت و اجرا در محیط Production

```bash
npm run lint
npm test
npm run build
NODE_ENV=production npm start
```

## دیپلوی روی GitHub Pages

فایل `.github/workflows/deploy-pages.yml` آماده است تا با هر بار Push به شاخه `main` یا `master` نسخه استاتیک سایت را بسازد و روی **GitHub Pages** منتشر کند:

1. در مخزن گیتهاب به مسیر **Settings → Pages** بروید.
2. در بخش **Build and deployment → Source** گزینه **GitHub Actions** را انتخاب کنید.
3. از بخش **Actions** منتظر بمانید تا `Deploy to GitHub Pages` سبز شود و لینک سایت شما نمایش داده شود.

> **نکته مهم درباره GitHub Pages:** هاست GitHub Pages فقط فایل‌های استاتیک (HTML/CSS/JS) را اجرا می‌کند و نمی‌تواند سرور Node.js (`server.ts`) یا `ffmpeg` را اجرا کند.
> - **بدون بک‌اند جداگانه (پیش‌فرض فعال):** فایل آماده `public/data/ccloud-snapshot.json` شامل آرشیو واقعی فیلم‌ها و سریال‌ها به‌صورت مستقیم بارگذاری می‌شود (بدون خطای `404`). برای تازه‌سازی خودکار هر ۱۲ ساعت، می‌توانید کلید `CCLOUD_API_KEY` را در **Settings → Secrets and variables → Actions → Secrets** مخزن ثبت کنید.
> - **با بک‌اند زنده (پیشنهادی برای جستجوی کامل و پراکسی FFmpeg):** این مخزن را با `Dockerfile` روی یک سرویس Node/Docker (مثل Render، Railway، Fly.io یا VPS) بالا بیاورید و آدرس آن را در مخزن گیتهاب در مسیر **Settings → Secrets and variables → Actions → Variables** با نام `VITE_API_BASE_URL` ثبت کنید؛ سپس Workflow را دوباره اجرا کنید تا آرشیو زنده و جستجو روی GitHub Pages هم فعال شوند.

## دیپلوی با Docker (شامل FFmpeg آماده)

این مخزن دارای `Dockerfile` آماده با **Node 22 + FFmpeg** است و روی سرویس‌هایی مانند Railway، Render، Fly.io، Coolify یا هر VPS لینوکسی اجرا می‌شود:

```bash
docker build -t ava-media .
docker run -d -p 3000:3000 --env-file .env --name ava-media ava-media
```

> **نکته مهم درباره پخش آنلاین:** اگر سرورهای دانلود ویدیو روی CDN داخلی ایران قرار داشته باشند، برای پخش مستقیم آنلاین داخل مرورگر از طریق پراکسی FFmpeg بهتر است کانتینر روی یک سرور با دسترسی شبکه به آن CDN میزبانی شود.
