import type { ApiBrawler, ApiEventsResponse, ApiMap } from '../types/brawl';

const BRAWLERS_URL = 'https://api.brawlapi.com/v1/brawlers';
const EVENTS_URL = 'https://api.brawlapi.com/v1/events';
const MAPS_URL = 'https://api.brawlapi.com/v1/maps';

const CACHE_KEYS = {
  brawlers: 'brawlmeta_cache_brawlers_v1',
  events: 'brawlmeta_cache_events_v1',
  maps: 'brawlmeta_cache_maps_v1',
};

const TTL = {
  brawlers: 60 * 60 * 1000, // 60 min
  events: 10 * 60 * 1000,   // 10 min
  maps: 60 * 60 * 1000,     // 60 min
};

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
    // Fallback to stale cache if API transiently fails
    try {
      const raw = sessionStorage.getItem(cacheKey);
      if (raw) {
        const parsed = JSON.parse(raw) as CachedPayload<T>;
        if (parsed?.data) {
          return { data: parsed.data, fromCache: true };
        }
      }
    } catch {
      // ignore
    }
    throw new Error(`Error ${response.status} al conectar con Brawlify (${url})`);
  }

  const data = (await response.json()) as T;
  writeCache(cacheKey, data);
  return { data, fromCache: false };
}

export async function fetchLiveBrawlData(forceRefresh = false): Promise<{
  brawlers: ApiBrawler[];
  events: ApiEventsResponse;
  maps: ApiMap[];
  fromCache: boolean;
}> {
  const [brawlersRes, eventsRes, mapsRes] = await Promise.all([
    fetchJsonWithCache<{ list: ApiBrawler[] }>(
      BRAWLERS_URL,
      CACHE_KEYS.brawlers,
      TTL.brawlers,
      forceRefresh
    ),
    fetchJsonWithCache<ApiEventsResponse>(
      EVENTS_URL,
      CACHE_KEYS.events,
      TTL.events,
      forceRefresh
    ),
    fetchJsonWithCache<{ list: ApiMap[] }>(
      MAPS_URL,
      CACHE_KEYS.maps,
      TTL.maps,
      forceRefresh
    ),
  ]);

  const brawlers = (brawlersRes.data.list ?? []).filter(
    (b) => b.released !== false && b.name.toLowerCase() !== 'buzz lightyear'
  );
  const maps = (mapsRes.data.list ?? []).filter((m) => !m.disabled && m.gameMode);
  const events: ApiEventsResponse = {
    active: eventsRes.data.active ?? [],
    upcoming: eventsRes.data.upcoming ?? [],
  };

  return {
    brawlers,
    events,
    maps,
    fromCache: brawlersRes.fromCache && eventsRes.fromCache && mapsRes.fromCache,
  };
}

export async function refreshLiveEventsOnly(): Promise<ApiEventsResponse> {
  const res = await fetchJsonWithCache<ApiEventsResponse>(
    EVENTS_URL,
    CACHE_KEYS.events,
    TTL.events,
    true
  );
  return {
    active: res.data.active ?? [],
    upcoming: res.data.upcoming ?? [],
  };
}
