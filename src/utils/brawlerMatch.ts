import type { ApiGadget, ApiStarPower, TierGrade } from '../types/brawl';

export function slugifyBrawler(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function normalizeKey(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

const ABILITY_ALIASES: Record<string, string[]> = {
  avalanche: ['cryosyrup'],
  cryosyrup: ['avalanche'],
  coldsnap: ['supercool'],
  supercool: ['coldsnap'],
  northwindwall: ['springejector'],
  springejector: ['northwindwall'],
  bouncycastle: ['multiball'],
  multiball: ['bouncycastle'],
  scorchingsiphon: ['scorchinsiphon'],
  scorchinsiphon: ['scorchingsiphon'],
  survivalshovel: ['creatureofthenight'],
  creatureofthenight: ['survivalshovel'],
  soulswitcher: ['knockbackspirit'],
  knockbackspirit: ['soulswitcher'],
  healthyadditives: ['secretformula'],
  secretformula: ['healthyadditives'],
  sneakpeek: ['jestersprivilege'],
  jestersprivilege: ['sneakpeek'],
  spicydice: ['pranksterssurprise'],
  pranksterssurprise: ['spicydice'],
  toolbox: ['repurpose'],
  repurpose: ['toolbox'],
  rocketnofour: ['rocketno4'],
  rocketno4: ['rocketnofour'],
};

function tokenizeKey(text: string): string[] {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length >= 3);
}

export interface FindAbilityOptions {
  id?: number;
  fallbackIndex?: number;
}

export function findAbilityInApi<T extends ApiStarPower | ApiGadget>(
  list: T[] | undefined,
  targetName: string,
  options?: FindAbilityOptions
): T | undefined {
  if (!list || list.length === 0) return undefined;

  // 1. Exact ID match via options
  if (typeof options?.id === 'number') {
    const byId = list.find((item) => item.id === options.id);
    if (byId) return byId;
  }

  const trimmed = (targetName ?? '').trim();
  if (trimmed) {
    // 2. Numeric ID string match
    if (/^\d+$/.test(trimmed)) {
      const numId = Number(trimmed);
      const byStrId = list.find((item) => item.id === numId);
      if (byStrId) return byStrId;
    }

    const targetNorm = normalizeKey(trimmed);

    if (targetNorm) {
      // 3. Exact normalized match against item.name or item.path
      const exact = list.find(
        (item) =>
          normalizeKey(item.name) === targetNorm ||
          (item.path ? normalizeKey(item.path) === targetNorm : false)
      );
      if (exact) return exact;

      // 4. Alias match (for November 2026 rework / legacy API names)
      const aliases = ABILITY_ALIASES[targetNorm] ?? [];
      for (const alias of aliases) {
        const found = list.find(
          (item) =>
            normalizeKey(item.name) === alias ||
            (item.path ? normalizeKey(item.path) === alias : false)
        );
        if (found) return found;
      }

      // 5. Partial containment fallback (require length >= 3 in both)
      if (targetNorm.length >= 3) {
        const partial = list.find((item) => {
          const nameNorm = normalizeKey(item.name);
          const pathNorm = item.path ? normalizeKey(item.path) : '';
          return (
            (nameNorm.length >= 3 &&
              (nameNorm.includes(targetNorm) || targetNorm.includes(nameNorm))) ||
            (pathNorm.length >= 3 &&
              (pathNorm.includes(targetNorm) || targetNorm.includes(pathNorm)))
          );
        });
        if (partial) return partial;
      }

      // 6. Shared token fallback (words of length >= 3)
      const targetTokens = new Set(tokenizeKey(trimmed));
      if (targetTokens.size > 0) {
        let bestItem: T | undefined;
        let bestScore = 0;
        for (const item of list) {
          const itemTokens = new Set([
            ...tokenizeKey(item.name),
            ...(item.path ? tokenizeKey(item.path) : []),
          ]);
          let overlap = 0;
          for (const tok of targetTokens) {
            if (itemTokens.has(tok)) overlap += 1;
          }
          if (overlap > bestScore) {
            bestScore = overlap;
            bestItem = item;
          }
        }
        if (bestItem && bestScore >= 1) {
          return bestItem;
        }
      }
    }
  }

  // 7. Positional fallback if requested
  if (
    typeof options?.fallbackIndex === 'number' &&
    options.fallbackIndex >= 0 &&
    options.fallbackIndex < list.length
  ) {
    return list[options.fallbackIndex];
  }

  return undefined;
}

export function getLocalizedAbilityLabel(
  englishName: string,
  spanishName?: string | null
): { primary: string; englishRef: string | null } {
  const cleanEn = (englishName ?? '').trim();
  const cleanEs = (spanishName ?? '').trim();

  if (cleanEs && normalizeKey(cleanEs) !== normalizeKey(cleanEn)) {
    return {
      primary: cleanEs,
      englishRef: cleanEn || null,
    };
  }

  return {
    primary: cleanEs || cleanEn,
    englishRef: null,
  };
}

export function formatAbilityForCopy(
  englishName: string,
  spanishName?: string | null
): string {
  const { primary, englishRef } = getLocalizedAbilityLabel(englishName, spanishName);
  return englishRef ? `${primary} (${englishRef})` : primary;
}

export const CLASS_ES: Record<string, string> = {
  Artillery: 'Artillería',
  Assassin: 'Asesino',
  Controller: 'Control',
  'Damage Dealer': 'Destructor',
  Marksman: 'Francotirador',
  Support: 'Apoyo',
  Tank: 'Tanque',
};

export const RARITY_ES: Record<string, string> = {
  Common: 'Inicial',
  Rare: 'Especial',
  'Super Rare': 'Superespecial',
  Epic: 'Épico',
  Mythic: 'Mítico',
  Legendary: 'Legendario',
  'Ultra Legendary': 'Ultra Legendario',
  Ultra: 'Ultra Legendario',
};

export const MODE_ES: Record<string, string> = {
  'Gem Grab': 'Atrapagemas',
  'Brawl Ball': 'Balón Brawl',
  'Hot Zone': 'Zona Restringida',
  Knockout: 'Noqueo',
  Bounty: 'Caza Estelar',
  Heist: 'Atraco',
  'Solo Showdown': 'Supervivencia Solo',
  'Duo Showdown': 'Supervivencia Dúo',
  'Trio Showdown': 'Supervivencia Trío',
  Duels: 'Duelos',
  Wipeout: 'Destrucción',
  'Brawl Hockey': 'Brawl Hockey',
  'Super Hockey': 'Súper Hockey',
  'Basket Brawl': 'Baloncesto Brawl',
  'Brawl Arena': 'Brawl Arena',
  'Loaded Showdown': 'Supervivencia Cargada',
  'Mega Showdown': 'Mega Supervivencia',
};

export function translateMode(mode: string): string {
  return MODE_ES[mode] ?? mode;
}

export function translateClass(cls: string): string {
  return CLASS_ES[cls] ?? cls;
}

export function translateRarity(rarity: string): string {
  return RARITY_ES[rarity] ?? rarity;
}

export const TIER_ORDER: TierGrade[] = ['S', 'A', 'B', 'C', 'D', 'F'];

export const TIER_SCORE: Record<TierGrade, number> = {
  S: 100,
  A: 82,
  B: 64,
  C: 46,
  D: 28,
  F: 12,
};

export const TIER_STYLES: Record<
  TierGrade,
  { badge: string; rowBg: string; label: string; text: string }
> = {
  S: {
    badge: 'bg-[#F5B800] text-[#080C14] border-[#FFD43B]',
    rowBg: 'border-[#F5B800]/35 bg-[#F5B800]/5',
    label: 'Meta Dominante',
    text: 'text-[#FFD43B]',
  },
  A: {
    badge: 'bg-emerald-500 text-[#080C14] border-emerald-400',
    rowBg: 'border-emerald-500/30 bg-emerald-500/5',
    label: 'Muy Fuerte',
    text: 'text-emerald-400',
  },
  B: {
    badge: 'bg-[#1FA8FF] text-[#080C14] border-sky-300',
    rowBg: 'border-[#1FA8FF]/30 bg-[#1FA8FF]/5',
    label: 'Sólido / Situacional',
    text: 'text-sky-400',
  },
  C: {
    badge: 'bg-amber-500/90 text-[#080C14] border-amber-400',
    rowBg: 'border-amber-500/25 bg-amber-500/5',
    label: 'Nicho Específico',
    text: 'text-amber-400',
  },
  D: {
    badge: 'bg-orange-500/90 text-[#080C14] border-orange-400',
    rowBg: 'border-orange-500/25 bg-orange-500/5',
    label: 'Fuera del Meta',
    text: 'text-orange-400',
  },
  F: {
    badge: 'bg-rose-500 text-white border-rose-400',
    rowBg: 'border-rose-500/25 bg-rose-500/5',
    label: 'Muy Débil',
    text: 'text-rose-400',
  },
};

export const GEAR_STYLES: Record<string, { label: string; color: string }> = {
  Daño: { label: 'Daño', color: 'border-rose-500/40 bg-rose-500/10 text-rose-300' },
  Escudo: { label: 'Escudo', color: 'border-sky-500/40 bg-sky-500/10 text-sky-300' },
  Velocidad: { label: 'Velocidad', color: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300' },
  Salud: { label: 'Salud', color: 'border-teal-500/40 bg-teal-500/10 text-teal-300' },
  Visión: { label: 'Visión', color: 'border-amber-500/40 bg-amber-500/10 text-amber-300' },
  'Carga Gadget': { label: 'Carga Gadget', color: 'border-cyan-500/40 bg-cyan-500/10 text-cyan-300' },
  'Recarga Rápida': { label: 'Recarga Rápida', color: 'border-yellow-500/40 bg-yellow-500/10 text-yellow-300' },
  'Carga Súper': { label: 'Carga Súper', color: 'border-orange-500/40 bg-orange-500/10 text-orange-300' },
  'Velocidad Mítica': { label: 'Gear Mítico', color: 'border-[#F5B800]/50 bg-[#F5B800]/15 text-[#FFD43B]' },
  'Aceite Pegajoso': { label: 'Mítico (Aceite)', color: 'border-[#F5B800]/50 bg-[#F5B800]/15 text-[#FFD43B]' },
  'Murciélagos Rápidos': { label: 'Mítico (Súper)', color: 'border-[#F5B800]/50 bg-[#F5B800]/15 text-[#FFD43B]' },
  'Humo Persistente': { label: 'Mítico (Humo)', color: 'border-[#F5B800]/50 bg-[#F5B800]/15 text-[#FFD43B]' },
  'Hielo Extra': { label: 'Mítico (Frío)', color: 'border-[#F5B800]/50 bg-[#F5B800]/15 text-[#FFD43B]' },
  'Enduring Toxins': { label: 'Mítico (Veneno)', color: 'border-[#F5B800]/50 bg-[#F5B800]/15 text-[#FFD43B]' },
};
