'use client';

import React from 'react';
import { Rect, Circle, Line } from 'react-konva';
import type { ToolType, Point } from '@drawflow/shared';

interface DrawingPreviewProps {
  tool: ToolType;
  points: Point[];
  dragStart: Point | null;
  currentPoint?: Point;
}

export function DrawingPreview({ tool, points, dragStart, currentPoint }: DrawingPreviewProps) {
  // Freehand drawing preview
  if (points.length > 1 && ['pencil', 'pen', 'marker', 'highlighter'].includes(tool)) {
    return (
      <Line
        points={points.flatMap((p) => [p.x, p.y])}
        stroke="#000000"
        strokeWidth={tool === 'marker' ? 8 : tool === 'highlighter' ? 12 : 2}
        opacity={tool === 'highlighter' ? 0.4 : tool === 'marker' ? 0.6 : 1}
        lineCap="round"
        lineJoin="round"
        tension={0.5}
        listening={false}
        globalCompositeOperation={tool === 'highlighter' ? 'multiply' : 'source-over'}
      />
    );
  }

  // Shape preview
  if (dragStart && currentPoint && ['rectangle', 'rounded-rectangle', 'circle', 'ellipse', 'triangle', 'diamond', 'hexagon', 'star'].includes(tool)) {
    const x = Math.min(dragStart.x, currentPoint.x);
    const y = Math.min(dragStart.y, currentPoint.y);
    const w = Math.abs(currentPoint.x - dragStart.x);
    const h = Math.abs(currentPoint.y - dragStart.y);

    if (tool === 'circle') {
      const radius = Math.min(w, h) / 2;
      return (
        <Circle
          x={x + w / 2}
          y={y + h / 2}
          radius={radius}
          stroke="#3b82f6"
          strokeWidth={2}
          fill="#3b82f620"
          dash={[6, 3]}
          listening={false}
        />
      );
    }

    return (
      <Rect
        x={x}
        y={y}
        width={w}
        height={h}
        stroke="#3b82f6"
        strokeWidth={2}
        fill="#3b82f620"
        dash={[6, 3]}
        cornerRadius={tool === 'rounded-rectangle' ? 8 : 0}
        listening={false}
      />
    );
  }

  // Line / arrow preview
  if (dragStart && currentPoint && ['line', 'arrow'].includes(tool)) {
    return (
      <Line
        points={[dragStart.x, dragStart.y, currentPoint.x, currentPoint.y]}
        stroke="#3b82f6"
        strokeWidth={2}
        dash={[6, 3]}
        lineCap="round"
        listening={false}
      />
    );
  }

  return null;
}
