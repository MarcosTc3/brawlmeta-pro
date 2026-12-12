export const BRAWLIFY_BRAWLERS_URL = 'https://api.brawlapi.com/v1/brawlers';
export const BRAWLIFY_MAPS_URL = 'https://api.brawlapi.com/v1/maps';

export const VALID_TIERS = new Set(['S', 'A', 'B', 'C', 'D', 'F']);
export const VALID_PATCH_TYPES = new Set(['buff', 'nerf', 'rework', 'new']);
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

const GEAR_ALIASES = {
  damage: 'Daño',
  dano: 'Daño',
  shield: 'Escudo',
  escudo: 'Escudo',
  speed: 'Velocidad',
  velocidad: 'Velocidad',
  health: 'Salud',
  salud: 'Salud',
  vision: 'Visión',
  gadgetcharge: 'Carga Gadget',
  gadgetcooldown: 'Carga Gadget',
  cargagadget: 'Carga Gadget',
  reload: 'Recarga Rápida',
  reloadspeed: 'Recarga Rápida',
  fastreload: 'Recarga Rápida',
  recargarapida: 'Recarga Rápida',
  supercharge: 'Carga Súper',
  cargasuper: 'Carga Súper',
  mythicspeed: 'Velocidad Mítica',
  velocidadmitica: 'Velocidad Mítica',
  stickygoo: 'Aceite Pegajoso',
  stickyoil: 'Aceite Pegajoso',
  aceitepegajoso: 'Aceite Pegajoso',
  quickbats: 'Murciélagos Rápidos',
  fastbats: 'Murciélagos Rápidos',
  batstorm: 'Murciélagos Rápidos',
  murcielagosrapidos: 'Murciélagos Rápidos',
  lingeringsmoke: 'Humo Persistente',
  persistentsmoke: 'Humo Persistente',
  humopersistente: 'Humo Persistente',
  extraice: 'Hielo Extra',
  thickerice: 'Hielo Extra',
  hieloextra: 'Hielo Extra',
  enduringtoxins: 'Enduring Toxins',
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
  const brawlerNames = new Set();
  const brawlerNameByNorm = new Map();

  for (const b of brawlers) {
    if (!b?.name) continue;
    const slug = slugifyBrawler(b.name);
    brawlerBySlug.set(slug, b);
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
    brawlerNames,
    brawlerNameByNorm,
    enabledMaps,
    enabledMapByNorm,
    mapsByMode,
  };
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

  return {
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
      gearsPrimary: sanitizeList(
        entry.build3v3?.gearsPrimary,
        (g) => canonicalizeGear(g, validGears),
        null
      ),
      gearsSituational: sanitizeList(
        entry.build3v3?.gearsSituational,
        (g) => canonicalizeGear(g, validGears),
        null
      ),
    },
    buildAlt: {
      modeLabel: cleanText(entry.buildAlt?.modeLabel),
      starPower: resolvedSpAlt,
      ...(spAltEs ? { starPowerEs: spAltEs } : {}),
      gadget: resolvedGdAlt,
      ...(gdAltEs ? { gadgetEs: gdAltEs } : {}),
      reason: cleanText(entry.buildAlt?.reason),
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
  const { requireSpanishNames = false } = options ?? {};
  const errors = [];

  if (!apiBrawler) {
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
    if (!Array.isArray(entry.build3v3.gearsPrimary) || entry.build3v3.gearsPrimary.length < 1) {
      errors.push(`[${slug}] build3v3.gearsPrimary debe incluir al menos 1 gear válido`);
    } else {
      for (const gear of entry.build3v3.gearsPrimary) {
        if (!validGears.has(gear)) {
          errors.push(`[${slug}] Gear sin estilo en GEAR_STYLES: "${gear}"`);
        }
      }
    }
    if (!Array.isArray(entry.build3v3.gearsSituational)) {
      errors.push(`[${slug}] build3v3.gearsSituational debe ser un array`);
    } else {
      for (const gear of entry.build3v3.gearsSituational) {
        if (!validGears.has(gear)) {
          errors.push(`[${slug}] Gear sin estilo en GEAR_STYLES: "${gear}"`);
        }
      }
    }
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

  const hasApiStarPowers = Array.isArray(apiBrawler.starPowers) && apiBrawler.starPowers.length > 0;
  const hasApiGadgets = Array.isArray(apiBrawler.gadgets) && apiBrawler.gadgets.length > 0;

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
      rarityStats: {},
      reworkedInApi: [],
      errors: ['metaBuilds.json debe ser un objeto indexado por slug'],
    };
  }

  const missingFromMeta = [];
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
    const entryErrors = validateMetaEntry(slug, entry, apiBrawler, ctx, validGears);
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
