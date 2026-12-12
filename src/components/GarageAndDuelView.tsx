import { useMemo, useState } from 'react';
import {
  ArrowUpCircle,
  Check,
  Crown,
  Download,
  Search,
  Sparkles,
  Swords,
  Upload,
  X,
  Zap,
} from 'lucide-react';
import type { EnrichedBrawler, GarageEntry, GarageState } from '../types/brawl';
import {
  MODE_ES,
  TIER_STYLES,
  translateClass,
} from '../utils/brawlerMatch';
import { compare1v1, computeUpgradePriorities } from '../utils/recommendations';

interface GarageAndDuelViewProps {
  brawlers: EnrichedBrawler[];
  garage: GarageState;
  stats: { maxedCount: number; hcCount: number; buffiesCount: number };
  onToggleGarage: (slug: string, field: keyof GarageEntry) => void;
  onSetLevel11: (slug: string, value: boolean) => void;
  onExportJson: () => string;
  onImportJson: (raw: string) => { ok: boolean; count: number; error?: string };
  onSelectBrawler: (slug: string) => void;
}

export function GarageAndDuelView({
  brawlers,
  garage,
  stats,
  onToggleGarage,
  onSetLevel11,
  onExportJson,
  onImportJson,
  onSelectBrawler,
}: GarageAndDuelViewProps) {
  const [subTab, setSubTab] = useState<'garage' | 'duel'>('garage');
  const [garageQuery, setGarageQuery] = useState('');
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState('');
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
    setTimeout(() => setFeedback(null), 2600);
  };

  const handleExport = async () => {
    const json = onExportJson();
    try {
      await navigator.clipboard.writeText(json);
    } catch {
      // ignore clipboard error, still download file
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
          className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold transition ${
            subTab === 'garage'
              ? 'bg-[#F5B800] text-[#080C14]'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          <Crown className="h-4 w-4" />
          <span>Mi Garaje & Subir 11</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('duel')}
          className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-extrabold transition ${
            subTab === 'duel'
              ? 'bg-[#1FA8FF] text-[#080C14]'
              : 'text-slate-300 hover:text-white'
          }`}
        >
          <Swords className="h-4 w-4" />
          <span>Comparador 1v1</span>
        </button>
      </div>

      {subTab === 'garage' ? (
        <div className="space-y-4">
          {/* Stats & Export/Import */}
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

          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleExport}
              className="flex flex-1 min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#1F2D45] bg-[#0F1624] px-3 py-2 text-xs font-bold text-slate-200 hover:border-[#F5B800] active:scale-95"
            >
              <Download className="h-4 w-4 text-[#F5B800]" />
              <span>Exportar JSON</span>
            </button>
            <button
              type="button"
              onClick={() => setImportOpen(true)}
              className="flex flex-1 min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-[#1F2D45] bg-[#0F1624] px-3 py-2 text-xs font-bold text-slate-200 hover:border-[#1FA8FF] active:scale-95"
            >
              <Upload className="h-4 w-4 text-[#1FA8FF]" />
              <span>Importar JSON</span>
            </button>
          </div>

          {/* "¿A quién subo al 11?" */}
          <div className="rounded-2xl border border-[#F5B800]/40 bg-[#0F1624] p-3.5 space-y-3">
            <div>
              <h2 className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-[#FFD43B]">
                <ArrowUpCircle className="h-4 w-4" />
                ¿A quién subo al 11? (Para cubrir tu cuenta)
              </h2>
              <p className="mt-1 text-xs text-slate-300">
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
                            .map((m) => MODE_ES[m] ?? m)
                            .join(', ')}`
                        : ''
                    }.`
                  : '¡Tienes todas las clases y modos Ranked cubiertos! Prioriza estos picks S/A para subir copas más rápido:'}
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
                      <img
                        src={rec.brawler.api.imageUrl2 || rec.brawler.api.imageUrl}
                        alt={rec.brawler.api.name}
                        className="h-11 w-11 shrink-0 object-contain"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-sm font-extrabold text-white">
                            {rec.brawler.api.name}
                          </span>
                          {rec.brawler.meta && (
                            <span
                              className={`rounded px-1.5 py-0.5 text-[9px] font-extrabold ${TIER_STYLES[rec.brawler.meta.tier3v3].badge}`}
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
                      className="shrink-0 rounded-xl bg-[#F5B800] px-2.5 py-2 text-[11px] font-extrabold text-[#080C14] active:scale-95"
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
                placeholder="Buscar para marcar Nivel 11 / HC / Buffies..."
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
                    className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                  >
                    <img
                      src={b.api.imageUrl2 || b.api.imageUrl}
                      alt={b.api.name}
                      loading="lazy"
                      className="h-11 w-11 shrink-0 object-contain"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-extrabold text-white">
                        {b.api.name}
                      </p>
                      <p className="truncate text-[11px] text-slate-400">
                        {translateClass(b.api.class.name)}
                        {b.meta ? ` · Tier ${b.meta.tier3v3}` : ''}
                      </p>
                    </div>
                  </button>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onToggleGarage(b.slug, 'level11')}
                      aria-label={`${b.api.name} Nivel 11`}
                      className={`flex h-9 w-11 items-center justify-center rounded-xl border text-xs font-extrabold transition active:scale-95 ${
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
                      className={`flex h-9 w-10 items-center justify-center rounded-xl border transition active:scale-95 ${
                        b.garage.hypercharge
                          ? 'border-amber-400 bg-amber-400/20 text-amber-300'
                          : 'border-[#1F2D45] bg-[#162033] text-slate-500'
                      }`}
                    >
                      <Zap className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleGarage(b.slug, 'buffies')}
                      aria-label={`${b.api.name} Buffies`}
                      className={`flex h-9 w-10 items-center justify-center rounded-xl border transition active:scale-95 ${
                        b.garage.buffies
                          ? 'border-[#1FA8FF] bg-[#1FA8FF]/20 text-[#38BDF8]'
                          : 'border-[#1F2D45] bg-[#162033] text-slate-500'
                      }`}
                    >
                      <Sparkles className="h-4 w-4" />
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
                  <img
                    src={brawlerA.api.imageUrl2 || brawlerA.api.imageUrl}
                    alt={brawlerA.api.name}
                    className="h-20 w-20 object-contain"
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
                  <img
                    src={brawlerB.api.imageUrl2 || brawlerB.api.imageUrl}
                    alt={brawlerB.api.name}
                    className="h-20 w-20 object-contain"
                  />
                  <span className="mt-1 text-xs font-bold text-slate-300">
                    {translateClass(brawlerB.api.class.name)}
                  </span>
                </button>
              </div>
            </div>

            {/* Verdict Bar */}
            <div className="rounded-2xl border border-[#1F2D45] bg-[#0F1624] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-[#FFD43B]">
                  {brawlerA.api.name} {duelResult.scoreA}%
                </span>
                <span className="rounded-lg bg-[#162033] px-2.5 py-1 text-xs font-extrabold text-white">
                  {duelResult.headline}
                </span>
                <span className="text-xs font-extrabold text-[#38BDF8]">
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

              <p className="text-xs leading-relaxed text-slate-300">
                {duelResult.summary}
              </p>

              <ul className="space-y-1.5 border-t border-[#1F2D45] pt-2.5">
                {duelResult.tips.map((t, idx) => (
                  <li key={idx} className="flex items-start gap-2 text-xs text-slate-200">
                    <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#F5B800]" />
                    <span>{t}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Side-by-side comparison table */}
            <div className="overflow-hidden rounded-2xl border border-[#1F2D45] bg-[#0F1624]">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#1F2D45] bg-[#162033] text-[11px] font-extrabold uppercase text-slate-300">
                  <tr>
                    <th className="px-3 py-2.5">Métrica</th>
                    <th className="px-3 py-2.5 text-[#FFD43B]">{brawlerA.api.name}</th>
                    <th className="px-3 py-2.5 text-[#38BDF8]">{brawlerB.api.name}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1F2D45]">
                  <tr>
                    <td className="px-3 py-2.5 font-semibold text-slate-400">Tier 3v3</td>
                    <td className="px-3 py-2.5 font-extrabold text-white">
                      {brawlerA.meta ? brawlerA.meta.tier3v3 : 'Pendiente'}
                    </td>
                    <td className="px-3 py-2.5 font-extrabold text-white">
                      {brawlerB.meta ? brawlerB.meta.tier3v3 : 'Pendiente'}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2.5 font-semibold text-slate-400">Tier Solo</td>
                    <td className="px-3 py-2.5 font-extrabold text-white">
                      {brawlerA.meta ? brawlerA.meta.tierSolo : 'Pendiente'}
                    </td>
                    <td className="px-3 py-2.5 font-extrabold text-white">
                      {brawlerB.meta ? brawlerB.meta.tierSolo : 'Pendiente'}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2.5 font-semibold text-slate-400">Buffies</td>
                    <td className="px-3 py-2.5 text-slate-200">
                      {brawlerA.meta ? (brawlerA.meta.hasBuffies ? 'Sí' : 'No aún') : '—'}
                    </td>
                    <td className="px-3 py-2.5 text-slate-200">
                      {brawlerB.meta ? (brawlerB.meta.hasBuffies ? 'Sí' : 'No aún') : '—'}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2.5 font-semibold text-slate-400">Hipercarga</td>
                    <td className="px-3 py-2.5 text-slate-200">
                      {brawlerA.meta?.hyperchargeName ?? '—'}
                    </td>
                    <td className="px-3 py-2.5 text-slate-200">
                      {brawlerB.meta?.hyperchargeName ?? '—'}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-3 py-2.5 font-semibold text-slate-400">Build Pro</td>
                    <td className="px-3 py-2.5 text-[11px] text-slate-200">
                      {brawlerA.meta
                        ? `${brawlerA.meta.build3v3.starPower} + ${brawlerA.meta.build3v3.gadget}`
                        : 'Ver ficha'}
                    </td>
                    <td className="px-3 py-2.5 text-[11px] text-slate-200">
                      {brawlerB.meta
                        ? `${brawlerB.meta.build3v3.starPower} + ${brawlerB.meta.build3v3.gadget}`
                        : 'Ver ficha'}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )
      )}

      {/* Import JSON Modal */}
      {importOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          onClick={() => setImportOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-t-3xl border border-[#1F2D45] bg-[#0F1624] p-4 sm:rounded-3xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-white">
                Importar respaldo de Mi Garaje
              </h3>
              <button
                type="button"
                onClick={() => setImportOpen(false)}
                className="rounded-xl bg-[#162033] p-2 text-slate-300"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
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
              className="mt-3 w-full rounded-xl bg-[#1FA8FF] py-3 text-xs font-extrabold text-[#080C14] active:scale-95"
            >
              Guardar en Mi Garaje
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
