// ============================================================
// DrawFlow Yjs Document Manager
// Manages Yjs document structure for board collaboration
// ============================================================

import * as Y from 'yjs';
import type { CanvasElement, Layer, CanvasState } from '@drawflow/shared';

// Yjs document structure for a board:
//   root (Y.Map)
//     ├── elements (Y.Map<Y.Map>)  – each element is a Y.Map
//     ├── layers (Y.Array<Y.Map>)  – ordered layer list
//     ├── metadata (Y.Map)         – board settings, version, etc.
//     └── cursors (Y.Map)          – ephemeral cursor positions

export interface YjsBoardElements {
  [elementId: string]: Y.Map<any>;
}

export interface YjsBoardLayers {
  [index: number]: Y.Map<any>;
}

export interface YjsBoardDoc {
  getXmlFragment(name: string): Y.XmlFragment;
}

export function createBoardDoc(): Y.Doc {
  return new Y.Doc();
}

// ---- Element helpers ----

export function getElementMap(doc: Y.Doc, elementId: string): Y.Map<any> | undefined {
  const elements = doc.getMap('elements');
  return elements.get(elementId) as Y.Map<any> | undefined;
}

export function setElement(doc: Y.Doc, element: CanvasElement): void {
  const elements = doc.getMap('elements');
  const elMap = new Y.Map();

  // Flatten element into Y.Map entries
  for (const [key, value] of Object.entries(element)) {
    if (value === undefined) continue;
    if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
      // Nested objects become nested Y.Maps
      const nested = new Y.Map();
      for (const [nk, nv] of Object.entries(value)) {
        if (nv !== undefined) nested.set(nk, nv);
      }
      elMap.set(key, nested);
    } else {
      elMap.set(key, value);
    }
  }

  elements.set(element.id, elMap);
}

export function removeElement(doc: Y.Doc, elementId: string): void {
  const elements = doc.getMap('elements');
  elements.delete(elementId);
}

export function getAllElements(doc: Y.Doc): CanvasElement[] {
  const elements = doc.getMap('elements');
  const result: CanvasElement[] = [];

  elements.forEach((elMap, id) => {
    const element = yMapToElement(elMap as Y.Map<any>, id);
    if (element) result.push(element);
  });

  return result;
}

export function yMapToElement(map: Y.Map<any>, id: string): CanvasElement | null {
  try {
    const obj: Record<string, any> = { id };
    map.forEach((value, key) => {
      if (value instanceof Y.Map) {
        const nested: Record<string, any> = {};
        value.forEach((v, k) => { nested[k] = v; });
        obj[key] = nested;
      } else {
        obj[key] = value;
      }
    });
    return obj as CanvasElement;
  } catch {
    return null;
  }
}

// ---- Layer helpers ----

export function getLayersArray(doc: Y.Doc): Y.Array<Y.Map<any>> {
  return doc.getArray('layers');
}

export function setLayer(doc: Y.Doc, index: number, layer: Layer): void {
  const layers = getLayersArray(doc);
  const layerMap = new Y.Map();
  for (const [key, value] of Object.entries(layer)) {
    if (value !== undefined) layerMap.set(key, value);
  }
  if (index < layers.length) {
    layers.delete(index, 1);
  }
  layers.insert(index, [layerMap]);
}

export function getAllLayers(doc: Y.Doc): Layer[] {
  const layers = getLayersArray(doc);
  const result: Layer[] = [];

  layers.forEach((layerMap) => {
    const obj: Record<string, any> = {};
    layerMap.forEach((value, key) => { obj[key] = value; });
    if (obj.id) result.push(obj as Layer);
  });

  return result;
}

// ---- Metadata helpers ----

export function getMetadata(doc: Y.Doc): Y.Map<any> {
  return doc.getMap('metadata');
}

export function setMetadata(doc: Y.Doc, key: string, value: any): void {
  getMetadata(doc).set(key, value);
}

export function getMetadataValue(doc: Y.Doc, key: string): any {
  return getMetadata(doc).get(key);
}

// ---- Sync helpers ----

export function getSyncUpdate(doc: Y.Doc): Uint8Array {
  return Y.encodeStateAsUpdate(doc);
}

export function applyUpdate(doc: Y.Doc, update: Uint8Array): void {
  Y.applyUpdate(doc, update);
}

export function getStateVector(doc: Y.Doc): Uint8Array {
  return Y.encodeStateVector(doc);
}

export function getMissingChanges(doc: Y.Doc, remoteStateVector: Uint8Array): Uint8Array {
  return Y.encodeStateAsUpdate(doc, remoteStateVector);
}

// ---- Observe changes ----

export function observeElements(
  doc: Y.Doc,
  callback: (elements: CanvasElement[]) => void,
): () => void {
  const elements = doc.getMap('elements');

  const handler = () => {
    callback(getAllElements(doc));
  };

  elements.observeDeep(handler);
  return () => elements.unobserveDeep(handler);
}

export function observeLayers(
  doc: Y.Doc,
  callback: (layers: Layer[]) => void,
): () => void {
  const layers = getLayersArray(doc);

  const handler = () => {
    callback(getAllLayers(doc));
  };

  layers.observeDeep(handler);
  return () => layers.unobserveDeep(handler);
}

// ---- Awareness helpers (using Yjs awareness protocol via custom encoding) ----

export interface AwarenessUserState {
  userId: string;
  name: string;
  avatarUrl: string | null;
  color: string;
  cursor: { x: number; y: number; canvasX: number; canvasY: number } | null;
  selectedElementIds: string[];
  currentTool: string;
  viewport: { x: number; y: number; scale: number } | null;
  lastActive: number;
}

export function encodeAwarenessState(states: Map<string, AwarenessUserState>): Uint8Array {
  const obj: Record<string, any> = {};
  states.forEach((state, clientId) => {
    obj[clientId] = state;
  });
  const json = JSON.stringify(obj);
  const encoder = new TextEncoder();
  return encoder.encode(json);
}

export function decodeAwarenessState(data: Uint8Array): Map<string, AwarenessUserState> {
  try {
    const decoder = new TextDecoder();
    const json = decoder.decode(data);
    const obj = JSON.parse(json);
    const map = new Map<string, AwarenessUserState>();
    for (const [key, value] of Object.entries(obj)) {
      map.set(key, value as AwarenessUserState);
    }
    return map;
  } catch {
    return new Map();
  }
}
