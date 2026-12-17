import { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  ApiBrawler,
  GarageEntry,
  GarageState,
  ImportedAccountSummary,
  PlayerApiProfile,
} from '../types/brawl';
import { mapApiGearToSpanish, normalizeKey, slugifyBrawler } from '../utils/brawlerMatch';

const STORAGE_KEY = 'brawlmeta_garage_v1';
const ACCOUNT_STORAGE_KEY = 'brawlmeta_account_v1';
const LAST_TAG_STORAGE_KEY = 'brawlmeta_last_tag_v1';

const DEFAULT_ENTRY: GarageEntry = {
  level11: false,
  hypercharge: false,
  buffies: false,
};

function hasEntryData(entry: GarageEntry): boolean {
  return Boolean(
    entry.level11 ||
      entry.hypercharge ||
      entry.buffies ||
      typeof entry.power === 'number' ||
      typeof entry.trophies === 'number' ||
      (entry.starPowers && entry.starPowers.length > 0) ||
      (entry.gadgets && entry.gadgets.length > 0) ||
      (entry.gears && entry.gears.length > 0)
  );
}

function sanitizeGarageEntry(val: Record<string, unknown>): GarageEntry {
  const entry: GarageEntry = {
    level11: Boolean(val.level11),
    hypercharge: Boolean(val.hypercharge),
    buffies: Boolean(val.buffies),
  };
  if (typeof val.power === 'number' && Number.isFinite(val.power)) {
    entry.power = val.power;
  }
  if (typeof val.trophies === 'number' && Number.isFinite(val.trophies)) {
    entry.trophies = val.trophies;
  }
  if (typeof val.highestTrophies === 'number' && Number.isFinite(val.highestTrophies)) {
    entry.highestTrophies = val.highestTrophies;
  }
  if (typeof val.rank === 'number' && Number.isFinite(val.rank)) {
    entry.rank = val.rank;
  }
  if (Array.isArray(val.starPowers)) {
    entry.starPowers = val.starPowers.filter((x): x is string => typeof x === 'string' && x.length > 0);
  }
  if (Array.isArray(val.gadgets)) {
    entry.gadgets = val.gadgets.filter((x): x is string => typeof x === 'string' && x.length > 0);
  }
  if (Array.isArray(val.gears)) {
    const mapped = val.gears
      .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
      .map((g) => mapApiGearToSpanish(g))
      .filter((g) => g.length > 0);
    entry.gears = Array.from(new Set(mapped));
  }
  return entry;
}

function loadInitialGarage(): GarageState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, Record<string, unknown>>;
    if (!parsed || typeof parsed !== 'object') return {};
    const sanitized: GarageState = {};
    for (const [slug, val] of Object.entries(parsed)) {
      if (!val || typeof val !== 'object') continue;
      const entry = sanitizeGarageEntry(val);
      if (hasEntryData(entry)) {
        sanitized[slug] = entry;
      }
    }
    return sanitized;
  } catch {
    return {};
  }
}

function loadInitialAccount(): ImportedAccountSummary | null {
  try {
    const raw = localStorage.getItem(ACCOUNT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<ImportedAccountSummary>;
    if (!parsed || typeof parsed !== 'object' || !parsed.tag || !parsed.name) {
      return null;
    }
    return {
      tag: String(parsed.tag),
      name: String(parsed.name),
      trophies: Number(parsed.trophies ?? 0),
      highestTrophies: Number(parsed.highestTrophies ?? 0),
      expLevel: Number(parsed.expLevel ?? 0),
      soloVictories: Number(parsed.soloVictories ?? 0),
      duoVictories: Number(parsed.duoVictories ?? 0),
      victories3v3: Number(parsed.victories3v3 ?? 0),
      clubName: parsed.clubName ? String(parsed.clubName) : null,
      clubTag: parsed.clubTag ? String(parsed.clubTag) : null,
      brawlersUnlocked: Number(parsed.brawlersUnlocked ?? 0),
      importedAt: String(parsed.importedAt ?? new Date().toISOString()),
    };
  } catch {
    return null;
  }
}

function loadInitialLastTag(initialAccount: ImportedAccountSummary | null): string {
  try {
    const stored = localStorage.getItem(LAST_TAG_STORAGE_KEY)?.trim();
    if (stored) return stored;
  } catch {
    // ignore storage read errors
  }
  return initialAccount?.tag ?? '';
}

function formatTitleCase(name: string): string {
  return name
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

export function useGarage() {
  const [garage, setGarage] = useState<GarageState>(loadInitialGarage);
  const [account, setAccount] = useState<ImportedAccountSummary | null>(loadInitialAccount);
  const [lastTag, setLastTag] = useState<string>(() => loadInitialLastTag(account));

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(garage));
    } catch {
      // ignore storage write failures
    }
  }, [garage]);

  useEffect(() => {
    try {
      if (account) {
        localStorage.setItem(ACCOUNT_STORAGE_KEY, JSON.stringify(account));
        if (account.tag) {
          localStorage.setItem(LAST_TAG_STORAGE_KEY, account.tag);
          setLastTag(account.tag);
        }
      } else {
        localStorage.removeItem(ACCOUNT_STORAGE_KEY);
      }
    } catch {
      // ignore storage write failures
    }
  }, [account]);

  const getEntry = useCallback(
    (slug: string): GarageEntry => garage[slug] ?? DEFAULT_ENTRY,
    [garage]
  );

  const toggleField = useCallback(
    (slug: string, field: 'level11' | 'hypercharge' | 'buffies') => {
      setGarage((prev) => {
        const current = prev[slug] ?? DEFAULT_ENTRY;
        const nextVal = !current[field];
        const updated: GarageEntry = {
          ...current,
          [field]: nextVal,
        };
        // In Brawl Stars, Hypercharge requires Power 11
        if (field === 'hypercharge' && nextVal) {
          updated.level11 = true;
        }
        const copy = { ...prev };
        if (!hasEntryData(updated)) {
          delete copy[slug];
        } else {
          copy[slug] = updated;
        }
        return copy;
      });
    },
    []
  );

  const setLevel11 = useCallback((slug: string, value: boolean) => {
    setGarage((prev) => {
      const current = prev[slug] ?? DEFAULT_ENTRY;
      const updated: GarageEntry = { ...current, level11: value };
      const copy = { ...prev };
      if (!hasEntryData(updated)) {
        delete copy[slug];
      } else {
        copy[slug] = updated;
      }
      return copy;
    });
  }, []);

  const importAccountData = useCallback(
    (
      player: PlayerApiProfile,
      apiBrawlers: ApiBrawler[]
    ): {
      syncedCount: number;
      level11Count: number;
      totalStarPowers: number;
      totalGadgets: number;
      totalGears: number;
    } => {
      const apiById = new Map<number, ApiBrawler>();
      const apiBySlug = new Map<string, ApiBrawler>();
      for (const b of apiBrawlers) {
        apiById.set(b.id, b);
        apiBySlug.set(slugifyBrawler(b.name), b);
      }

      let syncedCount = 0;
      let level11Count = 0;
      let totalStarPowers = 0;
      let totalGadgets = 0;
      let totalGears = 0;

      setGarage((prev) => {
        const next: GarageState = { ...prev };

        for (const pb of player.brawlers) {
          const matchedApi =
            apiById.get(pb.id) ?? apiBySlug.get(slugifyBrawler(pb.name));
          const slug = matchedApi
            ? slugifyBrawler(matchedApi.name)
            : slugifyBrawler(pb.name);
          if (!slug) continue;

          const existing = prev[slug] ?? DEFAULT_ENTRY;
          const isLevel11 = pb.power >= 11;

          const ownedStarPowers = (pb.starPowers ?? []).map((sp) => {
            const found =
              matchedApi?.starPowers?.find((apiSp) => apiSp.id === sp.id) ??
              matchedApi?.starPowers?.find(
                (apiSp) => normalizeKey(apiSp.name) === normalizeKey(sp.name)
              );
            return found?.name ?? formatTitleCase(sp.name);
          });

          const ownedGadgets = (pb.gadgets ?? []).map((g) => {
            const found =
              matchedApi?.gadgets?.find((apiG) => apiG.id === g.id) ??
              matchedApi?.gadgets?.find(
                (apiG) => normalizeKey(apiG.name) === normalizeKey(g.name)
              );
            return found?.name ?? formatTitleCase(g.name);
          });

          const ownedGears = Array.from(
            new Set(
              (pb.gears ?? [])
                .map((g) => mapApiGearToSpanish(g.nameEs ?? g.name, g.id))
                .filter(Boolean)
            )
          );

          syncedCount += 1;
          if (isLevel11) level11Count += 1;
          totalStarPowers += ownedStarPowers.length;
          totalGadgets += ownedGadgets.length;
          totalGears += ownedGears.length;

          next[slug] = {
            ...existing,
            level11: isLevel11,
            hypercharge: isLevel11 ? existing.hypercharge : false,
            buffies: existing.buffies,
            power: pb.power,
            trophies: pb.trophies,
            highestTrophies: pb.highestTrophies,
            rank: pb.rank,
            starPowers: ownedStarPowers,
            gadgets: ownedGadgets,
            gears: ownedGears,
          };
        }

        return next;
      });

      setAccount({
        tag: player.tag,
        name: player.name,
        trophies: player.trophies,
        highestTrophies: player.highestTrophies,
        expLevel: player.expLevel,
        soloVictories: player.soloVictories,
        duoVictories: player.duoVictories,
        victories3v3: player.victories3v3,
        clubName: player.clubName,
        clubTag: player.clubTag,
        brawlersUnlocked: player.brawlers.length,
        importedAt: player.importedAt || new Date().toISOString(),
      });

      return { syncedCount, level11Count, totalStarPowers, totalGadgets, totalGears };
    },
    []
  );

  const clearAccount = useCallback(() => {
    setAccount(null);
  }, []);

  const exportGarageJson = useCallback(() => {
    return JSON.stringify(
      {
        app: 'BrawlMeta Pro',
        version: 1,
        exportedAt: new Date().toISOString(),
        ...(account ? { account } : {}),
        garage,
      },
      null,
      2
    );
  }, [garage, account]);

  const importGarageJson = useCallback((rawText: string): { ok: boolean; count: number; error?: string } => {
    try {
      const parsed = JSON.parse(rawText) as unknown;
      let source: Record<string, unknown> | null = null;
      let importedAccount: ImportedAccountSummary | null = null;

      if (parsed && typeof parsed === 'object') {
        const obj = parsed as Record<string, unknown>;
        if (obj.garage && typeof obj.garage === 'object') {
          source = obj.garage as Record<string, unknown>;
          if (obj.account && typeof obj.account === 'object') {
            const acc = obj.account as Partial<ImportedAccountSummary>;
            if (acc.tag && acc.name) {
              importedAccount = {
                tag: String(acc.tag),
                name: String(acc.name),
                trophies: Number(acc.trophies ?? 0),
                highestTrophies: Number(acc.highestTrophies ?? 0),
                expLevel: Number(acc.expLevel ?? 0),
                soloVictories: Number(acc.soloVictories ?? 0),
                duoVictories: Number(acc.duoVictories ?? 0),
                victories3v3: Number(acc.victories3v3 ?? 0),
                clubName: acc.clubName ? String(acc.clubName) : null,
                clubTag: acc.clubTag ? String(acc.clubTag) : null,
                brawlersUnlocked: Number(acc.brawlersUnlocked ?? 0),
                importedAt: String(acc.importedAt ?? new Date().toISOString()),
              };
            }
          }
        } else {
          source = obj;
        }
      }
      if (!source) {
        return { ok: false, count: 0, error: 'Formato JSON no válido.' };
      }

      const next: GarageState = {};
      for (const [slug, val] of Object.entries(source)) {
        if (!val || typeof val !== 'object') continue;
        const v = val as Record<string, unknown>;
        if (
          'level11' in v ||
          'hypercharge' in v ||
          'buffies' in v ||
          'power' in v ||
          'trophies' in v ||
          'gears' in v
        ) {
          const entry = sanitizeGarageEntry(v);
          if (hasEntryData(entry)) {
            next[slug] = entry;
          }
        }
      }
      setGarage(next);
      if (importedAccount) {
        setAccount(importedAccount);
      }
      return { ok: true, count: Object.keys(next).length };
    } catch {
      return { ok: false, count: 0, error: 'El texto no es un JSON válido.' };
    }
  }, []);

  const clearGarage = useCallback(() => {
    setGarage({});
    setAccount(null);
  }, []);

  const stats = useMemo(() => {
    let maxedCount = 0;
    let hcCount = 0;
    let buffiesCount = 0;
    let syncedTrophiesSum = 0;
    let hasBrawlerTrophies = false;
    for (const entry of Object.values(garage)) {
      if (entry.level11) maxedCount += 1;
      if (entry.hypercharge) hcCount += 1;
      if (entry.buffies) buffiesCount += 1;
      if (typeof entry.trophies === 'number') {
        syncedTrophiesSum += entry.trophies;
        hasBrawlerTrophies = true;
      }
    }
    return {
      maxedCount,
      hcCount,
      buffiesCount,
      totalTrophies: account?.trophies ?? (hasBrawlerTrophies ? syncedTrophiesSum : null),
    };
  }, [garage, account]);

  return {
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
    clearGarage,
    stats,
  };
}
