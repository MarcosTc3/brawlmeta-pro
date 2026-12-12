import { useMemo, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Calendar, RefreshCw, Sparkles } from 'lucide-react';
import patchHistoryJson from '../data/patchHistory.json';
import type { EnrichedBrawler, PatchChange, PatchHistoryData } from '../types/brawl';
import { slugifyBrawler } from '../utils/brawlerMatch';

interface PatchesViewProps {
  brawlers: EnrichedBrawler[];
  onSelectBrawler: (slug: string) => void;
}

const patchHistory = patchHistoryJson as PatchHistoryData;

const TYPE_META: Record<
  PatchChange['type'],
  { label: string; badge: string; icon: typeof ArrowUpRight }
> = {
  new: {
    label: 'Nuevo',
    badge: 'border-[#F5B800]/50 bg-[#F5B800]/15 text-[#FFD43B]',
    icon: Sparkles,
  },
  buff: {
    label: 'Buff',
    badge: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
    icon: ArrowUpRight,
  },
  nerf: {
    label: 'Nerf',
    badge: 'border-rose-500/40 bg-rose-500/15 text-rose-300',
    icon: ArrowDownRight,
  },
  rework: {
    label: 'Rework / Ajuste',
    badge: 'border-[#1FA8FF]/40 bg-[#1FA8FF]/15 text-[#38BDF8]',
    icon: RefreshCw,
  },
};

export function PatchesView({ brawlers, onSelectBrawler }: PatchesViewProps) {
  const [filterType, setFilterType] = useState<'ALL' | PatchChange['type']>('ALL');

  const brawlerMap = useMemo(() => {
    const map = new Map<string, EnrichedBrawler>();
    for (const b of brawlers) {
      map.set(b.slug, b);
    }
    return map;
  }, [brawlers]);

  const changes = useMemo(() => {
    if (filterType === 'ALL') return patchHistory.changes;
    return patchHistory.changes.filter((c) => c.type === filterType);
  }, [filterType]);

  return (
    <section className="space-y-4 animate-fade-in">
      <div>
        <h1 className="font-display text-2xl font-extrabold tracking-wide text-white sm:text-3xl">
          PARCHES Y BALANCE
        </h1>
        <p className="text-xs text-slate-400">
          Historial actualizado de buffs, nerfs, reworks y nuevos lanzamientos.
        </p>
      </div>

      {/* Season Overview Card */}
      <div className="rounded-2xl border border-[#F5B800]/35 bg-[#0F1624] p-4 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="rounded-lg bg-[#F5B800]/15 px-2.5 py-1 text-xs font-extrabold text-[#FFD43B]">
            {patchHistory.seasonName}
          </span>
          <span className="flex items-center gap-1 text-xs font-semibold text-slate-400">
            <Calendar className="h-3.5 w-3.5" />
            Actualizado: {patchHistory.lastUpdated}
          </span>
        </div>
        <p className="text-xs leading-relaxed text-slate-200 sm:text-sm">
          {patchHistory.summary}
        </p>
      </div>

      {/* Type Filters */}
      <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
        <button
          type="button"
          onClick={() => setFilterType('ALL')}
          className={`shrink-0 rounded-xl border px-3 py-1.5 text-xs font-extrabold transition ${
            filterType === 'ALL'
              ? 'border-[#F5B800] bg-[#F5B800] text-[#080C14]'
              : 'border-[#1F2D45] bg-[#0F1624] text-slate-300'
          }`}
        >
          Todos ({patchHistory.changes.length})
        </button>
        {(['new', 'buff', 'nerf', 'rework'] as PatchChange['type'][]).map((t) => {
          const meta = TYPE_META[t];
          const count = patchHistory.changes.filter((c) => c.type === t).length;
          return (
            <button
              key={t}
              type="button"
              onClick={() => setFilterType(t)}
              className={`shrink-0 rounded-xl border px-3 py-1.5 text-xs font-extrabold transition ${
                filterType === t
                  ? meta.badge
                  : 'border-[#1F2D45] bg-[#0F1624] text-slate-300'
              }`}
            >
              {meta.label} ({count})
            </button>
          );
        })}
      </div>

      {/* Changes List */}
      <div className="grid gap-2.5 sm:grid-cols-2">
        {changes.map((item, idx) => {
          const slug = slugifyBrawler(item.brawler);
          const match = brawlerMap.get(slug);
          const meta = TYPE_META[item.type];
          const Icon = meta.icon;

          return (
            <button
              key={`${item.brawler}-${idx}`}
              type="button"
              onClick={() => match && onSelectBrawler(match.slug)}
              disabled={!match}
              className="flex items-start gap-3 rounded-2xl border border-[#1F2D45] bg-[#0F1624] p-3.5 text-left transition hover:border-slate-500 active:scale-[0.99] disabled:cursor-default disabled:opacity-95"
            >
              {match ? (
                <img
                  src={match.api.imageUrl2 || match.api.imageUrl}
                  alt={item.brawler}
                  loading="lazy"
                  className="h-12 w-12 shrink-0 rounded-xl border border-[#1F2D45] bg-[#080C14] p-1 object-contain"
                />
              ) : (
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#1F2D45] bg-[#162033] font-display text-lg font-extrabold text-[#FFD43B]">
                  {item.brawler.slice(0, 2).toUpperCase()}
                </div>
              )}

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <h2 className="text-sm font-extrabold text-white">
                    {item.brawler}
                  </h2>
                  <div className="flex items-center gap-1.5">
                    <span className="rounded bg-[#162033] px-1.5 py-0.5 text-[10px] font-bold text-slate-300">
                      {item.tierChange}
                    </span>
                    <span
                      className={`inline-flex items-center gap-0.5 rounded-md border px-2 py-0.5 text-[10px] font-extrabold ${meta.badge}`}
                    >
                      <Icon className="h-3 w-3" />
                      {meta.label}
                    </span>
                  </div>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                  {item.impact}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
