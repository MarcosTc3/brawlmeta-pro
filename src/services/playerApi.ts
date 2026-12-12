import type { PlayerApiResponse } from '../types/brawl';

export function formatInputTag(rawTag: string): string {
  const cleaned = rawTag.trim().replace(/^#+/, '').replace(/\s+/g, '').toUpperCase();
  return cleaned ? `#${cleaned}` : '';
}

export async function fetchPlayerAccountByTag(
  rawTag: string
): Promise<PlayerApiResponse> {
  const cleaned = rawTag.trim().replace(/^#+/, '').replace(/\s+/g, '').toUpperCase();
  if (!cleaned) {
    return {
      ok: false,
      code: 'INVALID_TAG',
      error: 'Escribe tu #TAG de jugador para importar tu cuenta (ejemplo: #2PP).',
    };
  }

  let response: Response;
  try {
    response = await fetch(`/api/player?tag=${encodeURIComponent(cleaned)}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
  } catch {
    return {
      ok: false,
      code: 'NETWORK_ERROR',
      error:
        'No se pudo contactar con /api/player. Comprueba tu conexión o sigue usando Mi Garaje manualmente.',
    };
  }

  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    return {
      ok: false,
      code: 'SERVERLESS_UNAVAILABLE',
      error:
        'La ruta /api/player solo responde en Vercel (o usando `vercel dev` en local). Puedes seguir usando Mi Garaje de forma manual sin problema.',
    };
  }

  try {
    const payload = (await response.json()) as PlayerApiResponse;
    if (!payload || typeof payload !== 'object') {
      return {
        ok: false,
        code: 'INVALID_RESPONSE',
        error: 'Respuesta inesperada del servidor al consultar tu #TAG.',
      };
    }
    return payload;
  } catch {
    return {
      ok: false,
      code: 'INVALID_RESPONSE',
      error: 'No se pudo leer la respuesta de /api/player. Puedes seguir usando Mi Garaje manualmente.',
    };
  }
}
