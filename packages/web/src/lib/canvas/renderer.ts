// ============================================================
// DrawFlow Canvas Renderer – Konva.js rendering engine
// Handles coordinate transforms, grid, guides, performance
// ============================================================

import type { CanvasElement, Point, GridSettings, CanvasViewport } from '@drawflow/shared';
import { CANVAS, PERFORMANCE } from '@drawflow/shared';

export function screenToCanvas(
  screenX: number,
  screenY: number,
  transform: { x: number; y: number; scale: number },
): Point {
  return {
    x: (screenX - transform.x) / transform.scale,
    y: (screenY - transform.y) / transform.scale,
  };
}

export function canvasToScreen(
  canvasX: number,
  canvasY: number,
  transform: { x: number; y: number; scale: number },
): Point {
  return {
    x: canvasX * transform.scale + transform.x,
    y: canvasY * transform.scale + transform.y,
  };
}

export function getVisibleBounds(
  viewport: CanvasViewport,
  transform: { x: number; y: number; scale: number },
): { minX: number; minY: number; maxX: number; maxY: number } {
  const margin = PERFORMANCE.VIRTUALIZATION_MARGIN;
  return {
    minX: (-transform.x - margin) / transform.scale,
    minY: (-transform.y - margin) / transform.scale,
    maxX: (viewport.width - transform.x + margin) / transform.scale,
    maxY: (viewport.height - transform.y + margin) / transform.scale,
  };
}

export function isElementVisible(
  element: CanvasElement,
  visibleBounds: { minX: number; minY: number; maxX: number; maxY: number },
): boolean {
  if (!element.isVisible || element.isDeleted) return false;
  const elRight = element.x + element.width;
  const elBottom = element.y + element.height;
  return !(
    elRight < visibleBounds.minX ||
    element.x > visibleBounds.maxX ||
    elBottom < visibleBounds.minY ||
    element.y > visibleBounds.maxY
  );
}

export function generateGridPoints(
  grid: GridSettings,
  viewport: CanvasViewport,
  transform: { x: number; y: number; scale: number },
): { points: number[]; type: string } {
  if (!grid.enabled) return { points: [], type: grid.type };

  const bounds = getVisibleBounds(viewport, transform);
  const size = grid.size;
  const startX = Math.floor(bounds.minX / size) * size;
  const startY = Math.floor(bounds.minY / size) * size;
  const endX = Math.ceil(bounds.maxX / size) * size;
  const endY = Math.ceil(bounds.maxY / size) * size;

  const points: number[] = [];

  if (grid.type === 'dots') {
    for (let x = startX; x <= endX; x += size) {
      for (let y = startY; y <= endY; y += size) {
        const screen = canvasToScreen(x, y, transform);
        points.push(screen.x, screen.y);
      }
    }
  } else {
    // Lines
    for (let x = startX; x <= endX; x += size) {
      const screen = canvasToScreen(x, 0, transform);
      points.push(screen.x, 0, screen.x, viewport.height);
    }
    for (let y = startY; y <= endY; y += size) {
      const screen = canvasToScreen(0, y, transform);
      points.push(0, screen.y, viewport.width, screen.y);
    }
  }

  return { points, type: grid.type };
}

export function calculateAlignmentGuides(
  movingElements: CanvasElement[],
  allElements: CanvasElement[],
  threshold: number,
): { guides: Array<{ type: 'horizontal' | 'vertical'; position: number }>; offsets: Map<string, { dx: number; dy: number }> } {
  const guides: Array<{ type: 'horizontal' | 'vertical'; position: number }> = [];
  const offsets = new Map<string, { dx: number; dy: number }>();

  if (movingElements.length === 0) return { guides, offsets };

  // Calculate center and edges of moving selection
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const el of movingElements) {
    minX = Math.min(minX, el.x);
    maxX = Math.max(maxX, el.x + el.width);
    minY = Math.min(minY, el.y);
    maxY = Math.max(maxY, el.y + el.height);
  }
  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;

  const otherElements = allElements.filter(
    (el) => !movingElements.some((m) => m.id === el.id) && !el.isDeleted && el.isVisible,
  );

  for (const other of otherElements) {
    const otherMinX = other.x;
    const otherMaxX = other.x + other.width;
    const otherMinY = other.y;
    const otherMaxY = other.y + other.height;
    const otherCenterX = (otherMinX + otherMaxX) / 2;
    const otherCenterY = (otherMinY + otherMaxY) / 2;

    // Horizontal alignment
    if (Math.abs(minY - otherMinY) < threshold) {
      guides.push({ type: 'horizontal', position: otherMinY });
      const dy = otherMinY - minY;
      for (const el of movingElements) {
        offsets.set(el.id, { dx: 0, dy });
      }
    }
    if (Math.abs(maxY - otherMaxY) < threshold) {
      guides.push({ type: 'horizontal', position: otherMaxY });
      const dy = otherMaxY - maxY;
      for (const el of movingElements) {
        offsets.set(el.id, { dx: 0, dy });
      }
    }
    if (Math.abs(centerY - otherCenterY) < threshold) {
      guides.push({ type: 'horizontal', position: otherCenterY });
      const dy = otherCenterY - centerY;
      for (const el of movingElements) {
        offsets.set(el.id, { dx: 0, dy });
      }
    }

    // Vertical alignment
    if (Math.abs(minX - otherMinX) < threshold) {
      guides.push({ type: 'vertical', position: otherMinX });
      const dx = otherMinX - minX;
      for (const el of movingElements) {
        offsets.set(el.id, { dx, dy: 0 });
      }
    }
    if (Math.abs(maxX - otherMaxX) < threshold) {
      guides.push({ type: 'vertical', position: otherMaxX });
      const dx = otherMaxX - maxX;
      for (const el of movingElements) {
        offsets.set(el.id, { dx, dy: 0 });
      }
    }
    if (Math.abs(centerX - otherCenterX) < threshold) {
      guides.push({ type: 'vertical', position: otherCenterX });
      const dx = otherCenterX - centerX;
      for (const el of movingElements) {
        offsets.set(el.id, { dx, dy: 0 });
      }
    }
  }

  return { guides, offsets };
}
