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
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-wide text-white sm:text-3xl">
            BRAWLERS Y CONFIGURACIONES
          </h1>
          <p className="text-xs text-slate-400">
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
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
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

      {/* Quick Toggles & Class Filter */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex items-center">
          <Filter className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-slate-400" />
          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            aria-label="Filtrar por clase"
            className="rounded-xl border border-[#1F2D45] bg-[#0F1624] py-2 pl-8 pr-7 text-xs font-semibold text-slate-200 focus:border-[#1FA8FF] focus:outline-none"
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
          className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition active:scale-95 ${
            onlyBuffies
              ? 'border-[#1FA8FF] bg-[#1FA8FF]/15 text-[#38BDF8]'
              : 'border-[#1F2D45] bg-[#0F1624] text-slate-300'
          }`}
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span>Con Buffies</span>
        </button>

        <button
          type="button"
          onClick={() => setOnlyMaxed((v) => !v)}
          className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition active:scale-95 ${
            onlyMaxed
              ? 'border-[#F5B800] bg-[#F5B800]/15 text-[#FFD43B]'
              : 'border-[#1F2D45] bg-[#0F1624] text-slate-300'
          }`}
        >
          <Crown className="h-3.5 w-3.5" />
          <span>Solo al Nivel 11</span>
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
                  className="relative flex h-28 w-full items-center justify-center overflow-hidden px-2 pt-2"
                  style={{
                    background: `radial-gradient(circle at 50% 35%, ${rarityColor}26, #0B111D 78%)`,
                  }}
                >
                  <BrawlerAvatar
                    name={api.name}
                    imageUrl={api.imageUrl}
                    imageUrl2={api.imageUrl2}
                    rarityColor={rarityColor}
                    className="h-24 w-24 drop-shadow-[0_6px_10px_rgba(0,0,0,0.65)] transition-transform duration-200 group-hover:scale-105"
                    roundedClassName="rounded-2xl"
                  />

                  {/* Top-left Tier or Pending Badge */}
                  {meta && tierStyle ? (
                    <span
                      className={`absolute left-2 top-2 rounded-lg border px-2 py-0.5 font-display text-sm font-extrabold leading-none shadow-sm ${tierStyle.badge}`}
                    >
                      {meta.tier3v3}
                    </span>
                  ) : (
                    <span className="absolute left-2 top-2 rounded-md border border-slate-600/60 bg-[#080C14]/85 px-1.5 py-0.5 text-[9px] font-bold text-slate-300">
                      Análisis meta pendiente
                    </span>
                  )}

                  {/* Top-right Garage / Buffies Icons */}
                  <div className="absolute right-2 top-2 flex flex-col items-end gap-1">
                    {garage.level11 && (
                      <span
                        title="Nivel 11 en tu Garaje"
                        className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#F5B800] text-[#080C14] shadow"
                      >
                        <Crown className="h-3.5 w-3.5 stroke-[2.5]" />
                      </span>
                    )}
                    {meta?.hasBuffies && (
                      <span
                        title="Tiene Buffies en el juego"
                        className="flex items-center gap-0.5 rounded-md border border-[#1FA8FF]/50 bg-[#080C14]/85 px-1.5 py-0.5 text-[9px] font-extrabold text-[#38BDF8]"
                      >
                        <Sparkles className="h-2.5 w-2.5" />
                        BF
                      </span>
                    )}
                    {garage.hypercharge && (
                      <span
                        title="Hipercarga desbloqueada"
                        className="flex h-5 w-5 items-center justify-center rounded-md bg-amber-500/20 text-amber-300 border border-amber-400/40"
                      >
                        <Zap className="h-3 w-3" />
                      </span>
                    )}
                  </div>
                </div>

                {/* Card Footer */}
                <div className="flex flex-1 flex-col justify-between p-2.5">
                  <div>
                    <h2 className="truncate text-sm font-extrabold text-white">
                      {api.name}
                    </h2>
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
                        <div className="mt-2 flex items-end justify-between gap-1.5">
                          <div className="min-w-0 flex-1 rounded-lg bg-[#162033] px-2 py-1">
                            <p className="truncate text-[11px] font-bold leading-tight text-slate-100">
                              {spLabel.primary}
                            </p>
                            {spLabel.englishRef && (
                              <p className="truncate text-[9px] font-medium leading-tight text-slate-400">
                                ({spLabel.englishRef})
                              </p>
                            )}
                          </div>
                          <span className="shrink-0 pb-0.5 text-[10px] font-bold text-slate-400">
                            Superv. {meta.tierSolo}
                          </span>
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
