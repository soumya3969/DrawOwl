'use client';

import React from 'react';
import { useCanvasStore } from '@/stores/canvas-store';
import { HexColorPicker } from 'react-colorful';
import { COLORS, FONTS } from '@drawflow/shared';
import { useState } from 'react';

export function PropertiesPanel() {
  const { tool, setToolProperty, selectedElementIds, elements } = useCanvasStore();
  const [showColorPicker, setShowColorPicker] = useState(false);

  const selectedElements = elements.filter((el) => selectedElementIds.includes(el.id));
  const hasSelection = selectedElements.length > 0;

  return (
    <div className="w-64 bg-surface-900 border-l border-surface-700 overflow-y-auto">
      {/* Tool Properties */}
      <div className="p-4 border-b border-surface-700">
        <h3 className="text-xs font-semibold text-surface-400 uppercase tracking-wider mb-3">
          Tool Properties
        </h3>

        {/* Stroke Color */}
        <div className="mb-3">
          <label className="text-xs text-surface-400 mb-1 block">Stroke</label>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowColorPicker(!showColorPicker)}
              className="w-8 h-8 rounded-lg border-2 border-surface-600"
              style={{ backgroundColor: tool.color }}
            />
            <div className="flex flex-wrap gap-1">
              {COLORS.palette.slice(0, 8).map((color) => (
                <button
                  key={color}
                  onClick={() => setToolProperty('color', color)}
                  className="w-5 h-5 rounded border border-surface-600 hover:scale-110 transition-transform"
                  style={{ backgroundColor: color }}
                />
              ))}
            </div>
          </div>
          {showColorPicker && (
            <div className="mt-2">
              <HexColorPicker
                color={tool.color}
                onChange={(c) => setToolProperty('color', c)}
                style={{ width: '100%' }}
              />
            </div>
          )}
        </div>

        {/* Stroke Width */}
        <div className="mb-3">
          <label className="text-xs text-surface-400 mb-1 block">
            Stroke Width: {tool.strokeWidth}px
          </label>
          <input
            type="range"
            min={1}
            max={32}
            value={tool.strokeWidth}
            onChange={(e) => setToolProperty('strokeWidth', parseInt(e.target.value))}
            className="w-full accent-blue-500"
          />
        </div>

        {/* Opacity */}
        <div className="mb-3">
          <label className="text-xs text-surface-400 mb-1 block">
            Opacity: {Math.round(tool.opacity * 100)}%
          </label>
          <input
            type="range"
            min={10}
            max={100}
            value={tool.opacity * 100}
            onChange={(e) => setToolProperty('opacity', parseInt(e.target.value) / 100)}
            className="w-full accent-blue-500"
          />
        </div>

        {/* Stroke Style */}
        <div className="mb-3">
          <label className="text-xs text-surface-400 mb-1 block">Stroke Style</label>
          <div className="flex gap-1">
            {(['solid', 'dashed', 'dotted'] as const).map((style) => (
              <button
                key={style}
                onClick={() => setToolProperty('strokeStyle', style)}
                className={`flex-1 px-2 py-1.5 text-xs rounded-lg border transition-all ${
                  tool.strokeStyle === style
                    ? 'bg-blue-600 border-blue-500 text-white'
                    : 'border-surface-600 text-surface-300 hover:border-surface-500'
                }`}
              >
                {style.charAt(0).toUpperCase() + style.slice(1)}
              </button>
            ))}
          </div>
        </div>

        {/* Fill Color */}
        <div className="mb-3">
          <label className="text-xs text-surface-400 mb-1 block">Fill</label>
          <div className="flex flex-wrap gap-1">
            <button
              onClick={() => setToolProperty('fillColor', 'transparent')}
              className={`w-6 h-6 rounded border-2 ${
                tool.fillColor === 'transparent' ? 'border-blue-500' : 'border-surface-600'
              }`}
              style={{
                background: 'repeating-conic-gradient(#808080 0% 25%, transparent 0% 50%) 50% / 8px 8px',
              }}
            />
            {COLORS.fills.slice(1).map((color, i) => (
              <button
                key={i}
                onClick={() => setToolProperty('fillColor', color)}
                className={`w-6 h-6 rounded border ${
                  tool.fillColor === color ? 'border-blue-500' : 'border-surface-600'
                }`}
                style={{ backgroundColor: color }}
              />
            ))}
          </div>
        </div>

        {/* Font Size (for text tool) */}
        {tool.activeTool === 'text' && (
          <div className="mb-3">
            <label className="text-xs text-surface-400 mb-1 block">
              Font Size: {tool.fontSize}px
            </label>
            <select
              value={tool.fontSize}
              onChange={(e) => setToolProperty('fontSize', parseInt(e.target.value))}
              className="w-full bg-surface-800 border border-surface-600 rounded-lg px-2 py-1.5 text-sm text-white"
            >
              {FONTS.sizes.map((size) => (
                <option key={size} value={size}>{size}px</option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Selection Properties */}
      {hasSelection && (
        <div className="p-4 border-b border-surface-700">
          <h3 className="text-xs font-semibold text-surface-400 uppercase tracking-wider mb-3">
            Selection ({selectedElements.length})
          </h3>
          {selectedElements.map((el) => (
            <div key={el.id} className="mb-2 text-xs text-surface-300">
              <span className="font-medium">{el.name}</span>
              <span className="text-surface-500 ml-1">
                ({Math.round(el.x)}, {Math.round(el.y)})
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Keyboard Shortcuts Help */}
      <div className="p-4">
        <h3 className="text-xs font-semibold text-surface-400 uppercase tracking-wider mb-3">
          Shortcuts
        </h3>
        <div className="space-y-1 text-xs text-surface-500">
          <div className="flex justify-between"><span>Select</span><kbd className="bg-surface-800 px-1 rounded">V</kbd></div>
          <div className="flex justify-between"><span>Pan</span><kbd className="bg-surface-800 px-1 rounded">H</kbd></div>
          <div className="flex justify-between"><span>Rectangle</span><kbd className="bg-surface-800 px-1 rounded">R</kbd></div>
          <div className="flex justify-between"><span>Circle</span><kbd className="bg-surface-800 px-1 rounded">O</kbd></div>
          <div className="flex justify-between"><span>Text</span><kbd className="bg-surface-800 px-1 rounded">T</kbd></div>
          <div className="flex justify-between"><span>Undo</span><kbd className="bg-surface-800 px-1 rounded">⌘Z</kbd></div>
          <div className="flex justify-between"><span>Redo</span><kbd className="bg-surface-800 px-1 rounded">⌘⇧Z</kbd></div>
          <div className="flex justify-between"><span>Duplicate</span><kbd className="bg-surface-800 px-1 rounded">⌘D</kbd></div>
          <div className="flex justify-between"><span>Delete</span><kbd className="bg-surface-800 px-1 rounded">Del</kbd></div>
          <div className="flex justify-between"><span>Zoom</span><kbd className="bg-surface-800 px-1 rounded">⌘+/-</kbd></div>
        </div>
      </div>
    </div>
  );
}
