import { useMemo, useState } from 'react';
import { Ban, Check, Crown, Flame, Plus, Search, ShieldAlert, X } from 'lucide-react';
import type { ApiMap, EnrichedBrawler, GarageState } from '../types/brawl';
import {
  TIER_STYLES,
  getLocalizedMapLabel,
  mapMatchesQuery,
  normalizeKey,
  translateMapName,
  translateMode,
} from '../utils/brawlerMatch';
import { computeDraft } from '../utils/recommendations';
import { BrawlerAvatar } from './BrawlerAvatar';

interface DraftViewProps {
  maps: ApiMap[];
  brawlers: EnrichedBrawler[];
  garage: GarageState;
  onSelectBrawler: (slug: string) => void;
}

const RANKED_MODES = [
  'Gem Grab',
  'Brawl Ball',
  'Hot Zone',
  'Knockout',
  'Bounty',
  'Heist',
];

const RANKED_ROTATION_BY_MODE: Record<string, string[]> = {
  'Gem Grab': ['Double Swoosh', 'Gem Fort', 'Hard Rock Mine', 'Undermine'],
  'Brawl Ball': ['Center Stage', 'Pinball Dreams', 'Sneaky Fields', 'Triple Dribble'],
  'Hot Zone': ['Dueling Beetles', 'Open Business', 'Parallel Plays', 'Ring Of Fire'],
  Knockout: ['Belles Rock', 'Flaring Phoenix', 'New Horizons', 'Out In The Open'],
  Bounty: ['Dry Season', 'Hideout', 'Layer Cake', 'Shooting Star'],
  Heist: ['Bridge Too Far', 'Hot Potato', 'Kaboom Canyon', 'Safe Zone'],
};

export function DraftView({
  maps,
  brawlers,
  garage,
  onSelectBrawler,
}: DraftViewProps) {
  const [selectedMode, setSelectedMode] = useState<string>('Brawl Ball');
  const [selectedMapId, setSelectedMapId] = useState<number | null>(null);
  const [mapSearch, setMapSearch] = useState('');
  const [enemySlugs, setEnemySlugs] = useState<string[]>([]);
  const [onlyMyGarage, setOnlyMyGarage] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [enemySearch, setEnemySearch] = useState('');

  const rankedNormSet = useMemo(() => {
    const list = RANKED_ROTATION_BY_MODE[selectedMode] ?? [];
    return new Set(list.map((name) => normalizeKey(name)));
  }, [selectedMode]);

  const { rankedMaps, otherMaps, allModeMaps } = useMemo(() => {
    const byName = new Map<string, ApiMap>();
    for (const m of maps) {
      if (m.gameMode?.name !== selectedMode) continue;
      const key = normalizeKey(m.name);
      const existing = byName.get(key);
      if (!existing || (m.version ?? 0) > (existing.version ?? 0)) {
        byName.set(key, m);
      }
    }

    const ranked: ApiMap[] = [];
    const others: ApiMap[] = [];
    for (const m of byName.values()) {
      if (rankedNormSet.has(normalizeKey(m.name))) {
        ranked.push(m);
      } else {
        others.push(m);
      }
    }

    const sortEs = (a: ApiMap, b: ApiMap) =>
      translateMapName(a.name).localeCompare(translateMapName(b.name), 'es');

    ranked.sort(sortEs);
    others.sort(sortEs);

    return {
      rankedMaps: ranked,
      otherMaps: others,
      allModeMaps: [...ranked, ...others],
    };
  }, [maps, selectedMode, rankedNormSet]);

  const filteredRankedMaps = useMemo(() => {
    if (!mapSearch.trim()) return rankedMaps;
    return rankedMaps.filter((m) => mapMatchesQuery(m.name, mapSearch));
  }, [rankedMaps, mapSearch]);

  const filteredOtherMaps = useMemo(() => {
    if (!mapSearch.trim()) return otherMaps;
    return otherMaps.filter((m) => mapMatchesQuery(m.name, mapSearch));
  }, [otherMaps, mapSearch]);

  const filteredAllModeMaps = useMemo(
    () => [...filteredRankedMaps, ...filteredOtherMaps],
    [filteredRankedMaps, filteredOtherMaps]
  );

  const activeMap = useMemo(() => {
    if (allModeMaps.length === 0) return null;
    if (mapSearch.trim() && filteredAllModeMaps.length > 0) {
      return (
        filteredAllModeMaps.find((m) => m.id === selectedMapId) ??
        filteredAllModeMaps[0]
      );
    }
    return allModeMaps.find((m) => m.id === selectedMapId) ?? allModeMaps[0];
  }, [allModeMaps, filteredAllModeMaps, mapSearch, selectedMapId]);

  const activeMapLabel = activeMap ? getLocalizedMapLabel(activeMap.name) : null;
  const activeIsRanked = activeMap
    ? rankedNormSet.has(normalizeKey(activeMap.name))
    : false;

  const draft = useMemo(
    () => computeDraft(activeMap, enemySlugs, brawlers, garage, onlyMyGarage),
    [activeMap, enemySlugs, brawlers, garage, onlyMyGarage]
  );

  const selectedEnemies = useMemo(
    () =>
      enemySlugs
        .map((s) => brawlers.find((b) => b.slug === s))
        .filter((b): b is EnrichedBrawler => Boolean(b)),
    [enemySlugs, brawlers]
  );

  const pickerCandidates = useMemo(() => {
    const q = enemySearch.trim().toLowerCase();
    return brawlers.filter(
      (b) =>
        !enemySlugs.includes(b.slug) &&
        (!q || b.api.name.toLowerCase().includes(q))
    );
  }, [brawlers, enemySlugs, enemySearch]);

  const handleSelectMode = (mode: string) => {
    setSelectedMode(mode);
    setSelectedMapId(null);
    setMapSearch('');
  };

  const addEnemy = (slug: string) => {
    if (enemySlugs.length >= 3 || enemySlugs.includes(slug)) return;
    setEnemySlugs((prev) => [...prev, slug]);
    setPickerOpen(false);
    setEnemySearch('');
  };

  const removeEnemy = (slug: string) => {
    setEnemySlugs((prev) => prev.filter((s) => s !== slug));
  };

  return (
    <section className="space-y-4 animate-fade-in">
      <div>
        <h1 className="font-display text-2xl font-extrabold tracking-wide text-white sm:text-3xl">
          ASISTENTE DE SELECCIÓN (DRAFT)
        </h1>
        <p className="text-xs text-slate-400">
          Elige el mapa y las elecciones rivales (1 a 3) para ver baneos prioritarios y tus mejores respuestas.
        </p>
      </div>

      {/* Mode Tabs */}
      <div className="relative -mx-3.5 sm:mx-0">
        <div className="flex gap-1.5 overflow-x-auto scroll-smooth px-3.5 pr-10 pb-1 scrollbar-none [touch-action:pan-x_pan-y] sm:px-0 sm:pr-0">
          {RANKED_MODES.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => handleSelectMode(m)}
              className={`shrink-0 rounded-xl border px-3 py-2 text-xs font-extrabold transition ${
                selectedMode === m
                  ? 'border-[#F5B800] bg-[#F5B800] text-[#080C14]'
                  : 'border-[#1F2D45] bg-[#0F1624] text-slate-300'
              }`}
            >
              {translateMode(m)}
            </button>
          ))}
        </div>
        <div
          className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-[#080C14] via-[#080C14]/85 to-transparent sm:hidden"
          aria-hidden="true"
        />
      </div>

      {/* Highlighted Ranked Rotation + Bilingual Search + Map Selector */}
      <div className="space-y-3 rounded-2xl border border-[#1F2D45] bg-[#0F1624] p-3">
        {/* Highlighted Current Ranked Rotation Group */}
        {rankedMaps.length > 0 && (
          <div className="rounded-xl border border-[#F5B800]/35 bg-[#F5B800]/8 p-2.5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#FFD43B]">
                <Flame className="h-3.5 w-3.5 shrink-0" />
                <span>Rotación actual de Competitivo (Ranked)</span>
              </span>
              <span className="text-[10px] font-semibold text-slate-400">
                {translateMode(selectedMode)} · 4 mapas oficiales
              </span>
            </div>

            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
              {rankedMaps.map((m) => {
                const label = getLocalizedMapLabel(m.name);
                const isSelected = activeMap?.id === m.id;
                return (
                  <button
                    key={`ranked-${m.id}`}
                    type="button"
                    onClick={() => {
                      setSelectedMapId(m.id);
                      setMapSearch('');
                    }}
                    className={`min-w-0 rounded-xl border px-2.5 py-2 text-left transition active:scale-95 ${
                      isSelected
                        ? 'border-[#F5B800] bg-[#F5B800] text-[#080C14] shadow-sm'
                        : 'border-[#1F2D45] bg-[#0B111D] text-white hover:border-[#F5B800]/60'
                    }`}
                  >
                    <span className="block truncate text-xs font-extrabold leading-tight">
                      {label.primary}
                    </span>
                    {label.englishRef && (
                      <span
                        className={`block truncate text-[10px] font-medium leading-tight ${
                          isSelected ? 'text-[#080C14]/75' : 'text-slate-400'
                        }`}
                      >
                        ({label.englishRef})
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="flex items-start gap-3">
          {activeMap && activeMap.imageUrl && (
            <img
              src={activeMap.imageUrl}
              alt={activeMapLabel?.primary ?? activeMap.name}
              referrerPolicy="no-referrer"
              className="h-20 w-16 shrink-0 rounded-xl border border-[#1F2D45] bg-[#080C14] object-contain p-1"
            />
          )}
          <div className="min-w-0 flex-1 space-y-2">
            <div>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                  Mapa de {translateMode(selectedMode)}
                </span>
                {activeIsRanked && (
                  <span className="rounded bg-[#F5B800]/20 px-1.5 py-0.5 text-[9px] font-extrabold text-[#FFD43B]">
                    Ranked
                  </span>
                )}
              </div>
              {activeMapLabel && (
                <div className="mt-0.5 flex flex-wrap items-baseline gap-1.5">
                  <p className="break-words text-base font-extrabold leading-tight text-white">
                    {activeMapLabel.primary}
                  </p>
                  {activeMapLabel.englishRef && (
                    <span className="break-words text-[11px] font-medium text-slate-400">
                      ({activeMapLabel.englishRef})
                    </span>
                  )}
                </div>
              )}
            </div>

            <div className="grid min-w-0 gap-2 sm:grid-cols-2">
              <div className="relative min-w-0">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={mapSearch}
                  onChange={(e) => setMapSearch(e.target.value)}
                  placeholder="Buscar mapa (español o inglés)..."
                  aria-label="Buscar mapa en español o inglés"
                  className="w-full min-w-0 rounded-xl border border-[#1F2D45] bg-[#080C14] py-2 pl-8 pr-3 text-xs font-medium text-white placeholder:text-slate-500 focus:border-[#F5B800] focus:outline-none"
                />
              </div>

              <select
                id="draft-map-select"
                aria-label={`Seleccionar mapa de ${translateMode(selectedMode)}`}
                value={activeMap?.id ?? ''}
                onChange={(e) => setSelectedMapId(Number(e.target.value))}
                className="w-full min-w-0 max-w-full rounded-xl border border-[#1F2D45] bg-[#162033] px-3 py-2 text-xs font-bold text-white focus:border-[#F5B800] focus:outline-none"
              >
                {filteredAllModeMaps.length === 0 ? (
                  <option value="" disabled>
                    Sin coincidencias en {translateMode(selectedMode)}
                  </option>
                ) : (
                  <>
                    {filteredRankedMaps.length > 0 && (
                      <optgroup label="Rotación actual de Competitivo (Ranked)">
                        {filteredRankedMaps.map((m) => {
                          const label = getLocalizedMapLabel(m.name);
                          return (
                            <option key={m.id} value={m.id}>
                              {label.englishRef
                                ? `${label.primary} (${label.englishRef})`
                                : label.primary}
                            </option>
                          );
                        })}
                      </optgroup>
                    )}
                    {filteredOtherMaps.length > 0 && (
                      <optgroup label={`Otros mapas de ${translateMode(selectedMode)}`}>
                        {filteredOtherMaps.map((m) => {
                          const label = getLocalizedMapLabel(m.name);
                          return (
                            <option key={m.id} value={m.id}>
                              {label.englishRef
                                ? `${label.primary} (${label.englishRef})`
                                : label.primary}
                            </option>
                          );
                        })}
                      </optgroup>
                    )}
                  </>
                )}
              </select>
            </div>
          </div>
        </div>

        {mapSearch.trim() !== '' && (
          <div className="border-t border-[#1F2D45] pt-2">
            {filteredAllModeMaps.length === 0 ? (
              <p className="text-[11px] text-slate-400">
                No se encontró ningún mapa con «{mapSearch}» en {translateMode(selectedMode)}.
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {filteredAllModeMaps.slice(0, 8).map((m) => {
                  const label = getLocalizedMapLabel(m.name);
                  const isActive = activeMap?.id === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setSelectedMapId(m.id)}
                      className={`rounded-lg border px-2.5 py-1 text-left transition ${
                        isActive
                          ? 'border-[#F5B800] bg-[#F5B800]/15'
                          : 'border-[#1F2D45] bg-[#162033]/70 hover:border-slate-500'
                      }`}
                    >
                      <span className="block text-xs font-bold text-white">
                        {label.primary}
                      </span>
                      {label.englishRef && (
                        <span className="block text-[10px] text-slate-400">
                          ({label.englishRef})
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Enemy Picks Selector (1 to 3) */}
      <div className="rounded-2xl border border-[#1F2D45] bg-[#0F1624] p-3.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <h2 className="break-words text-xs font-extrabold uppercase tracking-wider text-rose-400">
              Elecciones del Equipo Rival ({enemySlugs.length}/3)
            </h2>
            <p className="break-words text-[11px] text-slate-400">
              Opcional: añade de 1 a 3 rivales para calcular las mejores respuestas (sin rivales verás las mejores primeras elecciones).
            </p>
          </div>
          {enemySlugs.length > 0 && (
            <button
              type="button"
              onClick={() => setEnemySlugs([])}
              className="shrink-0 rounded-lg border border-[#1F2D45] bg-[#162033] px-2.5 py-1 text-[11px] font-bold text-slate-300"
            >
              Reiniciar
            </button>
          )}
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2">
          {[0, 1, 2].map((slotIdx) => {
            const enemy = selectedEnemies[slotIdx];
            if (enemy) {
              return (
                <div
                  key={enemy.slug}
                  className="relative flex flex-col items-center rounded-xl border border-rose-500/40 bg-rose-500/10 p-2"
                >
                  <button
                    type="button"
                    onClick={() => removeEnemy(enemy.slug)}
                    aria-label={`Quitar ${enemy.api.name}`}
                    className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-[#080C14]/90 text-slate-300 hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                  <BrawlerAvatar
                    name={enemy.api.name}
                    imageUrl={enemy.api.imageUrl}
                    imageUrl2={enemy.api.imageUrl2}
                    rarityColor={enemy.api.rarity?.color}
                    className="h-11 w-11"
                    roundedClassName="rounded-lg"
                  />
                  <span className="mt-1 w-full truncate text-center text-xs font-bold text-white">
                    {enemy.api.name}
                  </span>
                </div>
              );
            }

            return (
              <button
                key={slotIdx}
                type="button"
                onClick={() => setPickerOpen(true)}
                className="flex min-h-[82px] flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-[#1F2D45] bg-[#080C14]/60 p-2 text-slate-400 transition hover:border-[#1FA8FF] hover:text-white active:scale-95"
              >
                <Plus className="h-5 w-5" />
                <span className="text-[11px] font-bold">Rival {slotIdx + 1}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Recommended Bans */}
      <div className="rounded-2xl border border-rose-500/30 bg-[#0F1624] p-3.5">
        <h2 className="flex flex-wrap items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-rose-400">
          <Ban className="h-4 w-4 shrink-0" />
          <span>
            Baneos Prioritarios en {activeMapLabel ? activeMapLabel.primary : ''}
          </span>
        </h2>
        <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {draft.bans.map((ban) => (
            <button
              key={ban.brawler.slug}
              type="button"
              onClick={() => onSelectBrawler(ban.brawler.slug)}
              className="flex items-center gap-2 rounded-xl border border-[#1F2D45] bg-[#162033]/80 p-2 text-left transition hover:border-rose-400 active:scale-95"
            >
              <BrawlerAvatar
                name={ban.brawler.api.name}
                imageUrl={ban.brawler.api.imageUrl}
                imageUrl2={ban.brawler.api.imageUrl2}
                rarityColor={ban.brawler.api.rarity?.color}
                className="h-10 w-10"
                roundedClassName="rounded-lg"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-1">
                  <span className="truncate text-xs font-extrabold text-white">
                    {ban.brawler.api.name}
                  </span>
                  {ban.brawler.meta && (
                    <span
                      className={`rounded px-1 text-[9px] font-extrabold ${TIER_STYLES[ban.brawler.meta.tier3v3].badge}`}
                    >
                      {ban.brawler.meta.tier3v3}
                    </span>
                  )}
                </div>
                <p className="truncate text-[10px] text-rose-300">
                  {ban.reasons[0]}
                </p>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Best Picks / Counter Picks */}
      <div className="rounded-2xl border border-emerald-500/30 bg-[#0F1624] p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-emerald-400">
            <ShieldAlert className="h-4 w-4" />
            <span>
              {enemySlugs.length === 0
                ? 'Mejores Primeras Elecciones'
                : 'Mejores Respuestas (Última Elección)'}
            </span>
          </h2>

          <button
            type="button"
            onClick={() => setOnlyMyGarage((v) => !v)}
            className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[11px] font-bold transition ${
              onlyMyGarage
                ? 'border-[#F5B800] bg-[#F5B800]/15 text-[#FFD43B]'
                : 'border-[#1F2D45] bg-[#162033] text-slate-300'
            }`}
          >
            <Crown className="h-3.5 w-3.5" />
            <span>Solo mi Garaje al Nivel 11</span>
          </button>
        </div>

        {draft.picks.length === 0 ? (
          <p className="mt-3 text-xs text-slate-400">
            No tienes brawlers analizados marcados al Nivel 11 en tu Garaje todavía. Desactiva el filtro o marca tus brawlers al Nivel 11 en Mi Garaje.
          </p>
        ) : (
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {draft.picks.map((pick, idx) => (
              <button
                key={pick.brawler.slug}
                type="button"
                onClick={() => onSelectBrawler(pick.brawler.slug)}
                className={`flex items-center gap-3 rounded-xl border p-2.5 text-left transition active:scale-[0.99] ${
                  pick.ownedMax
                    ? 'border-[#F5B800]/75 bg-[#F5B800]/10'
                    : 'border-[#1F2D45] bg-[#162033]/70 hover:border-slate-500'
                }`}
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#080C14] text-xs font-extrabold text-slate-300">
                  #{idx + 1}
                </span>
                <BrawlerAvatar
                  name={pick.brawler.api.name}
                  imageUrl={pick.brawler.api.imageUrl}
                  imageUrl2={pick.brawler.api.imageUrl2}
                  rarityColor={pick.brawler.api.rarity?.color}
                  className="h-12 w-12"
                  roundedClassName="rounded-lg"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-sm font-extrabold text-white">
                      {pick.brawler.api.name}
                    </span>
                    {pick.ownedMax && (
                      <span className="flex items-center gap-0.5 rounded bg-[#F5B800] px-1.5 py-0.5 text-[9px] font-extrabold text-[#080C14]">
                        <Crown className="h-2.5 w-2.5" />
                        Niv 11
                      </span>
                    )}
                    {pick.brawler.meta && (
                      <span
                        className={`rounded px-1.5 py-0.5 text-[9px] font-extrabold ${TIER_STYLES[pick.brawler.meta.tier3v3].badge}`}
                      >
                        {pick.brawler.meta.tier3v3}
                      </span>
                    )}
                  </div>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {pick.reasons.map((r) => (
                      <span
                        key={r}
                        className="inline-flex items-center gap-0.5 rounded bg-[#080C14]/80 px-1.5 py-0.5 text-[10px] font-semibold text-slate-300"
                      >
                        <Check className="h-2.5 w-2.5 text-emerald-400" />
                        {r}
                      </span>
                    ))}
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Enemy Picker Modal */}
      {pickerOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4 animate-fade-in"
          role="dialog"
          aria-modal="true"
          onClick={() => setPickerOpen(false)}
        >
          <div
            className="flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-[#1F2D45] bg-[#0B111D] sm:rounded-3xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex shrink-0 items-center justify-between border-b border-[#1F2D45] p-3.5">
              <h3 className="text-sm font-extrabold text-white">
                Elegir Brawler Rival
              </h3>
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                aria-label="Cerrar selector"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#162033] text-slate-300 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="shrink-0 border-b border-[#1F2D45] p-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  autoFocus
                  value={enemySearch}
                  onChange={(e) => setEnemySearch(e.target.value)}
                  placeholder="Buscar brawler enemigo..."
                  className="w-full rounded-xl border border-[#1F2D45] bg-[#0F1624] py-2.5 pl-9 pr-3 text-sm text-white focus:border-[#F5B800] focus:outline-none"
                />
              </div>
            </div>
            <div className="grid flex-1 grid-cols-3 gap-2 overflow-y-auto p-3 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:grid-cols-4 sm:pb-3">
              {pickerCandidates.map((b) => (
                <button
                  key={b.slug}
                  type="button"
                  onClick={() => addEnemy(b.slug)}
                  className="flex min-w-0 flex-col items-center rounded-xl border border-[#1F2D45] bg-[#0F1624] p-2 text-center hover:border-rose-400 active:scale-95"
                >
                  <BrawlerAvatar
                    name={b.api.name}
                    imageUrl={b.api.imageUrl}
                    imageUrl2={b.api.imageUrl2}
                    rarityColor={b.api.rarity?.color}
                    className="h-11 w-11"
                    roundedClassName="rounded-lg"
                  />
                  <span className="mt-1 w-full truncate text-[11px] font-bold text-white">
                    {b.api.name}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
