import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { ApiGadget, ApiStarPower } from '../types/brawl';
import { findAbilityInApi } from '../utils/brawlerMatch';

export interface AbilityIconProps {
  kind: 'starPower' | 'gadget';
  name: string;
  ability?: ApiStarPower | ApiGadget;
  abilities?: Array<ApiStarPower | ApiGadget>;
  abilityId?: number;
  fallbackIndex?: number;
  alt?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<AbilityIconProps['size']>, string> = {
  xs: 'h-5 w-5 rounded-md p-0.5',
  sm: 'h-7 w-7 rounded-lg p-0.5',
  md: 'h-11 w-11 rounded-xl p-1',
  lg: 'h-12 w-12 rounded-xl p-1',
};

function buildCandidateUrls(
  kind: 'starPower' | 'gadget',
  resolved: ApiStarPower | ApiGadget | undefined,
  abilityId?: number
): string[] {
  const folder = kind === 'starPower' ? 'star-powers' : 'gadgets';
  const raw: string[] = [];

  if (resolved?.imageUrl) {
    const primary = resolved.imageUrl.trim();
    if (primary) {
      raw.push(primary);
      if (primary.includes('/borderless/')) {
        raw.push(primary.replace('/borderless/', '/'));
      }
      const lower = primary.toLowerCase();
      if (lower !== primary) {
        raw.push(lower);
      }
    }
  }

  const numericId = resolved?.id ?? abilityId;
  if (typeof numericId === 'number' && Number.isFinite(numericId)) {
    raw.push(
      `https://cdn.brawlify.com/${folder}/borderless/${numericId}.png`,
      `https://cdn.brawlify.com/${folder}/${numericId}.png`,
      `https://cdn.brawlify.com/${folder}/borders/${numericId}.png`
    );
  }

  if (resolved?.path) {
    const cleanPath = resolved.path.trim().replace(/^\/+|\/+$/g, '');
    if (cleanPath) {
      const lowerPath = cleanPath.toLowerCase();
      raw.push(
        `https://cdn.brawlify.com/${folder}/borderless/${lowerPath}.png`,
        `https://cdn.brawlify.com/${folder}/${lowerPath}.png`
      );
    }
  }

  const seen = new Set<string>();
  const deduped: string[] = [];
  for (const url of raw) {
    if (url && !seen.has(url)) {
      seen.add(url);
      deduped.push(url);
    }
  }
  return deduped;
}

function StarPowerFallbackSvg({ uid }: { uid: string }) {
  const bgGradId = `sp-bg-${uid}`;
  const starGradId = `sp-star-${uid}`;

  return (
    <svg
      viewBox="0 0 64 64"
      className="h-full w-full drop-shadow-[0_2px_4px_rgba(0,0,0,0.65)]"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={bgGradId} cx="50%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#3B2A06" />
          <stop offset="100%" stopColor="#141008" />
        </radialGradient>
        <linearGradient id={starGradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFF08A" />
          <stop offset="45%" stopColor="#FFD029" />
          <stop offset="100%" stopColor="#EA9A00" />
        </linearGradient>
      </defs>
      <circle
        cx="32"
        cy="32"
        r="27"
        fill={`url(#${bgGradId})`}
        stroke="#F5B800"
        strokeWidth="3.5"
      />
      <circle
        cx="32"
        cy="32"
        r="22"
        fill="none"
        stroke="#FFE066"
        strokeOpacity="0.3"
        strokeWidth="1.2"
      />
      <path
        d="M32 11.5l5.9 12.1 13.3 1.9-9.6 9.4 2.3 13.3L32 41.9l-11.9 6.3 2.3-13.3-9.6-9.4 13.3-1.9L32 11.5z"
        fill={`url(#${starGradId})`}
        stroke="#1C1404"
        strokeWidth="2.8"
        strokeLinejoin="round"
      />
      <path
        d="M32 17.5l3.3 6.9 7.5 1.1-5.4 5.3 1.3 7.4L32 34.7l-6.7 3.5 1.3-7.4-5.4-5.3 7.5-1.1 3.3-6.9z"
        fill="#FFF7C2"
        fillOpacity="0.45"
      />
    </svg>
  );
}

function GadgetFallbackSvg({ uid }: { uid: string }) {
  const bgGradId = `gd-bg-${uid}`;
  const boltGradId = `gd-bolt-${uid}`;

  return (
    <svg
      viewBox="0 0 64 64"
      className="h-full w-full drop-shadow-[0_2px_4px_rgba(0,0,0,0.65)]"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={bgGradId} cx="50%" cy="35%" r="65%">
          <stop offset="0%" stopColor="#125E3B" />
          <stop offset="100%" stopColor="#072216" />
        </radialGradient>
        <linearGradient id={boltGradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#C8FFE3" />
          <stop offset="50%" stopColor="#4ADE80" />
          <stop offset="100%" stopColor="#10B981" />
        </linearGradient>
      </defs>
      <path
        d="M32 6.5l20.5 7.4v16.4c0 13.5-8.7 23.2-20.5 27.2-11.8-4-20.5-13.7-20.5-27.2V13.9L32 6.5z"
        fill={`url(#${bgGradId})`}
        stroke="#22C55E"
        strokeWidth="3.2"
        strokeLinejoin="round"
      />
      <circle
        cx="32"
        cy="31"
        r="15.5"
        fill="#0A2E1E"
        stroke="#4ADE80"
        strokeOpacity="0.7"
        strokeWidth="2"
      />
      <path
        d="M34.5 18.5L23.5 33h7.8l-2 12.5L40.5 31h-7.8l1.8-12.5z"
        fill={`url(#${boltGradId})`}
        stroke="#052E16"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function AbilityIcon({
  kind,
  name,
  ability,
  abilities,
  abilityId,
  fallbackIndex,
  alt,
  size = 'md',
  className = '',
}: AbilityIconProps) {
  const uid = useId().replace(/:/g, '');
  const imgRef = useRef<HTMLImageElement | null>(null);

  const resolved = useMemo(
    () =>
      ability ??
      findAbilityInApi(abilities, name, {
        id: abilityId,
        fallbackIndex,
      }),
    [ability, abilities, name, abilityId, fallbackIndex]
  );

  const candidates = useMemo(
    () => buildCandidateUrls(kind, resolved, abilityId),
    [kind, resolved, abilityId]
  );

  const candidatesKey = candidates.join('|');
  const [attemptIndex, setAttemptIndex] = useState(0);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setAttemptIndex(0);
    setLoaded(false);
  }, [candidatesKey]);

  const currentUrl =
    attemptIndex < candidates.length ? candidates[attemptIndex] : null;

  useEffect(() => {
    const img = imgRef.current;
    if (img && currentUrl && img.complete && img.naturalWidth > 0) {
      setLoaded(true);
    }
  }, [currentUrl]);

  const exhausted = currentUrl === null;
  const themeClasses =
    kind === 'starPower'
      ? 'border-[#F5B800]/40 bg-[#080C14]'
      : 'border-emerald-500/40 bg-[#080C14]';

  return (
    <div
      className={`relative flex shrink-0 items-center justify-center overflow-hidden border ${themeClasses} ${SIZE_CLASSES[size]} ${className}`}
      title={alt ?? resolved?.name ?? name}
    >
      {(!loaded || exhausted) &&
        (kind === 'starPower' ? (
          <StarPowerFallbackSvg uid={uid} />
        ) : (
          <GadgetFallbackSvg uid={uid} />
        ))}

      {!exhausted && currentUrl && (
        <img
          ref={imgRef}
          key={currentUrl}
          src={currentUrl}
          alt={alt ?? name}
          referrerPolicy="no-referrer"
          loading="lazy"
          onLoad={() => setLoaded(true)}
          onError={() => {
            setLoaded(false);
            setAttemptIndex((idx) => idx + 1);
          }}
          className={`h-full w-full object-contain transition-opacity duration-150 ${
            loaded
              ? 'opacity-100'
              : 'pointer-events-none absolute inset-0 opacity-0'
          }`}
        />
      )}
    </div>
  );
}
