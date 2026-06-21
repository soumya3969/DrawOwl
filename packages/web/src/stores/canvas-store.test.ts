import { describe, it, expect, beforeEach } from 'vitest';
import { useCanvasStore } from './canvas-store';
import type { CanvasElement } from '@drawflow/shared';

const createMockElement = (overrides: Partial<CanvasElement> = {}): CanvasElement => ({
  id: `el-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
  type: 'rectangle',
  name: 'Test Rectangle',
  x: 100,
  y: 100,
  width: 200,
  height: 150,
  rotation: 0,
  opacity: 1,
  isLocked: false,
  isVisible: true,
  isDeleted: false,
  layerId: 'default-layer',
  groupId: null,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
  createdBy: 'test-user',
  updatedBy: 'test-user',
  zIndex: 0,
  metadata: {},
  style: {
    strokeColor: '#000000',
    strokeWidth: 2,
    strokeStyle: 'solid',
    fillColor: 'transparent',
    fillStyle: 'none',
    roughness: 0,
    roundness: 0,
  },
  cornerRadius: 0,
  ...overrides,
} as CanvasElement);

describe('CanvasStore', () => {
  beforeEach(() => {
    useCanvasStore.getState().reset();
  });

  describe('Tool Management', () => {
    it('should set active tool', () => {
      const store = useCanvasStore.getState();
      store.setActiveTool('rectangle');
      expect(useCanvasStore.getState().tool.activeTool).toBe('rectangle');
    });

    it('should clear selection when changing tools', () => {
      const store = useCanvasStore.getState();
      const element = createMockElement();
      store.addElement(element);
      store.selectElement(element.id);

      store.setActiveTool('circle');
      expect(useCanvasStore.getState().selectedElementIds).toEqual([]);
    });

    it('should update tool properties', () => {
      const store = useCanvasStore.getState();
      store.setToolProperty('color', '#ff0000');
      expect(useCanvasStore.getState().tool.color).toBe('#ff0000');
    });
  });

  describe('Element CRUD', () => {
    it('should add an element', () => {
      const store = useCanvasStore.getState();
      const element = createMockElement();
      store.addElement(element);

      expect(useCanvasStore.getState().elements).toHaveLength(1);
      expect(useCanvasStore.getState().elements[0].id).toBe(element.id);
    });

    it('should update an element', () => {
      const store = useCanvasStore.getState();
      const element = createMockElement();
      store.addElement(element);

      store.updateElement(element.id, { x: 500, y: 600 });
      const updated = useCanvasStore.getState().elements[0];
      expect(updated.x).toBe(500);
      expect(updated.y).toBe(600);
    });

    it('should delete elements', () => {
      const store = useCanvasStore.getState();
      const el1 = createMockElement({ id: 'el-1' });
      const el2 = createMockElement({ id: 'el-2' });
      store.addElement(el1);
      store.addElement(el2);

      store.deleteElements(['el-1']);
      expect(useCanvasStore.getState().elements).toHaveLength(1);
      expect(useCanvasStore.getState().elements[0].id).toBe('el-2');
    });

    it('should move elements', () => {
      const store = useCanvasStore.getState();
      const element = createMockElement({ x: 100, y: 100 });
      store.addElement(element);

      store.moveElements([element.id], 50, 75);
      const moved = useCanvasStore.getState().elements[0];
      expect(moved.x).toBe(150);
      expect(moved.y).toBe(175);
    });
  });

  describe('Selection', () => {
    it('should select a single element', () => {
      const store = useCanvasStore.getState();
      const element = createMockElement();
      store.addElement(element);

      store.selectElement(element.id);
      expect(useCanvasStore.getState().selectedElementIds).toEqual([element.id]);
    });

    it('should add to selection with shift key', () => {
      const store = useCanvasStore.getState();
      const el1 = createMockElement({ id: 'el-1' });
      const el2 = createMockElement({ id: 'el-2' });
      store.addElement(el1);
      store.addElement(el2);

      store.selectElement('el-1');
      store.selectElement('el-2', true);

      expect(useCanvasStore.getState().selectedElementIds).toEqual(['el-1', 'el-2']);
    });

    it('should toggle selection with shift key', () => {
      const store = useCanvasStore.getState();
      const el1 = createMockElement({ id: 'el-1' });
      store.addElement(el1);

      store.selectElement('el-1');
      store.selectElement('el-1', true);

      expect(useCanvasStore.getState().selectedElementIds).toEqual([]);
    });

    it('should select all elements', () => {
      const store = useCanvasStore.getState();
      store.addElement(createMockElement({ id: 'el-1' }));
      store.addElement(createMockElement({ id: 'el-2' }));

      store.selectAll();
      expect(useCanvasStore.getState().selectedElementIds).toHaveLength(2);
    });

    it('should clear selection', () => {
      const store = useCanvasStore.getState();
      const element = createMockElement();
      store.addElement(element);
      store.selectElement(element.id);

      store.clearSelection();
      expect(useCanvasStore.getState().selectedElementIds).toEqual([]);
    });
  });

  describe('Layers', () => {
    it('should add a new layer', () => {
      const store = useCanvasStore.getState();
      store.addLayer('My Layer');

      const layers = useCanvasStore.getState().layers;
      expect(layers).toHaveLength(2);
      expect(layers[1].name).toBe('My Layer');
    });

    it('should toggle layer visibility', () => {
      const store = useCanvasStore.getState();
      store.toggleLayerVisibility('default-layer');

      expect(useCanvasStore.getState().layers[0].isVisible).toBe(false);
    });

    it('should toggle layer lock', () => {
      const store = useCanvasStore.getState();
      store.toggleLayerLock('default-layer');

      expect(useCanvasStore.getState().layers[0].isLocked).toBe(true);
    });

    it('should not remove the last layer', () => {
      const store = useCanvasStore.getState();
      store.removeLayer('default-layer');

      expect(useCanvasStore.getState().layers).toHaveLength(1);
    });
  });

  describe('Undo / Redo', () => {
    it('should push history on element add', () => {
      const store = useCanvasStore.getState();
      const element = createMockElement();
      store.addElement(element);

      expect(useCanvasStore.getState().history.length).toBeGreaterThan(0);
    });

    it('should undo an action', () => {
      const store = useCanvasStore.getState();
      const element = createMockElement();
      store.addElement(element);

      const historyLength = useCanvasStore.getState().history.length;
      store.undo();

      expect(useCanvasStore.getState().historyIndex).toBe(historyLength - 2);
    });
  });

  describe('Viewport', () => {
    it('should zoom in', () => {
      const store = useCanvasStore.getState();
      store.zoom(0.5, 0, 0);

      expect(useCanvasStore.getState().transform.scale).toBeGreaterThan(1);
    });

    it('should zoom out', () => {
      const store = useCanvasStore.getState();
      store.zoom(-0.5, 0, 0);

      expect(useCanvasStore.getState().transform.scale).toBeLessThan(1);
    });

    it('should clamp zoom to min/max', () => {
      const store = useCanvasStore.getState();
      store.zoom(-10, 0, 0);
      expect(useCanvasStore.getState().transform.scale).toBeGreaterThanOrEqual(0.1);

      store.zoom(10, 0, 0);
      expect(useCanvasStore.getState().transform.scale).toBeLessThanOrEqual(10);
    });

    it('should pan', () => {
      const store = useCanvasStore.getState();
      store.pan(100, 200);

      expect(useCanvasStore.getState().transform.x).toBe(100);
      expect(useCanvasStore.getState().transform.y).toBe(200);
    });

    it('should reset view', () => {
      const store = useCanvasStore.getState();
      store.pan(100, 200);
      store.zoom(0.5, 0, 0);
      store.resetView();

      expect(useCanvasStore.getState().transform.x).toBe(0);
      expect(useCanvasStore.getState().transform.y).toBe(0);
      expect(useCanvasStore.getState().transform.scale).toBe(1);
    });
  });

  describe('Grid & Snap', () => {
    it('should toggle grid', () => {
      const store = useCanvasStore.getState();
      const initial = store.grid.enabled;
      store.toggleGrid();
      expect(useCanvasStore.getState().grid.enabled).toBe(!initial);
    });

    it('should toggle snap', () => {
      const store = useCanvasStore.getState();
      const initial = store.snap.snapToGrid;
      store.toggleSnap();
      expect(useCanvasStore.getState().snap.snapToGrid).toBe(!initial);
    });
  });
});
