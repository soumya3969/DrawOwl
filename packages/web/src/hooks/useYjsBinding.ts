// ============================================================
// DrawFlow Yjs ↔ Zustand Binding Hook
// Synchronizes Yjs document changes with the Zustand canvas store
// ============================================================

import { useEffect, useRef, useCallback } from 'react';
import * as Y from 'yjs';
import { useCanvasStore } from '@/stores/canvas-store';
import {
  setElement, removeElement, getAllElements, getAllLayers,
  observeElements, observeLayers,
} from '@/lib/collaboration/yjs-doc-manager';
import type { CanvasElement, Layer } from '@drawflow/shared';

interface UseYjsBindingOptions {
  doc: Y.Doc | null;
  isSynced: boolean;
}

/**
 * Binds a Yjs document to the Zustand canvas store.
 * - When Yjs doc changes → update Zustand store
 * - When Zustand store changes → update Yjs doc
 * - Uses origin tagging to prevent infinite loops
 */
export function useYjsBinding({ doc, isSynced }: UseYjsBindingOptions) {
  const store = useCanvasStore;
  const yjsOriginRef = useRef<string>('yjs-binding');
  const isApplyingRemoteRef = useRef(false);

  // ---- Push initial Yjs state to Zustand when synced ----
  useEffect(() => {
    if (!doc || !isSynced) return;

    // Load all elements from Yjs into Zustand
    const elements = getAllElements(doc);
    const layers = getAllLayers(doc);

    if (elements.length > 0) {
      isApplyingRemoteRef.current = true;
      store.getState().setElements(elements);
      isApplyingRemoteRef.current = false;
    }

    if (layers.length > 0) {
      isApplyingRemoteRef.current = true;
      // Replace layers in store
      const state = store.getState();
      // Clear existing layers and set from Yjs
      for (const layer of layers) {
        const existingLayer = state.layers.find((l) => l.id === layer.id);
        if (existingLayer) {
          state.updateLayer(layer.id, layer);
        } else {
          // Add new layer
          state.addLayer(layer.name);
        }
      }
      isApplyingRemoteRef.current = false;
    }
  }, [doc, isSynced]);

  // ---- Observe Yjs document changes → update Zustand ----
  useEffect(() => {
    if (!doc) return;

    const unsubscribeElements = observeElements(doc, (elements) => {
      if (isApplyingRemoteRef.current) return;

      isApplyingRemoteRef.current = true;
      store.getState().setElements(elements);
      isApplyingRemoteRef.current = false;
    });

    const unsubscribeLayers = observeLayers(doc, (layers) => {
      if (isApplyingRemoteRef.current) return;

      isApplyingRemoteRef.current = true;
      const state = store.getState();
      for (const layer of layers) {
        const existing = state.layers.find((l) => l.id === layer.id);
        if (existing) {
          state.updateLayer(layer.id, layer);
        }
      }
      isApplyingRemoteRef.current = false;
    });

    return () => {
      unsubscribeElements();
      unsubscribeLayers();
    };
  }, [doc]);

  // ---- Observe Zustand changes → update Yjs ----
  // We use subscribeWithSelector to efficiently observe specific slices

  useEffect(() => {
    if (!doc) return;

    // Subscribe to element changes
    const unsubscribeElements = store.subscribe(
      (state) => state.elements,
      (elements) => {
        if (isApplyingRemoteRef.current) return;

        // Use Yjs transaction to batch updates
        doc.transact(() => {
          const yElements = doc.getMap('elements');
          const yElementIds = new Set<string>();

          for (const element of elements) {
            yElementIds.add(element.id);
            const existing = yElements.get(element.id);
            if (!existing) {
              setElement(doc, element);
            } else {
              // Update changed fields
              const elMap = yElements.get(element.id) as Y.Map<any>;
              if (elMap) {
                for (const [key, value] of Object.entries(element)) {
                  if (key === 'id') continue;
                  const current = elMap.get(key);
                  if (JSON.stringify(current) !== JSON.stringify(value)) {
                    if (typeof value === 'object' && value !== null && !(value instanceof Array)) {
                      const nested = elMap.get(key) as Y.Map<any> || new Y.Map();
                      for (const [nk, nv] of Object.entries(value)) {
                        if (nested.get(nk) !== nv) nested.set(nk, nv);
                      }
                      if (!elMap.get(key)) elMap.set(key, nested);
                    } else {
                      elMap.set(key, value);
                    }
                  }
                }
              }
            }
          }

          // Remove deleted elements
          yElements.forEach((_, id) => {
            if (!yElementIds.has(id)) {
              removeElement(doc, id);
            }
          });
        }, yjsOriginRef.current);
      },
    );

    // Subscribe to layer changes
    const unsubscribeLayers = store.subscribe(
      (state) => state.layers,
      (layers) => {
        if (isApplyingRemoteRef.current) return;

        doc.transact(() => {
          const yLayers = doc.getArray('layers');
          // Sync layers array
          const yLayerIds = new Set<string>();

          for (let i = 0; i < layers.length; i++) {
            yLayerIds.add(layers[i].id);
            if (i < yLayers.length) {
              const yLayer = yLayers.get(i) as Y.Map<any>;
              for (const [key, value] of Object.entries(layers[i])) {
                if (yLayer.get(key) !== value) {
                  yLayer.set(key, value);
                }
              }
            }
          }
        }, yjsOriginRef.current);
      },
    );

    return () => {
      unsubscribeElements();
      unsubscribeLayers();
    };
  }, [doc]);

  // ---- Helper to apply a remote element from Yjs ----
  const applyRemoteElement = useCallback((element: CanvasElement) => {
    if (!doc) return;
    doc.transact(() => {
      setElement(doc, element);
    }, yjsOriginRef.current);
  }, [doc]);

  // ---- Helper to remove a remote element ----
  const removeRemoteElement = useCallback((elementId: string) => {
    if (!doc) return;
    doc.transact(() => {
      removeElement(doc, elementId);
    }, yjsOriginRef.current);
  }, [doc]);

  return {
    applyRemoteElement,
    removeRemoteElement,
  };
}
