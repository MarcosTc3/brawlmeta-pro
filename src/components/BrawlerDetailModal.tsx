import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Crown,
  MapPin,
  Shield,
  Sparkles,
  Swords,
  X,
  Zap,
} from 'lucide-react';
import type { EnrichedBrawler, GarageToggleField } from '../types/brawl';
import {
  TIER_STYLES,
  findAbilityInApi,
  formatAbilityForCopy,
  gearMatchesOwned,
  getGearMeta,
  getLocalizedAbilityLabel,
  normalizeKey,
  slugifyBrawler,
  translateClass,
  translateMapName,
  translateMode,
  translateRarity,
} from '../utils/brawlerMatch';
import { AbilityIcon } from './AbilityIcon';
import { BrawlerAvatar } from './BrawlerAvatar';
import { GearIcon } from './GearIcon';

interface BrawlerDetailModalProps {
  brawler: EnrichedBrawler | null;
  allBrawlers: EnrichedBrawler[];
  hasImportedAccount?: boolean;
  onClose: () => void;
  onSelectBrawler: (slug: string) => void;
  onToggleGarage: (slug: string, field: GarageToggleField) => void;
}

export function BrawlerDetailModal({
  brawler,
  allBrawlers,
  hasImportedAccount = false,
  onClose,
  onSelectBrawler,
  onToggleGarage,
}: BrawlerDetailModalProps) {
  const [buildMode, setBuildMode] = useState<'3v3' | 'alt'>('3v3');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setBuildMode('3v3');
    setCopied(false);
  }, [brawler?.slug]);

  useEffect(() => {
    if (!brawler) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [brawler, onClose]);

  if (!brawler) return null;

  const { api, meta, garage, slug } = brawler;
  const rarityColor = api.rarity?.color || '#64748b';

  const findByName = (name: string) => {
    const s = slugifyBrawler(name);
    return allBrawlers.find((b) => b.slug === s);
  };

  const activeStarPowerName =
    meta && (buildMode === '3v3' ? meta.build3v3.starPower : meta.buildAlt.starPower);
  const activeStarPowerEs =
    meta && (buildMode === '3v3' ? meta.build3v3.starPowerEs : meta.buildAlt.starPowerEs);
  const activeGadgetName =
    meta && (buildMode === '3v3' ? meta.build3v3.gadget : meta.buildAlt.gadget);
  const activeGadgetEs =
    meta && (buildMode === '3v3' ? meta.build3v3.gadgetEs : meta.buildAlt.gadgetEs);

  const activeGearsPrimary = meta
    ? buildMode === '3v3'
      ? meta.build3v3.gearsPrimary
      : meta.buildAlt.gearsPrimary ?? meta.build3v3.gearsPrimary
    : [];
  const activeGearsPrimaryReason = meta
    ? buildMode === '3v3'
      ? meta.build3v3.gearsPrimaryReason
      : meta.buildAlt.gearsPrimaryReason ?? meta.build3v3.gearsPrimaryReason
    : undefined;
  const activeGearsSituational = meta
    ? buildMode === '3v3'
      ? meta.build3v3.gearsSituational
      : meta.buildAlt.gearsSituational ?? meta.build3v3.gearsSituational
    : [];
  const activeGearsSituationalReason = meta
    ? buildMode === '3v3'
      ? meta.build3v3.gearsSituationalReason
      : meta.buildAlt.gearsSituationalReason ?? meta.build3v3.gearsSituationalReason
    : undefined;
  const showGearOwnership = Boolean(hasImportedAccount || garage.gears !== undefined);

  const spApi = activeStarPowerName
    ? findAbilityInApi(api.starPowers, activeStarPowerName)
    : undefined;
  const gdApi = activeGadgetName
    ? findAbilityInApi(api.gadgets, activeGadgetName)
    : undefined;

  const starPowerLabel = activeStarPowerName
    ? getLocalizedAbilityLabel(activeStarPowerName, activeStarPowerEs)
    : null;
  const gadgetLabel = activeGadgetName
    ? getLocalizedAbilityLabel(activeGadgetName, activeGadgetEs)
    : null;
  const hyperchargeLabel = meta
    ? getLocalizedAbilityLabel(meta.hyperchargeName, meta.hyperchargeNameEs)
    : null;

  const handleCopyBuild = async () => {
    if (!meta) return;
    const sp = buildMode === '3v3' ? meta.build3v3.starPower : meta.buildAlt.starPower;
    const spEs = buildMode === '3v3' ? meta.build3v3.starPowerEs : meta.buildAlt.starPowerEs;
    const gd = buildMode === '3v3' ? meta.build3v3.gadget : meta.buildAlt.gadget;
    const gdEs = buildMode === '3v3' ? meta.build3v3.gadgetEs : meta.buildAlt.gadgetEs;
    const modeLabel = buildMode === '3v3' ? '3v3 Competitivo' : meta.buildAlt.modeLabel;
    const gears = activeGearsPrimary.slice(0, 2).join(' + ');
    const text = [
      `🏆 ${api.name} — Configuración ${modeLabel} (BrawlMeta Pro)`,
      `⭐ Estelar: ${formatAbilityForCopy(sp, spEs)}`,
      `🟢 Gadget: ${formatAbilityForCopy(gd, gdEs)}`,
      `⚙️ Refuerzos: ${gears}`,
      `⚡ Hipercarga: ${formatAbilityForCopy(meta.hyperchargeName, meta.hyperchargeNameEs)}`,
      `📊 Tier 3v3: ${meta.tier3v3} | Supervivencia: ${meta.tierSolo}`,
    ].join('\n');

    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Alternativa si el navegador bloquea el portapapeles
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm sm:items-center sm:p-4 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label={`Ficha de ${api.name}`}
      onClick={onClose}
    >
      <div
        className="flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-[#1F2D45] bg-[#0B111D] shadow-2xl sm:rounded-3xl animate-slide-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Sticky Modal Header */}
        <div
          className="relative flex shrink-0 items-center justify-between gap-3 border-b border-[#1F2D45] px-4 py-3.5"
          style={{
            background: `linear-gradient(135deg, ${rarityColor}24 0%, #0F1624 65%)`,
          }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <BrawlerAvatar
              name={api.name}
              imageUrl={api.imageUrl}
              imageUrl2={api.imageUrl2}
              rarityColor={rarityColor}
              className="h-14 w-14 border border-white/10 bg-[#080C14]/70 p-1"
              roundedClassName="rounded-2xl"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <h2 className="font-display text-2xl font-extrabold leading-none text-white">
                  {api.name}
                </h2>
                {meta ? (
                  <span
                    className={`rounded-md border px-2 py-0.5 font-display text-xs font-extrabold ${TIER_STYLES[meta.tier3v3].badge}`}
                  >
                    3v3: {meta.tier3v3}
                  </span>
                ) : (
                  <span className="rounded-md border border-slate-600 bg-[#080C14]/80 px-2 py-0.5 text-[10px] font-bold text-slate-300">
                    Análisis meta pendiente
                  </span>
                )}
                {meta && (
                  <span className="rounded-md border border-[#1F2D45] bg-[#162033] px-2 py-0.5 font-display text-xs font-bold text-slate-200">
                    Supervivencia: {meta.tierSolo}
                  </span>
                )}
              </div>
              <p className="mt-1 break-words text-xs font-semibold text-slate-300">
                {translateClass(api.class.name)} ·{' '}
                <span style={{ color: rarityColor }}>
                  {translateRarity(api.rarity.name)}
                </span>
                {typeof garage.power === 'number' && ` · Nv. ${garage.power}`}
                {typeof garage.trophies === 'number' && ` · 🏆 ${garage.trophies}`}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ficha"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#1F2D45] bg-[#162033] text-slate-200 hover:bg-[#1F2D45] hover:text-white active:scale-95"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4 pb-[calc(2rem+env(safe-area-inset-bottom))]">
          {/* Account Ownership Toggles */}
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => onToggleGarage(slug, 'level11')}
              className={`flex min-h-[44px] min-w-0 items-center justify-center gap-1 rounded-xl border px-1.5 py-2 text-[11px] font-bold transition active:scale-95 sm:gap-1.5 sm:px-2 sm:text-xs ${
                garage.level11
                  ? 'border-[#F5B800] bg-[#F5B800] text-[#080C14]'
                  : 'border-[#1F2D45] bg-[#0F1624] text-slate-300'
              }`}
            >
              <Crown className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
              <span className="truncate">Nivel 11</span>
            </button>

            <button
              type="button"
              onClick={() => onToggleGarage(slug, 'hypercharge')}
              className={`flex min-h-[44px] min-w-0 items-center justify-center gap-1 rounded-xl border px-1.5 py-2 text-[11px] font-bold transition active:scale-95 sm:gap-1.5 sm:px-2 sm:text-xs ${
                garage.hypercharge
                  ? 'border-amber-400 bg-amber-400/20 text-amber-300'
                  : 'border-[#1F2D45] bg-[#0F1624] text-slate-300'
              }`}
            >
              <Zap className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
              <span className="truncate">Hipercarga</span>
            </button>

            <button
              type="button"
              onClick={() => onToggleGarage(slug, 'buffies')}
              className={`flex min-h-[44px] min-w-0 items-center justify-center gap-1 rounded-xl border px-1.5 py-2 text-[11px] font-bold transition active:scale-95 sm:gap-1.5 sm:px-2 sm:text-xs ${
                garage.buffies
                  ? 'border-[#1FA8FF] bg-[#1FA8FF]/20 text-[#38BDF8]'
                  : 'border-[#1F2D45] bg-[#0F1624] text-slate-300'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
              <span className="truncate">Buffies</span>
            </button>
          </div>

          {meta ? (
            <>
              {/* Meta Verdict + Difficulty */}
              <div className="rounded-2xl border border-[#1F2D45] bg-[#0F1624] p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#F5B800]">
                    Veredicto del Meta
                  </span>
                  <div className="flex items-center gap-1 text-[11px] font-semibold text-slate-400">
                    <span>Dificultad:</span>
                    <span className="flex gap-0.5">
                      {[1, 2, 3, 4, 5].map((lvl) => (
                        <span
                          key={lvl}
                          className={`h-2 w-3 rounded-sm ${
                            lvl <= meta.difficulty ? 'bg-[#1FA8FF]' : 'bg-[#1F2D45]'
                          }`}
                        />
                      ))}
                    </span>
                  </div>
                </div>
                <p className="mt-1.5 break-words text-sm leading-relaxed text-slate-200">
                  {meta.metaVerdict}
                </p>
              </div>

              {/* Build Mode Switch + Copy Build */}
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-1 min-w-0 rounded-xl border border-[#1F2D45] bg-[#0F1624] p-1">
                  <button
                    type="button"
                    onClick={() => setBuildMode('3v3')}
                    className={`min-w-0 flex-1 rounded-lg px-2.5 py-2 text-xs font-bold transition ${
                      buildMode === '3v3'
                        ? 'bg-[#F5B800] text-[#080C14]'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    Configuración 3v3
                  </button>
                  <button
                    type="button"
                    onClick={() => setBuildMode('alt')}
                    className={`min-w-0 flex-1 rounded-lg px-2.5 py-2 text-xs font-bold transition ${
                      buildMode === 'alt'
                        ? 'bg-[#1FA8FF] text-[#080C14]'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {meta.buildAlt.modeLabel}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleCopyBuild}
                  className="flex min-h-[42px] w-full shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#1F2D45] bg-[#162033] px-3 py-2 text-xs font-bold text-white transition hover:border-[#F5B800] active:scale-95 sm:w-auto"
                >
                  {copied ? (
                    <>
                      <Check className="h-4 w-4 text-emerald-400" />
                      <span className="text-emerald-400">Copiado</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-4 w-4 text-[#F5B800]" />
                      <span>Copiar configuración</span>
                    </>
                  )}
                </button>
              </div>

              {/* Star Power & Gadget Cards with Official Brawlify Icons */}
              <div className="grid gap-3 sm:grid-cols-2">
                {/* Star Power */}
                <div className="rounded-2xl border border-[#F5B800]/35 bg-[#0F1624] p-3.5">
                  <div className="flex items-start gap-3">
                    <AbilityIcon
                      kind="starPower"
                      name={activeStarPowerName ?? ''}
                      ability={spApi}
                      abilities={api.starPowers}
                      fallbackIndex={buildMode === '3v3' ? 0 : 1}
                      size="lg"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#F5B800]">
                          Habilidad Estelar
                        </span>
                        {garage.starPowers?.some(
                          (owned) =>
                            normalizeKey(owned) === normalizeKey(activeStarPowerName ?? '') ||
                            (spApi && normalizeKey(owned) === normalizeKey(spApi.name))
                        ) && (
                          <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-extrabold text-emerald-300">
                            En tu cuenta
                          </span>
                        )}
                      </div>
                      {starPowerLabel && (
                        <div className="mt-0.5">
                          <h3 className="break-words text-base font-extrabold leading-tight text-white">
                            {starPowerLabel.primary}
                          </h3>
                          {starPowerLabel.englishRef && (
                            <p className="break-words text-[11px] font-medium text-slate-400">
                              ({starPowerLabel.englishRef})
                            </p>
                          )}
                        </div>
                      )}
                      {spApi &&
                        normalizeKey(spApi.name) !== normalizeKey(activeStarPowerName ?? '') && (
                          <p className="mt-0.5 break-words text-[10px] text-slate-400">
                            Referencia oficial: {spApi.name}
                          </p>
                        )}
                    </div>
                  </div>
                  <p className="mt-2.5 break-words text-xs leading-relaxed text-slate-300">
                    {buildMode === '3v3'
                      ? meta.build3v3.starPowerReason
                      : meta.buildAlt.reason}
                  </p>
                </div>

                {/* Gadget */}
                <div className="rounded-2xl border border-emerald-500/35 bg-[#0F1624] p-3.5">
                  <div className="flex items-start gap-3">
                    <AbilityIcon
                      kind="gadget"
                      name={activeGadgetName ?? ''}
                      ability={gdApi}
                      abilities={api.gadgets}
                      fallbackIndex={buildMode === '3v3' ? 0 : 1}
                      size="lg"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-400">
                          Gadget Recomendado
                        </span>
                        {garage.gadgets?.some(
                          (owned) =>
                            normalizeKey(owned) === normalizeKey(activeGadgetName ?? '') ||
                            (gdApi && normalizeKey(owned) === normalizeKey(gdApi.name))
                        ) && (
                          <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-extrabold text-emerald-300">
                            En tu cuenta
                          </span>
                        )}
                      </div>
                      {gadgetLabel && (
                        <div className="mt-0.5">
                          <h3 className="break-words text-base font-extrabold leading-tight text-white">
                            {gadgetLabel.primary}
                          </h3>
                          {gadgetLabel.englishRef && (
                            <p className="break-words text-[11px] font-medium text-slate-400">
                              ({gadgetLabel.englishRef})
                            </p>
                          )}
                        </div>
                      )}
                      {gdApi &&
                        normalizeKey(gdApi.name) !== normalizeKey(activeGadgetName ?? '') && (
                          <p className="mt-0.5 break-words text-[10px] text-slate-400">
                            Referencia oficial: {gdApi.name}
                          </p>
                        )}
                    </div>
                  </div>
                  <p className="mt-2.5 break-words text-xs leading-relaxed text-slate-300">
                    {buildMode === '3v3'
                      ? meta.build3v3.gadgetReason
                      : `Combinación clave para ${meta.buildAlt.modeLabel}.`}
                  </p>
                </div>
              </div>

              {/* Gears Section (Redesigned Pro + Dynamic 3v3/Alt + #TAG ownership) */}
              <div className="rounded-2xl border border-[#1F2D45] bg-[#0F1624] p-3.5 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-200">
                      Refuerzos Recomendados
                    </h3>
                    <span
                      className={`rounded-md border px-2 py-0.5 text-[10px] font-extrabold ${
                        buildMode === '3v3'
                          ? 'border-[#F5B800]/40 bg-[#F5B800]/15 text-[#FFD43B]'
                          : 'border-[#1FA8FF]/40 bg-[#1FA8FF]/15 text-[#38BDF8]'
                      }`}
                    >
                      {buildMode === '3v3' ? '3v3 Competitivo' : meta.buildAlt.modeLabel}
                    </span>
                  </div>
                  {meta.hasBuffies && (
                    <span className="rounded-md border border-[#1FA8FF]/30 bg-[#162033] px-2 py-0.5 text-[10px] font-bold text-[#38BDF8]">
                      Solo superespeciales (Buffies)
                    </span>
                  )}
                </div>

                {/* Primary 2 Gears Cards */}
                <div className="space-y-2">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                    Pareja Principal
                  </p>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {activeGearsPrimary.slice(0, 2).map((g) => {
                      const gearMeta = getGearMeta(g);
                      const owned = showGearOwnership && gearMatchesOwned(g, garage.gears);

                      return (
                        <div
                          key={g}
                          className={`rounded-2xl border p-3 transition ${gearMeta.cardClass}`}
                        >
                          <div className="flex items-start gap-2.5">
                            <GearIcon name={g} size="md" className="mt-0.5" />
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center justify-between gap-1">
                                <span
                                  className={`rounded-md border px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider ${gearMeta.badgeClass}`}
                                >
                                  {gearMeta.rarityLabel}
                                </span>
                                {showGearOwnership &&
                                  (owned ? (
                                    <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-extrabold text-emerald-300 border border-emerald-500/35">
                                      ✓ En tu cuenta
                                    </span>
                                  ) : (
                                    <span className="rounded bg-[#162033] px-1.5 py-0.5 text-[9px] font-bold text-slate-400 border border-[#1F2D45]">
                                      Falta comprar
                                    </span>
                                  ))}
                              </div>
                              <h4 className="mt-1 break-words text-sm font-extrabold leading-tight text-white">
                                {gearMeta.label}
                              </h4>
                              <p className="mt-0.5 break-words text-[11px] font-medium text-slate-400">
                                {gearMeta.shortEffect}
                              </p>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {activeGearsPrimaryReason && (
                    <div className="rounded-xl border border-[#1F2D45] bg-[#131C2E]/85 px-3 py-2.5">
                      <p className="break-words text-xs leading-relaxed text-slate-200">
                        <span className="font-extrabold text-[#FFD43B]">Por qué esta pareja: </span>
                        {activeGearsPrimaryReason}
                      </p>
                    </div>
                  )}
                </div>

                {/* Situational Gears */}
                {activeGearsSituational.length > 0 && (
                  <div className="border-t border-[#1F2D45] pt-3 space-y-2">
                    <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                      Alternativos / Situacionales
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {activeGearsSituational.map((g) => {
                        const gearMeta = getGearMeta(g);
                        const owned = showGearOwnership && gearMatchesOwned(g, garage.gears);

                        return (
                          <div
                            key={g}
                            className={`flex max-w-full items-center gap-2 rounded-xl border px-2.5 py-1.5 ${gearMeta.cardClass}`}
                          >
                            <GearIcon name={g} size="sm" />
                            <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                              <span className="break-words text-xs font-extrabold text-white">
                                {gearMeta.label}
                              </span>
                              <span
                                className={`rounded px-1.5 py-0.5 text-[9px] font-extrabold uppercase ${gearMeta.badgeClass}`}
                              >
                                {gearMeta.rarityLabel}
                              </span>
                              {showGearOwnership &&
                                (owned ? (
                                  <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-extrabold text-emerald-300 border border-emerald-500/35">
                                    ✓ En tu cuenta
                                  </span>
                                ) : (
                                  <span className="rounded bg-[#162033] px-1.5 py-0.5 text-[9px] font-bold text-slate-400 border border-[#1F2D45]">
                                    Falta comprar
                                  </span>
                                ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {activeGearsSituationalReason && (
                      <div className="rounded-xl border border-[#1F2D45] bg-[#0B111D]/80 px-3 py-2">
                        <p className="break-words text-xs leading-relaxed text-slate-300">
                          <span className="font-extrabold text-[#38BDF8]">Cuándo cambiar: </span>
                          {activeGearsSituationalReason}
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Hypercharge & Buffies */}
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl border border-amber-500/30 bg-[#0F1624] p-3.5">
                  <div className="flex items-center gap-2 text-amber-300">
                    <Zap className="h-4 w-4 shrink-0" />
                    <span className="text-[10px] font-extrabold uppercase tracking-wider">
                      Hipercarga
                    </span>
                  </div>
                  {hyperchargeLabel && (
                    <div className="mt-1">
                      <p className="break-words text-base font-extrabold leading-tight text-white">
                        {hyperchargeLabel.primary}
                      </p>
                      {hyperchargeLabel.englishRef && (
                        <p className="break-words text-[11px] font-medium text-slate-400">
                          ({hyperchargeLabel.englishRef})
                        </p>
                      )}
                    </div>
                  )}
                  <p className="mt-2 break-words text-xs leading-relaxed text-slate-300">
                    {meta.hyperchargeTip}
                  </p>
                </div>

                <div
                  className={`rounded-2xl border p-3.5 ${
                    meta.hasBuffies
                      ? 'border-[#1FA8FF]/35 bg-[#0F1624]'
                      : 'border-[#1F2D45] bg-[#0F1624]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#38BDF8]">
                      <Sparkles className="h-4 w-4 shrink-0" />
                      Buffies
                    </span>
                    <span
                      className={`rounded-md px-2 py-0.5 text-[10px] font-extrabold ${
                        meta.hasBuffies
                          ? 'bg-[#1FA8FF]/20 text-[#38BDF8]'
                          : 'bg-[#162033] text-slate-400'
                      }`}
                    >
                      {meta.hasBuffies ? 'Disponibles' : 'Sin Buffies aún'}
                    </span>
                  </div>
                  <p className="mt-2 break-words text-xs leading-relaxed text-slate-300">
                    {meta.buffiesSummary}
                  </p>
                </div>
              </div>

              {/* How to play */}
              <div className="rounded-2xl border border-[#1F2D45] bg-[#0F1624] p-3.5">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-white">
                  Consejos Clave: Cómo Jugarlo
                </h3>
                <ol className="mt-2.5 space-y-2">
                  {meta.howToPlay.map((tip, i) => (
                    <li key={i} className="flex gap-2.5 text-xs leading-relaxed text-slate-300">
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#F5B800]/15 text-[11px] font-extrabold text-[#FFD43B]">
                        {i + 1}
                      </span>
                      <span className="min-w-0 break-words">{tip}</span>
                    </li>
                  ))}
                </ol>
              </div>

              {/* Best Modes & Maps */}
              <div className="rounded-2xl border border-[#1F2D45] bg-[#0F1624] p-3.5 space-y-3">
                <div>
                  <h3 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-emerald-400">
                    <MapPin className="h-3.5 w-3.5" />
                    Mejores Modos y Mapas
                  </h3>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {meta.bestModes.map((m) => (
                      <span
                        key={m}
                        className="rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1 text-xs font-bold text-emerald-300"
                      >
                        {translateMode(m)}
                      </span>
                    ))}
                    {meta.bestMaps.map((m) => {
                      const esName = translateMapName(m);
                      return (
                        <span
                          key={m}
                          title={esName !== m ? m : undefined}
                          className="rounded-lg border border-[#1F2D45] bg-[#162033] px-2.5 py-1 text-xs font-semibold text-slate-200"
                        >
                          {esName}
                        </span>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <h3 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-rose-400">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Mapas a Evitar
                  </h3>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {meta.avoidMaps.map((m) => {
                      const esName = translateMapName(m);
                      return (
                        <span
                          key={m}
                          title={esName !== m ? m : undefined}
                          className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-xs font-semibold text-rose-300"
                        >
                          {esName}
                        </span>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Clickable Matchups */}
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-2xl border border-emerald-500/25 bg-[#0F1624] p-3.5">
                  <h3 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-emerald-400">
                    <Swords className="h-3.5 w-3.5" />
                    Fuerte contra (Víctimas)
                  </h3>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {meta.strongAgainst.map((name) => {
                      const target = findByName(name);
                      return (
                        <button
                          key={name}
                          type="button"
                          onClick={() => target && onSelectBrawler(target.slug)}
                          disabled={!target}
                          className="flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-[#162033] px-2.5 py-1.5 text-xs font-bold text-slate-100 transition hover:border-emerald-400 active:scale-95 disabled:opacity-60"
                        >
                          {target && (
                            <BrawlerAvatar
                              name={name}
                              imageUrl={target.api.imageUrl}
                              imageUrl2={target.api.imageUrl2}
                              rarityColor={target.api.rarity?.color}
                              className="h-5 w-5"
                              roundedClassName="rounded"
                            />
                          )}
                          <span>{name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="rounded-2xl border border-rose-500/25 bg-[#0F1624] p-3.5">
                  <h3 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-rose-400">
                    <Shield className="h-3.5 w-3.5" />
                    Débil contra (Rivales difíciles)
                  </h3>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {meta.weakAgainst.map((name) => {
                      const target = findByName(name);
                      return (
                        <button
                          key={name}
                          type="button"
                          onClick={() => target && onSelectBrawler(target.slug)}
                          disabled={!target}
                          className="flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-[#162033] px-2.5 py-1.5 text-xs font-bold text-slate-100 transition hover:border-rose-400 active:scale-95 disabled:opacity-60"
                        >
                          {target && (
                            <BrawlerAvatar
                              name={name}
                              imageUrl={target.api.imageUrl}
                              imageUrl2={target.api.imageUrl2}
                              rarityColor={target.api.rarity?.color}
                              className="h-5 w-5"
                              roundedClassName="rounded"
                            />
                          )}
                          <span>{name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </>
          ) : (
            /* Fallback view for remaining API brawlers pending full meta write-up */
            <div className="space-y-4">
              <div className="rounded-2xl border border-[#1FA8FF]/30 bg-[#0F1624] p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-md bg-[#1FA8FF]/15 px-2.5 py-1 text-xs font-extrabold text-[#38BDF8]">
                    Análisis meta pendiente
                  </span>
                  <span className="text-[11px] font-semibold text-slate-400">
                    Datos oficiales en vivo
                  </span>
                </div>
                <p className="mt-2.5 break-words text-xs leading-relaxed text-slate-300">
                  {api.description}
                </p>
              </div>

              <div className="space-y-2.5">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-[#F5B800]">
                  Habilidades Estelares Oficiales
                </h3>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {api.starPowers.map((sp) => (
                    <div
                      key={sp.id}
                      className="flex min-w-0 items-start gap-3 rounded-2xl border border-[#1F2D45] bg-[#0F1624] p-3"
                    >
                      <AbilityIcon
                        kind="starPower"
                        name={sp.name}
                        ability={sp}
                        abilities={api.starPowers}
                        size="md"
                      />
                      <div className="min-w-0 flex-1">
                        <h4 className="break-words text-sm font-bold text-white">{sp.name}</h4>
                        <p className="mt-1 break-words text-xs text-slate-400">{sp.description}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-2.5">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-emerald-400">
                  Gadgets Oficiales
                </h3>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  {api.gadgets.map((gd) => (
                    <div
                      key={gd.id}
                      className="flex min-w-0 items-start gap-3 rounded-2xl border border-[#1F2D45] bg-[#0F1624] p-3"
                    >
                      <AbilityIcon
                        kind="gadget"
                        name={gd.name}
                        ability={gd}
                        abilities={api.gadgets}
                        size="md"
                      />
                      <div className="min-w-0 flex-1">
                        <h4 className="break-words text-sm font-bold text-white">{gd.name}</h4>
                        <p className="mt-1 break-words text-xs text-slate-400">{gd.description}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              {showGearOwnership && garage.gears && garage.gears.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-sky-400">
                    Refuerzos en tu cuenta
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {garage.gears.map((g) => {
                      const gearMeta = getGearMeta(g);
                      return (
                        <div
                          key={g}
                          className={`flex items-center gap-2 rounded-xl border px-2.5 py-1.5 ${gearMeta.cardClass}`}
                        >
                          <GearIcon name={g} size="sm" />
                          <span className="text-xs font-extrabold text-white">
                            {gearMeta.label}
                          </span>
                          <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[9px] font-extrabold text-emerald-300 border border-emerald-500/35">
                            ✓ En tu cuenta
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
