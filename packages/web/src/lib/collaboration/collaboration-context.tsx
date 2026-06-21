// ============================================================
// DrawFlow Collaboration Context
// Provides Yjs doc, provider, and awareness to the component tree
// ============================================================

'use client';

import React, {
  createContext, useContext, useState, useEffect, useRef,
  useCallback, useMemo,
} from 'react';
import * as Y from 'yjs';
import { SocketIOProvider, ConnectionStatus } from './socketio-provider';
import { createBoardDoc } from './yjs-doc-manager';
import type { AwarenessUserState } from './yjs-doc-manager';
import { useCanvasStore } from '@/stores/canvas-store';

interface CollaborationContextValue {
  doc: Y.Doc | null;
  provider: SocketIOProvider | null;
  status: ConnectionStatus;
  isConnected: boolean;
  isSynced: boolean;
  awarenessStates: Map<string, AwarenessUserState>;
  onlineUsers: Array<{ userId: string; name: string; color: string; avatarUrl: string | null }>;
  setLocalCursor: (cursor: { x: number; y: number; canvasX: number; canvasY: number } | null) => void;
  setLocalSelection: (elementIds: string[]) => void;
  setLocalTool: (tool: string) => void;
  setLocalViewport: (viewport: { x: number; y: number; scale: number }) => void;
  reconnect: () => void;
}

const CollaborationContext = createContext<CollaborationContextValue | null>(null);

export function useCollaboration(): CollaborationContextValue {
  const ctx = useContext(CollaborationContext);
  if (!ctx) {
    throw new Error('useCollaboration must be used within CollaborationProvider');
  }
  return ctx;
}

// Safe hook that doesn't throw (for optional collaboration)
export function useCollaborationSafe(): CollaborationContextValue | null {
  return useContext(CollaborationContext);
}

interface CollaborationProviderProps {
  boardId: string;
  token: string;
  socketUrl: string;
  userName?: string;
  userColor?: string;
  children: React.ReactNode;
}

export function CollaborationProvider({
  boardId,
  token,
  socketUrl,
  userName = 'Anonymous',
  userColor = '#3b82f6',
  children,
}: CollaborationProviderProps) {
  const [doc, setDoc] = useState<Y.Doc | null>(null);
  const [provider, setProvider] = useState<SocketIOProvider | null>(null);
  const [status, setStatus] = useState<ConnectionStatus>('disconnected');
  const [awarenessStates, setAwarenessStates] = useState<Map<string, AwarenessUserState>>(new Map());

  const providerRef = useRef<SocketIOProvider | null>(null);

  // Initialize Yjs document
  useEffect(() => {
    const ydoc = createBoardDoc();
    setDoc(ydoc);

    return () => {
      ydoc.destroy();
    };
  }, [boardId]);

  // Initialize provider
  useEffect(() => {
    if (!doc) return;

    const socketUrlResolved = socketUrl || process.env.NEXT_PUBLIC_WS_URL || 'http://localhost:4000';

    const yProvider = new SocketIOProvider(doc, {
      boardId,
      token,
      socketUrl: socketUrlResolved,
      onStatusChange: (newStatus) => {
        setStatus(newStatus);
      },
      onAwarenessChange: (states) => {
        setAwarenessStates(new Map(states));
      },
      onSync: (isSynced) => {
        if (isSynced) {
          setStatus('synced');
        }
      },
    });

    providerRef.current = yProvider;
    setProvider(yProvider);

    return () => {
      yProvider.destroy();
      providerRef.current = null;
      setProvider(null);
    };
  }, [doc, boardId, token, socketUrl]);

  // Set initial awareness
  useEffect(() => {
    if (!provider || status !== 'synced') return;

    provider.setLocalAwareness({
      userId: provider['socket']?.id || 'local',
      name: userName,
      avatarUrl: null,
      color: userColor,
      cursor: null,
      selectedElementIds: [],
      currentTool: useCanvasStore.getState().tool.activeTool,
      viewport: null,
      lastActive: Date.now(),
    });
  }, [provider, status, userName, userColor]);

  // Awareness update helpers
  const setLocalCursor = useCallback((cursor: { x: number; y: number; canvasX: number; canvasY: number } | null) => {
    providerRef.current?.setLocalAwareness({ cursor });
  }, []);

  const setLocalSelection = useCallback((elementIds: string[]) => {
    providerRef.current?.setLocalAwareness({ selectedElementIds: elementIds });
  }, []);

  const setLocalTool = useCallback((tool: string) => {
    providerRef.current?.setLocalAwareness({ currentTool: tool });
  }, []);

  const setLocalViewport = useCallback((viewport: { x: number; y: number; scale: number }) => {
    providerRef.current?.setLocalAwareness({ viewport });
  }, []);

  const reconnect = useCallback(() => {
    providerRef.current?.destroy();
    if (!doc) return;

    const socketUrlResolved = socketUrl || process.env.NEXT_PUBLIC_WS_URL || 'http://localhost:4000';
    const yProvider = new SocketIOProvider(doc, {
      boardId,
      token,
      socketUrl: socketUrlResolved,
      onStatusChange: setStatus,
      onAwarenessChange: setAwarenessStates,
      onSync: (isSynced) => { if (isSynced) setStatus('synced'); },
    });
    providerRef.current = yProvider;
    setProvider(yProvider);
  }, [doc, boardId, token, socketUrl]);

  // Derive online users from awareness states
  const onlineUsers = useMemo(() => {
    const users: Array<{ userId: string; name: string; color: string; avatarUrl: string | null }> = [];
    awarenessStates.forEach((state) => {
      users.push({
        userId: state.userId,
        name: state.name,
        color: state.color,
        avatarUrl: state.avatarUrl,
      });
    });
    return users;
  }, [awarenessStates]);

  const value: CollaborationContextValue = {
    doc,
    provider,
    status,
    isConnected: status === 'connected' || status === 'synced',
    isSynced: status === 'synced',
    awarenessStates,
    onlineUsers,
    setLocalCursor,
    setLocalSelection,
    setLocalTool,
    setLocalViewport,
    reconnect,
  };

  return (
    <CollaborationContext.Provider value={value}>
      {children}
    </CollaborationContext.Provider>
  );
}
