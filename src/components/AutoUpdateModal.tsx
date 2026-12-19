import { useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { BellRing, Calendar, ChevronRight, History, Sparkles, X } from 'lucide-react';
import type {
  AutoUpdateCategory,
  AutoUpdateChangeType,
  AutoUpdateEntry,
  EnrichedBrawler,
} from '../types/brawl';
import { slugifyBrawler } from '../utils/brawlerMatch';
import { BrawlerAvatar } from './BrawlerAvatar';

export const AUTO_UPDATE_CATEGORY_META: Record<
  AutoUpdateCategory,
  { label: string; badgeClass: string }
> = {
  meta_shift: {
    label: '🔥 Tendencia Competitiva',
    badgeClass: 'border-orange-500/45 bg-orange-500/15 text-orange-300',
  },
  patch: {
    label: '🛠️ Parche Oficial',
    badgeClass: 'border-[#1FA8FF]/45 bg-[#1FA8FF]/15 text-[#38BDF8]',
  },
  new_brawler: {
    label: '🆕 Nuevo Brawler',
    badgeClass: 'border-[#F5B800]/50 bg-[#F5B800]/15 text-[#FFD43B]',
  },
};

export const AUTO_UPDATE_BADGES: Record<
  AutoUpdateChangeType,
  { label: string; badgeClass: string }
> = {
  tier_up: {
    label: '📈 Subió de Tier',
    badgeClass: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
  },
  tier_down: {
    label: '📉 Bajó de Tier',
    badgeClass: 'border-rose-500/40 bg-rose-500/15 text-rose-300',
  },
  build_change: {
    label: '🔧 Cambio de configuración',
    badgeClass: 'border-[#1FA8FF]/45 bg-[#1FA8FF]/15 text-[#38BDF8]',
  },
  new_brawler: {
    label: '🆕 Nuevo Brawler',
    badgeClass: 'border-[#F5B800]/50 bg-[#F5B800]/15 text-[#FFD43B]',
  },
  buff: {
    label: '⬆️ Mejora',
    badgeClass: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
  },
  nerf: {
    label: '⬇️ Ajuste a la baja',
    badgeClass: 'border-rose-500/40 bg-rose-500/15 text-rose-300',
  },
  rework: {
    label: '🔄 Rediseño',
    badgeClass: 'border-indigo-400/45 bg-indigo-500/15 text-indigo-300',
  },
};

interface AutoUpdateModalProps {
  isOpen: boolean;
  update: AutoUpdateEntry | null;
  brawlers: EnrichedBrawler[];
  onClose: () => void;
  onConfirm: () => void;
  onViewHistory: () => void;
  onSelectBrawler: (slug: string) => void;
}

export function AutoUpdateModal({
  isOpen,
  update,
  brawlers,
  onClose,
  onConfirm,
  onViewHistory,
  onSelectBrawler,
}: AutoUpdateModalProps) {
  const brawlerBySlug = useMemo(() => {
    const map = new Map<string, EnrichedBrawler>();
    for (const b of brawlers) {
      map.set(b.slug, b);
    }
    return map;
  }, [brawlers]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !update) return null;

  const categoryMeta =
    AUTO_UPDATE_CATEGORY_META[update.category ?? 'patch'] ??
    AUTO_UPDATE_CATEGORY_META.patch;

  return createPortal(
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label="Novedades de BrawlMeta Pro"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl border border-[#F5B800]/40 bg-[#0B111D] shadow-2xl sm:rounded-3xl animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-[#1F2D45] bg-gradient-to-br from-[#F5B800]/18 via-[#0F1624] to-[#1FA8FF]/15 px-4 py-3.5">
          <div className="flex min-w-0 items-start gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-[#F5B800]/45 bg-[#F5B800]/15 text-[#FFD43B]">
              <BellRing className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 rounded-md bg-[#F5B800] px-1.5 py-0.5 text-[10px] font-extrabold uppercase text-[#080C14]">
                  <Sparkles className="h-2.5 w-2.5" />
                  Radar Diario
                </span>
                <span
                  className={`rounded-md border px-1.5 py-0.5 text-[10px] font-extrabold ${categoryMeta.badgeClass}`}
                >
                  {categoryMeta.label}
                </span>
                <span className="flex items-center gap-1 text-[11px] font-semibold text-slate-300">
                  <Calendar className="h-3 w-3 text-[#1FA8FF]" />
                  {update.date}
                </span>
              </div>
              <h2 className="mt-1 break-words font-display text-xl font-extrabold leading-tight text-white sm:text-2xl">
                ¡Novedades! La web se ha actualizado sola
              </h2>
              <p className="mt-0.5 break-words text-xs font-bold text-[#FFD43B]">
                {update.title}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar novedades"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#1F2D45] bg-[#162033] text-slate-300 hover:text-white active:scale-95"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-3 overflow-y-auto px-4 py-3.5">
          <p className="break-words rounded-2xl border border-[#1F2D45] bg-[#0F1624] p-3 text-xs leading-relaxed text-slate-200">
            {update.summary}
          </p>

          <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] font-bold text-slate-400">
            <span>Cambios detectados ({update.changes.length})</span>
            <span>Toca un brawler para ver su ficha</span>
          </div>

          <div className="space-y-2">
            {update.changes.map((item, idx) => {
              const slug = slugifyBrawler(item.brawler);
              const matched = brawlerBySlug.get(slug);
              const badge = AUTO_UPDATE_BADGES[item.changeType] ?? AUTO_UPDATE_BADGES.rework;

              return (
                <button
                  key={`${item.brawler}-${item.changeType}-${idx}`}
                  type="button"
                  onClick={() => {
                    if (!matched) return;
                    onClose();
                    onSelectBrawler(matched.slug);
                  }}
                  disabled={!matched}
                  className="flex w-full items-start gap-2.5 rounded-2xl border border-[#1F2D45] bg-[#0F1624] p-3 text-left transition hover:border-[#F5B800]/60 active:scale-[0.99] disabled:cursor-default"
                >
                  {matched ? (
                    <BrawlerAvatar
                      name={item.brawler}
                      imageUrl={matched.api.imageUrl}
                      imageUrl2={matched.api.imageUrl2}
                      rarityColor={matched.api.rarity?.color}
                      className="h-11 w-11 border border-[#1F2D45] bg-[#080C14] p-1"
                      roundedClassName="rounded-xl"
                    />
                  ) : (
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#1F2D45] bg-[#162033] font-display text-sm font-extrabold text-[#FFD43B]">
                      {item.brawler.slice(0, 2).toUpperCase()}
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span className="inline-flex items-center gap-1 text-sm font-extrabold text-white">
                        {item.brawler}
                        {matched && <ChevronRight className="h-3.5 w-3.5 text-slate-400" />}
                      </span>
                      <span
                        className={`rounded-md border px-2 py-0.5 text-[10px] font-extrabold ${badge.badgeClass}`}
                      >
                        {badge.label}
                      </span>
                    </div>
                    <p className="mt-1 break-words text-xs font-bold text-slate-100">
                      {item.detail}
                    </p>
                    <p className="mt-0.5 break-words text-[11px] leading-relaxed text-slate-400">
                      {item.reason}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Sticky Modal Footer */}
        <div className="flex shrink-0 gap-2 border-t border-[#1F2D45] bg-[#0B111D] px-4 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:pb-3">
          <button
            type="button"
            onClick={onViewHistory}
            className="flex flex-1 min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#1F2D45] bg-[#162033] px-3 py-2.5 text-xs font-bold text-slate-200 hover:border-[#1FA8FF] active:scale-95"
          >
            <History className="h-4 w-4 shrink-0 text-[#1FA8FF]" />
            <span className="truncate">Ver historial</span>
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="flex flex-1 min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#F5B800] px-3 py-2.5 text-xs font-extrabold text-[#080C14] active:scale-95"
          >
            <span>Entendido</span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
