import { useMemo, useState } from 'react';
import { Crown, Filter, Search, Sparkles, X, Zap } from 'lucide-react';
import type { EnrichedBrawler, TierGrade } from '../types/brawl';
import {
  CLASS_ES,
  TIER_ORDER,
  TIER_STYLES,
  getLocalizedAbilityLabel,
  translateClass,
  translateRarity,
} from '../utils/brawlerMatch';
import { BrawlerAvatar } from './BrawlerAvatar';

interface BrawlersViewProps {
  brawlers: EnrichedBrawler[];
  onSelectBrawler: (slug: string) => void;
}

type TierFilter = 'ALL' | TierGrade | 'PENDING';

export function BrawlersView({ brawlers, onSelectBrawler }: BrawlersViewProps) {
  const [query, setQuery] = useState('');
  const [tierFilter, setTierFilter] = useState<TierFilter>('ALL');
  const [classFilter, setClassFilter] = useState<string>('ALL');
  const [onlyBuffies, setOnlyBuffies] = useState(false);
  const [onlyMaxed, setOnlyMaxed] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return brawlers.filter((b) => {
      if (q) {
        const matchName = b.api.name.toLowerCase().includes(q);
        const matchClass = translateClass(b.api.class.name).toLowerCase().includes(q);
        if (!matchName && !matchClass) return false;
      }
      if (tierFilter === 'PENDING') {
        if (b.meta !== null) return false;
      } else if (tierFilter !== 'ALL') {
        if (!b.meta || b.meta.tier3v3 !== tierFilter) return false;
      }
      if (classFilter !== 'ALL' && b.api.class.name !== classFilter) {
        return false;
      }
      if (onlyBuffies && !b.meta?.hasBuffies) {
        return false;
      }
      if (onlyMaxed && !b.garage.level11) {
        return false;
      }
      return true;
    });
  }, [brawlers, query, tierFilter, classFilter, onlyBuffies, onlyMaxed]);

  const analyzedCount = useMemo(
    () => brawlers.filter((b) => b.meta !== null).length,
    [brawlers]
  );

  const clearFilters = () => {
    setQuery('');
    setTierFilter('ALL');
    setClassFilter('ALL');
    setOnlyBuffies(false);
    setOnlyMaxed(false);
  };

  const hasActiveFilter =
    query !== '' ||
    tierFilter !== 'ALL' ||
    classFilter !== 'ALL' ||
    onlyBuffies ||
    onlyMaxed;

  return (
    <section className="space-y-3.5 animate-fade-in">
      {/* Intro Heading + Summary */}
      <div className="flex items-end justify-between gap-2">
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-extrabold tracking-wide text-white sm:text-3xl">
            BRAWLERS Y CONFIGURACIONES
          </h1>
          <p className="break-words text-xs text-slate-400">
            {analyzedCount} con análisis meta completo · {brawlers.length} brawlers sincronizados en vivo
          </p>
        </div>
        {hasActiveFilter && (
          <button
            type="button"
            onClick={clearFilters}
            className="shrink-0 rounded-lg border border-[#1F2D45] bg-[#162033] px-2.5 py-1.5 text-xs font-semibold text-slate-300 hover:text-white"
          >
            Limpiar
          </button>
        )}
      </div>

      {/* Search Input */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar brawler (Surge, Vince, Lou, Edgar...)"
          aria-label="Buscar brawler"
          className="w-full rounded-2xl border border-[#1F2D45] bg-[#0F1624] py-3 pl-10 pr-10 text-sm font-medium text-white placeholder:text-slate-500 focus:border-[#F5B800] focus:outline-none"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label="Borrar búsqueda"
            className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-slate-400 hover:bg-[#162033] hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Tier Chips Row */}
      <div className="relative -mx-3.5 sm:mx-0">
        <div className="flex items-center gap-1.5 overflow-x-auto scroll-smooth px-3.5 pr-10 pb-1 scrollbar-none [touch-action:pan-x_pan-y] sm:px-0 sm:pr-0">
          <button
            type="button"
            onClick={() => setTierFilter('ALL')}
            className={`shrink-0 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
              tierFilter === 'ALL'
                ? 'border-[#F5B800] bg-[#F5B800] text-[#080C14]'
                : 'border-[#1F2D45] bg-[#0F1624] text-slate-300'
            }`}
          >
            Todos ({brawlers.length})
          </button>
          {TIER_ORDER.map((t) => {
            const active = tierFilter === t;
            return (
              <button
                key={t}
                type="button"
                onClick={() => setTierFilter(active ? 'ALL' : t)}
                className={`shrink-0 rounded-xl border px-3 py-1.5 text-xs font-extrabold transition ${
                  active
                    ? TIER_STYLES[t].badge
                    : 'border-[#1F2D45] bg-[#0F1624] text-slate-300 hover:border-slate-500'
                }`}
              >
                Tier {t}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setTierFilter(tierFilter === 'PENDING' ? 'ALL' : 'PENDING')}
            className={`shrink-0 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
              tierFilter === 'PENDING'
                ? 'border-[#1FA8FF] bg-[#1FA8FF] text-[#080C14]'
                : 'border-[#1F2D45] bg-[#0F1624] text-slate-400'
            }`}
          >
            Pendientes
          </button>
        </div>
        <div
          className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-[#080C14] via-[#080C14]/85 to-transparent sm:hidden"
          aria-hidden="true"
        />
      </div>

      {/* Quick Toggles & Class Filter */}
      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
        <div className="relative col-span-2 flex items-center sm:col-span-1">
          <Filter className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-slate-400" />
          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            aria-label="Filtrar por clase"
            className="w-full rounded-xl border border-[#1F2D45] bg-[#0F1624] py-2 pl-8 pr-7 text-xs font-semibold text-slate-200 focus:border-[#1FA8FF] focus:outline-none sm:w-auto"
          >
            <option value="ALL">Todas las clases</option>
            {Object.entries(CLASS_ES).map(([eng, es]) => (
              <option key={eng} value={eng}>
                {es}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={() => setOnlyBuffies((v) => !v)}
          className={`flex w-full items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition active:scale-95 sm:w-auto ${
            onlyBuffies
              ? 'border-[#1FA8FF] bg-[#1FA8FF]/15 text-[#38BDF8]'
              : 'border-[#1F2D45] bg-[#0F1624] text-slate-300'
          }`}
        >
          <Sparkles className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">Con Buffies</span>
        </button>

        <button
          type="button"
          onClick={() => setOnlyMaxed((v) => !v)}
          className={`flex w-full items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition active:scale-95 sm:w-auto ${
            onlyMaxed
              ? 'border-[#F5B800] bg-[#F5B800]/15 text-[#FFD43B]'
              : 'border-[#1F2D45] bg-[#0F1624] text-slate-300'
          }`}
        >
          <Crown className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">Solo al Nivel 11</span>
        </button>
      </div>

      {/* Brawler Cards Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-[#1F2D45] bg-[#0F1624] px-4 py-10 text-center">
          <p className="text-sm font-semibold text-slate-200">
            No hay brawlers que coincidan con estos filtros.
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {onlyMaxed
              ? 'Marca tus brawlers al Nivel 11 en su ficha o en la pestaña Garaje.'
              : 'Prueba a limpiar el buscador o cambiar de Tier o Clase.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 sm:gap-3">
          {filtered.map((item) => {
            const { api, meta, garage, slug } = item;
            const rarityColor = api.rarity?.color || '#64748b';
            const tierStyle = meta ? TIER_STYLES[meta.tier3v3] : null;

            return (
              <button
                key={api.id}
                type="button"
                onClick={() => onSelectBrawler(slug)}
                className={`group relative flex flex-col overflow-hidden rounded-2xl border text-left transition active:scale-[0.98] ${
                  garage.level11
                    ? 'border-[#F5B800]/70 bg-[#131B2E]'
                    : 'border-[#1F2D45] bg-[#0F1624] hover:border-slate-500'
                }`}
              >
                {/* Portrait Header */}
                <div
                  className="relative flex h-24 w-full items-center justify-center overflow-hidden px-2 pt-2 sm:h-28"
                  style={{
                    background: `radial-gradient(circle at 50% 35%, ${rarityColor}26, #0B111D 78%)`,
                  }}
                >
                  <BrawlerAvatar
                    name={api.name}
                    imageUrl={api.imageUrl}
                    imageUrl2={api.imageUrl2}
                    rarityColor={rarityColor}
                    className="h-[74px] w-[74px] drop-shadow-[0_6px_10px_rgba(0,0,0,0.65)] transition-transform duration-200 group-hover:scale-105 sm:h-24 sm:w-24"
                    roundedClassName="rounded-2xl"
                  />

                  {/* Top-left Tier or Pending Badge */}
                  {meta && tierStyle ? (
                    <span
                      className={`absolute left-1.5 top-1.5 rounded-md border px-1.5 py-0.5 font-display text-xs font-extrabold leading-none shadow-sm sm:left-2 sm:top-2 sm:rounded-lg sm:px-2 sm:text-sm ${tierStyle.badge}`}
                    >
                      {meta.tier3v3}
                    </span>
                  ) : (
                    <span className="absolute left-1.5 top-1.5 max-w-[75%] truncate rounded-md border border-slate-600/60 bg-[#080C14]/85 px-1.5 py-0.5 text-[9px] font-bold text-slate-300 sm:left-2 sm:top-2">
                      Pendiente
                    </span>
                  )}

                  {/* Top-right Garage / Buffies Icons */}
                  <div className="absolute right-1.5 top-1.5 flex flex-col items-end gap-0.5 sm:right-2 sm:top-2 sm:gap-1">
                    {garage.level11 && (
                      <span
                        title="Nivel 11 en tu Garaje"
                        className="flex h-5 w-5 items-center justify-center rounded-md bg-[#F5B800] text-[#080C14] shadow sm:h-6 sm:w-6 sm:rounded-lg"
                      >
                        <Crown className="h-3 w-3 stroke-[2.5] sm:h-3.5 sm:w-3.5" />
                      </span>
                    )}
                    {meta?.hasBuffies && (
                      <span
                        title="Tiene Buffies en el juego"
                        className="flex items-center gap-0.5 rounded border border-[#1FA8FF]/50 bg-[#080C14]/85 px-1 py-0.5 text-[8px] font-extrabold leading-none text-[#38BDF8] sm:rounded-md sm:px-1.5 sm:text-[9px]"
                      >
                        <Sparkles className="h-2 w-2 sm:h-2.5 sm:w-2.5" />
                        BF
                      </span>
                    )}
                    {garage.hypercharge && (
                      <span
                        title="Hipercarga desbloqueada"
                        className="flex h-4 w-4 items-center justify-center rounded border border-amber-400/40 bg-amber-500/20 text-amber-300 sm:h-5 sm:w-5 sm:rounded-md"
                      >
                        <Zap className="h-2.5 w-2.5 sm:h-3 sm:w-3" />
                      </span>
                    )}
                  </div>
                </div>

                {/* Card Footer */}
                <div className="flex flex-1 flex-col justify-between p-2 sm:p-2.5">
                  <div>
                    <div className="flex items-center justify-between gap-1">
                      <h2 className="min-w-0 truncate text-sm font-extrabold text-white">
                        {api.name}
                      </h2>
                      {meta && (
                        <span
                          title={`Tier en Supervivencia: ${meta.tierSolo}`}
                          className="shrink-0 rounded-md border border-[#1F2D45] bg-[#162033] px-1.5 py-0.5 text-[9px] font-bold leading-none text-slate-300"
                        >
                          Superv. {meta.tierSolo}
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-[11px] font-medium text-slate-400">
                      {translateClass(api.class.name)} ·{' '}
                      <span style={{ color: rarityColor }}>
                        {translateRarity(api.rarity.name)}
                      </span>
                    </p>
                  </div>

                  {meta ? (
                    (() => {
                      const spLabel = getLocalizedAbilityLabel(
                        meta.build3v3.starPower,
                        meta.build3v3.starPowerEs
                      );
                      return (
                        <div className="mt-2 w-full rounded-lg bg-[#162033] px-2 py-1.5">
                          <p className="line-clamp-2 break-words text-[11px] font-bold leading-snug text-slate-100">
                            {spLabel.primary}
                          </p>
                          {spLabel.englishRef && (
                            <p className="mt-0.5 hidden truncate text-[9px] font-medium leading-tight text-slate-400 sm:block">
                              ({spLabel.englishRef})
                            </p>
                          )}
                        </div>
                      );
                    })()
                  ) : (
                    <div className="mt-2 text-[10px] font-medium text-slate-500">
                      {api.gadgets.length} Gadgets · {api.starPowers.length} Estelares
                    </div>
                  )}
                </div>

                {/* Rarity Bottom Bar */}
                <div
                  className="h-1 w-full"
                  style={{ backgroundColor: rarityColor }}
                />
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
