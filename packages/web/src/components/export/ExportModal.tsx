// ============================================================
// DrawFlow Export Modal
// Export canvas to PNG, JPG, SVG, WEBP, PDF, JSON
// ============================================================

'use client';

import React, { useState, useCallback } from 'react';
import {
  X, Download, Image, FileText, FileCode, Loader2,
  Check, AlertCircle,
} from 'lucide-react';
import { clsx } from 'clsx';
import type { ExportFormat, ExportOptions } from '@drawflow/shared';
import { EXPORT } from '@drawflow/shared';
import { exportCanvas } from '@/lib/canvas/export-engine';
import Konva from 'konva';

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  stage: Konva.Stage | null;
  elements: any[];
  boardTitle?: string;
}

const formatOptions: Array<{
  format: ExportFormat;
  label: string;
  description: string;
  icon: React.ReactNode;
}> = [
  { format: 'png', label: 'PNG', description: 'Best for images with transparency', icon: <Image size={18} /> },
  { format: 'jpg', label: 'JPG', description: 'Smaller file size, no transparency', icon: <Image size={18} /> },
  { format: 'svg', label: 'SVG', description: 'Scalable vector format', icon: <FileText size={18} /> },
  { format: 'webp', label: 'WEBP', description: 'Modern format, smaller size', icon: <Image size={18} /> },
  { format: 'pdf', label: 'PDF', description: 'Document format for printing', icon: <FileText size={18} /> },
  { format: 'json', label: 'JSON', description: 'Import back into DrawFlow', icon: <FileCode size={18} /> },
];

export function ExportModal({
  isOpen,
  onClose,
  stage,
  elements,
  boardTitle = 'Untitled',
}: ExportModalProps) {
  const [selectedFormat, setSelectedFormat] = useState<ExportFormat>('png');
  const [quality, setQuality] = useState(92);
  const [scale, setScale] = useState(2);
  const [transparent, setTransparent] = useState(false);
  const [selectedOnly, setSelectedOnly] = useState(false);
  const [cropToContent, setCropToContent] = useState(false);
  const [backgroundColor, setBackgroundColor] = useState('#ffffff');
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleExport = useCallback(async () => {
    if (!stage) {
      setError('Canvas not ready');
      return;
    }

    setExporting(true);
    setError(null);

    try {
      const options: ExportOptions = {
        format: selectedFormat,
        quality: quality / 100,
        scale,
        backgroundColor,
        transparent,
        selectedOnly,
        padding: 20,
        cropToContent,
        selectedElementIds: [],
      };

      const { data, filename } = await exportCanvas(stage, elements, options);

      // Trigger download
      const { downloadFile } = await import('@/lib/canvas/export-engine');
      downloadFile(data, filename);

      onClose();
    } catch (err: any) {
      setError(err.message || 'Export failed');
    } finally {
      setExporting(false);
    }
  }, [stage, elements, selectedFormat, quality, scale, backgroundColor, transparent, selectedOnly, cropToContent, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" onClick={onClose}>
      <div
        className="bg-surface-800 rounded-xl border border-surface-700 w-[520px] max-h-[80vh] shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-surface-700">
          <div>
            <h2 className="text-lg font-semibold text-white">Export</h2>
            <p className="text-xs text-surface-500 mt-0.5">{boardTitle}</p>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-surface-700 text-surface-400 hover:text-white transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Format selection */}
          <div>
            <label className="text-sm font-medium text-white mb-2 block">Format</label>
            <div className="grid grid-cols-3 gap-2">
              {formatOptions.map((opt) => (
                <button
                  key={opt.format}
                  onClick={() => setSelectedFormat(opt.format)}
                  className={clsx(
                    'flex flex-col items-center gap-1.5 p-3 rounded-lg border transition-all',
                    selectedFormat === opt.format
                      ? 'border-blue-500 bg-blue-600/20 text-blue-400'
                      : 'border-surface-700 text-surface-400 hover:border-surface-600 hover:text-white',
                  )}
                >
                  {opt.icon}
                  <span className="text-xs font-medium">{opt.label}</span>
                </button>
              ))}
            </div>
            <p className="text-[11px] text-surface-500 mt-1.5">
              {formatOptions.find((o) => o.format === selectedFormat)?.description}
            </p>
          </div>

          {/* Image options */}
          {['png', 'jpg', 'webp'].includes(selectedFormat) && (
            <>
              {/* Quality */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-sm font-medium text-white">Quality</label>
                  <span className="text-xs text-surface-400">{quality}%</span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={100}
                  value={quality}
                  onChange={(e) => setQuality(parseInt(e.target.value))}
                  className="w-full accent-blue-500"
                />
              </div>

              {/* Scale */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-sm font-medium text-white">Scale</label>
                  <span className="text-xs text-surface-400">{scale}x</span>
                </div>
                <div className="flex gap-1">
                  {[1, 2, 3, 4].map((s) => (
                    <button
                      key={s}
                      onClick={() => setScale(s)}
                      className={clsx(
                        'flex-1 py-1.5 text-xs font-medium rounded-lg border transition-colors',
                        scale === s
                          ? 'border-blue-500 bg-blue-600/20 text-blue-400'
                          : 'border-surface-700 text-surface-400 hover:border-surface-600',
                      )}
                    >
                      {s}x
                    </button>
                  ))}
                </div>
              </div>

              {/* Transparent background */}
              {(selectedFormat === 'png' || selectedFormat === 'webp') && (
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={transparent}
                    onChange={(e) => setTransparent(e.target.checked)}
                    className="w-4 h-4 rounded border-surface-600 bg-surface-800 text-blue-500 focus:ring-blue-500"
                  />
                  <span className="text-sm text-white">Transparent background</span>
                </label>
              )}

              {/* Background color */}
              {!transparent && (
                <div>
                  <label className="text-sm font-medium text-white mb-1.5 block">Background</label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={backgroundColor}
                      onChange={(e) => setBackgroundColor(e.target.value)}
                      className="w-8 h-8 rounded border border-surface-600 cursor-pointer"
                    />
                    <input
                      type="text"
                      value={backgroundColor}
                      onChange={(e) => setBackgroundColor(e.target.value)}
                      className="flex-1 bg-surface-900 border border-surface-700 rounded-lg px-2 py-1.5 text-sm text-white focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </div>
              )}
            </>
          )}

          {/* Export options */}
          <div className="space-y-2">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={selectedOnly}
                onChange={(e) => setSelectedOnly(e.target.checked)}
                className="w-4 h-4 rounded border-surface-600 bg-surface-800 text-blue-500 focus:ring-blue-500"
              />
              <span className="text-sm text-white">Selected elements only</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={cropToContent}
                onChange={(e) => setCropToContent(e.target.checked)}
                className="w-4 h-4 rounded border-surface-600 bg-surface-800 text-blue-500 focus:ring-blue-500"
              />
              <span className="text-sm text-white">Crop to content</span>
            </label>
          </div>

          {/* Error */}
          {error && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-red-500/10 border border-red-500/30">
              <AlertCircle size={16} className="text-red-400 shrink-0" />
              <span className="text-sm text-red-400">{error}</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-surface-700 flex justify-end gap-2">
          <button
            onClick={onClose}
            className="px-4 py-1.5 text-sm text-surface-400 hover:text-white transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleExport}
            disabled={exporting || !stage}
            className="flex items-center gap-1.5 px-4 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:bg-surface-700 disabled:text-surface-500 text-white text-sm font-medium rounded-lg transition-colors"
          >
            {exporting ? (
              <>
                <Loader2 size={14} className="animate-spin" />
                Exporting...
              </>
            ) : (
              <>
                <Download size={14} />
                Export
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
