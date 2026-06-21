import { describe, it, expect, beforeEach } from 'vitest';
import * as Y from 'yjs';
import {
  createBoardDoc, setElement, removeElement, getAllElements,
  getAllLayers, setLayer, getMetadata, setMetadata,
  getSyncUpdate, applyUpdate, getStateVector, getMissingChanges,
  encodeAwarenessState, decodeAwarenessState,
} from './yjs-doc-manager';
import type { CanvasElement, Layer } from '@drawflow/shared';

function createMockElement(overrides: Partial<CanvasElement> = {}): CanvasElement {
  return {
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
  } as CanvasElement;
}

describe('YjsDocManager', () => {
  let doc: Y.Doc;

  beforeEach(() => {
    doc = createBoardDoc();
  });

  describe('Element operations', () => {
    it('should set and get an element', () => {
      const element = createMockElement({ id: 'el-1' });
      setElement(doc, element);

      const elements = getAllElements(doc);
      expect(elements).toHaveLength(1);
      expect(elements[0].id).toBe('el-1');
      expect(elements[0].type).toBe('rectangle');
    });

    it('should set multiple elements', () => {
      setElement(doc, createMockElement({ id: 'el-1', type: 'rectangle' }));
      setElement(doc, createMockElement({ id: 'el-2', type: 'circle' }));
      setElement(doc, createMockElement({ id: 'el-3', type: 'text' }));

      const elements = getAllElements(doc);
      expect(elements).toHaveLength(3);
    });

    it('should remove an element', () => {
      setElement(doc, createMockElement({ id: 'el-1' }));
      setElement(doc, createMockElement({ id: 'el-2' }));

      removeElement(doc, 'el-1');

      const elements = getAllElements(doc);
      expect(elements).toHaveLength(1);
      expect(elements[0].id).toBe('el-2');
    });

    it('should update an existing element', () => {
      const element = createMockElement({ id: 'el-1', x: 100, y: 200 });
      setElement(doc, element);

      const updated = createMockElement({ id: 'el-1', x: 500, y: 600 });
      setElement(doc, updated);

      const elements = getAllElements(doc);
      expect(elements).toHaveLength(1);
      expect(elements[0].x).toBe(500);
      expect(elements[0].y).toBe(600);
    });

    it('should return empty array when no elements', () => {
      const elements = getAllElements(doc);
      expect(elements).toEqual([]);
    });
  });

  describe('Layer operations', () => {
    it('should set and get layers', () => {
      const layer: Layer = {
        id: 'layer-1',
        name: 'Background',
        isVisible: true,
        isLocked: false,
        zIndex: 0,
        elementIds: [],
        parentId: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      setLayer(doc, 0, layer);

      const layers = getAllLayers(doc);
      expect(layers).toHaveLength(1);
      expect(layers[0].id).toBe('layer-1');
      expect(layers[0].name).toBe('Background');
    });

    it('should handle multiple layers', () => {
      const layer1: Layer = {
        id: 'l-1', name: 'Layer 1', isVisible: true, isLocked: false,
        zIndex: 0, elementIds: [], parentId: null,
        createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
      };
      const layer2: Layer = {
        id: 'l-2', name: 'Layer 2', isVisible: true, isLocked: false,
        zIndex: 1, elementIds: [], parentId: null,
        createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(),
      };

      setLayer(doc, 0, layer1);
      setLayer(doc, 1, layer2);

      const layers = getAllLayers(doc);
      expect(layers).toHaveLength(2);
    });
  });

  describe('Metadata operations', () => {
    it('should set and get metadata', () => {
      setMetadata(doc, 'backgroundColor', '#ffffff');
      setMetadata(doc, 'zoom', 1.5);

      expect(getMetadata(doc).get('backgroundColor')).toBe('#ffffff');
      expect(getMetadata(doc).get('zoom')).toBe(1.5);
    });
  });

  describe('Sync protocol', () => {
    it('should encode state as update', () => {
      setElement(doc, createMockElement({ id: 'el-1' }));

      const update = getSyncUpdate(doc);
      expect(update).toBeInstanceOf(Uint8Array);
      expect(update.length).toBeGreaterThan(0);
    });

    it('should apply update to another doc', () => {
      setElement(doc, createMockElement({ id: 'el-1', type: 'rectangle' }));
      setElement(doc, createMockElement({ id: 'el-2', type: 'circle' }));

      const update = getSyncUpdate(doc);

      const remoteDoc = createBoardDoc();
      applyUpdate(remoteDoc, update);

      const remoteElements = getAllElements(remoteDoc);
      expect(remoteElements).toHaveLength(2);
    });

    it('should generate state vector', () => {
      setElement(doc, createMockElement({ id: 'el-1' }));

      const stateVector = getStateVector(doc);
      expect(stateVector).toBeInstanceOf(Uint8Array);
    });

    it('should get missing changes for a remote state vector', () => {
      setElement(doc, createMockElement({ id: 'el-1' }));

      const remoteDoc = createBoardDoc();
      const remoteStateVector = getStateVector(remoteDoc);

      const missingChanges = getMissingChanges(doc, remoteStateVector);
      expect(missingChanges).toBeInstanceOf(Uint8Array);
      expect(missingChanges.length).toBeGreaterThan(0);

      // Apply missing changes to remote doc
      applyUpdate(remoteDoc, missingChanges);
      expect(getAllElements(remoteDoc)).toHaveLength(1);
    });

    it('should handle concurrent edits without conflicts', () => {
      // Simulate two users editing simultaneously
      const doc1 = createBoardDoc();
      const doc2 = createBoardDoc();

      // Initial sync
      const initialUpdate = getSyncUpdate(doc1);
      applyUpdate(doc2, initialUpdate);

      // User 1 adds element A
      setElement(doc1, createMockElement({ id: 'el-a', x: 100 }));

      // User 2 adds element B (concurrently)
      setElement(doc2, createMockElement({ id: 'el-b', x: 200 }));

      // Sync doc1 -> doc2
      const update1 = getSyncUpdate(doc1);
      applyUpdate(doc2, update1);

      // Sync doc2 -> doc1
      const update2 = getSyncUpdate(doc2);
      applyUpdate(doc1, update2);

      // Both docs should have both elements
      expect(getAllElements(doc1)).toHaveLength(2);
      expect(getAllElements(doc2)).toHaveLength(2);
    });
  });

  describe('Awareness encoding', () => {
    it('should encode and decode awareness states', () => {
      const states = new Map();
      states.set('user-1', {
        userId: 'user-1',
        name: 'Alice',
        avatarUrl: null,
        color: '#ef4444',
        cursor: { x: 100, y: 200, canvasX: 50, canvasY: 100 },
        selectedElementIds: ['el-1'],
        currentTool: 'select',
        viewport: { x: 0, y: 0, scale: 1 },
        lastActive: Date.now(),
      });

      const encoded = encodeAwarenessState(states);
      expect(encoded).toBeInstanceOf(Uint8Array);

      const decoded = decodeAwarenessState(encoded);
      expect(decoded.size).toBe(1);
      expect(decoded.get('user-1')?.name).toBe('Alice');
      expect(decoded.get('user-1')?.color).toBe('#ef4444');
    });

    it('should handle empty awareness states', () => {
      const states = new Map();
      const encoded = encodeAwarenessState(states);
      const decoded = decodeAwarenessState(encoded);
      expect(decoded.size).toBe(0);
    });

    it('should handle corrupted awareness data gracefully', () => {
      const corrupted = new Uint8Array([0xFF, 0xFE, 0xFD]);
      const decoded = decodeAwarenessState(corrupted);
      expect(decoded.size).toBe(0);
    });
  });
});
