'use client';

import React from 'react';
import { useCanvasStore } from '@/stores/canvas-store';
import { Eye, EyeOff, Lock, Unlock, Plus, Trash2, GripVertical } from 'lucide-react';
import { clsx } from 'clsx';

export function LayersPanel() {
  const {
    layers, activeLayerId, setActiveLayer,
    toggleLayerVisibility, toggleLayerLock,
    addLayer, removeLayer,
  } = useCanvasStore();

  return (
    <div className="w-56 bg-surface-900 border-r border-surface-700 flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between p-3 border-b border-surface-700">
        <h3 className="text-xs font-semibold text-surface-400 uppercase tracking-wider">
          Layers
        </h3>
        <button
          onClick={() => addLayer()}
          className="p-1 rounded hover:bg-surface-700 text-surface-400 hover:text-white transition-colors"
          title="Add Layer"
        >
          <Plus size={14} />
        </button>
      </div>

      {/* Layer List */}
      <div className="flex-1 overflow-y-auto">
        {[...layers].reverse().map((layer) => (
          <div
            key={layer.id}
            onClick={() => setActiveLayer(layer.id)}
            className={clsx(
              'flex items-center gap-2 px-3 py-2 cursor-pointer border-b border-surface-800 transition-colors',
              activeLayerId === layer.id
                ? 'bg-blue-600/20 border-l-2 border-l-blue-500'
                : 'hover:bg-surface-800 border-l-2 border-l-transparent',
            )}
          >
            <GripVertical size={12} className="text-surface-600 cursor-grab" />

            <button
              onClick={(e) => { e.stopPropagation(); toggleLayerVisibility(layer.id); }}
              className="p-0.5 rounded hover:bg-surface-600 transition-colors"
              title={layer.isVisible ? 'Hide layer' : 'Show layer'}
            >
              {layer.isVisible ? (
                <Eye size={14} className="text-surface-400" />
              ) : (
                <EyeOff size={14} className="text-surface-600" />
              )}
            </button>

            <button
              onClick={(e) => { e.stopPropagation(); toggleLayerLock(layer.id); }}
              className="p-0.5 rounded hover:bg-surface-600 transition-colors"
              title={layer.isLocked ? 'Unlock layer' : 'Lock layer'}
            >
              {layer.isLocked ? (
                <Lock size={14} className="text-amber-400" />
              ) : (
                <Unlock size={14} className="text-surface-600" />
              )}
            </button>

            <span className={clsx(
              'flex-1 text-xs truncate',
              activeLayerId === layer.id ? 'text-white' : 'text-surface-300',
              !layer.isVisible && 'opacity-50',
            )}>
              {layer.name}
            </span>

            <span className="text-[10px] text-surface-600">
              {layer.elementIds.length}
            </span>

            {layers.length > 1 && (
              <button
                onClick={(e) => { e.stopPropagation(); removeLayer(layer.id); }}
                className="p-0.5 rounded hover:bg-red-600/20 text-surface-600 hover:text-red-400 transition-colors"
                title="Delete layer"
              >
                <Trash2 size={12} />
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
