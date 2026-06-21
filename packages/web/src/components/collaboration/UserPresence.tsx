// ============================================================
// DrawFlow User Presence Component
// Shows online users, connection status, and active editors
// ============================================================

'use client';

import React from 'react';
import { useCollaborationSafe } from '@/lib/collaboration/collaboration-context';
import { Wifi, WifiOff, Users, Crown, Edit3, Eye, MessageCircle } from 'lucide-react';
import { clsx } from 'clsx';

function ConnectionDot({ status }: { status: string }) {
  return (
    <span
      className={clsx(
        'w-2 h-2 rounded-full inline-block',
        status === 'synced' && 'bg-green-500 animate-pulse',
        status === 'connected' && 'bg-yellow-500',
        status === 'connecting' && 'bg-yellow-500 animate-pulse',
        status === 'disconnected' && 'bg-red-500',
        status === 'error' && 'bg-red-500',
      )}
    />
  );
}

function RoleBadge({ role }: { role: string }) {
  const config = {
    owner: { icon: Crown, label: 'Owner', className: 'bg-amber-500/20 text-amber-400' },
    editor: { icon: Edit3, label: 'Editor', className: 'bg-blue-500/20 text-blue-400' },
    viewer: { icon: Eye, label: 'Viewer', className: 'bg-surface-500/20 text-surface-400' },
    commenter: { icon: MessageCircle, label: 'Commenter', className: 'bg-purple-500/20 text-purple-400' },
  }[role] || { icon: Eye, label: role, className: 'bg-surface-500/20 text-surface-400' };

  const Icon = config.icon;

  return (
    <span className={clsx('inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium', config.className)}>
      <Icon size={10} />
      {config.label}
    </span>
  );
}

export function UserPresenceBar() {
  const collab = useCollaborationSafe();

  if (!collab) {
    return (
      <div className="flex items-center gap-2 text-xs text-surface-500">
        <WifiOff size={14} />
        <span>Offline</span>
      </div>
    );
  }

  const { status, isSynced, onlineUsers } = collab;

  return (
    <div className="flex items-center gap-3">
      {/* Connection status */}
      <div className="flex items-center gap-1.5 text-xs">
        <ConnectionDot status={status} />
        <span className={clsx(
          'text-surface-400',
          isSynced && 'text-green-400',
          status === 'error' && 'text-red-400',
        )}>
          {status === 'synced' ? 'Live' : status === 'connecting' ? 'Connecting...' : status === 'error' ? 'Error' : 'Offline'}
        </span>
      </div>

      {/* Online users */}
      {onlineUsers.length > 0 && (
        <div className="flex items-center gap-1.5">
          <Users size={14} className="text-surface-500" />
          <div className="flex -space-x-1.5">
            {onlineUsers.slice(0, 5).map((user) => (
              <div
                key={user.userId}
                className="w-6 h-6 rounded-full border-2 border-surface-900 flex items-center justify-center text-[9px] font-bold text-white"
                style={{ backgroundColor: user.color }}
                title={user.name}
              >
                {user.name.charAt(0).toUpperCase()}
              </div>
            ))}
            {onlineUsers.length > 5 && (
              <div className="w-6 h-6 rounded-full border-2 border-surface-900 bg-surface-700 flex items-center justify-center text-[9px] font-bold text-surface-300">
                +{onlineUsers.length - 5}
              </div>
            )}
          </div>
          <span className="text-[10px] text-surface-500">
            {onlineUsers.length} online
          </span>
        </div>
      )}
    </div>
  );
}

export function UserPresenceList() {
  const collab = useCollaborationSafe();

  if (!collab || collab.onlineUsers.length === 0) {
    return (
      <div className="p-4 text-center text-sm text-surface-500">
        No other users online
      </div>
    );
  }

  return (
    <div className="p-2 space-y-1">
      {collab.onlineUsers.map((user) => (
        <div
          key={user.userId}
          className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-surface-800 transition-colors"
        >
          <div
            className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold text-white shrink-0"
            style={{ backgroundColor: user.color }}
          >
            {user.name.charAt(0).toUpperCase()}
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-xs text-white truncate">{user.name}</div>
            <div className="text-[10px] text-surface-500">Active now</div>
          </div>
          <div className="w-2 h-2 rounded-full bg-green-500" />
        </div>
      ))}
    </div>
  );
}

export function ConnectionStatusBar() {
  const collab = useCollaborationSafe();

  if (!collab || collab.isSynced) return null;

  return (
    <div className={clsx(
      'fixed bottom-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 px-4 py-2 rounded-lg shadow-lg text-xs font-medium',
      collab.status === 'connecting' && 'bg-yellow-600 text-white',
      collab.status === 'error' && 'bg-red-600 text-white',
      collab.status === 'disconnected' && 'bg-surface-700 text-surface-300',
    )}>
      {collab.status === 'connecting' && (
        <>
          <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
          Connecting to collaboration server...
        </>
      )}
      {collab.status === 'error' && (
        <>
          <WifiOff size={14} />
          Connection failed.
          <button
            onClick={collab.reconnect}
            className="ml-2 px-2 py-0.5 bg-white/20 rounded hover:bg-white/30 transition-colors"
          >
            Retry
          </button>
        </>
      )}
      {collab.status === 'disconnected' && (
        <>
          <WifiOff size={14} />
          Disconnected. Changes saved locally.
          <button
            onClick={collab.reconnect}
            className="ml-2 px-2 py-0.5 bg-white/20 rounded hover:bg-white/30 transition-colors"
          >
            Reconnect
          </button>
        </>
      )}
    </div>
  );
}
