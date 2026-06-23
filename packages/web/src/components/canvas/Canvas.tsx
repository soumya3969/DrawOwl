'use client';

import React, { useRef, useEffect, useCallback, useState, useMemo } from 'react';
import { Stage, Layer, Line, Rect, Circle } from 'react-konva';
import Konva from 'konva';
import { useCanvasStore } from '@/stores/canvas-store';
import { useCanvasInteraction } from '@/hooks/useCanvasInteraction';
import { useKeyboardShortcuts } from '@/hooks/useKeyboardShortcuts';
import { useCollaborationSafe } from '@/lib/collaboration/collaboration-context';
import { useYjsBinding } from '@/hooks/useYjsBinding';
import { LiveCursors, RemoteSelections } from '@/components/collaboration/LiveCursors';
import {
  screenToCanvas, getVisibleBounds, isElementVisible,
  generateGridPoints,
} from '@/lib/canvas/renderer';
import { CANVAS, PERFORMANCE } from '@drawflow/shared';
import type { CanvasElement, Point } from '@drawflow/shared';
import { ShapeRenderer } from './shapes/ShapeRenderer';
import { FreehandRenderer } from './shapes/FreehandRenderer';
import { TextRenderer } from './shapes/TextRenderer';
import { SelectionOverlay } from './overlays/SelectionOverlay';
import { AlignmentGuides } from './overlays/AlignmentGuides';
import { RemoteCursors } from './overlays/RemoteCursors';
import { DrawingPreview } from './overlays/DrawingPreview';

interface CanvasProps {
  boardId: string;
  width: number;
  height: number;
  token?: string;
}

export function Canvas({ boardId, width, height, token = 'demo-token' }: CanvasProps) {
  const stageRef = useRef<Konva.Stage>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Collaboration
  const collab = useCollaborationSafe();
  const collabDoc = collab?.doc ?? null;
  const isSynced = collab?.isSynced ?? false;

  // Bind Yjs doc to Zustand store
  useYjsBinding({ doc: collabDoc, isSynced });

  const {
    elements, layers, selectedElementIds, transform, grid, snap,
    backgroundColor, tool, isDrawing, selectionBox, remoteCursors,
    setViewport, zoom, pan, setIsPanning, setDragStart,
    selectElement, clearSelection, selectInBox, setSelectionBox,
    addElement, updateElement, moveElements, deleteElements,
    duplicateElements, undo, redo, copy, paste, cut,
    pushHistory,
  } = useCanvasStore();

  const [drawingElement, setDrawingElement] = useState<CanvasElement | null>(null);
  const [currentPoints, setCurrentPoints] = useState<Point[]>([]);
  const [alignmentGuides, setAlignmentGuides] = useState<Array<{ type: 'horizontal' | 'vertical'; position: number }>>([]);

  // Update viewport on resize
  useEffect(() => {
    setViewport({ width, height });
  }, [width, height, setViewport]);

  // Broadcast cursor position to collaborators
  const broadcastCursor = useCallback((pointerX: number, pointerY: number) => {
    if (!collab?.isConnected) return;
    const canvasPoint = screenToCanvas(pointerX, pointerY, transform);
    collab.setLocalCursor({
      x: pointerX,
      y: pointerY,
      canvasX: canvasPoint.x,
      canvasY: canvasPoint.y,
    });
  }, [collab, transform]);

  // Broadcast selection changes
  useEffect(() => {
    if (collab?.isConnected) {
      collab.setLocalSelection(selectedElementIds);
    }
  }, [selectedElementIds, collab]);

  // Broadcast tool changes
  useEffect(() => {
    if (collab?.isConnected) {
      collab.setLocalTool(tool.activeTool);
    }
  }, [tool.activeTool, collab]);

  // Broadcast viewport changes
  useEffect(() => {
    if (collab?.isConnected) {
      collab.setLocalViewport({
        x: transform.x,
        y: transform.y,
        scale: transform.scale,
      });
    }
  }, [transform.x, transform.y, transform.scale, collab]);

  // Filter visible elements for performance
  const visibleElements = useMemo(() => {
    const bounds = getVisibleBounds({ x: 0, y: 0, width, height, scale: transform.scale }, transform);
    return elements.filter((el) => {
      const layer = layers.find((l) => l.id === el.layerId);
      return layer?.isVisible && isElementVisible(el, bounds);
    });
  }, [elements, layers, width, height, transform]);

  // Grid rendering
  const gridData = useMemo(() => {
    return generateGridPoints(grid, { x: 0, y: 0, width, height, scale: transform.scale }, transform);
  }, [grid, width, height, transform]);

  // Mouse handlers
  const handleWheel = useCallback((e: Konva.KonvaEventObject<WheelEvent>) => {
    e.evt.preventDefault();
    const stage = stageRef.current;
    if (!stage) return;

    const pointer = stage.getPointerPosition();
    if (!pointer) return;

    const delta = e.evt.deltaY > 0 ? -0.1 : 0.1;
    zoom(delta, pointer.x, pointer.y);
  }, [zoom]);

  const handleMouseDown = useCallback((e: Konva.KonvaEventObject<MouseEvent>) => {
    const stage = stageRef.current;
    if (!stage) return;

    const pointer = stage.getPointerPosition();
    if (!pointer) return;

    const canvasPoint = screenToCanvas(pointer.x, pointer.y, transform);

    // Middle mouse button or space+click for panning
    if (e.evt.button === 1 || (e.evt.button === 0 && tool.activeTool === 'pan')) {
      setIsPanning(true);
      setDragStart(pointer);
      e.evt.preventDefault();
      return;
    }

    // Drawing tools
    if (['pencil', 'pen', 'marker', 'highlighter'].includes(tool.activeTool)) {
      setCurrentPoints([canvasPoint]);
      useCanvasStore.getState().setIsDrawing(true);
      return;
    }

    // Text tool
    if (tool.activeTool === 'text') {
      const id = `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      const element: CanvasElement = {
        id,
        type: 'text',
        name: 'Text',
        x: canvasPoint.x,
        y: canvasPoint.y,
        width: 150,
        height: 30,
        rotation: 0,
        opacity: tool.opacity,
        isLocked: false,
        isVisible: true,
        isDeleted: false,
        layerId: useCanvasStore.getState().activeLayerId,
        groupId: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        createdBy: 'local',
        updatedBy: 'local',
        zIndex: useCanvasStore.getState().elements.length,
        metadata: {},
        text: 'Double click to edit',
        style: {
          color: tool.color,
          fontSize: tool.fontSize,
          fontFamily: tool.fontFamily,
          fontWeight: 400,
          fontStyle: 'normal',
          textAlign: 'left',
          lineHeight: 1.2,
        },
      } as any;
      
      useCanvasStore.getState().addElement(element);
      useCanvasStore.getState().setActiveTool('select');
      useCanvasStore.getState().selectElement(element.id, false);
      return;
    }

    // Shape tools
    if (['rectangle', 'rounded-rectangle', 'circle', 'ellipse', 'triangle', 'diamond', 'hexagon', 'star', 'line', 'arrow'].includes(tool.activeTool)) {
      setDragStart(canvasPoint);
      return;
    }

    // Select tool – check if clicking on empty space
    if (tool.activeTool === 'select') {
      if (e.target === stage) {
        clearSelection();
        setDragStart(pointer);
      }
    }
  }, [tool.activeTool, transform, setIsPanning, setDragStart, clearSelection]);

  const handleMouseMove = useCallback((e: Konva.KonvaEventObject<MouseEvent>) => {
    const stage = stageRef.current;
    if (!stage) return;

    const pointer = stage.getPointerPosition();
    if (!pointer) return;

    // Broadcast cursor to collaborators
    broadcastCursor(pointer.x, pointer.y);

    // Panning
    if (useCanvasStore.getState().isPanning && useCanvasStore.getState().dragStart) {
      const dragStart = useCanvasStore.getState().dragStart!;
      pan(pointer.x - dragStart.x, pointer.y - dragStart.y);
      setDragStart(pointer);
      return;
    }

    const canvasPoint = screenToCanvas(pointer.x, pointer.y, transform);

    // Drawing freehand
    if (isDrawing && currentPoints.length > 0) {
      setCurrentPoints((prev) => [...prev, canvasPoint]);
      return;
    }

    // Drawing shapes
    if (useCanvasStore.getState().dragStart && ['rectangle', 'rounded-rectangle', 'circle', 'ellipse', 'triangle', 'diamond', 'hexagon', 'star', 'line', 'arrow'].includes(tool.activeTool)) {
      const start = useCanvasStore.getState().dragStart!;
      const w = canvasPoint.x - start.x;
      const h = canvasPoint.y - start.y;
      return;
    }

    // Selection box
    if (useCanvasStore.getState().dragStart && tool.activeTool === 'select' && e.target === stage) {
      const start = useCanvasStore.getState().dragStart!;
      const startCanvas = screenToCanvas(start.x, start.y, transform);
      setSelectionBox({
        startX: startCanvas.x,
        startY: startCanvas.y,
        endX: canvasPoint.x,
        endY: canvasPoint.y,
      });
    }
  }, [isDrawing, currentPoints, tool.activeTool, transform, pan, setDragStart, setSelectionBox, broadcastCursor]);

  const handleMouseUp = useCallback(() => {
    const state = useCanvasStore.getState();

    // Finish panning
    if (state.isPanning) {
      setIsPanning(false);
      setDragStart(null);
      return;
    }

    // Finish freehand drawing
    if (isDrawing) {
      if (currentPoints.length > 1) {
        const id = `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        const element: CanvasElement = {
          id,
          type: 'freehand',
          name: 'Drawing',
          x: Math.min(...currentPoints.map((p) => p.x)),
          y: Math.min(...currentPoints.map((p) => p.y)),
          width: Math.max(...currentPoints.map((p) => p.x)) - Math.min(...currentPoints.map((p) => p.x)),
          height: Math.max(...currentPoints.map((p) => p.y)) - Math.min(...currentPoints.map((p) => p.y)),
          rotation: 0,
          opacity: tool.opacity,
          isLocked: false,
          isVisible: true,
          isDeleted: false,
          layerId: state.activeLayerId,
          groupId: null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          createdBy: 'local',
          updatedBy: 'local',
          zIndex: state.elements.length,
          metadata: {},
          points: currentPoints,
          pressures: currentPoints.map(() => 1),
          style: {
            strokeColor: tool.color,
            strokeWidth: tool.strokeWidth,
            opacity: tool.opacity,
            tool: tool.activeTool as any,
          },
          isClosed: false,
          simplifyTolerance: 1.0,
        } as any;

        addElement(element);
      }
      setCurrentPoints([]);
      useCanvasStore.getState().setIsDrawing(false);
      return;
    }

    // Finish shape drawing
    if (state.dragStart && ['rectangle', 'rounded-rectangle', 'circle', 'ellipse', 'triangle', 'diamond', 'hexagon', 'star', 'line', 'arrow'].includes(tool.activeTool)) {
      const start = state.dragStart;
      const stage = stageRef.current;
      if (!stage) return;

      const pointer = stage.getPointerPosition();
      if (!pointer) return;

      const endPoint = screenToCanvas(pointer.x, pointer.y, transform);
      const w = Math.abs(endPoint.x - start.x);
      const h = Math.abs(endPoint.y - start.y);

      if (w > CANVAS.MIN_ELEMENT_SIZE || h > CANVAS.MIN_ELEMENT_SIZE) {
        const id = `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        const element: CanvasElement = {
          id,
          type: tool.activeTool as any,
          name: `${tool.activeTool}`,
          x: Math.min(start.x, endPoint.x),
          y: Math.min(start.y, endPoint.y),
          width: w,
          height: h,
          rotation: 0,
          opacity: tool.opacity,
          isLocked: false,
          isVisible: true,
          isDeleted: false,
          layerId: state.activeLayerId,
          groupId: null,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          createdBy: 'local',
          updatedBy: 'local',
          zIndex: state.elements.length,
          metadata: {},
          style: {
            strokeColor: tool.color,
            strokeWidth: tool.strokeWidth,
            strokeStyle: tool.strokeStyle,
            fillColor: tool.fillColor,
            fillStyle: tool.fillStyle,
            roughness: tool.roughness,
            roundness: tool.roundness,
          },
          cornerRadius: tool.activeTool === 'rounded-rectangle' ? 8 : 0,
        } as any;

        addElement(element);
      }

      setDragStart(null);
      return;
    }

    // Finish selection box
    if (state.selectionBox) {
      const box = state.selectionBox;
      selectInBox({
        minX: Math.min(box.startX, box.endX),
        minY: Math.min(box.startY, box.endY),
        maxX: Math.max(box.startX, box.endX),
        maxY: Math.max(box.startY, box.endY),
      });
      setSelectionBox(null);
      setDragStart(null);
      return;
    }

    setDragStart(null);
  }, [isDrawing, currentPoints, tool, transform, addElement, setIsPanning, setDragStart, setSelectionBox, selectInBox]);

  // Keyboard shortcuts
  useKeyboardShortcuts({
    onUndo: undo,
    onRedo: redo,
    onCopy: copy,
    onPaste: paste,
    onCut: cut,
    onDelete: () => deleteElements(selectedElementIds),
    onDuplicate: () => duplicateElements(selectedElementIds),
    onSelectAll: () => useCanvasStore.getState().selectAll(),
    onEscape: clearSelection,
  });

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full overflow-hidden"
      style={{ backgroundColor }}
    >
      <Stage
        ref={stageRef}
        width={width}
        height={height}
        scaleX={transform.scale}
        scaleY={transform.scale}
        x={transform.x}
        y={transform.y}
        onWheel={handleWheel}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        draggable={false}
        style={{ cursor: tool.activeTool === 'pan' ? 'grab' : 'default' }}
      >
        {/* Grid Layer */}
        <Layer listening={false}>
          {grid.enabled && grid.type === 'dots' && (
            <Line
              points={gridData.points}
              stroke={grid.color}
              strokeWidth={1}
              opacity={grid.opacity / transform.scale}
              listening={false}
            />
          )}
          {grid.enabled && grid.type !== 'dots' && (
            <Line
              points={gridData.points}
              stroke={grid.color}
              strokeWidth={1}
              opacity={grid.opacity / transform.scale}
              listening={false}
            />
          )}
        </Layer>

        {/* Elements Layer */}
        <Layer>
          {visibleElements.map((element) => {
            const isSelected = selectedElementIds.includes(element.id);
            switch (element.type) {
              case 'rectangle':
              case 'rounded-rectangle':
              case 'circle':
              case 'ellipse':
              case 'triangle':
              case 'diamond':
              case 'hexagon':
              case 'star':
                return (
                  <ShapeRenderer
                    key={element.id}
                    element={element}
                    isSelected={isSelected}
                    onSelect={(addToSelection) => selectElement(element.id, addToSelection)}
                    onUpdate={(updates) => updateElement(element.id, updates)}
                  />
                );
              case 'freehand':
                return (
                  <FreehandRenderer
                    key={element.id}
                    element={element as any}
                    isSelected={isSelected}
                    onSelect={(addToSelection) => selectElement(element.id, addToSelection)}
                  />
                );
              case 'text':
              case 'sticky-note':
                return (
                  <TextRenderer
                    key={element.id}
                    element={element as any}
                    isSelected={isSelected}
                    onSelect={(addToSelection) => selectElement(element.id, addToSelection)}
                    onUpdate={(updates) => updateElement(element.id, updates)}
                  />
                );
              case 'line':
              case 'arrow':
              case 'connector':
                return (
                  <ShapeRenderer
                    key={element.id}
                    element={element}
                    isSelected={isSelected}
                    onSelect={(addToSelection) => selectElement(element.id, addToSelection)}
                    onUpdate={(updates) => updateElement(element.id, updates)}
                  />
                );
              default:
                return null;
            }
          })}
        </Layer>

        {/* Remote Selections Layer */}
        <Layer listening={false}>
          <RemoteSelections elements={visibleElements} transform={transform} />
        </Layer>

        {/* Drawing Preview Layer */}
        <Layer listening={false}>
          <DrawingPreview
            tool={tool.activeTool}
            points={currentPoints}
            dragStart={useCanvasStore.getState().dragStart}
            currentPoint={currentPoints[currentPoints.length - 1]}
          />
        </Layer>

        {/* Selection Overlay */}
        <Layer listening={false}>
          <SelectionOverlay
            elements={elements.filter((el) => selectedElementIds.includes(el.id))}
            transform={transform}
          />
        </Layer>

        {/* Alignment Guides */}
        <Layer listening={false}>
          <AlignmentGuides guides={alignmentGuides} transform={transform} />
        </Layer>

        {/* Live Cursors (Yjs-aware) */}
        <Layer listening={false}>
          <LiveCursors transform={transform} />
        </Layer>

        {/* Legacy Remote Cursors (Socket.IO fallback) */}
        <Layer listening={false}>
          <RemoteCursors cursors={remoteCursors} transform={transform} />
        </Layer>
      </Stage>

      {/* HTML Overlay for Text Editing */}
      <div id="drawflow-overlay" className="absolute top-0 left-0 w-full h-full pointer-events-none" />

      {/* Zoom indicator */}
      <div className="absolute bottom-4 right-4 bg-surface-800/80 backdrop-blur-sm text-white px-3 py-1.5 rounded-lg text-xs font-mono">
        {Math.round(transform.scale * 100)}%
      </div>

      {/* Connection status */}
      {collab && (
        <div className="absolute top-4 right-4 flex items-center gap-2">
          <span className={`w-2 h-2 rounded-full ${
            collab.isSynced ? 'bg-green-500' :
            collab.isConnected ? 'bg-yellow-500 animate-pulse' :
            'bg-red-500'
          }`} />
          <span className="text-xs text-surface-400">
            {collab.isSynced ? `${collab.onlineUsers.length} online` :
             collab.isConnected ? 'Connecting...' :
             'Offline'}
          </span>
        </div>
      )}
    </div>
  );
}
