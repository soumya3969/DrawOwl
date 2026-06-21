'use client';

import React from 'react';
import { Group, Circle, Line, Text } from 'react-konva';

interface RemoteCursorsProps {
  cursors: Map<string, { x: number; y: number; color: string; name: string }>;
  transform: { x: number; y: number; scale: number };
}

export function RemoteCursors({ cursors, transform }: RemoteCursorsProps) {
  if (cursors.size === 0) return null;

  return (
    <>
      {Array.from(cursors.entries()).map(([userId, cursor]) => (
        <Group key={userId} x={cursor.x} y={cursor.y}>
          {/* Cursor arrow */}
          <Line
            points={[0, 0, 0, 16 / transform.scale, 4 / transform.scale, 12 / transform.scale, 10 / transform.scale, 12 / transform.scale]}
            fill={cursor.color}
            stroke={cursor.color}
            strokeWidth={1 / transform.scale}
            closed
            listening={false}
          />
          {/* Name label */}
          <Text
            text={cursor.name}
            x={12 / transform.scale}
            y={14 / transform.scale}
            fontSize={11 / transform.scale}
            fill={cursor.color}
            fontStyle="bold"
            padding={2 / transform.scale}
            listening={false}
          />
        </Group>
      ))}
    </>
  );
}
