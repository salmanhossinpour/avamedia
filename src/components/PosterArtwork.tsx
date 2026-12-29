import { useState } from 'react';
import type { MediaItem } from '../types/media';

interface PosterArtworkProps {
  item: MediaItem;
  className?: string;
  showTitleOnFallback?: boolean;
  priority?: boolean;
}

function MotifSvg({ motif, accent }: { motif: MediaItem['posterTheme']['motif']; accent: string }) {
  switch (motif) {
    case 'orbit':
      return (
        <svg viewBox="0 0 300 400" className="h-full w-full" aria-hidden="true">
          <defs>
            <radialGradient id="orbitGlow" cx="50%" cy="42%" r="45%">
              <stop offset="0%" stopColor={accent} stopOpacity="0.32" />
              <stop offset="100%" stopColor={accent} stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="300" height="400" fill="url(#orbitGlow)" />
          <circle cx="150" cy="170" r="56" fill="none" stroke={accent} strokeOpacity="0.45" strokeWidth="1.2" />
          <ellipse
            cx="150"
            cy="170"
            rx="118"
            ry="34"
            fill="none"
            stroke={accent}
            strokeOpacity="0.65"
            strokeWidth="1.5"
            transform="rotate(-18 150 170)"
          />
          <circle cx="242" cy="138" r="6" fill={accent} />
          <circle cx="150" cy="170" r="24" fill={accent} fillOpacity="0.18" />
        </svg>
      );
    case 'horizon':
      return (
        <svg viewBox="0 0 300 400" className="h-full w-full" aria-hidden="true">
          <circle cx="150" cy="195" r="62" fill={accent} fillOpacity="0.22" />
          <path d="M0 220 Q75 182 150 212 T300 198 L300 400 L0 400 Z" fill="rgba(0,0,0,0.28)" />
          <path d="M0 248 Q95 215 190 244 T300 232 L300 400 L0 400 Z" fill="rgba(0,0,0,0.42)" />
          <line x1="20" y1="196" x2="280" y2="196" stroke={accent} strokeOpacity="0.4" strokeWidth="1" />
        </svg>
      );
    case 'arch':
      return (
        <svg viewBox="0 0 300 400" className="h-full w-full" aria-hidden="true">
          <path
            d="M65 380 L65 165 A85 85 0 0 1 235 165 L235 380"
            fill="none"
            stroke={accent}
            strokeOpacity="0.45"
            strokeWidth="1.5"
          />
          <path
            d="M95 380 L95 170 A55 55 0 0 1 205 170 L205 380"
            fill={accent}
            fillOpacity="0.1"
            stroke={accent}
            strokeOpacity="0.3"
            strokeWidth="1"
          />
          <line x1="150" y1="80" x2="150" y2="340" stroke={accent} strokeOpacity="0.22" strokeWidth="1" />
        </svg>
      );
    case 'waves':
      return (
        <svg viewBox="0 0 300 400" className="h-full w-full" aria-hidden="true">
          {[140, 172, 204, 236, 268].map((y, idx) => (
            <path
              key={y}
              d={`M-20 ${y} Q75 ${y - 26 + idx * 3} 150 ${y} T320 ${y}`}
              fill="none"
              stroke={accent}
              strokeOpacity={0.18 + idx * 0.1}
              strokeWidth="1.6"
            />
          ))}
        </svg>
      );
    case 'prism':
      return (
        <svg viewBox="0 0 300 400" className="h-full w-full" aria-hidden="true">
          <polygon
            points="150,74 236,232 64,232"
            fill={accent}
            fillOpacity="0.1"
            stroke={accent}
            strokeOpacity="0.55"
            strokeWidth="1.5"
          />
          <polygon
            points="150,118 206,220 94,220"
            fill="none"
            stroke={accent}
            strokeOpacity="0.3"
            strokeWidth="1"
          />
          <line x1="25" y1="184" x2="122" y2="152" stroke={accent} strokeOpacity="0.45" strokeWidth="1.2" />
          <line x1="178" y1="152" x2="275" y2="206" stroke={accent} strokeOpacity="0.45" strokeWidth="1.2" />
        </svg>
      );
    case 'forest':
      return (
        <svg viewBox="0 0 300 400" className="h-full w-full" aria-hidden="true">
          <polygon points="90,260 130,110 170,260" fill={accent} fillOpacity="0.16" />
          <polygon points="145,272 195,94 245,272" fill={accent} fillOpacity="0.26" />
          <polygon points="40,280 80,150 120,280" fill={accent} fillOpacity="0.12" />
          <line x1="0" y1="274" x2="300" y2="274" stroke={accent} strokeOpacity="0.35" strokeWidth="1" />
        </svg>
      );
    case 'cinema':
    default:
      return (
        <svg viewBox="0 0 300 400" className="h-full w-full" aria-hidden="true">
          <circle cx="150" cy="175" r="88" fill="none" stroke={accent} strokeOpacity="0.35" strokeWidth="1.4" />
          <circle cx="150" cy="175" r="46" fill={accent} fillOpacity="0.16" />
          <line x1="40" y1="175" x2="260" y2="175" stroke={accent} strokeOpacity="0.25" strokeWidth="1" />
          <line x1="150" y1="65" x2="150" y2="285" stroke={accent} strokeOpacity="0.25" strokeWidth="1" />
        </svg>
      );
  }
}

export function PosterArtwork({
  item,
  className = '',
  showTitleOnFallback = true,
  priority = false,
}: PosterArtworkProps) {
  const [imageError, setImageError] = useState(false);
  const { bgFrom, bgVia, bgTo, accent, motif } = item.posterTheme;

  if (item.posterUrl && !imageError) {
    return (
      <img
        src={item.posterUrl}
        alt={`پوستر ${item.title}`}
        referrerPolicy="no-referrer"
        loading={priority ? 'eager' : 'lazy'}
        onError={() => setImageError(true)}
        className={`h-full w-full object-cover ${className}`}
      />
    );
  }

  return (
    <div
      className={`relative flex h-full w-full flex-col justify-between overflow-hidden p-5 ${className}`}
      style={{
        background: `linear-gradient(160deg, ${bgFrom} 0%, ${bgVia} 52%, ${bgTo} 100%)`,
      }}
      role="img"
      aria-label={`پوستر هنری ${item.title}`}
    >
      <div className="pointer-events-none absolute inset-0 opacity-90">
        <MotifSvg motif={motif} accent={accent} />
      </div>

      <div className="relative z-10 flex items-center justify-between text-[11px] font-medium text-white/65">
        <span className="font-mono-nums">{item.year}</span>
        <span>{item.country}</span>
      </div>

      {showTitleOnFallback && (
        <div className="relative z-10 space-y-1 text-right">
          <div className="h-px w-8 bg-white/30" style={{ backgroundColor: accent }} />
          <p className="text-xl font-bold leading-snug text-white">{item.title}</p>
          <p className="font-latin text-[11px] tracking-wide text-white/65">{item.titleEn}</p>
        </div>
      )}
    </div>
  );
}
