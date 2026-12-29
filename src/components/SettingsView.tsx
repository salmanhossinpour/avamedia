import { useState } from 'react';
import type { ChangeEvent } from 'react';
import { Monitor, Moon, Play, RotateCcw, Sun, Trash2, Upload } from 'lucide-react';
import type {
  AccentColor,
  AppSettings,
  MediaItem,
  SubtitleBorderStyle,
  ThemeMode,
  VideoQuality,
} from '../types/media';
import {
  buildSubtitleCss,
  DEFAULT_SUBTITLE_SETTINGS,
  isValidCatalogPayload,
  validateStreamUrl,
} from '../utils/mediaLogic';
import { ConfirmDialog } from './ConfirmDialog';

interface SettingsViewProps {
  settings: AppSettings;
  customCatalogCount: number;
  onUpdateSettings: (next: AppSettings) => void;
  onPlayDirectUrl: (url: string, title: string) => void;
  onImportCatalog: (items: MediaItem[]) => void;
  onClearCustomCatalog: () => void;
  onResetAllData: () => void;
  onNotify: (message: string, tone?: 'success' | 'info') => void;
}

const ACCENT_OPTIONS: { id: AccentColor; label: string; swatch: string }[] = [
  { id: 'amber', label: 'کهربایی طلایی', swatch: '#E5A93C' },
  { id: 'ocean', label: 'آبی اقیانوسی', swatch: '#38BDF8' },
  { id: 'emerald', label: 'سبز زمردی', swatch: '#34D399' },
  { id: 'crimson', label: 'سرخ سینمایی', swatch: '#FB7185' },
];

const SUB_COLORS = ['#FFFFFF', '#FDE047', '#7DD3FC', '#86EFAC', '#FDBA74'];

export function SettingsView({
  settings,
  customCatalogCount,
  onUpdateSettings,
  onPlayDirectUrl,
  onImportCatalog,
  onClearCustomCatalog,
  onResetAllData,
  onNotify,
}: SettingsViewProps) {
  const [directUrl, setDirectUrl] = useState('');
  const [directTitle, setDirectTitle] = useState('');
  const [directError, setDirectError] = useState<string | null>(null);
  const [catalogUrl, setCatalogUrl] = useState(settings.customApiUrl);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [isLoadingCatalog, setIsLoadingCatalog] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const previewCss = buildSubtitleCss(settings.subtitle);

  const handlePlayDirect = () => {
    const check = validateStreamUrl(directUrl);
    if (!check.valid) {
      setDirectError(check.error ?? 'آدرس نامعتبر است.');
      return;
    }
    setDirectError(null);
    onPlayDirectUrl(check.normalized, directTitle.trim() || 'پخش لینک مستقیم');
  };

  const handleFetchCatalog = async () => {
    const check = validateStreamUrl(catalogUrl);
    if (!check.valid) {
      setCatalogError(check.error ?? 'آدرس نامعتبر است.');
      return;
    }
    setCatalogError(null);
    setIsLoadingCatalog(true);
    try {
      const res = await fetch(check.normalized);
      if (!res.ok) throw new Error('HTTP error');
      const data: unknown = await res.json();
      if (!isValidCatalogPayload(data)) {
        throw new Error('Invalid schema');
      }
      onUpdateSettings({ ...settings, customApiUrl: check.normalized });
      onImportCatalog(data);
      onNotify(`${data.length} عنوان جدید از سرور وارد شد.`);
    } catch {
      setCatalogError('دریافت یا اعتبارسنجی کاتالوگ JSON ناموفق بود.');
    } finally {
      setIsLoadingCatalog(false);
    }
  };

  const handleImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const raw = await file.text();
      const parsed: unknown = JSON.parse(raw);
      if (!isValidCatalogPayload(parsed)) {
        setCatalogError('ساختار فایل JSON با قالب کاتالوگ آوا مدیا مطابقت ندارد.');
        return;
      }
      setCatalogError(null);
      onImportCatalog(parsed);
      onNotify(`${parsed.length} عنوان از فایل وارد شد.`);
    } catch {
      setCatalogError('خطا در خواندن فایل JSON.');
    }
  };

  const themeButtons: { id: ThemeMode; label: string; icon: typeof Moon }[] = [
    { id: 'dark', label: 'تاریک', icon: Moon },
    { id: 'light', label: 'روشن', icon: Sun },
    { id: 'system', label: 'سیستم', icon: Monitor },
  ];

  return (
    <section className="animate-fade-in mx-auto max-w-4xl space-y-10">
      <div>
        <h1 className="text-2xl font-bold text-slate-950 dark:text-white sm:text-3xl">
          تنظیمات و شخصی‌سازی
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          ظاهر برنامه، زیرنویس، کیفیت پیش‌فرض و منابع پخش دلخواه خود را تنظیم کنید.
        </p>
      </div>

      {/* Appearance & Accent */}
      <div className="space-y-6 border-t border-black/[0.08] pt-7 dark:border-white/[0.08]">
        <div>
          <h2 className="text-base font-bold text-slate-950 dark:text-white">پوسته و رنگ‌بندی</h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            حالت تاریک، روشن یا هماهنگ با تنظیمات دستگاه را انتخاب کنید.
          </p>
        </div>

        <div className="grid gap-6 sm:grid-cols-2">
          <div className="space-y-2.5">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              حالت نمایش
            </span>
            <div className="grid grid-cols-3 gap-2">
              {themeButtons.map((opt) => {
                const Icon = opt.icon;
                const active = settings.theme === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onUpdateSettings({ ...settings, theme: opt.id })}
                    aria-pressed={active}
                    className={`flex min-h-[44px] items-center justify-center gap-2 rounded-xl border text-xs font-semibold transition-colors ${
                      active
                        ? 'border-transparent text-[var(--ava-accent-contrast)]'
                        : 'border-black/10 bg-white text-slate-700 hover:bg-slate-100 dark:border-white/10 dark:bg-[#14171F] dark:text-slate-200 dark:hover:bg-white/10'
                    }`}
                    style={active ? { backgroundColor: 'var(--ava-accent)' } : undefined}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2.5">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              رنگ تاکیدی
            </span>
            <div className="grid grid-cols-2 gap-2">
              {ACCENT_OPTIONS.map((opt) => {
                const active = settings.accent === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onUpdateSettings({ ...settings, accent: opt.id })}
                    aria-pressed={active}
                    className={`flex min-h-[44px] items-center gap-2.5 rounded-xl border px-3 text-xs font-semibold transition-colors ${
                      active
                        ? 'border-[var(--ava-accent)] bg-white text-slate-950 dark:bg-[#1A1F2B] dark:text-white'
                        : 'border-black/10 bg-white/70 text-slate-700 hover:bg-white dark:border-white/10 dark:bg-[#14171F] dark:text-slate-300'
                    }`}
                  >
                    <span
                      className="h-4 w-4 shrink-0 rounded-full border border-black/15"
                      style={{ backgroundColor: opt.swatch }}
                      aria-hidden="true"
                    />
                    <span className="truncate">{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Subtitle Customizer with Live Preview */}
      <div className="space-y-6 border-t border-black/[0.08] pt-7 dark:border-white/[0.08]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-950 dark:text-white">
              شخصی‌سازی زیرنویس
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              تغییرات بلافاصله روی پیش‌نمایش و پخش‌کننده اصلی اعمال می‌شوند.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              onUpdateSettings({ ...settings, subtitle: DEFAULT_SUBTITLE_SETTINGS })
            }
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-3 text-xs font-medium text-slate-600 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-white/10"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>بازگردانی پیش‌فرض</span>
          </button>
        </div>

        {/* Live Cinema Preview Box */}
        <div className="relative flex h-44 w-full items-end justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-[#0F172A] via-[#1E293B] to-[#0B0D11] p-6">
          <div
            className="pointer-events-none absolute inset-0 opacity-25"
            style={{
              backgroundImage:
                'radial-gradient(circle at 30% 35%, rgba(229,169,60,0.4), transparent 55%)',
            }}
          />
          <div
            className="relative z-10 max-w-xl rounded-lg px-4 py-1.5 text-center font-medium leading-relaxed transition-all"
            style={previewCss}
          >
            این یک نمونه زنده از ظاهر زیرنویس در آوا مدیا است.
          </div>
        </div>

        <div className="grid gap-6 sm:grid-cols-2">
          <label className="block space-y-3">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
              <span>اندازه فونت</span>
              <span className="font-mono-nums">{settings.subtitle.fontSize}px</span>
            </div>
            <input
              type="range"
              min={14}
              max={34}
              value={settings.subtitle.fontSize}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  subtitle: { ...settings.subtitle, fontSize: Number(e.target.value) },
                })
              }
              className="block w-full cursor-pointer accent-[var(--ava-accent)]"
            />
          </label>

          <label className="block space-y-3">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-200">
              <span>شفافیت کادر پس‌زمینه</span>
              <span className="font-mono-nums">{settings.subtitle.backgroundOpacity}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={settings.subtitle.backgroundOpacity}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  subtitle: {
                    ...settings.subtitle,
                    backgroundOpacity: Number(e.target.value),
                  },
                })
              }
              className="block w-full cursor-pointer accent-[var(--ava-accent)]"
            />
          </label>

          <div className="space-y-2">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              رنگ متن زیرنویس
            </span>
            <div className="flex items-center gap-2.5">
              {SUB_COLORS.map((hex) => {
                const active = settings.subtitle.textColor.toUpperCase() === hex;
                return (
                  <button
                    key={hex}
                    type="button"
                    aria-label={`انتخاب رنگ زیرنویس ${hex}`}
                    aria-pressed={active}
                    onClick={() =>
                      onUpdateSettings({
                        ...settings,
                        subtitle: { ...settings.subtitle, textColor: hex },
                      })
                    }
                    className={`h-9 w-9 rounded-full border-2 transition-transform hover:scale-105 ${
                      active ? 'scale-110 border-[var(--ava-accent)]' : 'border-black/15 dark:border-white/25'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              سبک لبه و سایه
            </span>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'none', label: 'بدون' },
                  { id: 'shadow', label: 'سایه' },
                  { id: 'outline', label: 'کادر خطی' },
                ] as { id: SubtitleBorderStyle; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() =>
                    onUpdateSettings({
                      ...settings,
                      subtitle: { ...settings.subtitle, borderStyle: opt.id },
                    })
                  }
                  aria-pressed={settings.subtitle.borderStyle === opt.id}
                  className={`min-h-[38px] rounded-lg border text-xs font-semibold transition-colors ${
                    settings.subtitle.borderStyle === opt.id
                      ? 'border-transparent text-[var(--ava-accent-contrast)]'
                      : 'border-black/10 bg-white text-slate-700 dark:border-white/10 dark:bg-[#14171F] dark:text-slate-200'
                  }`}
                  style={
                    settings.subtitle.borderStyle === opt.id
                      ? { backgroundColor: 'var(--ava-accent)' }
                      : undefined
                  }
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Playback Defaults */}
      <div className="space-y-5 border-t border-black/[0.08] pt-7 dark:border-white/[0.08]">
        <h2 className="text-base font-bold text-slate-950 dark:text-white">تنظیمات پخش</h2>
        <div className="grid gap-5 sm:grid-cols-3">
          <label className="space-y-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
            <span>کیفیت پیش‌فرض</span>
            <select
              value={settings.defaultQuality}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  defaultQuality: e.target.value as VideoQuality,
                })
              }
              className="font-mono-nums block min-h-[42px] w-full rounded-xl border border-black/10 bg-white px-3 text-sm font-medium text-slate-900 dark:border-white/10 dark:bg-[#14171F] dark:text-white"
            >
              <option value="1080p">1080p Full HD</option>
              <option value="720p">720p HD</option>
              <option value="480p">480p SD</option>
            </select>
          </label>

          <label className="space-y-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
            <span>سرعت پیش‌فرض</span>
            <select
              value={String(settings.defaultPlaybackRate)}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  defaultPlaybackRate: Number(e.target.value),
                })
              }
              className="font-mono-nums block min-h-[42px] w-full rounded-xl border border-black/10 bg-white px-3 text-sm font-medium text-slate-900 dark:border-white/10 dark:bg-[#14171F] dark:text-white"
            >
              <option value="0.75">0.75x</option>
              <option value="1">1x (عادی)</option>
              <option value="1.25">1.25x</option>
              <option value="1.5">1.5x</option>
              <option value="2">2x</option>
            </select>
          </label>

          <div className="flex items-end">
            <label className="flex min-h-[42px] w-full cursor-pointer items-center justify-between rounded-xl border border-black/10 bg-white px-3.5 text-xs font-semibold text-slate-800 dark:border-white/10 dark:bg-[#14171F] dark:text-slate-100">
              <span>پخش خودکار قسمت بعد</span>
              <input
                type="checkbox"
                checked={settings.autoplayNext}
                onChange={(e) =>
                  onUpdateSettings({ ...settings, autoplayNext: e.target.checked })
                }
                className="h-4 w-4 accent-[var(--ava-accent)]"
              />
            </label>
          </div>
        </div>
      </div>

      {/* Direct Stream URL Player */}
      <div className="space-y-4 border-t border-black/[0.08] pt-7 dark:border-white/[0.08]">
        <div>
          <h2 className="text-base font-bold text-slate-950 dark:text-white">
            پخش لینک مستقیم (MP4 / HLS / WebM)
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            هر لینک ویدیویی مستقیم یا استریم m3u8 را وارد کنید تا در پخش‌کننده آوا مدیا با زیرنویس دلخواه اجرا شود.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <input
            type="url"
            dir="ltr"
            value={directUrl}
            onChange={(e) => {
              setDirectUrl(e.target.value);
              if (directError) setDirectError(null);
            }}
            placeholder="https://example.com/movie.mp4 یا .m3u8"
            aria-label="آدرس لینک مستقیم ویدیو"
            className="min-h-[44px] rounded-xl border border-black/10 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[var(--ava-accent)] focus:outline-none dark:border-white/10 dark:bg-[#14171F] dark:text-white sm:col-span-2"
          />
          <input
            type="text"
            value={directTitle}
            onChange={(e) => setDirectTitle(e.target.value)}
            placeholder="عنوان نمایشی (اختیاری)"
            aria-label="عنوان نمایشی ویدیو"
            className="min-h-[44px] rounded-xl border border-black/10 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[var(--ava-accent)] focus:outline-none dark:border-white/10 dark:bg-[#14171F] dark:text-white"
          />
        </div>
        {directError && <p className="text-xs font-medium text-rose-500">{directError}</p>}
        <button
          type="button"
          onClick={handlePlayDirect}
          className="inline-flex min-h-[42px] items-center gap-2 rounded-xl px-5 text-sm font-bold transition-opacity hover:opacity-90"
          style={{
            backgroundColor: 'var(--ava-accent)',
            color: 'var(--ava-accent-contrast)',
          }}
        >
          <Play className="h-4 w-4 fill-current" aria-hidden="true" />
          <span>اجرا در پخش‌کننده</span>
        </button>
      </div>

      {/* Custom Catalog Source */}
      <div className="space-y-4 border-t border-black/[0.08] pt-7 dark:border-white/[0.08]">
        <div>
          <h2 className="text-base font-bold text-slate-950 dark:text-white">
            اتصال کاتالوگ سفارشی (JSON)
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            می‌توانید لیست فیلم و سریال خود را از طریق فایل JSON یا آدرس API سازگار وارد کنید.
          </p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            type="url"
            dir="ltr"
            value={catalogUrl}
            onChange={(e) => setCatalogUrl(e.target.value)}
            placeholder="https://your-server.example/catalog.json"
            aria-label="آدرس کاتالوگ JSON"
            className="min-h-[42px] flex-1 rounded-xl border border-black/10 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[var(--ava-accent)] focus:outline-none dark:border-white/10 dark:bg-[#14171F] dark:text-white"
          />
          <button
            type="button"
            disabled={isLoadingCatalog}
            onClick={handleFetchCatalog}
            className="min-h-[42px] shrink-0 rounded-xl bg-slate-900 px-5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60 dark:bg-white dark:text-slate-950"
          >
            {isLoadingCatalog ? 'در حال دریافت...' : 'اتصال و دریافت'}
          </button>
          <label className="inline-flex min-h-[42px] shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-black/10 bg-white px-4 text-xs font-semibold text-slate-800 hover:bg-slate-100 dark:border-white/10 dark:bg-[#14171F] dark:text-slate-200 dark:hover:bg-white/10">
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>بارگذاری فایل</span>
            <input type="file" accept=".json" className="sr-only" onChange={handleImportFile} />
          </label>
        </div>

        {catalogError && <p className="text-xs font-medium text-rose-500">{catalogError}</p>}

        {customCatalogCount > 0 && (
          <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
            <span>
              <span className="font-mono-nums font-semibold">{customCatalogCount}</span> عنوان سفارشی فعال است.
            </span>
            <button
              type="button"
              onClick={onClearCustomCatalog}
              className="text-rose-600 hover:underline dark:text-rose-400"
            >
              حذف کاتالوگ سفارشی
            </button>
          </div>
        )}
      </div>

      {/* Privacy & Reset */}
      <div className="flex flex-col gap-4 border-t border-black/[0.08] pt-7 dark:border-white/[0.08] sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-bold text-slate-950 dark:text-white">
            حریم خصوصی و داده‌های محلی
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            آوا مدیا بدون نیاز به حساب کاربری کار می‌کند و هیچ اطلاعاتی به سرور خارجی ارسال نمی‌شود.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setConfirmReset(true)}
          className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-rose-500/30 px-4 text-xs font-semibold text-rose-600 transition-colors hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/10"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>بازنشانی کامل اطلاعات</span>
        </button>
      </div>

      <ConfirmDialog
        open={confirmReset}
        title="بازنشانی کامل داده‌ها"
        description="تمام علاقه‌مندی‌ها، تاریخچه تماشا، تنظیمات زیرنویس و کاتالوگ‌های وارد شده پاک خواهند شد."
        confirmLabel="بله، بازنشانی شود"
        destructive
        onCancel={() => setConfirmReset(false)}
        onConfirm={() => {
          onResetAllData();
          setConfirmReset(false);
        }}
      />
    </section>
  );
}
