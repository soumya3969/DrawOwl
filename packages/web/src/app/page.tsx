'use client';

import React, { useState, useEffect, useCallback } from 'react';
import dynamic from 'next/dynamic';
import { Toolbar } from '@/components/toolbar/Toolbar';
import { PropertiesPanel } from '@/components/properties/PropertiesPanel';
import { LayersPanel } from '@/components/layers/LayersPanel';
import { useCanvasStore } from '@/stores/canvas-store';

// Dynamic import for canvas (Konva requires browser APIs)
const Canvas = dynamic(
  () => import('@/components/canvas/Canvas').then((mod) => mod.Canvas),
  { ssr: false, loading: () => <CanvasLoader /> }
);

function CanvasLoader() {
  return (
    <div className="flex-1 flex items-center justify-center bg-surface-950">
      <div className="text-center">
        <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
        <p className="text-surface-400 text-sm">Loading canvas...</p>
      </div>
    </div>
  );
}

export default function HomePage() {
  const [dimensions, setDimensions] = useState({ width: 1920, height: 1080 });
  const reset = useCanvasStore((s) => s.reset);

  useEffect(() => {
    const updateDimensions = () => {
      setDimensions({
        width: window.innerWidth - 64 - 256, // Subtract sidebar widths
        height: window.innerHeight,
      });
    };

    updateDimensions();
    window.addEventListener('resize', updateDimensions);
    return () => window.removeEventListener('resize', updateDimensions);
  }, []);

  // Initialize with demo content
  useEffect(() => {
    reset();
  }, [reset]);

  return (
    <div className="h-screen w-screen flex flex-col bg-surface-950 overflow-hidden">
      {/* Top Bar */}
      <header className="h-12 bg-surface-900 border-b border-surface-700 flex items-center px-4 justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg flex items-center justify-center">
              <span className="text-white text-xs font-bold">D</span>
            </div>
            <span className="font-semibold text-white">DrawFlow</span>
          </div>
          <span className="text-surface-600">|</span>
          <span className="text-sm text-surface-400">Untitled Board</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex -space-x-2">
            <div className="w-7 h-7 rounded-full bg-blue-500 border-2 border-surface-900 flex items-center justify-center text-[10px] text-white font-medium">
              U1
            </div>
          </div>
          <button className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium rounded-lg transition-colors">
            Share
          </button>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex flex-1 overflow-hidden">
        {/* Layers Panel */}
        <LayersPanel />

        {/* Canvas Area */}
        <div className="flex-1 relative overflow-hidden">
          <Canvas boardId="demo" width={dimensions.width} height={dimensions.height} />
          <Toolbar />
        </div>

        {/* Properties Panel */}
        <PropertiesPanel />
      </div>
    </div>
  );
}
