'use client';

import React, { useCallback } from 'react';
import { Line } from 'react-konva';
import Konva from 'konva';
import type { FreehandElement } from '@drawflow/shared';

interface FreehandRendererProps {
  element: FreehandElement;
  isSelected: boolean;
  onSelect: (addToSelection?: boolean) => void;
}

export function FreehandRenderer({ element, isSelected, onSelect }: FreehandRendererProps) {
  const handleClick = useCallback((e: Konva.KonvaEventObject<MouseEvent>) => {
    e.cancelBubble = true;
    onSelect(e.evt.shiftKey);
  }, [onSelect]);

  const points = Array.isArray(element.points)
    ? element.points.flatMap((p) => [p.x, p.y])
    : Object.values(element.points || {}).flatMap((p: any) => [p.x, p.y]);

  return (
    <Line
      points={points}
      stroke={element.style.strokeColor}
      strokeWidth={element.style.strokeWidth}
      opacity={element.style.opacity}
      lineCap="round"
      lineJoin="round"
      tension={0.5}
      closed={element.isClosed}
      fill={element.isClosed ? element.style.strokeColor + '20' : undefined}
      draggable={isSelected && !element.isLocked}
      onClick={handleClick}
      onTap={handleClick}
      shadowColor={isSelected ? '#3b82f6' : undefined}
      shadowBlur={isSelected ? 8 : 0}
      shadowOpacity={isSelected ? 0.3 : 0}
    />
  );
}
