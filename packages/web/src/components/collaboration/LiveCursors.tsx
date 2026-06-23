// ============================================================
// DrawFlow Live Cursors Component
// Renders remote user cursors on the canvas using awareness data
// ============================================================

'use client';

import React, { useMemo } from 'react';
import { Group, Line, Text, Circle, Rect } from 'react-konva';
import { useCollaborationSafe } from '@/lib/collaboration/collaboration-context';
import type { CanvasTransform } from '@drawflow/shared';

interface LiveCursorsProps {
  transform: CanvasTransform;
}

interface CursorData {
  userId: string;
  name: string;
  color: string;
  cursor: { x: number; y: number; canvasX: number; canvasY: number } | null;
  selectedElementIds: string[];
  lastActive: number;
}

export function LiveCursors({ transform }: LiveCursorsProps) {
  const collab = useCollaborationSafe();

  // Filter out stale cursors (inactive for >30 seconds)
  const activeCursors = useMemo(() => {
    if (!collab) return [];

    const now = Date.now();
    const cursors: CursorData[] = [];

    collab.awarenessStates.forEach((state) => {
      if (state.cursor && (now - state.lastActive) < 30000) {
        cursors.push({
          userId: state.userId,
          name: state.name,
          color: state.color,
          cursor: state.cursor,
          selectedElementIds: state.selectedElementIds || [],
          lastActive: state.lastActive,
        });
      }
    });

    return cursors;
  }, [collab?.awarenessStates]);

  if (activeCursors.length === 0) return null;

  return (
    <>
      {activeCursors.map((cursor) => {
        if (!cursor.cursor) return null;

        const scale = 1 / transform.scale;
        const { canvasX, canvasY } = cursor.cursor;

        return (
          <Group key={cursor.userId} x={canvasX} y={canvasY}>
            {/* Cursor arrow */}
            <Line
              points={[0, 0, 0, 18 * scale, 5 * scale, 14 * scale, 12 * scale, 14 * scale]}
              fill={cursor.color}
              stroke={cursor.color}
              strokeWidth={1 * scale}
              closed
              listening={false}
              shadowColor="rgba(0,0,0,0.3)"
              shadowBlur={3 * scale}
              shadowOffsetY={1 * scale}
            />

            {/* Name label background */}
            <Group x={14 * scale} y={16 * scale}>
              <Text
                text={cursor.name}
                fontSize={11 * scale}
                fill="white"
                fontStyle="bold"
                padding={3 * scale}
                cornerRadius={3 * scale}
                listening={false}
              />
            </Group>

            {/* Selection indicator dots */}
            {cursor.selectedElementIds.length > 0 && (
              <Circle
                x={0}
                y={0}
                radius={4 * scale}
                fill={cursor.color}
                opacity={0.6}
                listening={false}
              />
            )}
          </Group>
        );
      })}
    </>
  );
}

/**
 * Renders selection highlights for remote users' selections
 */
export function RemoteSelections({
  elements,
  transform,
}: {
  elements: Array<{ id: string; x: number; y: number; width: number; height: number }>;
  transform: CanvasTransform;
}) {
  const collab = useCollaborationSafe();

  const remoteSelections = useMemo(() => {
    if (!collab) return [];

    const selections: Array<{ userId: string; color: string; elementIds: string[] }> = [];
    collab.awarenessStates.forEach((state) => {
      if (state.selectedElementIds && state.selectedElementIds.length > 0) {
        selections.push({
          userId: state.userId,
          color: state.color,
          elementIds: state.selectedElementIds,
        });
      }
    });

    return selections;
  }, [collab?.awarenessStates]);

  if (remoteSelections.length === 0) return null;

  const strokeWidth = 2 / transform.scale;

  return (
    <>
      {remoteSelections.map((selection) =>
        selection.elementIds.map((elementId) => {
          const element = elements.find((el) => el.id === elementId);
          if (!element) return null;

          return (
            <Group key={`remote-sel-${selection.userId}-${elementId}`}>
              {/* Selection outline */}
              <Rect
                x={element.x - 2 / transform.scale}
                y={element.y - 2 / transform.scale}
                width={element.width + 4 / transform.scale}
                height={element.height + 4 / transform.scale}
                stroke={selection.color}
                strokeWidth={strokeWidth}
                dash={[4 / transform.scale, 2 / transform.scale]}
                cornerRadius={2 / transform.scale}
                listening={false}
                opacity={0.7}
              />
            </Group>
          );
        }),
      )}
    </>
  );
}
