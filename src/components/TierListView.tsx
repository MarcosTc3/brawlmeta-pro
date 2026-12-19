import { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Crown, Filter, Sparkles } from 'lucide-react';
import type { EnrichedBrawler, TierGrade } from '../types/brawl';
import {
  CLASS_ES,
  TIER_ORDER,
  TIER_STYLES,
  translateClass,
} from '../utils/brawlerMatch';
import { BrawlerAvatar } from './BrawlerAvatar';

interface TierListViewProps {
  brawlers: EnrichedBrawler[];
  onSelectBrawler: (slug: string) => void;
}

export function TierListView({ brawlers, onSelectBrawler }: TierListViewProps) {
  const [mode, setMode] = useState<'3v3' | 'solo'>('3v3');
  const [classFilter, setClassFilter] = useState<string>('ALL');
  const [onlyMaxed, setOnlyMaxed] = useState(false);
  const [showPending, setShowPending] = useState(false);

  const grouped = useMemo(() => {
    const map: Record<TierGrade, EnrichedBrawler[]> = {
      S: [],
      A: [],
      B: [],
      C: [],
      D: [],
      F: [],
    };
    const pending: EnrichedBrawler[] = [];

    for (const b of brawlers) {
      if (classFilter !== 'ALL' && b.api.class.name !== classFilter) continue;
      if (onlyMaxed && !b.garage.level11) continue;

      if (!b.meta) {
        pending.push(b);
        continue;
      }
      const tier = mode === '3v3' ? b.meta.tier3v3 : b.meta.tierSolo;
      map[tier].push(b);
    }

    // Sort owned Level 11 first or keep alphabetical within tier
    for (const t of TIER_ORDER) {
      map[t].sort((a, b) => a.api.name.localeCompare(b.api.name));
    }
    return { map, pending };
  }, [brawlers, mode, classFilter, onlyMaxed]);

  return (
    <section className="space-y-4 animate-fade-in">
      <div>
        <h1 className="font-display text-2xl font-extrabold tracking-wide text-white sm:text-3xl">
          CLASIFICACIÓN COMPETITIVA (TIERS)
        </h1>
        <p className="text-xs text-slate-400">
          Clasificación de la S a la F actualizada al meta actual. Toca cualquier brawler para ver su configuración.
        </p>
      </div>

      {/* Mode Switch: 3v3 Competitivo vs Supervivencia/Duelos */}
      <div className="grid grid-cols-2 gap-1 rounded-2xl border border-[#1F2D45] bg-[#0F1624] p-1">
        <button
          type="button"
          onClick={() => setMode('3v3')}
          className={`min-h-[44px] rounded-xl px-3 py-2 text-xs font-extrabold transition ${
            mode === '3v3'
              ? 'bg-[#F5B800] text-[#080C14]'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          3v3 Competitivo
        </button>
        <button
          type="button"
          onClick={() => setMode('solo')}
          className={`min-h-[44px] rounded-xl px-3 py-2 text-xs font-extrabold transition ${
            mode === 'solo'
              ? 'bg-[#1FA8FF] text-[#080C14]'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          Supervivencia / Duelos
        </button>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
        <div className="relative flex items-center">
          <Filter className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-slate-400" />
          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            aria-label="Filtrar clasificación por clase"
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

      {/* Tiers S - F */}
      <div className="space-y-3">
        {TIER_ORDER.map((tier) => {
          const list = grouped.map[tier];
          const style = TIER_STYLES[tier];
          return (
            <div
              key={tier}
              className={`overflow-hidden rounded-2xl border ${style.rowBg}`}
            >
              <div className="flex items-center justify-between gap-2 border-b border-white/5 px-3.5 py-2">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border font-display text-lg font-extrabold leading-none ${style.badge}`}
                  >
                    {tier}
                  </span>
                  <span className={`truncate text-xs font-extrabold uppercase tracking-wide ${style.text}`}>
                    {style.label}
                  </span>
                </div>
                <span className="shrink-0 whitespace-nowrap text-[11px] font-bold text-slate-400">
                  {list.length} {list.length === 1 ? 'brawler' : 'brawlers'}
                </span>
              </div>

              {list.length === 0 ? (
                <p className="px-3.5 py-3 text-xs text-slate-500">
                  Sin brawlers en Tier {tier} con los filtros actuales.
                </p>
              ) : (
                <div className="grid grid-cols-3 gap-2 p-2.5 sm:grid-cols-5 md:grid-cols-6">
                  {list.map((b) => (
                    <button
                      key={b.api.id}
                      type="button"
                      onClick={() => onSelectBrawler(b.slug)}
                      className={`relative flex min-w-0 flex-col items-center rounded-xl border p-2 text-center transition active:scale-95 ${
                        b.garage.level11
                          ? 'border-[#F5B800] bg-[#F5B800]/10'
                          : 'border-[#1F2D45] bg-[#0F1624] hover:border-slate-500'
                      }`}
                    >
                      {b.garage.level11 && (
                        <Crown className="absolute right-1.5 top-1.5 h-3 w-3 text-[#FFD43B]" />
                      )}
                      {b.meta?.hasBuffies && (
                        <Sparkles className="absolute left-1.5 top-1.5 h-3 w-3 text-[#38BDF8]" />
                      )}
                      <BrawlerAvatar
                        name={b.api.name}
                        imageUrl={b.api.imageUrl}
                        imageUrl2={b.api.imageUrl2}
                        rarityColor={b.api.rarity?.color}
                        className="h-12 w-12"
                        roundedClassName="rounded-lg"
                      />
                      <span className="mt-1 w-full truncate text-[11px] font-bold text-white">
                        {b.api.name}
                      </span>
                      <span className="w-full truncate text-[9px] text-slate-400">
                        {translateClass(b.api.class.name)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Pending brawlers collapsible */}
      {grouped.pending.length > 0 && (
        <div className="overflow-hidden rounded-2xl border border-[#1F2D45] bg-[#0F1624]">
          <button
            type="button"
            onClick={() => setShowPending((v) => !v)}
            className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left"
          >
            <div className="min-w-0">
              <h2 className="break-words text-xs font-extrabold uppercase tracking-wider text-slate-300">
                Análisis meta pendiente ({grouped.pending.length})
              </h2>
              <p className="break-words text-[11px] text-slate-500">
                Resto de brawlers de la API listos para consultar sus Gadgets y Estelares
              </p>
            </div>
            {showPending ? (
              <ChevronUp className="h-5 w-5 shrink-0 text-slate-400" />
            ) : (
              <ChevronDown className="h-5 w-5 shrink-0 text-slate-400" />
            )}
          </button>

          {showPending && (
            <div className="grid grid-cols-3 gap-2 border-t border-[#1F2D45] p-3 sm:grid-cols-5 md:grid-cols-7">
              {grouped.pending.map((b) => (
                <button
                  key={b.api.id}
                  type="button"
                  onClick={() => onSelectBrawler(b.slug)}
                  className={`relative flex flex-col items-center rounded-xl border p-2 text-center transition active:scale-95 ${
                    b.garage.level11
                      ? 'border-[#F5B800] bg-[#F5B800]/10'
                      : 'border-[#1F2D45] bg-[#080C14]'
                  }`}
                >
                  {b.garage.level11 && (
                    <Crown className="absolute right-1.5 top-1.5 h-3 w-3 text-[#FFD43B]" />
                  )}
                  <BrawlerAvatar
                    name={b.api.name}
                    imageUrl={b.api.imageUrl}
                    imageUrl2={b.api.imageUrl2}
                    rarityColor={b.api.rarity?.color}
                    className="h-10 w-10 opacity-90"
                    roundedClassName="rounded-lg"
                  />
                  <span className="mt-1 w-full truncate text-[10px] font-bold text-slate-200">
                    {b.api.name}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
