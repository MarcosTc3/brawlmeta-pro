import type { ReactNode } from 'react';
import {
  Award,
  Clock,
  Crown,
  Flame,
  Shield,
  Swords,
  Users,
} from 'lucide-react';
import type { AppTab } from '../types/brawl';

interface LayoutShellProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  maxedCount: number;
  children: ReactNode;
}

const NAV_ITEMS: { id: AppTab; label: string; shortLabel: string; icon: typeof Users }[] = [
  { id: 'brawlers', label: 'Brawlers', shortLabel: 'Brawlers', icon: Users },
  { id: 'tiers', label: 'Tier List', shortLabel: 'Tiers', icon: Award },
  { id: 'today', label: 'Hoy En Vivo', shortLabel: 'Hoy', icon: Clock },
  { id: 'draft', label: 'Draft Ranked', shortLabel: 'Draft', icon: Shield },
  { id: 'garage', label: '1v1 y Garaje', shortLabel: 'Garaje', icon: Swords },
  { id: 'patches', label: 'Parches', shortLabel: 'Parches', icon: Flame },
];

export function LayoutShell({
  activeTab,
  onSelectTab,
  maxedCount,
  children,
}: LayoutShellProps) {
  return (
    <div className="min-h-screen bg-[#080C14] text-slate-100 flex flex-col">
      {/* Top App Header */}
      <header className="sticky top-0 z-30 border-b border-[#1F2D45] bg-[#080C14]/95 backdrop-blur-md pt-safe">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-3.5 py-2.5 sm:px-6">
          <button
            type="button"
            onClick={() => onSelectTab('brawlers')}
            className="flex items-center gap-2.5 text-left focus:outline-none"
          >
            <img
              src="/icons/icon.svg"
              alt="BrawlMeta Pro"
              className="h-9 w-9 shrink-0 rounded-xl border border-[#1F2D45]"
            />
            <div className="leading-none">
              <div className="flex items-center gap-1.5">
                <span className="font-display text-xl font-extrabold tracking-wide text-white">
                  BRAWLMETA
                </span>
                <span className="rounded bg-[#F5B800] px-1.5 py-0.5 font-display text-xs font-extrabold text-[#080C14]">
                  PRO
                </span>
              </div>
              <p className="mt-0.5 text-[11px] font-medium text-slate-400">
                Meta T57 · Brawlidays
              </p>
            </div>
          </button>

          {/* Desktop Navigation */}
          <nav className="hidden items-center gap-1 md:flex" aria-label="Navegación principal">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors ${
                    isActive
                      ? 'bg-[#F5B800] text-[#080C14]'
                      : 'text-slate-300 hover:bg-[#162033] hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Garage Quick Counter */}
          <button
            type="button"
            onClick={() => onSelectTab('garage')}
            className="flex items-center gap-1.5 rounded-xl border border-[#F5B800]/35 bg-[#F5B800]/10 px-2.5 py-1.5 text-xs font-bold text-[#FFD43B] transition hover:bg-[#F5B800]/20 active:scale-95"
            title="Ir a Mi Garaje"
          >
            <Crown className="h-3.5 w-3.5 shrink-0" />
            <span>{maxedCount} al 11</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-3.5 pb-24 pt-3.5 sm:px-6 md:pb-10 md:pt-6">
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
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 transition-colors active:scale-95 ${
                  isActive
                    ? 'bg-[#F5B800]/15 text-[#FFD43B]'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon
                  className={`h-[18px] w-[18px] ${
                    isActive ? 'stroke-[2.4]' : 'stroke-[1.9]'
                  }`}
                />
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
