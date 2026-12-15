import { useMemo, useState } from 'react';
import { Ban, Check, Crown, Plus, Search, ShieldAlert, X } from 'lucide-react';
import type { ApiMap, EnrichedBrawler, GarageState } from '../types/brawl';
import {
  TIER_STYLES,
  getLocalizedMapLabel,
  mapMatchesQuery,
  translateMapName,
  translateMode,
} from '../utils/brawlerMatch';
import { computeDraft } from '../utils/recommendations';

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

  const modeMaps = useMemo(() => {
    const byName = new Map<string, ApiMap>();
    for (const m of maps) {
      if (m.gameMode?.name !== selectedMode) continue;
      const key = m.name.toLowerCase();
      const existing = byName.get(key);
      if (!existing || (m.version ?? 0) > (existing.version ?? 0)) {
        byName.set(key, m);
      }
    }
    return Array.from(byName.values()).sort((a, b) =>
      translateMapName(a.name).localeCompare(translateMapName(b.name), 'es')
    );
  }, [maps, selectedMode]);

  const filteredModeMaps = useMemo(() => {
    if (!mapSearch.trim()) return modeMaps;
    return modeMaps.filter((m) => mapMatchesQuery(m.name, mapSearch));
  }, [modeMaps, mapSearch]);

  const activeMap = useMemo(() => {
    if (modeMaps.length === 0) return null;
    if (mapSearch.trim() && filteredModeMaps.length > 0) {
      return filteredModeMaps.find((m) => m.id === selectedMapId) ?? filteredModeMaps[0];
    }
    return modeMaps.find((m) => m.id === selectedMapId) ?? modeMaps[0];
  }, [modeMaps, filteredModeMaps, mapSearch, selectedMapId]);

  const activeMapLabel = activeMap ? getLocalizedMapLabel(activeMap.name) : null;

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
      <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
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

      {/* Map Selector + Bilingual Search + Preview */}
      <div className="space-y-3 rounded-2xl border border-[#1F2D45] bg-[#0F1624] p-3">
        <div className="flex items-start gap-3">
          {activeMap && (
            <img
              src={activeMap.imageUrl}
              alt={activeMapLabel?.primary ?? activeMap.name}
              className="h-20 w-16 shrink-0 rounded-xl border border-[#1F2D45] bg-[#080C14] object-contain p-1"
            />
          )}
          <div className="min-w-0 flex-1 space-y-2">
            <div>
              <span className="block text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                Mapa de {translateMode(selectedMode)}
              </span>
              {activeMapLabel && (
                <div className="mt-0.5 flex flex-wrap items-baseline gap-1.5">
                  <p className="text-base font-extrabold leading-tight text-white">
                    {activeMapLabel.primary}
                  </p>
                  {activeMapLabel.englishRef && (
                    <span className="text-[11px] font-medium text-slate-400">
                      ({activeMapLabel.englishRef})
                    </span>
                  )}
                </div>
              )}
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={mapSearch}
                  onChange={(e) => setMapSearch(e.target.value)}
                  placeholder="Buscar mapa (español o inglés)..."
                  aria-label="Buscar mapa en español o inglés"
                  className="w-full rounded-xl border border-[#1F2D45] bg-[#080C14] py-2 pl-8 pr-3 text-xs font-medium text-white placeholder:text-slate-500 focus:border-[#F5B800] focus:outline-none"
                />
              </div>

              <select
                id="draft-map-select"
                aria-label={`Seleccionar mapa de ${translateMode(selectedMode)}`}
                value={activeMap?.id ?? ''}
                onChange={(e) => setSelectedMapId(Number(e.target.value))}
                className="w-full rounded-xl border border-[#1F2D45] bg-[#162033] px-3 py-2 text-xs font-bold text-white focus:border-[#F5B800] focus:outline-none"
              >
                {filteredModeMaps.length === 0 ? (
                  <option value="" disabled>
                    Sin coincidencias en {translateMode(selectedMode)}
                  </option>
                ) : (
                  filteredModeMaps.map((m) => {
                    const label = getLocalizedMapLabel(m.name);
                    return (
                      <option key={m.id} value={m.id}>
                        {label.englishRef
                          ? `${label.primary} (${label.englishRef})`
                          : label.primary}
                      </option>
                    );
                  })
                )}
              </select>
            </div>
          </div>
        </div>

        {mapSearch.trim() !== '' && (
          <div className="border-t border-[#1F2D45] pt-2">
            {filteredModeMaps.length === 0 ? (
              <p className="text-[11px] text-slate-400">
                No se encontró ningún mapa con «{mapSearch}» en {translateMode(selectedMode)}.
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {filteredModeMaps.slice(0, 8).map((m) => {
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
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-rose-400">
              Elecciones del Equipo Rival ({enemySlugs.length}/3)
            </h2>
            <p className="text-[11px] text-slate-400">
              Opcional: añade de 1 a 3 rivales para calcular las mejores respuestas (sin rivales verás las mejores primeras elecciones).
            </p>
          </div>
          {enemySlugs.length > 0 && (
            <button
              type="button"
              onClick={() => setEnemySlugs([])}
              className="rounded-lg border border-[#1F2D45] bg-[#162033] px-2.5 py-1 text-[11px] font-bold text-slate-300"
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
                  <img
                    src={enemy.api.imageUrl2 || enemy.api.imageUrl}
                    alt={enemy.api.name}
                    className="h-11 w-11 object-contain"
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
              <img
                src={ban.brawler.api.imageUrl2 || ban.brawler.api.imageUrl}
                alt={ban.brawler.api.name}
                className="h-10 w-10 shrink-0 object-contain"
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
                <img
                  src={pick.brawler.api.imageUrl2 || pick.brawler.api.imageUrl}
                  alt={pick.brawler.api.name}
                  className="h-12 w-12 shrink-0 object-contain"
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
            className="flex max-h-[82vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-[#1F2D45] bg-[#0B111D] sm:rounded-3xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#1F2D45] p-3.5">
              <h3 className="text-sm font-extrabold text-white">
                Elegir Brawler Rival
              </h3>
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                className="rounded-xl bg-[#162033] p-2 text-slate-300"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="border-b border-[#1F2D45] p-3">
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
            <div className="grid grid-cols-3 gap-2 overflow-y-auto p-3 sm:grid-cols-4">
              {pickerCandidates.map((b) => (
                <button
                  key={b.slug}
                  type="button"
                  onClick={() => addEnemy(b.slug)}
                  className="flex flex-col items-center rounded-xl border border-[#1F2D45] bg-[#0F1624] p-2 text-center hover:border-rose-400 active:scale-95"
                >
                  <img
                    src={b.api.imageUrl2 || b.api.imageUrl}
                    alt={b.api.name}
                    className="h-11 w-11 object-contain"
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
