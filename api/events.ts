interface UpstreamRotationEventDetail {
  id?: number;
  mode?: string;
  map?: string;
  modifiers?: unknown[];
}

interface UpstreamRotationSlot {
  startTime?: string;
  endTime?: string;
  slotId?: number;
  event?: UpstreamRotationEventDetail;
}

const DEFAULT_API_BASE_URL = 'https://bsproxy.royaleapi.dev/v1';

const SUPERCELL_MODE_MAP: Record<string, string> = {
  gemGrab: 'Gem Grab',
  brawlBall: 'Brawl Ball',
  hotZone: 'Hot Zone',
  heist: 'Heist',
  knockout: 'Knockout',
  bounty: 'Bounty',
  soloShowdown: 'Solo Showdown',
  duoShowdown: 'Duo Showdown',
  trioShowdown: 'Trio Showdown',
  duels: 'Duels',
  wipeout: 'Wipeout',
  basketBrawl: 'Basket Brawl',
  volleyBrawl: 'Volley Brawl',
  payload: 'Payload',
  brawlHockey: 'Brawl Hockey',
  superHockey: 'Super Hockey',
  brawlArena: 'Brawl Arena',
  paintBrawl: 'Paint Brawl',
  gemGrab5V5: 'Gem Grab 5v5',
  brawlBall5V5: 'Brawl Ball 5v5',
  wipeout5V5: 'Wipeout 5v5',
  knockout5V5: 'Knockout 5v5',
  gemGrab2V2: 'Gem Grab 2v2',
  brawlBall2V2: 'Brawl Ball 2v2',
  knockout2V2: 'Knockout 2v2',
  hotZone2V2: 'Hot Zone 2v2',
  basketBrawl2V2: 'Basket Brawl 2v2',
  brawlHockey2V2: 'Brawl Hockey 2v2',
  specialDelivery2V2: 'Special Delivery 2v2',
  trioGemGrab: 'Trio Gem Grab',
  trioWipeout: 'Trio Wipeout',
  bigGame: 'Big Game',
  roboRumble: 'Robo Rumble',
  bossFight: 'Boss Fight',
  spiritWars: 'Spirit Wars',
  soulCollector: 'Soul Collector',
  cleaningDuty: 'Cleaning Duty',
  tokenRun: 'Token Run',
  treasureHunt: 'Treasure Hunt',
  dodgebrawl: 'Dodgebrawl',
  subwayRun: 'Subway Run',
  loadedShowdown: 'Loaded Showdown',
  megaShowdown: 'Mega Showdown',
  siege: 'Siege',
  hunters: 'Hunters',
  presentPlunder: 'Present Plunder',
  trophyEscape: 'Trophy Escape',
  specialDelivery: 'Special Delivery',
};

const SUPERCELL_MODE_LOWER_MAP: Record<string, string> = Object.fromEntries(
  Object.entries(SUPERCELL_MODE_MAP).map(([k, v]) => [k.toLowerCase(), v])
);

function mapSupercellMode(rawMode: string | undefined): string {
  const clean = String(rawMode ?? '').trim();
  if (!clean) return 'Unknown';
  if (SUPERCELL_MODE_MAP[clean]) return SUPERCELL_MODE_MAP[clean];
  const lowerMatch = SUPERCELL_MODE_LOWER_MAP[clean.toLowerCase()];
  if (lowerMatch) return lowerMatch;

  // Fallback: convertir camelCase futuro (p. ej. coinShower5V5) a Title Case legible
  const spaced = clean
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/([A-Za-z])(\d+[Vv]\d+)/g, '$1 $2')
    .replace(/5V5/g, '5v5')
    .replace(/2V2/g, '2v2')
    .replace(/\s+/g, ' ')
    .trim();

  return spaced
    .split(' ')
    .map((word) => {
      if (word === '5v5' || word === '2v2') return word;
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(' ');
}

function normalizeSupercellTimestamp(raw: string | undefined): string {
  const clean = String(raw ?? '').trim();
  if (!clean) return '';

  const compactMatch = clean.match(
    /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(\.\d+)?Z$/
  );
  if (compactMatch) {
    const [, year, month, day, hour, min, sec, ms] = compactMatch;
    return `${year}-${month}-${day}T${hour}:${min}:${sec}${ms ?? '.000'}Z`;
  }

  const parsed = Date.parse(clean);
  if (!Number.isNaN(parsed)) {
    return new Date(parsed).toISOString();
  }
  return clean;
}

function resolveBaseApiUrl(rawUrl?: string): string {
  const candidate = rawUrl?.trim() || DEFAULT_API_BASE_URL;
  const trimmed = candidate.replace(/\/+$/, '');
  try {
    const parsed = new URL(trimmed);
    if (parsed.pathname === '' || parsed.pathname === '/') {
      return `${trimmed}/v1`;
    }
    return trimmed;
  } catch {
    return DEFAULT_API_BASE_URL;
  }
}

function jsonResponse(
  body: Record<string, unknown>,
  status = 200,
  cacheControl = 'no-store, max-age=0'
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': cacheControl,
    },
  });
}

export async function GET(_request: Request): Promise<Response> {
  const token = process.env.BRAWL_STARS_API_TOKEN?.trim();
  if (!token) {
    return jsonResponse(
      {
        ok: false,
        code: 'MISSING_TOKEN',
        error:
          'Falta configurar BRAWL_STARS_API_TOKEN en Vercel para consultar la rotación oficial en directo.',
      },
      503
    );
  }

  const baseUrl = resolveBaseApiUrl(process.env.BRAWL_STARS_API_URL);
  const endpoint = `${baseUrl}/events/rotation`;

  let upstreamRes: Response;
  try {
    upstreamRes = await fetch(endpoint, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(9000),
    });
  } catch {
    return jsonResponse(
      {
        ok: false,
        code: 'NETWORK_ERROR',
        error: 'No se pudo conectar con la API oficial de eventos de Brawl Stars.',
      },
      502
    );
  }

  if (!upstreamRes.ok) {
    if (upstreamRes.status === 401 || upstreamRes.status === 403) {
      return jsonResponse(
        {
          ok: false,
          code: 'ACCESS_DENIED',
          error:
            'La API oficial rechazó el token o la IP (403). Usa BRAWL_STARS_API_URL=https://bsproxy.royaleapi.dev/v1 y autoriza la IP del proxy en tu token.',
        },
        502
      );
    }
    if (upstreamRes.status === 429) {
      return jsonResponse(
        {
          ok: false,
          code: 'RATE_LIMITED',
          error: 'Límite temporal de peticiones alcanzado en la API oficial.',
        },
        429
      );
    }
    if (upstreamRes.status === 503) {
      return jsonResponse(
        {
          ok: false,
          code: 'MAINTENANCE',
          error: 'Servidores de Brawl Stars en mantenimiento temporal.',
        },
        503
      );
    }
    return jsonResponse(
      {
        ok: false,
        code: 'UPSTREAM_ERROR',
        error: `Error ${upstreamRes.status} al consultar /events/rotation.`,
      },
      502
    );
  }

  let payload: unknown;
  try {
    payload = await upstreamRes.json();
  } catch {
    return jsonResponse(
      {
        ok: false,
        code: 'INVALID_UPSTREAM_JSON',
        error: 'La API oficial devolvió JSON inválido para los eventos en rotación.',
      },
      502
    );
  }

  const rawSlots: UpstreamRotationSlot[] = Array.isArray(payload)
    ? (payload as UpstreamRotationSlot[])
    : Array.isArray((payload as { items?: unknown })?.items)
      ? ((payload as { items: UpstreamRotationSlot[] }).items)
      : [];

  if (rawSlots.length === 0) {
    return jsonResponse(
      {
        ok: false,
        code: 'EMPTY_ROTATION',
        error: 'La rotación oficial de eventos llegó vacía.',
      },
      502
    );
  }

  const events = rawSlots
    .filter((slot) => slot?.event && (slot.event.map || slot.event.id))
    .map((slot, index) => {
      const rawMode = String(slot.event?.mode ?? '').trim();
      const canonicalMode = mapSupercellMode(rawMode);
      return {
        slotId: Number.isFinite(Number(slot.slotId)) ? Number(slot.slotId) : index + 1,
        startTime: normalizeSupercellTimestamp(slot.startTime),
        endTime: normalizeSupercellTimestamp(slot.endTime),
        event: {
          id: Number.isFinite(Number(slot.event?.id)) ? Number(slot.event?.id) : 0,
          mode: canonicalMode,
          rawMode,
          map: String(slot.event?.map ?? '').trim(),
          modifiers: Array.isArray(slot.event?.modifiers) ? slot.event.modifiers : [],
        },
      };
    });

  return jsonResponse(
    {
      ok: true,
      source: 'supercell',
      fetchedAt: new Date().toISOString(),
      events,
    },
    200,
    'public, s-maxage=60, stale-while-revalidate=120'
  );
}
