import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const metaPath = path.join(ROOT, 'src', 'data', 'metaBuilds.json');
const matchPath = path.join(ROOT, 'src', 'utils', 'brawlerMatch.ts');

function slugifyBrawler(name) {
  return name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function normalizeKey(text) {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

const ABILITY_ALIASES = {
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

function abilityMatches(list, targetName) {
  if (!Array.isArray(list) || !targetName) return false;
  const target = normalizeKey(targetName);
  const norms = new Set(list.map((item) => normalizeKey(item.name)));
  if (norms.has(target)) return true;
  for (const alias of ABILITY_ALIASES[target] ?? []) {
    if (norms.has(alias)) return true;
  }
  return false;
}

async function fetchJson(url) {
  const res = await fetch(url, {
    headers: { 'User-Agent': 'BrawlMetaPro-Verify/1.0' },
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} al consultar ${url}`);
  }
  return res.json();
}

async function main() {
  const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
  const matchSource = fs.readFileSync(matchPath, 'utf8');

  const [brawlersRes, mapsRes] = await Promise.all([
    fetchJson('https://api.brawlapi.com/v1/brawlers'),
    fetchJson('https://api.brawlapi.com/v1/maps'),
  ]);

  const brawlers = brawlersRes.list ?? [];
  const enabledMaps = new Set(
    (mapsRes.list ?? []).filter((m) => !m.disabled).map((m) => m.name)
  );
  const brawlerNames = new Set(brawlers.map((b) => b.name));
  const brawlerBySlug = new Map(
    brawlers.map((b) => [slugifyBrawler(b.name), b])
  );

  const missingFromMeta = [];
  const rarityStats = {};
  for (const b of brawlers) {
    const rarity = b.rarity?.name ?? 'Unknown';
    rarityStats[rarity] ??= { total: 0, covered: 0 };
    rarityStats[rarity].total += 1;
    const slug = slugifyBrawler(b.name);
    if (meta[slug]) {
      rarityStats[rarity].covered += 1;
    } else {
      missingFromMeta.push(`${b.name} (${slug}, ${rarity})`);
    }
  }

  const errors = [];
  const validTiers = new Set(['S', 'A', 'B', 'C', 'D', 'F']);
  const requiredFields = [
    'tier3v3',
    'tierSolo',
    'metaVerdict',
    'hasBuffies',
    'buffiesSummary',
    'hyperchargeName',
    'hyperchargeTip',
    'build3v3',
    'buildAlt',
    'howToPlay',
    'bestModes',
    'bestMaps',
    'avoidMaps',
    'strongAgainst',
    'weakAgainst',
    'difficulty',
  ];

  for (const [slug, entry] of Object.entries(meta)) {
    const apiBrawler = brawlerBySlug.get(slug);
    if (!apiBrawler) {
      errors.push(`[${slug}] Slug no encontrado en la API de Brawlify`);
      continue;
    }

    for (const field of requiredFields) {
      if (entry[field] === undefined || entry[field] === null) {
        errors.push(`[${slug}] Falta el campo obligatorio "${field}"`);
      }
    }

    if (!validTiers.has(entry.tier3v3) || !validTiers.has(entry.tierSolo)) {
      errors.push(`[${slug}] Tier inválido: ${entry.tier3v3} / ${entry.tierSolo}`);
    }
    if (typeof entry.hasBuffies !== 'boolean') {
      errors.push(`[${slug}] hasBuffies debe ser boolean`);
    }
    if (!Array.isArray(entry.howToPlay) || entry.howToPlay.length < 3) {
      errors.push(`[${slug}] howToPlay debe tener al menos 3 trucos`);
    }
    if (
      typeof entry.difficulty !== 'number' ||
      entry.difficulty < 1 ||
      entry.difficulty > 5
    ) {
      errors.push(`[${slug}] difficulty inválido: ${entry.difficulty}`);
    }

    if (!abilityMatches(apiBrawler.starPowers, entry.build3v3?.starPower)) {
      errors.push(
        `[${slug}] build3v3.starPower "${entry.build3v3?.starPower}" no coincide con API`
      );
    }
    if (!abilityMatches(apiBrawler.gadgets, entry.build3v3?.gadget)) {
      errors.push(
        `[${slug}] build3v3.gadget "${entry.build3v3?.gadget}" no coincide con API`
      );
    }
    if (!abilityMatches(apiBrawler.starPowers, entry.buildAlt?.starPower)) {
      errors.push(
        `[${slug}] buildAlt.starPower "${entry.buildAlt?.starPower}" no coincide con API`
      );
    }
    if (!abilityMatches(apiBrawler.gadgets, entry.buildAlt?.gadget)) {
      errors.push(
        `[${slug}] buildAlt.gadget "${entry.buildAlt?.gadget}" no coincide con API`
      );
    }

    for (const mapName of [
      ...(entry.bestMaps ?? []),
      ...(entry.avoidMaps ?? []),
    ]) {
      if (!enabledMaps.has(mapName)) {
        errors.push(`[${slug}] Mapa no habilitado en API: "${mapName}"`);
      }
    }

    for (const counterName of [
      ...(entry.strongAgainst ?? []),
      ...(entry.weakAgainst ?? []),
    ]) {
      if (!brawlerNames.has(counterName)) {
        errors.push(`[${slug}] Counter no encontrado en API: "${counterName}"`);
      }
    }

    for (const gear of [
      ...(entry.build3v3?.gearsPrimary ?? []),
      ...(entry.build3v3?.gearsSituational ?? []),
    ]) {
      if (!matchSource.includes(gear)) {
        errors.push(`[${slug}] Gear sin estilo en GEAR_STYLES: "${gear}"`);
      }
    }
  }

  console.log('=== Verificación BrawlMeta Pro vs Brawlify API ===');
  console.log(`Brawlers en API: ${brawlers.length}`);
  console.log(`Fichas en metaBuilds.json: ${Object.keys(meta).length}`);
  for (const [rarity, st] of Object.entries(rarityStats)) {
    const pct = ((st.covered / st.total) * 100).toFixed(0);
    console.log(` - ${rarity}: ${st.covered}/${st.total} (${pct}%)`);
  }

  if (missingFromMeta.length > 0) {
    console.error('Faltantes en metaBuilds.json:', missingFromMeta);
  }
  if (errors.length > 0) {
    console.error(`Errores detectados (${errors.length}):`);
    for (const err of errors) console.error(' *', err);
  }

  if (missingFromMeta.length > 0 || errors.length > 0) {
    process.exit(1);
  }

  console.log('OK: 100% de los brawlers verificados con 0 errores.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
