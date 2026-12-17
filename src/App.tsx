import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertCircle, Loader2, RefreshCw } from 'lucide-react';
import metaBuildsJson from './data/metaBuilds.json';
import { AutoUpdateModal } from './components/AutoUpdateModal';
import { BrawlerDetailModal } from './components/BrawlerDetailModal';
import { BrawlersView } from './components/BrawlersView';
import { DraftView } from './components/DraftView';
import { GarageAndDuelView } from './components/GarageAndDuelView';
import { LayoutShell } from './components/LayoutShell';
import { LiveEventsView } from './components/LiveEventsView';
import { PatchesView } from './components/PatchesView';
import { TierListView } from './components/TierListView';
import { useAutoUpdateNotice } from './hooks/useAutoUpdateNotice';
import { useGarage } from './hooks/useGarage';
import { fetchLiveBrawlData, refreshLiveEventsOnly } from './services/brawlApi';
import type {
  ApiBrawler,
  ApiEventsResponse,
  ApiMap,
  AppTab,
  EnrichedBrawler,
  MetaBuildsMap,
} from './types/brawl';
import { TIER_SCORE, slugifyBrawler } from './utils/brawlerMatch';

const metaBuilds = metaBuildsJson as MetaBuildsMap;

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('brawlers');
  const [apiBrawlers, setApiBrawlers] = useState<ApiBrawler[]>([]);
  const [events, setEvents] = useState<ApiEventsResponse>({ active: [], upcoming: [] });
  const [maps, setMaps] = useState<ApiMap[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);

  const {
    garage,
    account,
    lastTag,
    getEntry,
    toggleField,
    setLevel11,
    importAccountData,
    clearAccount,
    exportGarageJson,
    importGarageJson,
    stats,
  } = useGarage();

  const {
    updates: autoUpdates,
    latestUpdate,
    lastCheckedAt,
    lastCheckStatus,
    trending,
    hasUnreadUpdates,
    isModalOpen: isUpdateModalOpen,
    markAsSeen,
    dismissModal,
    openPreviewModal,
  } = useAutoUpdateNotice();

  const loadData = useCallback(async (force = false) => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchLiveBrawlData(force);
      setApiBrawlers(data.brawlers);
      setEvents(data.events);
      setMaps(data.maps);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo conectar con la API pública de Brawlify.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData(false);
  }, [loadData]);

  const handleRefreshEvents = useCallback(async () => {
    try {
      const nextEvents = await refreshLiveEventsOnly(maps);
      setEvents(nextEvents);
    } catch {
      // Keep current rotation if refresh fails transiently
    }
  }, [maps]);

  const enrichedBrawlers = useMemo<EnrichedBrawler[]>(() => {
    return apiBrawlers
      .map((api) => {
        const slug = slugifyBrawler(api.name);
        const meta = metaBuilds[slug] ?? null;
        return {
          slug,
          api,
          meta,
          garage: getEntry(slug),
        };
      })
      .sort((a, b) => {
        if (a.meta && !b.meta) return -1;
        if (!a.meta && b.meta) return 1;
        if (a.meta && b.meta) {
          const diff = TIER_SCORE[b.meta.tier3v3] - TIER_SCORE[a.meta.tier3v3];
          if (diff !== 0) return diff;
        }
        return a.api.name.localeCompare(b.api.name);
      });
  }, [apiBrawlers, getEntry]);

  const selectedBrawler = useMemo(
    () =>
      selectedSlug
        ? enrichedBrawlers.find((b) => b.slug === selectedSlug) ?? null
        : null,
    [enrichedBrawlers, selectedSlug]
  );

  const handleSelectTab = useCallback((tab: AppTab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  return (
    <LayoutShell
      activeTab={activeTab}
      onSelectTab={handleSelectTab}
      maxedCount={stats.maxedCount}
      hasUnreadUpdates={hasUnreadUpdates}
      lastCheckedAt={lastCheckedAt}
    >
      {loading && apiBrawlers.length === 0 ? (
        <div className="flex min-h-[60vh] flex-col items-center justify-center gap-3 text-center">
          <Loader2 className="h-9 w-9 animate-spin text-[#F5B800]" />
          <div>
            <p className="text-sm font-bold text-white">
              Sincronizando datos en directo...
            </p>
            <p className="mt-0.5 text-xs text-slate-400">
              Cargando brawlers, gadgets, estelares y mapas oficiales activos.
            </p>
          </div>
        </div>
      ) : error && apiBrawlers.length === 0 ? (
        <div className="mx-auto mt-10 max-w-md rounded-2xl border border-rose-500/40 bg-[#0F1624] p-6 text-center">
          <AlertCircle className="mx-auto h-9 w-9 text-rose-400" />
          <h2 className="mt-3 text-base font-extrabold text-white">
            Error de conexión en vivo
          </h2>
          <p className="mt-1 text-xs text-slate-300">{error}</p>
          <button
            type="button"
            onClick={() => void loadData(true)}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#F5B800] px-4 py-2.5 text-xs font-extrabold text-[#080C14]"
          >
            <RefreshCw className="h-4 w-4" />
            <span>Reintentar conexión</span>
          </button>
        </div>
      ) : (
        <>
          {activeTab === 'brawlers' && (
            <BrawlersView
              brawlers={enrichedBrawlers}
              onSelectBrawler={setSelectedSlug}
            />
          )}
          {activeTab === 'tiers' && (
            <TierListView
              brawlers={enrichedBrawlers}
              onSelectBrawler={setSelectedSlug}
            />
          )}
          {activeTab === 'today' && (
            <LiveEventsView
              events={events}
              maps={maps}
              brawlers={enrichedBrawlers}
              garage={garage}
              onSelectBrawler={setSelectedSlug}
              onRefreshEvents={handleRefreshEvents}
            />
          )}
          {activeTab === 'draft' && (
            <DraftView
              maps={maps}
              brawlers={enrichedBrawlers}
              garage={garage}
              onSelectBrawler={setSelectedSlug}
            />
          )}
          {activeTab === 'garage' && (
            <GarageAndDuelView
              brawlers={enrichedBrawlers}
              apiBrawlers={apiBrawlers}
              garage={garage}
              account={account}
              lastTag={lastTag}
              stats={stats}
              onToggleGarage={toggleField}
              onSetLevel11={setLevel11}
              onImportAccount={importAccountData}
              onClearAccount={clearAccount}
              onExportJson={exportGarageJson}
              onImportJson={importGarageJson}
              onSelectBrawler={setSelectedSlug}
            />
          )}
          {activeTab === 'patches' && (
            <PatchesView
              brawlers={enrichedBrawlers}
              updates={autoUpdates}
              lastCheckedAt={lastCheckedAt}
              lastCheckStatus={lastCheckStatus}
              trending={trending}
              hasUnreadUpdates={hasUnreadUpdates}
              onMarkUpdatesSeen={markAsSeen}
              onPreviewUpdateModal={openPreviewModal}
              onSelectBrawler={setSelectedSlug}
            />
          )}
        </>
      )}

      <BrawlerDetailModal
        brawler={selectedBrawler}
        allBrawlers={enrichedBrawlers}
        hasImportedAccount={Boolean(account)}
        onClose={() => setSelectedSlug(null)}
        onSelectBrawler={(slug) => setSelectedSlug(slug)}
        onToggleGarage={toggleField}
      />

      <AutoUpdateModal
        isOpen={isUpdateModalOpen && apiBrawlers.length > 0}
        update={latestUpdate}
        brawlers={enrichedBrawlers}
        onClose={dismissModal}
        onConfirm={markAsSeen}
        onViewHistory={() => {
          markAsSeen();
          handleSelectTab('patches');
        }}
        onSelectBrawler={(slug) => setSelectedSlug(slug)}
      />
    </LayoutShell>
  );
}
