'use client';

import React, { useCallback, useRef } from 'react';
import { Rect, Circle, Line, RegularPolygon, Arc } from 'react-konva';
import Konva from 'konva';
import type { CanvasElement } from '@drawflow/shared';

interface ShapeRendererProps {
  element: CanvasElement;
  isSelected: boolean;
  onSelect: (addToSelection?: boolean) => void;
  onUpdate: (updates: Partial<CanvasElement>) => void;
}

export function ShapeRenderer({ element, isSelected, onSelect, onUpdate }: ShapeRendererProps) {
  const shapeRef = useRef<any>(null);
  const style = (element as any).style || {};

  const handleClick = useCallback((e: Konva.KonvaEventObject<MouseEvent>) => {
    e.cancelBubble = true;
    onSelect(e.evt.shiftKey);
  }, [onSelect]);

  const handleDragEnd = useCallback((e: Konva.KonvaEventObject<DragEvent>) => {
    onUpdate({
      x: e.target.x(),
      y: e.target.y(),
    });
  }, [onUpdate]);

  const handleTransformEnd = useCallback(() => {
    const node = shapeRef.current;
    if (!node) return;

    const scaleX = node.scaleX();
    const scaleY = node.scaleY();

    node.scaleX(1);
    node.scaleY(1);

    onUpdate({
      x: node.x(),
      y: node.y(),
      width: Math.max(5, node.width() * scaleX),
      height: Math.max(5, node.height() * scaleY),
      rotation: node.rotation(),
    });
  }, [onUpdate]);

  const commonProps = {
    x: element.x,
    y: element.y,
    width: element.width,
    height: element.height,
    rotation: element.rotation,
    opacity: element.opacity,
    stroke: style.strokeColor || '#000000',
    strokeWidth: style.strokeWidth || 2,
    fill: style.fillColor && style.fillColor !== 'transparent' ? style.fillColor : undefined,
    dash: style.strokeStyle === 'dashed' ? [10, 5] : style.strokeStyle === 'dotted' ? [2, 4] : undefined,
    draggable: isSelected && !element.isLocked,
    onClick: handleClick,
    onTap: handleClick,
    onDragEnd: handleDragEnd,
    onTransformEnd: handleTransformEnd,
    ref: shapeRef,
    shadowColor: isSelected ? '#3b82f6' : undefined,
    shadowBlur: isSelected ? 8 : 0,
    shadowOpacity: isSelected ? 0.3 : 0,
  };

  switch (element.type) {
    case 'rectangle':
      return <Rect {...commonProps} cornerRadius={0} />;

    case 'rounded-rectangle':
      return <Rect {...commonProps} cornerRadius={(element as any).cornerRadius || 8} />;

    case 'circle':
      return (
        <Circle
          {...commonProps}
          x={element.x + element.width / 2}
          y={element.y + element.height / 2}
          radius={Math.min(element.width, element.height) / 2}
        />
      );

    case 'ellipse':
      return (
        <Circle
          {...commonProps}
          x={element.x + element.width / 2}
          y={element.y + element.height / 2}
          radiusX={element.width / 2}
          radiusY={element.height / 2}
        />
      );

    case 'triangle':
      return (
        <RegularPolygon
          {...commonProps}
          sides={3}
          radius={Math.min(element.width, element.height) / 2}
          x={element.x + element.width / 2}
          y={element.y + element.height / 2}
        />
      );

    case 'diamond':
      return (
        <RegularPolygon
          {...commonProps}
          sides={4}
          radius={Math.min(element.width, element.height) / 2}
          x={element.x + element.width / 2}
          y={element.y + element.height / 2}
          rotation={45}
        />
      );

    case 'hexagon':
      return (
        <RegularPolygon
          {...commonProps}
          sides={6}
          radius={Math.min(element.width, element.height) / 2}
          x={element.x + element.width / 2}
          y={element.y + element.height / 2}
        />
      );

    case 'star': {
      const points = (element as any).points || 5;
      const innerRatio = (element as any).innerRadiusRatio || 0.5;
      return (
        <RegularPolygon
          {...commonProps}
          sides={points * 2}
          radius={Math.min(element.width, element.height) / 2}
          x={element.x + element.width / 2}
          y={element.y + element.height / 2}
        />
      );
    }

    case 'line':
    case 'arrow': {
      const linePoints = (element as any).points || [
        { x: element.x, y: element.y },
        { x: element.x + element.width, y: element.y + element.height },
      ];
      return (
        <Line
          points={linePoints.flatMap((p: any) => [p.x, p.y])}
          stroke={style.strokeColor || '#000000'}
          strokeWidth={style.strokeWidth || 2}
          opacity={element.opacity}
          lineCap="round"
          lineJoin="round"
          draggable={isSelected && !element.isLocked}
          onClick={handleClick}
          onTap={handleClick}
          onDragEnd={handleDragEnd}
          ref={shapeRef}
        />
      );
    }

    case 'connector': {
      const connPoints = (element as any).points || [
        { x: element.x, y: element.y },
        { x: element.x + element.width, y: element.y + element.height },
      ];
      return (
        <Line
          points={connPoints.flatMap((p: any) => [p.x, p.y])}
          stroke={style.strokeColor || '#000000'}
          strokeWidth={style.strokeWidth || 2}
          opacity={element.opacity}
          lineCap="round"
          lineJoin="round"
          dash={style.strokeStyle === 'dashed' ? [10, 5] : undefined}
          draggable={isSelected && !element.isLocked}
          onClick={handleClick}
          onTap={handleClick}
          onDragEnd={handleDragEnd}
          ref={shapeRef}
        />
      );
    }

    default:
      return <Rect {...commonProps} />;
  }
}
