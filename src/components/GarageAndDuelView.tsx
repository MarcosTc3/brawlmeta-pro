import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  ArrowUpCircle,
  Check,
  Crown,
  Download,
  Hash,
  Loader2,
  RefreshCw,
  Search,
  Sparkles,
  Swords,
  Trophy,
  Upload,
  X,
  Zap,
} from 'lucide-react';
import { fetchPlayerAccountByTag, formatInputTag } from '../services/playerApi';
import type {
  ApiBrawler,
  EnrichedBrawler,
  GarageState,
  GarageToggleField,
  ImportedAccountSummary,
  PlayerApiProfile,
} from '../types/brawl';
import {
  TIER_STYLES,
  getGearMeta,
  getLocalizedAbilityLabel,
  normalizeKey,
  translateClass,
  translateMode,
} from '../utils/brawlerMatch';
import { compare1v1, computeUpgradePriorities } from '../utils/recommendations';
import { AbilityIcon } from './AbilityIcon';
import { BrawlerAvatar } from './BrawlerAvatar';
import { GearIcon } from './GearIcon';

function localizeGarageAbility(
  rawName: string,
  meta: EnrichedBrawler['meta'],
  kind: 'sp' | 'gd'
): string {
  if (!meta) return rawName;
  const targetNorm = normalizeKey(rawName);
  if (kind === 'sp') {
    if (normalizeKey(meta.build3v3.starPower) === targetNorm && meta.build3v3.starPowerEs) {
      return meta.build3v3.starPowerEs;
    }
    if (normalizeKey(meta.buildAlt.starPower) === targetNorm && meta.buildAlt.starPowerEs) {
      return meta.buildAlt.starPowerEs;
    }
  } else {
    if (normalizeKey(meta.build3v3.gadget) === targetNorm && meta.build3v3.gadgetEs) {
      return meta.build3v3.gadgetEs;
    }
    if (normalizeKey(meta.buildAlt.gadget) === targetNorm && meta.buildAlt.gadgetEs) {
      return meta.buildAlt.gadgetEs;
    }
  }
  return rawName;
}

interface GarageAndDuelViewProps {
  brawlers: EnrichedBrawler[];
  apiBrawlers: ApiBrawler[];
  garage: GarageState;
  account: ImportedAccountSummary | null;
  lastTag?: string;
  stats: {
    maxedCount: number;
    hcCount: number;
    buffiesCount: number;
    totalTrophies: number | null;
  };
  onToggleGarage: (slug: string, field: GarageToggleField) => void;
  onSetLevel11: (slug: string, value: boolean) => void;
  onImportAccount: (
    player: PlayerApiProfile,
    apiBrawlers: ApiBrawler[]
  ) => {
    syncedCount: number;
    level11Count: number;
    totalStarPowers: number;
    totalGadgets: number;
    totalGears: number;
  };
  onClearAccount: () => void;
  onExportJson: () => string;
  onImportJson: (raw: string) => { ok: boolean; count: number; error?: string };
  onSelectBrawler: (slug: string) => void;
}

export function GarageAndDuelView({
  brawlers,
  apiBrawlers,
  garage,
  account,
  lastTag = '',
  stats,
  onToggleGarage,
  onSetLevel11,
  onImportAccount,
  onClearAccount,
  onExportJson,
  onImportJson,
  onSelectBrawler,
}: GarageAndDuelViewProps) {
  const savedTag = account?.tag || lastTag;
  const [subTab, setSubTab] = useState<'garage' | 'duel'>('garage');
  const [garageQuery, setGarageQuery] = useState('');
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState('');
  const [tagModalOpen, setTagModalOpen] = useState(false);
  const [tagInput, setTagInput] = useState(savedTag);
  const [tagLoading, setTagLoading] = useState(false);
  const [tagFeedback, setTagFeedback] = useState<{
    kind: 'error' | 'info';
    code?: string;
    message: string;
  } | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // 1v1 state
  const [slugA, setSlugA] = useState<string>(() => brawlers[0]?.slug ?? 'surge');
  const [slugB, setSlugB] = useState<string>(() => {
    const found = brawlers.find((b) => b.slug === 'vince');
    return found ? found.slug : brawlers[1]?.slug ?? 'edgar';
  });

  const upgradeReport = useMemo(
    () => computeUpgradePriorities(brawlers, garage),
    [brawlers, garage]
  );

  const filteredGarageBrawlers = useMemo(() => {
    const q = garageQuery.trim().toLowerCase();
    const list = brawlers.filter(
      (b) =>
        !q ||
        b.api.name.toLowerCase().includes(q) ||
        translateClass(b.api.class.name).toLowerCase().includes(q)
    );
    return list.sort((a, b) => {
      const maxDiff = Number(b.garage.level11) - Number(a.garage.level11);
      if (maxDiff !== 0) return maxDiff;
      const trophyDiff = (b.garage.trophies ?? -1) - (a.garage.trophies ?? -1);
      if (trophyDiff !== 0) return trophyDiff;
      return a.api.name.localeCompare(b.api.name);
    });
  }, [brawlers, garageQuery]);

  const brawlerA = useMemo(
    () => brawlers.find((b) => b.slug === slugA) ?? brawlers[0],
    [brawlers, slugA]
  );
  const brawlerB = useMemo(
    () => brawlers.find((b) => b.slug === slugB) ?? brawlers[1] ?? brawlers[0],
    [brawlers, slugB]
  );

  const duelResult = useMemo(
    () => (brawlerA && brawlerB ? compare1v1(brawlerA, brawlerB) : null),
    [brawlerA, brawlerB]
  );

  const showToast = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 3200);
  };

  const handleOpenTagModal = () => {
    setTagInput(savedTag);
    setTagFeedback(null);
    setTagModalOpen(true);
  };

  const handleSyncByTag = async (rawTagToFetch?: string) => {
    const queryTag = rawTagToFetch ?? tagInput;
    setTagLoading(true);
    setTagFeedback(null);

    const res = await fetchPlayerAccountByTag(queryTag);
    setTagLoading(false);

    if (!res.ok) {
      const isMissingToken =
        res.code === 'MISSING_TOKEN' || res.code === 'SERVERLESS_UNAVAILABLE';
      setTagFeedback({
        kind: isMissingToken ? 'info' : 'error',
        code: res.code,
        message: res.error,
      });
      if (!tagModalOpen) {
        setTagModalOpen(true);
      }
      return;
    }

    const summary = onImportAccount(res.player, apiBrawlers);
    setTagInput(res.player.tag);
    setTagModalOpen(false);
    setTagFeedback(null);
    showToast(
      `Cuenta ${res.player.name} (${res.player.trophies.toLocaleString('es-ES')} 🏆) sincronizada: ${summary.syncedCount} brawlers, ${summary.level11Count} al Nv. 11 y ${summary.totalGears} refuerzos`
    );
  };

  const handleExport = async () => {
    const json = onExportJson();
    try {
      await navigator.clipboard.writeText(json);
    } catch {
      // Ignorar error de portapapeles y descargar archivo igualmente
    }
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'brawlmeta-garaje.json';
    a.click();
    URL.revokeObjectURL(url);
    showToast('Garaje exportado (copiado y descargado)');
  };

  const handleImportSubmit = () => {
    const res = onImportJson(importText);
    if (res.ok) {
      setImportOpen(false);
      setImportText('');
      showToast(`Garaje importado (${res.count} brawlers guardados)`);
    } else {
      showToast(res.error ?? 'No se pudo importar');
    }
  };

  return (
    <section className="space-y-4 animate-fade-in">
      <div className="flex items-end justify-between gap-2">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-wide text-white sm:text-3xl">
            1V1 Y MI GARAJE
          </h1>
          <p className="text-xs text-slate-400">
            Gestiona tu cuenta en local, descubre a quién subir al 11 o compara duelos 1v1.
          </p>
        </div>
      </div>

      {feedback && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-2 text-xs font-bold text-emerald-300">
          <Check className="h-4 w-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Sub-view Switch */}
      <div className="grid grid-cols-2 gap-1 rounded-2xl border border-[#1F2D45] bg-[#0F1624] p-1">
        <button
          type="button"
          onClick={() => setSubTab('garage')}
          className={`flex min-h-[44px] min-w-0 items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-xs font-extrabold transition sm:px-3 ${
            subTab === 'garage'
              ? 'bg-[#F5B800] text-[#080C14]'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          <Crown className="h-4 w-4 shrink-0" />
          <span className="truncate">Mi Garaje y Mejoras</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('duel')}
          className={`flex min-h-[44px] min-w-0 items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-xs font-extrabold transition sm:px-3 ${
            subTab === 'duel'
              ? 'bg-[#1FA8FF] text-[#080C14]'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          <Swords className="h-4 w-4 shrink-0" />
          <span className="truncate">Comparador 1v1</span>
        </button>
      </div>

      {subTab === 'garage' ? (
        <div className="space-y-4">
          {/* Synced Account Summary Banner */}
          {account && (
            <div className="rounded-2xl border border-[#F5B800]/45 bg-gradient-to-br from-[#131C30] to-[#0F1624] p-3.5 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="truncate text-sm font-extrabold text-white">
                      {account.name}
                    </span>
                    <span className="rounded-md bg-[#162033] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#FFD43B]">
                      {account.tag}
                    </span>
                  </div>
                  <p className="mt-0.5 break-words text-[11px] text-slate-400">
                    {account.clubName ? `Club: ${account.clubName} · ` : ''}
                    {account.brawlersUnlocked} brawlers desbloqueados · Récord{' '}
                    {account.highestTrophies.toLocaleString('es-ES')} 🏆
                  </p>
                </div>

                <div className="shrink-0 rounded-xl border border-[#F5B800]/40 bg-[#F5B800]/15 px-2.5 py-1.5 text-right">
                  <div className="flex items-center justify-end gap-1 text-sm font-extrabold text-[#FFD43B]">
                    <Trophy className="h-3.5 w-3.5 shrink-0" />
                    <span>{account.trophies.toLocaleString('es-ES')}</span>
                  </div>
                  <p className="text-[9px] font-bold uppercase tracking-wider text-slate-300">
                    Trofeos
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 sm:flex-nowrap">
                <button
                  type="button"
                  disabled={tagLoading}
                  onClick={() => void handleSyncByTag(account.tag)}
                  className="flex flex-1 min-w-0 min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-[#1FA8FF]/40 bg-[#1FA8FF]/15 px-3 py-1.5 text-xs font-extrabold text-[#38BDF8] active:scale-95 disabled:opacity-60"
                >
                  {tagLoading ? (
                    <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" />
                  ) : (
                    <RefreshCw className="h-3.5 w-3.5 shrink-0" />
                  )}
                  <span className="truncate">Sincronizar cuenta ({account.tag})</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClearAccount();
                    showToast('Cuenta desvinculada (tus marcas locales se conservan)');
                  }}
                  className="shrink-0 min-h-[38px] rounded-xl border border-[#1F2D45] bg-[#162033] px-3 py-1.5 text-xs font-bold text-slate-300 hover:text-white active:scale-95"
                >
                  Desvincular
                </button>
              </div>
            </div>
          )}

          {/* Stats */}
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-2xl border border-[#F5B800]/35 bg-[#0F1624] p-3 text-center">
              <p className="font-display text-2xl font-extrabold text-[#FFD43B]">
                {stats.maxedCount}
              </p>
              <p className="text-[11px] font-bold text-slate-400">Nivel 11</p>
            </div>
            <div className="rounded-2xl border border-amber-500/30 bg-[#0F1624] p-3 text-center">
              <p className="font-display text-2xl font-extrabold text-amber-300">
                {stats.hcCount}
              </p>
              <p className="text-[11px] font-bold text-slate-400">Hipercargas</p>
            </div>
            <div className="rounded-2xl border border-[#1FA8FF]/30 bg-[#0F1624] p-3 text-center">
              <p className="font-display text-2xl font-extrabold text-[#38BDF8]">
                {stats.buffiesCount}
              </p>
              <p className="text-[11px] font-bold text-slate-400">Con Buffies</p>
            </div>
          </div>

          {/* 1-Tap Quick Sync + #TAG Import + Manual JSON Export/Import */}
          <div className="space-y-2">
            {savedTag && !account && (
              <button
                type="button"
                disabled={tagLoading}
                onClick={() => void handleSyncByTag(savedTag)}
                className="flex w-full min-h-[46px] items-center justify-center gap-2 rounded-2xl border border-[#1FA8FF]/55 bg-[#1FA8FF]/15 px-4 py-2.5 text-xs font-extrabold text-[#38BDF8] transition hover:bg-[#1FA8FF]/25 active:scale-[0.99] disabled:opacity-60"
              >
                {tagLoading ? (
                  <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                ) : (
                  <RefreshCw className="h-4 w-4 shrink-0" />
                )}
                <span className="truncate">Sincronizar cuenta ({savedTag})</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleOpenTagModal}
              className="flex w-full min-h-[46px] items-center justify-center gap-2 rounded-2xl border border-[#F5B800]/50 bg-gradient-to-r from-[#F5B800]/20 via-[#162033] to-[#1FA8FF]/20 px-4 py-2.5 text-xs font-extrabold text-white transition hover:border-[#F5B800] active:scale-[0.99]"
            >
              <Hash className="h-4 w-4 shrink-0 text-[#FFD43B]" />
              <span className="truncate">
                {savedTag
                  ? `Cambiar o importar otro #TAG (${savedTag})`
                  : 'Importar mi cuenta con #TAG (Opcional)'}
              </span>
            </button>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleExport}
                className="flex flex-1 min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#1F2D45] bg-[#0F1624] px-3 py-2 text-xs font-bold text-slate-200 hover:border-[#F5B800] active:scale-95"
              >
                <Download className="h-4 w-4 shrink-0 text-[#F5B800]" />
                <span>Exportar JSON</span>
              </button>
              <button
                type="button"
                onClick={() => setImportOpen(true)}
                className="flex flex-1 min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#1F2D45] bg-[#0F1624] px-3 py-2 text-xs font-bold text-slate-200 hover:border-[#1FA8FF] active:scale-95"
              >
                <Upload className="h-4 w-4 shrink-0 text-[#1FA8FF]" />
                <span>Importar JSON</span>
              </button>
            </div>
          </div>

          {/* "¿A quién subo al 11?" */}
          <div className="rounded-2xl border border-[#F5B800]/40 bg-[#0F1624] p-3.5 space-y-3">
            <div>
              <h2 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#FFD43B]">
                <ArrowUpCircle className="h-4 w-4 shrink-0" />
                <span className="break-words">¿A quién subo al 11? (Para cubrir tu cuenta)</span>
              </h2>
              <p className="mt-1 break-words text-xs text-slate-300">
                {upgradeReport.missingClasses.length > 0 || upgradeReport.missingModes.length > 0
                  ? `Huecos actuales: ${
                      upgradeReport.missingClasses
                        .slice(0, 3)
                        .map(translateClass)
                        .join(', ') || 'clases cubiertas'
                    }${
                      upgradeReport.missingModes.length > 0
                        ? ` · Modos por reforzar: ${upgradeReport.missingModes
                            .slice(0, 3)
                            .map((m) => translateMode(m))
                            .join(', ')}`
                        : ''
                    }.`
                  : '¡Tienes todas las clases y modos competitivos cubiertos! Prioriza estas elecciones Tier S/A para subir copas más rápido:'}
              </p>
            </div>

            {upgradeReport.recommendations.length === 0 ? (
              <p className="text-xs font-semibold text-emerald-400">
                ¡Ya tienes al Nivel 11 todos los brawlers top analizados!
              </p>
            ) : (
              <div className="space-y-2">
                {upgradeReport.recommendations.map((rec, i) => (
                  <div
                    key={rec.brawler.slug}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#1F2D45] bg-[#162033]/80 p-2.5"
                  >
                    <button
                      type="button"
                      onClick={() => onSelectBrawler(rec.brawler.slug)}
                      className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                    >
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#F5B800]/20 text-xs font-extrabold text-[#FFD43B]">
                        {i + 1}
                      </span>
                      <BrawlerAvatar
                        name={rec.brawler.api.name}
                        imageUrl={rec.brawler.api.imageUrl}
                        imageUrl2={rec.brawler.api.imageUrl2}
                        rarityColor={rec.brawler.api.rarity?.color}
                        className="h-11 w-11"
                        roundedClassName="rounded-xl"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-sm font-extrabold text-white">
                            {rec.brawler.api.name}
                          </span>
                          {rec.brawler.meta && (
                            <span
                              className={`shrink-0 rounded px-1.5 py-0.5 text-[9px] font-extrabold ${TIER_STYLES[rec.brawler.meta.tier3v3].badge}`}
                            >
                              {rec.brawler.meta.tier3v3}
                            </span>
                          )}
                        </div>
                        <p className="truncate text-[11px] text-slate-300">
                          {rec.reasons.join(' · ')}
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => onSetLevel11(rec.brawler.slug, true)}
                      className="shrink-0 whitespace-nowrap rounded-xl bg-[#F5B800] px-2.5 py-2 text-[11px] font-extrabold text-[#080C14] active:scale-95"
                    >
                      + Subir 11
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Searchable Garage Checklist */}
          <div className="space-y-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={garageQuery}
                onChange={(e) => setGarageQuery(e.target.value)}
                placeholder="Buscar para marcar Nivel 11 / Hipercarga / Buffies..."
                className="w-full rounded-2xl border border-[#1F2D45] bg-[#0F1624] py-3 pl-10 pr-4 text-sm text-white placeholder:text-slate-500 focus:border-[#F5B800] focus:outline-none"
              />
            </div>

            <div className="space-y-2">
              {filteredGarageBrawlers.map((b) => (
                <div
                  key={b.slug}
                  className={`flex items-center justify-between gap-2 rounded-2xl border p-2.5 ${
                    b.garage.level11
                      ? 'border-[#F5B800]/60 bg-[#131B2E]'
                      : 'border-[#1F2D45] bg-[#0F1624]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectBrawler(b.slug)}
                    className="flex min-w-0 flex-1 items-center gap-2 text-left sm:gap-2.5"
                  >
                    <BrawlerAvatar
                      name={b.api.name}
                      imageUrl={b.api.imageUrl}
                      imageUrl2={b.api.imageUrl2}
                      rarityColor={b.api.rarity?.color}
                      className="h-10 w-10 sm:h-11 sm:w-11"
                      roundedClassName="rounded-xl"
                    />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1">
                        <p className="truncate text-sm font-extrabold text-white">
                          {b.api.name}
                        </p>
                        {typeof b.garage.power === 'number' && !b.garage.level11 && (
                          <span className="rounded bg-[#162033] px-1.5 py-0.5 text-[10px] font-extrabold text-slate-300">
                            Nv. {b.garage.power}
                          </span>
                        )}
                        {typeof b.garage.trophies === 'number' && (
                          <span className="inline-flex items-center gap-0.5 rounded bg-[#F5B800]/15 px-1.5 py-0.5 text-[10px] font-extrabold text-[#FFD43B]">
                            🏆 {b.garage.trophies}
                          </span>
                        )}
                      </div>
                      <p className="truncate text-[11px] text-slate-400">
                        {translateClass(b.api.class.name)}
                        {b.meta ? ` · Tier ${b.meta.tier3v3}` : ''}
                      </p>
                      {((b.garage.starPowers && b.garage.starPowers.length > 0) ||
                        (b.garage.gadgets && b.garage.gadgets.length > 0) ||
                        (b.garage.gears && b.garage.gears.length > 0)) && (
                        <div className="mt-0.5 space-y-0.5">
                          {((b.garage.starPowers && b.garage.starPowers.length > 0) ||
                            (b.garage.gadgets && b.garage.gadgets.length > 0)) && (
                            <p className="truncate text-[10px] font-semibold text-slate-300">
                              {b.garage.starPowers && b.garage.starPowers.length > 0
                                ? `⭐ ${b.garage.starPowers
                                    .map((sp) => localizeGarageAbility(sp, b.meta, 'sp'))
                                    .join(', ')}`
                                : ''}
                              {b.garage.starPowers?.length && b.garage.gadgets?.length ? ' · ' : ''}
                              {b.garage.gadgets && b.garage.gadgets.length > 0
                                ? `🟢 ${b.garage.gadgets
                                    .map((gd) => localizeGarageAbility(gd, b.meta, 'gd'))
                                    .join(', ')}`
                                : ''}
                            </p>
                          )}
                          {b.garage.gears && b.garage.gears.length > 0 && (
                            <p className="truncate text-[10px] font-semibold text-sky-300">
                              ⚙️ {b.garage.gears.join(', ')}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  </button>

                  <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
                    <button
                      type="button"
                      onClick={() => onToggleGarage(b.slug, 'level11')}
                      aria-label={`${b.api.name} Nivel 11`}
                      className={`flex h-8 w-9 items-center justify-center rounded-xl border text-xs font-extrabold transition active:scale-95 sm:h-9 sm:w-11 ${
                        b.garage.level11
                          ? 'border-[#F5B800] bg-[#F5B800] text-[#080C14]'
                          : 'border-[#1F2D45] bg-[#162033] text-slate-400'
                      }`}
                    >
                      11
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleGarage(b.slug, 'hypercharge')}
                      aria-label={`${b.api.name} Hipercarga`}
                      className={`flex h-8 w-8 items-center justify-center rounded-xl border transition active:scale-95 sm:h-9 sm:w-10 ${
                        b.garage.hypercharge
                          ? 'border-amber-400 bg-amber-400/20 text-amber-300'
                          : 'border-[#1F2D45] bg-[#162033] text-slate-500'
                      }`}
                    >
                      <Zap className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleGarage(b.slug, 'buffies')}
                      aria-label={`${b.api.name} Buffies`}
                      className={`flex h-8 w-8 items-center justify-center rounded-xl border transition active:scale-95 sm:h-9 sm:w-10 ${
                        b.garage.buffies
                          ? 'border-[#1FA8FF] bg-[#1FA8FF]/20 text-[#38BDF8]'
                          : 'border-[#1F2D45] bg-[#162033] text-slate-500'
                      }`}
                    >
                      <Sparkles className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        /* Comparador 1v1 */
        brawlerA &&
        brawlerB &&
        duelResult && (
          <div className="space-y-4">
            {/* Two Brawler Selectors */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-2xl border border-[#F5B800]/40 bg-[#0F1624] p-3">
                <label
                  htmlFor="duel-select-a"
                  className="block text-[10px] font-extrabold uppercase tracking-wider text-[#FFD43B]"
                >
                  Tu Brawler (A)
                </label>
                <select
                  id="duel-select-a"
                  value={brawlerA.slug}
                  onChange={(e) => setSlugA(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#1F2D45] bg-[#162033] px-2.5 py-2 text-xs font-bold text-white"
                >
                  {brawlers.map((b) => (
                    <option key={b.slug} value={b.slug}>
                      {b.api.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => onSelectBrawler(brawlerA.slug)}
                  className="mt-2.5 flex w-full flex-col items-center"
                >
                  <BrawlerAvatar
                    name={brawlerA.api.name}
                    imageUrl={brawlerA.api.imageUrl}
                    imageUrl2={brawlerA.api.imageUrl2}
                    rarityColor={brawlerA.api.rarity?.color}
                    className="h-20 w-20"
                    roundedClassName="rounded-2xl"
                  />
                  <span className="mt-1 text-xs font-bold text-slate-300">
                    {translateClass(brawlerA.api.class.name)}
                  </span>
                </button>
              </div>

              <div className="rounded-2xl border border-[#1FA8FF]/40 bg-[#0F1624] p-3">
                <label
                  htmlFor="duel-select-b"
                  className="block text-[10px] font-extrabold uppercase tracking-wider text-[#38BDF8]"
                >
                  Rival (B)
                </label>
                <select
                  id="duel-select-b"
                  value={brawlerB.slug}
                  onChange={(e) => setSlugB(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#1F2D45] bg-[#162033] px-2.5 py-2 text-xs font-bold text-white"
                >
                  {brawlers.map((b) => (
                    <option key={b.slug} value={b.slug}>
                      {b.api.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => onSelectBrawler(brawlerB.slug)}
                  className="mt-2.5 flex w-full flex-col items-center"
                >
                  <BrawlerAvatar
                    name={brawlerB.api.name}
                    imageUrl={brawlerB.api.imageUrl}
                    imageUrl2={brawlerB.api.imageUrl2}
                    rarityColor={brawlerB.api.rarity?.color}
                    className="h-20 w-20"
                    roundedClassName="rounded-2xl"
                  />
                  <span className="mt-1 text-xs font-bold text-slate-300">
                    {translateClass(brawlerB.api.class.name)}
                  </span>
                </button>
              </div>
            </div>

            {/* Verdict Bar */}
            <div className="rounded-2xl border border-[#1F2D45] bg-[#0F1624] p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="min-w-0 truncate text-xs font-extrabold text-[#FFD43B]">
                  {brawlerA.api.name} {duelResult.scoreA}%
                </span>
                <span className="order-first w-full rounded-lg bg-[#162033] px-2.5 py-1 text-center text-xs font-extrabold text-white break-words sm:order-none sm:w-auto">
                  {duelResult.headline}
                </span>
                <span className="min-w-0 truncate text-xs font-extrabold text-[#38BDF8]">
                  {duelResult.scoreB}% {brawlerB.api.name}
                </span>
              </div>

              <div className="flex h-3 w-full overflow-hidden rounded-full bg-[#162033]">
                <div
                  className="bg-[#F5B800] transition-all duration-300"
                  style={{ width: `${duelResult.scoreA}%` }}
                />
                <div
                  className="bg-[#1FA8FF] transition-all duration-300"
                  style={{ width: `${duelResult.scoreB}%` }}
                />
              </div>

              <p className="break-words text-xs leading-relaxed text-slate-300">
                {duelResult.summary}
              </p>

              <ul className="space-y-1.5 border-t border-[#1F2D45] pt-2.5">
                {duelResult.tips.map((t, idx) => (
                  <li key={idx} className="flex items-start gap-2 text-xs text-slate-200">
                    <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#F5B800]" />
                    <span className="min-w-0 break-words">{t}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Side-by-side comparison table */}
            <div className="overflow-x-auto rounded-2xl border border-[#1F2D45] bg-[#0F1624]">
              <table className="w-full table-fixed text-left text-xs">
                <thead className="border-b border-[#1F2D45] bg-[#162033] text-[10px] font-extrabold uppercase text-slate-300 sm:text-[11px]">
                  <tr>
                    <th className="w-[28%] px-2 py-2 sm:w-[24%] sm:px-3 sm:py-2.5">Métrica</th>
                    <th className="w-[36%] break-words px-2 py-2 text-[#FFD43B] sm:w-[38%] sm:px-3 sm:py-2.5">
                      {brawlerA.api.name}
                    </th>
                    <th className="w-[36%] break-words px-2 py-2 text-[#38BDF8] sm:w-[38%] sm:px-3 sm:py-2.5">
                      {brawlerB.api.name}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1F2D45]">
                  <tr>
                    <td className="break-words px-2 py-2 font-semibold text-slate-400 sm:px-3 sm:py-2.5">
                      Tier 3v3
                    </td>
                    <td className="break-words px-2 py-2 font-extrabold text-white sm:px-3 sm:py-2.5">
                      {brawlerA.meta ? brawlerA.meta.tier3v3 : 'Pendiente'}
                    </td>
                    <td className="break-words px-2 py-2 font-extrabold text-white sm:px-3 sm:py-2.5">
                      {brawlerB.meta ? brawlerB.meta.tier3v3 : 'Pendiente'}
                    </td>
                  </tr>
                  <tr>
                    <td className="break-words px-2 py-2 font-semibold text-slate-400 sm:px-3 sm:py-2.5">
                      Tier Supervivencia
                    </td>
                    <td className="break-words px-2 py-2 font-extrabold text-white sm:px-3 sm:py-2.5">
                      {brawlerA.meta ? brawlerA.meta.tierSolo : 'Pendiente'}
                    </td>
                    <td className="break-words px-2 py-2 font-extrabold text-white sm:px-3 sm:py-2.5">
                      {brawlerB.meta ? brawlerB.meta.tierSolo : 'Pendiente'}
                    </td>
                  </tr>
                  <tr>
                    <td className="break-words px-2 py-2 font-semibold text-slate-400 sm:px-3 sm:py-2.5">
                      Buffies
                    </td>
                    <td className="break-words px-2 py-2 text-slate-200 sm:px-3 sm:py-2.5">
                      {brawlerA.meta ? (brawlerA.meta.hasBuffies ? 'Sí' : 'No aún') : '—'}
                    </td>
                    <td className="break-words px-2 py-2 text-slate-200 sm:px-3 sm:py-2.5">
                      {brawlerB.meta ? (brawlerB.meta.hasBuffies ? 'Sí' : 'No aún') : '—'}
                    </td>
                  </tr>
                  <tr>
                    <td className="break-words px-2 py-2 font-semibold text-slate-400 sm:px-3 sm:py-2.5">
                      Hipercarga
                    </td>
                    {[brawlerA, brawlerB].map((b) => {
                      if (!b.meta) {
                        return (
                          <td key={b.slug} className="px-2 py-2 text-slate-200 sm:px-3 sm:py-2.5">
                            —
                          </td>
                        );
                      }
                      const hcLabel = getLocalizedAbilityLabel(
                        b.meta.hyperchargeName,
                        b.meta.hyperchargeNameEs
                      );
                      return (
                        <td key={b.slug} className="break-words px-2 py-2 sm:px-3 sm:py-2.5">
                          <div className="break-words text-xs font-bold leading-tight text-white">
                            {hcLabel.primary}
                          </div>
                          {hcLabel.englishRef && (
                            <div className="break-words text-[10px] font-medium text-slate-400">
                              ({hcLabel.englishRef})
                            </div>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                  <tr>
                    <td className="break-words px-2 py-2 align-top font-semibold text-slate-400 sm:px-3 sm:py-2.5">
                      Configuración 3v3
                    </td>
                    {[brawlerA, brawlerB].map((b) => {
                      if (!b.meta) {
                        return (
                          <td key={b.slug} className="px-2 py-2 text-[11px] text-slate-400 sm:px-3 sm:py-2.5">
                            Ver ficha
                          </td>
                        );
                      }
                      const spLabel = getLocalizedAbilityLabel(
                        b.meta.build3v3.starPower,
                        b.meta.build3v3.starPowerEs
                      );
                      const gdLabel = getLocalizedAbilityLabel(
                        b.meta.build3v3.gadget,
                        b.meta.build3v3.gadgetEs
                      );
                      return (
                        <td key={b.slug} className="space-y-2 px-2 py-2 align-top sm:px-3 sm:py-2.5">
                          <div className="flex items-start gap-1 sm:gap-1.5">
                            <AbilityIcon
                              kind="starPower"
                              name={b.meta.build3v3.starPower}
                              abilities={b.api.starPowers}
                              fallbackIndex={0}
                              size="xs"
                              className="mt-0.5 shrink-0"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="break-words text-[11px] font-bold leading-tight text-white sm:text-xs">
                                {spLabel.primary}
                              </div>
                              {spLabel.englishRef && (
                                <div className="break-words text-[9px] font-medium leading-tight text-slate-400 sm:text-[10px]">
                                  ({spLabel.englishRef})
                                </div>
                              )}
                            </div>
                          </div>
                          <div className="flex items-start gap-1 sm:gap-1.5">
                            <AbilityIcon
                              kind="gadget"
                              name={b.meta.build3v3.gadget}
                              abilities={b.api.gadgets}
                              fallbackIndex={0}
                              size="xs"
                              className="mt-0.5 shrink-0"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="break-words text-[11px] font-bold leading-tight text-white sm:text-xs">
                                {gdLabel.primary}
                              </div>
                              {gdLabel.englishRef && (
                                <div className="break-words text-[9px] font-medium leading-tight text-slate-400 sm:text-[10px]">
                                  ({gdLabel.englishRef})
                                </div>
                              )}
                            </div>
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                  <tr>
                    <td className="break-words px-2 py-2 align-top font-semibold text-slate-400 sm:px-3 sm:py-2.5">
                      Refuerzos
                    </td>
                    {[brawlerA, brawlerB].map((b) => {
                      if (!b.meta) {
                        return (
                          <td key={b.slug} className="px-2 py-2 text-[11px] text-slate-400 sm:px-3 sm:py-2.5">
                            Ver ficha
                          </td>
                        );
                      }
                      return (
                        <td key={b.slug} className="px-2 py-2 align-top sm:px-3 sm:py-2.5">
                          <div className="flex flex-wrap gap-1 sm:gap-1.5">
                            {b.meta.build3v3.gearsPrimary.slice(0, 2).map((g) => {
                              const gearMeta = getGearMeta(g);
                              return (
                                <span
                                  key={g}
                                  className={`inline-flex max-w-full items-center gap-1 rounded-lg border px-1.5 py-0.5 text-[10px] font-bold sm:px-2 sm:text-[11px] ${gearMeta.color}`}
                                >
                                  <GearIcon name={g} size="xs" />
                                  <span className="break-words">{gearMeta.label}</span>
                                </span>
                              );
                            })}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )
      )}

      {/* Import Account by #TAG Modal */}
      {tagModalOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[60] flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Importar cuenta con #TAG"
            onClick={() => setTagModalOpen(false)}
          >
            <div
              className="flex max-h-[90dvh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl border border-[#1F2D45] bg-[#0F1624] sm:rounded-3xl animate-slide-up"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex shrink-0 items-start justify-between gap-2 border-b border-[#1F2D45]/70 px-4 pt-4 pb-3">
                <div className="flex min-w-0 items-center gap-2">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#F5B800]/15 text-[#FFD43B]">
                    <Hash className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="break-words text-sm font-extrabold text-white">
                      Importar cuenta con #TAG
                    </h3>
                    <p className="break-words text-[11px] text-slate-400">
                      Rellena trofeos, nivel, Gadgets, Estelares y Refuerzos al instante.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setTagModalOpen(false)}
                  aria-label="Cerrar modal"
                  className="shrink-0 rounded-xl bg-[#162033] p-2 text-slate-300 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto px-4 py-3 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:pb-4">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleSyncByTag();
                  }}
                  className="space-y-3"
                >
                  <div>
                    <label
                      htmlFor="player-tag-input"
                      className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-300"
                    >
                      Tu código #TAG de Brawl Stars
                    </label>
                    <input
                      id="player-tag-input"
                      type="text"
                      value={tagInput}
                      onChange={(e) => setTagInput(formatInputTag(e.target.value))}
                      placeholder="#2PP"
                      autoCapitalize="characters"
                      autoCorrect="off"
                      spellCheck={false}
                      className="w-full rounded-2xl border border-[#1F2D45] bg-[#080C14] px-3.5 py-3 font-mono text-sm font-bold uppercase text-white placeholder:text-slate-500 focus:border-[#F5B800] focus:outline-none"
                    />
                    <p className="mt-1 break-words text-[11px] text-slate-400">
                      Lo encuentras en tu perfil dentro del juego, debajo de tu icono.
                    </p>
                  </div>

                  {tagFeedback && (
                    <div
                      className={`rounded-2xl border p-3 text-xs leading-relaxed ${
                        tagFeedback.kind === 'info'
                          ? 'border-amber-500/40 bg-amber-500/10 text-amber-200'
                          : 'border-rose-500/40 bg-rose-500/10 text-rose-200'
                      }`}
                    >
                      <div className="flex items-start gap-2">
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                        <div className="min-w-0 space-y-1 break-words">
                          <p className="font-bold">{tagFeedback.message}</p>
                          {tagFeedback.code === 'MISSING_TOKEN' && (
                            <p className="text-[11px] text-amber-100/80">
                              Configura{' '}
                              <code className="break-all rounded bg-black/30 px-1">
                                BRAWL_STARS_API_TOKEN
                              </code>{' '}
                              (y opcionalmente{' '}
                              <code className="break-all rounded bg-black/30 px-1">
                                BRAWL_STARS_API_URL=https://bsproxy.royaleapi.dev/v1
                              </code>
                              ) en Vercel → Ajustes (Settings) → Variables de entorno.
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setTagModalOpen(false)}
                      className="flex-1 min-h-[44px] rounded-xl border border-[#1F2D45] bg-[#162033] px-3 py-2.5 text-xs font-bold text-slate-200 active:scale-95"
                    >
                      Seguir en manual
                    </button>
                    <button
                      type="submit"
                      disabled={tagLoading}
                      className="flex flex-1 min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#F5B800] px-3 py-2.5 text-xs font-extrabold text-[#080C14] active:scale-95 disabled:opacity-60"
                    >
                      {tagLoading ? (
                        <>
                          <Loader2 className="h-4 w-4 shrink-0 animate-spin" />
                          <span>Buscando...</span>
                        </>
                      ) : (
                        <>
                          <Trophy className="h-4 w-4 shrink-0" />
                          <span>Importar cuenta</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* Import JSON Modal */}
      {importOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[60] flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
            role="dialog"
            aria-modal="true"
            onClick={() => setImportOpen(false)}
          >
            <div
              className="flex max-h-[90dvh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl border border-[#1F2D45] bg-[#0F1624] sm:rounded-3xl animate-slide-up"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex shrink-0 items-center justify-between gap-2 border-b border-[#1F2D45]/70 px-4 pt-4 pb-3">
                <h3 className="min-w-0 break-words text-sm font-extrabold text-white">
                  Importar respaldo de Mi Garaje
                </h3>
                <button
                  type="button"
                  onClick={() => setImportOpen(false)}
                  aria-label="Cerrar modal"
                  className="shrink-0 rounded-xl bg-[#162033] p-2 text-slate-300 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto px-4 pt-3 pb-[calc(1.25rem+env(safe-area-inset-bottom))] sm:pb-4">
                <textarea
                  rows={6}
                  value={importText}
                  onChange={(e) => setImportText(e.target.value)}
                  placeholder='Pega aquí el contenido de brawlmeta-garaje.json...'
                  className="w-full rounded-2xl border border-[#1F2D45] bg-[#080C14] p-3 font-mono text-xs text-slate-200 focus:border-[#1FA8FF] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleImportSubmit}
                  className="mt-3 min-h-[44px] w-full rounded-xl bg-[#1FA8FF] py-3 text-xs font-extrabold text-[#080C14] active:scale-95"
                >
                  Guardar en Mi Garaje
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </section>
  );
}
