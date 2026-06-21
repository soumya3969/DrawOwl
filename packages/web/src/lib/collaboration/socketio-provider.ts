// ============================================================
// DrawFlow Socket.IO Yjs Provider
// Custom provider that syncs Yjs documents over Socket.IO
// instead of WebSocket (y-websocket)
// ============================================================

import * as Y from 'yjs';
import { io, Socket } from 'socket.io-client';
import type { AwarenessUserState } from './yjs-doc-manager';
import {
  getSyncUpdate, applyUpdate, getStateVector, getMissingChanges,
  encodeAwarenessState, decodeAwarenessState,
} from './yjs-doc-manager';

export type ConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'synced' | 'error';

interface SocketIOProviderOptions {
  boardId: string;
  token: string;
  socketUrl: string;
  onStatusChange?: (status: ConnectionStatus) => void;
  onAwarenessChange?: (states: Map<string, AwarenessUserState>) => void;
  onSync?: (isSynced: boolean) => void;
}

/**
 * Custom Yjs provider that uses Socket.IO for transport.
 * Implements the Yjs sync protocol (sync-step-1, sync-step-2, update)
 * over Socket.IO events.
 */
export class SocketIOProvider {
  private doc: Y.Doc;
  private socket: Socket | null = null;
  private boardId: string;
  private token: string;
  private socketUrl: string;
  private status: ConnectionStatus = 'disconnected';
  private awarenessStates: Map<string, AwarenessUserState> = new Map();
  private localAwareness: AwarenessUserState | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 10;
  private reconnectDelay = 1000;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private isDestroyed = false;

  // Callbacks
  private onStatusChange?: (status: ConnectionStatus) => void;
  private onAwarenessChange?: (states: Map<string, AwarenessUserState>) => void;
  private onSync?: (isSynced: boolean) => void;

  constructor(doc: Y.Doc, options: SocketIOProviderOptions) {
    this.doc = doc;
    this.boardId = options.boardId;
    this.token = options.token;
    this.socketUrl = options.socketUrl;
    this.onStatusChange = options.onStatusChange;
    this.onAwarenessChange = options.onAwarenessChange;
    this.onSync = options.onSync;

    // Listen for local document changes
    this.doc.on('update', this.handleLocalUpdate);

    // Connect
    this.connect();
  }

  // ---- Connection ----

  private connect(): void {
    if (this.isDestroyed) return;

    this.setStatus('connecting');
    this.reconnectAttempts = 0;

    const url = this.socketUrl.replace(/\/$/, '');

    this.socket = io(url, {
      path: '/socket.io',
      transports: ['websocket', 'polling'],
      reconnection: false, // We handle reconnection manually
      query: {
        boardId: this.boardId,
        token: this.token,
      },
    });

    this.setupSocketListeners();
  }

  private setupSocketListeners(): void {
    if (!this.socket) return;

    this.socket.on('connect', () => {
      this.reconnectAttempts = 0;
      this.setStatus('connected');

      // Join the board room
      this.socket!.emit('board:join', {
        boardId: this.boardId,
        token: this.token,
      });
    });

    this.socket.on('connect_error', (error) => {
      console.error('[YjsProvider] Connection error:', error.message);
      this.setStatus('error');
      this.scheduleReconnect();
    });

    this.socket.on('disconnect', (reason) => {
      this.setStatus('disconnected');

      if (reason === 'io server disconnect') {
        // Server forced disconnect, don't auto-reconnect
        return;
      }

      this.scheduleReconnect();
    });

    // ---- Board room events ----

    this.socket.on('board:joined', (data: { boardId: string; users: any[] }) => {
      this.setStatus('synced');
      this.onSync?.(true);

      // Send our state vector to request missing changes
      const stateVector = getStateVector(this.doc);
      this.socket!.emit('yjs:sync-step-1', {
        boardId: this.boardId,
        stateVector: Array.from(stateVector),
      });
    });

    this.socket.on('board:left', (data: { userId: string }) => {
      this.awarenessStates.delete(data.userId);
      this.onAwarenessChange?.(new Map(this.awarenessStates));
    });

    // ---- Yjs Sync Protocol ----

    this.socket.on('yjs:sync-step-1', (data: { boardId: string; stateVector: number[]; userId: string }) => {
      const remoteStateVector = new Uint8Array(data.stateVector);
      const missingChanges = getMissingChanges(this.doc, remoteStateVector);

      if (missingChanges.length > 0) {
        this.socket!.emit('yjs:sync-step-2', {
          boardId: this.boardId,
          update: Array.from(missingChanges),
          userId: data.userId,
        });
      }
    });

    this.socket.on('yjs:sync-step-2', (data: { boardId: string; update: number[] }) => {
      const update = new Uint8Array(data.update);
      applyUpdate(this.doc, update);
    });

    this.socket.on('yjs:update', (data: { boardId: string; update: number[]; userId: string }) => {
      const update = new Uint8Array(data.update);
      applyUpdate(this.doc, update);
    });

    // ---- Awareness ----

    this.socket.on('awareness:update', (data: { boardId: string; states: Record<string, AwarenessUserState> }) => {
      for (const [userId, state] of Object.entries(data.states)) {
        if (userId !== this.socket!.id) {
          this.awarenessStates.set(userId, {
            ...state,
            lastActive: Date.now(),
          });
        }
      }
      this.onAwarenessChange?.(new Map(this.awarenessStates));
    });

    this.socket.on('user:presence', (data: any) => {
      if (data.userId !== this.socket!.id) {
        this.awarenessStates.set(data.userId, {
          userId: data.userId,
          name: data.name || 'Anonymous',
          avatarUrl: data.avatarUrl || null,
          color: data.color || '#666666',
          cursor: data.cursor || null,
          selectedElementIds: data.selectedElementIds || [],
          currentTool: data.currentTool || 'select',
          viewport: data.viewport || null,
          lastActive: Date.now(),
        });
        this.onAwarenessChange?.(new Map(this.awarenessStates));
      }
    });

    // ---- Element events (for non-Yjs fallback) ----

    this.socket.on('element:created', (data: { element: any; createdBy: string }) => {
      // Handled by Yjs sync, but can be used as fallback
    });

    this.socket.on('element:updated', (data: { element: any; updatedBy: string }) => {
      // Handled by Yjs sync
    });

    this.socket.on('element:deleted', (data: { elementId: string; deletedBy: string }) => {
      // Handled by Yjs sync
    });

    this.socket.on('error', (data: { message: string; code: string }) => {
      console.error('[YjsProvider] Server error:', data.message, data.code);
    });
  }

  // ---- Local update handler ----

  private handleLocalUpdate = (update: Uint8Array, origin: any): void => {
    // Don't broadcast updates that came from the provider itself
    if (origin === this) return;

    if (this.socket?.connected) {
      this.socket.emit('yjs:update', {
        boardId: this.boardId,
        update: Array.from(update),
      });
    }
  };

  // ---- Awareness ----

  setLocalAwareness(state: Partial<AwarenessUserState>): void {
    this.localAwareness = {
      ...this.localAwareness,
      ...state,
      lastActive: Date.now(),
    } as AwarenessUserState;

    if (this.socket?.connected) {
      this.socket.emit('awareness:update', {
        boardId: this.boardId,
        state: this.localAwareness,
      });
    }
  }

  getAwarenessStates(): Map<string, AwarenessUserState> {
    return new Map(this.awarenessStates);
  }

  // ---- Reconnection ----

  private scheduleReconnect(): void {
    if (this.isDestroyed) return;
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.error('[YjsProvider] Max reconnect attempts reached');
      this.setStatus('error');
      return;
    }

    const delay = this.reconnectDelay * Math.pow(2, this.reconnectAttempts);
    this.reconnectAttempts++;

    console.log(`[YjsProvider] Reconnecting in ${delay}ms (attempt ${this.reconnectAttempts})`);

    this.reconnectTimer = setTimeout(() => {
      this.connect();
    }, delay);
  }

  // ---- Status ----

  private setStatus(status: ConnectionStatus): void {
    if (this.status !== status) {
      this.status = status;
      this.onStatusChange?.(status);
    }
  }

  getStatus(): ConnectionStatus {
    return this.status;
  }

  isConnected(): boolean {
    return this.status === 'connected' || this.status === 'synced';
  }

  isSynced(): boolean {
    return this.status === 'synced';
  }

  // ---- Manual sync ----

  sync(): void {
    if (!this.socket?.connected) return;

    const update = getSyncUpdate(this.doc);
    if (update.length > 0) {
      this.socket.emit('yjs:sync-step-1', {
        boardId: this.boardId,
        stateVector: Array.from(getStateVector(this.doc)),
      });
    }
  }

  // ---- Destroy ----

  destroy(): void {
    this.isDestroyed = true;

    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
    }

    this.doc.off('update', this.handleLocalUpdate);

    if (this.socket) {
      this.socket.emit('board:leave', { boardId: this.boardId });
      this.socket.disconnect();
      this.socket = null;
    }

    this.setStatus('disconnected');
  }
}
