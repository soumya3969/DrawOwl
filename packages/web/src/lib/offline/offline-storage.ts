// ============================================================
// DrawFlow Offline Storage
// Uses IndexedDB for local caching and offline editing
// ============================================================

import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { CanvasElement, Layer } from '@drawflow/shared';
import { STORAGE } from '@drawflow/shared';

interface DrawFlowDB extends DBSchema {
  boards: {
    key: string;
    value: {
      id: string;
      title: string;
      content: {
        elements: CanvasElement[];
        layers: Layer[];
        settings: Record<string, any>;
      };
      updatedAt: string;
      synced: boolean;
    };
    indexes: { 'by-updated': string };
  };
  pendingChanges: {
    key: string;
    value: {
      id: string;
      boardId: string;
      type: 'create' | 'update' | 'delete';
      entityType: 'element' | 'layer';
      data: Record<string, any>;
      timestamp: string;
      synced: boolean;
    };
    indexes: { 'by-board': string; 'by-synced': number };
  };
  assets: {
    key: string;
    value: {
      id: string;
      boardId: string;
      data: Blob;
      mimeType: string;
      size: number;
      cachedAt: string;
    };
    indexes: { 'by-board': string };
  };
}

let dbInstance: IDBPDatabase<DrawFlowDB> | null = null;

async function getDB(): Promise<IDBPDatabase<DrawFlowDB>> {
  if (dbInstance) return dbInstance;

  dbInstance = await openDB<DrawFlowDB>(STORAGE.DB_NAME, STORAGE.DB_VERSION, {
    upgrade(db) {
      // Boards store
      if (!db.objectStoreNames.contains('boards')) {
        const boardStore = db.createObjectStore('boards', { keyPath: 'id' });
        boardStore.createIndex('by-updated', 'updatedAt');
      }

      // Pending changes store
      if (!db.objectStoreNames.contains('pendingChanges')) {
        const changeStore = db.createObjectStore('pendingChanges', {
          keyPath: 'id',
        });
        changeStore.createIndex('by-board', 'boardId');
        changeStore.createIndex('by-synced', 'synced');
      }

      // Assets store
      if (!db.objectStoreNames.contains('assets')) {
        const assetStore = db.createObjectStore('assets', { keyPath: 'id' });
        assetStore.createIndex('by-board', 'boardId');
      }
    },
  });

  return dbInstance;
}

// ---- Board operations ----

export async function saveBoardLocally(
  boardId: string,
  title: string,
  elements: CanvasElement[],
  layers: Layer[],
  settings: Record<string, any> = {},
): Promise<void> {
  const db = await getDB();
  await db.put('boards', {
    id: boardId,
    title,
    content: { elements, layers, settings },
    updatedAt: new Date().toISOString(),
    synced: false,
  });
}

export async function getLocalBoard(boardId: string) {
  const db = await getDB();
  return db.get('boards', boardId);
}

export async function getAllLocalBoards() {
  const db = await getDB();
  return db.getAllFromIndex('boards', 'by-updated');
}

export async function deleteLocalBoard(boardId: string): Promise<void> {
  const db = await getDB();
  await db.delete('boards', boardId);
}

export async function markBoardSynced(boardId: string): Promise<void> {
  const db = await getDB();
  const board = await db.get('boards', boardId);
  if (board) {
    board.synced = true;
    await db.put('boards', board);
  }
}

// ---- Pending changes (for sync on reconnect) ----

export async function queueChange(
  boardId: string,
  type: 'create' | 'update' | 'delete',
  entityType: 'element' | 'layer',
  data: Record<string, any>,
): Promise<void> {
  const db = await getDB();
  const id = `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  await db.put('pendingChanges', {
    id,
    boardId,
    type,
    entityType,
    data,
    timestamp: new Date().toISOString(),
    synced: false,
  });
}

export async function getPendingChanges(boardId: string) {
  const db = await getDB();
  return db.getAllFromIndex('pendingChanges', 'by-board', boardId);
}

export async function getUnsyncedChanges() {
  const db = await getDB();
  const all = await db.getAll('pendingChanges');
  return all.filter((c) => !c.synced);
}

export async function markChangeSynced(changeId: string): Promise<void> {
  const db = await getDB();
  const change = await db.get('pendingChanges', changeId);
  if (change) {
    change.synced = true;
    await db.put('pendingChanges', change);
  }
}

export async function clearSyncedChanges(boardId: string): Promise<void> {
  const db = await getDB();
  const changes = await db.getAllFromIndex('pendingChanges', 'by-board', boardId);
  const tx = db.transaction('pendingChanges', 'readwrite');
  for (const change of changes) {
    if (change.synced) {
      await tx.store.delete(change.id);
    }
  }
  await tx.done;
}

// ---- Asset caching ----

export async function cacheAsset(
  boardId: string,
  assetId: string,
  data: Blob,
  mimeType: string,
): Promise<void> {
  const db = await getDB();
  await db.put('assets', {
    id: assetId,
    boardId,
    data,
    mimeType,
    size: data.size,
    cachedAt: new Date().toISOString(),
  });
}

export async function getCachedAsset(assetId: string): Promise<Blob | undefined> {
  const db = await getDB();
  const asset = await db.get('assets', assetId);
  return asset?.data;
}

export async function getBoardAssets(boardId: string) {
  const db = await getDB();
  return db.getAllFromIndex('assets', 'by-board', boardId);
}

// ---- Storage management ----

export async function getStorageUsage(): Promise<{ boards: number; changes: number; assets: number }> {
  const db = await getDB();
  const boards = await db.count('boards');
  const changes = await db.count('pendingChanges');
  const assets = await db.count('assets');
  return { boards, changes, assets };
}

export async function clearAllOfflineData(): Promise<void> {
  const db = await getDB();
  await db.clear('boards');
  await db.clear('pendingChanges');
  await db.clear('assets');
}

// ---- Sync helpers ----

export async function syncBoardOnReconnect(
  boardId: string,
  syncFn: (elements: CanvasElement[], layers: Layer[]) => Promise<void>,
): Promise<boolean> {
  const board = await getLocalBoard(boardId);
  if (!board) return false;

  const pendingChanges = await getPendingChanges(boardId);

  if (pendingChanges.length === 0 && board.synced) {
    return false; // Nothing to sync
  }

  try {
    // Apply pending changes
    await syncFn(board.content.elements, board.content.layers);

    // Mark as synced
    await markBoardSynced(boardId);
    await clearSyncedChanges(boardId);

    return true;
  } catch (error) {
    console.error('Sync failed:', error);
    return false;
  }
}
