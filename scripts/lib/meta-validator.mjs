export const BRAWLIFY_BRAWLERS_URL = 'https://api.brawlapi.com/v1/brawlers';
export const BRAWLIFY_MAPS_URL = 'https://api.brawlapi.com/v1/maps';

export const VALID_TIERS = new Set(['S', 'A', 'B', 'C', 'D', 'F']);
export const VALID_PATCH_TYPES = new Set(['buff', 'nerf', 'rework', 'new']);
export const VALID_AUTO_UPDATE_CATEGORIES = new Set([
  'patch',
  'meta_shift',
  'new_brawler',
]);
export const VALID_AUTO_UPDATE_CHANGE_TYPES = new Set([
  'tier_up',
  'tier_down',
  'build_change',
  'new_brawler',
  'buff',
  'nerf',
  'rework',
]);

export const MODE_ALIASES = {
  'Gem Grab': ['Atrapagemas'],
  'Brawl Ball': ['Balón Brawl', 'Balon Brawl'],
  'Hot Zone': ['Zona Restringida'],
  Knockout: ['Noqueo'],
  Bounty: ['Caza Estelar'],
  Heist: ['Atraco'],
  'Solo Showdown': ['Supervivencia Solo', 'Supervivencia'],
  'Duo Showdown': ['Supervivencia Dúo', 'Supervivencia Duo'],
  'Trio Showdown': ['Supervivencia Trío', 'Supervivencia Trio'],
  Duels: ['Duelos'],
  Wipeout: ['Destrucción', 'Destruccion'],
  'Brawl Hockey': ['Brawl Hockey'],
  'Super Hockey': ['Súper Hockey', 'Super Hockey'],
  'Basket Brawl': ['Baloncesto Brawl'],
  'Brawl Arena': ['Brawl Arena'],
  'Loaded Showdown': ['Supervivencia Cargada'],
  'Mega Showdown': ['Mega Supervivencia'],
};

export const VALID_MODES = new Set(Object.keys(MODE_ALIASES));

export const ABILITY_ALIASES = {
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

export const EPIC_AND_MYTHIC_GEARS = new Set([
  'Velocidad de recarga',
  'Carga de Súper',
  'Fuerza de mascota',
  'Cabezón',
  'Háblale a la mano',
  'Supertorreta',
  'Tormenta extenuante',
  'Cuatrillizos',
]);

const GEAR_ALIASES = {
  damage: 'Daño',
  damagegear: 'Daño',
  dano: 'Daño',
  shield: 'Escudo',
  shieldgear: 'Escudo',
  escudo: 'Escudo',
  speed: 'Velocidad',
  speedgear: 'Velocidad',
  velocidad: 'Velocidad',
  health: 'Salud',
  healthgear: 'Salud',
  heal: 'Salud',
  healgear: 'Salud',
  salud: 'Salud',
  vision: 'Visión',
  visiongear: 'Visión',
  gadgetcharge: 'Enfriamiento de Gadget',
  gadgetcooldown: 'Enfriamiento de Gadget',
  gadgetgear: 'Enfriamiento de Gadget',
  cargagadget: 'Enfriamiento de Gadget',
  enfriamientogadget: 'Enfriamiento de Gadget',
  enfriamientodegadget: 'Enfriamiento de Gadget',
  tiempodecargadelgadget: 'Enfriamiento de Gadget',
  recargadelgadget: 'Enfriamiento de Gadget',
  '1gadget': 'Enfriamiento de Gadget',
  reload: 'Velocidad de recarga',
  reloadspeed: 'Velocidad de recarga',
  fastreload: 'Velocidad de recarga',
  reloadgear: 'Velocidad de recarga',
  recargarapida: 'Velocidad de recarga',
  velocidadderecarga: 'Velocidad de recarga',
  supercharge: 'Carga de Súper',
  superchargegear: 'Carga de Súper',
  cargasuper: 'Carga de Súper',
  cargadesuper: 'Carga de Súper',
  supercarga: 'Carga de Súper',
  petpower: 'Fuerza de mascota',
  petpowergear: 'Fuerza de mascota',
  fuerzademascota: 'Fuerza de mascota',
  fuerzamascota: 'Fuerza de mascota',
  poderdelcompanero: 'Fuerza de mascota',
  thicchead: 'Cabezón',
  cabezon: 'Cabezón',
  supercabezon: 'Cabezón',
  talktothehand: 'Háblale a la mano',
  hablalealamano: 'Háblale a la mano',
  superturret: 'Supertorreta',
  supertorreta: 'Supertorreta',
  exhaustingstorm: 'Tormenta extenuante',
  tormentaextenuante: 'Tormenta extenuante',
  tormentaagotadora: 'Tormenta extenuante',
  quadruplets: 'Cuatrillizos',
  cuatrillizos: 'Cuatrillizos',
};

export function slugifyBrawler(name) {
  return String(name ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function normalizeKey(text) {
  return String(text ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

export async function fetchJson(url, userAgent = 'BrawlMetaPro-Validator/1.0') {
  const res = await fetch(url, {
    headers: { 'User-Agent': userAgent },
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} al consultar ${url}`);
  }
  return res.json();
}

export async function fetchBrawlifyContext(userAgent = 'BrawlMetaPro-Validator/1.0') {
  const [brawlersRes, mapsRes] = await Promise.all([
    fetchJson(BRAWLIFY_BRAWLERS_URL, userAgent),
    fetchJson(BRAWLIFY_MAPS_URL, userAgent),
  ]);

  const brawlers = Array.isArray(brawlersRes?.list) ? brawlersRes.list : [];
  const maps = Array.isArray(mapsRes?.list) ? mapsRes.list : [];

  const brawlerBySlug = new Map();
  const brawlerById = new Map();
  const brawlerNames = new Set();
  const brawlerNameByNorm = new Map();

  for (const b of brawlers) {
    if (!b?.name) continue;
    const slug = slugifyBrawler(b.name);
    brawlerBySlug.set(slug, b);
    if (Number.isFinite(Number(b.id))) {
      brawlerById.set(Number(b.id), b);
    }
    brawlerNames.add(b.name);
    brawlerNameByNorm.set(normalizeKey(b.name), b.name);
  }

  const enabledMaps = new Set();
  const enabledMapByNorm = new Map();
  const mapsByMode = {};

  for (const m of maps) {
    if (!m || m.disabled || !m.name) continue;
    enabledMaps.add(m.name);
    enabledMapByNorm.set(normalizeKey(m.name), m.name);
    const modeName = m.gameMode?.name || 'Other';
    mapsByMode[modeName] ??= [];
    if (!mapsByMode[modeName].includes(m.name)) {
      mapsByMode[modeName].push(m.name);
    }
  }

  return {
    brawlers,
    brawlerBySlug,
    brawlerById,
    brawlerNames,
    brawlerNameByNorm,
    aheadOfApiSlugs: new Set(),
    maps,
    enabledMaps,
    enabledMapByNorm,
    mapsByMode,
  };
}

function formatOfficialDisplayName(rawName) {
  const clean = String(rawName ?? '').trim();
  if (!clean) return '';
  return clean
    .toLowerCase()
    .replace(/(^|[\s\-./&])([a-záéíóúüñ0-9])/g, (_, sep, ch) => `${sep}${ch.toUpperCase()}`)
    .replace(/\bMr\.\s*p\b/gi, 'Mr. P')
    .replace(/\bL\s*&\s*L\b/gi, 'Larry & Lawrie')
    .replace(/\bR-T\b/gi, 'R-T')
    .replace(/\b8-Bit\b/gi, '8-Bit');
}

function slugToDisplayName(slug) {
  return String(slug ?? '')
    .split('-')
    .filter(Boolean)
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join(' ');
}

export function mergeSupercellBrawlersIntoContext(ctx, officialBrawlers = [], currentMeta = {}) {
  if (!ctx || !Array.isArray(officialBrawlers) || officialBrawlers.length === 0) {
    return { addedFromSupercell: [], updatedAbilitiesFromSupercell: [] };
  }

  const addedFromSupercell = [];
  const updatedAbilitiesFromSupercell = [];

  for (const sc of officialBrawlers) {
    if (!sc?.name) continue;
    if (sc.name.trim().toLowerCase().includes('buzz lightyear')) continue;
    const slug = slugifyBrawler(sc.name);
    const metaEntry = currentMeta?.[slug];
    const existing = ctx.brawlerById.get(Number(sc.id)) ?? ctx.brawlerBySlug.get(slug);

    if (existing) {
      let addedAbility = false;
      existing.starPowers = Array.isArray(existing.starPowers) ? [...existing.starPowers] : [];
      existing.gadgets = Array.isArray(existing.gadgets) ? [...existing.gadgets] : [];
      for (const sp of sc.starPowers ?? []) {
        const spNorm = normalizeKey(sp.name);
        if (!existing.starPowers.some((e) => e.id === sp.id || normalizeKey(e.name) === spNorm)) {
          existing.starPowers.push({ id: sp.id, name: formatOfficialDisplayName(sp.name) });
          addedAbility = true;
        }
      }
      for (const gd of sc.gadgets ?? []) {
        const gdNorm = normalizeKey(gd.name);
        if (!existing.gadgets.some((e) => e.id === gd.id || normalizeKey(e.name) === gdNorm)) {
          existing.gadgets.push({ id: gd.id, name: formatOfficialDisplayName(gd.name) });
          addedAbility = true;
        }
      }
      if (addedAbility) {
        updatedAbilitiesFromSupercell.push(existing.name);
      }
      continue;
    }

    const displayName = metaEntry?.displayName?.trim() || formatOfficialDisplayName(sc.name);
    const rarityName = metaEntry?.rarity?.trim() || 'Mythic';
    const className = metaEntry?.className?.trim() || 'Damage Dealer';
    const synth = {
      id: Number(sc.id),
      name: displayName,
      rarity: { name: rarityName },
      class: { name: className },
      starPowers: (sc.starPowers ?? []).map((sp) => ({
        id: Number(sp.id),
        name: formatOfficialDisplayName(sp.name),
      })),
      gadgets: (sc.gadgets ?? []).map((gd) => ({
        id: Number(gd.id),
        name: formatOfficialDisplayName(gd.name),
      })),
      source: 'supercell',
    };

    ctx.brawlers.push(synth);
    ctx.brawlerBySlug.set(slug, synth);
    if (Number.isFinite(synth.id)) {
      ctx.brawlerById.set(synth.id, synth);
    }
    ctx.brawlerNames.add(displayName);
    ctx.brawlerNameByNorm.set(normalizeKey(displayName), displayName);
    ctx.brawlerNameByNorm.set(normalizeKey(sc.name), displayName);
    addedFromSupercell.push(displayName);
  }

  return { addedFromSupercell, updatedAbilitiesFromSupercell };
}

export function enrichContextWithMetaBrawlers(ctx, meta = {}) {
  if (!ctx || !meta || typeof meta !== 'object') return [];
  ctx.aheadOfApiSlugs ??= new Set();
  const aheadList = [];

  for (const [slug, entry] of Object.entries(meta)) {
    if (!entry || typeof entry !== 'object') continue;
    if (ctx.brawlerBySlug.has(slug)) continue;
    const displayName =
      typeof entry.displayName === 'string' && entry.displayName.trim()
        ? entry.displayName.trim()
        : slugToDisplayName(slug);

    ctx.aheadOfApiSlugs.add(slug);
    ctx.brawlerNames.add(displayName);
    ctx.brawlerNameByNorm.set(normalizeKey(displayName), displayName);
    ctx.brawlerNameByNorm.set(normalizeKey(slug), displayName);
    aheadList.push({ slug, name: displayName });
  }

  return aheadList;
}

export function extractValidGears(matchSource) {
  const startIdx = matchSource.indexOf('export const GEAR_STYLES');
  if (startIdx === -1) {
    throw new Error('No se encontró GEAR_STYLES en src/utils/brawlerMatch.ts');
  }
  const endIdx = matchSource.indexOf('};', startIdx);
  const block = matchSource.slice(startIdx, endIdx === -1 ? undefined : endIdx + 2);
  const bodyStart = block.indexOf('=');
  const objectStart = block.indexOf('{', bodyStart);
  const objectBody = block.slice(objectStart + 1);

  const validGears = new Set();
  const keyRegex = /^\s*(?:'([^']+)'|"([^"]+)"|([^\s:{}]+))\s*:\s*\{/gm;
  let match;
  while ((match = keyRegex.exec(objectBody)) !== null) {
    const key = match[1] ?? match[2] ?? match[3];
    if (key) validGears.add(key);
  }

  if (validGears.size === 0) {
    throw new Error('No se pudieron extraer claves de GEAR_STYLES');
  }
  return validGears;
}

export function canonicalizeGear(gear, validGears) {
  if (!isNonEmptyString(gear)) return null;
  const trimmed = gear.trim();
  if (validGears.has(trimmed)) return trimmed;

  const norm = normalizeKey(trimmed);
  for (const valid of validGears) {
    if (normalizeKey(valid) === norm) return valid;
  }

  const mapped = GEAR_ALIASES[norm];
  if (mapped && validGears.has(mapped)) return mapped;

  return null;
}

const MODE_BY_NORM = (() => {
  const map = new Map();
  for (const [mode, aliases] of Object.entries(MODE_ALIASES)) {
    map.set(normalizeKey(mode), mode);
    for (const alias of aliases) {
      map.set(normalizeKey(alias), mode);
    }
  }
  return map;
})();

export function canonicalizeMode(mode) {
  if (!isNonEmptyString(mode)) return null;
  const trimmed = mode.trim();
  if (VALID_MODES.has(trimmed)) return trimmed;
  return MODE_BY_NORM.get(normalizeKey(trimmed)) ?? null;
}

export function resolveApiAbilityName(list, targetName) {
  if (!Array.isArray(list) || !isNonEmptyString(targetName)) return null;
  const target = normalizeKey(targetName);
  const byNorm = new Map();
  for (const item of list) {
    if (item?.name) byNorm.set(normalizeKey(item.name), item.name);
  }
  if (byNorm.has(target)) return byNorm.get(target);
  for (const alias of ABILITY_ALIASES[target] ?? []) {
    if (byNorm.has(alias)) return byNorm.get(alias);
  }
  return null;
}

export function abilityMatches(list, targetName) {
  return resolveApiAbilityName(list, targetName) !== null;
}

function dedupeStrings(arr) {
  const seen = new Set();
  const out = [];
  for (const item of arr) {
    if (!seen.has(item)) {
      seen.add(item);
      out.push(item);
    }
  }
  return out;
}

export function sanitizeMetaEntry(entry, apiBrawler, ctx, validGears, previousEntry = null) {
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return null;

  const sanitizeList = (arr, mapperFn, fallbackArr) => {
    const source = Array.isArray(arr) ? arr : [];
    const mapped = dedupeStrings(
      source.map(mapperFn).filter((v) => isNonEmptyString(v))
    );
    if (mapped.length > 0) return mapped;
    if (Array.isArray(fallbackArr) && fallbackArr.length > 0) {
      return dedupeStrings(
        fallbackArr.map(mapperFn).filter((v) => isNonEmptyString(v))
      );
    }
    return [];
  };

  const resolveSp = (val) => {
    if (!isNonEmptyString(val)) return '';
    return resolveApiAbilityName(apiBrawler?.starPowers, val) ?? val.trim();
  };

  const resolveGadget = (val) => {
    if (!isNonEmptyString(val)) return '';
    return resolveApiAbilityName(apiBrawler?.gadgets, val) ?? val.trim();
  };

  const resolveEsText = (val, prevVal, prevEn, nextEn) => {
    if (isNonEmptyString(val)) return val.trim();
    if (
      isNonEmptyString(prevVal) &&
      isNonEmptyString(prevEn) &&
      isNonEmptyString(nextEn) &&
      normalizeKey(prevEn) === normalizeKey(nextEn)
    ) {
      return prevVal.trim();
    }
    return undefined;
  };

  const resolvedSp3 = resolveSp(entry.build3v3?.starPower);
  const resolvedGd3 = resolveGadget(entry.build3v3?.gadget);
  const resolvedSpAlt = resolveSp(entry.buildAlt?.starPower);
  const resolvedGdAlt = resolveGadget(entry.buildAlt?.gadget);

  const cleanText = (v) => (typeof v === 'string' ? v.trim() : v);
  const cleanHc = cleanText(entry.hyperchargeName);
  const cleanHcEs = resolveEsText(
    entry.hyperchargeNameEs,
    previousEntry?.hyperchargeNameEs,
    previousEntry?.hyperchargeName,
    cleanHc
  );
  const sp3Es = resolveEsText(
    entry.build3v3?.starPowerEs,
    previousEntry?.build3v3?.starPowerEs,
    previousEntry?.build3v3?.starPower,
    resolvedSp3
  );
  const gd3Es = resolveEsText(
    entry.build3v3?.gadgetEs,
    previousEntry?.build3v3?.gadgetEs,
    previousEntry?.build3v3?.gadget,
    resolvedGd3
  );
  const spAltEs = resolveEsText(
    entry.buildAlt?.starPowerEs,
    previousEntry?.buildAlt?.starPowerEs,
    previousEntry?.buildAlt?.starPower,
    resolvedSpAlt
  );
  const gdAltEs = resolveEsText(
    entry.buildAlt?.gadgetEs,
    previousEntry?.buildAlt?.gadgetEs,
    previousEntry?.buildAlt?.gadget,
    resolvedGdAlt
  );

  const rawDiff = typeof entry.difficulty === 'string' && /^\d+$/.test(entry.difficulty.trim())
    ? Number(entry.difficulty.trim())
    : entry.difficulty;
  const difficulty = typeof rawDiff === 'number' && Number.isFinite(rawDiff)
    ? Math.round(rawDiff)
    : rawDiff;

  const gearsPrimary3 = sanitizeList(
    entry.build3v3?.gearsPrimary,
    (g) => canonicalizeGear(g, validGears),
    null
  );
  const gearsPrimaryReason3 = isNonEmptyString(entry.build3v3?.gearsPrimaryReason)
    ? cleanText(entry.build3v3.gearsPrimaryReason)
    : isNonEmptyString(previousEntry?.build3v3?.gearsPrimaryReason)
      ? cleanText(previousEntry.build3v3.gearsPrimaryReason)
      : undefined;
  const gearsSituational3 = sanitizeList(
    entry.build3v3?.gearsSituational,
    (g) => canonicalizeGear(g, validGears),
    null
  );
  const gearsSituationalReason3 = isNonEmptyString(entry.build3v3?.gearsSituationalReason)
    ? cleanText(entry.build3v3.gearsSituationalReason)
    : isNonEmptyString(previousEntry?.build3v3?.gearsSituationalReason)
      ? cleanText(previousEntry.build3v3.gearsSituationalReason)
      : undefined;

  const gearsPrimaryAlt = sanitizeList(
    entry.buildAlt?.gearsPrimary,
    (g) => canonicalizeGear(g, validGears),
    previousEntry?.buildAlt?.gearsPrimary
  );
  const gearsPrimaryReasonAlt = isNonEmptyString(entry.buildAlt?.gearsPrimaryReason)
    ? cleanText(entry.buildAlt.gearsPrimaryReason)
    : isNonEmptyString(previousEntry?.buildAlt?.gearsPrimaryReason)
      ? cleanText(previousEntry.buildAlt.gearsPrimaryReason)
      : undefined;
  const gearsSituationalAlt = sanitizeList(
    entry.buildAlt?.gearsSituational,
    (g) => canonicalizeGear(g, validGears),
    previousEntry?.buildAlt?.gearsSituational
  );
  const gearsSituationalReasonAlt = isNonEmptyString(entry.buildAlt?.gearsSituationalReason)
    ? cleanText(entry.buildAlt.gearsSituationalReason)
    : isNonEmptyString(previousEntry?.buildAlt?.gearsSituationalReason)
      ? cleanText(previousEntry.buildAlt.gearsSituationalReason)
      : undefined;

  const cleanDisplayName = isNonEmptyString(entry.displayName)
    ? cleanText(entry.displayName)
    : isNonEmptyString(previousEntry?.displayName)
      ? cleanText(previousEntry.displayName)
      : undefined;
  const cleanRarity = isNonEmptyString(entry.rarity)
    ? cleanText(entry.rarity)
    : isNonEmptyString(previousEntry?.rarity)
      ? cleanText(previousEntry.rarity)
      : undefined;
  const cleanClassName = isNonEmptyString(entry.className)
    ? cleanText(entry.className)
    : isNonEmptyString(previousEntry?.className)
      ? cleanText(previousEntry.className)
      : undefined;
  const cleanOfficialId = Number.isInteger(entry.officialId)
    ? entry.officialId
    : Number.isInteger(previousEntry?.officialId)
      ? previousEntry.officialId
      : undefined;

  return {
    ...(cleanDisplayName ? { displayName: cleanDisplayName } : {}),
    ...(cleanRarity ? { rarity: cleanRarity } : {}),
    ...(cleanClassName ? { className: cleanClassName } : {}),
    ...(cleanOfficialId !== undefined ? { officialId: cleanOfficialId } : {}),
    tier3v3: typeof entry.tier3v3 === 'string' ? entry.tier3v3.trim().toUpperCase() : entry.tier3v3,
    tierSolo: typeof entry.tierSolo === 'string' ? entry.tierSolo.trim().toUpperCase() : entry.tierSolo,
    metaVerdict: cleanText(entry.metaVerdict),
    hasBuffies: entry.hasBuffies,
    buffiesSummary: cleanText(entry.buffiesSummary),
    hyperchargeName: cleanHc,
    ...(cleanHcEs ? { hyperchargeNameEs: cleanHcEs } : {}),
    hyperchargeTip: cleanText(entry.hyperchargeTip),
    build3v3: {
      starPower: resolvedSp3,
      ...(sp3Es ? { starPowerEs: sp3Es } : {}),
      starPowerReason: cleanText(entry.build3v3?.starPowerReason),
      gadget: resolvedGd3,
      ...(gd3Es ? { gadgetEs: gd3Es } : {}),
      gadgetReason: cleanText(entry.build3v3?.gadgetReason),
      gearsPrimary: gearsPrimary3,
      ...(gearsPrimaryReason3 ? { gearsPrimaryReason: gearsPrimaryReason3 } : {}),
      gearsSituational: gearsSituational3,
      ...(gearsSituationalReason3 ? { gearsSituationalReason: gearsSituationalReason3 } : {}),
    },
    buildAlt: {
      modeLabel: cleanText(entry.buildAlt?.modeLabel),
      starPower: resolvedSpAlt,
      ...(spAltEs ? { starPowerEs: spAltEs } : {}),
      gadget: resolvedGdAlt,
      ...(gdAltEs ? { gadgetEs: gdAltEs } : {}),
      reason: cleanText(entry.buildAlt?.reason),
      ...(gearsPrimaryAlt.length > 0 ? { gearsPrimary: gearsPrimaryAlt } : {}),
      ...(gearsPrimaryReasonAlt ? { gearsPrimaryReason: gearsPrimaryReasonAlt } : {}),
      ...(gearsSituationalAlt.length > 0 ? { gearsSituational: gearsSituationalAlt } : {}),
      ...(gearsSituationalReasonAlt ? { gearsSituationalReason: gearsSituationalReasonAlt } : {}),
    },
    howToPlay: Array.isArray(entry.howToPlay)
      ? entry.howToPlay.map(cleanText).filter((t) => isNonEmptyString(t))
      : entry.howToPlay,
    bestModes: sanitizeList(
      entry.bestModes,
      (m) => canonicalizeMode(m),
      previousEntry?.bestModes
    ),
    bestMaps: sanitizeList(
      entry.bestMaps,
      (m) => ctx.enabledMapByNorm.get(normalizeKey(m)) ?? null,
      previousEntry?.bestMaps
    ),
    avoidMaps: sanitizeList(
      entry.avoidMaps,
      (m) => ctx.enabledMapByNorm.get(normalizeKey(m)) ?? null,
      previousEntry?.avoidMaps
    ),
    strongAgainst: sanitizeList(
      entry.strongAgainst,
      (b) => ctx.brawlerNameByNorm.get(normalizeKey(b)) ?? null,
      previousEntry?.strongAgainst
    ),
    weakAgainst: sanitizeList(
      entry.weakAgainst,
      (b) => ctx.brawlerNameByNorm.get(normalizeKey(b)) ?? null,
      previousEntry?.weakAgainst
    ),
    difficulty,
  };
}

export function validateMetaEntry(slug, entry, apiBrawler, ctx, validGears, options = {}) {
  const {
    requireSpanishNames = false,
    requireDetailedGears = false,
    allowAheadOfApi = false,
  } = options ?? {};
  const errors = [];

  if (!apiBrawler && !allowAheadOfApi) {
    return [`[${slug}] Slug no encontrado en la API de Brawlify`];
  }
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
    return [`[${slug}] La ficha debe ser un objeto JSON válido`];
  }

  const requiredStringFields = [
    'metaVerdict',
    'buffiesSummary',
    'hyperchargeName',
    'hyperchargeTip',
  ];
  for (const field of requiredStringFields) {
    if (!isNonEmptyString(entry[field])) {
      errors.push(`[${slug}] Falta o está vacío el campo "${field}"`);
    }
  }

  if (requireSpanishNames || entry.hyperchargeNameEs !== undefined) {
    if (!isNonEmptyString(entry.hyperchargeNameEs)) {
      errors.push(`[${slug}] Falta o es inválido el campo "hyperchargeNameEs"`);
    }
  }

  if (!VALID_TIERS.has(entry.tier3v3) || !VALID_TIERS.has(entry.tierSolo)) {
    errors.push(`[${slug}] Tier inválido: ${entry.tier3v3} / ${entry.tierSolo}`);
  }
  if (typeof entry.hasBuffies !== 'boolean') {
    errors.push(`[${slug}] hasBuffies debe ser boolean`);
  }

  const checkBuffiesGear = (gearList, locationLabel) => {
    if (entry.hasBuffies === true && Array.isArray(gearList)) {
      for (const gear of gearList) {
        if (EPIC_AND_MYTHIC_GEARS.has(gear)) {
          errors.push(
            `[${slug}] ${locationLabel} no puede incluir el refuerzo épico/mítico "${gear}" porque tiene Buffies`
          );
        }
      }
    }
  };

  if (!entry.build3v3 || typeof entry.build3v3 !== 'object') {
    errors.push(`[${slug}] Falta el objeto "build3v3"`);
  } else {
    for (const f of ['starPower', 'starPowerReason', 'gadget', 'gadgetReason']) {
      if (!isNonEmptyString(entry.build3v3[f])) {
        errors.push(`[${slug}] Falta o está vacío "build3v3.${f}"`);
      }
    }
    for (const f of ['starPowerEs', 'gadgetEs']) {
      if (requireSpanishNames || entry.build3v3[f] !== undefined) {
        if (!isNonEmptyString(entry.build3v3[f])) {
          errors.push(`[${slug}] Falta o es inválido "build3v3.${f}"`);
        }
      }
    }
    if (!Array.isArray(entry.build3v3.gearsPrimary) || entry.build3v3.gearsPrimary.length < (requireDetailedGears ? 2 : 1)) {
      errors.push(
        `[${slug}] build3v3.gearsPrimary debe incluir ${requireDetailedGears ? '2 refuerzos válidos' : 'al menos 1 gear válido'}`
      );
    } else {
      if (requireDetailedGears && entry.build3v3.gearsPrimary.length !== 2) {
        errors.push(`[${slug}] build3v3.gearsPrimary debe tener exactamente 2 refuerzos`);
      }
      for (const gear of entry.build3v3.gearsPrimary) {
        if (!validGears.has(gear)) {
          errors.push(`[${slug}] Gear sin estilo en GEAR_STYLES: "${gear}"`);
        }
      }
    }
    if (!Array.isArray(entry.build3v3.gearsSituational)) {
      errors.push(`[${slug}] build3v3.gearsSituational debe ser un array`);
    } else {
      if (
        requireDetailedGears &&
        (entry.build3v3.gearsSituational.length < 1 || entry.build3v3.gearsSituational.length > 2)
      ) {
        errors.push(`[${slug}] build3v3.gearsSituational debe incluir 1 o 2 refuerzos`);
      }
      for (const gear of entry.build3v3.gearsSituational) {
        if (!validGears.has(gear)) {
          errors.push(`[${slug}] Gear sin estilo en GEAR_STYLES: "${gear}"`);
        }
      }
    }
    for (const f of ['gearsPrimaryReason', 'gearsSituationalReason']) {
      if (requireDetailedGears || entry.build3v3[f] !== undefined) {
        if (!isNonEmptyString(entry.build3v3[f])) {
          errors.push(`[${slug}] Falta o es inválido "build3v3.${f}"`);
        }
      }
    }
    checkBuffiesGear(entry.build3v3.gearsPrimary, 'build3v3.gearsPrimary');
    checkBuffiesGear(entry.build3v3.gearsSituational, 'build3v3.gearsSituational');
  }

  if (!entry.buildAlt || typeof entry.buildAlt !== 'object') {
    errors.push(`[${slug}] Falta el objeto "buildAlt"`);
  } else {
    for (const f of ['modeLabel', 'starPower', 'gadget', 'reason']) {
      if (!isNonEmptyString(entry.buildAlt[f])) {
        errors.push(`[${slug}] Falta o está vacío "buildAlt.${f}"`);
      }
    }
    for (const f of ['starPowerEs', 'gadgetEs']) {
      if (requireSpanishNames || entry.buildAlt[f] !== undefined) {
        if (!isNonEmptyString(entry.buildAlt[f])) {
          errors.push(`[${slug}] Falta o es inválido "buildAlt.${f}"`);
        }
      }
    }
    if (requireDetailedGears || entry.buildAlt.gearsPrimary !== undefined) {
      if (!Array.isArray(entry.buildAlt.gearsPrimary) || entry.buildAlt.gearsPrimary.length !== 2) {
        errors.push(`[${slug}] buildAlt.gearsPrimary debe incluir exactamente 2 refuerzos válidos`);
      } else {
        for (const gear of entry.buildAlt.gearsPrimary) {
          if (!validGears.has(gear)) {
            errors.push(`[${slug}] Gear sin estilo en buildAlt.gearsPrimary: "${gear}"`);
          }
        }
      }
    }
    if (requireDetailedGears || entry.buildAlt.gearsSituational !== undefined) {
      if (
        !Array.isArray(entry.buildAlt.gearsSituational) ||
        entry.buildAlt.gearsSituational.length < 1 ||
        entry.buildAlt.gearsSituational.length > 2
      ) {
        errors.push(`[${slug}] buildAlt.gearsSituational debe incluir 1 o 2 refuerzos válidos`);
      } else {
        for (const gear of entry.buildAlt.gearsSituational) {
          if (!validGears.has(gear)) {
            errors.push(`[${slug}] Gear sin estilo en buildAlt.gearsSituational: "${gear}"`);
          }
        }
      }
    }
    for (const f of ['gearsPrimaryReason', 'gearsSituationalReason']) {
      if (requireDetailedGears || entry.buildAlt[f] !== undefined) {
        if (!isNonEmptyString(entry.buildAlt[f])) {
          errors.push(`[${slug}] Falta o es inválido "buildAlt.${f}"`);
        }
      }
    }
    checkBuffiesGear(entry.buildAlt.gearsPrimary, 'buildAlt.gearsPrimary');
    checkBuffiesGear(entry.buildAlt.gearsSituational, 'buildAlt.gearsSituational');
  }

  if (
    !Array.isArray(entry.howToPlay) ||
    entry.howToPlay.length < 3 ||
    entry.howToPlay.some((t) => !isNonEmptyString(t))
  ) {
    errors.push(`[${slug}] howToPlay debe tener al menos 3 trucos no vacíos`);
  }

  if (!Array.isArray(entry.bestModes) || entry.bestModes.length < 1) {
    errors.push(`[${slug}] bestModes debe tener al menos 1 modo válido`);
  } else {
    for (const mode of entry.bestModes) {
      if (!VALID_MODES.has(mode)) {
        errors.push(`[${slug}] Modo inválido en bestModes: "${mode}"`);
      }
    }
  }

  if (
    !Number.isInteger(entry.difficulty) ||
    entry.difficulty < 1 ||
    entry.difficulty > 5
  ) {
    errors.push(`[${slug}] difficulty inválido (debe ser entero 1-5): ${entry.difficulty}`);
  }

  const hasApiStarPowers =
    Boolean(apiBrawler) &&
    Array.isArray(apiBrawler.starPowers) &&
    apiBrawler.starPowers.length > 0;
  const hasApiGadgets =
    Boolean(apiBrawler) &&
    Array.isArray(apiBrawler.gadgets) &&
    apiBrawler.gadgets.length > 0;

  if (hasApiStarPowers) {
    if (!abilityMatches(apiBrawler.starPowers, entry.build3v3?.starPower)) {
      errors.push(
        `[${slug}] build3v3.starPower "${entry.build3v3?.starPower}" no coincide con API`
      );
    }
    if (!abilityMatches(apiBrawler.starPowers, entry.buildAlt?.starPower)) {
      errors.push(
        `[${slug}] buildAlt.starPower "${entry.buildAlt?.starPower}" no coincide con API`
      );
    }
  }

  if (hasApiGadgets) {
    if (!abilityMatches(apiBrawler.gadgets, entry.build3v3?.gadget)) {
      errors.push(
        `[${slug}] build3v3.gadget "${entry.build3v3?.gadget}" no coincide con API`
      );
    }
    if (!abilityMatches(apiBrawler.gadgets, entry.buildAlt?.gadget)) {
      errors.push(
        `[${slug}] buildAlt.gadget "${entry.buildAlt?.gadget}" no coincide con API`
      );
    }
  }

  if (!Array.isArray(entry.bestMaps) || entry.bestMaps.length < 1) {
    errors.push(`[${slug}] bestMaps debe tener al menos 1 mapa habilitado`);
  } else {
    for (const mapName of entry.bestMaps) {
      if (!ctx.enabledMaps.has(mapName)) {
        errors.push(`[${slug}] Mapa no habilitado en API: "${mapName}"`);
      }
    }
  }

  if (!Array.isArray(entry.avoidMaps) || entry.avoidMaps.length < 1) {
    errors.push(`[${slug}] avoidMaps debe tener al menos 1 mapa habilitado`);
  } else {
    for (const mapName of entry.avoidMaps) {
      if (!ctx.enabledMaps.has(mapName)) {
        errors.push(`[${slug}] Mapa no habilitado en API: "${mapName}"`);
      }
    }
  }

  if (!Array.isArray(entry.strongAgainst) || entry.strongAgainst.length < 1) {
    errors.push(`[${slug}] strongAgainst debe tener al menos 1 brawler válido`);
  } else {
    for (const counterName of entry.strongAgainst) {
      if (!ctx.brawlerNames.has(counterName)) {
        errors.push(`[${slug}] Counter no encontrado en API: "${counterName}"`);
      }
    }
  }

  if (!Array.isArray(entry.weakAgainst) || entry.weakAgainst.length < 1) {
    errors.push(`[${slug}] weakAgainst debe tener al menos 1 brawler válido`);
  } else {
    for (const counterName of entry.weakAgainst) {
      if (!ctx.brawlerNames.has(counterName)) {
        errors.push(`[${slug}] Counter no encontrado en API: "${counterName}"`);
      }
    }
  }

  return errors;
}

export function validateMetaDataset(meta, ctx, validGears) {
  if (!meta || typeof meta !== 'object' || Array.isArray(meta)) {
    return {
      missingFromMeta: [],
      aheadOfApi: [],
      rarityStats: {},
      reworkedInApi: [],
      errors: ['metaBuilds.json debe ser un objeto indexado por slug'],
    };
  }

  enrichContextWithMetaBrawlers(ctx, meta);

  const missingFromMeta = [];
  const aheadOfApi = [];
  const rarityStats = {};
  const reworkedInApi = [];
  const errors = [];

  for (const b of ctx.brawlers) {
    const rarity = b.rarity?.name ?? 'Unknown';
    rarityStats[rarity] ??= { total: 0, covered: 0 };
    rarityStats[rarity].total += 1;
    const slug = slugifyBrawler(b.name);
    if (meta[slug]) {
      rarityStats[rarity].covered += 1;
    } else {
      missingFromMeta.push({ name: b.name, slug, rarity, api: b });
    }
  }

  for (const [slug, entry] of Object.entries(meta)) {
    const apiBrawler = ctx.brawlerBySlug.get(slug);
    if (!apiBrawler) {
      aheadOfApi.push({
        slug,
        name:
          typeof entry?.displayName === 'string' && entry.displayName.trim()
            ? entry.displayName.trim()
            : slugToDisplayName(slug),
      });
    }
    const entryErrors = validateMetaEntry(slug, entry, apiBrawler, ctx, validGears, {
      allowAheadOfApi: !apiBrawler,
    });
    if (entryErrors.length > 0) {
      errors.push(...entryErrors);
    }

    if (apiBrawler) {
      const spMismatch =
        Array.isArray(apiBrawler.starPowers) &&
        apiBrawler.starPowers.length > 0 &&
        (!abilityMatches(apiBrawler.starPowers, entry?.build3v3?.starPower) ||
          !abilityMatches(apiBrawler.starPowers, entry?.buildAlt?.starPower));
      const gadgetMismatch =
        Array.isArray(apiBrawler.gadgets) &&
        apiBrawler.gadgets.length > 0 &&
        (!abilityMatches(apiBrawler.gadgets, entry?.build3v3?.gadget) ||
          !abilityMatches(apiBrawler.gadgets, entry?.buildAlt?.gadget));
      if (spMismatch || gadgetMismatch) {
        reworkedInApi.push({ name: apiBrawler.name, slug, api: apiBrawler });
      }
    }
  }

  return {
    missingFromMeta,
    aheadOfApi,
    rarityStats,
    reworkedInApi,
    errors,
  };
}

export function validatePatchHistory(patchData) {
  const errors = [];
  if (!patchData || typeof patchData !== 'object' || Array.isArray(patchData)) {
    return ['patchHistory.json debe ser un objeto JSON válido'];
  }

  if (
    !isNonEmptyString(patchData.lastUpdated) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(patchData.lastUpdated.trim()) ||
    Number.isNaN(Date.parse(`${patchData.lastUpdated.trim()}T00:00:00Z`))
  ) {
    errors.push(`patchHistory.lastUpdated inválido (formato esperado YYYY-MM-DD): "${patchData.lastUpdated}"`);
  }

  if (!isNonEmptyString(patchData.seasonName)) {
    errors.push('patchHistory.seasonName no puede estar vacío');
  }

  if (!isNonEmptyString(patchData.summary)) {
    errors.push('patchHistory.summary no puede estar vacío');
  }

  if (!Array.isArray(patchData.changes) || patchData.changes.length === 0) {
    errors.push('patchHistory.changes debe tener al menos 1 entrada');
  } else {
    patchData.changes.forEach((change, idx) => {
      if (!change || typeof change !== 'object' || Array.isArray(change)) {
        errors.push(`patchHistory.changes[${idx}] debe ser un objeto`);
        return;
      }
      if (!isNonEmptyString(change.brawler)) {
        errors.push(`patchHistory.changes[${idx}].brawler está vacío`);
      }
      if (!VALID_PATCH_TYPES.has(change.type)) {
        errors.push(`patchHistory.changes[${idx}].type inválido: "${change.type}"`);
      }
      if (!isNonEmptyString(change.tierChange)) {
        errors.push(`patchHistory.changes[${idx}].tierChange está vacío`);
      }
      if (!isNonEmptyString(change.impact)) {
        errors.push(`patchHistory.changes[${idx}].impact está vacío`);
      }
    });
  }

  return errors;
}

export function validateAutoUpdateLog(logData, ctx = null) {
  const errors = [];
  if (!logData || typeof logData !== 'object' || Array.isArray(logData)) {
    return ['autoUpdateLog.json debe ser un objeto JSON válido'];
  }

  if (logData.lastCheckedAt !== undefined) {
    if (!isNonEmptyString(logData.lastCheckedAt) || Number.isNaN(Date.parse(logData.lastCheckedAt))) {
      errors.push(`autoUpdateLog.lastCheckedAt inválido (ISO esperado): "${logData.lastCheckedAt}"`);
    }
  }

  if (logData.lastCheckStatus !== undefined && !isNonEmptyString(logData.lastCheckStatus)) {
    errors.push('autoUpdateLog.lastCheckStatus no puede estar vacío si se define');
  }

  if (logData.trending !== undefined) {
    const tr = logData.trending;
    if (!tr || typeof tr !== 'object' || Array.isArray(tr)) {
      errors.push('autoUpdateLog.trending debe ser un objeto con rising y falling');
    } else {
      const validateTrendingList = (list, listName, maxItems) => {
        if (!Array.isArray(list)) {
          errors.push(`autoUpdateLog.trending.${listName} debe ser un array`);
          return;
        }
        if (list.length > maxItems) {
          errors.push(`autoUpdateLog.trending.${listName} supera el máximo de ${maxItems} elementos (${list.length})`);
        }
        list.forEach((item, idx) => {
          if (!item || typeof item !== 'object' || Array.isArray(item)) {
            errors.push(`autoUpdateLog.trending.${listName}[${idx}] debe ser un objeto`);
            return;
          }
          if (!isNonEmptyString(item.brawler)) {
            errors.push(`autoUpdateLog.trending.${listName}[${idx}].brawler está vacío`);
          } else if (ctx && !ctx.brawlerNames.has(item.brawler)) {
            errors.push(
              `autoUpdateLog.trending.${listName}[${idx}].brawler "${item.brawler}" no existe en Brawlify API`
            );
          }
          if (!isNonEmptyString(item.reason)) {
            errors.push(`autoUpdateLog.trending.${listName}[${idx}].reason está vacío`);
          }
          if (item.metric !== undefined && typeof item.metric !== 'string') {
            errors.push(`autoUpdateLog.trending.${listName}[${idx}].metric debe ser string`);
          }
        });
      };

      validateTrendingList(tr.rising, 'rising', 5);
      validateTrendingList(tr.falling, 'falling', 3);
    }
  }

  if (!Array.isArray(logData.updates) || logData.updates.length === 0) {
    errors.push('autoUpdateLog.updates debe ser un array con al menos 1 actualización');
    return errors;
  }

  const seenIds = new Set();

  logData.updates.forEach((entry, entryIdx) => {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
      errors.push(`autoUpdateLog.updates[${entryIdx}] debe ser un objeto`);
      return;
    }

    if (!isNonEmptyString(entry.id)) {
      errors.push(`autoUpdateLog.updates[${entryIdx}].id está vacío`);
    } else {
      const idTrimmed = entry.id.trim();
      if (seenIds.has(idTrimmed)) {
        errors.push(`autoUpdateLog.updates[${entryIdx}].id duplicado: "${idTrimmed}"`);
      }
      seenIds.add(idTrimmed);
    }

    if (entry.category !== undefined && !VALID_AUTO_UPDATE_CATEGORIES.has(entry.category)) {
      errors.push(
        `autoUpdateLog.updates[${entryIdx}].category inválido: "${entry.category}"`
      );
    }

    if (!isNonEmptyString(entry.date)) {
      errors.push(`autoUpdateLog.updates[${entryIdx}].date está vacío`);
    }
    if (!isNonEmptyString(entry.title)) {
      errors.push(`autoUpdateLog.updates[${entryIdx}].title está vacío`);
    }
    if (!isNonEmptyString(entry.summary)) {
      errors.push(`autoUpdateLog.updates[${entryIdx}].summary está vacío`);
    }

    if (!Array.isArray(entry.changes) || entry.changes.length === 0) {
      errors.push(`autoUpdateLog.updates[${entryIdx}].changes debe tener al menos 1 cambio`);
    } else {
      entry.changes.forEach((change, chIdx) => {
        if (!change || typeof change !== 'object' || Array.isArray(change)) {
          errors.push(`autoUpdateLog.updates[${entryIdx}].changes[${chIdx}] debe ser un objeto`);
          return;
        }
        if (!isNonEmptyString(change.brawler)) {
          errors.push(`autoUpdateLog.updates[${entryIdx}].changes[${chIdx}].brawler está vacío`);
        } else if (ctx && !ctx.brawlerNames.has(change.brawler)) {
          errors.push(
            `autoUpdateLog.updates[${entryIdx}].changes[${chIdx}].brawler "${change.brawler}" no existe en Brawlify API`
          );
        }
        if (!VALID_AUTO_UPDATE_CHANGE_TYPES.has(change.changeType)) {
          errors.push(
            `autoUpdateLog.updates[${entryIdx}].changes[${chIdx}].changeType inválido: "${change.changeType}"`
          );
        }
        if (!isNonEmptyString(change.detail)) {
          errors.push(`autoUpdateLog.updates[${entryIdx}].changes[${chIdx}].detail está vacío`);
        }
        if (!isNonEmptyString(change.reason)) {
          errors.push(`autoUpdateLog.updates[${entryIdx}].changes[${chIdx}].reason está vacío`);
        }
      });
    }
  });

  return errors;
}

export function validateMetaStatsSnapshot(snapshot) {
  const errors = [];
  if (!snapshot || typeof snapshot !== 'object' || Array.isArray(snapshot)) {
    return ['metaStatsSnapshot.json debe ser un objeto JSON válido'];
  }

  if (!isNonEmptyString(snapshot.lastCheckedAt) || Number.isNaN(Date.parse(snapshot.lastCheckedAt))) {
    errors.push(`metaStatsSnapshot.lastCheckedAt inválido: "${snapshot.lastCheckedAt}"`);
  }

  if (!Number.isInteger(snapshot.mapsSampled) || snapshot.mapsSampled < 0) {
    errors.push(`metaStatsSnapshot.mapsSampled debe ser entero >= 0 (${snapshot.mapsSampled})`);
  }

  if (!Number.isInteger(snapshot.mapsWithStats) || snapshot.mapsWithStats < 0) {
    errors.push(`metaStatsSnapshot.mapsWithStats debe ser entero >= 0 (${snapshot.mapsWithStats})`);
  }

  if (!snapshot.brawlers || typeof snapshot.brawlers !== 'object' || Array.isArray(snapshot.brawlers)) {
    errors.push('metaStatsSnapshot.brawlers debe ser un objeto indexado por slug');
    return errors;
  }

  for (const [slug, stat] of Object.entries(snapshot.brawlers)) {
    if (!stat || typeof stat !== 'object' || Array.isArray(stat)) {
      errors.push(`metaStatsSnapshot.brawlers["${slug}"] debe ser un objeto`);
      continue;
    }
    if (!isNonEmptyString(stat.name)) {
      errors.push(`metaStatsSnapshot.brawlers["${slug}"].name está vacío`);
    }
    if (typeof stat.winRate !== 'number' || Number.isNaN(stat.winRate) || stat.winRate < 0 || stat.winRate > 100) {
      errors.push(`metaStatsSnapshot.brawlers["${slug}"].winRate inválido: ${stat.winRate}`);
    }
    if (typeof stat.useRate !== 'number' || Number.isNaN(stat.useRate) || stat.useRate < 0 || stat.useRate > 100) {
      errors.push(`metaStatsSnapshot.brawlers["${slug}"].useRate inválido: ${stat.useRate}`);
    }
    if (!Number.isInteger(stat.mapsCount) || stat.mapsCount < 0) {
      errors.push(`metaStatsSnapshot.brawlers["${slug}"].mapsCount inválido: ${stat.mapsCount}`);
    }
  }

  return errors;
}
