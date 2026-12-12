interface UpstreamAbility {
  id: number;
  name: string;
}

interface UpstreamGear {
  id: number;
  name: string;
  level?: number;
}

interface UpstreamBrawler {
  id: number;
  name: string;
  power?: number;
  rank?: number;
  trophies?: number;
  highestTrophies?: number;
  starPowers?: UpstreamAbility[];
  gadgets?: UpstreamAbility[];
  gears?: UpstreamGear[];
}

interface UpstreamPlayer {
  tag: string;
  name: string;
  trophies?: number;
  highestTrophies?: number;
  expLevel?: number;
  soloVictories?: number;
  duoVictories?: number;
  '3vs3Victories'?: number;
  club?: {
    tag?: string;
    name?: string;
  };
  brawlers?: UpstreamBrawler[];
}

const DEFAULT_API_BASE_URL = 'https://api.brawlstars.com/v1';

function jsonResponse(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store, max-age=0',
    },
  });
}

export function resolveBaseApiUrl(rawUrl?: string): string {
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

export function normalizePlayerTag(rawTag: string | null): string | null {
  if (!rawTag) return null;
  const cleaned = rawTag
    .trim()
    .replace(/^#+/, '')
    .replace(/\s+/g, '')
    .toUpperCase()
    .replace(/O/g, '0');

  if (!/^[A-Z0-9]{3,16}$/.test(cleaned)) {
    return null;
  }
  return cleaned;
}

export async function GET(request: Request): Promise<Response> {
  const token = process.env.BRAWL_STARS_API_TOKEN?.trim();
  if (!token) {
    return jsonResponse(
      {
        ok: false,
        code: 'MISSING_TOKEN',
        error:
          'Todavía no has configurado BRAWL_STARS_API_TOKEN en Vercel. Puedes seguir usando Mi Garaje de forma manual sin ningún problema.',
      },
      503
    );
  }

  const url = new URL(request.url);
  const cleanTag = normalizePlayerTag(url.searchParams.get('tag'));
  if (!cleanTag) {
    return jsonResponse(
      {
        ok: false,
        code: 'INVALID_TAG',
        error: 'Introduce un #TAG válido de Brawl Stars (ejemplo: #2PP).',
      },
      400
    );
  }

  const baseUrl = resolveBaseApiUrl(process.env.BRAWL_STARS_API_URL);
  const endpoint = `${baseUrl}/players/%23${encodeURIComponent(cleanTag)}`;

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
        error:
          'No se pudo conectar con la API de Brawl Stars en este momento. Inténtalo de nuevo o continúa editando Mi Garaje manualmente.',
      },
      502
    );
  }

  if (!upstreamRes.ok) {
    if (upstreamRes.status === 404) {
      return jsonResponse(
        {
          ok: false,
          code: 'PLAYER_NOT_FOUND',
          error: `No se encontró ninguna cuenta con el tag #${cleanTag}. Revisa que esté bien escrito.`,
        },
        404
      );
    }
    if (upstreamRes.status === 403 || upstreamRes.status === 401) {
      return jsonResponse(
        {
          ok: false,
          code: 'ACCESS_DENIED',
          error:
            'La API de Brawl Stars rechazó el token o la IP del servidor (403). Si usas Vercel, configura BRAWL_STARS_API_URL=https://bsproxy.royaleapi.dev/v1 y autoriza su IP en tu token.',
        },
        502
      );
    }
    if (upstreamRes.status === 429) {
      return jsonResponse(
        {
          ok: false,
          code: 'RATE_LIMITED',
          error: 'Demasiadas peticiones a la API de Brawl Stars. Espera unos segundos e inténtalo de nuevo.',
        },
        429
      );
    }
    if (upstreamRes.status === 503) {
      return jsonResponse(
        {
          ok: false,
          code: 'MAINTENANCE',
          error: 'Los servidores de Brawl Stars están en mantenimiento en este momento.',
        },
        503
      );
    }
    return jsonResponse(
      {
        ok: false,
        code: 'UPSTREAM_ERROR',
        error: `Error ${upstreamRes.status} al consultar la API de Brawl Stars.`,
      },
      502
    );
  }

  let data: UpstreamPlayer;
  try {
    data = (await upstreamRes.json()) as UpstreamPlayer;
  } catch {
    return jsonResponse(
      {
        ok: false,
        code: 'INVALID_UPSTREAM_JSON',
        error: 'La API de Brawl Stars devolvió una respuesta no válida.',
      },
      502
    );
  }

  if (!data || !Array.isArray(data.brawlers)) {
    return jsonResponse(
      {
        ok: false,
        code: 'INVALID_UPSTREAM_PAYLOAD',
        error: 'La respuesta del jugador no contiene el listado de brawlers.',
      },
      502
    );
  }

  return jsonResponse({
    ok: true,
    player: {
      tag: data.tag || `#${cleanTag}`,
      name: data.name || 'Jugador',
      trophies: Number(data.trophies ?? 0),
      highestTrophies: Number(data.highestTrophies ?? 0),
      expLevel: Number(data.expLevel ?? 0),
      soloVictories: Number(data.soloVictories ?? 0),
      duoVictories: Number(data.duoVictories ?? 0),
      victories3v3: Number(data['3vs3Victories'] ?? 0),
      clubName: data.club?.name ?? null,
      clubTag: data.club?.tag ?? null,
      importedAt: new Date().toISOString(),
      brawlers: data.brawlers.map((b) => ({
        id: b.id,
        name: b.name,
        power: Number(b.power ?? 1),
        rank: Number(b.rank ?? 1),
        trophies: Number(b.trophies ?? 0),
        highestTrophies: Number(b.highestTrophies ?? 0),
        starPowers: Array.isArray(b.starPowers)
          ? b.starPowers.map((sp) => ({ id: sp.id, name: sp.name }))
          : [],
        gadgets: Array.isArray(b.gadgets)
          ? b.gadgets.map((g) => ({ id: g.id, name: g.name }))
          : [],
        gears: Array.isArray(b.gears)
          ? b.gears.map((g) => ({ id: g.id, name: g.name, level: g.level }))
          : [],
      })),
    },
  });
}
