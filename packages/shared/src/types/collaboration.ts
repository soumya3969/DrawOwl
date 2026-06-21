// ============================================================
// DrawFlow Real-time Collaboration Types
// ============================================================

export interface CursorPosition {
  x: number;
  y: number;
  canvasX: number;
  canvasY: number;
}

export interface UserPresence {
  userId: string;
  name: string;
  avatarUrl: string | null;
  color: string;
  cursor: CursorPosition | null;
  selectedElementIds: string[];
  currentTool: string;
  isActive: boolean;
  lastSeenAt: string;
  viewport: {
    x: number;
    y: number;
    scale: number;
  } | null;
}

export interface AwarenessState {
  user: {
    id: string;
    name: string;
    avatarUrl: string | null;
    color: string;
  };
  cursor: CursorPosition | null;
  selectedElementIds: string[];
  currentTool: string;
  lastActive: number;
}

// Socket.IO Event Types

export interface ServerToClientEvents {
  'board:joined': (data: { boardId: string; users: UserPresence[] }) => void;
  'board:left': (data: { userId: string }) => void;
  'board:updated': (data: { elements: unknown[]; updatedBy: string }) => void;
  'cursor:moved': (data: { userId: string; cursor: CursorPosition }) => void;
  'selection:changed': (data: { userId: string; elementIds: string[] }) => void;
  'user:presence': (data: UserPresence) => void;
  'element:created': (data: { element: unknown; createdBy: string }) => void;
  'element:updated': (data: { element: unknown; updatedBy: string }) => void;
  'element:deleted': (data: { elementId: string; deletedBy: string }) => void;
  'element:moved': (data: { elementIds: string[]; delta: { x: number; y: number }; movedBy: string }) => void;
  'comment:added': (data: { comment: unknown }) => void;
  'comment:resolved': (data: { commentId: string }) => void;
  'version:created': (data: { version: unknown }) => void;
  'error': (data: { message: string; code: string }) => void;
}

export interface ClientToServerEvents {
  'board:join': (data: { boardId: string; token: string }) => void;
  'board:leave': (data: { boardId: string }) => void;
  'cursor:move': (data: { boardId: string; cursor: CursorPosition }) => void;
  'selection:change': (data: { boardId: string; elementIds: string[] }) => void;
  'element:create': (data: { boardId: string; element: unknown }) => void;
  'element:update': (data: { boardId: string; element: unknown }) => void;
  'element:delete': (data: { boardId: string; elementId: string }) => void;
  'element:move': (data: { boardId: string; elementIds: string[]; delta: { x: number; y: number } }) => void;
  'awareness:update': (data: { boardId: string; state: Partial<AwarenessState> }) => void;
}

// Yjs Sync Types

export interface YjsSyncMessage {
  type: 'sync-step-1' | 'sync-step-2' | 'update';
  data: Uint8Array;
  boardId: string;
  userId: string;
}

export interface YjsAwarenessMessage {
  type: 'awareness';
  added: number[];
  updated: number[];
  removed: number[];
  states: AwarenessState[];
}
