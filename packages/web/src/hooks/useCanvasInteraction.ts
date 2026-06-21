'use client';

import { useCallback, useRef } from 'react';
import { useCanvasStore } from '@/stores/canvas-store';
import { screenToCanvas } from '@/lib/canvas/renderer';
import type { Point } from '@drawflow/shared';

export function useCanvasInteraction() {
  const stageRef = useRef<any>(null);

  const getCanvasPoint = useCallback((screenX: number, screenY: number): Point => {
    const transform = useCanvasStore.getState().transform;
    return screenToCanvas(screenX, screenY, transform);
  }, []);

  const handleElementSelect = useCallback((elementId: string, addToSelection: boolean) => {
    const store = useCanvasStore.getState();
    if (addToSelection) {
      store.selectElement(elementId, true);
    } else {
      store.selectElement(elementId, false);
    }
  }, []);

  return {
    getCanvasPoint,
    handleElementSelect,
    stageRef,
  };
}
