import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';
import {
  aggregateBrawlifyMapStats,
  collectPublicMetaSources,
  computeMetaStatsDiff,
  fetchSupercellOfficialBrawlers,
  fetchYouTubeProRadar,
  formatBatchSourcesContext,
  formatDiscoverySourcesContext,
  parseBrawlPlanetTierPayload,
} from './lib/public-sources.mjs';
import {
  VALID_AUTO_UPDATE_CATEGORIES,
  VALID_MODES,
  VALID_PATCH_TYPES,
  enrichContextWithMetaBrawlers,
  extractValidGears,
  fetchBrawlifyContext,
  mergeSupercellBrawlersIntoContext,
  normalizeKey,
  sanitizeMetaEntry,
  slugifyBrawler,
  validateAutoUpdateLog,
  validateMetaDataset,
  validateMetaEntry,
  validateMetaStatsSnapshot,
  validatePatchHistory,
} from './lib/meta-validator.mjs';

const ROOT = process.cwd();
const META_PATH = path.join(ROOT, 'src', 'data', 'metaBuilds.json');
const PATCH_PATH = path.join(ROOT, 'src', 'data', 'patchHistory.json');
const AUTO_UPDATE_LOG_PATH = path.join(ROOT, 'src', 'data', 'autoUpdateLog.json');
const STATS_SNAPSHOT_PATH = path.join(ROOT, 'src', 'data', 'metaStatsSnapshot.json');
const MATCH_PATH = path.join(ROOT, 'src', 'utils', 'brawlerMatch.ts');

export const DEFAULT_MODEL = 'gemini-3.8-flash';
export const FALLBACK_MODELS = [
  'gemini-3.8-flash',
  'gemini-3.5-flash-lite',
  'gemini-3.6-flash',
  'gemini-3.1-flash-lite',
  'gemini-4-hydrogen',
];
const DEFAULT_RETRY_DELAYS_MS = [5000, 15000, 30000];
const DEFAULT_SECOND_ROUND_DELAY_MS = 45000;
const BATCH_SIZE = 4;
const INTER_BATCH_DELAY_MS = 2500;

const args = new Set(process.argv.slice(2));
const DRY_RUN = args.has('--dry-run');
const SELF_TEST = args.has('--self-test');
const FETCH_SOURCES_ONLY = args.has('--fetch-sources');

function getTodayUtc() {
  return new Date().toISOString().slice(0, 10);
}

function getTodayIso() {
  return new Date().toISOString();
}

function readJsonIfExists(filePath, fallback = null) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}

function isValidIsoDate(str) {
  return (
    typeof str === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(str.trim()) &&
    !Number.isNaN(Date.parse(`${str.trim()}T00:00:00Z`))
  );
}

export function extractJsonFromResponse(rawText) {
  if (typeof rawText !== 'string' || !rawText.trim()) {
    throw new Error('La respuesta de Gemini llegó vacía.');
  }

  let cleaned = rawText.trim();

  const fenceMatch = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch && fenceMatch[1]) {
    cleaned = fenceMatch[1].trim();
  }

  try {
    return JSON.parse(cleaned);
  } catch {
    // Fallback: extract balanced root JSON object
  }

  const startIdx = cleaned.indexOf('{');
  if (startIdx === -1) {
    throw new Error('No se encontró ningún objeto JSON en la respuesta del modelo.');
  }

  let depth = 0;
  let inString = false;
  let escapeNext = false;

  for (let i = startIdx; i < cleaned.length; i += 1) {
    const ch = cleaned[i];
    if (escapeNext) {
      escapeNext = false;
      continue;
    }
    if (ch === '\\' && inString) {
      escapeNext = true;
      continue;
    }
    if (ch === '"') {
      inString = !inString;
      continue;
    }
    if (inString) continue;

    if (ch === '{') depth += 1;
    else if (ch === '}') {
      depth -= 1;
      if (depth === 0) {
        const candidate = cleaned.slice(startIdx, i + 1);
        return JSON.parse(candidate);
      }
    }
  }

  throw new Error('No se pudo extraer un objeto JSON balanceado de la respuesta.');
}

function getResponseText(response) {
  if (typeof response?.text === 'string' && response.text.trim()) {
    return response.text;
  }
  const parts = response?.candidates?.[0]?.content?.parts;
  if (Array.isArray(parts)) {
    const combined = parts
      .map((p) => (typeof p?.text === 'string' ? p.text : ''))
      .join('\n')
      .trim();
    if (combined) return combined;
  }
  return '';
}

function logGroundingSources(response, label) {
  const chunks = response?.candidates?.[0]?.groundingMetadata?.groundingChunks;
  if (!Array.isArray(chunks) || chunks.length === 0) return;

  const uniqueSources = [];
  const seen = new Set();
  for (const chunk of chunks) {
    const uri = chunk?.web?.uri;
    const title = chunk?.web?.title || uri;
    if (uri && !seen.has(uri)) {
      seen.add(uri);
      uniqueSources.push(`${title} (${uri})`);
    }
    if (uniqueSources.length >= 5) break;
  }

  if (uniqueSources.length > 0) {
    console.log(`[Grounding ${label}] Fuentes consultadas: ${uniqueSources.join(' | ')}`);
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function isSearchGroundingEnabled(env = process.env) {
  return env?.ENABLE_SEARCH_GROUNDING === 'true';
}

export function buildModelChain(preferredModel) {
  const preferred = String(preferredModel ?? '').trim() || DEFAULT_MODEL;
  const idx = FALLBACK_MODELS.indexOf(preferred);
  if (idx !== -1) {
    return FALLBACK_MODELS.slice(idx);
  }
  return [preferred, ...FALLBACK_MODELS];
}

function formatGeminiError(err, model, useSearch) {
  const msg = err?.message || String(err);
  if (/grounding|google_search|Search/i.test(msg) && /billing|paid|quota|permission|unsupported|400|403|429/i.test(msg)) {
    return (
      `Error al usar Google Search Grounding con "${model}": ${msg}\n` +
      'Nota: En Google AI Studio Free Tier, los modelos Gemini 3.x ya no permiten Google Search Grounding gratis.\n' +
      'Ejecuta sin grounding (ENABLE_SEARCH_GROUNDING=false, valor por defecto) o verifica tu facturación en Google AI Studio.'
    );
  }
  if (/API_KEY|API key|401|PERMISSION_DENIED/i.test(msg)) {
    return (
      `Error de autenticación con la API de Gemini (${model}): ${msg}\n` +
      'Comprueba que el secreto GEMINI_API_KEY sea válido y esté activo en Google AI Studio.'
    );
  }
  return `Error consultando Gemini (${model}, searchGrounding=${useSearch}): ${msg}`;
}

export function isGeminiSaturationError(err) {
  if (!err) return false;
  if (err.code === 'GEMINI_SATURATED') return true;
  const msg = err?.message || String(err);
  return /503|UNAVAILABLE|429|RESOURCE_EXHAUSTED|overloaded|saturad/i.test(msg);
}

export async function callGeminiWithFallback(
  ai,
  modelChain,
  promptOrBuilder,
  label,
  options = {}
) {
  const baseModels =
    Array.isArray(modelChain) && modelChain.length > 0 ? modelChain : FALLBACK_MODELS;
  const {
    useSearch = isSearchGroundingEnabled(),
    retryDelaysMs = DEFAULT_RETRY_DELAYS_MS,
    secondRoundDelayMs = DEFAULT_SECOND_ROUND_DELAY_MS,
    maxAttemptsPerModel = 4,
  } = options;

  let attemptUseSearch = Boolean(useSearch);
  const errors = [];
  const unavailableModels = new Set();
  let sawSaturation = false;
  let lastCompactLevel = 0;

  for (let round = 1; round <= 2; round += 1) {
    const modelsThisRound = baseModels.filter((m) => !unavailableModels.has(m));
    if (modelsThisRound.length === 0) break;

    if (round === 2) {
      console.warn(
        `[Gemini ${label}] Saturación temporal en toda la cadena (${modelsThisRound.join(' → ')}). Esperando ${Math.round(
          secondRoundDelayMs / 1000
        )}s para segunda vuelta...`
      );
      await sleep(secondRoundDelayMs);
    }

    for (let i = 0; i < modelsThisRound.length; i += 1) {
      const model = modelsThisRound[i];
      const originalIdx = Math.max(0, baseModels.indexOf(model));
      const compactLevel = round === 2 ? 2 : Math.min(originalIdx, 2);
      lastCompactLevel = compactLevel;
      const hasNextModel = i < modelsThisRound.length - 1;
      const prompt =
        typeof promptOrBuilder === 'function'
          ? promptOrBuilder({ compactLevel, model, useSearch: attemptUseSearch, round })
          : promptOrBuilder;

      for (let attempt = 1; attempt <= maxAttemptsPerModel; attempt += 1) {
        try {
          const request = {
            model,
            contents: prompt,
            ...(attemptUseSearch ? { config: { tools: [{ googleSearch: {} }] } } : {}),
          };
          const response = await ai.models.generateContent(request);
          if (attemptUseSearch) {
            logGroundingSources(response, label);
          }
          const text = getResponseText(response);
          if (!text) {
            throw new Error('La respuesta de Gemini llegó vacía.');
          }
          if (originalIdx > 0 || round > 1 || attempt > 1) {
            console.log(
              `[Gemini ${label}] Respuesta OK con "${model}" (ronda=${round}, intento=${attempt}, compactLevel=${compactLevel}, searchGrounding=${attemptUseSearch}).`
            );
          }
          return { text, modelUsed: model, compactLevel, round, attempt };
        } catch (err) {
          const msg = err?.message || String(err);
          const isGroundingMsg = /grounding|google_search/i.test(msg);
          const isNotFoundMsg = /404|NOT_FOUND|not found/i.test(msg);
          const isRateOrQuotaMsg = /429|RESOURCE_EXHAUSTED|quota|rate.?limit|TPM/i.test(msg);
          const isAuthFatal =
            !isGroundingMsg &&
            !isRateOrQuotaMsg &&
            /401|API_KEY_INVALID|API key not valid|PERMISSION_DENIED/i.test(msg);

          if (isAuthFatal) {
            throw new Error(formatGeminiError(err, model, attemptUseSearch));
          }

          if (isGroundingMsg) {
            errors.push(`${model}: ${msg}`);
            attemptUseSearch = false;
            console.warn(
              `[Gemini ${label}] "${model}" rechazó Search Grounding (${msg}). Cambiando sin grounding...`
            );
            break;
          }

          if (isNotFoundMsg) {
            errors.push(`${model}: ${msg}`);
            unavailableModels.add(model);
            console.warn(
              `[Gemini ${label}] "${model}" devolvió 404 NOT_FOUND (${msg}). Saltando de inmediato al siguiente modelo...`
            );
            break;
          }

          const isContextTooLarge = /too large|context length|token limit/i.test(msg);
          if (isContextTooLarge) {
            errors.push(`${model}: ${msg}`);
            console.warn(
              `[Gemini ${label}] "${model}" superó tamaño/tokens (${msg}). Saltando a siguiente modelo con mayor compactación...`
            );
            break;
          }

          const isRetryableSpike =
            isRateOrQuotaMsg ||
            /503|UNAVAILABLE|ETIMEDOUT|ECONNRESET|fetch failed|overloaded|vacía/i.test(msg);

          if (isRetryableSpike) {
            sawSaturation = true;
            if (attempt < maxAttemptsPerModel) {
              const waitMs =
                retryDelaysMs[Math.min(attempt - 1, retryDelaysMs.length - 1)] ?? 5000;
              console.warn(
                `[Gemini ${label}] Pico temporal en "${model}" (${msg}). Reintentando (${attempt}/${maxAttemptsPerModel - 1}) en ${Math.round(
                  waitMs / 1000
                )}s...`
              );
              await sleep(waitMs);
              continue;
            }
            errors.push(`${model} (ronda ${round}): ${msg}`);
            if (hasNextModel) {
              console.warn(
                `[Gemini ${label}] "${model}" agotó reintentos por saturación/cuota. Cambiando a "${modelsThisRound[i + 1]}"...`
              );
            }
            break;
          }

          errors.push(`${model}: ${msg}`);
          if (hasNextModel) {
            console.warn(
              `[Gemini ${label}] Fallo en "${model}" (${msg}). Probando modelo fallback "${modelsThisRound[i + 1]}"...`
            );
          }
          break;
        }
      }
    }

    if (!sawSaturation || round === 2) {
      break;
    }
  }

  const finalError = new Error(
    `Todos los modelos de la cadena (${baseModels.join(' → ')}) fallaron en ${label}:\n - ${errors.join('\n - ')}`
  );
  if (sawSaturation) {
    finalError.code = 'GEMINI_SATURATED';
    finalError.compactLevel = lastCompactLevel;
  }
  throw finalError;
}

function chunkArray(arr, size) {
  const chunks = [];
  for (let i = 0; i < arr.length; i += size) {
    chunks.push(arr.slice(i, i + size));
  }
  return chunks;
}

function compactText(text, maxLen) {
  const str = String(text ?? '').trim();
  if (!str || str.length <= maxLen) return str;
  return `${str.slice(0, Math.max(0, maxLen - 3)).trimEnd()}...`;
}

function summarizeApiBrawler(apiBrawler, compactLevel = 0) {
  const descLimit = compactLevel === 0 ? 500 : compactLevel === 1 ? 160 : 100;
  return {
    name: apiBrawler.name,
    slug: slugifyBrawler(apiBrawler.name),
    class: apiBrawler.class?.name ?? 'Unknown',
    rarity: apiBrawler.rarity?.name ?? 'Unknown',
    description: compactText(apiBrawler.description ?? '', descLimit),
    starPowers: (apiBrawler.starPowers ?? []).map((sp) => ({
      name: sp.name,
      description: compactText(sp.description ?? '', descLimit),
    })),
    gadgets: (apiBrawler.gadgets ?? []).map((g) => ({
      name: g.name,
      description: compactText(g.description ?? '', descLimit),
    })),
  };
}

function compactPreviousEntry(entry, compactLevel = 0) {
  if (!entry || compactLevel === 0) return entry ?? null;
  if (compactLevel === 1) {
    return {
      tier3v3: entry.tier3v3,
      tierSolo: entry.tierSolo,
      hasBuffies: entry.hasBuffies,
      hyperchargeName: entry.hyperchargeName,
      hyperchargeNameEs: entry.hyperchargeNameEs,
      bestModes: entry.bestModes,
      bestMaps: entry.bestMaps,
      avoidMaps: entry.avoidMaps,
      strongAgainst: entry.strongAgainst,
      weakAgainst: entry.weakAgainst,
      difficulty: entry.difficulty,
      metaVerdict: compactText(entry.metaVerdict, 220),
      build3v3: entry.build3v3,
      buildAlt: entry.buildAlt,
    };
  }
  return {
    tier3v3: entry.tier3v3,
    tierSolo: entry.tierSolo,
    hasBuffies: entry.hasBuffies,
    hyperchargeName: entry.hyperchargeName,
    hyperchargeNameEs: entry.hyperchargeNameEs,
    build3v3: {
      starPower: entry.build3v3?.starPower,
      starPowerEs: entry.build3v3?.starPowerEs,
      gadget: entry.build3v3?.gadget,
      gadgetEs: entry.build3v3?.gadgetEs,
      gearsPrimary: entry.build3v3?.gearsPrimary,
      gearsSituational: entry.build3v3?.gearsSituational,
    },
    buildAlt: {
      modeLabel: entry.buildAlt?.modeLabel,
      starPower: entry.buildAlt?.starPower,
      starPowerEs: entry.buildAlt?.starPowerEs,
      gadget: entry.buildAlt?.gadget,
      gadgetEs: entry.buildAlt?.gadgetEs,
      gearsPrimary: entry.buildAlt?.gearsPrimary,
      gearsSituational: entry.buildAlt?.gearsSituational,
    },
  };
}

export function buildDiscoveryPrompt({
  todayUtc,
  currentPatchHistory,
  missingBrawlers,
  reworkedInApi,
  publicSources = null,
  useSearch = false,
  compactLevel = 0,
}) {
  const sourceBudget = compactLevel === 0 ? 15000 : compactLevel === 1 ? 8000 : 4200;
  const changesSliceLimit = compactLevel === 0 ? 8 : compactLevel === 1 ? 5 : 3;
  const sourcesText = formatDiscoverySourcesContext(publicSources, sourceBudget);
  const newlyBuffied = publicSources?.newlyBuffiedInWiki ?? [];
  const searchNote = useSearch
    ? 'y adicionalmente contrastando con Google Search'
    : 'basándote ESTRICTAMENTE en estas fuentes públicas oficiales y del radar diario descargadas hoy (NO inventes parches ni cambios que no tengan respaldo real en los datos adjuntos)';

  return `Eres un analista competitivo experto de Brawl Stars (3v3 Competitivo, Supervivencia y Duelos) que opera el Radar Diario del Meta en español de España claro y natural.

Fecha actual UTC: ${todayUtc}
Último parche registrado en nuestra base de datos:
- lastUpdated: ${currentPatchHistory.lastUpdated}
- seasonName: ${currentPatchHistory.seasonName}
- summary: ${currentPatchHistory.summary}
- últimos cambios ya cubiertos (primeros ${changesSliceLimit}): ${JSON.stringify((currentPatchHistory.changes ?? []).slice(0, changesSliceLimit))}

Brawlers detectados HOY en Brawlify API sin ficha en metaBuilds.json:
${missingBrawlers.length > 0 ? JSON.stringify(missingBrawlers.map((m) => m.name)) : 'Ninguno'}

Brawlers cuyas Star Powers o Gadgets cambiaron en Brawlify API respecto a nuestras fichas actuales:
${reworkedInApi.length > 0 ? JSON.stringify(reworkedInApi.map((r) => ({ name: r.name, starPowers: r.api.starPowers?.map((s) => s.name), gadgets: r.api.gadgets?.map((g) => g.name) }))) : 'Ninguno'}

Brawlers con Buffies activos en Wiki pero hasBuffies=false en nuestra base de datos:
${newlyBuffied.length > 0 ? JSON.stringify(newlyBuffied.map((b) => b.name)) : 'Ninguno'}

RADAR DIARIO RECOPILADO EN VIVO HOY (${todayUtc}):
${sourcesText}

TAREA (analiza TODAS las señales adjuntas —Estadísticas 3v3 de Brawlify y diferencias frente al registro anterior, títulos recientes de jugadores pro en YouTube, comunidad competitiva, Blog oficial de Supercell y Wiki EN/ES— ${searchNote}):
1. Comprueba si hay:
   a) Un parche oficial de balance, ajuste rápido, rediseño, nuevos Buffies o nuevo brawler posterior a ${currentPatchHistory.lastUpdated} ("hasNewPatch": true, "updateCategory": "patch" o "new_brawler").
   b) O una TENDENCIA COMPETITIVA REAL entre parches ("hasMetaShift": true, "updateCategory": "meta_shift"): por ejemplo subida o bajada fuerte y clara de % de uso o % de victorias en Competitivo / Brawlify, consenso entre varios canales pro de YouTube sobre un brawler que domina o ha caído, nueva respuesta descubierta o cambio claro de Habilidad Estelar, Gadget o Refuerzos de moda.
2. CRITERIO ESTRICTO ANTI-RUIDO: si NO hay ningún parche nuevo posterior a ${currentPatchHistory.lastUpdated} Y el meta está estable sin evidencia sólida de cambio real de tier o configuración, responde con "hasNewPatch": false, "hasMetaShift": false, "affectedBrawlers": [], "changes": []. JAMÁS inventes cambios aleatorios diarios sin base real.
3. SIEMPRE rellena:
   - "checkSummary": 1 frase breve en español resumiendo qué revisó hoy el radar y su conclusión.
   - "trending": objeto con hasta 5 brawlers "rising" (En subida 📈) y hasta 3 "falling" (En bajada 📉) basados EXCLUSIVAMENTE en datos reales de las estadísticas 3v3 de Brawlify, menciones recientes de jugadores pro en YouTube y contexto del último parche. Todos los nombres en "trending[].brawler" deben ser nombres oficiales EXACTOS de Brawlify API.

4. IDIOMA 100% ESPAÑOL DE ESPAÑA (PROHIBIDOS LOS ANGLICISMOS):
   - El usuario juega en español de España y no domina el inglés. Redacta TODOS los textos ("summary", "checkSummary", "changes[].impact", "trending[].metric" y "trending[].reason") en español de España claro y natural.
   - QUEDA PROHIBIDO usar anglicismos técnicos como: "snowball", "anti-aggro", "first pick", "last pick", "counter-pick", "matchup", "winrate", "win rate", "use rate", "S-Tier", "sleeper", "burst", "poke", "cooldown", "kit", "dash", "rush", "push", "mid", "lane", "dive", "sniper", "stun", "CC", "DPS", "buff", "nerf", "rework", "draft", "pick" o "ban".
   - Usa siempre sus equivalentes en español: "ventaja rápida" / "efecto bola de nieve", "anti-tanques y asesinos", "primera elección", "última elección", "mejor respuesta", "enfrentamiento", "% de victorias", "% de uso", "Tier S", "tapado", "daño explosivo", "desgaste a distancia", "enfriamiento", "conjunto de habilidades", "impulso", "presión rápida", "empuje", "carril central", "salto agresivo", "tirador de élite", "aturdimiento", "control de masas", "daño por segundo", "mejora", "ajuste a la baja", "rediseño", "selección", "elección" y "baneo".
   - Escribe SIEMPRE en español oficial de España los nombres de mapas, modos, Hipercargas, Gadgets y Habilidades Estelares dentro de resúmenes, motivos y etiquetas. Si aparece un mapa nuevo que aún no figure en src/data/esTranslations.ts, tradúcelo al español oficial en las descripciones.

DEVUELVE ÚNICAMENTE UN OBJETO JSON VÁLIDO (sin texto fuera del JSON, sin markdown si es posible) con esta estructura exacta:
{
  "hasNewPatch": false,
  "hasMetaShift": false,
  "updateCategory": "meta_shift",
  "patchDate": "${todayUtc}",
  "seasonName": "${currentPatchHistory.seasonName}",
  "summary": "...",
  "checkSummary": "Radar revisado hoy: ...",
  "affectedBrawlers": ["BrawlerName"],
  "changes": [
    {
      "brawler": "BrawlerName",
      "type": "buff",
      "tierChange": "B → A",
      "impact": "Explicación concreta en español claro del cambio o tendencia competitiva."
    }
  ],
  "trending": {
    "rising": [
      { "brawler": "BrawlerName", "metric": "3 canales pro · +1,4% Uso", "reason": "Motivo concreto en español sin anglicismos." }
    ],
    "falling": [
      { "brawler": "BrawlerName", "metric": "-1,8% Victorias", "reason": "Motivo concreto en español sin anglicismos." }
    ]
  }
}
Reglas:
- "updateCategory": solo "patch", "meta_shift" o "new_brawler".
- "changes[].type": solo "buff", "nerf", "rework" o "new".`;
}

export function buildBatchPrompt({
  todayUtc,
  batchBrawlers,
  currentMeta,
  discovery,
  ctx,
  validGears,
  publicSources = null,
  useSearch = false,
  compactLevel = 0,
  validationErrorsBySlug = null,
}) {
  const wikiBuffiesSet = new Set(
    (publicSources?.buffiesRoster ?? []).map((name) => normalizeKey(name))
  );

  const brawlerPayloads = batchBrawlers.map((apiBrawler) => {
    const slug = slugifyBrawler(apiBrawler.name);
    const hasWikiBuffies =
      wikiBuffiesSet.size > 0 ? wikiBuffiesSet.has(normalizeKey(apiBrawler.name)) : null;
    return {
      slug,
      ...(hasWikiBuffies !== null ? { wikiHasBuffies: hasWikiBuffies } : {}),
      api: summarizeApiBrawler(apiBrawler, compactLevel),
      previousEntry: compactPreviousEntry(currentMeta[slug] ?? null, compactLevel),
      ...(validationErrorsBySlug?.[slug]
        ? { previousValidationErrors: validationErrorsBySlug[slug] }
        : {}),
    };
  });

  const maxMapsPerMode = compactLevel === 0 ? Infinity : compactLevel === 1 ? 12 : 8;
  const relevantMapsByMode = {};
  for (const mode of VALID_MODES) {
    if (Array.isArray(ctx.mapsByMode[mode]) && ctx.mapsByMode[mode].length > 0) {
      relevantMapsByMode[mode] =
        maxMapsPerMode === Infinity
          ? ctx.mapsByMode[mode]
          : ctx.mapsByMode[mode].slice(0, maxMapsPerMode);
    }
  }

  const batchSourceBudget = compactLevel === 0 ? 6000 : compactLevel === 1 ? 3000 : 1500;
  const batchSourcesContext = formatBatchSourcesContext(
    publicSources,
    batchBrawlers,
    batchSourceBudget
  );
  const serializedPayloads =
    compactLevel === 0
      ? JSON.stringify(brawlerPayloads, null, 2)
      : JSON.stringify(brawlerPayloads);

  const esVerificationHint = useSearch
    ? 'según las fuentes oficiales adjuntas y Google Search en notas de Supercell España o Brawl Stars Wiki ES'
    : 'según las notas oficiales de Supercell España adjuntas, las fichas de Wiki ES incluidas y el conocimiento oficial del juego en España';

  return `Eres un analista competitivo de Brawl Stars que redacta fichas meta profesionales en español de España claro para la aplicación BrawlMeta Pro.
Fecha actual UTC: ${todayUtc}

Contexto del meta y parche detectado:
- Temporada/Parche: ${discovery.seasonName}
- Resumen: ${discovery.summary}
- Cambios detectados: ${JSON.stringify(discovery.changes ?? [])}

Extractos relevantes de fuentes públicas oficiales para este lote:
${batchSourcesContext}

Brawlers a generar o actualizar (SOLO estos slugs exactos):
${serializedPayloads}

RESTRICCIONES ESTRICTAS (el validador rechazará la salida si no se cumplen exactamente):
1. Devuelve ÚNICAMENTE un objeto JSON indexado por los slugs exactos solicitados: { "${brawlerPayloads.map((b) => b.slug).join('": {...}, "')}": {...} }.
2. "tier3v3" y "tierSolo" deben ser exactamente una letra entre: "S", "A", "B", "C", "D", "F".
3. "hasBuffies" debe ser boolean: respeta el campo "wikiHasBuffies" cuando esté presente en el payload (y las notas oficiales adjuntas). Si no tiene Buffies aún, "hasBuffies": false y "buffiesSummary": "Aún sin Buffies en la temporada actual.".
4. "build3v3.starPower" y "buildAlt.starPower" deben coincidir EXACTAMENTE con uno de los nombres en inglés de api.starPowers (si api.starPowers no está vacío).
5. "build3v3.gadget" y "buildAlt.gadget" deben coincidir EXACTAMENTE con uno de los nombres en inglés de api.gadgets (si api.gadgets no está vacío).
6. OBLIGATORIO — Nombres oficiales en ESPAÑOL DE ESPAÑA (${esVerificationHint} — JAMÁS traducciones literales inventadas ni variantes de Latinoamérica):
   - Rellena SIEMPRE "hyperchargeName" en inglés oficial Y "hyperchargeNameEs" con su nombre oficial en español de España.
   - Rellena SIEMPRE "build3v3.starPowerEs" y "buildAlt.starPowerEs" con el nombre oficial en español de España de la Habilidad Estelar elegida.
   - Rellena SIEMPRE "build3v3.gadgetEs" y "buildAlt.gadgetEs" con el nombre oficial en español de España del Gadget elegido.
7. Refuerzos (Gears) detallados en ESPAÑOL TANTO en "build3v3" COMO en "buildAlt":
   - Usa exclusivamente los valores exactos de esta lista:
     ${JSON.stringify([...validGears])}
   - Usa SIEMPRE "Enfriamiento de Gadget" (jamás "+1 Gadget").
   - REGLA DE BUFFIES OBLIGATORIA: si "hasBuffies": true, está PROHIBIDO incluir refuerzos épicos o míticos ("Velocidad de recarga", "Carga de Súper", "Fuerza de mascota", "Cabezón", "Háblale a la mano", "Supertorreta", "Tormenta extenuante", "Cuatrillizos"); usa solo los 6 superespeciales.
   - Tanto "build3v3" como "buildAlt" deben incluir SIEMPRE:
     * "gearsPrimary": array exacto de 2 refuerzos principales recomendados.
     * "gearsPrimaryReason": explicación breve y concreta en español de por qué esa pareja es la mejor.
     * "gearsSituational": array de 1 o 2 refuerzos alternativos.
     * "gearsSituationalReason": explicación exacta en español de cuándo cambiar un principal por el situacional.
8. "howToPlay" debe tener 3 o 4 consejos concretos y accionables en español claro (sin textos genéricos ni anglicismos).
9. "bestModes" debe usar únicamente nombres oficiales en inglés de esta lista (solo para la clave interna):
   ${JSON.stringify([...VALID_MODES])}
10. "bestMaps" (3-5 mapas) y "avoidMaps" (2-4 mapas) DEBEN usar exclusivamente los nombres exactos en inglés de estos mapas habilitados actuales en Brawlify API (solo para la clave interna):
   ${JSON.stringify(relevantMapsByMode)}
11. "strongAgainst" (3-5 brawlers) y "weakAgainst" (3-5 brawlers) DEBEN ser nombres oficiales EXACTOS de brawlers existentes en Brawlify (ej: ${JSON.stringify([...ctx.brawlerNames].slice(0, 15))}, ...).
12. "difficulty" debe ser entero entre 1 y 5.
13. ESPAÑOL DE ESPAÑA 100% EN PROSA (PROHIBIDOS LOS ANGLICISMOS): todos los campos de texto ("metaVerdict", "buffiesSummary", "hyperchargeTip", "build3v3.starPowerReason", "build3v3.gadgetReason", "build3v3.gearsPrimaryReason", "build3v3.gearsSituationalReason", "buildAlt.modeLabel", "buildAlt.reason", "buildAlt.gearsPrimaryReason", "buildAlt.gearsSituationalReason" y "howToPlay") deben redactarse en español de España natural y sin anglicismos ("snowball", "anti-aggro", "first pick", "last pick", "counter-pick", "matchup", "winrate", "burst", "poke", "cooldown", "kit", "dash", "rush", "push", "dive", "sniper", "stun", "CC", "DPS", "buff", "nerf", "rework", "draft", "pick").
14. Dentro de esos textos en español, menciona SIEMPRE los nombres oficiales en ESPAÑOL DE ESPAÑA de mapas, modos, Hipercargas, Habilidades Estelares y Gadgets (por ejemplo "Mina Rocosa" en lugar de "Hard Rock Mine", "Campos Furtivos" en lugar de "Sneaky Fields", etc.; si aparece un mapa nuevo que aún no esté en src/data/esTranslations.ts, tradúcelo al español oficial en la descripción).

${validationErrorsBySlug ? 'ATENCIÓN: Estás corrigiendo fichas que fallaron validación previa. Corrige todos los puntos listados en previousValidationErrors manteniendo el resto perfecto.' : ''}`;
}

function buildNextPatchHistory(currentPatchHistory, discovery, missingBrawlers, reworkedInApi, nextMeta, ctx, todayUtc) {
  const newChanges = [];
  const rawChanges = Array.isArray(discovery?.changes) ? discovery.changes : [];

  for (const item of rawChanges) {
    if (!item || typeof item !== 'object') continue;
    const rawBrawler = String(item.brawler ?? '').trim();
    const canonicalName = ctx.brawlerNameByNorm.get(normalizeKey(rawBrawler)) ?? rawBrawler;
    const type = VALID_PATCH_TYPES.has(item.type) ? item.type : 'rework';
    const tierChange = String(item.tierChange ?? '').trim() || 'Ajuste Meta';
    const impact = String(item.impact ?? '').trim();
    if (canonicalName && impact) {
      newChanges.push({ brawler: canonicalName, type, tierChange, impact });
    }
  }

  const coveredSlugs = new Set(newChanges.map((c) => slugifyBrawler(c.brawler)));

  for (const missing of missingBrawlers) {
    if (!coveredSlugs.has(missing.slug) && nextMeta[missing.slug]) {
      newChanges.unshift({
        brawler: missing.name,
        type: 'new',
        tierChange: `Nuevo → Tier ${nextMeta[missing.slug].tier3v3}`,
        impact: nextMeta[missing.slug].metaVerdict,
      });
      coveredSlugs.add(missing.slug);
    }
  }

  for (const reworked of reworkedInApi) {
    if (!coveredSlugs.has(reworked.slug) && nextMeta[reworked.slug]) {
      newChanges.push({
        brawler: reworked.name,
        type: 'rework',
        tierChange: `Meta → Tier ${nextMeta[reworked.slug].tier3v3}`,
        impact: nextMeta[reworked.slug].metaVerdict,
      });
      coveredSlugs.add(reworked.slug);
    }
  }

  const mergedChanges = [];
  const dedupeKeys = new Set();
  for (const ch of [...newChanges, ...(currentPatchHistory.changes ?? [])]) {
    const key = `${slugifyBrawler(ch.brawler)}::${ch.type}::${ch.tierChange}`;
    if (!dedupeKeys.has(key)) {
      dedupeKeys.add(key);
      mergedChanges.push(ch);
    }
    if (mergedChanges.length >= 35) break;
  }

  const useNewSeasonMeta = Boolean(discovery?.hasNewPatch);
  const candidateDate = isValidIsoDate(discovery?.patchDate) ? discovery.patchDate.trim() : todayUtc;
  const lastUpdated =
    candidateDate >= currentPatchHistory.lastUpdated && candidateDate <= todayUtc
      ? candidateDate
      : todayUtc;

  const seasonName =
    useNewSeasonMeta && typeof discovery?.seasonName === 'string' && discovery.seasonName.trim()
      ? discovery.seasonName.trim()
      : currentPatchHistory.seasonName;

  let summary = currentPatchHistory.summary;
  if (useNewSeasonMeta && typeof discovery?.summary === 'string' && discovery.summary.trim()) {
    summary = discovery.summary.trim();
  } else if (missingBrawlers.length > 0) {
    const names = missingBrawlers.map((m) => m.name).join(', ');
    if (!summary.includes(names)) {
      summary = `${summary} Sincronización automática: añadidos ${names} desde Brawlify API.`;
    }
  }

  return {
    lastUpdated,
    seasonName,
    summary,
    changes: mergedChanges,
  };
}

const TIER_RANK = { S: 6, A: 5, B: 4, C: 3, D: 2, F: 1 };
const SPANISH_MONTHS = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

export function formatSpanishDate(isoDate) {
  const match = String(isoDate ?? '').trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return String(isoDate || getTodayUtc());
  const year = Number(match[1]);
  const monthIdx = Number(match[2]) - 1;
  const day = Number(match[3]);
  const monthName = SPANISH_MONTHS[monthIdx];
  if (!monthName || day < 1 || day > 31) return String(isoDate);
  return `${day} de ${monthName} de ${year}`;
}

export function generateNextUpdateId(todayUtc, existingUpdates = []) {
  const escaped = todayUtc.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const pattern = new RegExp(`^${escaped}-v(\\d+)$`);
  let maxVersion = 0;
  for (const entry of existingUpdates) {
    if (typeof entry?.id !== 'string') continue;
    const m = entry.id.trim().match(pattern);
    if (m) {
      maxVersion = Math.max(maxVersion, Number(m[1]));
    }
  }
  return `${todayUtc}-v${maxVersion + 1}`;
}

export function formatAbilityDiffName(englishName, spanishName) {
  const en = String(englishName ?? '').trim();
  const es = String(spanishName ?? '').trim();
  if (es && normalizeKey(es) !== normalizeKey(en)) {
    return `${es} (${en})`;
  }
  return es || en;
}

export function buildMetaDiffChanges(currentMeta, nextMeta, discovery, ctx) {
  const discoveryBySlug = new Map();
  for (const ch of discovery?.changes ?? []) {
    if (ch?.brawler) {
      discoveryBySlug.set(slugifyBrawler(ch.brawler), ch);
    }
  }

  const diffChanges = [];

  for (const [slug, nextEntry] of Object.entries(nextMeta)) {
    const prevEntry = currentMeta[slug];
    const apiBrawler = ctx?.brawlerBySlug?.get(slug);
    const brawlerName = apiBrawler?.name ?? ctx?.brawlerNameByNorm?.get(normalizeKey(slug)) ?? slug;
    const patchInfo = discoveryBySlug.get(slug);

    if (!prevEntry) {
      const spLabel = formatAbilityDiffName(nextEntry.build3v3.starPower, nextEntry.build3v3.starPowerEs);
      const gdLabel = formatAbilityDiffName(nextEntry.build3v3.gadget, nextEntry.build3v3.gadgetEs);
      diffChanges.push({
        brawler: brawlerName,
        changeType: 'new_brawler',
        detail: `Nuevo en Tier ${nextEntry.tier3v3} (${spLabel} + ${gdLabel})`,
        reason: patchInfo?.impact?.trim() || nextEntry.metaVerdict,
      });
      continue;
    }

    if (JSON.stringify(prevEntry) === JSON.stringify(nextEntry)) {
      continue;
    }

    let emitted = false;

    if (nextEntry.tier3v3 !== prevEntry.tier3v3) {
      const diff = (TIER_RANK[nextEntry.tier3v3] ?? 0) - (TIER_RANK[prevEntry.tier3v3] ?? 0);
      diffChanges.push({
        brawler: brawlerName,
        changeType: diff > 0 ? 'tier_up' : 'tier_down',
        detail: `${diff > 0 ? 'Subió' : 'Bajó'} de Tier ${prevEntry.tier3v3} a Tier ${nextEntry.tier3v3} (3v3 Competitivo)`,
        reason: patchInfo?.impact?.trim() || nextEntry.metaVerdict,
      });
      emitted = true;
    } else if (nextEntry.tierSolo !== prevEntry.tierSolo) {
      const diff = (TIER_RANK[nextEntry.tierSolo] ?? 0) - (TIER_RANK[prevEntry.tierSolo] ?? 0);
      diffChanges.push({
        brawler: brawlerName,
        changeType: diff > 0 ? 'tier_up' : 'tier_down',
        detail: `${diff > 0 ? 'Subió' : 'Bajó'} de Tier ${prevEntry.tierSolo} a Tier ${nextEntry.tierSolo} (Supervivencia/Duelos)`,
        reason: patchInfo?.impact?.trim() || nextEntry.metaVerdict,
      });
      emitted = true;
    }

    const buildParts = [];
    if (prevEntry.build3v3?.starPower !== nextEntry.build3v3?.starPower) {
      const prevSp = formatAbilityDiffName(prevEntry.build3v3?.starPower, prevEntry.build3v3?.starPowerEs);
      const nextSp = formatAbilityDiffName(nextEntry.build3v3?.starPower, nextEntry.build3v3?.starPowerEs);
      buildParts.push(`Estelar: ${prevSp} → ${nextSp}`);
    }
    if (prevEntry.build3v3?.gadget !== nextEntry.build3v3?.gadget) {
      const prevGd = formatAbilityDiffName(prevEntry.build3v3?.gadget, prevEntry.build3v3?.gadgetEs);
      const nextGd = formatAbilityDiffName(nextEntry.build3v3?.gadget, nextEntry.build3v3?.gadgetEs);
      buildParts.push(`Gadget: ${prevGd} → ${nextGd}`);
    }
    if (
      JSON.stringify(prevEntry.build3v3?.gearsPrimary ?? []) !==
      JSON.stringify(nextEntry.build3v3?.gearsPrimary ?? [])
    ) {
      buildParts.push(`Refuerzos: ${nextEntry.build3v3.gearsPrimary.join(' + ')}`);
    }
    if (
      prevEntry.buildAlt?.starPower !== nextEntry.buildAlt?.starPower ||
      prevEntry.buildAlt?.gadget !== nextEntry.buildAlt?.gadget ||
      JSON.stringify(prevEntry.buildAlt?.gearsPrimary ?? []) !==
        JSON.stringify(nextEntry.buildAlt?.gearsPrimary ?? [])
    ) {
      const altSp = formatAbilityDiffName(nextEntry.buildAlt.starPower, nextEntry.buildAlt.starPowerEs);
      const altGd = formatAbilityDiffName(nextEntry.buildAlt.gadget, nextEntry.buildAlt.gadgetEs);
      const altGears = Array.isArray(nextEntry.buildAlt.gearsPrimary) && nextEntry.buildAlt.gearsPrimary.length > 0
        ? ` · Refuerzos: ${nextEntry.buildAlt.gearsPrimary.join(' + ')}`
        : '';
      buildParts.push(
        `Configuración alternativa (${nextEntry.buildAlt.modeLabel}): ${altSp} + ${altGd}${altGears}`
      );
    }
    if (!prevEntry.hasBuffies && nextEntry.hasBuffies) {
      buildParts.push('Estrena Buffies activos');
    }

    if (buildParts.length > 0) {
      diffChanges.push({
        brawler: brawlerName,
        changeType: 'build_change',
        detail: buildParts.join(' · '),
        reason:
          patchInfo?.impact?.trim() ||
          nextEntry.build3v3?.gadgetReason ||
          nextEntry.build3v3?.starPowerReason ||
          nextEntry.metaVerdict,
      });
      emitted = true;
    }

    if (!emitted) {
      const fallbackType =
        patchInfo?.type === 'buff' || patchInfo?.type === 'nerf' || patchInfo?.type === 'rework'
          ? patchInfo.type
          : 'rework';
      diffChanges.push({
        brawler: brawlerName,
        changeType: fallbackType,
        detail:
          patchInfo?.tierChange?.trim() && patchInfo.tierChange.trim() !== 'Ajuste Meta'
            ? `Ajuste de balance (${patchInfo.tierChange.trim()})`
            : `Actualización de análisis y consejos (Tier ${nextEntry.tier3v3})`,
        reason: patchInfo?.impact?.trim() || nextEntry.metaVerdict,
      });
    }
  }

  return diffChanges;
}

function buildFallbackTrendingFromSources(publicSources, currentLog, ctx) {
  const existingTrending = currentLog?.trending ?? { rising: [], falling: [] };
  const rising = [];
  const falling = [];
  const seenRising = new Set();
  const seenFalling = new Set();

  const pushUnique = (list, seen, rawItem) => {
    const rawName = String(rawItem?.brawler ?? '').trim();
    const canonical = ctx?.brawlerNameByNorm?.get(normalizeKey(rawName)) ?? rawName;
    if (!canonical || (ctx && !ctx.brawlerNames.has(canonical))) return;
    if (seen.has(canonical)) return;
    const reason = String(rawItem?.reason ?? '').trim();
    if (!reason) return;
    seen.add(canonical);
    list.push({
      brawler: canonical,
      ...(typeof rawItem?.metric === 'string' && rawItem.metric.trim()
        ? { metric: rawItem.metric.trim() }
        : {}),
      reason,
    });
  };

  const activeStats = publicSources?.effectiveStats ?? publicSources?.brawlifyStats;
  for (const r of activeStats?.diff?.risers ?? []) {
    if (rising.length >= 5) break;
    pushUnique(rising, seenRising, {
      brawler: r.name,
      metric: `${r.useRateDelta >= 0 ? '+' : ''}${r.useRateDelta}% Uso · ${r.winRateDelta >= 0 ? '+' : ''}${r.winRateDelta}% Victorias`,
      reason: `Subida estadística en directo (${r.useRate}% de uso / ${r.winRate}% de victorias).`,
    });
  }

  for (const m of publicSources?.youtubePro?.brawlerMentions ?? []) {
    if (rising.length >= 5) break;
    pushUnique(rising, seenRising, {
      brawler: m.brawler,
      metric: `${m.channelCount} canal(es) pro(s)`,
      reason: `Fuerte presencia en competitivo esta semana (${m.channels.slice(0, 3).join(', ')}).`,
    });
  }

  for (const f of activeStats?.diff?.fallers ?? []) {
    if (falling.length >= 3) break;
    pushUnique(falling, seenFalling, {
      brawler: f.name,
      metric: `${f.useRateDelta}% Uso · ${f.winRateDelta}% Victorias`,
      reason: `Descenso estadístico en directo (${f.useRate}% de uso / ${f.winRate}% de victorias).`,
    });
  }

  for (const item of existingTrending.rising ?? []) {
    if (rising.length >= 5) break;
    if (!seenFalling.has(item?.brawler)) {
      pushUnique(rising, seenRising, item);
    }
  }

  for (const item of existingTrending.falling ?? []) {
    if (falling.length >= 3) break;
    if (!seenRising.has(item?.brawler)) {
      pushUnique(falling, seenFalling, item);
    }
  }

  return {
    rising: rising.slice(0, 5),
    falling: falling.slice(0, 3),
  };
}

export function sanitizeTrendingBlock(rawTrending, ctx, fallbackTrending = { rising: [], falling: [] }) {
  const sanitizeSide = (rawList, fallbackList, maxItems, blockedSet = new Set()) => {
    const result = [];
    const seen = new Set();

    const addItem = (item) => {
      if (!item || typeof item !== 'object') return;
      const rawName = String(item.brawler ?? '').trim();
      const canonical = ctx?.brawlerNameByNorm?.get(normalizeKey(rawName)) ?? rawName;
      if (!canonical || (ctx && !ctx.brawlerNames.has(canonical))) return;
      if (seen.has(canonical) || blockedSet.has(canonical)) return;
      const reason = String(item.reason ?? '').trim();
      if (!reason) return;
      seen.add(canonical);
      result.push({
        brawler: canonical,
        ...(typeof item.metric === 'string' && item.metric.trim()
          ? { metric: item.metric.trim() }
          : {}),
        reason,
      });
    };

    if (Array.isArray(rawList)) {
      for (const item of rawList) {
        if (result.length >= maxItems) break;
        addItem(item);
      }
    }
    if (Array.isArray(fallbackList)) {
      for (const item of fallbackList) {
        if (result.length >= maxItems) break;
        addItem(item);
      }
    }

    return result.slice(0, maxItems);
  };

  const rising = sanitizeSide(rawTrending?.rising, fallbackTrending?.rising, 5);
  const risingNames = new Set(rising.map((r) => r.brawler));
  const falling = sanitizeSide(rawTrending?.falling, fallbackTrending?.falling, 3, risingNames);

  return { rising, falling };
}

function buildDefaultCheckStatus(discovery, publicSources, diffChangesLength) {
  if (typeof discovery?.checkSummary === 'string' && discovery.checkSummary.trim()) {
    return discovery.checkSummary.trim();
  }
  const yt = publicSources?.youtubePro;
  const bs = publicSources?.effectiveStats ?? publicSources?.brawlifyStats;
  const ytText = yt?.ok ? `${yt.channelsOk} canales pro de YouTube (${yt.recentVideos.length} vídeos)` : 'YouTube';
  const bsText = bs?.hasLiveStats
    ? bs.brawlerCount > 0
      ? `${bs.brawlerCount} brawlers con métricas en vivo (BrawlPlanet)`
      : `${bs.mapsWithStats} mapas 3v3 de Brawlify`
    : `${bs?.fetchedCount ?? 0} mapas de Brawlify`;
  const verdict =
    diffChangesLength > 0
      ? `detectadas ${diffChangesLength} actualización(es) competitiva(s)`
      : 'meta competitivo estable sin cambios necesarios';
  return `Revisados ${bsText}, ${ytText}, Blog oficial de Supercell y Wiki: ${verdict}.`;
}

export function buildNextAutoUpdateLog(
  currentLog,
  currentMeta,
  nextMeta,
  discovery,
  ctx,
  todayUtc,
  options = {}
) {
  const { todayIso = getTodayIso(), publicSources = null } = options;
  const existingUpdates = Array.isArray(currentLog?.updates) ? currentLog.updates : [];
  const diffChanges = buildMetaDiffChanges(currentMeta, nextMeta, discovery, ctx);
  const fallbackTrending = buildFallbackTrendingFromSources(publicSources, currentLog, ctx);
  const trending = sanitizeTrendingBlock(discovery?.trending, ctx, fallbackTrending);
  const lastCheckStatus = buildDefaultCheckStatus(discovery, publicSources, diffChanges.length);

  if (diffChanges.length === 0) {
    return {
      lastCheckedAt: todayIso,
      lastCheckStatus,
      trending,
      updates: existingUpdates,
    };
  }

  const newBrawlersCount = diffChanges.filter((c) => c.changeType === 'new_brawler').length;
  const tierChangesCount = diffChanges.filter(
    (c) => c.changeType === 'tier_up' || c.changeType === 'tier_down'
  ).length;
  const buildChangesCount = diffChanges.filter((c) => c.changeType === 'build_change').length;

  let category = 'meta_shift';
  if (discovery?.hasNewPatch || discovery?.updateCategory === 'patch') {
    category = 'patch';
  } else if (
    discovery?.updateCategory === 'new_brawler' ||
    (newBrawlersCount > 0 && newBrawlersCount === diffChanges.length)
  ) {
    category = 'new_brawler';
  } else if (VALID_AUTO_UPDATE_CATEGORIES.has(discovery?.updateCategory)) {
    category = discovery.updateCategory;
  }

  const id = generateNextUpdateId(todayUtc, existingUpdates);
  const date = formatSpanishDate(todayUtc);

  const title =
    category === 'patch' && typeof discovery?.seasonName === 'string' && discovery.seasonName.trim()
      ? discovery.seasonName.trim()
      : newBrawlersCount > 0
        ? `Nuevo brawler + revisión del radar (${date})`
        : category === 'meta_shift'
          ? `Tendencia competitiva detectada (${date})`
          : `Revisión automática del meta (${date})`;

  const statsSummary = [
    newBrawlersCount > 0 ? `${newBrawlersCount} brawler(s) nuevo(s)` : '',
    tierChangesCount > 0 ? `${tierChangesCount} cambio(s) de Tier` : '',
    buildChangesCount > 0 ? `${buildChangesCount} ajuste(s) de configuración` : '',
  ]
    .filter(Boolean)
    .join(', ');

  const summary =
    typeof discovery?.summary === 'string' &&
    discovery.summary.trim() &&
    (discovery?.hasNewPatch || discovery?.hasMetaShift)
      ? discovery.summary.trim()
      : `El radar detectó ${diffChanges.length} actualización(es) competitiva(s)${
          statsSummary ? ` (${statsSummary})` : ''
        } tras analizar estadísticas de Brawlify, jugadores pro en YouTube y notas oficiales.`;

  const newEntry = {
    id,
    category,
    date,
    title,
    summary,
    changes: diffChanges,
  };

  return {
    lastCheckedAt: todayIso,
    lastCheckStatus,
    trending,
    updates: [newEntry, ...existingUpdates].slice(0, 50),
  };
}

function writeAtomicJson(targetPath, serializedContent) {
  JSON.parse(serializedContent);
  const tmpPath = `${targetPath}.tmp`;
  fs.writeFileSync(tmpPath, serializedContent, 'utf8');
  JSON.parse(fs.readFileSync(tmpPath, 'utf8'));
  fs.renameSync(tmpPath, targetPath);
}

async function runFetchSourcesOnly() {
  const todayUtc = getTodayUtc();
  const todayIso = getTodayIso();
  console.log(`=== Radar Diario del Meta: Prueba de Fuentes Públicas Gratuitas (${todayUtc}) ===`);
  const currentMeta = JSON.parse(fs.readFileSync(META_PATH, 'utf8'));
  const previousSnapshot = readJsonIfExists(STATS_SNAPSHOT_PATH, null);
  const matchSource = fs.readFileSync(MATCH_PATH, 'utf8');
  const validGears = extractValidGears(matchSource);

  const ctx = await fetchBrawlifyContext('BrawlMetaPro-SourcesTest/1.0');
  if (process.env.BRAWL_STARS_API_TOKEN?.trim()) {
    const scRes = await fetchSupercellOfficialBrawlers({
      token: process.env.BRAWL_STARS_API_TOKEN,
      baseUrl: process.env.BRAWL_STARS_API_URL,
      userAgent: 'BrawlMetaPro-SourcesTest/1.0',
    });
    if (scRes.ok) {
      const mergedSc = mergeSupercellBrawlersIntoContext(ctx, scRes.brawlers, currentMeta);
      console.log(
        `[OK] Supercell /brawlers: ${scRes.brawlers.length} oficiales (+${mergedSc.addedFromSupercell.length} nuevos)`
      );
    } else {
      console.log(`[OPT] Supercell /brawlers: ${scRes.error}`);
    }
  }

  enrichContextWithMetaBrawlers(ctx, currentMeta);
  const preCheck = validateMetaDataset(currentMeta, ctx, validGears);
  const missingBrawlers = preCheck.missingFromMeta;
  const reworkedInApi = preCheck.reworkedInApi;

  console.log(
    `[OK] Brawlify + Meta: ${ctx.brawlers.length} API | ${Object.keys(currentMeta).length} fichas (${preCheck.aheadOfApi.length} adelantadas a Brawlify) | ${ctx.maps.length} mapas | Faltantes: ${missingBrawlers.length} | Reworks SP/Gadget: ${reworkedInApi.length}`
  );

  const sources = await collectPublicMetaSources({
    ctx,
    currentMeta,
    previousSnapshot,
    todayUtc,
    todayIso,
    missingBrawlers,
    reworkedInApi,
    userAgent: 'BrawlMetaPro-SourcesTest/1.0',
  });

  for (const st of sources.statuses) {
    const tag = st.ok ? 'OK' : st.optional ? 'OPCIONAL-BLOCK' : 'FAIL';
    console.log(`[${tag}] ${st.name}: ${st.detail}`);
  }
  console.log(
    `Resumen fuentes clave: ${sources.okCount}/${sources.totalCount} operativas | Buffies Wiki: ${sources.buffiesRoster.length} | Nuevos Buffies detectados: ${sources.newlyBuffiedInWiki.map((b) => b.name).join(', ') || 'Ninguno'}`
  );

  if (sources.youtubePro?.brawlerMentions?.length > 0) {
    console.log(
      'Top menciones pros YouTube (10 días):',
      sources.youtubePro.brawlerMentions
        .slice(0, 8)
        .map((m) => `${m.brawler} (${m.channelCount}ch/${m.videoCount}v)`)
        .join(', ')
    );
  }

  const preview = formatDiscoverySourcesContext(sources, 3200);
  console.log('\n--- Vista previa del paquete del Radar Diario (máx 3200 chars) ---');
  console.log(preview);
  console.log('--- Fin vista previa ---');

  if (sources.okCount === 0) {
    throw new Error('Ninguna fuente pública respondió correctamente.');
  }
}

async function runSelfTest() {
  console.log('=== Auto-Update Meta + Radar Diario: Self-Test (sin API key ni escritura en disco) ===');
  const currentMeta = JSON.parse(fs.readFileSync(META_PATH, 'utf8'));
  const currentPatch = JSON.parse(fs.readFileSync(PATCH_PATH, 'utf8'));
  const currentLog = JSON.parse(fs.readFileSync(AUTO_UPDATE_LOG_PATH, 'utf8'));
  const currentSnapshot = readJsonIfExists(STATS_SNAPSHOT_PATH, null);
  const matchSource = fs.readFileSync(MATCH_PATH, 'utf8');

  const validGears = extractValidGears(matchSource);
  console.log(`Gears extraídos de GEAR_STYLES (${validGears.size}):`, [...validGears].join(', '));

  const ctx = await fetchBrawlifyContext('BrawlMetaPro-SelfTest/1.0');
  enrichContextWithMetaBrawlers(ctx, currentMeta);
  const datasetCheck = validateMetaDataset(currentMeta, ctx, validGears);
  const patchCheck = validatePatchHistory(currentPatch);
  const logCheck = validateAutoUpdateLog(currentLog, ctx);
  const snapshotCheck = currentSnapshot ? validateMetaStatsSnapshot(currentSnapshot) : [];

  if (
    datasetCheck.missingFromMeta.length > 0 ||
    datasetCheck.errors.length > 0 ||
    patchCheck.length > 0 ||
    logCheck.length > 0 ||
    snapshotCheck.length > 0
  ) {
    throw new Error(
      `El dataset actual tiene errores: missing=${datasetCheck.missingFromMeta.length}, metaErrors=${datasetCheck.errors.length}, patchErrors=${patchCheck.length}, logErrors=${logCheck.length}, snapshotErrors=${snapshotCheck.length}`
    );
  }
  console.log(
    `Brawlify conectado OK (${ctx.brawlers.length} en API, ${Object.keys(currentMeta).length} fichas totales, ${datasetCheck.aheadOfApi.length} adelantadas a Brawlify, 0 errores).`
  );

  // Test parser de BrawlPlanet RSC payload
  const sampleBpPayload = JSON.stringify({
    tiers: [
      {
        tier: 'S',
        brawlers: [
          { name: 'RUBY', displayName: 'Ruby', slug: 'ruby', className: 'Damage Dealer' },
          { name: 'REY', displayName: 'Rey', slug: 'rey', className: 'Marksman' },
        ],
        values: { RUBY: 69.2, REY: 68.0 },
      },
    ],
  });
  const encodedChunk = JSON.stringify(sampleBpPayload).slice(1, -1);
  const sampleHtml = `<script>self.__next_f.push([1,"4:${encodedChunk}"])</script>`;
  const bpParsed = parseBrawlPlanetTierPayload(sampleHtml);
  if (
    bpParsed.length !== 2 ||
    bpParsed[0]?.displayName !== 'Ruby' ||
    bpParsed[0]?.value !== 69.2 ||
    bpParsed[1]?.displayName !== 'Rey' ||
    bpParsed[1]?.value !== 68
  ) {
    throw new Error(`parseBrawlPlanetTierPayload falló en prueba unitaria: ${JSON.stringify(bpParsed)}`);
  }
  console.log('Parser de BrawlPlanet RSC (% victorias / % uso) OK.');

  // Test grounding desactivado por defecto y cadena de modelos
  if (
    isSearchGroundingEnabled({}) !== false ||
    isSearchGroundingEnabled({ ENABLE_SEARCH_GROUNDING: 'false' }) !== false ||
    isSearchGroundingEnabled({ ENABLE_SEARCH_GROUNDING: 'true' }) !== true
  ) {
    throw new Error('isSearchGroundingEnabled no respetó ENABLE_SEARCH_GROUNDING === "true".');
  }
  const defaultChain = buildModelChain('');
  const midChain = buildModelChain('gemini-3.5-flash-lite');
  const customChain = buildModelChain('gemini-custom-test');
  if (
    JSON.stringify(defaultChain) !== JSON.stringify(FALLBACK_MODELS) ||
    defaultChain.includes('gemini-2.5-flash-lite') ||
    JSON.stringify(midChain) !==
      JSON.stringify([
        'gemini-3.5-flash-lite',
        'gemini-3.6-flash',
        'gemini-3.1-flash-lite',
        'gemini-4-hydrogen',
      ]) ||
    JSON.stringify(customChain) !== JSON.stringify(['gemini-custom-test', ...FALLBACK_MODELS])
  ) {
    throw new Error('buildModelChain no construyó el orden esperado de fallback.');
  }
  console.log(`Grounding off por defecto y cadena activa (${defaultChain.join(' → ')}) OK.`);

  // Test motor matemático de estadísticas Brawlify (winRate / useRate / deltas)
  const shellyApi = ctx.brawlerBySlug.get('shelly');
  const coltApi = ctx.brawlerBySlug.get('colt');
  const simPrevAgg = aggregateBrawlifyMapStats(
    [
      { gameMode: { name: 'Gem Grab' }, stats: [{ brawler: shellyApi.id, winRate: 50, useRate: 2.0 }, { brawler: coltApi.id, winRate: 53, useRate: 4.0 }] },
      { gameMode: { name: 'Brawl Ball' }, stats: [{ brawler: shellyApi.id, winRate: 52, useRate: 3.0 }, { brawler: coltApi.id, winRate: 51, useRate: 3.0 }] },
    ],
    ctx
  );
  const simCurrAgg = aggregateBrawlifyMapStats(
    [
      { gameMode: { name: 'Gem Grab' }, stats: [{ brawler: shellyApi.id, winRate: 56, useRate: 4.2 }, { brawler: coltApi.id, winRate: 48, useRate: 2.1 }] },
      { gameMode: { name: 'Brawl Ball' }, stats: [{ brawler: shellyApi.id, winRate: 54, useRate: 4.8 }, { brawler: coltApi.id, winRate: 50, useRate: 1.9 }] },
    ],
    ctx
  );
  const simDiff = computeMetaStatsDiff(
    { brawlers: simPrevAgg.brawlers },
    { brawlers: simCurrAgg.brawlers }
  );
  if (
    simCurrAgg.mapsWithStats !== 2 ||
    simCurrAgg.brawlers.shelly.winRate !== 55 ||
    simCurrAgg.brawlers.shelly.useRate !== 4.5 ||
    !simDiff.hasBaseline ||
    simDiff.risers[0]?.slug !== 'shelly' ||
    simDiff.risers[0]?.useRateDelta !== 2 ||
    simDiff.fallers[0]?.slug !== 'colt' ||
    simDiff.fallers[0]?.useRateDelta !== -1.5
  ) {
    throw new Error('aggregateBrawlifyMapStats o computeMetaStatsDiff devolvieron métricas inesperadas.');
  }
  console.log('Motor matemático de Win Rate / Use Rate y deltas OK.');

  // Test recolección en vivo de fuentes públicas (incluyendo Radar YouTube RSS) y compactación de prompts
  const todayUtc = getTodayUtc();
  const todayIso = getTodayIso();
  const sources = await collectPublicMetaSources({
    ctx,
    currentMeta,
    previousSnapshot: currentSnapshot,
    todayUtc,
    todayIso,
    userAgent: 'BrawlMetaPro-SelfTest/1.0',
  });
  const formattedSources = formatDiscoverySourcesContext(sources, 10000);
  if (
    sources.okCount < 4 ||
    !sources.youtubePro?.ok ||
    sources.youtubePro.channelsOk < 6 ||
    sources.youtubePro.recentVideos.length < 3 ||
    sources.buffiesRoster.length < 20 ||
    formattedSources.length < 500
  ) {
    throw new Error(
      `collectPublicMetaSources insuficiente: ok=${sources.okCount}/${sources.totalCount}, yt=${sources.youtubePro?.channelsOk}/${sources.youtubePro?.channelsTotal} (${sources.youtubePro?.recentVideos?.length}v), buffies=${sources.buffiesRoster.length}`
    );
  }

  const discoveryP0 = buildDiscoveryPrompt({
    todayUtc,
    currentPatchHistory: currentPatch,
    missingBrawlers: [],
    reworkedInApi: [],
    publicSources: sources,
    useSearch: false,
    compactLevel: 0,
  });
  const discoveryP1 = buildDiscoveryPrompt({
    todayUtc,
    currentPatchHistory: currentPatch,
    missingBrawlers: [],
    reworkedInApi: [],
    publicSources: sources,
    useSearch: false,
    compactLevel: 1,
  });
  const discoveryP2 = buildDiscoveryPrompt({
    todayUtc,
    currentPatchHistory: currentPatch,
    missingBrawlers: [],
    reworkedInApi: [],
    publicSources: sources,
    useSearch: false,
    compactLevel: 2,
  });
  if (!(discoveryP0.length > discoveryP1.length && discoveryP1.length > discoveryP2.length)) {
    throw new Error(
      `Compactación de discoveryPrompt inesperada (${discoveryP0.length}, ${discoveryP1.length}, ${discoveryP2.length}).`
    );
  }
  if (!discoveryP0.includes('IDIOMA 100% ESPAÑOL DE ESPAÑA') || !discoveryP0.includes('PROHIBIDO usar anglicismos')) {
    throw new Error('discoveryPrompt no contiene las instrucciones anti-anglicismos en español de España.');
  }
  console.log(
    `Radar en vivo OK (${sources.okCount}/${sources.totalCount} fuentes clave, YT=${sources.youtubePro.channelsOk}/${sources.youtubePro.channelsTotal} canales / ${sources.youtubePro.recentVideos.length} vídeos, ${sources.buffiesRoster.length} Buffies, discovery=${discoveryP0.length}/${discoveryP1.length}/${discoveryP2.length} chars).`
  );

  // Test simulado de callGeminiWithFallback:
  // 1) reintentos progresivos ante 503/429 + salto inmediato en 404 + segunda vuelta tras saturación + auth fast-fail
  const fallbackCalls = [];
  let flash31Attempts = 0;
  const mockFallbackAi = {
    models: {
      generateContent: async (req) => {
        fallbackCalls.push({
          model: req.model,
          hasTools: Boolean(req.config?.tools?.length),
          promptLen: String(req.contents ?? '').length,
        });
        if (req.model === 'gemini-3.8-flash') {
          throw new Error('503 UNAVAILABLE: model overloaded');
        }
        if (req.model === 'gemini-3.5-flash-lite') {
          throw new Error('404 NOT_FOUND: model retired or not found');
        }
        if (req.model === 'gemini-3.6-flash') {
          throw new Error('429 RESOURCE_EXHAUSTED: rate limit');
        }
        if (req.model === 'gemini-3.1-flash-lite') {
          flash31Attempts += 1;
          if (flash31Attempts < 2) {
            throw new Error('503 UNAVAILABLE: spike');
          }
          return { text: '{"hasNewPatch": false, "hasMetaShift": false}' };
        }
        return { text: '{"hasNewPatch": false, "hasMetaShift": false}' };
      },
    },
  };

  const fallbackRes = await callGeminiWithFallback(
    mockFallbackAi,
    buildModelChain(),
    ({ compactLevel }) =>
      buildDiscoveryPrompt({
        todayUtc,
        currentPatchHistory: currentPatch,
        missingBrawlers: [],
        reworkedInApi: [],
        publicSources: sources,
        useSearch: false,
        compactLevel,
      }),
    'SelfTest-Fallback',
    {
      useSearch: false,
      retryDelaysMs: [5, 5, 5],
      secondRoundDelayMs: 5,
      maxAttemptsPerModel: 3,
    }
  );

  const recordedModels = fallbackCalls.map((c) => c.model);
  const expectedSequence = [
    'gemini-3.8-flash',
    'gemini-3.8-flash',
    'gemini-3.8-flash',
    'gemini-3.5-flash-lite',
    'gemini-3.6-flash',
    'gemini-3.6-flash',
    'gemini-3.6-flash',
    'gemini-3.1-flash-lite',
    'gemini-3.1-flash-lite',
  ];
  if (
    fallbackRes.modelUsed !== 'gemini-3.1-flash-lite' ||
    fallbackRes.compactLevel !== 2 ||
    fallbackCalls.some((c) => c.hasTools) ||
    JSON.stringify(recordedModels) !== JSON.stringify(expectedSequence) ||
    !(fallbackCalls[0].promptLen > fallbackCalls[3].promptLen && fallbackCalls[3].promptLen > fallbackCalls[4].promptLen)
  ) {
    throw new Error(
      `callGeminiWithFallback simulado no se comportó según lo esperado: models=${recordedModels.join(',')}`
    );
  }

  // Test segunda vuelta ante saturación 503 total + error GEMINI_SATURATED
  const round2Calls = [];
  const mockSaturatedAi = {
    models: {
      generateContent: async (req) => {
        round2Calls.push(req.model);
        if (req.model === 'gemini-3.5-flash-lite') {
          throw new Error('404 NOT_FOUND');
        }
        throw new Error('503 UNAVAILABLE');
      },
    },
  };
  let caughtSaturated = false;
  try {
    await callGeminiWithFallback(mockSaturatedAi, buildModelChain(), 'hola', 'SelfTest-Sat', {
      useSearch: false,
      retryDelaysMs: [2, 2, 2],
      secondRoundDelayMs: 5,
      maxAttemptsPerModel: 2,
    });
  } catch (satErr) {
    caughtSaturated =
      isGeminiSaturationError(satErr) &&
      round2Calls.filter((m) => m === 'gemini-3.5-flash-lite').length === 1 &&
      round2Calls.filter((m) => m === 'gemini-4-hydrogen').length === 4;
  }
  if (!caughtSaturated) {
    throw new Error(
      `callGeminiWithFallback no ejecutó segunda vuelta ni marcó GEMINI_SATURATED: calls=${round2Calls.join(',')}`
    );
  }

  let authCalls = 0;
  let authFailedFast = false;
  const mockAuthAi = {
    models: {
      generateContent: async () => {
        authCalls += 1;
        throw new Error('401 API_KEY_INVALID');
      },
    },
  };
  try {
    await callGeminiWithFallback(mockAuthAi, buildModelChain(), 'hola', 'SelfTest-Auth', {
      useSearch: false,
      retryDelaysMs: [5, 5, 5],
      secondRoundDelayMs: 5,
    });
  } catch (authErr) {
    authFailedFast = authCalls === 1 && /autenticación/i.test(authErr.message);
  }
  if (!authFailedFast) {
    throw new Error(`callGeminiWithFallback no detuvo rápido un error 401 (authCalls=${authCalls}).`);
  }
  console.log('Simulación callGeminiWithFallback (reintentos 503/429, salto 404, 2ª vuelta y auth fast-fail) OK.');

  // Test extractJsonFromResponse con ruido markdown
  const parsedSample = extractJsonFromResponse(
    'Aquí tienes los datos actualizados:\n```json\n{"hasNewPatch": false, "nested": {"ok": true, "text": "llave } dentro"}}\n```\nFin.'
  );
  if (parsedSample.hasNewPatch !== false || parsedSample.nested?.ok !== true) {
    throw new Error('extractJsonFromResponse falló al extraer JSON embebido.');
  }
  console.log('extractJsonFromResponse OK.');

  // Test sanitizeMetaEntry + validateMetaEntry con caso válido (aliases en inglés + nombres ES + gears detallados)
  const testSlug = currentMeta.surge ? 'surge' : Object.keys(currentMeta)[0];
  const sampleApi = ctx.brawlerBySlug.get(testSlug);
  const sampleBase = structuredClone(currentMeta[testSlug]);
  sampleBase.build3v3.gearsPrimary = ['Damage', 'Gadget Cooldown'];
  sampleBase.buildAlt.gearsPrimary = ['Shield', 'Damage'];
  sampleBase.bestModes = ['Balón Brawl', 'Atrapagemas'];
  sampleBase.difficulty = '4';

  const sanitized = sanitizeMetaEntry(sampleBase, sampleApi, ctx, validGears, currentMeta[testSlug]);
  const validErrors = validateMetaEntry(testSlug, sanitized, sampleApi, ctx, validGears, {
    requireSpanishNames: true,
    requireDetailedGears: true,
  });
  if (validErrors.length > 0) {
    throw new Error(`validateMetaEntry rechazó un caso válido: ${validErrors.join('; ')}`);
  }
  if (
    !sanitized.build3v3?.starPowerEs ||
    !sanitized.build3v3?.gadgetEs ||
    !sanitized.hyperchargeNameEs ||
    sanitized.build3v3?.gearsPrimary?.[1] !== 'Enfriamiento de Gadget' ||
    !sanitized.build3v3?.gearsPrimaryReason ||
    !sanitized.buildAlt?.gearsSituationalReason
  ) {
    throw new Error('sanitizeMetaEntry no conservó nombres ES o gears detallados.');
  }
  console.log('sanitizeMetaEntry + validateMetaEntry (caso válido con nombres ES y gears detallados) OK.');

  // Test validateMetaEntry con caso inválido (incluyendo Buffie con refuerzo épico y falta de gears detallados)
  const invalidEntry = structuredClone(sanitized);
  invalidEntry.tier3v3 = 'Z';
  invalidEntry.build3v3.starPower = 'NonExistent Star Power';
  invalidEntry.hasBuffies = true;
  invalidEntry.build3v3.gearsPrimary = ['Velocidad de recarga', 'Daño'];
  delete invalidEntry.build3v3.starPowerEs;
  delete invalidEntry.build3v3.gearsPrimaryReason;
  delete invalidEntry.buildAlt.gearsPrimary;
  invalidEntry.bestMaps = ['Mapa Inventado 999'];
  invalidEntry.howToPlay = ['Solo un truco'];
  const rejectedErrors = validateMetaEntry(testSlug, invalidEntry, sampleApi, ctx, validGears, {
    requireSpanishNames: true,
    requireDetailedGears: true,
  });
  if (rejectedErrors.length < 8) {
    throw new Error(`validateMetaEntry no detectó los errores esperados en el caso inválido (${rejectedErrors.length}).`);
  }
  console.log(`validateMetaEntry (caso inválido rechazado con ${rejectedErrors.length} errores) OK.`);

  // Test validatePatchHistory con caso inválido
  const badPatchErrors = validatePatchHistory({
    lastUpdated: '12-12-2026',
    seasonName: '',
    summary: 'test',
    changes: [{ brawler: 'Shelly', type: 'invalid', tierChange: '', impact: '' }],
  });
  if (badPatchErrors.length < 4) {
    throw new Error('validatePatchHistory no rechazó correctamente el caso inválido.');
  }
  console.log(`validatePatchHistory (caso inválido rechazado con ${badPatchErrors.length} errores) OK.`);

  // Test autoUpdateLog helpers (con cambios meta_shift, día estable y modo degradado 503) + validator
  if (formatSpanishDate('2026-12-12') !== '12 de diciembre de 2026') {
    throw new Error('formatSpanishDate devolvió un formato inesperado.');
  }
  if (generateNextUpdateId('2026-12-12', currentLog.updates) !== '2026-12-12-v2') {
    throw new Error('generateNextUpdateId no incrementó versión correctamente.');
  }
  const simPrev = { shelly: currentMeta.shelly };
  const simNext = {
    shelly: {
      ...currentMeta.shelly,
      tier3v3: 'B',
      build3v3: { ...currentMeta.shelly.build3v3, gadget: 'Fast Forward' },
    },
    surge: currentMeta.surge,
  };
  const simLog = buildNextAutoUpdateLog(
    currentLog,
    simPrev,
    simNext,
    {
      hasNewPatch: false,
      hasMetaShift: true,
      updateCategory: 'meta_shift',
      seasonName: 'Tendencia Test',
      summary: 'Resumen meta shift test',
      checkSummary: 'Radar test OK.',
      changes: [],
      trending: {
        rising: [{ brawler: 'Shelly', metric: '+2.0% Uso', reason: 'Subida test' }],
        falling: [{ brawler: 'Colt', metric: '-1.5% Uso', reason: 'Bajada test' }],
      },
    },
    ctx,
    '2026-12-12',
    { todayIso, publicSources: sources }
  );
  const simLogTypes = simLog.updates[0].changes.map((c) => c.changeType);
  if (
    simLog.updates[0].id !== '2026-12-12-v2' ||
    simLog.updates[0].category !== 'meta_shift' ||
    !simLogTypes.includes('new_brawler') ||
    !simLogTypes.includes('build_change') ||
    simLog.lastCheckedAt !== todayIso
  ) {
    throw new Error(`buildNextAutoUpdateLog no generó la estructura meta_shift esperada: ${simLogTypes.join(',')}`);
  }
  if (validateAutoUpdateLog(simLog, ctx).length > 0) {
    throw new Error('validateAutoUpdateLog rechazó un log simulado válido.');
  }

  // Verificar regla anti-spam del modal: si no hay cambios, updates[0].id NO cambia
  const stableLog = buildNextAutoUpdateLog(
    currentLog,
    currentMeta,
    currentMeta,
    {
      hasNewPatch: false,
      hasMetaShift: false,
      checkSummary: 'Día estable test.',
      trending: { rising: [{ brawler: 'Shelly', reason: 'Estable arriba' }], falling: [] },
    },
    ctx,
    todayUtc,
    { todayIso, publicSources: sources }
  );
  if (
    stableLog.updates.length !== currentLog.updates.length ||
    stableLog.updates[0]?.id !== currentLog.updates[0]?.id ||
    stableLog.lastCheckStatus !== 'Día estable test.'
  ) {
    throw new Error('buildNextAutoUpdateLog alteró updates[] en un día sin cambios.');
  }

  // Verificar modo degradado ante saturación 503
  const degradedLog = buildDegradedRadarLog(currentLog, currentMeta, ctx, sources, todayUtc, todayIso);
  if (
    degradedLog.updates.length !== currentLog.updates.length ||
    degradedLog.updates[0]?.id !== currentLog.updates[0]?.id ||
    degradedLog.lastCheckedAt !== todayIso ||
    !/saturad|503/i.test(degradedLog.lastCheckStatus) ||
    validateAutoUpdateLog(degradedLog, ctx).length > 0
  ) {
    throw new Error('buildDegradedRadarLog no conservó updates[] o generó un log inválido.');
  }

  const badLogErrors = validateAutoUpdateLog(
    {
      lastCheckedAt: 'fecha-mala',
      trending: { rising: [{ brawler: 'FakeBrawler', reason: '' }], falling: 'bad' },
      updates: [
        {
          id: '',
          category: 'bad_cat',
          date: '',
          title: '',
          summary: '',
          changes: [{ brawler: 'FakeBrawler', changeType: 'bad', detail: '', reason: '' }],
        },
      ],
    },
    ctx
  );
  if (badLogErrors.length < 10) {
    throw new Error(`validateAutoUpdateLog no rechazó todos los errores inválidos (${badLogErrors.length}).`);
  }
  console.log(`autoUpdateLog helpers + modo degradado + validador (${badLogErrors.length} errores detectados) OK.`);
  console.log('SELF-TEST COMPLETADO CON ÉXITO: Radar diario, cadena activa, reintentos y validadores verificados.');
}

export function buildDegradedRadarLog(
  currentLog,
  currentMeta,
  ctx,
  publicSources,
  todayUtc,
  todayIso
) {
  const statusText = `Radar revisado (${todayUtc}): ${publicSources?.okCount ?? 0}/${
    publicSources?.totalCount ?? 0
  } fuentes recopiladas OK, pero Gemini estuvo saturado temporalmente (503/429). Fichas conservadas sin cambios para reintentar mañana.`;

  return buildNextAutoUpdateLog(
    currentLog,
    currentMeta,
    currentMeta,
    {
      hasNewPatch: false,
      hasMetaShift: false,
      checkSummary: statusText,
    },
    ctx,
    todayUtc,
    { todayIso, publicSources }
  );
}

function handleSafeDegradedExit({
  currentAutoUpdateLog,
  currentMeta,
  ctx,
  publicSources,
  nextStatsSnapshot,
  rawCurrentAutoLogText,
  rawCurrentSnapshotText,
  todayUtc,
  todayIso,
  err,
}) {
  console.warn(
    `[MODO DEGRADADO SEGURO] Gemini saturado tras todos los reintentos (${err?.message || err}). Se conservan metaBuilds.json y patchHistory.json intactos.`
  );
  const degradedLog = buildDegradedRadarLog(
    currentAutoUpdateLog,
    currentMeta,
    ctx,
    publicSources,
    todayUtc,
    todayIso
  );
  const logErrors = validateAutoUpdateLog(degradedLog, ctx);
  const snapshotErrors = validateMetaStatsSnapshot(nextStatsSnapshot);
  if (logErrors.length > 0 || snapshotErrors.length > 0) {
    throw new Error(
      `Validación fallida en modo degradado:\n * ${[...logErrors, ...snapshotErrors].join('\n * ')}`
    );
  }

  const nextAutoLogText = `${JSON.stringify(degradedLog, null, 2)}\n`;
  const nextSnapshotText = `${JSON.stringify(nextStatsSnapshot, null, 2)}\n`;
  const autoLogChanged = nextAutoLogText !== rawCurrentAutoLogText;
  const snapshotChanged = nextSnapshotText !== rawCurrentSnapshotText;

  if (DRY_RUN) {
    console.log(
      `[DRY-RUN / MODO DEGRADADO] Validación superada sin romper JSON. Cambios -> autoUpdateLog.json: ${autoLogChanged}, metaStatsSnapshot.json: ${snapshotChanged}.`
    );
    return;
  }

  if (autoLogChanged) writeAtomicJson(AUTO_UPDATE_LOG_PATH, nextAutoLogText);
  if (snapshotChanged) writeAtomicJson(STATS_SNAPSHOT_PATH, nextSnapshotText);

  console.log(
    `OK (modo degradado): actualizado lastCheckedAt/lastCheckStatus en autoUpdateLog.json (${autoLogChanged}) y snapshot (${snapshotChanged}); sin modificar fichas.`
  );
}

async function main() {
  if (FETCH_SOURCES_ONLY) {
    await runFetchSourcesOnly();
    return;
  }
  if (SELF_TEST) {
    await runSelfTest();
    return;
  }

  const todayUtc = getTodayUtc();
  const todayIso = getTodayIso();
  const rawCurrentMetaText = fs.readFileSync(META_PATH, 'utf8');
  const rawCurrentPatchText = fs.readFileSync(PATCH_PATH, 'utf8');
  const rawCurrentAutoLogText = fs.readFileSync(AUTO_UPDATE_LOG_PATH, 'utf8');
  const rawCurrentSnapshotText = fs.existsSync(STATS_SNAPSHOT_PATH)
    ? fs.readFileSync(STATS_SNAPSHOT_PATH, 'utf8')
    : '';
  const currentMeta = JSON.parse(rawCurrentMetaText);
  const currentPatchHistory = JSON.parse(rawCurrentPatchText);
  const currentAutoUpdateLog = JSON.parse(rawCurrentAutoLogText);
  const previousSnapshot = rawCurrentSnapshotText ? JSON.parse(rawCurrentSnapshotText) : null;
  const matchSource = fs.readFileSync(MATCH_PATH, 'utf8');
  const validGears = extractValidGears(matchSource);

  console.log(`[1/5] Consultando API oficial de Supercell y Brawlify (${todayUtc})...`);
  const ctx = await fetchBrawlifyContext('BrawlMetaPro-AutoUpdate/1.0');
  const brawlifyBaseCount = ctx.brawlers.length;

  let scAdded = [];
  if (process.env.BRAWL_STARS_API_TOKEN?.trim()) {
    const scRes = await fetchSupercellOfficialBrawlers({
      token: process.env.BRAWL_STARS_API_TOKEN,
      baseUrl: process.env.BRAWL_STARS_API_URL,
      userAgent: 'BrawlMetaPro-AutoUpdate/1.0',
    });
    if (scRes.ok) {
      const mergedSc = mergeSupercellBrawlersIntoContext(ctx, scRes.brawlers, currentMeta);
      scAdded = mergedSc.addedFromSupercell;
      console.log(
        ` - [OK] ${scRes.name}: ${scRes.brawlers.length} oficiales (${scAdded.length} aún no listados en Brawlify${scAdded.length > 0 ? `: ${scAdded.join(', ')}` : ''})`
      );
    } else {
      console.log(` - [OPT] ${scRes.name}: ${scRes.error}`);
    }
  }

  enrichContextWithMetaBrawlers(ctx, currentMeta);
  const preCheck = validateMetaDataset(currentMeta, ctx, validGears);

  const missingBrawlers = preCheck.missingFromMeta;
  const reworkedInApi = preCheck.reworkedInApi;

  console.log(
    `Brawlify API: ${brawlifyBaseCount} brawlers${scAdded.length > 0 ? ` (+${scAdded.length} Supercell)` : ''} | Fichas: ${Object.keys(currentMeta).length} | ${ctx.maps.length} mapas | Faltantes: ${missingBrawlers.length} | Reworks SP/Gadget en API: ${reworkedInApi.length}`
  );
  if (missingBrawlers.length > 0) {
    console.log('Nuevos brawlers detectados:', missingBrawlers.map((m) => m.name).join(', '));
  }
  if (reworkedInApi.length > 0) {
    console.log('Reworks detectados en API:', reworkedInApi.map((r) => r.name).join(', '));
  }

  console.log('[2/5] Recolectando Radar Diario gratuito (Brawlify, BrawlPlanet Stats, YouTube Pros RSS, Reddit, Supercell y Wiki)...');
  const publicSources = await collectPublicMetaSources({
    ctx,
    currentMeta,
    previousSnapshot,
    todayUtc,
    todayIso,
    missingBrawlers,
    reworkedInApi,
    userAgent: 'BrawlMetaPro-AutoUpdate/1.0',
  });
  for (const st of publicSources.statuses) {
    const label = st.ok ? 'OK' : st.optional ? 'OPT' : 'WARN';
    console.log(` - [${label}] ${st.name}: ${st.detail}`);
  }
  const newlyBuffiedInWiki = publicSources.newlyBuffiedInWiki ?? [];
  if (newlyBuffiedInWiki.length > 0) {
    console.log(
      'Nuevos Buffies detectados en Wiki respecto a metaBuilds.json:',
      newlyBuffiedInWiki.map((b) => b.name).join(', ')
    );
  }

  const nextStatsSnapshot =
    publicSources.effectiveStats?.snapshotToSave ??
    publicSources.brawlifyStats?.snapshotToSave ?? {
      lastCheckedAt: todayIso,
      updatedAt: previousSnapshot?.updatedAt ?? null,
      sourceStatus: 'unavailable',
      mapsSampled: 0,
      mapsWithStats: 0,
      brawlers: previousSnapshot?.brawlers ?? {},
    };

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    console.error(
      'ERROR: Falta la variable de entorno GEMINI_API_KEY.\n' +
        ' - En local: export GEMINI_API_KEY="tu_clave_de_google_ai_studio" && npm run update:meta\n' +
        ' - En GitHub Actions: añade GEMINI_API_KEY en Settings → Secrets and variables → Actions.'
    );
    process.exit(1);
  }

  const modelChain = buildModelChain(process.env.GEMINI_MODEL);
  const useSearch = isSearchGroundingEnabled();
  const ai = new GoogleGenAI({ apiKey });
  console.log(
    `[3/5] Analizando radar diario y tendencias del meta con Gemini Free Tier (${modelChain.join(' → ')}, searchGrounding=${useSearch})...`
  );

  let discovery;
  try {
    const discoveryRes = await callGeminiWithFallback(
      ai,
      modelChain,
      ({ compactLevel, useSearch: activeSearch }) =>
        buildDiscoveryPrompt({
          todayUtc,
          currentPatchHistory,
          missingBrawlers,
          reworkedInApi,
          publicSources,
          useSearch: activeSearch,
          compactLevel,
        }),
      'Fase 1',
      { useSearch }
    );
    discovery = extractJsonFromResponse(discoveryRes.text);
  } catch (err) {
    if (isGeminiSaturationError(err)) {
      handleSafeDegradedExit({
        currentAutoUpdateLog,
        currentMeta,
        ctx,
        publicSources,
        nextStatsSnapshot,
        rawCurrentAutoLogText,
        rawCurrentSnapshotText,
        todayUtc,
        todayIso,
        err,
      });
      return;
    }
    throw err;
  }

  const hasNewPatch = Boolean(discovery?.hasNewPatch);
  const hasMetaShift = Boolean(discovery?.hasMetaShift);
  const hasTargetUpdates =
    hasNewPatch ||
    hasMetaShift ||
    missingBrawlers.length > 0 ||
    reworkedInApi.length > 0 ||
    newlyBuffiedInWiki.length > 0;

  if (!hasTargetUpdates) {
    console.log(
      `Meta estable hoy (${todayUtc}): sin parches ni cambios significativos en el radar. Se refrescan lastCheckedAt, trending y snapshot sin disparar modal.`
    );
    const stableAutoLog = buildNextAutoUpdateLog(
      currentAutoUpdateLog,
      currentMeta,
      currentMeta,
      discovery,
      ctx,
      todayUtc,
      { todayIso, publicSources }
    );
    const stableLogErrors = validateAutoUpdateLog(stableAutoLog, ctx);
    const stableSnapshotErrors = validateMetaStatsSnapshot(nextStatsSnapshot);
    if (stableLogErrors.length > 0 || stableSnapshotErrors.length > 0) {
      throw new Error(
        `Validación fallida al actualizar estado del radar:\n * ${[...stableLogErrors, ...stableSnapshotErrors].join('\n * ')}`
      );
    }

    const nextAutoLogText = `${JSON.stringify(stableAutoLog, null, 2)}\n`;
    const nextSnapshotText = `${JSON.stringify(nextStatsSnapshot, null, 2)}\n`;
    const autoLogChanged = nextAutoLogText !== rawCurrentAutoLogText;
    const snapshotChanged = nextSnapshotText !== rawCurrentSnapshotText;

    if (DRY_RUN) {
      console.log(
        `[DRY-RUN] Radar verificado OK (meta estable). Cambios -> autoUpdateLog.json: ${autoLogChanged}, metaStatsSnapshot.json: ${snapshotChanged}. No se escribió en disco.`
      );
      return;
    }

    if (autoLogChanged) writeAtomicJson(AUTO_UPDATE_LOG_PATH, nextAutoLogText);
    if (snapshotChanged) writeAtomicJson(STATS_SNAPSHOT_PATH, nextSnapshotText);
    console.log(
      `OK: Radar diario actualizado sin cambios de fichas (autoUpdateLog=${autoLogChanged}, snapshot=${snapshotChanged}).`
    );
    return;
  }

  const targetSlugSet = new Set();
  for (const m of missingBrawlers) targetSlugSet.add(m.slug);
  for (const r of reworkedInApi) targetSlugSet.add(r.slug);
  for (const b of newlyBuffiedInWiki) targetSlugSet.add(b.slug);

  const requestedFromPatch = [
    ...(Array.isArray(discovery?.affectedBrawlers) ? discovery.affectedBrawlers : []),
    ...(Array.isArray(discovery?.changes) ? discovery.changes.map((c) => c?.brawler) : []),
  ];

  for (const nameOrSlug of requestedFromPatch) {
    if (typeof nameOrSlug !== 'string' || !nameOrSlug.trim()) continue;
    const directSlug = slugifyBrawler(nameOrSlug);
    if (ctx.brawlerBySlug.has(directSlug)) {
      targetSlugSet.add(directSlug);
      continue;
    }
    const matchedName = ctx.brawlerNameByNorm.get(normalizeKey(nameOrSlug));
    if (matchedName) {
      targetSlugSet.add(slugifyBrawler(matchedName));
    } else {
      console.warn(`Aviso: "${nameOrSlug}" mencionado en el radar aún no existe en Brawlify API; se omite.`);
    }
  }

  const targetBrawlers = [...targetSlugSet]
    .map((slug) => ctx.brawlerBySlug.get(slug))
    .filter(Boolean);

  console.log(
    `[4/5] Actualizando ${targetBrawlers.length} brawler(s) (${hasNewPatch ? 'Parche Oficial' : hasMetaShift ? 'Tendencia Competitiva' : 'Sincronización'}): ${targetBrawlers.map((b) => b.name).join(', ') || 'ninguno'}`
  );

  const updatedEntries = {};
  const batches = chunkArray(targetBrawlers, BATCH_SIZE);

  try {
    for (let i = 0; i < batches.length; i += 1) {
      if (i > 0) {
        await sleep(INTER_BATCH_DELAY_MS);
      }
      const batch = batches[i];
      console.log(` - Procesando lote ${i + 1}/${batches.length} (${batch.map((b) => b.name).join(', ')})...`);

      const batchRes = await callGeminiWithFallback(
        ai,
        modelChain,
        ({ compactLevel, useSearch: activeSearch }) =>
          buildBatchPrompt({
            todayUtc,
            batchBrawlers: batch,
            currentMeta,
            discovery,
            ctx,
            validGears,
            publicSources,
            useSearch: activeSearch,
            compactLevel,
          }),
        `Lote ${i + 1}`,
        { useSearch }
      );
      let batchJson = extractJsonFromResponse(batchRes.text);

      const failedBrawlers = [];
      const errorsBySlug = {};

      for (const apiBrawler of batch) {
        const slug = slugifyBrawler(apiBrawler.name);
        const rawEntry = batchJson?.[slug] ?? batchJson?.[apiBrawler.name];
        const sanitized = sanitizeMetaEntry(rawEntry, apiBrawler, ctx, validGears, currentMeta[slug] ?? null);
        const entryErrors = validateMetaEntry(slug, sanitized, apiBrawler, ctx, validGears, {
          requireSpanishNames: true,
          requireDetailedGears: true,
        });
        if (entryErrors.length > 0) {
          failedBrawlers.push(apiBrawler);
          errorsBySlug[slug] = entryErrors;
        } else {
          updatedEntries[slug] = sanitized;
        }
      }

      if (failedBrawlers.length > 0) {
        console.warn(
          ` ! Reintento dirigido para ${failedBrawlers.length} brawler(s) con errores de validación:`,
          Object.keys(errorsBySlug).join(', ')
        );
        await sleep(INTER_BATCH_DELAY_MS);
        const retryRes = await callGeminiWithFallback(
          ai,
          modelChain,
          ({ compactLevel, useSearch: activeSearch }) =>
            buildBatchPrompt({
              todayUtc,
              batchBrawlers: failedBrawlers,
              currentMeta,
              discovery,
              ctx,
              validGears,
              publicSources,
              useSearch: activeSearch,
              compactLevel,
              validationErrorsBySlug: errorsBySlug,
            }),
          `Reintento Lote ${i + 1}`,
          { useSearch }
        );
        batchJson = extractJsonFromResponse(retryRes.text);

        for (const apiBrawler of failedBrawlers) {
          const slug = slugifyBrawler(apiBrawler.name);
          const rawEntry = batchJson?.[slug] ?? batchJson?.[apiBrawler.name];
          const sanitized = sanitizeMetaEntry(rawEntry, apiBrawler, ctx, validGears, currentMeta[slug] ?? null);
          const entryErrors = validateMetaEntry(slug, sanitized, apiBrawler, ctx, validGears, {
            requireSpanishNames: true,
            requireDetailedGears: true,
          });
          if (entryErrors.length > 0) {
            throw new Error(
              `Validación fallida tras reintento para "${slug}":\n - ${entryErrors.join('\n - ')}`
            );
          }
          updatedEntries[slug] = sanitized;
        }
      }
    }
  } catch (err) {
    if (isGeminiSaturationError(err)) {
      handleSafeDegradedExit({
        currentAutoUpdateLog,
        currentMeta,
        ctx,
        publicSources,
        nextStatsSnapshot,
        rawCurrentAutoLogText,
        rawCurrentSnapshotText,
        todayUtc,
        todayIso,
        err,
      });
      return;
    }
    throw err;
  }

  console.log('[5/5] Mezclando y ejecutando validación estricta global...');
  const nextMeta = { ...currentMeta, ...updatedEntries };
  const shouldUpdatePatchHistory =
    hasNewPatch || missingBrawlers.length > 0 || reworkedInApi.length > 0;
  const nextPatchHistory = shouldUpdatePatchHistory
    ? buildNextPatchHistory(
        currentPatchHistory,
        discovery,
        missingBrawlers,
        reworkedInApi,
        nextMeta,
        ctx,
        todayUtc
      )
    : currentPatchHistory;
  const nextAutoUpdateLog = buildNextAutoUpdateLog(
    currentAutoUpdateLog,
    currentMeta,
    nextMeta,
    discovery,
    ctx,
    todayUtc,
    { todayIso, publicSources }
  );

  const finalDatasetCheck = validateMetaDataset(nextMeta, ctx, validGears);
  const finalPatchCheck = validatePatchHistory(nextPatchHistory);
  const finalAutoLogCheck = validateAutoUpdateLog(nextAutoUpdateLog, ctx);
  const finalSnapshotCheck = validateMetaStatsSnapshot(nextStatsSnapshot);

  if (finalDatasetCheck.missingFromMeta.length > 0) {
    throw new Error(
      `Validación global fallida: faltan ${finalDatasetCheck.missingFromMeta.length} brawlers (${finalDatasetCheck.missingFromMeta.map((m) => m.name).join(', ')}).`
    );
  }
  if (
    finalDatasetCheck.errors.length > 0 ||
    finalPatchCheck.length > 0 ||
    finalAutoLogCheck.length > 0 ||
    finalSnapshotCheck.length > 0
  ) {
    const allErrors = [
      ...finalDatasetCheck.errors,
      ...finalPatchCheck,
      ...finalAutoLogCheck,
      ...finalSnapshotCheck,
    ];
    throw new Error(`Validación global fallida (${allErrors.length} errores):\n * ${allErrors.join('\n * ')}`);
  }

  const nextMetaText = `${JSON.stringify(nextMeta, null, 2)}\n`;
  const nextPatchText = `${JSON.stringify(nextPatchHistory, null, 2)}\n`;
  const nextAutoLogText = `${JSON.stringify(nextAutoUpdateLog, null, 2)}\n`;
  const nextSnapshotText = `${JSON.stringify(nextStatsSnapshot, null, 2)}\n`;

  // Verify strict JSON roundtrip before considering write
  JSON.parse(nextMetaText);
  JSON.parse(nextPatchText);
  JSON.parse(nextAutoLogText);
  JSON.parse(nextSnapshotText);

  const metaChanged = nextMetaText !== rawCurrentMetaText;
  const patchChanged = nextPatchText !== rawCurrentPatchText;
  const autoLogChanged = nextAutoLogText !== rawCurrentAutoLogText;
  const snapshotChanged = nextSnapshotText !== rawCurrentSnapshotText;

  if (!metaChanged && !patchChanged && !autoLogChanged && !snapshotChanged) {
    console.log('Sin diferencias materiales tras la validación; no se modifican los archivos JSON.');
    return;
  }

  if (DRY_RUN) {
    console.log(
      `[DRY-RUN] Validación superada con 0 errores. Cambios detectados -> metaBuilds.json: ${metaChanged}, patchHistory.json: ${patchChanged}, autoUpdateLog.json: ${autoLogChanged}, metaStatsSnapshot.json: ${snapshotChanged}. No se escribió en disco.`
    );
    return;
  }

  if (metaChanged) writeAtomicJson(META_PATH, nextMetaText);
  if (patchChanged) writeAtomicJson(PATCH_PATH, nextPatchText);
  if (autoLogChanged) writeAtomicJson(AUTO_UPDATE_LOG_PATH, nextAutoLogText);
  if (snapshotChanged) writeAtomicJson(STATS_SNAPSHOT_PATH, nextSnapshotText);

  console.log(
    `OK: Actualización completada (${Object.keys(updatedEntries).length} fichas actualizadas, ${Object.keys(nextMeta).length} totales, ${nextAutoUpdateLog.updates.length} entradas en autoUpdateLog.json, 0 errores).`
  );
}

main().catch((err) => {
  console.error('ABORTADO (los archivos JSON no han sido modificados):');
  console.error(err?.message || err);
  process.exit(1);
});
