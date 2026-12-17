import fs from 'node:fs';
import path from 'node:path';
import {
  enrichContextWithMetaBrawlers,
  extractValidGears,
  fetchBrawlifyContext,
  mergeSupercellBrawlersIntoContext,
  validateAutoUpdateLog,
  validateMetaDataset,
  validateMetaStatsSnapshot,
  validatePatchHistory,
} from './lib/meta-validator.mjs';
import { fetchSupercellOfficialBrawlers } from './lib/public-sources.mjs';

const ROOT = process.cwd();
const metaPath = path.join(ROOT, 'src', 'data', 'metaBuilds.json');
const patchPath = path.join(ROOT, 'src', 'data', 'patchHistory.json');
const autoUpdateLogPath = path.join(ROOT, 'src', 'data', 'autoUpdateLog.json');
const statsSnapshotPath = path.join(ROOT, 'src', 'data', 'metaStatsSnapshot.json');
const matchPath = path.join(ROOT, 'src', 'utils', 'brawlerMatch.ts');

async function main() {
  const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
  const patchHistory = JSON.parse(fs.readFileSync(patchPath, 'utf8'));
  const autoUpdateLog = JSON.parse(fs.readFileSync(autoUpdateLogPath, 'utf8'));
  const statsSnapshot = fs.existsSync(statsSnapshotPath)
    ? JSON.parse(fs.readFileSync(statsSnapshotPath, 'utf8'))
    : null;
  const matchSource = fs.readFileSync(matchPath, 'utf8');

  const validGears = extractValidGears(matchSource);
  const ctx = await fetchBrawlifyContext('BrawlMetaPro-Verify/1.0');
  const apiBaseCount = ctx.brawlers.length;

  let scCountAdded = 0;
  const scToken = process.env.BRAWL_STARS_API_TOKEN?.trim();
  if (scToken) {
    const scRes = await fetchSupercellOfficialBrawlers({
      token: scToken,
      baseUrl: process.env.BRAWL_STARS_API_URL,
      userAgent: 'BrawlMetaPro-Verify/1.0',
    });
    if (scRes.ok) {
      const merged = mergeSupercellBrawlersIntoContext(ctx, scRes.brawlers, meta);
      scCountAdded = merged.addedFromSupercell.length;
    } else {
      console.warn(`[Aviso] Supercell /brawlers no disponible durante verificación (${scRes.error}).`);
    }
  }

  const aheadList = enrichContextWithMetaBrawlers(ctx, meta);
  const { missingFromMeta, aheadOfApi, rarityStats, errors: metaErrors } = validateMetaDataset(
    meta,
    ctx,
    validGears
  );
  const patchErrors = validatePatchHistory(patchHistory);
  const logErrors = validateAutoUpdateLog(autoUpdateLog, ctx);
  const snapshotErrors = statsSnapshot ? validateMetaStatsSnapshot(statsSnapshot) : [];
  const errors = [...metaErrors, ...patchErrors, ...logErrors, ...snapshotErrors];

  const metaCount = Object.keys(meta).length;
  console.log('=== Verificación BrawlMeta Pro vs Brawlify + Supercell ===');
  console.log(
    `Brawlers en Brawlify API: ${apiBaseCount}${scCountAdded > 0 ? ` (+${scCountAdded} nuevos de Supercell API)` : ''}`
  );
  console.log(
    `Fichas en metaBuilds.json: ${metaCount}/${metaCount}${
      aheadList.length > 0
        ? ` (${aheadList.length} adelantados a Brawlify: ${aheadList.map((a) => a.name).join(', ')})`
        : ''
    }`
  );
  console.log(`Entradas en autoUpdateLog.json: ${autoUpdateLog.updates?.length ?? 0}`);
  for (const [rarity, st] of Object.entries(rarityStats)) {
    const pct = ((st.covered / st.total) * 100).toFixed(0);
    console.log(` - ${rarity}: ${st.covered}/${st.total} (${pct}%)`);
  }
  if (aheadOfApi.length > 0) {
    console.log(
      ` - Adelantados en metaBuilds.json (${aheadOfApi.length}): ${aheadOfApi.map((a) => a.name).join(', ')} (validados OK)`
    );
  }

  if (missingFromMeta.length > 0) {
    console.error(
      'Faltantes en metaBuilds.json:',
      missingFromMeta.map((m) => `${m.name} (${m.slug}, ${m.rarity})`)
    );
  }
  if (errors.length > 0) {
    console.error(`Errores detectados (${errors.length}):`);
    for (const err of errors) console.error(' *', err);
  }

  if (missingFromMeta.length > 0 || errors.length > 0) {
    process.exit(1);
  }

  console.log(
    `OK: ${metaCount}/${metaCount} brawlers, patchHistory.json, autoUpdateLog.json y metaStatsSnapshot.json verificados con 0 errores.`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
