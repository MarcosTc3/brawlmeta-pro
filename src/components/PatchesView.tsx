import { useMemo, useState } from 'react';
import {
  Activity,
  ArrowDownRight,
  ArrowUpRight,
  BellRing,
  Bot,
  Calendar,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  RefreshCw,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import patchHistoryJson from '../data/patchHistory.json';
import type {
  AutoUpdateEntry,
  EnrichedBrawler,
  MetaTrendingData,
  PatchChange,
  PatchHistoryData,
} from '../types/brawl';
import { slugifyBrawler } from '../utils/brawlerMatch';
import { formatRelativeRadarTime } from '../utils/relativeTime';
import { AUTO_UPDATE_BADGES, AUTO_UPDATE_CATEGORY_META } from './AutoUpdateModal';
import { BrawlerAvatar } from './BrawlerAvatar';

interface PatchesViewProps {
  brawlers: EnrichedBrawler[];
  updates: AutoUpdateEntry[];
  lastCheckedAt?: string;
  lastCheckStatus?: string;
  trending?: MetaTrendingData | null;
  hasUnreadUpdates: boolean;
  onMarkUpdatesSeen: () => void;
  onPreviewUpdateModal: () => void;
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
    label: 'Mejora',
    badge: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
    icon: ArrowUpRight,
  },
  nerf: {
    label: 'Ajuste a la baja',
    badge: 'border-rose-500/40 bg-rose-500/15 text-rose-300',
    icon: ArrowDownRight,
  },
  rework: {
    label: 'Rediseño / Ajuste',
    badge: 'border-[#1FA8FF]/40 bg-[#1FA8FF]/15 text-[#38BDF8]',
    icon: RefreshCw,
  },
};

export function PatchesView({
  brawlers,
  updates,
  lastCheckedAt,
  lastCheckStatus,
  trending,
  hasUnreadUpdates,
  onMarkUpdatesSeen,
  onPreviewUpdateModal,
  onSelectBrawler,
}: PatchesViewProps) {
  const [filterType, setFilterType] = useState<'ALL' | PatchChange['type']>('ALL');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>(() =>
    updates[0] ? { [updates[0].id]: true } : {}
  );

  const radarTime = useMemo(
    () => formatRelativeRadarTime(lastCheckedAt),
    [lastCheckedAt]
  );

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

  const toggleExpanded = (id: string) => {
    setExpandedIds((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const hasTrending =
    Boolean(trending) &&
    ((trending?.rising?.length ?? 0) > 0 || (trending?.falling?.length ?? 0) > 0);

  return (
    <section className="space-y-5 animate-fade-in">
      {/* Header + Subtle Preview Button */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-2xl font-extrabold tracking-wide text-white sm:text-3xl">
            RADAR DEL META Y PARCHES
          </h1>
          <p className="break-words text-xs text-slate-400">
            Vigilancia diaria de tendencias competitivas, estadísticas de Brawlify, jugadores pro y parches oficiales.
          </p>
        </div>

        <button
          type="button"
          onClick={onPreviewUpdateModal}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#1F2D45] bg-[#0F1624] px-2.5 py-1.5 text-[11px] font-bold text-slate-300 transition hover:border-[#F5B800] hover:text-white active:scale-95"
        >
          <BellRing className="h-3.5 w-3.5 shrink-0 text-[#F5B800]" />
          <span>Probar aviso de novedades</span>
        </button>
      </div>

      {/* Live Radar Status Banner */}
      <div className="rounded-2xl border border-emerald-500/30 bg-gradient-to-r from-emerald-500/10 via-[#0F1624] to-[#1FA8FF]/10 p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <span className="relative flex h-2.5 w-2.5 shrink-0">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-400" />
            </span>
            <Activity className="h-4 w-4 shrink-0 text-emerald-400" />
            <span className="break-words text-xs font-extrabold text-white sm:text-sm">
              Radar diario: revisado {radarTime.relative}
            </span>
          </div>
          <span className="text-[11px] font-semibold text-emerald-300/90">
            {radarTime.exact}
          </span>
        </div>
        {lastCheckStatus && (
          <p className="mt-1.5 break-words text-[11px] leading-relaxed text-slate-300">
            {lastCheckStatus}
          </p>
        )}
      </div>

      {/* Tendencias del Meta Ahora */}
      {hasTrending && (
        <div className="rounded-2xl border border-[#1F2D45] bg-[#0F1624] p-3.5 sm:p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 shrink-0 text-[#F5B800]" />
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-white sm:text-sm">
                Tendencias del Meta Ahora
              </h2>
            </div>
            <span className="text-[11px] font-semibold text-slate-400">
              Toca un brawler para abrir su ficha
            </span>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            {/* Rising */}
            <div className="min-w-0 space-y-2 rounded-xl border border-emerald-500/25 bg-[#080C14]/70 p-2.5 sm:p-3">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-emerald-300">
                <TrendingUp className="h-4 w-4 shrink-0" />
                <span>En subida 📈 ({trending?.rising?.length ?? 0})</span>
              </div>
              <div className="space-y-2">
                {(trending?.rising ?? []).map((item) => {
                  const slug = slugifyBrawler(item.brawler);
                  const match = brawlerMap.get(slug);
                  return (
                    <button
                      key={`rising-${item.brawler}`}
                      type="button"
                      onClick={() => match && onSelectBrawler(match.slug)}
                      disabled={!match}
                      className="flex w-full items-start gap-2.5 rounded-xl border border-[#1F2D45] bg-[#162033]/65 p-2.5 text-left transition hover:border-emerald-400/50 active:scale-[0.99] disabled:cursor-default"
                    >
                      {match ? (
                        <BrawlerAvatar
                          name={item.brawler}
                          imageUrl={match.api.imageUrl}
                          imageUrl2={match.api.imageUrl2}
                          rarityColor={match.api.rarity?.color}
                          className="h-10 w-10 border border-[#1F2D45] bg-[#080C14] p-0.5"
                          roundedClassName="rounded-lg"
                        />
                      ) : (
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#1F2D45] bg-[#080C14] font-display text-sm font-extrabold text-emerald-300">
                          {item.brawler.slice(0, 2).toUpperCase()}
                        </div>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-1">
                          <span className="inline-flex items-center gap-0.5 text-xs font-extrabold text-white">
                            {item.brawler}
                            {match && <ChevronRight className="h-3 w-3 shrink-0 text-slate-400" />}
                          </span>
                          {item.metric && (
                            <span className="break-words rounded border border-emerald-500/40 bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-extrabold text-emerald-300">
                              {item.metric}
                            </span>
                          )}
                        </div>
                        <p className="mt-1 break-words text-[11px] leading-snug text-slate-300">
                          {item.reason}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Falling */}
            <div className="min-w-0 space-y-2 rounded-xl border border-rose-500/25 bg-[#080C14]/70 p-2.5 sm:p-3">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-rose-300">
                <TrendingDown className="h-4 w-4 shrink-0" />
                <span>En bajada 📉 ({trending?.falling?.length ?? 0})</span>
              </div>
              {(trending?.falling?.length ?? 0) === 0 ? (
                <p className="break-words rounded-xl border border-[#1F2D45] bg-[#162033]/40 p-3 text-xs text-slate-400">
                  Sin caídas pronunciadas detectadas en la revisión de hoy.
                </p>
              ) : (
                <div className="space-y-2">
                  {(trending?.falling ?? []).map((item) => {
                    const slug = slugifyBrawler(item.brawler);
                    const match = brawlerMap.get(slug);
                    return (
                      <button
                        key={`falling-${item.brawler}`}
                        type="button"
                        onClick={() => match && onSelectBrawler(match.slug)}
                        disabled={!match}
                        className="flex w-full items-start gap-2.5 rounded-xl border border-[#1F2D45] bg-[#162033]/65 p-2.5 text-left transition hover:border-rose-400/50 active:scale-[0.99] disabled:cursor-default"
                      >
                        {match ? (
                          <BrawlerAvatar
                            name={item.brawler}
                            imageUrl={match.api.imageUrl}
                            imageUrl2={match.api.imageUrl2}
                            rarityColor={match.api.rarity?.color}
                            className="h-10 w-10 border border-[#1F2D45] bg-[#080C14] p-0.5"
                            roundedClassName="rounded-lg"
                          />
                        ) : (
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#1F2D45] bg-[#080C14] font-display text-sm font-extrabold text-rose-300">
                            {item.brawler.slice(0, 2).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center justify-between gap-1">
                            <span className="inline-flex items-center gap-0.5 text-xs font-extrabold text-white">
                              {item.brawler}
                              {match && <ChevronRight className="h-3 w-3 shrink-0 text-slate-400" />}
                            </span>
                            {item.metric && (
                              <span className="break-words rounded border border-rose-500/40 bg-rose-500/15 px-1.5 py-0.5 text-[9px] font-extrabold text-rose-300">
                                {item.metric}
                              </span>
                            )}
                          </div>
                          <p className="mt-1 break-words text-[11px] leading-snug text-slate-300">
                            {item.reason}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Historial de Auto-Actualizaciones (Collapsible by date) */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <Bot className="h-4 w-4 shrink-0 text-[#1FA8FF]" />
            <h2 className="break-words text-xs font-extrabold uppercase tracking-wider text-[#38BDF8]">
              Historial de Auto-Actualizaciones ({updates.length})
            </h2>
            {hasUnreadUpdates && (
              <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/20 px-2 py-0.5 text-[10px] font-extrabold text-rose-300">
                <span className="h-1.5 w-1.5 rounded-full bg-rose-400" />
                Sin leer
              </span>
            )}
          </div>

          {hasUnreadUpdates && (
            <button
              type="button"
              onClick={onMarkUpdatesSeen}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-extrabold text-emerald-300 active:scale-95"
            >
              <Check className="h-3 w-3" />
              <span>Marcar leído</span>
            </button>
          )}
        </div>

        {updates.length === 0 ? (
          <div className="rounded-2xl border border-[#1F2D45] bg-[#0F1624] p-4 text-xs text-slate-400">
            Aún no hay revisiones automáticas registradas.
          </div>
        ) : (
          <div className="space-y-2.5">
            {updates.map((entry, idx) => {
              const isOpen = Boolean(expandedIds[entry.id]);
              const isLatestUnread = idx === 0 && hasUnreadUpdates;
              const categoryMeta =
                AUTO_UPDATE_CATEGORY_META[entry.category ?? 'patch'] ??
                AUTO_UPDATE_CATEGORY_META.patch;

              return (
                <div
                  key={entry.id}
                  className={`overflow-hidden rounded-2xl border transition ${
                    isLatestUnread
                      ? 'border-rose-500/50 bg-[#0F1624]'
                      : 'border-[#1F2D45] bg-[#0F1624]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleExpanded(entry.id)}
                    aria-expanded={isOpen}
                    className="flex w-full items-center justify-between gap-3 p-3.5 text-left hover:bg-[#162033]/50 active:scale-[0.995]"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`rounded-md border px-2 py-0.5 text-[10px] font-extrabold ${categoryMeta.badgeClass}`}
                        >
                          {categoryMeta.label}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-md bg-[#162033] px-2 py-0.5 text-[10px] font-bold text-[#38BDF8]">
                          <Calendar className="h-3 w-3" />
                          {entry.date}
                        </span>
                        <span className="rounded-md bg-[#F5B800]/15 px-2 py-0.5 text-[10px] font-extrabold text-[#FFD43B]">
                          {entry.changes.length} cambios
                        </span>
                        {isLatestUnread && (
                          <span className="rounded-md bg-rose-500 px-1.5 py-0.5 text-[10px] font-extrabold text-white">
                            NUEVO
                          </span>
                        )}
                      </div>
                      <h3 className="mt-1.5 break-words text-sm font-extrabold text-white">
                        {entry.title}
                      </h3>
                    </div>

                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#162033] text-slate-300">
                      {isOpen ? (
                        <ChevronUp className="h-4 w-4" />
                      ) : (
                        <ChevronDown className="h-4 w-4" />
                      )}
                    </div>
                  </button>

                  {isOpen && (
                    <div className="border-t border-[#1F2D45] px-3.5 pb-3.5 pt-3 space-y-2.5">
                      <p className="break-words text-xs leading-relaxed text-slate-300">
                        {entry.summary}
                      </p>

                      <div className="grid gap-2 sm:grid-cols-2">
                        {entry.changes.map((item, chIdx) => {
                          const slug = slugifyBrawler(item.brawler);
                          const match = brawlerMap.get(slug);
                          const badge =
                            AUTO_UPDATE_BADGES[item.changeType] ??
                            AUTO_UPDATE_BADGES.rework;

                          return (
                            <button
                              key={`${entry.id}-${item.brawler}-${chIdx}`}
                              type="button"
                              onClick={() => match && onSelectBrawler(match.slug)}
                              disabled={!match}
                              className="flex min-w-0 items-start gap-2.5 rounded-xl border border-[#1F2D45] bg-[#162033]/65 p-2.5 text-left transition hover:border-[#F5B800]/60 active:scale-[0.99] disabled:cursor-default"
                            >
                              {match ? (
                                <BrawlerAvatar
                                  name={item.brawler}
                                  imageUrl={match.api.imageUrl}
                                  imageUrl2={match.api.imageUrl2}
                                  rarityColor={match.api.rarity?.color}
                                  className="h-10 w-10 border border-[#1F2D45] bg-[#080C14] p-0.5"
                                  roundedClassName="rounded-lg"
                                />
                              ) : (
                                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#1F2D45] bg-[#080C14] font-display text-sm font-extrabold text-[#FFD43B]">
                                  {item.brawler.slice(0, 2).toUpperCase()}
                                </div>
                              )}

                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center justify-between gap-1">
                                  <span className="inline-flex items-center gap-0.5 text-xs font-extrabold text-white">
                                    {item.brawler}
                                    {match && (
                                      <ChevronRight className="h-3 w-3 shrink-0 text-slate-400" />
                                    )}
                                  </span>
                                  <span
                                    className={`rounded border px-1.5 py-0.5 text-[9px] font-extrabold ${badge.badgeClass}`}
                                  >
                                    {badge.label}
                                  </span>
                                </div>
                                <p className="mt-1 break-words text-[11px] font-bold text-slate-100">
                                  {item.detail}
                                </p>
                                <p className="mt-0.5 break-words text-[11px] leading-snug text-slate-400">
                                  {item.reason}
                                </p>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Season Overview Card */}
      <div className="space-y-3 border-t border-[#1F2D45] pt-4">
        <div className="rounded-2xl border border-[#F5B800]/35 bg-[#0F1624] p-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="break-words rounded-lg bg-[#F5B800]/15 px-2.5 py-1 text-xs font-extrabold text-[#FFD43B]">
              {patchHistory.seasonName}
            </span>
            <span className="flex items-center gap-1 text-xs font-semibold text-slate-400">
              <Calendar className="h-3.5 w-3.5 shrink-0" />
              Actualizado: {patchHistory.lastUpdated}
            </span>
          </div>
          <p className="break-words text-xs leading-relaxed text-slate-200 sm:text-sm">
            {patchHistory.summary}
          </p>
        </div>

        {/* Type Filters */}
        <div className="relative -mx-3.5 sm:mx-0">
          <div className="flex gap-1.5 overflow-x-auto scroll-smooth px-3.5 pr-10 pb-1 scrollbar-none [touch-action:pan-x_pan-y] sm:px-0 sm:pr-0">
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
          <div
            className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-[#080C14] via-[#080C14]/85 to-transparent sm:hidden"
            aria-hidden="true"
          />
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
                className="flex min-w-0 items-start gap-3 rounded-2xl border border-[#1F2D45] bg-[#0F1624] p-3.5 text-left transition hover:border-slate-500 active:scale-[0.99] disabled:cursor-default disabled:opacity-95"
              >
                {match ? (
                  <BrawlerAvatar
                    name={item.brawler}
                    imageUrl={match.api.imageUrl}
                    imageUrl2={match.api.imageUrl2}
                    rarityColor={match.api.rarity?.color}
                    className="h-12 w-12 border border-[#1F2D45] bg-[#080C14] p-1"
                    roundedClassName="rounded-xl"
                  />
                ) : (
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#1F2D45] bg-[#162033] font-display text-lg font-extrabold text-[#FFD43B]">
                    {item.brawler.slice(0, 2).toUpperCase()}
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <h3 className="break-words text-sm font-extrabold text-white">
                      {item.brawler}
                    </h3>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="rounded bg-[#162033] px-1.5 py-0.5 text-[10px] font-bold text-slate-300">
                        {item.tierChange}
                      </span>
                      <span
                        className={`inline-flex items-center gap-0.5 rounded-md border px-2 py-0.5 text-[10px] font-extrabold ${meta.badge}`}
                      >
                        <Icon className="h-3 w-3 shrink-0" />
                        {meta.label}
                      </span>
                    </div>
                  </div>
                  <p className="mt-1.5 break-words text-xs leading-relaxed text-slate-300">
                    {item.impact}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
