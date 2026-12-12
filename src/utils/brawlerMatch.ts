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

export type GearRarity = 'superRare' | 'epic' | 'mythic';

export interface GearStyleMeta {
  id: number;
  rarity: GearRarity;
  rarityLabel: 'Superespecial' | 'Épico' | 'Mítico';
  label: string;
  shortEffect: string;
  color: string;
  cardClass: string;
  badgeClass: string;
  apiNames: string[];
}

export const GEAR_STYLES: Record<string, GearStyleMeta> = {
  Daño: {
    id: 62000002,
    rarity: 'superRare',
    rarityLabel: 'Superespecial',
    label: 'Daño',
    shortEffect: '+15% daño bajo el 50% de vida',
    color: 'border-sky-500/40 bg-sky-500/10 text-sky-300',
    cardClass: 'border-sky-500/40 bg-gradient-to-br from-sky-500/12 to-[#0B111D]',
    badgeClass: 'border-sky-400/40 bg-sky-500/15 text-sky-300',
    apiNames: ['DAMAGE'],
  },
  Escudo: {
    id: 62000004,
    rarity: 'superRare',
    rarityLabel: 'Superespecial',
    label: 'Escudo',
    shortEffect: '+900 PS de escudo regenerable',
    color: 'border-sky-500/40 bg-sky-500/10 text-sky-300',
    cardClass: 'border-sky-500/40 bg-gradient-to-br from-sky-500/12 to-[#0B111D]',
    badgeClass: 'border-sky-400/40 bg-sky-500/15 text-sky-300',
    apiNames: ['SHIELD'],
  },
  Velocidad: {
    id: 62000000,
    rarity: 'superRare',
    rarityLabel: 'Superespecial',
    label: 'Velocidad',
    shortEffect: '+15% velocidad en arbustos',
    color: 'border-sky-500/40 bg-sky-500/10 text-sky-300',
    cardClass: 'border-sky-500/40 bg-gradient-to-br from-sky-500/12 to-[#0B111D]',
    badgeClass: 'border-sky-400/40 bg-sky-500/15 text-sky-300',
    apiNames: ['SPEED'],
  },
  Salud: {
    id: 62000001,
    rarity: 'superRare',
    rarityLabel: 'Superespecial',
    label: 'Salud',
    shortEffect: '+50% regeneración pasiva de vida',
    color: 'border-sky-500/40 bg-sky-500/10 text-sky-300',
    cardClass: 'border-sky-500/40 bg-gradient-to-br from-sky-500/12 to-[#0B111D]',
    badgeClass: 'border-sky-400/40 bg-sky-500/15 text-sky-300',
    apiNames: ['HEALTH', 'HEAL'],
  },
  Visión: {
    id: 62000003,
    rarity: 'superRare',
    rarityLabel: 'Superespecial',
    label: 'Visión',
    shortEffect: 'Revela enemigos en hierba 2s',
    color: 'border-sky-500/40 bg-sky-500/10 text-sky-300',
    cardClass: 'border-sky-500/40 bg-gradient-to-br from-sky-500/12 to-[#0B111D]',
    badgeClass: 'border-sky-400/40 bg-sky-500/15 text-sky-300',
    apiNames: ['VISION'],
  },
  'Enfriamiento de Gadget': {
    id: 62000017,
    rarity: 'superRare',
    rarityLabel: 'Superespecial',
    label: 'Enfriamiento de Gadget',
    shortEffect: '-15% tiempo de carga del Gadget',
    color: 'border-sky-500/40 bg-sky-500/10 text-sky-300',
    cardClass: 'border-sky-500/40 bg-gradient-to-br from-sky-500/12 to-[#0B111D]',
    badgeClass: 'border-sky-400/40 bg-sky-500/15 text-sky-300',
    apiNames: ['GADGET COOLDOWN', 'GADGET CHARGE'],
  },
  'Velocidad de recarga': {
    id: 62000005,
    rarity: 'epic',
    rarityLabel: 'Épico',
    label: 'Velocidad de recarga',
    shortEffect: '+15% velocidad de recarga',
    color: 'border-purple-500/45 bg-purple-500/15 text-purple-300',
    cardClass: 'border-purple-500/45 bg-gradient-to-br from-purple-500/15 to-[#0B111D]',
    badgeClass: 'border-purple-400/45 bg-purple-500/20 text-purple-300',
    apiNames: ['RELOAD SPEED', 'RELOAD'],
  },
  'Carga de Súper': {
    id: 62000006,
    rarity: 'epic',
    rarityLabel: 'Épico',
    label: 'Carga de Súper',
    shortEffect: '+10% velocidad de carga del Súper',
    color: 'border-purple-500/45 bg-purple-500/15 text-purple-300',
    cardClass: 'border-purple-500/45 bg-gradient-to-br from-purple-500/15 to-[#0B111D]',
    badgeClass: 'border-purple-400/45 bg-purple-500/20 text-purple-300',
    apiNames: ['SUPER CHARGE'],
  },
  'Fuerza de mascota': {
    id: 62000014,
    rarity: 'epic',
    rarityLabel: 'Épico',
    label: 'Fuerza de mascota',
    shortEffect: '+25% daño y curación de mascotas',
    color: 'border-purple-500/45 bg-purple-500/15 text-purple-300',
    cardClass: 'border-purple-500/45 bg-gradient-to-br from-purple-500/15 to-[#0B111D]',
    badgeClass: 'border-purple-400/45 bg-purple-500/20 text-purple-300',
    apiNames: ['PET POWER'],
  },
  Cabezón: {
    id: 62000007,
    rarity: 'mythic',
    rarityLabel: 'Mítico',
    label: 'Cabezón',
    shortEffect: '+1000 PS extra al Súper de Tick',
    color: 'border-rose-500/50 bg-rose-500/15 text-rose-300',
    cardClass: 'border-rose-500/50 bg-gradient-to-br from-rose-500/15 to-[#0B111D]',
    badgeClass: 'border-rose-400/50 bg-rose-500/20 text-rose-300',
    apiNames: ['THICC HEAD'],
  },
  'Háblale a la mano': {
    id: 62000008,
    rarity: 'mythic',
    rarityLabel: 'Mítico',
    label: 'Háblale a la mano',
    shortEffect: '+1 casilla de alcance en Mano mágica',
    color: 'border-rose-500/50 bg-rose-500/15 text-rose-300',
    cardClass: 'border-rose-500/50 bg-gradient-to-br from-rose-500/15 to-[#0B111D]',
    badgeClass: 'border-rose-400/50 bg-rose-500/20 text-rose-300',
    apiNames: ['TALK TO THE HAND'],
  },
  Supertorreta: {
    id: 62000016,
    rarity: 'mythic',
    rarityLabel: 'Mítico',
    label: 'Supertorreta',
    shortEffect: '+20% curación en la torreta de Pam',
    color: 'border-rose-500/50 bg-rose-500/15 text-rose-300',
    cardClass: 'border-rose-500/50 bg-gradient-to-br from-rose-500/15 to-[#0B111D]',
    badgeClass: 'border-rose-400/50 bg-rose-500/20 text-rose-300',
    apiNames: ['SUPER TURRET'],
  },
  'Tormenta extenuante': {
    id: 62000012,
    rarity: 'mythic',
    rarityLabel: 'Mítico',
    label: 'Tormenta extenuante',
    shortEffect: '-20% daño rival dentro de la tormenta',
    color: 'border-rose-500/50 bg-rose-500/15 text-rose-300',
    cardClass: 'border-rose-500/50 bg-gradient-to-br from-rose-500/15 to-[#0B111D]',
    badgeClass: 'border-rose-400/50 bg-rose-500/20 text-rose-300',
    apiNames: ['EXHAUSTING STORM'],
  },
  Cuatrillizos: {
    id: 62000015,
    rarity: 'mythic',
    rarityLabel: 'Mítico',
    label: 'Cuatrillizos',
    shortEffect: '+1 cría extra en el Súper de Eve',
    color: 'border-rose-500/50 bg-rose-500/15 text-rose-300',
    cardClass: 'border-rose-500/50 bg-gradient-to-br from-rose-500/15 to-[#0B111D]',
    badgeClass: 'border-rose-400/50 bg-rose-500/20 text-rose-300',
    apiNames: ['QUADRUPLETS'],
  },
};

export const LEGACY_GEAR_META: Record<string, GearStyleMeta> = {
  'Veneno letal': {
    id: 62000009,
    rarity: 'mythic',
    rarityLabel: 'Mítico',
    label: 'Veneno letal',
    shortEffect: '+30% daño de veneno (retirado por Buffies)',
    color: 'border-rose-500/50 bg-rose-500/15 text-rose-300',
    cardClass: 'border-rose-500/50 bg-gradient-to-br from-rose-500/15 to-[#0B111D]',
    badgeClass: 'border-rose-400/50 bg-rose-500/20 text-rose-300',
    apiNames: ['ENDURING TOXINS'],
  },
  'Espinas pegajosas': {
    id: 62000010,
    rarity: 'mythic',
    rarityLabel: 'Mítico',
    label: 'Espinas pegajosas',
    shortEffect: '+30% ralentización de Súper (retirado por Buffies)',
    color: 'border-rose-500/50 bg-rose-500/15 text-rose-300',
    cardClass: 'border-rose-500/50 bg-gradient-to-br from-rose-500/15 to-[#0B111D]',
    badgeClass: 'border-rose-400/50 bg-rose-500/20 text-rose-300',
    apiNames: ['STICKY SPIKES'],
  },
  'Humo persistente': {
    id: 62000011,
    rarity: 'mythic',
    rarityLabel: 'Mítico',
    label: 'Humo persistente',
    shortEffect: '+2s duración del Súper (retirado por Buffies)',
    color: 'border-rose-500/50 bg-rose-500/15 text-rose-300',
    cardClass: 'border-rose-500/50 bg-gradient-to-br from-rose-500/15 to-[#0B111D]',
    badgeClass: 'border-rose-400/50 bg-rose-500/20 text-rose-300',
    apiNames: ['LINGERING SMOKE', 'PERSISTENT SMOKE'],
  },
  'Líquido pegajoso': {
    id: 62000013,
    rarity: 'mythic',
    rarityLabel: 'Mítico',
    label: 'Líquido pegajoso',
    shortEffect: 'Ralentiza 10% sobre aceite (retirado por Buffies)',
    color: 'border-rose-500/50 bg-rose-500/15 text-rose-300',
    cardClass: 'border-rose-500/50 bg-gradient-to-br from-rose-500/15 to-[#0B111D]',
    badgeClass: 'border-rose-400/50 bg-rose-500/20 text-rose-300',
    apiNames: ['STICKY OIL', 'STICKY GOO'],
  },
  'Tormenta de murciélagos': {
    id: 62000018,
    rarity: 'mythic',
    rarityLabel: 'Mítico',
    label: 'Tormenta de murciélagos',
    shortEffect: '+50% velocidad del Súper (retirado por Buffies)',
    color: 'border-rose-500/50 bg-rose-500/15 text-rose-300',
    cardClass: 'border-rose-500/50 bg-gradient-to-br from-rose-500/15 to-[#0B111D]',
    badgeClass: 'border-rose-400/50 bg-rose-500/20 text-rose-300',
    apiNames: ['BAT STORM', 'QUICK BATS', 'FAST BATS'],
  },
};

const ALL_GEAR_ENTRIES: Array<[string, GearStyleMeta]> = [
  ...Object.entries(GEAR_STYLES),
  ...Object.entries(LEGACY_GEAR_META),
];

const GEAR_BY_ID = new Map<number, string>();
const GEAR_BY_NORM = new Map<string, string>();

for (const [canonical, meta] of ALL_GEAR_ENTRIES) {
  GEAR_BY_ID.set(meta.id, canonical);
  GEAR_BY_NORM.set(normalizeKey(canonical), canonical);
  for (const apiName of meta.apiNames) {
    GEAR_BY_NORM.set(normalizeKey(apiName), canonical);
  }
}

const EXTRA_GEAR_ALIASES: Record<string, string> = {
  cargagadget: 'Enfriamiento de Gadget',
  enfriamientogadget: 'Enfriamiento de Gadget',
  tiempodecargadelgadget: 'Enfriamiento de Gadget',
  recargadelgadget: 'Enfriamiento de Gadget',
  gadgetgear: 'Enfriamiento de Gadget',
  '1gadget': 'Enfriamiento de Gadget',
  recargarapida: 'Velocidad de recarga',
  fastreload: 'Velocidad de recarga',
  reloadgear: 'Velocidad de recarga',
  cargasuper: 'Carga de Súper',
  supercarga: 'Carga de Súper',
  superchargegear: 'Carga de Súper',
  poderdelcompanero: 'Fuerza de mascota',
  petpowergear: 'Fuerza de mascota',
  fuerzamascota: 'Fuerza de mascota',
  cabezon: 'Cabezón',
  supercabezon: 'Cabezón',
  hablalealamano: 'Háblale a la mano',
  hablacolamano: 'Háblale a la mano',
  talktothehand: 'Háblale a la mano',
  supertorreta: 'Supertorreta',
  tormentaextenuante: 'Tormenta extenuante',
  tormentaagotadora: 'Tormenta extenuante',
  cuatrillizos: 'Cuatrillizos',
  aceitepegajoso: 'Líquido pegajoso',
  liquidopegajoso: 'Líquido pegajoso',
  murcielagosrapidos: 'Tormenta de murciélagos',
  tormentademurcielagos: 'Tormenta de murciélagos',
  venenoletal: 'Veneno letal',
  espinaspegajosas: 'Espinas pegajosas',
  humopersistente: 'Humo persistente',
  damagegear: 'Daño',
  shieldgear: 'Escudo',
  speedgear: 'Velocidad',
  healthgear: 'Salud',
  healgear: 'Salud',
  visiongear: 'Visión',
};

export function mapApiGearToSpanish(rawName: string, rawId?: number): string {
  if (typeof rawId === 'number' && Number.isFinite(rawId)) {
    const byId = GEAR_BY_ID.get(rawId);
    if (byId) return byId;
  }

  const trimmed = (rawName ?? '').trim();
  if (!trimmed) return '';

  const norm = normalizeKey(trimmed);
  if (!norm) return trimmed;

  return GEAR_BY_NORM.get(norm) ?? EXTRA_GEAR_ALIASES[norm] ?? trimmed;
}

export function getGearMeta(gearName: string): GearStyleMeta & { canonical: string } {
  const canonical = mapApiGearToSpanish(gearName);
  const found = GEAR_STYLES[canonical] ?? LEGACY_GEAR_META[canonical];
  if (found) {
    return { ...found, canonical };
  }
  return {
    id: 0,
    rarity: 'superRare',
    rarityLabel: 'Superespecial',
    label: canonical || gearName,
    shortEffect: 'Refuerzo de combate',
    color: 'border-sky-500/40 bg-sky-500/10 text-sky-300',
    cardClass: 'border-sky-500/40 bg-gradient-to-br from-sky-500/12 to-[#0B111D]',
    badgeClass: 'border-sky-400/40 bg-sky-500/15 text-sky-300',
    apiNames: [],
    canonical: canonical || gearName,
  };
}

export function gearMatchesOwned(recommendedGear: string, ownedGears?: string[]): boolean {
  if (!ownedGears || ownedGears.length === 0) return false;
  const targetNorm = normalizeKey(mapApiGearToSpanish(recommendedGear));
  if (!targetNorm) return false;
  return ownedGears.some((owned) => normalizeKey(mapApiGearToSpanish(owned)) === targetNorm);
}

