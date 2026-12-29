import { Bookmark, Film, Home, Moon, Search, Settings, Sun, Tv } from 'lucide-react';
import type { AppView, ThemeMode } from '../types/media';

interface TopBarProps {
  activeView: AppView;
  favoritesCount: number;
  theme: ThemeMode;
  onNavigate: (view: AppView) => void;
  onOpenSearch: () => void;
  onToggleTheme: () => void;
}

const NAV_ITEMS: { id: AppView; label: string; icon: typeof Home }[] = [
  { id: 'home', label: 'خانه', icon: Home },
  { id: 'movies', label: 'فیلم‌ها', icon: Film },
  { id: 'series', label: 'سریال‌ها', icon: Tv },
  { id: 'favorites', label: 'علاقه‌مندی‌ها', icon: Bookmark },
  { id: 'settings', label: 'تنظیمات', icon: Settings },
];

export function TopBar({
  activeView,
  favoritesCount,
  theme,
  onNavigate,
  onOpenSearch,
  onToggleTheme,
}: TopBarProps) {
  return (
    <>
      <header className="sticky top-0 z-40 h-14 border-b border-black/[0.07] bg-[#FAFAFB]/85 backdrop-blur-xl dark:border-white/[0.07] dark:bg-[#050506]/85 sm:h-16">
        <div className="mx-auto flex h-full max-w-[1380px] items-center justify-between gap-4 px-4 sm:gap-8 sm:px-6 lg:px-8">
          {/* Zone 1: Minimal architectural logo mark + wordmark */}
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="flex shrink-0 items-center gap-2.5 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ava-accent)]"
          >
            <span
              className="flex h-7 w-7 items-center justify-center rounded-lg text-xs font-black transition-transform hover:scale-105"
              style={{
                backgroundColor: 'var(--ava-accent)',
                color: 'var(--ava-accent-contrast)',
              }}
              aria-hidden="true"
            >
              آ
            </span>
            <span className="text-[17px] font-extrabold tracking-tight text-zinc-950 dark:text-white">
              آوا مدیا
            </span>
          </button>

          {/* Zone 2: Refined single-line navigation */}
          <nav
            aria-label="منوی اصلی"
            className="hidden h-full items-center gap-7 md:flex"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative flex h-full shrink-0 items-center whitespace-nowrap text-[13.5px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ava-accent)] ${
                    isActive
                      ? 'text-zinc-950 dark:text-white'
                      : 'text-zinc-500 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-white'
                  }`}
                >
                  {item.label}
                  {item.id === 'favorites' && favoritesCount > 0 && (
                    <span className="font-mono-nums mr-1.5 text-[11px] font-semibold text-[var(--ava-accent)]">
                      {favoritesCount}
                    </span>
                  )}
                  {isActive && (
                    <span
                      className="absolute inset-x-0 bottom-0 h-[1.5px]"
                      style={{ backgroundColor: 'var(--ava-accent)' }}
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Vibefarsi-style bordered search trigger + quick theme toggle */}
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={onOpenSearch}
              aria-label="جستجوی فیلم و سریال"
              className="flex h-9 items-center gap-2.5 whitespace-nowrap rounded-full border border-black/[0.09] bg-black/[0.03] px-3.5 text-xs font-medium text-zinc-600 transition-colors hover:border-black/20 hover:bg-black/[0.06] hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ava-accent)] dark:border-white/[0.1] dark:bg-white/[0.04] dark:text-zinc-400 dark:hover:border-white/20 dark:hover:bg-white/[0.08] dark:hover:text-white sm:min-w-[190px] sm:justify-between sm:px-3.5"
            >
              <span className="flex items-center gap-2">
                <Search className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>جستجو...</span>
              </span>
              <kbd
                dir="ltr"
                className="font-mono-nums hidden rounded border border-black/10 bg-white px-1.5 py-0.5 text-[10px] font-medium text-zinc-500 dark:border-white/10 dark:bg-white/[0.06] dark:text-zinc-400 sm:inline-block"
              >
                Ctrl K
              </kbd>
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'تغییر به حالت روشن' : 'تغییر به حالت تاریک'}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-black/[0.09] bg-black/[0.03] text-zinc-600 transition-colors hover:border-black/20 hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ava-accent)] dark:border-white/[0.1] dark:bg-white/[0.04] dark:text-zinc-400 dark:hover:border-white/20 dark:hover:text-white"
            >
              {theme === 'light' ? (
                <Moon className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Sun className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile bottom navigation bar */}
      <nav
        aria-label="منوی موبایل"
        className="fixed inset-x-0 bottom-0 z-40 grid h-14 grid-cols-5 border-t border-black/[0.08] bg-[#FAFAFB]/95 backdrop-blur-xl dark:border-white/[0.08] dark:bg-[#050506]/95 md:hidden"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
                isActive
                  ? 'text-[var(--ava-accent)]'
                  : 'text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white'
              }`}
            >
              <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}
