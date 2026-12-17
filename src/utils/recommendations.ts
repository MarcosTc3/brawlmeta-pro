import type {
  ApiEventSlot,
  ApiEventsResponse,
  ApiMap,
  EnrichedBrawler,
  GarageState,
} from '../types/brawl';
import {
  CLASS_ES,
  TIER_SCORE,
  normalizeKey,
  slugifyBrawler,
  translateClass,
  translateMapName,
  translateMode,
} from './brawlerMatch';

export interface ActiveRotationResult {
  slots: ApiEventSlot[];
  upcoming: ApiEventSlot[];
  isFallbackRotation: boolean;
  source: 'supercell' | 'brawlify' | 'fallback';
  fetchedAt?: string;
}

const ROTATION_MODES = [
  'Gem Grab',
  'Brawl Ball',
  'Hot Zone',
  'Knockout',
  'Bounty',
  'Heist',
  'Solo Showdown',
  'Duels',
];

const PREFERRED_COMPETITIVE_MAPS = new Set([
  'hard rock mine',
  'double swoosh',
  'gem fort',
  'undermine',
  'crystal arcade',
  'sneaky fields',
  'center stage',
  'pinball dreams',
  'triple dribble',
  'backyard bowl',
  'open business',
  'parallel plays',
  'ring of fire',
  'dueling beetles',
  'belles rock',
  'goldarm gulch',
  'out in the open',
  'flaring phoenix',
  'shooting star',
  'hideout',
  'layer cake',
  'dry season',
  'kaboom canyon',
  'safe zone',
  'bridge too far',
  'hot potato',
  'pit stop',
  'skull creek',
  'feast or famine',
  'rockwall brawl',
  'cavern churn',
  'acid lakes',
  'no surrender',
  'warriors way',
]);

function getUtcDailyResetWindow(): { startTime: string; endTime: string; daySeed: number } {
  const now = new Date();
  const resetToday = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 8, 0, 0, 0)
  );
  let start: Date;
  let end: Date;
  if (now.getTime() >= resetToday.getTime()) {
    start = resetToday;
    end = new Date(resetToday.getTime() + 24 * 60 * 60 * 1000);
  } else {
    end = resetToday;
    start = new Date(resetToday.getTime() - 24 * 60 * 60 * 1000);
  }
  const daySeed = Math.floor(start.getTime() / (24 * 60 * 60 * 1000));
  return {
    startTime: start.toISOString(),
    endTime: end.toISOString(),
    daySeed,
  };
}

export function buildActiveRotation(
  events: ApiEventsResponse,
  maps: ApiMap[]
): ActiveRotationResult {
  if (events.active && events.active.length > 0) {
    return {
      slots: events.active,
      upcoming: events.upcoming ?? [],
      isFallbackRotation: false,
      source: events.source ?? 'brawlify',
      fetchedAt: events.fetchedAt,
    };
  }

  const { startTime, endTime, daySeed } = getUtcDailyResetWindow();
  const slots: ApiEventSlot[] = [];

  ROTATION_MODES.forEach((modeName, idx) => {
    const modeMaps = maps.filter(
      (m) => !m.disabled && m.gameMode?.name.toLowerCase() === modeName.toLowerCase()
    );
    if (modeMaps.length === 0) return;

    const preferred = modeMaps.filter((m) =>
      PREFERRED_COMPETITIVE_MAPS.has(m.name.toLowerCase())
    );
    const pool = preferred.length > 0 ? preferred : modeMaps;
    const picked = pool[(daySeed + idx * 7) % pool.length];

    slots.push({
      slot: {
        id: idx + 1,
        name: translateMode(modeName),
      },
      startTime,
      endTime,
      map: picked,
    });
  });

  return {
    slots,
    upcoming: [],
    isFallbackRotation: true,
    source: 'fallback',
  };
}

export function formatCountdown(endTimeIso: string, nowMs: number): string {
  const targetMs = new Date(endTimeIso).getTime();
  if (!Number.isFinite(targetMs)) {
    return '--:--:--';
  }
  const diffMs = Math.max(0, targetMs - nowMs);
  const totalSeconds = Math.floor(diffMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}

export interface MapRecommendation {
  brawler: EnrichedBrawler;
  score: number;
  ownedMax: boolean;
  reasonTag: string;
}

export function recommendForMap(
  mapName: string,
  modeName: string,
  brawlers: EnrichedBrawler[],
  garage: GarageState,
  limit = 6
): MapRecommendation[] {
  const mapNorm = normalizeKey(mapName);
  const modeLower = modeName.toLowerCase();
  const isSolo =
    modeLower.includes('showdown') || modeLower.includes('duels');

  const ranked = brawlers
    .filter((b) => b.meta !== null)
    .map((b) => {
      const meta = b.meta!;
      const tier = isSolo ? meta.tierSolo : meta.tier3v3;
      let score = TIER_SCORE[tier] * 0.55;
      let reasonTag = `Tier ${tier}`;

      const exactMap = meta.bestMaps.some((m) => normalizeKey(m) === mapNorm);
      const avoidMap = meta.avoidMaps.some((m) => normalizeKey(m) === mapNorm);
      const modeMatch = meta.bestModes.some(
        (m) =>
          m.toLowerCase() === modeLower ||
          (isSolo && (m === 'Solo Showdown' || m === 'Duels'))
      );

      if (exactMap) {
        score += 46;
        reasonTag = 'Mapa ideal';
      } else if (modeMatch) {
        score += 24;
        reasonTag = `Fuerte en ${translateMode(modeName)}`;
      }

      if (avoidMap) {
        score -= 45;
      }

      if (meta.hasBuffies) {
        score += 5;
      }

      const ownedMax = Boolean(garage[b.slug]?.level11);
      if (ownedMax) {
        score += 8; // Ligera prioridad visual sin alterar el criterio competitivo
      }

      return {
        brawler: b,
        score,
        ownedMax,
        reasonTag,
      };
    })
    .sort((a, b) => b.score - a.score);

  return ranked.slice(0, limit);
}

// Triángulo de clases cuando no hay ficha detallada
const CLASS_COUNTER_BONUS: Record<string, string[]> = {
  Tank: ['Damage Dealer', 'Controller'],
  Assassin: ['Tank', 'Controller'],
  Marksman: ['Assassin', 'Marksman'],
  Artillery: ['Assassin'],
  Controller: ['Marksman', 'Artillery'],
  'Damage Dealer': ['Marksman', 'Artillery'],
  Support: ['Assassin', 'Artillery'],
};

export interface DraftRecommendation {
  brawler: EnrichedBrawler;
  score: number;
  ownedMax: boolean;
  reasons: string[];
}

export interface DraftResult {
  bans: DraftRecommendation[];
  picks: DraftRecommendation[];
}

export function computeDraft(
  map: ApiMap | null,
  enemySlugs: string[],
  brawlers: EnrichedBrawler[],
  garage: GarageState,
  onlyMyGarage: boolean
): DraftResult {
  const modeName = map?.gameMode?.name ?? 'Gem Grab';
  const mapName = map?.name ?? '';
  const mapNameEs = translateMapName(mapName);
  const mapNorm = normalizeKey(mapName);
  const modeLower = modeName.toLowerCase();

  const enemies = enemySlugs
    .map((slug) => brawlers.find((b) => b.slug === slug))
    .filter((b): b is EnrichedBrawler => Boolean(b));

  const enemySet = new Set(enemySlugs);

  // Baneos prioritarios del mapa y modo
  const bans: DraftRecommendation[] = brawlers
    .filter((b) => b.meta !== null && !enemySet.has(b.slug))
    .map((b) => {
      const meta = b.meta!;
      let score = TIER_SCORE[meta.tier3v3];
      const reasons: string[] = [];

      if (meta.bestMaps.some((m) => normalizeKey(m) === mapNorm)) {
        score += 38;
        reasons.push(`Domina ${mapNameEs}`);
      } else if (meta.bestModes.some((m) => m.toLowerCase() === modeLower)) {
        score += 18;
        reasons.push(`Domina ${translateMode(modeName)}`);
      }
      if (meta.avoidMaps.some((m) => normalizeKey(m) === mapNorm)) {
        score -= 35;
      }
      if (meta.tier3v3 === 'S') {
        score += 18;
        reasons.push('Tier S actual');
      }
      if (meta.hasBuffies) {
        score += 6;
      }
      if (reasons.length === 0) {
        reasons.push(`Amenaza Tier ${meta.tier3v3}`);
      }

      return {
        brawler: b,
        score,
        ownedMax: Boolean(garage[b.slug]?.level11),
        reasons,
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 4);

  // Primeras elecciones o mejores respuestas
  const candidatePool = brawlers.filter(
    (b) =>
      b.meta !== null &&
      !enemySet.has(b.slug) &&
      (!onlyMyGarage || Boolean(garage[b.slug]?.level11))
  );

  const picks: DraftRecommendation[] = candidatePool
    .map((b) => {
      const meta = b.meta!;
      let score = TIER_SCORE[meta.tier3v3] * 0.5;
      const reasons: string[] = [];
      const ownedMax = Boolean(garage[b.slug]?.level11);

      if (meta.bestMaps.some((m) => normalizeKey(m) === mapNorm)) {
        score += 34;
        reasons.push(`Ideal en ${mapNameEs}`);
      } else if (meta.bestModes.some((m) => m.toLowerCase() === modeLower)) {
        score += 18;
        reasons.push(`Fuerte en ${translateMode(modeName)}`);
      }
      if (meta.avoidMaps.some((m) => normalizeKey(m) === mapNorm)) {
        score -= 36;
      }

      for (const enemy of enemies) {
        const enemySlug = enemy.slug;
        const iCounterEnemy = meta.strongAgainst.some(
          (name) => slugifyBrawler(name) === enemySlug
        );
        const enemyCountersMe = meta.weakAgainst.some(
          (name) => slugifyBrawler(name) === enemySlug
        );
        const enemyExplicitWeakToMe = enemy.meta?.weakAgainst.some(
          (name) => slugifyBrawler(name) === b.slug
        );
        const enemyExplicitStrongVsMe = enemy.meta?.strongAgainst.some(
          (name) => slugifyBrawler(name) === b.slug
        );

        if (iCounterEnemy || enemyExplicitWeakToMe) {
          score += 36;
          reasons.push(`Mejor respuesta ante ${enemy.api.name}`);
        } else {
          const goodClasses = CLASS_COUNTER_BONUS[enemy.api.class.name] ?? [];
          if (goodClasses.includes(b.api.class.name)) {
            score += 14;
            reasons.push(`Ventaja ante ${translateClass(enemy.api.class.name)}`);
          }
        }

        if (enemyCountersMe || enemyExplicitStrongVsMe) {
          score -= 34;
        }
      }

      if (ownedMax) {
        score += 22;
        reasons.unshift('En tu Garaje (Niv. 11)');
      }

      if (reasons.length === 0) {
        reasons.push(
          enemies.length === 0
            ? `Primera elección Tier ${meta.tier3v3}`
            : `Elección segura Tier ${meta.tier3v3}`
        );
      }

      return {
        brawler: b,
        score,
        ownedMax,
        reasons: Array.from(new Set(reasons)).slice(0, 3),
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 8);

  return { bans, picks };
}

export interface DuelComparison {
  winner: 'A' | 'B' | 'even';
  headline: string;
  summary: string;
  tips: string[];
  scoreA: number;
  scoreB: number;
}

export function compare1v1(
  a: EnrichedBrawler,
  b: EnrichedBrawler
): DuelComparison {
  if (a.slug === b.slug) {
    return {
      winner: 'even',
      headline: 'Duelo Espejo (50% / 50%)',
      summary: 'Mismo brawler: decide el momento exacto del Gadget, la posición y el primer impacto.',
      tips: [
        'Guarda tu Gadget defensivo o de movilidad para responder después del rival.',
        'Juega alrededor de coberturas para obligar al oponente a gastar munición primero.',
      ],
      scoreA: 50,
      scoreB: 50,
    };
  }

  let advA = 0;
  const tips: string[] = [];

  const aStrongVsB = a.meta?.strongAgainst.some(
    (name) => slugifyBrawler(name) === b.slug
  );
  const aWeakVsB = a.meta?.weakAgainst.some(
    (name) => slugifyBrawler(name) === b.slug
  );
  const bStrongVsA = b.meta?.strongAgainst.some(
    (name) => slugifyBrawler(name) === a.slug
  );
  const bWeakVsA = b.meta?.weakAgainst.some(
    (name) => slugifyBrawler(name) === a.slug
  );

  if (aStrongVsB || bWeakVsA) {
    advA += 28;
    tips.push(`${a.api.name} tiene ventaja directa de habilidades sobre ${b.api.name}.`);
  }
  if (bStrongVsA || aWeakVsB) {
    advA -= 28;
    tips.push(`${b.api.name} castiga naturalmente los puntos débiles de ${a.api.name}.`);
  }

  // Class triangle
  const aCountersBClass = (CLASS_COUNTER_BONUS[b.api.class.name] ?? []).includes(
    a.api.class.name
  );
  const bCountersAClass = (CLASS_COUNTER_BONUS[a.api.class.name] ?? []).includes(
    b.api.class.name
  );
  if (aCountersBClass && !bCountersAClass) {
    advA += 12;
    tips.push(
      `Por rol, un ${translateClass(a.api.class.name)} suele imponerse ante un ${translateClass(b.api.class.name)}.`
    );
  } else if (bCountersAClass && !aCountersBClass) {
    advA -= 12;
    tips.push(
      `Por rol, un ${translateClass(b.api.class.name)} suele incomodar mucho a un ${translateClass(a.api.class.name)}.`
    );
  }

  // Solo tier weight
  const soloA = a.meta ? TIER_SCORE[a.meta.tierSolo] : 50;
  const soloB = b.meta ? TIER_SCORE[b.meta.tierSolo] : 50;
  advA += (soloA - soloB) * 0.28;

  // Buffies advantage
  if (a.meta?.hasBuffies && !b.meta?.hasBuffies) {
    advA += 6;
    tips.push(`${a.api.name} ya cuenta con mejoras de Buffies activas.`);
  } else if (b.meta?.hasBuffies && !a.meta?.hasBuffies) {
    advA -= 6;
    tips.push(`${b.api.name} cuenta con ventaja de Buffies desbloqueados.`);
  }

  if (tips.length === 0) {
    tips.push('Duelo equilibrado que depende del mapa (muros frente a campo abierto).');
    tips.push('Quien cargue antes el Súper o la Hipercarga tomará el control del 1v1.');
  } else {
    tips.push(
      'En mapa abierto gana quien gestione mejor el alcance; entre muros manda el daño explosivo y el control de masas.'
    );
  }

  const clamped = Math.max(-40, Math.min(40, Math.round(advA)));
  const scoreA = 50 + clamped;
  const scoreB = 50 - clamped;

  let winner: 'A' | 'B' | 'even' = 'even';
  let headline = 'Duelo Muy Igualado';
  let summary = `${a.api.name} y ${b.api.name} tienen herramientas para ganarse mutuamente según el mapa.`;

  if (clamped >= 10) {
    winner = 'A';
    headline = `Ventaja para ${a.api.name}`;
    summary = `${a.api.name} parte favorito en este 1v1 (${scoreA}% frente a ${scoreB}%) por enfrentamiento directo y estado en el meta.`;
  } else if (clamped <= -10) {
    winner = 'B';
    headline = `Ventaja para ${b.api.name}`;
    summary = `${b.api.name} parte favorito en este 1v1 (${scoreB}% frente a ${scoreA}%) por enfrentamiento directo y estado en el meta.`;
  }

  return { winner, headline, summary, tips: tips.slice(0, 3), scoreA, scoreB };
}

export interface UpgradeRecommendation {
  brawler: EnrichedBrawler;
  priorityScore: number;
  reasons: string[];
}

export interface AccountCoverageReport {
  missingClasses: string[];
  missingModes: string[];
  recommendations: UpgradeRecommendation[];
}

const RANKED_MODES = [
  'Gem Grab',
  'Brawl Ball',
  'Hot Zone',
  'Knockout',
  'Bounty',
  'Heist',
];

const ALL_CLASSES = Object.keys(CLASS_ES);

export function computeUpgradePriorities(
  brawlers: EnrichedBrawler[],
  garage: GarageState
): AccountCoverageReport {
  const maxed = brawlers.filter((b) => Boolean(garage[b.slug]?.level11));

  const coveredClasses = new Set(maxed.map((b) => b.api.class.name));
  const missingClasses = ALL_CLASSES.filter((c) => !coveredClasses.has(c));

  const coveredModes = new Set<string>();
  for (const b of maxed) {
    if (b.meta) {
      b.meta.bestModes.forEach((m) => coveredModes.add(m));
    }
  }
  const missingModes = RANKED_MODES.filter((m) => !coveredModes.has(m));

  const candidates = brawlers
    .filter((b) => b.meta !== null && !garage[b.slug]?.level11)
    .map((b) => {
      const meta = b.meta!;
      let score = TIER_SCORE[meta.tier3v3] + TIER_SCORE[meta.tierSolo] * 0.25;
      const reasons: string[] = [];

      if (meta.tier3v3 === 'S') {
        score += 20;
        reasons.push('Dominante Tier S');
      } else if (meta.tier3v3 === 'A') {
        score += 10;
        reasons.push('Elección estable Tier A');
      }

      if (missingClasses.includes(b.api.class.name)) {
        score += 28;
        reasons.push(`Cubre tu hueco de ${translateClass(b.api.class.name)}`);
      }

      const filledModes = meta.bestModes.filter((m) => missingModes.includes(m));
      if (filledModes.length > 0) {
        score += filledModes.length * 16;
        reasons.push(
          `Te abre ${filledModes.slice(0, 2).map((m) => translateMode(m)).join(' y ')}`
        );
      }

      if (meta.bestModes.length >= 4) {
        score += 10;
        reasons.push('Muy versátil en Competitivo');
      }

      if (meta.hasBuffies) {
        score += 8;
        reasons.push('Tiene Buffies disponibles');
      }

      if (reasons.length === 0) {
        reasons.push('Excelente relación calidad/recursos');
      }

      return {
        brawler: b,
        priorityScore: Math.round(score),
        reasons: reasons.slice(0, 3),
      };
    })
    .sort((a, b) => b.priorityScore - a.priorityScore)
    .slice(0, 5);

  return {
    missingClasses,
    missingModes,
    recommendations: candidates,
  };
}
