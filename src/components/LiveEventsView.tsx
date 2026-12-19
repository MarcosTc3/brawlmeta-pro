import { useEffect, useMemo, useState } from 'react';
import { Clock, Crown, Info, Map as MapIcon, Maximize2, RefreshCw, X } from 'lucide-react';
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
import { BrawlerAvatar } from './BrawlerAvatar';

interface LiveEventsViewProps {
  events: ApiEventsResponse;
  maps: ApiMap[];
  brawlers: EnrichedBrawler[];
  garage: GarageState;
  onSelectBrawler: (slug: string) => void;
  onRefreshEvents: () => Promise<void>;
}

function MapImageThumb({
  imageUrl,
  alt,
  modeColor,
  modeLabel,
  className,
}: {
  imageUrl?: string;
  alt: string;
  modeColor: string;
  modeLabel: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [imageUrl]);

  if (!imageUrl || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-1.5 p-3 text-center ${className ?? 'h-full w-full'}`}
        style={{
          background: `radial-gradient(circle at 50% 40%, ${modeColor}22, #080C14 85%)`,
        }}
      >
        <MapIcon className="h-7 w-7 opacity-80" style={{ color: modeColor }} />
        <span className="text-[10px] font-extrabold text-slate-200 leading-tight">
          {modeLabel}
        </span>
        <span className="rounded bg-white/5 px-1.5 py-0.5 text-[9px] font-bold text-slate-400">
          Mapa oficial
        </span>
      </div>
    );
  }

  return (
    <img
      src={imageUrl}
      alt={alt}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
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

  const isSupercellLive = rotation.source === 'supercell';

  return (
    <section className="space-y-4 animate-fade-in">
      <div className="flex flex-wrap items-start justify-between gap-2 sm:flex-nowrap">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-2xl font-extrabold tracking-wide text-white sm:text-3xl">
              MAPAS ACTIVOS HOY
            </h1>
            {isSupercellLive && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/45 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-extrabold text-emerald-300">
                <span className="relative flex h-2 w-2 shrink-0">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
                </span>
                En directo • Oficial Supercell
              </span>
            )}
          </div>
          <p className="mt-0.5 break-words text-xs text-slate-400">
            Mejores elecciones para cada mapa. Los tuyos al Nivel 11 brillan en dorado.
          </p>
        </div>

        <button
          type="button"
          onClick={handleRefresh}
          disabled={refreshing}
          className="flex shrink-0 items-center gap-1.5 rounded-xl border border-[#1F2D45] bg-[#0F1624] px-3 py-2 text-xs font-bold text-slate-200 transition hover:border-[#1FA8FF] active:scale-95 disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 shrink-0 ${refreshing ? 'animate-spin' : ''}`} />
          <span>Actualizar mapas</span>
        </button>
      </div>

      {/* Status notice: Supercell Official vs Brawlify Emergency Fallback vs Daily Rotation */}
      <div
        className={`flex items-start gap-2.5 rounded-2xl border px-3.5 py-2.5 text-xs ${
          rotation.isFallbackRotation
            ? 'border-[#1FA8FF]/30 bg-[#1FA8FF]/10 text-sky-200'
            : isSupercellLive
              ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200'
              : 'border-amber-500/35 bg-amber-500/10 text-amber-200'
        }`}
      >
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
        <p className="min-w-0 break-words leading-relaxed">
          {rotation.isFallbackRotation
            ? 'Sin conexión temporal con la rotación en vivo; mostramos una rotación recomendada con mapas oficiales hasta el próximo reinicio (08:00 UTC).'
            : isSupercellLive
              ? `Rotación oficial sincronizada en tiempo real desde Supercell (${rotation.slots.length} eventos activos ahora mismo).`
              : `Respaldo temporal de Brawlify activo (${rotation.slots.length} eventos); pulsa «Actualizar mapas» para reintentar con la fuente oficial de Supercell.`}
        </p>
      </div>

      {/* Event Cards */}
      <div className="grid gap-3.5 md:grid-cols-2">
        {rotation.slots.map((slot, index) => {
          const map = slot.map;
          const mapLabel = getLocalizedMapLabel(map.name);
          const modeName = map.gameMode?.name ?? '3v3';
          const modeEs = translateMode(modeName);
          const modeColor = map.gameMode?.color || '#1FA8FF';
          const recs = recommendForMap(map.name, modeName, brawlers, garage, 6);
          const countdown = formatCountdown(slot.endTime, nowMs);

          return (
            <article
              key={`${map.id}-${slot.slot?.id ?? index}`}
              className="overflow-hidden rounded-2xl border border-[#1F2D45] bg-[#0F1624]"
            >
              {/* Mode Header Bar */}
              <div
                className="flex items-center justify-between gap-2 border-b border-white/10 px-3.5 py-2.5"
                style={{
                  background: `linear-gradient(90deg, ${modeColor}26 0%, #0F1624 80%)`,
                }}
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  {map.gameMode?.imageUrl ? (
                    <img
                      src={map.gameMode.imageUrl}
                      alt={modeEs}
                      referrerPolicy="no-referrer"
                      className="h-8 w-8 shrink-0 object-contain"
                    />
                  ) : (
                    <span
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/15 font-display text-xs font-extrabold text-white"
                      style={{ backgroundColor: `${modeColor}33` }}
                    >
                      {modeEs.slice(0, 2).toUpperCase()}
                    </span>
                  )}
                  <div className="min-w-0">
                    <span
                      className="block text-[10px] font-extrabold uppercase tracking-wider"
                      style={{ color: modeColor }}
                    >
                      {modeEs}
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
                  <MapImageThumb
                    imageUrl={map.imageUrl}
                    alt={mapLabel.primary}
                    modeColor={modeColor}
                    modeLabel={modeEs}
                    className="h-full w-full object-contain p-1 transition-transform group-hover:scale-105"
                  />
                  {map.imageUrl && (
                    <span className="absolute bottom-1.5 right-1.5 flex items-center gap-1 rounded-md bg-[#080C14]/85 px-1.5 py-0.5 text-[10px] font-bold text-slate-200">
                      <Maximize2 className="h-2.5 w-2.5" />
                      Mapa
                    </span>
                  )}
                </button>

                <div className="min-w-0 flex-1">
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
                        <BrawlerAvatar
                          name={rec.brawler.api.name}
                          imageUrl={rec.brawler.api.imageUrl}
                          imageUrl2={rec.brawler.api.imageUrl2}
                          rarityColor={rec.brawler.api.rarity?.color}
                          className="h-10 w-10"
                          roundedClassName="rounded-lg"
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
            className="flex max-h-[90dvh] w-full max-w-md flex-col overflow-hidden rounded-3xl border border-[#1F2D45] bg-[#0F1624] p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex shrink-0 items-start justify-between gap-2">
              <div className="min-w-0">
                <span className="text-xs font-bold text-[#1FA8FF]">
                  {translateMode(previewMap.gameMode.name)}
                </span>
                <h3 className="break-words text-lg font-extrabold leading-tight text-white">
                  {previewLabel.primary}
                </h3>
                {previewLabel.englishRef && (
                  <p className="break-words text-[11px] font-medium text-slate-400">
                    ({previewLabel.englishRef})
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setPreviewMap(null)}
                aria-label="Cerrar mapa"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#1F2D45] bg-[#162033] text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto">
              <MapImageThumb
                imageUrl={previewMap.imageUrl}
                alt={previewLabel.primary}
                modeColor={previewMap.gameMode?.color || '#1FA8FF'}
                modeLabel={translateMode(previewMap.gameMode.name)}
                className="mx-auto max-h-[65dvh] min-h-[180px] w-full rounded-2xl bg-[#080C14] object-contain p-2"
              />
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
