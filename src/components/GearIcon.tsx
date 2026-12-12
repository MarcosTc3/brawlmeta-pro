import { useEffect, useId, useRef, useState } from 'react';
import { getGearMeta, type GearRarity } from '../utils/brawlerMatch';

export interface GearIconProps {
  name: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<GearIconProps['size']>, string> = {
  xs: 'h-5 w-5',
  sm: 'h-7 w-7',
  md: 'h-10 w-10',
  lg: 'h-12 w-12',
};

const RARITY_PALETTE: Record<
  GearRarity,
  {
    light: string;
    mid: string;
    dark: string;
    stroke: string;
    innerBg: string;
    glyph: string;
  }
> = {
  superRare: {
    light: '#7DD3FC',
    mid: '#38BDF8',
    dark: '#0284C7',
    stroke: '#0369A1',
    innerBg: '#08182E',
    glyph: '#E0F2FE',
  },
  epic: {
    light: '#F0ABFC',
    mid: '#C084FC',
    dark: '#7E22CE',
    stroke: '#581C87',
    innerBg: '#190C2B',
    glyph: '#FAE8FF',
  },
  mythic: {
    light: '#FDA4AF',
    mid: '#F43F5E',
    dark: '#BE123C',
    stroke: '#881337',
    innerBg: '#280B16',
    glyph: '#FFE4E6',
  },
};

function GearGlyph({ canonical, color }: { canonical: string; color: string }) {
  switch (canonical) {
    case 'Daño':
      return (
        <g fill={color}>
          <path d="M23 36l11-11 4 4-11 11-5 1 1-5z" />
          <path d="M33 23l5-5 4 4-5 5-4-4z" />
          <path d="M21 31l4 4-3 3-4-4 3-3z" />
          <path d="M35 19h8v8l-3-3-2 2-3-3 2-2-2-2z" />
        </g>
      );
    case 'Escudo':
      return (
        <path
          d="M32 19l11 4v8.2c0 7-4.5 12.1-11 14.3-6.5-2.2-11-7.3-11-14.3V23l11-4z"
          fill={color}
          stroke="#061224"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
      );
    case 'Velocidad':
      return (
        <g fill={color}>
          <path d="M20 22h6.5l7.5 10-7.5 10H20l7.5-10L20 22z" />
          <path d="M31 22h6.5L45 32l-7.5 10H31l7.5-10L31 22z" />
        </g>
      );
    case 'Salud':
      return (
        <path
          d="M32 43.5l-1.9-1.7C23.4 35.8 20 32.6 20 28.1c0-3.5 2.7-6.1 6.2-6.1 2.1 0 4.1 1 5.8 2.8 1.7-1.8 3.7-2.8 5.8-2.8 3.5 0 6.2 2.6 6.2 6.1 0 4.5-3.4 7.7-10.1 13.7L32 43.5z"
          fill={color}
        />
      );
    case 'Visión':
      return (
        <g fill="none" stroke={color} strokeWidth="2.8" strokeLinecap="round">
          <path d="M18.5 32c3.5-5.5 8.1-8.2 13.5-8.2S42 26.5 45.5 32c-3.5 5.5-8.1 8.2-13.5 8.2S22 37.5 18.5 32z" />
          <circle cx="32" cy="32" r="4.2" fill={color} stroke="none" />
        </g>
      );
    case 'Enfriamiento de Gadget':
      return (
        <g fill="none" stroke={color} strokeWidth="2.8" strokeLinecap="round">
          <path d="M40.5 28.5A9.5 9.5 0 1 0 41 35" />
          <path d="M43.5 24.5v5.5H38" strokeLinejoin="round" />
          <circle cx="32" cy="32" r="3.5" fill={color} stroke="none" />
        </g>
      );
    case 'Velocidad de recarga':
      return (
        <g fill="none" stroke={color} strokeWidth="3" strokeLinecap="round">
          <path d="M23.5 27.5A10 10 0 0 1 41 27" />
          <path d="M41.5 22v5.8h-5.8" strokeLinejoin="round" />
          <path d="M40.5 36.5A10 10 0 0 1 23 37" />
          <path d="M22.5 42v-5.8h5.8" strokeLinejoin="round" />
        </g>
      );
    case 'Carga de Súper':
      return (
        <g fill={color}>
          <path d="M32 20c-6.2 0-10.5 4.2-10.5 9.6 0 3.3 1.7 5.8 4.2 7.2v4.2h12.6v-4.2c2.5-1.4 4.2-3.9 4.2-7.2C42.5 24.2 38.2 20 32 20z" />
          <circle cx="27.8" cy="30" r="2.4" fill="#190C2B" />
          <circle cx="36.2" cy="30" r="2.4" fill="#190C2B" />
          <rect x="29" y="38.5" width="2" height="2.8" fill="#190C2B" />
          <rect x="33" y="38.5" width="2" height="2.8" fill="#190C2B" />
        </g>
      );
    case 'Fuerza de mascota':
      return (
        <g fill={color}>
          <circle cx="26" cy="28" r="2.6" />
          <circle cx="38" cy="28" r="2.6" />
          <circle cx="32" cy="24.5" r="2.8" />
          <path d="M24 38c0-4.2 3.5-7 8-7s8 2.8 8 7c0 2.1-1.7 3.5-4.2 3.5H28.2C25.7 41.5 24 40.1 24 38z" />
        </g>
      );
    default:
      // Mythic & custom emblem
      return (
        <g fill={color}>
          <path d="M32 19.5l3.6 7.5 8.2 1.2-5.9 5.8 1.4 8.2L32 38.3l-7.3 3.9 1.4-8.2-5.9-5.8 8.2-1.2 3.6-7.5z" />
        </g>
      );
  }
}

function GearFallbackSvg({
  uid,
  rarity,
  canonical,
}: {
  uid: string;
  rarity: GearRarity;
  canonical: string;
}) {
  const palette = RARITY_PALETTE[rarity];
  const gradId = `gear-grad-${uid}`;

  return (
    <svg
      viewBox="0 0 64 64"
      className="h-full w-full drop-shadow-[0_2px_4px_rgba(0,0,0,0.65)]"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={palette.light} />
          <stop offset="50%" stopColor={palette.mid} />
          <stop offset="100%" stopColor={palette.dark} />
        </linearGradient>
      </defs>

      {/* Diamond Brawl-style gear frame */}
      <g transform="rotate(45 32 32)">
        <rect
          x="11"
          y="11"
          width="42"
          height="42"
          rx="8"
          fill={`url(#${gradId})`}
          stroke="#0B111D"
          strokeWidth="3.5"
        />
        <rect
          x="14.5"
          y="14.5"
          width="35"
          height="35"
          rx="5.5"
          fill="none"
          stroke={palette.stroke}
          strokeWidth="1.5"
          strokeOpacity="0.7"
        />
      </g>

      {/* Center dark medallion */}
      <circle
        cx="32"
        cy="32"
        r="16.5"
        fill={palette.innerBg}
        stroke="#080C14"
        strokeWidth="2.2"
      />

      <GearGlyph canonical={canonical} color={palette.glyph} />
    </svg>
  );
}

export function GearIcon({ name, size = 'md', className = '' }: GearIconProps) {
  const uid = useId().replace(/:/g, '');
  const imgRef = useRef<HTMLImageElement | null>(null);
  const meta = getGearMeta(name);
  const imageUrl =
    meta.id > 0 ? `https://cdn.brawlify.com/gears/regular/${meta.id}.png` : null;

  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setLoaded(false);
    setFailed(false);
  }, [imageUrl]);

  useEffect(() => {
    const img = imgRef.current;
    if (img && imageUrl && img.complete && img.naturalWidth > 0) {
      setLoaded(true);
    }
  }, [imageUrl]);

  const showImg = Boolean(imageUrl && !failed);

  return (
    <div
      className={`relative flex shrink-0 items-center justify-center ${SIZE_CLASSES[size]} ${className}`}
      title={`${meta.label} (${meta.rarityLabel})`}
    >
      {(!loaded || !showImg) && (
        <GearFallbackSvg
          uid={uid}
          rarity={meta.rarity}
          canonical={meta.canonical}
        />
      )}

      {showImg && imageUrl && (
        <img
          ref={imgRef}
          key={imageUrl}
          src={imageUrl}
          alt={meta.label}
          referrerPolicy="no-referrer"
          loading="lazy"
          onLoad={() => setLoaded(true)}
          onError={() => {
            setLoaded(false);
            setFailed(true);
          }}
          className={`h-full w-full object-contain drop-shadow-[0_2px_4px_rgba(0,0,0,0.6)] transition-opacity duration-150 ${
            loaded
              ? 'opacity-100'
              : 'pointer-events-none absolute inset-0 opacity-0'
          }`}
        />
      )}
    </div>
  );
}
