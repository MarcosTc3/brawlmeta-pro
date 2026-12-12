import { useCallback, useEffect, useMemo, useState } from 'react';
import type { GarageEntry, GarageState } from '../types/brawl';

const STORAGE_KEY = 'brawlmeta_garage_v1';

const DEFAULT_ENTRY: GarageEntry = {
  level11: false,
  hypercharge: false,
  buffies: false,
};

function loadInitialGarage(): GarageState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, Partial<GarageEntry>>;
    if (!parsed || typeof parsed !== 'object') return {};
    const sanitized: GarageState = {};
    for (const [slug, val] of Object.entries(parsed)) {
      if (!val || typeof val !== 'object') continue;
      const entry: GarageEntry = {
        level11: Boolean(val.level11),
        hypercharge: Boolean(val.hypercharge),
        buffies: Boolean(val.buffies),
      };
      if (entry.level11 || entry.hypercharge || entry.buffies) {
        sanitized[slug] = entry;
      }
    }
    return sanitized;
  } catch {
    return {};
  }
}

export function useGarage() {
  const [garage, setGarage] = useState<GarageState>(loadInitialGarage);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(garage));
    } catch {
      // ignore storage write failures
    }
  }, [garage]);

  const getEntry = useCallback(
    (slug: string): GarageEntry => garage[slug] ?? DEFAULT_ENTRY,
    [garage]
  );

  const toggleField = useCallback(
    (slug: string, field: keyof GarageEntry) => {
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
        if (!updated.level11 && !updated.hypercharge && !updated.buffies) {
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
      if (!updated.level11 && !updated.hypercharge && !updated.buffies) {
        delete copy[slug];
      } else {
        copy[slug] = updated;
      }
      return copy;
    });
  }, []);

  const exportGarageJson = useCallback(() => {
    return JSON.stringify(
      {
        app: 'BrawlMeta Pro',
        version: 1,
        exportedAt: new Date().toISOString(),
        garage,
      },
      null,
      2
    );
  }, [garage]);

  const importGarageJson = useCallback((rawText: string): { ok: boolean; count: number; error?: string } => {
    try {
      const parsed = JSON.parse(rawText) as unknown;
      let source: Record<string, unknown> | null = null;
      if (parsed && typeof parsed === 'object') {
        const obj = parsed as Record<string, unknown>;
        if (obj.garage && typeof obj.garage === 'object') {
          source = obj.garage as Record<string, unknown>;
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
        if ('level11' in v || 'hypercharge' in v || 'buffies' in v) {
          const entry: GarageEntry = {
            level11: Boolean(v.level11),
            hypercharge: Boolean(v.hypercharge),
            buffies: Boolean(v.buffies),
          };
          if (entry.level11 || entry.hypercharge || entry.buffies) {
            next[slug] = entry;
          }
        }
      }
      setGarage(next);
      return { ok: true, count: Object.keys(next).length };
    } catch {
      return { ok: false, count: 0, error: 'El texto no es un JSON válido.' };
    }
  }, []);

  const clearGarage = useCallback(() => {
    setGarage({});
  }, []);

  const stats = useMemo(() => {
    let maxedCount = 0;
    let hcCount = 0;
    let buffiesCount = 0;
    for (const entry of Object.values(garage)) {
      if (entry.level11) maxedCount += 1;
      if (entry.hypercharge) hcCount += 1;
      if (entry.buffies) buffiesCount += 1;
    }
    return { maxedCount, hcCount, buffiesCount };
  }, [garage]);

  return {
    garage,
    getEntry,
    toggleField,
    setLevel11,
    exportGarageJson,
    importGarageJson,
    clearGarage,
    stats,
  };
}
