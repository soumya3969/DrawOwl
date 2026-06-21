// ============================================================
// DrawFlow Version History Component
// Timeline of board snapshots with restore and compare
// ============================================================

'use client';

import React, { useState, useCallback } from 'react';
import {
  Clock, RotateCcw, GitCompare, ChevronRight, Check,
  X, Loader2, Eye, History,
} from 'lucide-react';
import { clsx } from 'clsx';

interface Version {
  id: string;
  version: number;
  summary: string;
  createdAt: string;
  createdBy: string;
  snapshot?: any;
}

interface VersionHistoryProps {
  isOpen: boolean;
  onClose: () => void;
  boardId: string;
  currentVersion: number;
  onRestore: (versionId: string) => Promise<void>;
  onPreview: (snapshot: any) => void;
}

// Mock data - replace with API calls
const mockVersions: Version[] = [
  { id: 'v-1', version: 5, summary: 'Version 5', createdAt: '2 minutes ago', createdBy: 'You' },
  { id: 'v-2', version: 4, summary: 'Auto-save v4', createdAt: '15 minutes ago', createdBy: 'System' },
  { id: 'v-3', version: 3, summary: 'Added shapes and text', createdAt: '1 hour ago', createdBy: 'You' },
  { id: 'v-4', version: 2, summary: 'Version 2', createdAt: '3 hours ago', createdBy: 'Alice' },
  { id: 'v-5', version: 1, summary: 'Initial version', createdAt: 'Yesterday', createdBy: 'You' },
];

export function VersionHistory({
  isOpen,
  onClose,
  boardId,
  currentVersion,
  onRestore,
  onPreview,
}: VersionHistoryProps) {
  const [selectedVersion, setSelectedVersion] = useState<string | null>(null);
  const [compareMode, setCompareMode] = useState(false);
  const [compareVersion, setCompareVersion] = useState<string | null>(null);
  const [restoring, setRestoring] = useState(false);
  const [previewing, setPreviewing] = useState(false);

  const handleRestore = useCallback(async (version: Version) => {
    if (!confirm(`Restore to ${version.summary}? Current state will be saved as a new version.`)) {
      return;
    }

    setRestoring(true);
    try {
      await onRestore(version.id);
      onClose();
    } catch (error) {
      console.error('Restore failed:', error);
    } finally {
      setRestoring(false);
    }
  }, [onRestore, onClose]);

  const handlePreview = useCallback((version: Version) => {
    setPreviewing(true);
    onPreview(version.snapshot);
  }, [onPreview]);

  const handleCompare = useCallback(() => {
    if (selectedVersion && compareVersion) {
      // TODO: Fetch comparison data from API
      console.log('Comparing', selectedVersion, 'with', compareVersion);
    }
  }, [selectedVersion, compareVersion]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={onClose}>
      <div
        className="bg-surface-800 rounded-xl border border-surface-700 w-[520px] max-h-[80vh] shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-surface-700">
          <div className="flex items-center gap-2">
            <History size={18} className="text-blue-400" />
            <h2 className="text-lg font-semibold text-white">Version History</h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setCompareMode(!compareMode)}
              className={clsx(
                'flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors',
                compareMode
                  ? 'bg-blue-600/20 text-blue-400 border border-blue-500/50'
                  : 'text-surface-400 hover:text-white hover:bg-surface-700',
              )}
            >
              <GitCompare size={14} />
              Compare
            </button>
            <button
              onClick={onClose}
              className="p-1 rounded-lg hover:bg-surface-700 text-surface-400 hover:text-white transition-colors"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Current version indicator */}
        <div className="px-5 py-3 bg-blue-600/10 border-b border-surface-700">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-blue-400" />
            <span className="text-sm text-blue-400 font-medium">
              Current: Version {currentVersion}
            </span>
          </div>
        </div>

        {/* Version list */}
        <div className="flex-1 overflow-y-auto">
          {mockVersions.map((version, index) => (
            <div
              key={version.id}
              className={clsx(
                'relative px-5 py-3 border-b border-surface-700/50 transition-colors cursor-pointer',
                selectedVersion === version.id
                  ? 'bg-blue-600/10'
                  : 'hover:bg-surface-700/50',
                index === 0 && 'opacity-50', // Current version is dimmed
              )}
              onClick={() => {
                if (compareMode) {
                  setCompareVersion(version.id);
                } else {
                  setSelectedVersion(
                    selectedVersion === version.id ? null : version.id,
                  );
                }
              }}
            >
              {/* Timeline line */}
              {index < mockVersions.length - 1 && (
                <div className="absolute left-[2.15rem] top-[2.75rem] bottom-0 w-px bg-surface-700" />
              )}

              <div className="flex items-start gap-3">
                {/* Timeline dot */}
                <div className={clsx(
                  'w-3 h-3 rounded-full border-2 mt-1 shrink-0 relative z-10',
                  index === 0
                    ? 'bg-blue-500 border-blue-400'
                    : selectedVersion === version.id
                    ? 'bg-blue-500 border-blue-400'
                    : 'bg-surface-800 border-surface-600',
                )} />

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-white">{version.summary}</p>
                    <span className="text-[10px] text-surface-500">v{version.version}</span>
                  </div>
                  <div className="flex items-center gap-2 mt-0.5">
                    <Clock size={10} className="text-surface-500" />
                    <span className="text-[11px] text-surface-500">{version.createdAt}</span>
                    <span className="text-[11px] text-surface-600">by {version.createdBy}</span>
                  </div>
                </div>
              </div>

              {/* Actions for selected version */}
              {selectedVersion === version.id && !compareMode && index > 0 && (
                <div className="flex items-center gap-2 mt-2 ml-6">
                  <button
                    onClick={(e) => { e.stopPropagation(); handlePreview(version); }}
                    className="flex items-center gap-1 px-2 py-1 rounded text-xs text-surface-400 hover:text-white hover:bg-surface-700 transition-colors"
                  >
                    <Eye size={12} />
                    Preview
                  </button>
                  <button
                    onClick={(e) => { e.stopPropagation(); handleRestore(version); }}
                    disabled={restoring}
                    className="flex items-center gap-1 px-2 py-1 rounded text-xs text-blue-400 hover:text-blue-300 hover:bg-blue-600/20 transition-colors"
                  >
                    {restoring ? (
                      <Loader2 size={12} className="animate-spin" />
                    ) : (
                      <RotateCcw size={12} />
                    )}
                    Restore
                  </button>
                </div>
              )}

              {/* Compare selection */}
              {compareMode && (
                <div className="ml-6 mt-1">
                  <span className={clsx(
                    'text-[11px] px-1.5 py-0.5 rounded',
                    compareVersion === version.id
                      ? 'bg-blue-600/20 text-blue-400'
                      : 'text-surface-500',
                  )}>
                    {compareVersion === version.id ? '✓ Comparing' : 'Click to compare'}
                  </span>
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Compare footer */}
        {compareMode && selectedVersion && compareVersion && (
          <div className="px-5 py-3 border-t border-surface-700 flex items-center justify-between">
            <span className="text-xs text-surface-400">
              Comparing versions
            </span>
            <button
              onClick={handleCompare}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium rounded-lg transition-colors"
            >
              <GitCompare size={14} />
              Show Diff
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
