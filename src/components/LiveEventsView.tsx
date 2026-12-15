import { useEffect, useMemo, useState } from 'react';
import { Clock, Crown, Info, Maximize2, RefreshCw, X } from 'lucide-react';
import type {
  ApiEventsResponse,
  ApiMap,
  EnrichedBrawler,
  GarageState,
} from '../types/brawl';
import { getLocalizedMapLabel, translateMode } from '../utils/brawlerMatch';
import {
  buildActiveRotation,
  formatCountdown,
  recommendForMap,
} from '../utils/recommendations';

interface LiveEventsViewProps {
  events: ApiEventsResponse;
  maps: ApiMap[];
  brawlers: EnrichedBrawler[];
  garage: GarageState;
  onSelectBrawler: (slug: string) => void;
  onRefreshEvents: () => Promise<void>;
}

export function LiveEventsView({
  events,
  maps,
  brawlers,
  garage,
  onSelectBrawler,
  onRefreshEvents,
}: LiveEventsViewProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [refreshing, setRefreshing] = useState(false);
  const [previewMap, setPreviewMap] = useState<ApiMap | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const rotation = useMemo(
    () => buildActiveRotation(events, maps),
    [events, maps]
  );

  const previewLabel = previewMap ? getLocalizedMapLabel(previewMap.name) : null;

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefreshEvents();
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <section className="space-y-4 animate-fade-in">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-wide text-white sm:text-3xl">
            MAPAS ACTIVOS HOY
          </h1>
          <p className="text-xs text-slate-400">
            Mejores elecciones para cada mapa. Los tuyos al Nivel 11 brillan en dorado.
          </p>
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          disabled={refreshing}
          className="flex shrink-0 items-center gap-1.5 rounded-xl border border-[#1F2D45] bg-[#0F1624] px-3 py-2 text-xs font-bold text-slate-200 transition hover:border-[#1FA8FF] active:scale-95 disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          <span>Actualizar</span>
        </button>
      </div>

      {/* Status notice for live vs daily rotation fallback */}
      <div
        className={`flex items-start gap-2.5 rounded-2xl border px-3.5 py-2.5 text-xs ${
          rotation.isFallbackRotation
            ? 'border-[#1FA8FF]/30 bg-[#1FA8FF]/10 text-sky-200'
            : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
        }`}
      >
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
        <p className="leading-relaxed">
          {rotation.isFallbackRotation
            ? 'El servicio de eventos en vivo de Brawlify está vacío temporalmente; mostramos la rotación diaria recomendada con mapas oficiales reales hasta el reinicio diario (08:00 UTC).'
            : `Eventos en vivo sincronizados desde Brawlify (${rotation.slots.length} modos activos ahora mismo).`}
        </p>
      </div>

      {/* Event Cards */}
      <div className="grid gap-3.5 md:grid-cols-2">
        {rotation.slots.map((slot, index) => {
          const map = slot.map;
          const mapLabel = getLocalizedMapLabel(map.name);
          const modeName = map.gameMode?.name ?? '3v3';
          const modeColor = map.gameMode?.color || '#1FA8FF';
          const recs = recommendForMap(map.name, modeName, brawlers, garage, 6);
          const countdown = formatCountdown(slot.endTime, nowMs);

          return (
            <article
              key={`${map.id}-${index}`}
              className="overflow-hidden rounded-2xl border border-[#1F2D45] bg-[#0F1624]"
            >
              {/* Mode Header Bar */}
              <div
                className="flex items-center justify-between gap-2 border-b border-white/10 px-3.5 py-2.5"
                style={{
                  background: `linear-gradient(90deg, ${modeColor}26 0%, #0F1624 80%)`,
                }}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {map.gameMode?.imageUrl && (
                    <img
                      src={map.gameMode.imageUrl}
                      alt={translateMode(modeName)}
                      className="h-8 w-8 shrink-0 object-contain"
                    />
                  )}
                  <div className="min-w-0">
                    <span
                      className="block text-[10px] font-extrabold uppercase tracking-wider"
                      style={{ color: modeColor }}
                    >
                      {translateMode(modeName)}
                    </span>
                    <h2 className="truncate text-base font-extrabold leading-tight text-white">
                      {mapLabel.primary}
                    </h2>
                    {mapLabel.englishRef && (
                      <span className="block truncate text-[10px] font-medium text-slate-400">
                        ({mapLabel.englishRef})
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1 rounded-lg border border-white/10 bg-[#080C14]/80 px-2.5 py-1 text-xs font-bold tabular-nums text-slate-200">
                  <Clock className="h-3.5 w-3.5 text-[#F5B800]" />
                  <span>{countdown}</span>
                </div>
              </div>

              {/* Map Thumbnail + Top 6 Picks */}
              <div className="flex flex-col gap-3 p-3.5 sm:flex-row">
                <button
                  type="button"
                  onClick={() => setPreviewMap(map)}
                  className="group relative flex h-32 w-full shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#1F2D45] bg-[#080C14] sm:h-auto sm:w-28"
                  title="Ampliar mapa"
                >
                  <img
                    src={map.imageUrl}
                    alt={mapLabel.primary}
                    loading="lazy"
                    className="h-full w-full object-contain p-1 transition-transform group-hover:scale-105"
                  />
                  <span className="absolute bottom-1.5 right-1.5 flex items-center gap-1 rounded-md bg-[#080C14]/85 px-1.5 py-0.5 text-[10px] font-bold text-slate-200">
                    <Maximize2 className="h-2.5 w-2.5" />
                    Mapa
                  </span>
                </button>

                <div className="flex-1">
                  <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Mejores elecciones recomendadas
                  </p>
                  <div className="grid grid-cols-3 gap-1.5">
                    {recs.map((rec) => (
                      <button
                        key={rec.brawler.slug}
                        type="button"
                        onClick={() => onSelectBrawler(rec.brawler.slug)}
                        className={`relative flex flex-col items-center rounded-xl border p-1.5 text-center transition active:scale-95 ${
                          rec.ownedMax
                            ? 'border-[#F5B800] bg-[#F5B800]/15 shadow-[0_0_0_1px_rgba(245,184,0,0.2)]'
                            : 'border-[#1F2D45] bg-[#162033]/70 hover:border-slate-500'
                        }`}
                      >
                        {rec.ownedMax && (
                          <Crown className="absolute right-1 top-1 h-3 w-3 text-[#FFD43B]" />
                        )}
                        <img
                          src={rec.brawler.api.imageUrl2 || rec.brawler.api.imageUrl}
                          alt={rec.brawler.api.name}
                          loading="lazy"
                          className="h-10 w-10 object-contain"
                        />
                        <span
                          className={`mt-0.5 w-full truncate text-[10px] font-extrabold ${
                            rec.ownedMax ? 'text-[#FFD43B]' : 'text-white'
                          }`}
                        >
                          {rec.brawler.api.name}
                        </span>
                        <span className="w-full truncate text-[9px] text-slate-400">
                          {rec.reasonTag}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {/* Map Preview Lightbox */}
      {previewMap && previewLabel && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm animate-fade-in"
          role="dialog"
          aria-modal="true"
          onClick={() => setPreviewMap(null)}
        >
          <div
            className="w-full max-w-md overflow-hidden rounded-3xl border border-[#1F2D45] bg-[#0F1624] p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <div>
                <span className="text-xs font-bold text-[#1FA8FF]">
                  {translateMode(previewMap.gameMode.name)}
                </span>
                <h3 className="text-lg font-extrabold leading-tight text-white">
                  {previewLabel.primary}
                </h3>
                {previewLabel.englishRef && (
                  <p className="text-[11px] font-medium text-slate-400">
                    ({previewLabel.englishRef})
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setPreviewMap(null)}
                aria-label="Cerrar mapa"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#1F2D45] bg-[#162033] text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <img
              src={previewMap.imageUrl}
              alt={previewLabel.primary}
              className="mx-auto max-h-[65vh] w-full rounded-2xl bg-[#080C14] object-contain p-2"
            />
          </div>
        </div>
      )}
    </section>
  );
}
