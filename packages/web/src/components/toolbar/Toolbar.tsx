'use client';

import React from 'react';
import { useCanvasStore } from '@/stores/canvas-store';
import type { ToolType } from '@drawflow/shared';
import {
  MousePointer2, Hand, Pencil, Pen, Highlighter, Eraser,
  Square, Circle, Triangle, Diamond, Hexagon, Star,
  Minus, ArrowRight, Type, Image, Frame, StickyNote,
  Undo2, Redo2, ZoomIn, ZoomOut, Grid3X3,
} from 'lucide-react';
import { clsx } from 'lucide-react';

interface ToolItem {
  type: ToolType;
  icon: React.ReactNode;
  label: string;
  shortcut?: string;
}

const tools: ToolItem[] = [
  { type: 'select', icon: <MousePointer2 size={18} />, label: 'Select', shortcut: 'V' },
  { type: 'pan', icon: <Hand size={18} />, label: 'Pan', shortcut: 'H' },
  { type: 'pencil', icon: <Pencil size={18} />, label: 'Pencil', shortcut: 'P' },
  { type: 'pen', icon: <Pen size={18} />, label: 'Pen', shortcut: 'N' },
  { type: 'marker', icon: <Highlighter size={18} />, label: 'Marker', shortcut: 'M' },
  { type: 'highlighter', icon: <Highlighter size={18} />, label: 'Highlighter', shortcut: 'L' },
  { type: 'eraser', icon: <Eraser size={18} />, label: 'Eraser', shortcut: 'E' },
  { type: 'rectangle', icon: <Square size={18} />, label: 'Rectangle', shortcut: 'R' },
  { type: 'circle', icon: <Circle size={18} />, label: 'Circle', shortcut: 'O' },
  { type: 'triangle', icon: <Triangle size={18} />, label: 'Triangle', shortcut: 'G' },
  { type: 'diamond', icon: <Diamond size={18} />, label: 'Diamond', shortcut: 'D' },
  { type: 'hexagon', icon: <Hexagon size={18} />, label: 'Hexagon' },
  { type: 'star', icon: <Star size={18} />, label: 'Star' },
  { type: 'line', icon: <Minus size={18} />, label: 'Line', shortcut: 'L' },
  { type: 'arrow', icon: <ArrowRight size={18} />, label: 'Arrow', shortcut: 'A' },
  { type: 'text', icon: <Type size={18} />, label: 'Text', shortcut: 'T' },
  { type: 'frame', icon: <Frame size={18} />, label: 'Frame', shortcut: 'F' },
  { type: 'sticky-note', icon: <StickyNote size={18} />, label: 'Sticky Note', shortcut: 'S' },
];

export function Toolbar() {
  const { tool, setActiveTool, undo, redo, zoom, toggleGrid, grid, transform, viewport } = useCanvasStore();

  return (
    <div className="absolute top-4 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1 bg-surface-800/95 backdrop-blur-sm rounded-xl px-2 py-1.5 shadow-xl border border-surface-700/50">
      {/* Tools */}
      {tools.map((t) => (
        <button
          key={t.type}
          onClick={() => setActiveTool(t.type)}
          className={clsx(
            'p-2 rounded-lg transition-all duration-150 relative group',
            tool.activeTool === t.type
              ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/30'
              : 'text-surface-300 hover:bg-surface-700 hover:text-white',
          )}
          title={`${t.label}${t.shortcut ? ` (${t.shortcut})` : ''}`}
        >
          {t.icon}
          <span className="absolute -bottom-8 left-1/2 -translate-x-1/2 bg-surface-900 text-white text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none">
            {t.label}
          </span>
        </button>
      ))}

      {/* Divider */}
      <div className="w-px h-6 bg-surface-600 mx-1" />

      {/* Undo / Redo */}
      <button
        onClick={undo}
        className="p-2 rounded-lg text-surface-300 hover:bg-surface-700 hover:text-white transition-all"
        title="Undo (Ctrl+Z)"
      >
        <Undo2 size={18} />
      </button>
      <button
        onClick={redo}
        className="p-2 rounded-lg text-surface-300 hover:bg-surface-700 hover:text-white transition-all"
        title="Redo (Ctrl+Shift+Z)"
      >
        <Redo2 size={18} />
      </button>

      {/* Divider */}
      <div className="w-px h-6 bg-surface-600 mx-1" />

      {/* Zoom */}
      <button
        onClick={() => zoom(0.2, viewport.width / 2, viewport.height / 2)}
        className="p-2 rounded-lg text-surface-300 hover:bg-surface-700 hover:text-white transition-all"
        title="Zoom In"
      >
        <ZoomIn size={18} />
      </button>
      <button
        onClick={() => zoom(-0.2, viewport.width / 2, viewport.height / 2)}
        className="p-2 rounded-lg text-surface-300 hover:bg-surface-700 hover:text-white transition-all"
        title="Zoom Out"
      >
        <ZoomOut size={18} />
      </button>

      {/* Grid */}
      <button
        onClick={toggleGrid}
        className={clsx(
          'p-2 rounded-lg transition-all',
          grid.enabled
            ? 'bg-blue-600/20 text-blue-400'
            : 'text-surface-300 hover:bg-surface-700 hover:text-white',
        )}
        title="Toggle Grid"
      >
        <Grid3X3 size={18} />
      </button>
    </div>
  );
}
