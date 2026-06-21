'use client';

import React from 'react';
import { Line } from 'react-konva';
import { CANVAS } from '@drawflow/shared';

interface AlignmentGuidesProps {
  guides: Array<{ type: 'horizontal' | 'vertical'; position: number }>;
  transform: { x: number; y: number; scale: number };
}

export function AlignmentGuides({ guides, transform }: AlignmentGuidesProps) {
  if (guides.length === 0) return null;

  return (
    <>
      {guides.map((guide, index) => {
        const strokeWidth = CANVAS.GUIDE_WIDTH / transform.scale;
        const color = CANVAS.GUIDE_COLOR;

        if (guide.type === 'horizontal') {
          return (
            <Line
              key={`guide-h-${index}`}
              points={[-10000, guide.position, 10000, guide.position]}
              stroke={color}
              strokeWidth={strokeWidth}
              listening={false}
              opacity={0.8}
            />
          );
        }

        return (
          <Line
            key={`guide-v-${index}`}
            points={[guide.position, -10000, guide.position, 10000]}
            stroke={color}
            strokeWidth={strokeWidth}
            listening={false}
            opacity={0.8}
          />
        );
      })}
    </>
  );
}
