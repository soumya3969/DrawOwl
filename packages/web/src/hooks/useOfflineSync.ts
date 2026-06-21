// ============================================================
// DrawFlow Offline Sync Hook
// Handles offline editing and sync on reconnect
// ============================================================

import { useEffect, useCallback, useRef } from 'react';
import { useCanvasStore } from '@/stores/canvas-store';
import { useCollaborationSafe } from '@/lib/collaboration/collaboration-context';
import {
  saveBoardLocally, getLocalBoard, queueChange,
  syncBoardOnReconnect, getStorageUsage,
} from '@/lib/offline/offline-storage';
import type { CanvasElement, Layer } from '@drawflow/shared';

interface UseOfflineSyncOptions {
  boardId: string;
  autoSaveInterval?: number; // ms
}

export function useOfflineSync({ boardId, autoSaveInterval = 5000 }: UseOfflineSyncOptions) {
  const store = useCanvasStore;
  const collab = useCollaborationSafe();
  const saveTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const isOnlineRef = useRef(typeof navigator !== 'undefined' ? navigator.onLine : true);

  // ---- Save board locally ----
  const saveLocally = useCallback(() => {
    const state = store.getState();
    saveBoardLocally(
      boardId,
      'Untitled Board', // TODO: Get from store
      state.elements,
      state.layers,
      {
        backgroundColor: state.backgroundColor,
        grid: state.grid,
        transform: state.transform,
      },
    );
  }, [boardId, store]);

  // ---- Load board from local storage ----
  const loadLocally = useCallback(async () => {
    const localBoard = await getLocalBoard(boardId);
    if (localBoard) {
      const state = store.getState();
      state.setElements(localBoard.content.elements);
      // Restore layers if needed
      return true;
    }
    return false;
  }, [boardId, store]);

  // ---- Queue a change for later sync ----
  const queueLocalChange = useCallback(
    (type: 'create' | 'update' | 'delete', entityType: 'element' | 'layer', data: Record<string, any>) => {
      queueChange(boardId, type, entityType, data);
    },
    [boardId],
  );

  // ---- Sync on reconnect ----
  const syncOnReconnect = useCallback(async () => {
    if (!collab?.isConnected) return;

    const synced = await syncBoardOnReconnect(boardId, async (elements, layers) => {
      // Push local changes to Yjs doc
      const state = store.getState();
      state.setElements(elements);
    });

    if (synced) {
      console.log('[OfflineSync] Board synced successfully');
    }
  }, [boardId, collab, store]);

  // ---- Auto-save interval ----
  useEffect(() => {
    if (saveTimerRef.current) {
      clearInterval(saveTimerRef.current);
    }

    saveTimerRef.current = setInterval(() => {
      if (!isOnlineRef.current || !collab?.isSynced) {
        saveLocally();
      }
    }, autoSaveInterval);

    return () => {
      if (saveTimerRef.current) {
        clearInterval(saveTimerRef.current);
      }
    };
  }, [autoSaveInterval, saveLocally, collab]);

  // ---- Online/offline detection ----
  useEffect(() => {
    const handleOnline = () => {
      isOnlineRef.current = true;
      syncOnReconnect();
    };

    const handleOffline = () => {
      isOnlineRef.current = false;
      saveLocally();
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [syncOnReconnect, saveLocally]);

  // ---- Load on mount ----
  useEffect(() => {
    loadLocally();
  }, [loadLocally]);

  // ---- Save on beforeunload ----
  useEffect(() => {
    const handleBeforeUnload = () => {
      saveLocally();
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [saveLocally]);

  return {
    saveLocally,
    loadLocally,
    queueLocalChange,
    syncOnReconnect,
    isOnline: isOnlineRef.current,
  };
}

// ---- Storage info hook ----
export function useStorageInfo() {
  const getUsage = useCallback(async () => {
    return getStorageUsage();
  }, []);

  return { getUsage };
}
