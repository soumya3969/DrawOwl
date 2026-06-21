'use client';

import React from 'react';
import { Rect, Transformer } from 'react-konva';
import Konva from 'konva';
import type { CanvasElement } from '@drawflow/shared';

interface SelectionOverlayProps {
  elements: CanvasElement[];
  transform: { x: number; y: number; scale: number };
}

export function SelectionOverlay({ elements, transform }: SelectionOverlayProps) {
  if (elements.length === 0) return null;

  // Calculate bounding box
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const el of elements) {
    minX = Math.min(minX, el.x);
    minY = Math.min(minY, el.y);
    maxX = Math.max(maxX, el.x + el.width);
    maxY = Math.max(maxY, el.y + el.height);
  }

  const padding = 4 / transform.scale;

  return (
    <>
      {/* Selection bounding box */}
      <Rect
        x={minX - padding}
        y={minY - padding}
        width={maxX - minX + padding * 2}
        height={maxY - minY + padding * 2}
        stroke="#3b82f6"
        strokeWidth={1.5 / transform.scale}
        dash={[6 / transform.scale, 3 / transform.scale]}
        cornerRadius={2 / transform.scale}
        listening={false}
      />
      {/* Individual element outlines */}
      {elements.map((el) => (
        <Rect
          key={`sel-${el.id}`}
          x={el.x}
          y={el.y}
          width={el.width}
          height={el.height}
          stroke="#3b82f6"
          strokeWidth={1 / transform.scale}
          cornerRadius={1 / transform.scale}
          listening={false}
          opacity={0.5}
        />
      ))}
    </>
  );
}
