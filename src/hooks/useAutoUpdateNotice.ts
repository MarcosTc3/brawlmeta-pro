import { useCallback, useMemo, useState } from 'react';
import autoUpdateLogJson from '../data/autoUpdateLog.json';
import type { AutoUpdateEntry, AutoUpdateLogData } from '../types/brawl';

const LAST_SEEN_STORAGE_KEY = 'brawlmeta_last_seen_update_id_v1';

const logData = autoUpdateLogJson as AutoUpdateLogData;

function readStoredUpdateId(): string | null {
  try {
    return localStorage.getItem(LAST_SEEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeStoredUpdateId(id: string): void {
  try {
    localStorage.setItem(LAST_SEEN_STORAGE_KEY, id);
  } catch {
    // ignore storage write failures gracefully
  }
}

export function useAutoUpdateNotice() {
  const updates: AutoUpdateEntry[] = useMemo(
    () => (Array.isArray(logData?.updates) ? logData.updates : []),
    []
  );
  const latestUpdate: AutoUpdateEntry | null = updates[0] ?? null;

  const [lastSeenUpdateId, setLastSeenUpdateId] = useState<string | null>(() =>
    readStoredUpdateId()
  );

  const hasLatestWithChanges = Boolean(
    latestUpdate && Array.isArray(latestUpdate.changes) && latestUpdate.changes.length > 0
  );

  const hasUnreadUpdates = Boolean(
    hasLatestWithChanges && latestUpdate && lastSeenUpdateId !== latestUpdate.id
  );

  const [isModalOpen, setIsModalOpen] = useState<boolean>(() => {
    const latest = updates[0] ?? null;
    if (!latest || !Array.isArray(latest.changes) || latest.changes.length === 0) {
      return false;
    }
    return readStoredUpdateId() !== latest.id;
  });

  const markAsSeen = useCallback(() => {
    if (latestUpdate) {
      writeStoredUpdateId(latestUpdate.id);
      setLastSeenUpdateId(latestUpdate.id);
    }
    setIsModalOpen(false);
  }, [latestUpdate]);

  const dismissModal = useCallback(() => {
    setIsModalOpen(false);
  }, []);

  const openPreviewModal = useCallback(() => {
    if (latestUpdate) {
      setIsModalOpen(true);
    }
  }, [latestUpdate]);

  return {
    updates,
    latestUpdate,
    lastSeenUpdateId,
    lastCheckedAt: logData?.lastCheckedAt,
    lastCheckStatus: logData?.lastCheckStatus,
    trending: logData?.trending ?? null,
    hasUnreadUpdates,
    isModalOpen,
    markAsSeen,
    dismissModal,
    openPreviewModal,
  };
}
