import { useEffect, useMemo, useState } from 'react';

interface BrawlerAvatarProps {
  name: string;
  imageUrl?: string;
  imageUrl2?: string;
  rarityColor?: string;
  className?: string;
  roundedClassName?: string;
}

function getBrawlerInitials(name: string): string {
  const words = String(name ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length >= 2) {
    return `${words[0].charAt(0)}${words[1].charAt(0)}`.toUpperCase();
  }
  return (words[0] ?? 'B').slice(0, 2).toUpperCase();
}

export function BrawlerAvatar({
  name,
  imageUrl,
  imageUrl2,
  rarityColor = '#1FA8FF',
  className = 'h-12 w-12',
  roundedClassName = 'rounded-xl',
}: BrawlerAvatarProps) {
  const candidates = useMemo(() => {
    const list: string[] = [];
    for (const raw of [imageUrl2, imageUrl]) {
      const clean = (raw ?? '').trim();
      if (clean && !list.includes(clean)) {
        list.push(clean);
      }
    }
    return list;
  }, [imageUrl2, imageUrl]);

  const candidatesKey = candidates.join('|');
  const [idx, setIdx] = useState(0);
  const [exhausted, setExhausted] = useState(false);

  useEffect(() => {
    setIdx(0);
    setExhausted(candidates.length === 0);
  }, [candidatesKey, candidates.length]);

  const currentUrl = !exhausted ? candidates[idx] : undefined;

  if (!currentUrl) {
    const initials = getBrawlerInitials(name);
    const safeColor = rarityColor || '#1FA8FF';
    return (
      <div
        role="img"
        aria-label={name}
        className={`flex shrink-0 items-center justify-center border font-display font-extrabold tracking-wide text-white shadow-inner select-none ${roundedClassName} ${className}`}
        style={{
          background: `radial-gradient(circle at 35% 25%, ${safeColor}66 0%, ${safeColor}24 55%, #0B111D 100%)`,
          borderColor: `${safeColor}77`,
        }}
      >
        <span className="text-[0.85em] drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
          {initials}
        </span>
      </div>
    );
  }

  return (
    <img
      src={currentUrl}
      alt={name}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => {
        if (idx + 1 < candidates.length) {
          setIdx((prev) => prev + 1);
        } else {
          setExhausted(true);
        }
      }}
      className={`shrink-0 object-contain ${roundedClassName} ${className}`}
    />
  );
}
