interface UpstreamAbility {
  id: number;
  name: string;
}

interface UpstreamBrawlerItem {
  id: number;
  name: string;
  starPowers?: UpstreamAbility[];
  gadgets?: UpstreamAbility[];
}

const DEFAULT_API_BASE_URL = 'https://bsproxy.royaleapi.dev/v1';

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
          'Falta configurar BRAWL_STARS_API_TOKEN en Vercel para consultar la lista oficial de brawlers.',
      },
      503
    );
  }

  const baseUrl = resolveBaseApiUrl(process.env.BRAWL_STARS_API_URL);
  const endpoint = `${baseUrl}/brawlers`;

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
        error: 'No se pudo conectar con la API oficial de brawlers de Brawl Stars.',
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
        error: `Error ${upstreamRes.status} al consultar /brawlers.`,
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
        error: 'La API oficial devolvió JSON inválido para /brawlers.',
      },
      502
    );
  }

  const rawItems: UpstreamBrawlerItem[] = Array.isArray(payload)
    ? (payload as UpstreamBrawlerItem[])
    : Array.isArray((payload as { items?: unknown })?.items)
      ? ((payload as { items: UpstreamBrawlerItem[] }).items)
      : [];

  if (rawItems.length === 0) {
    return jsonResponse(
      {
        ok: false,
        code: 'EMPTY_BRAWLERS',
        error: 'La lista oficial de brawlers llegó vacía.',
      },
      502
    );
  }

  const brawlers = rawItems
    .filter((b) => b && Number.isFinite(Number(b.id)) && typeof b.name === 'string' && b.name.trim())
    .map((b) => ({
      id: Number(b.id),
      name: b.name.trim(),
      starPowers: Array.isArray(b.starPowers)
        ? b.starPowers.map((sp) => ({ id: Number(sp.id), name: String(sp.name ?? '').trim() }))
        : [],
      gadgets: Array.isArray(b.gadgets)
        ? b.gadgets.map((gd) => ({ id: Number(gd.id), name: String(gd.name ?? '').trim() }))
        : [],
    }));

  return jsonResponse(
    {
      ok: true,
      source: 'supercell',
      fetchedAt: new Date().toISOString(),
      brawlers,
    },
    200,
    'public, s-maxage=1800, stale-while-revalidate=3600'
  );
}
