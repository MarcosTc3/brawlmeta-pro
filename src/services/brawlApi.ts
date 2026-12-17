import metaBuildsJson from '../data/metaBuilds.json';
import type {
  ApiBrawler,
  ApiEventSlot,
  ApiEventsResponse,
  ApiGameMode,
  ApiGadget,
  ApiMap,
  ApiStarPower,
  MetaBuildEntry,
  MetaBuildsMap,
  SupercellBrawlerItem,
  SupercellBrawlersApiResponse,
  SupercellEventsApiResponse,
} from '../types/brawl';
import { normalizeKey, slugifyBrawler, translateMode } from '../utils/brawlerMatch';

const BRAWLERS_URL = 'https://api.brawlapi.com/v1/brawlers';
const EVENTS_URL = 'https://api.brawlapi.com/v1/events';
const MAPS_URL = 'https://api.brawlapi.com/v1/maps';
const SUPERCELL_EVENTS_URL = '/api/events';
const SUPERCELL_BRAWLERS_URL = '/api/brawlers';

const CACHE_KEYS = {
  brawlers: 'brawlmeta_cache_brawlers_v2',
  maps: 'brawlmeta_cache_maps_v2',
};

const TTL = {
  brawlers: 30 * 60 * 1000, // 30 min
  maps: 60 * 60 * 1000, // 60 min
  supercellBrawlersMemory: 10 * 60 * 1000, // 10 min en memoria
};

const RARITY_COLOR_MAP: Record<string, string> = {
  common: '#b9eaff',
  rare: '#2edd1f',
  superrare: '#0087fa',
  epic: '#b115ff',
  mythic: '#fe2128',
  legendary: '#fff11e',
  ultralegendary: '#ff6b00',
};

const RARITY_ID_MAP: Record<string, number> = {
  common: 1,
  rare: 2,
  superrare: 3,
  epic: 4,
  mythic: 5,
  legendary: 6,
  ultralegendary: 7,
};

const MODE_COLOR_FALLBACK: Record<string, string> = {
  'Gem Grab': '#9b3df3',
  'Brawl Ball': '#3b82f6',
  'Hot Zone': '#ef4444',
  Heist: '#c026d3',
  Knockout: '#f59e0b',
  Bounty: '#06b6d4',
  'Solo Showdown': '#22c55e',
  'Duo Showdown': '#22c55e',
  'Trio Showdown': '#22c55e',
  Duels: '#fb923c',
  Wipeout: '#06b6d4',
  'Brawl Hockey': '#38bdf8',
  'Super Hockey': '#38bdf8',
  'Basket Brawl': '#fb923c',
  'Volley Brawl': '#eab308',
  Payload: '#f97316',
  'Brawl Arena': '#a855f7',
  'Paint Brawl': '#ec4899',
};

const metaBuilds = metaBuildsJson as MetaBuildsMap;

let cachedSupercellBrawlers: { timestamp: number; brawlers: SupercellBrawlerItem[] } | null = null;

interface CachedPayload<T> {
  timestamp: number;
  data: T;
}

function readCache<T>(key: string, maxAgeMs: number): T | null {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedPayload<T>;
    if (!parsed || typeof parsed.timestamp !== 'number') return null;
    if (Date.now() - parsed.timestamp > maxAgeMs) return null;
    return parsed.data;
  } catch {
    return null;
  }
}

function readStaleCache<T>(key: string): T | null {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedPayload<T>;
    return parsed?.data ?? null;
  } catch {
    return null;
  }
}

function writeCache<T>(key: string, data: T): void {
  try {
    const payload: CachedPayload<T> = {
      timestamp: Date.now(),
      data,
    };
    sessionStorage.setItem(key, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

async function fetchJsonWithCache<T>(
  url: string,
  cacheKey: string,
  ttlMs: number,
  forceRefresh = false
): Promise<{ data: T; fromCache: boolean }> {
  if (!forceRefresh) {
    const cached = readCache<T>(cacheKey, ttlMs);
    if (cached !== null) {
      return { data: cached, fromCache: true };
    }
  }

  const response = await fetch(url, {
    headers: { Accept: 'application/json' },
  });

  if (!response.ok) {
    const stale = readStaleCache<T>(cacheKey);
    if (stale !== null) {
      return { data: stale, fromCache: true };
    }
    throw new Error(`Error ${response.status} al conectar con Brawlify (${url})`);
  }

  const data = (await response.json()) as T;
  writeCache(cacheKey, data);
  return { data, fromCache: false };
}

function formatOfficialDisplayName(rawName: string): string {
  const clean = String(rawName ?? '').trim();
  if (!clean) return '';
  return clean
    .toLowerCase()
    .replace(/(^|[\s\-./&])([a-záéíóúüñ0-9])/g, (_, sep: string, ch: string) => {
      return `${sep}${ch.toUpperCase()}`;
    })
    .replace(/\bMr\.\s*p\b/gi, 'Mr. P')
    .replace(/\bL\s*&\s*L\b/gi, 'Larry & Lawrie')
    .replace(/\bR-T\b/gi, 'R-T')
    .replace(/\b8-Bit\b/gi, '8-Bit');
}

function slugToDisplayName(slug: string): string {
  return slug
    .split('-')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function computeSyntheticId(slug: string): number {
  let hash = 0;
  for (let i = 0; i < slug.length; i += 1) {
    hash = (hash * 31 + slug.charCodeAt(i)) % 90000;
  }
  return 16900000 + hash;
}

function buildRarityObj(rawRarity?: string): ApiBrawler['rarity'] {
  const name = rawRarity?.trim() || 'Mythic';
  const norm = normalizeKey(name);
  return {
    id: RARITY_ID_MAP[norm] ?? 5,
    name,
    color: RARITY_COLOR_MAP[norm] ?? '#fe2128',
  };
}

function buildClassObj(rawClass?: string): ApiBrawler['class'] {
  const name = rawClass?.trim() || 'Damage Dealer';
  return {
    id: 1,
    name,
  };
}

function buildSyntheticAbilityList<T extends ApiStarPower | ApiGadget>(
  names: string[]
): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  names.forEach((raw, idx) => {
    const clean = (raw ?? '').trim();
    const norm = normalizeKey(clean);
    if (!clean || seen.has(norm)) return;
    seen.add(norm);
    out.push({
      id: 23000000 + idx,
      name: clean,
      path: clean.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      version: 1,
      description: '',
      imageUrl: '',
      released: true,
    } as T);
  });
  return out;
}

function createBrawlerFromMetaOnly(slug: string, meta: MetaBuildEntry): ApiBrawler {
  const name = meta.displayName?.trim() || slugToDisplayName(slug);
  const officialId = meta.officialId ?? computeSyntheticId(slug);
  const hasRealPortraitId =
    typeof meta.officialId === 'number' &&
    meta.officialId >= 16000000 &&
    meta.officialId < 16900000;

  return {
    id: officialId,
    name,
    hash: slug,
    path: slug,
    released: true,
    imageUrl: '',
    imageUrl2: hasRealPortraitId
      ? `https://cdn.brawlify.com/brawlers/borderless/${officialId}.png`
      : '',
    class: buildClassObj(meta.className),
    rarity: buildRarityObj(meta.rarity),
    description: meta.metaVerdict,
    starPowers: buildSyntheticAbilityList<ApiStarPower>([
      meta.build3v3.starPower,
      meta.buildAlt.starPower,
    ]),
    gadgets: buildSyntheticAbilityList<ApiGadget>([
      meta.build3v3.gadget,
      meta.buildAlt.gadget,
    ]),
  };
}

async function fetchSupercellBrawlersOptional(
  forceRefresh = false
): Promise<SupercellBrawlerItem[]> {
  if (
    !forceRefresh &&
    cachedSupercellBrawlers &&
    Date.now() - cachedSupercellBrawlers.timestamp < TTL.supercellBrawlersMemory
  ) {
    return cachedSupercellBrawlers.brawlers;
  }

  try {
    const res = await fetch(SUPERCELL_BRAWLERS_URL, {
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    });
    const contentType = res.headers.get('content-type') ?? '';
    if (!res.ok || !contentType.includes('application/json')) {
      return cachedSupercellBrawlers?.brawlers ?? [];
    }
    const data = (await res.json()) as SupercellBrawlersApiResponse;
    if (!data.ok || !Array.isArray(data.brawlers) || data.brawlers.length === 0) {
      return cachedSupercellBrawlers?.brawlers ?? [];
    }
    cachedSupercellBrawlers = {
      timestamp: Date.now(),
      brawlers: data.brawlers,
    };
    return data.brawlers;
  } catch {
    return cachedSupercellBrawlers?.brawlers ?? [];
  }
}

function mergeBrawlersSources(
  brawlifyList: ApiBrawler[],
  supercellList: SupercellBrawlerItem[]
): ApiBrawler[] {
  const merged: ApiBrawler[] = [];
  const byId = new Map<number, ApiBrawler>();
  const bySlug = new Map<string, ApiBrawler>();

  for (const raw of brawlifyList) {
    if (!raw || raw.released === false) continue;
    if (raw.name.toLowerCase().includes('buzz lightyear')) continue;
    const item: ApiBrawler = {
      ...raw,
      starPowers: Array.isArray(raw.starPowers) ? [...raw.starPowers] : [],
      gadgets: Array.isArray(raw.gadgets) ? [...raw.gadgets] : [],
    };
    merged.push(item);
    byId.set(item.id, item);
    bySlug.set(slugifyBrawler(item.name), item);
  }

  for (const sc of supercellList) {
    if (!sc?.name) continue;
    const cleanLower = sc.name.trim().toLowerCase();
    if (cleanLower.includes('buzz lightyear')) continue;

    const slug = slugifyBrawler(sc.name);
    const existing = byId.get(sc.id) ?? bySlug.get(slug);
    const metaEntry = metaBuilds[slug];

    if (existing) {
      for (const sp of sc.starPowers ?? []) {
        const spNorm = normalizeKey(sp.name);
        if (
          !existing.starPowers.some(
            (e) => e.id === sp.id || normalizeKey(e.name) === spNorm
          )
        ) {
          existing.starPowers.push({
            id: sp.id,
            name: formatOfficialDisplayName(sp.name),
            path: sp.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
            version: 1,
            description: '',
            imageUrl: '',
            released: true,
          });
        }
      }
      for (const gd of sc.gadgets ?? []) {
        const gdNorm = normalizeKey(gd.name);
        if (
          !existing.gadgets.some(
            (e) => e.id === gd.id || normalizeKey(e.name) === gdNorm
          )
        ) {
          existing.gadgets.push({
            id: gd.id,
            name: formatOfficialDisplayName(gd.name),
            path: gd.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
            version: 1,
            description: '',
            imageUrl: '',
            released: true,
          });
        }
      }
      continue;
    }

    const displayName = metaEntry?.displayName?.trim() || formatOfficialDisplayName(sc.name);
    const synthesized: ApiBrawler = {
      id: sc.id,
      name: displayName,
      hash: slug,
      path: slug,
      released: true,
      imageUrl: '',
      imageUrl2: `https://cdn.brawlify.com/brawlers/borderless/${sc.id}.png`,
      class: buildClassObj(metaEntry?.className),
      rarity: buildRarityObj(metaEntry?.rarity),
      description: metaEntry?.metaVerdict ?? '',
      starPowers: (sc.starPowers ?? []).map((sp) => ({
        id: sp.id,
        name: formatOfficialDisplayName(sp.name),
        path: sp.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        version: 1,
        description: '',
        imageUrl: '',
        released: true,
      })),
      gadgets: (sc.gadgets ?? []).map((gd) => ({
        id: gd.id,
        name: formatOfficialDisplayName(gd.name),
        path: gd.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        version: 1,
        description: '',
        imageUrl: '',
        released: true,
      })),
    };
    merged.push(synthesized);
    byId.set(synthesized.id, synthesized);
    bySlug.set(slug, synthesized);
  }

  for (const [slug, metaEntry] of Object.entries(metaBuilds)) {
    if (bySlug.has(slug)) continue;
    const synthetic = createBrawlerFromMetaOnly(slug, metaEntry);
    merged.push(synthetic);
    byId.set(synthetic.id, synthetic);
    bySlug.set(slug, synthetic);
  }

  return merged;
}

function buildFallbackMapsFromMeta(): ApiMap[] {
  // Solo respaldo de última instancia si fallan tanto Brawlify como cachés
  return [];
}

function resolveMapForSupercellEvent(
  eventId: number,
  eventMapName: string,
  eventMode: string,
  maps: ApiMap[],
  mapById: Map<number, ApiMap>,
  mapsByNorm: Map<string, ApiMap[]>,
  modeMetaByNorm: Map<string, ApiGameMode>
): ApiMap {
  if (eventId && mapById.has(eventId)) {
    const byIdMatch = mapById.get(eventId)!;
    // Asegurar nombre coherente si el ID coincide
    if (
      !eventMapName ||
      normalizeKey(byIdMatch.name) === normalizeKey(eventMapName)
    ) {
      return byIdMatch;
    }
  }

  const mapNorm = normalizeKey(eventMapName);
  const modeNorm = normalizeKey(eventMode);
  const normMatches = mapNorm ? mapsByNorm.get(mapNorm) ?? [] : [];

  const exactModeMatch = normMatches.find(
    (m) => normalizeKey(m.gameMode?.name ?? '') === modeNorm
  );
  if (exactModeMatch) return exactModeMatch;

  if (normMatches.length > 0) return normMatches[0];

  const existingModeMeta =
    modeMetaByNorm.get(modeNorm) ??
    maps.find((m) => normalizeKey(m.gameMode?.name ?? '') === modeNorm)?.gameMode;

  const fallbackColor = MODE_COLOR_FALLBACK[eventMode] ?? '#1FA8FF';
  const syntheticId = eventId || Math.abs(computeSyntheticId(`map-${mapNorm}-${modeNorm}`));

  return {
    id: syntheticId,
    disabled: false,
    name: eventMapName || 'Mapa nuevo',
    hash: mapNorm || 'live-map',
    imageUrl: '',
    gameMode: existingModeMeta ?? {
      id: 0,
      name: eventMode || '3v3',
      hash: modeNorm || '3v3',
      color: fallbackColor,
      imageUrl: '',
    },
  };
}

export async function fetchLiveEvents(maps: ApiMap[]): Promise<ApiEventsResponse> {
  const mapById = new Map<number, ApiMap>();
  const mapsByNorm = new Map<string, ApiMap[]>();
  const modeMetaByNorm = new Map<string, ApiGameMode>();

  for (const m of maps) {
    if (!m) continue;
    if (Number.isFinite(Number(m.id))) {
      mapById.set(Number(m.id), m);
    }
    const norm = normalizeKey(m.name);
    if (norm) {
      const list = mapsByNorm.get(norm) ?? [];
      list.push(m);
      mapsByNorm.set(norm, list);
    }
    if (m.gameMode?.name) {
      const modeNorm = normalizeKey(m.gameMode.name);
      if (modeNorm && !modeMetaByNorm.has(modeNorm)) {
        modeMetaByNorm.set(modeNorm, m.gameMode);
      }
    }
  }

  try {
    const res = await fetch(SUPERCELL_EVENTS_URL, {
      cache: 'no-store',
      headers: { Accept: 'application/json' },
    });
    const contentType = res.headers.get('content-type') ?? '';
    if (res.ok && contentType.includes('application/json')) {
      const data = (await res.json()) as SupercellEventsApiResponse;
      if (data.ok && Array.isArray(data.events) && data.events.length > 0) {
        const nowMs = Date.now();
        const active: ApiEventSlot[] = [];
        const upcoming: ApiEventSlot[] = [];
        const allSlots: ApiEventSlot[] = [];

        const sortedRaw = [...data.events].sort(
          (a, b) => (a.slotId ?? 999) - (b.slotId ?? 999)
        );

        for (const item of sortedRaw) {
          const resolvedMap = resolveMapForSupercellEvent(
            item.event.id,
            item.event.map,
            item.event.mode,
            maps,
            mapById,
            mapsByNorm,
            modeMetaByNorm
          );
          const slotObj: ApiEventSlot = {
            slot: {
              id: item.slotId,
              name: translateMode(resolvedMap.gameMode?.name || item.event.mode),
            },
            startTime: item.startTime,
            endTime: item.endTime,
            map: resolvedMap,
            modifier: item.event.modifiers,
          };
          allSlots.push(slotObj);

          const startMs = Date.parse(item.startTime);
          const endMs = Date.parse(item.endTime);
          const isNotEnded = Number.isNaN(endMs) || endMs > nowMs;
          const hasStarted = Number.isNaN(startMs) || startMs <= nowMs + 5 * 60 * 1000;

          if (isNotEnded && hasStarted) {
            active.push(slotObj);
          } else if (!Number.isNaN(startMs) && startMs > nowMs + 5 * 60 * 1000) {
            upcoming.push(slotObj);
          }
        }

        return {
          active: active.length > 0 ? active : allSlots,
          upcoming,
          source: 'supercell',
          fetchedAt: data.fetchedAt ?? new Date().toISOString(),
        };
      }
    }
  } catch {
    // Fallback a Brawlify si /api/events no está disponible
  }

  // Respaldo de emergencia con Brawlify sin caché larga
  const res = await fetch(EVENTS_URL, {
    cache: 'no-store',
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new Error(`Error ${res.status} al conectar con los eventos en vivo`);
  }
  const data = (await res.json()) as ApiEventsResponse;
  return {
    active: Array.isArray(data.active) ? data.active : [],
    upcoming: Array.isArray(data.upcoming) ? data.upcoming : [],
    source: 'brawlify',
    fetchedAt: new Date().toISOString(),
  };
}

export async function fetchLiveBrawlData(forceRefresh = false): Promise<{
  brawlers: ApiBrawler[];
  events: ApiEventsResponse;
  maps: ApiMap[];
  fromCache: boolean;
}> {
  const [brawlifyRes, supercellBrawlers, mapsRes] = await Promise.all([
    fetchJsonWithCache<{ list: ApiBrawler[] }>(
      BRAWLERS_URL,
      CACHE_KEYS.brawlers,
      TTL.brawlers,
      forceRefresh
    ).catch(() => ({ data: { list: [] as ApiBrawler[] }, fromCache: false })),
    fetchSupercellBrawlersOptional(forceRefresh),
    fetchJsonWithCache<{ list: ApiMap[] }>(
      MAPS_URL,
      CACHE_KEYS.maps,
      TTL.maps,
      forceRefresh
    ).catch(() => ({ data: { list: buildFallbackMapsFromMeta() }, fromCache: false })),
  ]);

  const brawlers = mergeBrawlersSources(
    brawlifyRes.data.list ?? [],
    supercellBrawlers
  );
  const maps = (mapsRes.data.list ?? []).filter((m) => !m.disabled && m.gameMode);

  let events: ApiEventsResponse = { active: [], upcoming: [], source: 'fallback' };
  try {
    events = await fetchLiveEvents(maps);
  } catch {
    events = { active: [], upcoming: [], source: 'fallback' };
  }

  return {
    brawlers,
    events,
    maps,
    fromCache: Boolean(brawlifyRes.fromCache && mapsRes.fromCache),
  };
}

export async function refreshLiveEventsOnly(
  maps: ApiMap[] = []
): Promise<ApiEventsResponse> {
  return fetchLiveEvents(maps);
}
