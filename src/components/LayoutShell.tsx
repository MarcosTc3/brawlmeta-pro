import type { ReactNode } from 'react';
import { useState } from 'react';
import {
  Award,
  Clock,
  Crown,
  Flame,
  RefreshCw,
  Shield,
  Swords,
  Users,
} from 'lucide-react';
import type { AppTab } from '../types/brawl';
import { formatRelativeRadarTime } from '../utils/relativeTime';

interface LayoutShellProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  maxedCount: number;
  hasUnreadUpdates?: boolean;
  lastCheckedAt?: string;
  children: ReactNode;
}

const NAV_ITEMS: { id: AppTab; label: string; shortLabel: string; icon: typeof Users }[] = [
  { id: 'brawlers', label: 'Brawlers', shortLabel: 'Brawlers', icon: Users },
  { id: 'tiers', label: 'Clasificación', shortLabel: 'Tiers', icon: Award },
  { id: 'today', label: 'Hoy En Vivo', shortLabel: 'Hoy', icon: Clock },
  { id: 'draft', label: 'Selección (Draft)', shortLabel: 'Draft', icon: Shield },
  { id: 'garage', label: '1v1 y Garaje', shortLabel: 'Garaje', icon: Swords },
  { id: 'patches', label: 'Radar y Parches', shortLabel: 'Parches', icon: Flame },
];

export function LayoutShell({
  activeTab,
  onSelectTab,
  maxedCount,
  hasUnreadUpdates = false,
  lastCheckedAt,
  children,
}: LayoutShellProps) {
  const radarTime = formatRelativeRadarTime(lastCheckedAt);
  const [reloading, setReloading] = useState(false);

  const handleForceCleanReload = async () => {
    setReloading(true);
    try {
      try {
        for (const key of Object.keys(sessionStorage)) {
          if (key.startsWith('brawlmeta_cache_')) {
            sessionStorage.removeItem(key);
          }
        }
      } catch {
        // Ignorar errores de almacenamiento
      }

      if ('caches' in window) {
        try {
          const cacheKeys = await window.caches.keys();
          await Promise.all(cacheKeys.map((k) => window.caches.delete(k)));
        } catch {
          // Ignorar errores de Cache Storage
        }
      }

      if ('serviceWorker' in navigator) {
        try {
          const regs = await navigator.serviceWorker.getRegistrations();
          await Promise.all(regs.map((reg) => reg.update().catch(() => undefined)));
        } catch {
          // Ignorar errores del Service Worker
        }
      }
    } finally {
      window.location.reload();
    }
  };

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#080C14] text-slate-100 flex flex-col">
      {/* Top App Header */}
      <header className="sticky top-0 z-30 border-b border-[#1F2D45] bg-[#080C14]/95 backdrop-blur-md pt-safe">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3.5 py-2.5 sm:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-2 md:flex-initial">
            <button
              type="button"
              onClick={() => onSelectTab('brawlers')}
              aria-label="Ir al inicio de BrawlMeta Pro"
              className="shrink-0 transition focus:outline-none active:scale-95"
            >
              <img
                src="/icons/icon.svg"
                alt="BrawlMeta Pro"
                className="h-8 w-8 rounded-xl border border-[#1F2D45] sm:h-9 sm:w-9"
              />
            </button>
            <div className="min-w-0 flex-1 leading-none">
              <button
                type="button"
                onClick={() => onSelectTab('brawlers')}
                className="flex max-w-full items-center gap-1.5 text-left focus:outline-none"
              >
                <span className="truncate font-display text-lg font-extrabold tracking-wide text-white sm:text-xl">
                  BRAWLMETA
                </span>
                <span className="shrink-0 rounded bg-[#F5B800] px-1.5 py-0.5 font-display text-[11px] font-extrabold text-[#080C14] sm:text-xs">
                  PRO
                </span>
              </button>
              <div className="mt-0.5 flex min-w-0 items-center gap-1 text-[11px] font-medium leading-tight text-slate-400">
                <span className="shrink-0">Meta T57</span>
                <span className="shrink-0 text-slate-600" aria-hidden="true">
                  ·
                </span>
                <button
                  type="button"
                  onClick={() => onSelectTab('patches')}
                  title={`Radar diario: revisado ${radarTime.relative} (${radarTime.exact})`}
                  className="inline-flex min-w-0 items-center gap-1 truncate font-semibold text-emerald-300 transition hover:text-emerald-200 focus:outline-none"
                >
                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400 animate-pulse" />
                  <span className="truncate">Radar {radarTime.relative}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Desktop Navigation */}
          <nav className="hidden items-center gap-1 md:flex" aria-label="Navegación principal">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              const showBadge = item.id === 'patches' && hasUnreadUpdates;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`relative flex items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-semibold transition-colors lg:px-3 ${
                    isActive
                      ? 'bg-[#F5B800] text-[#080C14]'
                      : 'text-slate-300 hover:bg-[#162033] hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="whitespace-nowrap">{item.label}</span>
                  {showBadge && (
                    <span
                      className="h-2 w-2 rounded-full bg-rose-500 ring-2 ring-[#080C14]"
                      aria-label="Novedades sin leer"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Header Actions: Clean Reload + Garage Quick Counter */}
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => void handleForceCleanReload()}
              disabled={reloading}
              aria-label="Forzar recarga limpia"
              title="Forzar recarga limpia sin caché"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#1F2D45] bg-[#0F1624] text-slate-300 transition hover:border-[#1FA8FF] hover:text-white active:scale-95 disabled:opacity-60"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${reloading ? 'animate-spin text-[#1FA8FF]' : ''}`} />
            </button>

            <button
              type="button"
              onClick={() => onSelectTab('garage')}
              className="flex shrink-0 items-center gap-1 whitespace-nowrap rounded-xl border border-[#F5B800]/35 bg-[#F5B800]/10 px-2 py-1.5 text-[11px] font-bold text-[#FFD43B] transition hover:bg-[#F5B800]/20 active:scale-95 sm:gap-1.5 sm:px-2.5 sm:text-xs"
              title="Ir a Mi Garaje"
            >
              <Crown className="h-3.5 w-3.5 shrink-0" />
              <span>{maxedCount} al 11</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-3.5 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-3.5 sm:px-6 md:pb-10 md:pt-6">
        {children}
      </main>

      {/* Mobile Fixed Bottom Navigation Bar */}
      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[#1F2D45] bg-[#0B111D]/95 backdrop-blur-lg md:hidden pb-safe"
        aria-label="Navegación móvil"
      >
        <div className="grid grid-cols-6 gap-0.5 px-1 pt-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            const showBadge = item.id === 'patches' && hasUnreadUpdates;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative flex min-h-[52px] min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 transition-colors active:scale-95 ${
                  isActive
                    ? 'bg-[#F5B800]/15 text-[#FFD43B]'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <div className="relative">
                  <Icon
                    className={`h-[18px] w-[18px] ${
                      isActive ? 'stroke-[2.4]' : 'stroke-[1.9]'
                    }`}
                  />
                  {showBadge && (
                    <span
                      className="absolute -right-1.5 -top-1 h-2.5 w-2.5 rounded-full bg-rose-500 ring-2 ring-[#0B111D]"
                      aria-label="Novedades sin leer"
                    />
                  )}
                </div>
                <span className="truncate text-[10px] font-bold leading-tight">
                  {item.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
