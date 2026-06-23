import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import type {
  CanvasElement, CanvasState, Layer, ToolType,
  DrawingToolState, Point, CanvasViewport, HistoryEntry,
  AlignmentType,
} from '@drawflow/shared';
import { CANVAS, DRAWING, COLORS, PERFORMANCE } from '@drawflow/shared';
import { generateId, snapToGrid, getBounds, boundsOverlap, clamp } from '@drawflow/shared';

// ============================================================
// DrawFlow Canvas Store – Core state management
// ============================================================

interface CanvasStore extends CanvasState {
  // Tool state
  tool: DrawingToolState;

  // History
  history: HistoryEntry[];
  historyIndex: number;

  // Interaction state
  isDrawing: boolean;
  isPanning: boolean;
  isSelecting: boolean;
  selectionBox: { startX: number; startY: number; endX: number; endY: number } | null;
  dragStart: Point | null;
  clipboard: CanvasElement[];

  // Collaboration
  remoteCursors: Map<string, { x: number; y: number; color: string; name: string }>;
  onlineUsers: Map<string, { id: string; name: string; color: string; avatarUrl: string | null }>;

  // Actions
  setActiveTool: (tool: ToolType) => void;
  setToolProperty: (key: keyof DrawingToolState, value: any) => void;
  setViewport: (viewport: Partial<CanvasViewport>) => void;
  setTransform: (x: number, y: number, scale: number) => void;
  zoom: (delta: number, centerX: number, centerY: number) => void;
  pan: (dx: number, dy: number) => void;
  resetView: () => void;
  fitToScreen: () => void;

  // Element CRUD
  addElement: (element: CanvasElement) => void;
  updateElement: (id: string, updates: Partial<CanvasElement>) => void;
  deleteElements: (ids: string[]) => void;
  duplicateElements: (ids: string[]) => void;
  moveElements: (ids: string[], dx: number, dy: number) => void;
  setElements: (elements: CanvasElement[]) => void;

  // Selection
  selectElement: (id: string, addToSelection?: boolean) => void;
  selectAll: () => void;
  clearSelection: () => void;
  selectInBox: (box: { minX: number; minY: number; maxX: number; maxY: number }) => void;

  // Layers
  addLayer: (name?: string) => void;
  removeLayer: (id: string) => void;
  updateLayer: (id: string, updates: Partial<Layer>) => void;
  setActiveLayer: (id: string) => void;
  toggleLayerVisibility: (id: string) => void;
  toggleLayerLock: (id: string) => void;
  reorderLayers: (layerIds: string[]) => void;

  // Grouping
  groupElements: (ids: string[]) => void;
  ungroupElements: (groupId: string) => void;

  // Alignment
  alignElements: (type: AlignmentType) => void;

  // Undo / Redo
  undo: () => void;
  redo: () => void;
  pushHistory: (action: string) => void;

  // Clipboard
  copy: () => void;
  paste: () => void;
  cut: () => void;

  // Interaction
  setIsDrawing: (v: boolean) => void;
  setIsPanning: (v: boolean) => void;
  setIsSelecting: (v: boolean) => void;
  setSelectionBox: (box: CanvasStore['selectionBox']) => void;
  setDragStart: (p: Point | null) => void;

  // Grid & Snap
  toggleGrid: () => void;
  toggleSnap: () => void;
  setGridSize: (size: number) => void;

  // Collaboration
  setRemoteCursor: (userId: string, cursor: { x: number; y: number; color: string; name: string }) => void;
  removeRemoteCursor: (userId: string) => void;
  setOnlineUsers: (users: Map<string, { id: string; name: string; color: string; avatarUrl: string | null }>) => void;

  // Reset
  reset: () => void;
}

const defaultToolState: DrawingToolState = {
  activeTool: 'select',
  color: '#000000',
  strokeWidth: DRAWING.DEFAULT_STROKE_WIDTH,
  opacity: DRAWING.DEFAULT_OPACITY,
  strokeStyle: 'solid',
  fillColor: 'transparent',
  fillStyle: 'none',
  fontFamily: 'inter',
  fontSize: 16,
  roughness: 0,
  roundness: 0,
};

const defaultViewport: CanvasViewport = {
  x: 0,
  y: 0,
  width: typeof window !== 'undefined' ? window.innerWidth : 1920,
  height: typeof window !== 'undefined' ? window.innerHeight : 1080,
  scale: 1,
};

const initialState: CanvasState = {
  elements: [],
  layers: [
    {
      id: 'default-layer',
      name: 'Layer 1',
      isVisible: true,
      isLocked: false,
      zIndex: 0,
      elementIds: [],
      parentId: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    },
  ],
  selectedElementIds: [],
  activeLayerId: 'default-layer',
  transform: { x: 0, y: 0, scale: 1, rotation: 0 },
  viewport: defaultViewport,
  grid: {
    enabled: true,
    type: 'dots',
    size: CANVAS.GRID_SIZE,
    color: CANVAS.GRID_COLOR,
    opacity: CANVAS.GRID_OPACITY,
    snap: false,
    snapThreshold: CANVAS.SNAP_THRESHOLD,
  },
  snap: {
    enabled: true,
    snapToGrid: false,
    snapToObjects: true,
    snapToGuides: true,
    threshold: CANVAS.SNAP_THRESHOLD,
  },
  backgroundColor: CANVAS.DEFAULT_BACKGROUND_COLOR,
};

export const useCanvasStore = create<CanvasStore>()(
  subscribeWithSelector((set, get) => ({
    // State
    ...initialState,
    tool: { ...defaultToolState },
    history: [],
    historyIndex: -1,
    isDrawing: false,
    isPanning: false,
    isSelecting: false,
    selectionBox: null,
    dragStart: null,
    clipboard: [],
    remoteCursors: new Map(),
    onlineUsers: new Map(),

    // ---- Tool Actions ----
    setActiveTool: (tool) => set((s) => ({ tool: { ...s.tool, activeTool: tool }, selectedElementIds: [] })),
    setToolProperty: (key, value) => set((s) => ({ tool: { ...s.tool, [key]: value } })),

    // ---- Viewport Actions ----
    setViewport: (viewport) => set((s) => ({ viewport: { ...s.viewport, ...viewport } })),
    setTransform: (x, y, scale) => set({ transform: { x, y, scale, rotation: 0 } }),

    zoom: (delta, centerX, centerY) => {
      set((s) => {
        const newScale = clamp(s.transform.scale * (1 + delta * 0.1), CANVAS.MIN_SCALE, CANVAS.MAX_SCALE);
        const scaleFactor = newScale / s.transform.scale;
        return {
          transform: {
            ...s.transform,
            scale: newScale,
            x: centerX - (centerX - s.transform.x) * scaleFactor,
            y: centerY - (centerY - s.transform.y) * scaleFactor,
          },
        };
      });
    },

    pan: (dx, dy) => set((s) => ({
      transform: { ...s.transform, x: s.transform.x + dx, y: s.transform.y + dy },
    })),

    resetView: () => set({ transform: { x: 0, y: 0, scale: 1, rotation: 0 } }),

    fitToScreen: () => {
      const { elements, viewport } = get();
      if (elements.length === 0) {
        set({ transform: { x: 0, y: 0, scale: 1, rotation: 0 } });
        return;
      }
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (const el of elements) {
        const b = getBounds(el);
        minX = Math.min(minX, b.minX);
        minY = Math.min(minY, b.minY);
        maxX = Math.max(maxX, b.maxX);
        maxY = Math.max(maxY, b.maxY);
      }
      const contentW = maxX - minX;
      const contentH = maxY - minY;
      const scale = Math.min(
        (viewport.width - 100) / contentW,
        (viewport.height - 100) / contentH,
        1,
      );
      const x = (viewport.width - contentW * scale) / 2 - minX * scale;
      const y = (viewport.height - contentH * scale) / 2 - minY * scale;
      set({ transform: { x, y, scale, rotation: 0 } });
    },

    // ---- Element CRUD ----
    addElement: (element) => {
      set((s) => ({
        elements: [...s.elements, element],
        layers: s.layers.map((l) =>
          l.id === s.activeLayerId
            ? { ...l, elementIds: [...l.elementIds, element.id], updatedAt: new Date().toISOString() }
            : l,
        ),
      }));
      get().pushHistory('add-element');
    },

    updateElement: (id, updates) => {
      set((s) => ({
        elements: s.elements.map((el) =>
          el.id === id ? { ...el, ...updates, updatedAt: new Date().toISOString() } as CanvasElement : el,
        ),
      }));
    },

    deleteElements: (ids) => {
      const idSet = new Set(ids);
      set((s) => ({
        elements: s.elements.filter((el) => !idSet.has(el.id)),
        selectedElementIds: s.selectedElementIds.filter((id) => !idSet.has(id)),
        layers: s.layers.map((l) => ({
          ...l,
          elementIds: l.elementIds.filter((eid) => !idSet.has(eid)),
        })),
      }));
      get().pushHistory('delete-elements');
    },

    duplicateElements: (ids) => {
      const idSet = new Set(ids);
      const toDuplicate = get().elements.filter((el) => idSet.has(el.id));
      const newElements = toDuplicate.map((el) => ({
        ...el,
        id: generateId(),
        name: `${el.name} (copy)`,
        x: el.x + 20,
        y: el.y + 20,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }));
      set((s) => ({
        elements: [...s.elements, ...newElements],
        selectedElementIds: newElements.map((el) => el.id),
      }));
      get().pushHistory('duplicate-elements');
    },

    moveElements: (ids, dx, dy) => {
      const idSet = new Set(ids);
      set((s) => ({
        elements: s.elements.map((el) =>
          idSet.has(el.id) ? { ...el, x: el.x + dx, y: el.y + dy, updatedAt: new Date().toISOString() } : el,
        ),
      }));
    },

    setElements: (elements) => set({ elements }),

    // ---- Selection ----
    selectElement: (id, addToSelection) => {
      set((s) => ({
        selectedElementIds: addToSelection
          ? s.selectedElementIds.includes(id)
            ? s.selectedElementIds.filter((i) => i !== id)
            : [...s.selectedElementIds, id]
          : [id],
      }));
    },

    selectAll: () => {
      const visibleElementIds = get().elements
        .filter((el) => {
          const layer = get().layers.find((l) => l.id === el.layerId);
          return layer?.isVisible && !layer?.isLocked && !el.isDeleted;
        })
        .map((el) => el.id);
      set({ selectedElementIds: visibleElementIds });
    },

    clearSelection: () => set({ selectedElementIds: [] }),

    selectInBox: (box) => {
      const selectedIds = get().elements
        .filter((el) => {
          const elBounds = getBounds(el);
          return boundsOverlap(elBounds, box);
        })
        .map((el) => el.id);
      set({ selectedElementIds: selectedIds });
    },

    // ---- Layers ----
    addLayer: (name) => {
      const id = generateId();
      const layer: Layer = {
        id,
        name: name || `Layer ${get().layers.length + 1}`,
        isVisible: true,
        isLocked: false,
        zIndex: get().layers.length,
        elementIds: [],
        parentId: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      set((s) => ({ layers: [...s.layers, layer], activeLayerId: id }));
    },

    removeLayer: (id) => {
      if (get().layers.length <= 1) return;
      set((s) => ({
        layers: s.layers.filter((l) => l.id !== id),
        elements: s.elements.filter((el) => el.layerId !== id),
        activeLayerId: s.activeLayerId === id ? s.layers[0].id : s.activeLayerId,
      }));
    },

    updateLayer: (id, updates) => {
      set((s) => ({
        layers: s.layers.map((l) => (l.id === id ? { ...l, ...updates } : l)),
      }));
    },

    setActiveLayer: (id) => set({ activeLayerId: id }),

    toggleLayerVisibility: (id) => {
      set((s) => ({
        layers: s.layers.map((l) =>
          l.id === id ? { ...l, isVisible: !l.isVisible } : l,
        ),
      }));
    },

    toggleLayerLock: (id) => {
      set((s) => ({
        layers: s.layers.map((l) =>
          l.id === id ? { ...l, isLocked: !l.isLocked } : l,
        ),
      }));
    },

    reorderLayers: (layerIds) => {
      set((s) => ({
        layers: layerIds
          .map((id, index) => {
            const layer = s.layers.find((l) => l.id === id);
            return layer ? { ...layer, zIndex: index } : null;
          })
          .filter(Boolean) as Layer[],
      }));
    },

    // ---- Grouping ----
    groupElements: (ids) => {
      const elements = get().elements.filter((el) => ids.includes(el.id));
      if (elements.length < 2) return;

      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (const el of elements) {
        const b = getBounds(el);
        minX = Math.min(minX, b.minX);
        minY = Math.min(minY, b.minY);
        maxX = Math.max(maxX, b.maxX);
        maxY = Math.max(maxY, b.maxY);
      }

      const groupId = generateId();
      const group: CanvasElement = {
        id: groupId,
        type: 'group',
        name: 'Group',
        x: minX,
        y: minY,
        width: maxX - minX,
        height: maxY - minY,
        rotation: 0,
        opacity: 1,
        isLocked: false,
        isVisible: true,
        isDeleted: false,
        layerId: get().activeLayerId,
        groupId: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        createdBy: 'local',
        updatedBy: 'local',
        zIndex: 0,
        metadata: {},
        childrenIds: ids,
        expanded: true,
      } as any;

      set((s) => ({
        elements: [
          ...s.elements.map((el) =>
            ids.includes(el.id) ? { ...el, groupId: groupId } : el,
          ),
          group,
        ],
        selectedElementIds: [groupId],
      }));
      get().pushHistory('group-elements');
    },

    ungroupElements: (groupId) => {
      const group = get().elements.find((el) => el.id === groupId);
      if (!group || group.type !== 'group') return;

      const childIds = (group as any).childrenIds as string[];
      set((s) => ({
        elements: s.elements
          .filter((el) => el.id !== groupId)
          .map((el) =>
            childIds.includes(el.id) ? { ...el, groupId: null } : el,
          ),
        selectedElementIds: childIds,
      }));
      get().pushHistory('ungroup-elements');
    },

    // ---- Alignment ----
    alignElements: (type) => {
      const { selectedElementIds, elements } = get();
      if (selectedElementIds.length < 2) return;

      const selected = elements.filter((el) => selectedElementIds.includes(el.id));
      const bounds = selected.map(getBounds);
      const overallMinX = Math.min(...bounds.map((b) => b.minX));
      const overallMaxX = Math.max(...bounds.map((b) => b.maxX));
      const overallMinY = Math.min(...bounds.map((b) => b.minY));
      const overallMaxY = Math.max(...bounds.map((b) => b.maxY));
      const centerX = (overallMinX + overallMaxX) / 2;
      const centerY = (overallMinY + overallMaxY) / 2;

      set((s) => ({
        elements: s.elements.map((el) => {
          if (!selectedElementIds.includes(el.id)) return el;
          const b = getBounds(el);
          switch (type) {
            case 'align-left': return { ...el, x: overallMinX };
            case 'align-center-h': return { ...el, x: centerX - (b.maxX - b.minX) / 2 };
            case 'align-right': return { ...el, x: overallMaxX - (b.maxX - b.minX) };
            case 'align-top': return { ...el, y: overallMinY };
            case 'align-center-v': return { ...el, y: centerY - (b.maxY - b.minY) / 2 };
            case 'align-bottom': return { ...el, y: overallMaxY - (b.maxY - b.minY) };
            default: return el;
          }
        }),
      }));
    },

    // ---- Undo / Redo ----
    pushHistory: (action) => {
      set((s) => {
        const entry: HistoryEntry = {
          id: generateId(),
          timestamp: new Date().toISOString(),
          userId: 'local',
          action,
          snapshot: {
            elements: [...s.elements],
            layers: [...s.layers],
            selectedElementIds: [...s.selectedElementIds],
            activeLayerId: s.activeLayerId,
            transform: { ...s.transform },
            viewport: { ...s.viewport },
            grid: { ...s.grid },
            snap: { ...s.snap },
            backgroundColor: s.backgroundColor,
          },
          elementIds: s.selectedElementIds,
        };

        const newHistory = s.history.slice(0, s.historyIndex + 1);
        newHistory.push(entry);

        // Limit history to 100 entries
        if (newHistory.length > 100) newHistory.shift();

        return { history: newHistory, historyIndex: newHistory.length - 1 };
      });
    },

    undo: () => {
      const { history, historyIndex } = get();
      if (historyIndex < 0) return;
      const entry = history[historyIndex];
      if (entry) {
        set({
          elements: [...entry.snapshot.elements],
          layers: [...entry.snapshot.layers],
          selectedElementIds: [...entry.snapshot.selectedElementIds],
          activeLayerId: entry.snapshot.activeLayerId,
          historyIndex: historyIndex - 1,
        });
      }
    },

    redo: () => {
      const { history, historyIndex } = get();
      if (historyIndex >= history.length - 1) return;
      const entry = history[historyIndex + 1];
      if (entry) {
        set({
          elements: [...entry.snapshot.elements],
          layers: [...entry.snapshot.layers],
          selectedElementIds: [...entry.snapshot.selectedElementIds],
          activeLayerId: entry.snapshot.activeLayerId,
          historyIndex: historyIndex + 1,
        });
      }
    },

    // ---- Clipboard ----
    copy: () => {
      const { elements, selectedElementIds } = get();
      set({ clipboard: elements.filter((el) => selectedElementIds.includes(el.id)) });
    },

    paste: () => {
      const { clipboard } = get();
      if (clipboard.length === 0) return;
      const newElements = clipboard.map((el) => ({
        ...el,
        id: generateId(),
        x: el.x + 20,
        y: el.y + 20,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      }));
      set((s) => ({
        elements: [...s.elements, ...newElements],
        selectedElementIds: newElements.map((el) => el.id),
      }));
      get().pushHistory('paste');
    },

    cut: () => {
      get().copy();
      const { selectedElementIds } = get();
      get().deleteElements(selectedElementIds);
    },

    // ---- Interaction ----
    setIsDrawing: (v) => set({ isDrawing: v }),
    setIsPanning: (v) => set({ isPanning: v }),
    setIsSelecting: (v) => set({ isSelecting: v }),
    setSelectionBox: (box) => set({ selectionBox: box }),
    setDragStart: (p) => set({ dragStart: p }),

    // ---- Grid & Snap ----
    toggleGrid: () => set((s) => ({ grid: { ...s.grid, enabled: !s.grid.enabled } })),
    toggleSnap: () => set((s) => ({ snap: { ...s.snap, snapToGrid: !s.snap.snapToGrid } })),
    setGridSize: (size) => set((s) => ({ grid: { ...s.grid, size } })),

    // ---- Collaboration ----
    setRemoteCursor: (userId, cursor) => {
      set((s) => {
        const newCursors = new Map(s.remoteCursors);
        newCursors.set(userId, cursor);
        return { remoteCursors: newCursors };
      });
    },

    removeRemoteCursor: (userId) => {
      set((s) => {
        const newCursors = new Map(s.remoteCursors);
        newCursors.delete(userId);
        return { remoteCursors: newCursors };
      });
    },

    setOnlineUsers: (users) => set({ onlineUsers: users }),

    // ---- Reset ----
    reset: () => set({
      ...initialState,
      tool: { ...defaultToolState },
      history: [],
      historyIndex: -1,
      isDrawing: false,
      isPanning: false,
      isSelecting: false,
      selectionBox: null,
      dragStart: null,
      clipboard: [],
      remoteCursors: new Map(),
      onlineUsers: new Map(),
    }),
  })),
);
