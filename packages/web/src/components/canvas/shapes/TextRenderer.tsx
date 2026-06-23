'use client';

import React, { useCallback, useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Text, Rect, Group } from 'react-konva';
import Konva from 'konva';
import type { TextElement, StickyNoteElement } from '@drawflow/shared';
import { useCanvasStore } from '@/stores/canvas-store';

interface TextRendererProps {
  element: TextElement | StickyNoteElement;
  isSelected: boolean;
  onSelect: (addToSelection?: boolean) => void;
  onUpdate: (updates: Partial<TextElement | StickyNoteElement>) => void;
}

export function TextRenderer({ element, isSelected, onSelect, onUpdate }: TextRendererProps) {
  const [isEditing, setIsEditing] = useState(false);
  const textRef = useRef<any>(null);
  const groupRef = useRef<any>(null);

  const style = element.style;
  const isSticky = element.type === 'sticky-note';

  const handleClick = useCallback((e: Konva.KonvaEventObject<MouseEvent>) => {
    e.cancelBubble = true;
    if (e.evt.detail === 2) {
      setIsEditing(true);
    } else {
      onSelect(e.evt.shiftKey);
    }
  }, [onSelect]);

  const handleDragEnd = useCallback((e: Konva.KonvaEventObject<DragEvent>) => {
    onUpdate({ x: e.target.x(), y: e.target.y() });
  }, [onUpdate]);

  if (isEditing) {
    return (
      <EditableText
        element={element}
        onUpdate={onUpdate}
        onFinish={() => setIsEditing(false)}
      />
    );
  }

  return (
    <Group
      ref={groupRef}
      x={element.x}
      y={element.y}
      width={element.width}
      height={element.height}
      rotation={element.rotation}
      opacity={element.opacity}
      draggable={isSelected && !element.isLocked}
      onClick={handleClick}
      onTap={handleClick}
      onDragEnd={handleDragEnd}
    >
      {isSticky && (
        <Rect
          width={element.width}
          height={element.height}
          fill={(element as StickyNoteElement).backgroundColor || '#fef08a'}
          stroke={(element as StickyNoteElement).borderColor || '#eab308'}
          strokeWidth={1}
          cornerRadius={4}
          shadowColor="rgba(0,0,0,0.1)"
          shadowBlur={4}
          shadowOffsetY={2}
        />
      )}
      <Text
        ref={textRef}
        text={(element as TextElement).text || (isSticky ? 'Double-click to edit' : '')}
        fontSize={style.fontSize}
        fontFamily={style.fontFamily === 'inter' ? 'Inter, system-ui, sans-serif' : style.fontFamily}
        fontStyle={`${style.fontWeight >= 700 ? 'bold' : ''} ${style.fontStyle}`.trim()}
        fill={style.color}
        align={style.textAlign}
        width={element.width}
        padding={isSticky ? 12 : 4}
        lineHeight={style.lineHeight || 1.4}
        textDecoration={style.textDecoration}
      />
    </Group>
  );
}

function EditableText({
  element,
  onUpdate,
  onFinish,
}: {
  element: TextElement | StickyNoteElement;
  onUpdate: (updates: Partial<TextElement | StickyNoteElement>) => void;
  onFinish: () => void;
}) {
  const [text, setText] = useState((element as TextElement).text || '');
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const style = element.style;
  const isSticky = element.type === 'sticky-note';
  const { transform } = useCanvasStore();

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.focus();
      textareaRef.current.selectionStart = textareaRef.current.value.length;
      textareaRef.current.selectionEnd = textareaRef.current.value.length;
    }
  }, []);

  const handleBlur = () => {
    onUpdate({ text } as any);
    onFinish();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      onFinish();
    }
    e.stopPropagation();
  };

  const overlay = document.getElementById('drawflow-overlay');
  if (!overlay) return null;

  // Calculate screen position based on canvas transform
  const screenX = element.x * transform.scale + transform.x;
  const screenY = element.y * transform.scale + transform.y;
  
  const padding = isSticky ? 12 : 4;
  const scaledPadding = padding * transform.scale;
  
  return createPortal(
    <div
      className="absolute pointer-events-auto"
      style={{
        left: screenX,
        top: screenY,
        transform: `rotate(${element.rotation}deg)`,
        transformOrigin: 'top left',
      }}
    >
      <textarea
        ref={textareaRef}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={handleBlur}
        onKeyDown={handleKeyDown}
        style={{
          width: Math.max(element.width, 100) * transform.scale + 'px',
          height: Math.max(element.height, 40) * transform.scale + 'px',
          fontSize: (style.fontSize * transform.scale) + 'px',
          fontFamily: style.fontFamily === 'inter' ? 'Inter, system-ui, sans-serif' : style.fontFamily,
          fontWeight: style.fontWeight,
          fontStyle: style.fontStyle,
          color: style.color,
          textAlign: style.textAlign as any,
          lineHeight: style.lineHeight || 1.4,
          textDecoration: style.textDecoration,
          border: '1px solid #3b82f6',
          padding: scaledPadding + 'px',
          background: isSticky ? ((element as StickyNoteElement).backgroundColor || '#fef08a') : 'white',
          resize: 'none',
          outline: 'none',
          overflow: 'hidden',
          whiteSpace: 'pre-wrap',
          wordWrap: 'break-word',
          boxSizing: 'border-box',
        }}
      />
    </div>,
    overlay
  );
}
