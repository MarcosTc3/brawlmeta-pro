import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';
import {
  VALID_MODES,
  VALID_PATCH_TYPES,
  extractValidGears,
  fetchBrawlifyContext,
  normalizeKey,
  sanitizeMetaEntry,
  slugifyBrawler,
  validateAutoUpdateLog,
  validateMetaDataset,
  validateMetaEntry,
  validatePatchHistory,
} from './lib/meta-validator.mjs';

const ROOT = process.cwd();
const META_PATH = path.join(ROOT, 'src', 'data', 'metaBuilds.json');
const PATCH_PATH = path.join(ROOT, 'src', 'data', 'patchHistory.json');
const AUTO_UPDATE_LOG_PATH = path.join(ROOT, 'src', 'data', 'autoUpdateLog.json');
const MATCH_PATH = path.join(ROOT, 'src', 'utils', 'brawlerMatch.ts');

const DEFAULT_MODEL = 'gemini-3.8-flash';
const BATCH_SIZE = 8;

const args = new Set(process.argv.slice(2));
const DRY_RUN = args.has('--dry-run');
const SELF_TEST = args.has('--self-test');

function getTodayUtc() {
  return new Date().toISOString().slice(0, 10);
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

function formatGeminiError(err, model, useSearch) {
  const msg = err?.message || String(err);
  if (/grounding|google_search|Search/i.test(msg) && /billing|paid|quota|permission|unsupported|400|403/i.test(msg)) {
    return (
      `Error al usar Google Search Grounding con "${model}": ${msg}\n` +
      'Nota: En Google AI Studio Free Tier, algunos proyectos o modelos restringen Google Search Grounding por cuota o facturación.\n' +
      'Puedes verificar tu clave/modelo (GEMINI_MODEL) en Google AI Studio o ejecutar temporalmente con GEMINI_SEARCH_GROUNDING=false.'
    );
  }
  if (/API_KEY|API key|401|403|PERMISSION_DENIED/i.test(msg)) {
    return (
      `Error de autenticación con la API de Gemini (${model}): ${msg}\n` +
      'Comprueba que el secreto GEMINI_API_KEY sea válido y esté activo en Google AI Studio.'
    );
  }
  return `Error consultando Gemini (${model}, searchGrounding=${useSearch}): ${msg}`;
}

async function callGeminiWithSearch(ai, model, prompt, label) {
  const useSearch = process.env.GEMINI_SEARCH_GROUNDING !== 'false';
  const maxAttempts = 2;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const request = {
        model,
        contents: prompt,
        ...(useSearch ? { config: { tools: [{ googleSearch: {} }] } } : {}),
      };
      const response = await ai.models.generateContent(request);
      logGroundingSources(response, label);
      return getResponseText(response);
    } catch (err) {
      const msg = err?.message || String(err);
      const isTransient = /429|503|UNAVAILABLE|RESOURCE_EXHAUSTED|ETIMEDOUT|ECONNRESET/i.test(msg);
      if (isTransient && attempt < maxAttempts) {
        console.warn(`[Gemini ${label}] Error temporal (${msg}). Reintentando en 4s...`);
        await sleep(4000);
        continue;
      }
      throw new Error(formatGeminiError(err, model, useSearch));
    }
  }
  throw new Error('No se recibió respuesta de Gemini.');
}

function chunkArray(arr, size) {
  const chunks = [];
  for (let i = 0; i < arr.length; i += size) {
    chunks.push(arr.slice(i, i + size));
  }
  return chunks;
}

function summarizeApiBrawler(apiBrawler) {
  return {
    name: apiBrawler.name,
    slug: slugifyBrawler(apiBrawler.name),
    class: apiBrawler.class?.name ?? 'Unknown',
    rarity: apiBrawler.rarity?.name ?? 'Unknown',
    description: apiBrawler.description ?? '',
    starPowers: (apiBrawler.starPowers ?? []).map((sp) => ({
      name: sp.name,
      description: sp.description,
    })),
    gadgets: (apiBrawler.gadgets ?? []).map((g) => ({
      name: g.name,
      description: g.description,
    })),
  };
}

function buildDiscoveryPrompt({
  todayUtc,
  currentPatchHistory,
  missingBrawlers,
  reworkedInApi,
}) {
  return `Eres un analista competitivo experto de Brawl Stars (3v3 Ranked, Supervivencia y Duelos) que escribe en español de España/competitivo.

Fecha actual UTC: ${todayUtc}
Último parche registrado en nuestra base de datos:
- lastUpdated: ${currentPatchHistory.lastUpdated}
- seasonName: ${currentPatchHistory.seasonName}
- summary: ${currentPatchHistory.summary}
- últimos cambios ya cubiertos (primeros 8): ${JSON.stringify((currentPatchHistory.changes ?? []).slice(0, 8))}

Brawlers detectados HOY en Brawlify API sin ficha en metaBuilds.json:
${missingBrawlers.length > 0 ? JSON.stringify(missingBrawlers.map((m) => m.name)) : 'Ninguno'}

Brawlers cuyas Star Powers o Gadgets cambiaron en Brawlify API respecto a nuestras fichas actuales:
${reworkedInApi.length > 0 ? JSON.stringify(reworkedInApi.map((r) => ({ name: r.name, starPowers: r.api.starPowers?.map((s) => s.name), gadgets: r.api.gadgets?.map((g) => g.name) }))) : 'Ninguno'}

TAREA (usa Google Search para verificar fuentes oficiales de Brawl Stars, Supercell Patch Notes, Brawl Talk y tier lists competitivas recientes posteriores a ${currentPatchHistory.lastUpdated}):
1. Comprueba si desde ${currentPatchHistory.lastUpdated} hasta ${todayUtc} se ha publicado algún parche oficial de balance, hotfix, rework, nueva ronda de Buffies, nueva Hipercarga o nuevo brawler jugable en Brawl Stars.
2. Si NO ha habido ningún parche nuevo posterior a ${currentPatchHistory.lastUpdated} y no hay novedades competitivas reales que requieran cambiar fichas, responde con "hasNewPatch": false, "affectedBrawlers": [], "changes": [].
3. Si SÍ hubo un parche nuevo (o mantenimiento de balance relevante), indica la fecha exacta del parche ("patchDate"), el nombre actualizado de temporada/parche ("seasonName"), un resumen profesional en español ("summary", 1-2 frases), la lista EXACTA en inglés de los nombres de brawlers afectados ("affectedBrawlers") y los cambios concretos ("changes").

DEVUELVE ÚNICAMENTE UN OBJETO JSON VÁLIDO (sin texto fuera del JSON, sin markdown si es posible) con esta estructura exacta:
{
  "hasNewPatch": false,
  "patchDate": "${todayUtc}",
  "seasonName": "${currentPatchHistory.seasonName}",
  "summary": "...",
  "affectedBrawlers": ["BrawlerName"],
  "changes": [
    {
      "brawler": "BrawlerName",
      "type": "buff",
      "tierChange": "B → A",
      "impact": "Explicación concreta del cambio numérico o mecánico en español."
    }
  ]
}
Reglas para "changes[].type": solo "buff", "nerf", "rework" o "new".`;
}

function buildBatchPrompt({
  todayUtc,
  batchBrawlers,
  currentMeta,
  discovery,
  ctx,
  validGears,
  validationErrorsBySlug = null,
}) {
  const brawlerPayloads = batchBrawlers.map((apiBrawler) => {
    const slug = slugifyBrawler(apiBrawler.name);
    return {
      slug,
      api: summarizeApiBrawler(apiBrawler),
      previousEntry: currentMeta[slug] ?? null,
      ...(validationErrorsBySlug?.[slug]
        ? { previousValidationErrors: validationErrorsBySlug[slug] }
        : {}),
    };
  });

  const relevantMapsByMode = {};
  for (const mode of VALID_MODES) {
    if (Array.isArray(ctx.mapsByMode[mode]) && ctx.mapsByMode[mode].length > 0) {
      relevantMapsByMode[mode] = ctx.mapsByMode[mode];
    }
  }

  return `Eres un analista competitivo de Brawl Stars que redacta fichas meta profesionales en español para la PWA BrawlMeta Pro.
Fecha actual UTC: ${todayUtc}

Contexto del meta y parche detectado:
- Temporada/Parche: ${discovery.seasonName}
- Resumen: ${discovery.summary}
- Cambios detectados: ${JSON.stringify(discovery.changes ?? [])}

Brawlers a generar o actualizar (SOLO estos slugs exactos):
${JSON.stringify(brawlerPayloads, null, 2)}

RESTRICCIONES ESTRICTAS (el validador rechazará la salida si no se cumplen exactamente):
1. Devuelve ÚNICAMENTE un objeto JSON indexado por los slugs exactos solicitados: { "${brawlerPayloads.map((b) => b.slug).join('": {...}, "')}": {...} }.
2. "tier3v3" y "tierSolo" deben ser exactamente una letra entre: "S", "A", "B", "C", "D", "F".
3. "hasBuffies" debe ser boolean (usa Google Search para confirmar si este brawler ya tiene Buffies activos actualmente). Si no tiene Buffies aún, "hasBuffies": false y "buffiesSummary": "Aún sin Buffies en la temporada actual.".
4. "build3v3.starPower" y "buildAlt.starPower" deben coincidir EXACTAMENTE con uno de los nombres en inglés de api.starPowers (si api.starPowers no está vacío).
5. "build3v3.gadget" y "buildAlt.gadget" deben coincidir EXACTAMENTE con uno de los nombres en inglés de api.gadgets (si api.gadgets no está vacío).
6. OBLIGATORIO — Nombres oficiales en ESPAÑOL DE ESPAÑA (verificados con Google Search en notas oficiales de Supercell España o Brawl Stars Wiki en español, variante España — JAMÁS traducciones literales inventadas ni variantes de Latinoamérica):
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
8. "howToPlay" debe tener 3 o 4 trucos pro concretos y accionables en español (sin textos genéricos).
9. "bestModes" debe usar únicamente nombres oficiales de esta lista:
   ${JSON.stringify([...VALID_MODES])}
10. "bestMaps" (3-5 mapas) y "avoidMaps" (2-4 mapas) DEBEN elegirse exclusivamente de estos mapas habilitados actuales en Brawlify API:
   ${JSON.stringify(relevantMapsByMode)}
11. "strongAgainst" (3-5 brawlers) y "weakAgainst" (3-5 brawlers) DEBEN ser nombres oficiales EXACTOS de brawlers existentes en Brawlify (ej: ${JSON.stringify([...ctx.brawlerNames].slice(0, 15))}, ...).
12. "difficulty" debe ser entero entre 1 y 5.
13. Todos los campos de texto ("metaVerdict", "buffiesSummary", "hyperchargeName", "hyperchargeNameEs", "hyperchargeTip", "build3v3.starPowerReason", "build3v3.gadgetReason", "build3v3.gearsPrimaryReason", "build3v3.gearsSituationalReason", "buildAlt.modeLabel", "buildAlt.reason", "buildAlt.gearsPrimaryReason", "buildAlt.gearsSituationalReason") deben estar completos y redactados en español de España claro y específico para ese brawler.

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
        detail: `${diff > 0 ? 'Subió' : 'Bajó'} de Tier ${prevEntry.tier3v3} a Tier ${nextEntry.tier3v3} (3v3 Ranked)`,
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
      buildParts.push(`Gears: ${nextEntry.build3v3.gearsPrimary.join(' + ')}`);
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
        `Build Alt (${nextEntry.buildAlt.modeLabel}): ${altSp} + ${altGd}${altGears}`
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
            : `Actualización de análisis y trucos (Tier ${nextEntry.tier3v3})`,
        reason: patchInfo?.impact?.trim() || nextEntry.metaVerdict,
      });
    }
  }

  return diffChanges;
}

export function buildNextAutoUpdateLog(currentLog, currentMeta, nextMeta, discovery, ctx, todayUtc) {
  const existingUpdates = Array.isArray(currentLog?.updates) ? currentLog.updates : [];
  const diffChanges = buildMetaDiffChanges(currentMeta, nextMeta, discovery, ctx);

  if (diffChanges.length === 0) {
    return { updates: existingUpdates };
  }

  const newBrawlersCount = diffChanges.filter((c) => c.changeType === 'new_brawler').length;
  const tierChangesCount = diffChanges.filter(
    (c) => c.changeType === 'tier_up' || c.changeType === 'tier_down'
  ).length;
  const buildChangesCount = diffChanges.filter((c) => c.changeType === 'build_change').length;

  const id = generateNextUpdateId(todayUtc, existingUpdates);
  const date = formatSpanishDate(todayUtc);

  const title =
    discovery?.hasNewPatch && typeof discovery?.seasonName === 'string' && discovery.seasonName.trim()
      ? discovery.seasonName.trim()
      : newBrawlersCount > 0
        ? `Nuevo brawler + revisión automática (${date})`
        : `Revisión automática del meta (${date})`;

  const statsSummary = [
    newBrawlersCount > 0 ? `${newBrawlersCount} brawler(s) nuevo(s)` : '',
    tierChangesCount > 0 ? `${tierChangesCount} cambio(s) de Tier` : '',
    buildChangesCount > 0 ? `${buildChangesCount} ajuste(s) de Build` : '',
  ]
    .filter(Boolean)
    .join(', ');

  const summary =
    typeof discovery?.summary === 'string' && discovery.summary.trim() && discovery?.hasNewPatch
      ? discovery.summary.trim()
      : `El robot detectó ${diffChanges.length} actualización(es) competitiva(s)${
          statsSummary ? ` (${statsSummary})` : ''
        } tras analizar Brawlify API y el meta actual.`;

  const newEntry = {
    id,
    date,
    title,
    summary,
    changes: diffChanges,
  };

  return {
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

async function runSelfTest() {
  console.log('=== Auto-Update Meta: Self-Test (sin API key ni escritura en disco) ===');
  const currentMeta = JSON.parse(fs.readFileSync(META_PATH, 'utf8'));
  const currentPatch = JSON.parse(fs.readFileSync(PATCH_PATH, 'utf8'));
  const currentLog = JSON.parse(fs.readFileSync(AUTO_UPDATE_LOG_PATH, 'utf8'));
  const matchSource = fs.readFileSync(MATCH_PATH, 'utf8');

  const validGears = extractValidGears(matchSource);
  console.log(`Gears extraídos de GEAR_STYLES (${validGears.size}):`, [...validGears].join(', '));

  const ctx = await fetchBrawlifyContext('BrawlMetaPro-SelfTest/1.0');
  const datasetCheck = validateMetaDataset(currentMeta, ctx, validGears);
  const patchCheck = validatePatchHistory(currentPatch);
  const logCheck = validateAutoUpdateLog(currentLog, ctx);

  if (
    datasetCheck.missingFromMeta.length > 0 ||
    datasetCheck.errors.length > 0 ||
    patchCheck.length > 0 ||
    logCheck.length > 0
  ) {
    throw new Error(
      `El dataset actual tiene errores: missing=${datasetCheck.missingFromMeta.length}, metaErrors=${datasetCheck.errors.length}, patchErrors=${patchCheck.length}, logErrors=${logCheck.length}`
    );
  }
  console.log(`Brawlify conectado OK (${ctx.brawlers.length} brawlers, 0 faltantes, 0 errores actuales).`);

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

  // Test autoUpdateLog helpers + validator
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
    { hasNewPatch: true, seasonName: 'Parche Test', summary: 'Resumen test', changes: [] },
    ctx,
    '2026-12-12'
  );
  const simLogTypes = simLog.updates[0].changes.map((c) => c.changeType);
  if (
    simLog.updates[0].id !== '2026-12-12-v2' ||
    !simLogTypes.includes('new_brawler') ||
    !simLogTypes.includes('build_change')
  ) {
    throw new Error(`buildNextAutoUpdateLog no generó los tipos esperados: ${simLogTypes.join(',')}`);
  }
  if (validateAutoUpdateLog(simLog, ctx).length > 0) {
    throw new Error('validateAutoUpdateLog rechazó un log simulado válido.');
  }
  const badLogErrors = validateAutoUpdateLog(
    { updates: [{ id: '', date: '', title: '', summary: '', changes: [{ brawler: 'FakeBrawler', changeType: 'bad', detail: '', reason: '' }] }] },
    ctx
  );
  if (badLogErrors.length < 6) {
    throw new Error('validateAutoUpdateLog no rechazó el caso inválido.');
  }
  console.log(`autoUpdateLog helpers + validador (${badLogErrors.length} errores inválidos detectados) OK.`);
  console.log('SELF-TEST COMPLETADO CON ÉXITO: Todos los validadores responden correctamente.');
}

async function main() {
  if (SELF_TEST) {
    await runSelfTest();
    return;
  }

  const todayUtc = getTodayUtc();
  const rawCurrentMetaText = fs.readFileSync(META_PATH, 'utf8');
  const rawCurrentPatchText = fs.readFileSync(PATCH_PATH, 'utf8');
  const rawCurrentAutoLogText = fs.readFileSync(AUTO_UPDATE_LOG_PATH, 'utf8');
  const currentMeta = JSON.parse(rawCurrentMetaText);
  const currentPatchHistory = JSON.parse(rawCurrentPatchText);
  const currentAutoUpdateLog = JSON.parse(rawCurrentAutoLogText);
  const matchSource = fs.readFileSync(MATCH_PATH, 'utf8');
  const validGears = extractValidGears(matchSource);

  console.log(`[1/4] Consultando API en vivo de Brawlify (${todayUtc})...`);
  const ctx = await fetchBrawlifyContext('BrawlMetaPro-AutoUpdate/1.0');
  const preCheck = validateMetaDataset(currentMeta, ctx, validGears);

  const missingBrawlers = preCheck.missingFromMeta;
  const reworkedInApi = preCheck.reworkedInApi;

  console.log(
    `Brawlify API: ${ctx.brawlers.length} brawlers | Faltantes: ${missingBrawlers.length} | Reworks SP/Gadget en API: ${reworkedInApi.length}`
  );
  if (missingBrawlers.length > 0) {
    console.log('Nuevos brawlers detectados:', missingBrawlers.map((m) => m.name).join(', '));
  }
  if (reworkedInApi.length > 0) {
    console.log('Reworks detectados en API:', reworkedInApi.map((r) => r.name).join(', '));
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    console.error(
      'ERROR: Falta la variable de entorno GEMINI_API_KEY.\n' +
        ' - En local: export GEMINI_API_KEY="tu_clave_de_google_ai_studio" && npm run update:meta\n' +
        ' - En GitHub Actions: añade GEMINI_API_KEY en Settings → Secrets and variables → Actions.'
    );
    process.exit(1);
  }

  const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;
  const ai = new GoogleGenAI({ apiKey });
  console.log(
    `[2/4] Investigando últimas notas de parche y cambios del meta con Gemini (${model}, Google Search=${process.env.GEMINI_SEARCH_GROUNDING !== 'false'})...`
  );

  const discoveryPrompt = buildDiscoveryPrompt({
    todayUtc,
    currentPatchHistory,
    missingBrawlers,
    reworkedInApi,
  });

  const discoveryRaw = await callGeminiWithSearch(ai, model, discoveryPrompt, 'Fase 1');
  const discovery = extractJsonFromResponse(discoveryRaw);

  const hasNewPatch = Boolean(discovery?.hasNewPatch);
  if (!hasNewPatch && missingBrawlers.length === 0 && reworkedInApi.length === 0) {
    console.log(
      `Sin novedades: no hay brawlers nuevos en Brawlify ni nuevos parches desde ${currentPatchHistory.lastUpdated}.`
    );
    return;
  }

  const targetSlugSet = new Set();
  for (const m of missingBrawlers) targetSlugSet.add(m.slug);
  for (const r of reworkedInApi) targetSlugSet.add(r.slug);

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
      console.warn(`Aviso: "${nameOrSlug}" mencionado en el parche aún no existe en Brawlify API; se omite.`);
    }
  }

  const targetBrawlers = [...targetSlugSet]
    .map((slug) => ctx.brawlerBySlug.get(slug))
    .filter(Boolean);

  console.log(
    `[3/4] Actualizando ${targetBrawlers.length} brawler(s): ${targetBrawlers.map((b) => b.name).join(', ') || 'ninguno'}`
  );

  const updatedEntries = {};
  const batches = chunkArray(targetBrawlers, BATCH_SIZE);

  for (let i = 0; i < batches.length; i += 1) {
    const batch = batches[i];
    console.log(` - Procesando lote ${i + 1}/${batches.length} (${batch.map((b) => b.name).join(', ')})...`);

    const batchPrompt = buildBatchPrompt({
      todayUtc,
      batchBrawlers: batch,
      currentMeta,
      discovery,
      ctx,
      validGears,
    });
    const batchRaw = await callGeminiWithSearch(ai, model, batchPrompt, `Lote ${i + 1}`);
    let batchJson = extractJsonFromResponse(batchRaw);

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
      const retryPrompt = buildBatchPrompt({
        todayUtc,
        batchBrawlers: failedBrawlers,
        currentMeta,
        discovery,
        ctx,
        validGears,
        validationErrorsBySlug: errorsBySlug,
      });
      const retryRaw = await callGeminiWithSearch(ai, model, retryPrompt, `Reintento Lote ${i + 1}`);
      batchJson = extractJsonFromResponse(retryRaw);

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

  console.log('[4/4] Mezclando y ejecutando validación estricta global...');
  const nextMeta = { ...currentMeta, ...updatedEntries };
  const nextPatchHistory = buildNextPatchHistory(
    currentPatchHistory,
    discovery,
    missingBrawlers,
    reworkedInApi,
    nextMeta,
    ctx,
    todayUtc
  );
  const nextAutoUpdateLog = buildNextAutoUpdateLog(
    currentAutoUpdateLog,
    currentMeta,
    nextMeta,
    discovery,
    ctx,
    todayUtc
  );

  const finalDatasetCheck = validateMetaDataset(nextMeta, ctx, validGears);
  const finalPatchCheck = validatePatchHistory(nextPatchHistory);
  const finalAutoLogCheck = validateAutoUpdateLog(nextAutoUpdateLog, ctx);

  if (finalDatasetCheck.missingFromMeta.length > 0) {
    throw new Error(
      `Validación global fallida: faltan ${finalDatasetCheck.missingFromMeta.length} brawlers (${finalDatasetCheck.missingFromMeta.map((m) => m.name).join(', ')}).`
    );
  }
  if (
    finalDatasetCheck.errors.length > 0 ||
    finalPatchCheck.length > 0 ||
    finalAutoLogCheck.length > 0
  ) {
    const allErrors = [...finalDatasetCheck.errors, ...finalPatchCheck, ...finalAutoLogCheck];
    throw new Error(`Validación global fallida (${allErrors.length} errores):\n * ${allErrors.join('\n * ')}`);
  }

  const nextMetaText = `${JSON.stringify(nextMeta, null, 2)}\n`;
  const nextPatchText = `${JSON.stringify(nextPatchHistory, null, 2)}\n`;
  const nextAutoLogText = `${JSON.stringify(nextAutoUpdateLog, null, 2)}\n`;

  // Verify strict JSON roundtrip before considering write
  JSON.parse(nextMetaText);
  JSON.parse(nextPatchText);
  JSON.parse(nextAutoLogText);

  const metaChanged = nextMetaText !== rawCurrentMetaText;
  const patchChanged = nextPatchText !== rawCurrentPatchText;
  const autoLogChanged = nextAutoLogText !== rawCurrentAutoLogText;

  if (!metaChanged && !patchChanged && !autoLogChanged) {
    console.log('Sin diferencias materiales tras la validación; no se modifican los archivos JSON.');
    return;
  }

  if (DRY_RUN) {
    console.log(
      `[DRY-RUN] Validación superada con 0 errores. Cambios detectados -> metaBuilds.json: ${metaChanged}, patchHistory.json: ${patchChanged}, autoUpdateLog.json: ${autoLogChanged}. No se escribió en disco.`
    );
    return;
  }

  if (metaChanged) writeAtomicJson(META_PATH, nextMetaText);
  if (patchChanged) writeAtomicJson(PATCH_PATH, nextPatchText);
  if (autoLogChanged) writeAtomicJson(AUTO_UPDATE_LOG_PATH, nextAutoLogText);

  console.log(
    `OK: Actualización completada (${Object.keys(updatedEntries).length} fichas actualizadas, ${Object.keys(nextMeta).length} totales, ${nextAutoUpdateLog.updates.length} entradas en autoUpdateLog.json, 0 errores).`
  );
}

main().catch((err) => {
  console.error('ABORTADO (los archivos JSON no han sido modificados):');
  console.error(err?.message || err);
  process.exit(1);
});
